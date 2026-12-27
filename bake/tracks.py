"""Subway tracks. Position: the MTA's track centerlines, yards included. Height: the laser scan on elevated decks and open tracks. Underground, no depth is
published, so tunnels are drawn as shallow as they could run: rail 7 m below the street, 6 m below the harbor floor, never steeper than 4 percent."""
import numpy as np, pandas as pd, shapely, pyogrio, pickle, sys, warnings, time
warnings.filterwarnings('ignore'); sys.path.insert(0,'bake'); from dem_check import at
from bridges import load as decks_; from scipy.spatial import cKDTree
FT=.3048006096; STEP=8.
# depth of the platform below the street, feet, where one has been published. For stations on several levels, the published figure is given to the deepest line: the 7 at Grand Central and Times Sq, the L at Union Sq, the A and C at Fulton St
DEEP={'110':173,'A05':140,'726':126,'Q03':105,'B06':89,'B08':100,'701':36,'723':71,'725':52,'L03':43,'A38':38}
# the tracks each of those figures belongs to
LINE={'110':'IRT-BB-','A05':'IND-A-','726':'IRT-CC-','Q03':('IND-T-','IND-Q-','IND-S-','BMT-A-'),'B06':('IND-G-','IND-T-'),'B08':('IND-G-','IND-T-'),'701':'IRT-C-','723':'IRT-C-','725':('IRT-C-','IRT-CC-'),'L03':'BMT-Q-','A38':'IND-A-'}
def read():
    d=pyogrio.raw.read('/vsizip/raw/subway/lrs.gdb.zip',layer='DOS_Track_Network',columns=['RouteId']); g=shapely.force_2d(shapely.from_wkb(d[2])); g=shapely.transform(g,lambda c:np.c_[(c[:,0]-912000)*FT,(c[:,1]-119000)*FT]); n=[];o=[]
    for r,x in zip(d[3][0],g):
        for p in shapely.get_parts(shapely.line_merge(x)):
            if p.length>2: n.append(r);o.append(p)
    # Staten Island Railway is not in the MTA file: the city's surveyed rail lines along its route
    import planim; sh=pd.read_csv('raw/subway/gtfs/shapes.txt'); s=sh[sh.shape_id=='SI..S03R']; L=shapely.LineString(planim.model(s[['shape_pt_lon','shape_pt_lat']].values)); r_=pd.read_pickle('work/ln_railline.pkl'); q=shapely.from_wkb(r_.wkb.values); q=q[shapely.dwithin(q,L,14)&r_.feat_code.isin([2400,2410,2420,2440]).values]
    for p in shapely.get_parts(q):
        if p.length>4: n.append('SI');o.append(p)
    return np.array(n),np.array(o,object)
def read_rail():
    """Railroads, PATH and AirTrain JFK: track lines from OpenStreetMap, which has the tunnels too, moved onto the city's surveyed rails wherever those are within 2.5 m"""
    import planim, json, tiles; C=shapely.buffer(tiles.CITY,260); shapely.prepare(C); r_=pd.read_pickle('work/ln_railline.pkl'); q=shapely.from_wkb(r_.wkb.values)[~r_.feat_code.isin([2450,2465]).values]; qt=shapely.STRtree(q); SUB=cKDTree(pickle.load(open('work/tracks.pkl','rb'))['P']); n=[];o=[]; V=[]
    for e in json.load(open('raw/rail/osm.json'))['elements']:
        t=e.get('tags',{}); w=t.get('railway'); op=t.get('operator','')
        if e['type']!='way' or w=='platform': continue
        fam='yard' if w=='rail' and t.get('service') in('yard','spur') else None if t.get('service') in('yard','spur') else 'rail' if w=='rail' else 'path' if w=='subway' and op.startswith('Port Authority Trans') else 'air' if 'AirTrain JFK' in t.get('name','') or w=='light_rail' and op=='Alstom' else None
        if not fam: continue
        L=shapely.LineString(planim.model(np.array([[p['lon'],p['lat']] for p in e['geometry']])))
        if not C.intersects(L) or L.length<2: continue
        if fam in('rail','yard') and L.centroid.x<19500 and L.centroid.y<17500 and (SUB.query(shapely.get_coordinates(shapely.line_interpolate_point(L,np.linspace(0,L.length,9))))[0]<4.5).mean()>.6: continue   # Staten Island Railway, already in the subway file
        tun=t.get('tunnel') in('yes','building_passage','covered') or t.get('covered')=='yes'
        if not tun:   # ease each point sideways onto the survey
            s=np.linspace(0,L.length,max(2,int(L.length/6)+1)); X=shapely.get_coordinates(shapely.line_interpolate_point(L,s)); P=shapely.points(X); i=qt.query_nearest(P,max_distance=2.5,all_matches=False); D=np.zeros_like(X)
            if len(i[0]): D[i[0]]=shapely.get_coordinates(shapely.line_interpolate_point(q[i[1]],shapely.line_locate_point(q[i[1]],P[i[0]])))-X[i[0]]
            if len(X)>4:
                for _ in range(4): D[1:-1]=.25*D[:-2]+.5*D[1:-1]+.25*D[2:]
            L=shapely.LineString(X+D)
        n.append(f"{fam}|{'T' if tun else 'B' if t.get('bridge') and t.get('bridge')!='no' else 'G'}|{t.get('name','')}"); o.append(L); c=[(p['lon'],p['lat']) for p in e['geometry']]; V.append((frozenset(c),c[0],c[-1]))
    return np.array(n),np.array(o,object),V
