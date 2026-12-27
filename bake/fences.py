"""Fences between properties -> work/fences.npz. The city has no file of private fences. Lot lines come from its tax lot outlines (raw/lots, data.cityofnewyork.us/d/i38t-6if2).
Behind the line of the house fronts, a lot line with a small home on at least one side gets a fence, unless it runs down a shared driveway or a gap too narrow to walk through.
Fences people have mapped in OpenStreetMap (ODbL) are added where they are.."""
import sys; sys.path.insert(0,'bake'); import numpy as np,shapely as sh,pandas as pd,json,planim,pickle; from multiprocessing import Pool
def lots(i):
    g=[];b=[]
    for q in json.load(open(f'raw/lots/{i}.geojson'))['features']:
        for p in (q['geometry'] or {}).get('coordinates',[]): r=[planim.model(np.asarray(x)) for x in p]; g.append(sh.Polygon(r[0],r[1:])); b.append(int(q['properties']['bbl'] or 0))
    return sh.to_wkb(np.array(g)),np.array(b)
def lines(lots,bld):
    "lot lines two lots share, on one tax block, cut where buildings stand, and the block's outer edge"
    lots=sh.make_valid(lots); ring=sh.union_all(sh.buffer(lots,.15,join_style='mitre')); rim=sh.boundary(sh.buffer(ring,-.15,join_style='mitre')); inner=sh.difference(sh.union_all(sh.boundary(lots)),sh.buffer(rim,.8))
    if len(bld): inner=sh.difference(inner,sh.union_all(sh.buffer(bld,.45,quad_segs=1,join_style='mitre')))
    m=sh.line_merge(inner) if inner.geom_type=='MultiLineString' else inner
    return [g for g in sh.get_parts(m) if g.geom_type=='LineString' and g.length>1.],rim
