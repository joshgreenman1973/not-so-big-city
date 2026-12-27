"""Which streets have a protected bike lane, on which side, and which way it runs.
The city's bike route file says where they are and which way they go, but not the side. OpenStreetMap records the side for most.
Where neither says, a lane for one direction is put where most mapped ones are, and one for both is put on the left."""
import json
import numpy as np, shapely as sh
from planim import model
PROT={'Protected'}
def unit(g):
    L=sh.length(g); a=sh.get_coordinates(sh.line_interpolate_point(g,L*.45)); b=sh.get_coordinates(sh.line_interpolate_point(g,L*.55)); v=b-a; return v/np.maximum(1e-6,np.hypot(*v.T))[:,None]
def heading(g,pts,h=4.):
    L=sh.length(g); s=sh.line_locate_point(g,pts); v=sh.get_coordinates(sh.line_interpolate_point(g,np.minimum(L,s+h)))-sh.get_coordinates(sh.line_interpolate_point(g,np.maximum(0,s-h))); return v/np.maximum(1e-6,np.hypot(*v.T))[:,None]
def protected(d,lines,say=print):
    """Per street: ways[:,0/1] protected with or against the way the line was drawn, and side[:,0/1], -1 left or +1 right of the line as drawn; how[:] 1 mapped, 0 by rule."""
    F=[f for f in json.load(open('raw/traffic/bike_routes.geojson'))['features'] if f['geometry'] and f['properties'].get('status')=='Current' and f['properties'].get('onoffst')=='ON' and 'I' in (f['properties'].get('allclasses') or '').split(',')]
    geo=[];ft=[];tf=[]
    for f in F:
        p=f['properties']; a=any(p.get(k) in PROT for k in ('ft_facilit','ft2facilit')); b=any(p.get(k) in PROT for k in ('tf_facilit','tf2facilit'))
        if not(a or b): continue
        for c in ([f['geometry']['coordinates']] if f['geometry']['type']=='LineString' else f['geometry']['coordinates']):
            if len(c)>1: geo.append(sh.linestrings(model(np.array(c,float)[:,:2]))); ft.append(a); tf.append(b)
    geo=np.array(geo,object); ft=np.array(ft); tf=np.array(tf); say('protected pieces on the city list',len(geo),'km',round(sh.length(geo).sum()/1000,1))
    n=len(d); street=((d.rw_type.isin([1,2,3]))).to_numpy(); V=unit(lines); vote=np.zeros((n,2)); T=sh.STRtree(geo)
    for t in (.25,.5,.75):
        pt=sh.line_interpolate_point(lines,t,normalized=True); i,j=T.query(pt,predicate='dwithin',distance=8); keep=street[i]; i,j=i[keep],j[keep]
        u=heading(geo[j],pt[i]); c=(u*heading(lines[i],pt[i])).sum(1); ok=abs(c)>.93; i,j,c=i[ok],j[ok],c[ok]; A=np.where(c>0,ft[j],tf[j]); B=np.where(c>0,tf[j],ft[j]); h=np.zeros((n,2),bool)
        np.logical_or.at(h,(i,0),A); np.logical_or.at(h,(i,1),B); vote+=h
    ways=vote>=2
    # ---- which side, from OpenStreetMap: tags on the street, or a separate line beside it
    E=json.load(open('raw/traffic/osm_cycle.json'))['elements']; G=[];L_=[];R_=[];S=[]
    for e in E:
        g=e.get('geometry') or []
        if len(g)<2: continue
        t=e['tags']; own=t.get('highway')=='cycleway'; q=lambda k:t.get('cycleway:'+k) in ('track','separate','opposite_track'); both=q('both'); l,r=q('left') or both,q('right') or both
        if not(own or l or r): continue
        G.append(sh.linestrings(model(np.array([(p['lon'],p['lat']) for p in g],float)))); L_.append(l and not own); R_.append(r and not own); S.append(own)
    G=np.array(G,object); L_,R_,S=map(np.array,(L_,R_,S)); T=sh.STRtree(G); has=ways.any(1); mine=np.flatnonzero(has); seen=np.zeros((n,2)); half=d.streetwidth.to_numpy()*.3048/2
    for t in (.3,.5,.7):
        pt=sh.line_interpolate_point(lines[mine],t,normalized=True); i,j=T.query(pt,predicate='dwithin',distance=24); u=heading(G[j],pt[i]); w=heading(lines[mine[i]],pt[i]); c=(u*w).sum(1); near=sh.distance(G[j],pt[i]); ok=abs(c)>.93
        tag=ok&~S[j]&(near<9); k=mine[i[tag]]; f=c[tag]>0; a=np.where(f,L_[j[tag]],R_[j[tag]]); b=np.where(f,R_[j[tag]],L_[j[tag]]); np.add.at(seen,(k,0),a); np.add.at(seen,(k,1),b)
        path=ok&S[j]&(near>1.8)&(near<half[mine[i]]+2.5); k=mine[i[path]]; q=sh.get_coordinates(sh.line_interpolate_point(G[j[path]],sh.line_locate_point(G[j[path]],pt[i[path]])))-sh.get_coordinates(pt[i[path]]); r=q[:,0]*w[path][:,1]-q[:,1]*w[path][:,0]
        np.add.at(seen,(k,(r>0).astype(int)),1)
    SL,SR=seen[:,0]>=1,seen[:,1]>=1; one=ways.sum(1)==1; two=ways.sum(1)==2; tw=(d.trafdir=='TW').to_numpy(); sgn=np.where(ways[:,0],1,-1)   # right-hand side of the single direction
    side=np.zeros((n,2)); how=(SL^SR)|(two&SL&SR)
    mapped=np.where(SR,1,-1); m=one&(SL^SR)&~tw; left=(mapped[m]*sgn[m]<0).mean(); say('one direction, one-way street: mapped on the left %.0f%% of %d'%(100*left,m.sum()))
    rule=np.where(tw,sgn,np.where(left>.5,-sgn,sgn)); s1=np.where(SL^SR,mapped,rule); side[one]=(s1[:,None]*ways)[one]
    m=two&(SL^SR); side[m]=mapped[m][:,None]; m=two&~(SL^SR); own=np.array([1,-1]); side[m]=np.where((SL|SR|tw)[m][:,None],own,np.where(d.trafdir.to_numpy()[m]=='TF',1,-1)[:,None])
    L=sh.length(lines)/1000; say('streets with one',int(has.sum()),'km',round(L[has].sum(),1),'| one direction',int(one.sum()),'both on one side',int((two&(side[:,0]==side[:,1])).sum()),'one each side',int((two&(side[:,0]!=side[:,1])).sum()),'| side mapped for %.0f%% of the length'%(100*L[has&how].sum()/L[has].sum()))
    return ways,side.astype(int),how
if __name__=='__main__':
    import traffic
    d,geo=traffic.load('cscl'); ok=(d.status==2)&d.rw_type.isin([1,2,3,6,9])&((d.trafdir!='NV')|d.bike_trafdir.notna()); d=d[ok].reset_index(drop=True); lines,parts=sh.get_parts(geo[ok],return_index=True); d=d.iloc[parts].reset_index(drop=True); d['streetwidth']=d.streetwidth.fillna(30)
    w,s,h=protected(d,lines); d['ways']=[''.join('FT'[k] if v else '-' for k,v in enumerate(q)) for q in w]; d['sd']=[str(tuple(q)) for q in s.tolist()]; d['how']=h; d['km']=sh.length(lines)/1000
    q=d[w.any(1)]; print(q.groupby(['full_street_name','boroughcode','trafdir','ways','sd','how']).km.sum().sort_values(ascending=False).head(48).round(1).to_string()); print('width in feet',np.percentile(q.streetwidth,[5,25,50,75,95]),'park lanes',q.number_park_lanes.value_counts().to_dict())