class Decks:
    """height of the rail (or road-and-rail) deck over a point"""
    def __init__(s):
        s.d,s.G=decks_(); s.D=pickle.load(open('work/decks.pkl','rb')); f=s.d.feat_code.values; nm=s.d.name.fillna('').str.lower(); big=nm.str.contains('manhat|williamsburg|broadway'); s.low=nm.str.contains('manhat').to_numpy(); s.k=np.flatnonzero((np.isin(f,[2320,2340])|((f==2300)&big))&np.array([r is not None and r[2] is not None for r in s.D])); s.T=shapely.STRtree(shapely.buffer(s.G[s.k],1.2))
    def z(s,x,y):
        out=np.full(len(x),np.nan); under=out.copy(); q=s.T.query(shapely.points(x,y),predicate='within')
        for j in np.unique(q[1]):
            i=q[0][q[1]==j]; ox,oy,st,Z=s.D[s.k[j]][2]; u=np.clip((x[i]-ox)/st,0,Z.shape[1]-1.001); v=np.clip((y[i]-oy)/st,0,Z.shape[0]-1.001); a,b=u.astype(int),v.astype(int); A,B=np.minimum(a+1,Z.shape[1]-1),np.minimum(b+1,Z.shape[0]-1); f,g=u-a,v-b
            v_=Z[b,a]*(1-f)*(1-g)+Z[b,A]*f*(1-g)+Z[B,a]*(1-f)*g+Z[B,A]*f*g; out[i]=np.fmax(out[i],v_)
            if s.low[s.k[j]]: under[i]=v_
        # On the Manhattan Bridge the tracks flank the lower roadway, beneath the upper ones. Elsewhere the trains have the top deck.
        return np.where(np.isfinite(under)&(out-under>3.5),under,out)