def rnd(x,y): v=np.sin(x*12.9898+y*78.233)*43758.5453; return v-np.floor(v)
def block(a):
    L,home,bld=a; out=[]; L=sh.from_wkb(L); bld=sh.from_wkb(bld)
    if not home.any(): return out
    Ln,rim=lines(L,bld); T=sh.STRtree(L); D=sh.distance(bld,rim) if len(bld) else np.zeros(0); own=np.full(len(bld),-1)
    if len(bld): i,j=T.query(sh.centroid(bld),'within'); own[i]=j
    back=np.array([D[own==k][sh.area(bld[own==k])>38].min(initial=99.) for k in range(len(L))]) # how far each lot's house stands from the street
    for l in Ln:
        n=max(1,int(round(l.length/1.5))); s=np.linspace(0,l.length,n+1); P=sh.get_coordinates(sh.line_interpolate_point(l,s)); mid=(P[1:]+P[:-1])/2; d=P[1:]-P[:-1]; w=np.hypot(*d.T); ok=w>.2
        nn=np.c_[-d[:,1],d[:,0]]/np.maximum(w,1e-6)[:,None]; pt=sh.points(mid); rd=sh.distance(pt,rim); side=np.full((2,n),-1)
        for q,g in enumerate((1,-1)): i,j=T.query(sh.points(mid+nn*g*.6),'within'); side[q,i]=j
        hit=(side>=0); h=np.where(hit,home[side],False); front=np.where(hit,back[side],99.).min(0); front=np.where(front>90,4.,front); ok&=h.any(0)&(side[0]!=side[1])&hit.all(0)&(rd>front+1.2)
        if len(bld): # beside a house: too tight for a fence, or a driveway two houses share
            e=np.sort(sh.distance(pt[:,None],bld[None,:]),axis=1); ok&=e[:,0]>.75
            if len(bld)>1: ok&=~((e[:,1]<2.7)&(e[:,0]<2.7))
        k=0
        while k<n:
            if not ok[k]: k+=1; continue
            a0=k
            while k<n and ok[k]: k+=1
            if s[k]-s[a0]<2.2: continue
            c=mid[(a0+k)//2]; r=rnd(*np.round(c)); 
            if r>.86: continue
            t=0 if rnd(*np.round(c[::-1]))<.7 else 1; seg=sh.get_coordinates(sh.simplify(sh.linestrings(P[a0:k+1]),.12))
            for u,v in zip(seg[:-1],seg[1:]): out.append((*u,*v,t,1.8 if t==0 else (1.2 if r<.5 else 1.5)))
    return out
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    with Pool(6) as p: R=p.map(lots,range(5))
    G=np.concatenate([r[0] for r in R]); b=np.concatenate([r[1] for r in R]); q=pd.read_csv('raw/pluto.csv.gz',usecols=['bbl','bldgclass','numfloors','unitsres'],low_memory=False); q=q[q.bbl.notna()]; C=dict(zip(q.bbl.astype('int64'),q.bldgclass.astype(str))); fl=dict(zip(q.bbl.astype('int64'),q.numfloors.fillna(0))); un=dict(zip(q.bbl.astype('int64'),q.unitsres.fillna(0)))
    g=sh.from_wkb(G); ar=sh.area(g); cl=np.array([str(C.get(k,''))[:1] for k in b]); home=np.isin(cl,list('ABS'))|(cl=='C')&(np.array([un.get(k,0) for k in b])<=12)|(cl=='R')&(np.array([fl.get(k,9) for k in b])<=3.5); home&=ar<1500
    F=sh.make_valid(sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True))); TB=sh.STRtree(F); k=b//10000; o=np.argsort(k,kind='stable'); cut=np.flatnonzero(np.diff(k[o]))+1; J=[]
    for s in np.split(o,cut):
        if k[s[0]]==0 or not home[s].any(): continue
        bb=sh.box(*sh.total_bounds(g[s])); f=F[TB.query(bb)]; f=f[sh.intersects(f,sh.union_all(sh.box(*sh.bounds(g[s]).T)))]; J.append((G[s],home[s],sh.to_wkb(f)))
    with Pool(6) as p: R=np.array([x for r in p.imap_unordered(block,J,chunksize=20) for x in r])
    k_,w_,f_,q_=pickle.load(open('work/pl_roadbed.pkl','rb')); RB=sh.make_valid(sh.from_wkb(w_)); TR=sh.STRtree(RB); X=[]
    for e in json.load(open('raw/lots/osm_fence.json'))['elements']:
        t=e['tags']; ty=t.get('fence_type','')
        if t['barrier']!='fence' or len(e.get('geometry',[]))<2 or t.get('location')=='indoor': continue
        P=planim.model(np.array([[c['lon'],c['lat']] for c in e['geometry']])); kind=1 if ty in('chain_link','wire','barbed_wire','wire_mesh') or t.get('sport') else 0 if ty in('wood','wooden','split_rail','panel') else 2
        try: h=float(t.get('height','').split()[0].replace('m',''))
        except Exception: h=2.4 if kind==1 else 1.8 if kind==0 else 1.2
        X+=[(*u,*v,kind+4,min(h,5.)) for u,v in zip(P[:-1],P[1:])]
    X=np.array(X); L=sh.linestrings(X[:,:4].reshape(-1,2,2)); m=(X[:,:4].min(1)>0)&(X[:,:4].max(1)<48000)&(sh.length(L)>.5); bad=np.zeros(len(L),bool); i,j=TR.query(L,'intersects'); bad[i[sh.length(sh.intersection(L[i],RB[j]))>3]]=True; i,j=TB.query(L,'within'); bad[i]=True; X=X[m&~bad]; L=L[m&~bad]
    T=sh.STRtree(sh.buffer(L,1.2)); y=sh.linestrings(R[:,:4].reshape(-1,2,2)); i,j=T.query(y,'within'); u=np.ones(len(R),bool); u[i]=False; print('estimated',len(R),'replaced by mapped',(~u).sum(),'mapped pieces',len(X)); R=np.concatenate([R[u],X])
    Q=[] # pieces of 12 meters or less, so they follow the ground and stay in one square
    n=np.maximum(1,np.ceil(np.hypot(R[:,2]-R[:,0],R[:,3]-R[:,1])/12).astype(int)); z=np.repeat(np.arange(len(R)),n); f=np.arange(len(z))-np.repeat(np.r_[0,np.cumsum(n)[:-1]],n); d=R[:,2:4]-R[:,:2]; a=R[z,:2]+d[z]*(f/n[z])[:,None]; e=R[z,:2]+d[z]*((f+1)/n[z])[:,None]
    np.savez('work/fences.npz',a=a,e=e,t=R[z,4].astype(int),h=R[z,5]); km=np.hypot(*(e-a).T); print(len(a),'pieces',{int(k):round(km[R[z,4]==k].sum()/1609.34) for k in np.unique(R[:,4])},'miles')