if __name__=='__main__':
    RAIL=sys.argv[1:]==['rail']; t=time.time(); n,g,V=read_rail() if RAIL else (*read(),None); DEEP={} if RAIL else DEEP; print('track pieces',len(g),'km %.0f'%(shapely.length(g).sum()/1000)); D=Decks()
    P=[];own=[];S=[]
    for i,l in enumerate(g):
        k=max(2,int(np.ceil(l.length/STEP))+1); s=np.linspace(0,l.length,k); P.append(shapely.get_coordinates(shapely.line_interpolate_point(l,s))); own.append(np.full(k,i)); S.append(s)
    P=np.concatenate(P); own=np.concatenate(own); S=np.concatenate(S); gr=at(P[:,0],P[:,1]); dz=D.z(P[:,0],P[:,1])
    if RAIL: ok=np.isfinite(gr); gr[~ok]=gr[ok][cKDTree(P[ok]).query(P[~ok])[1]]   # the last few metres past the city line
    r=pd.read_pickle('work/ln_railline.pkl'); R=lambda c:shapely.STRtree(shapely.from_wkb(r.wkb.values[r.feat_code.isin(c).values])).query_nearest(shapely.points(P),max_distance=4.5,return_distance=False,all_matches=False)[0]
    op=np.zeros(len(P),bool); op[R([2400,2420,2440,2430])]=True; el=np.zeros(len(P),bool); el[R([2410])]=True
    kind=np.where(np.isfinite(dz)&(el|~op|(dz>gr+4)),2,np.where(op,1,0)); kind[(kind==0)&el]=2
    if RAIL:   # OpenStreetMap says what's a tunnel or a bridge. A bridge reading that stands apart from the track around it belongs to another line crossing over or under
        tg=np.array([x.split('|')[1] for x in n])[own]; kind=np.where(tg=='T',0,np.where(tg=='B',2,1)); d=np.gradient(P,axis=0); w=np.flatnonzero(own[1:]!=own[:-1]); d[w]=P[w]-P[w-1]; d[w+1]=P[np.minimum(w+2,len(P)-1)]-P[w+1]; d/=np.maximum(np.hypot(*d.T),1e-6)[:,None]; K=cKDTree(P)
        g0=np.where(kind==1,gr,np.nan); near=K.query_ball_point(P,11); med=gr.copy()
        for i in np.flatnonzero(kind==1): j=np.array(near[i]); j=j[(kind[j]==1)&(np.abs(d[j]@d[i])>.9)]; med[i]=np.median(gr[j])
        gr_=gr.copy(); lev=np.where(kind==1,med+.25,np.where(kind==2,dz,np.nan)); far_=K.query_ball_point(P,70); bad=np.zeros(len(P),bool)
        for i in np.flatnonzero(kind==2):
            j=np.array(far_[i]); j=j[(np.abs(d[j]@d[i])>.95)&np.isfinite(lev[j])]; bad[i]=not np.isfinite(dz[i]) or len(j)>4 and abs(dz[i]-np.median(lev[j]))>2.6
        dz=np.where(bad,np.nan,dz); print('bridge readings set aside',int(bad.sum()),'of',int((kind==2).sum()))
    # 2 deck, 1 open track at grade, 0 underground
    # graph over neighbouring samples: along a piece, and between touching piece ends
    e=np.flatnonzero(own[1:]==own[:-1]); A=[e];B=[e+1];L=[S[e+1]-S[e]]; ends=np.flatnonzero(np.r_[True,own[1:]!=own[:-1]]|np.r_[own[1:]!=own[:-1],True]); K=cKDTree(P)
    q=K.query_ball_point(P[ends],3.2); a=np.repeat(ends,[len(x) for x in q]); b=np.concatenate(q).astype(int); m=own[a]!=own[b]
    if RAIL: m&=np.array([V[own[i]][1 if S[i]==0 else 2] in V[own[j]][0] for i,j in zip(a,b)])   # tracks join only where the map gives them a point in common, so one passing over another stays apart
    A.append(a[m]);B.append(b[m]);L.append(np.hypot(*(P[a[m]]-P[b[m]]).T)+.1); A,B,L=map(np.concatenate,(A,B,L))
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    # short runs of one kind inside another are survey slivers (a tunnel under an open cut, a street over tracks)
    for lim,ks in ((90,(1,)),(60,(0,)),(40,(2,))):
        for kk in ks:
            same=(kind[A]==kk)&(kind[B]==kk); c=connected_components(coo_matrix((np.ones(same.sum()),(A[same],B[same])),shape=(len(P),)*2),directed=False)[1]; ln=np.bincount(c,minlength=c.max()+1)*STEP; sh=(kind==kk)&(ln[c]<lim)
            nb=np.full(len(P),-1); d_=(kind[A]!=kk); 
            for u,v in((A,B),(B,A)): w=(kind[u]==kk)&(kind[v]!=kk); nb[u[w]]=kind[v[w]]
            top=np.full(c.max()+1,-1); np.maximum.at(top,c[sh],nb[sh]); f=sh&(top[c]>=0); kind[f]=top[c][f]
    dz=np.where(np.isfinite(dz),dz,np.nan); z=np.where(kind==2,dz,np.where(kind==1,(med if RAIL else gr)+.25,np.nan)); 
    miss=(kind==2)&~np.isfinite(z); kind_fix=miss.sum()
    cap=np.where(np.isfinite(gr),np.minimum(gr-7.,np.where(gr<-1,gr-6,99)),-9.)
    sp=pd.read_csv('raw/subway/gtfs/stops.txt',dtype=str).set_index('stop_id'); import planim
    for k,ft in DEEP.items():
        c=planim.model(sp.loc[[k],['stop_lon','stop_lat']].astype(float).values)[0]; near=(np.hypot(*(P-c).T)<85)&(kind==0)&np.array([str(x).startswith(LINE[k]) for x in np.asarray(n)])[own]; g0=at(c[:1],c[1:2])[0]; cap[near]=np.minimum(cap[near],g0-ft*.3048-1.1); print(sp.stop_name[k],k,'anchored',near.sum())
    if RAIL:   # Grand Central Madison and the tunnel to it run about 140 feet below Park Avenue
        c=planim.model(np.array([[-73.9760,40.7552]]))[0]; i=np.hypot(*(P-c).T)<900; e_=i[A]&i[B]; q=connected_components(coo_matrix((np.ones(e_.sum()),(A[e_],B[e_])),shape=(len(P),)*2),directed=False)[1]; w=(kind==0)&i&np.isin(q,np.unique(q[i&(np.char.find(n.astype(str),'Grand Central Branch')>=0)[own]])); print('with terminal tracks mixed in:',int((w&(np.char.find(n.astype(str),'Grand Central Terminal')>=0)[own]).sum())); cap[w]=np.minimum(cap[w],gr[w]-140*.3048-1.1); print('Grand Central Madison',int(w.sum()))
        w=(kind==0)&(cKDTree(pickle.load(open('work/tracks.pkl','rb'))['P']).query(P)[0]<5)&np.array(['Grand Central Branch' in x or 'New York Terminal District' in x for x in n])[own]; cap[w]-=9; print('under a subway tunnel',int(w.sum()))   # the lower level of the 63rd Street tunnel, and Penn Station beneath the Seventh and Eighth Avenue lines
    # neighbourhood minimum of the street so one hump or stoop doesn't set the roof
    lim=np.where(kind==0,cap,np.where(miss,np.nan,z)); up=np.where(np.isfinite(lim),lim,1e3)
    def env(up,gmax,free):
        for it in range(6000):
            o=up.copy(); 
            for u,v in((A,B),(B,A)): np.minimum.at(up,u,np.where(free[u],up[v]+gmax*L,1e9))
            if np.abs(o-up).max()<1e-3: break
        return up
    free=kind==0; zu=env(up.copy(),.04,free); z=np.where(kind==0,zu,z)
    # decks with no reading: straight between neighbours
    if miss.any():
        ok=~miss; j=cKDTree(P[ok]).query(P[miss])[1]; z[miss]=z[ok][j]
        for _ in range(3000 if RAIL else 0):
            q=np.zeros(len(P));c=np.zeros(len(P))
            for u,v in((A,B),(B,A)): np.add.at(q,u,z[v]/L);np.add.at(c,u,1/L)
            z=np.where(miss&(c>0),q/np.maximum(c,1e-9),z)
    # portals: ease an open track down to its tunnel, limited to 6 percent
    fr=np.ones(len(P),bool); raw=z.copy(); dn=env(z.copy(),.06,fr); w=kind!=0; z=np.where(w&(raw-dn>.4)&(raw-dn<9),dn,z)
    if RAIL:   # no railroad climbs faster than about 3.5 percent; AirTrain can
        g_=np.where(np.array([x.startswith('air') for x in n])[own],.06,.035)
        def lim_(v):
            v=v.copy()
            for it in range(4000):
                o=v.copy()
                for u,w in((A,B),(B,A)): np.minimum.at(v,u,v[w]+g_[u]*L)
                if np.abs(o-v).max()<1e-3: break
            return v
        z=np.where(kind==0,np.maximum(z,-lim_(np.where(kind==0,1e4,-z))),z)   # tunnels rise to meet the open track at their mouths, not the other way around
        z=(lim_(z)-lim_(-z))/2
    # smooth along the rails
    for _ in range(50 if RAIL else 12):
        s=np.zeros(len(P));c=np.zeros(len(P))
        for u,v in((A,B),(B,A)): np.add.at(s,u,z[v]);np.add.at(c,u,1)
        z=np.where(c>0,.5*z+.5*s/np.maximum(c,1),z)
    gd=np.abs(z[A]-z[B])/np.maximum(L,4); print('kinds (under, open, deck) km',[(kind==k).sum()*STEP/1000 for k in(0,1,2)],'deck without reading',int(miss.sum()),'grade p99 %.3f max %.3f'%(np.percentile(gd,99),gd.max())); print('depth of rail below street, underground: ',np.nanpercentile((gr-z)[(kind==0)&(gr>0)],[5,50,90,99]).round(1))
    pickle.dump(dict(names=n,P=P,own=own,S=S,z=z,kind=kind,gr=gr,**(dict(A=A,B=B,L=L) if RAIL else {})),open('work/rail_tracks.pkl' if RAIL else 'work/tracks.pkl','wb')); print(round(time.time()-t),'s')
