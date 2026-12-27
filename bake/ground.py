"""Cut planimetric polygons into tiles, in paint order; gather point fixtures."""
import pickle, numpy as np, shapely, time, pandas as pd, sys, os
from multiprocessing import Pool
T=500.; ORDER=['openspace','park','shore','parking','sidewalk','plaza','boardwalk','roadbed','median','water','hydrostruct','pools','railstruct']   # water goes over roads, so bridge decks and tunnels aren't painted on the harbor
PK={490000:14,490010:13,490020:14,491000:13,491010:13,491020:13,491030:13,491040:13,491050:13,491060:13,491070:13,492000:14,493000:14,494000:25,495000:19,496000:26,497000:13,498000:27,498500:1}
sys.path.insert(0,'bake')
def cut(n):
    if n=='water': g=shapely.from_wkb(pickle.load(open('work/water.pkl','rb'))); k=np.full(len(g),15); f=s=k
    else: k,w,f,s=pickle.load(open(f"work/pl_{'hydro' if n=='shore' else n}.pkl",'rb')); g=shapely.from_wkb(w)
    if n=='shore': k=np.where(np.isin(k,[16,17]),k,0)
    if n in('roadbed','sidewalk','median'):   # tunnels: road mapped across open water with no bridge structure over it
        W=shapely.make_valid(shapely.from_wkb(pickle.load(open('work/water.pkl','rb')))); W=W[shapely.area(W)>20000]; tw=shapely.STRtree(W); b=shapely.make_valid(shapely.from_wkb(pd.read_pickle('work/ln_transstruct.pkl').query('feat_code!=2310').wkb.values)); tb=shapely.STRtree(b); hs=pickle.load(open('work/pl_hydrostruct.pkl','rb')); pr=shapely.make_valid(shapely.from_wkb(hs[1])); tp=shapely.STRtree(pr); g=np.where(shapely.is_valid(g),g,shapely.make_valid(g)); bad=np.zeros(len(g),bool)
        for i in np.unique(tw.query(g,'intersects')[0]):
            o=shapely.union_all([shapely.intersection(g[i],W[j]) for j in tw.query(g[i],'intersects')]); 
            if o.area<600: continue
            c=shapely.union_all([*b[tb.query(o,'intersects')],*pr[tp.query(o,'intersects')]]); bad[i]=o.difference(shapely.buffer(c,1)).area>.5*o.area
        print(n,'tunnel pieces dropped',int(bad.sum()),'area',round(float(shapely.area(g[bad]).sum())),flush=True); k=np.where(bad,0,k)
    if n=='park': k=np.array([PK.get(int(x),1) for x in s])
    if n in('park','pools'):   # swimming pools as the Parks Department lists them; other park basins are fountains
        Q=pickle.load(open('work/pools.pkl','rb')); k=np.array(k); k[Q['drop'][n]]=1 if n=='park' else 0
        if n=='park': k[Q['fount']]=15
        else: e=shapely.from_wkb(Q['add']); d=shapely.from_wkb(Q['deck']); g=np.r_[d,g,e]; k=np.r_[np.full(len(d),6),k,np.full(len(e),19)]   # each pool's concrete deck, then the pools
    if n=='park':   # the city's map says nothing about the ground at the Bronx Zoo; it lies inside Bronx Park, as the Parks Department outlines it
        import json,planim; e=[shapely.make_valid(shapely.transform(shapely.from_geojson(json.dumps(q['geometry'])),planim.model)) for q in json.load(open('raw/bronx_park.geojson'))['features']]; g=np.r_[np.array(e,object),g]; k=np.r_[np.ones(len(e),int),k]
    if n=='openspace': k=pd.Series(np.asarray(f).astype(int)).map({2500:23,2510:2,2520:0}).fillna(0).astype(int).values
    if n=='median': k=np.where(np.asarray(s)==360010,0,np.where(np.asarray(s)==360050,27,12))
    # paint order in parks: whole parks, then lawns, then the courts, fields and pools on them
    q=k>0; g=g[q];k=k[q]; o=np.argsort(np.where(k==1,0,np.where(k==27,1,2)),kind='stable') if n=='park' else np.arange(len(k)); g=g[o];k=k[o]; g=np.where(shapely.is_valid(g),g,shapely.make_valid(g)); b=shapely.bounds(g); out={}
    i0=np.floor(b/T).astype(int); one=(i0[:,0]==i0[:,2])&(i0[:,1]==i0[:,3])
    def put(a,c,cc,gg):
        L=out.setdefault((a,c),([],[],[],[]))
        for p in shapely.get_parts(gg):
            if p.geom_type=='GeometryCollection' or p.geom_type.startswith('Multi'):
                put(a,c,cc,p); continue
            if p.geom_type!='Polygon' or p.area<.2: continue
            for h,r in enumerate([p.exterior,*p.interiors]):
                v=np.asarray(r.coords)[:-1]
                if len(v)<3: continue
                L[0].append(cc);L[1].append(len(v));L[2].append(min(h,1));L[3].append(v)
    for j in range(len(g)):   # in order, so a pool or court isn't painted over by the lawn around it
        if one[j]: put(i0[j,0],i0[j,1],k[j],g[j]); continue
        for a in range(max(0,i0[j,0]),min(95,i0[j,2])+1):
            for c in range(max(0,i0[j,1]),min(95,i0[j,3])+1):
                e=shapely.clip_by_rect(g[j],a*T,c*T,a*T+T,c*T+T)
                if not e.is_empty: put(a,c,k[j],e)
    return n,out,len(g)
if __name__=='__main__':
    t=time.time(); 
    with Pool(6) as p: R={n:(o,c) for n,o,c in p.imap_unordered(cut,ORDER)}
    G={}
    for n in ORDER:
        for key,L in R[n][0].items():
            g=G.setdefault(key,([],[],[],[])); [g[q].extend(L[q]) for q in range(4)]
    pickle.dump(G,open('work/ground_tiles.pkl','wb')); print('ground tiles',len(G),'rings',sum(len(g[0]) for g in G.values()),'verts',sum(sum(g[1]) for g in G.values()),round(time.time()-t))
    sys.path.insert(0,'bake'); import planim; P=[]
    rk,rw,_,_=pickle.load(open('work/pl_roadbed.pkl','rb')); RB=shapely.boundary(shapely.make_valid(shapely.from_wkb(rw))); RB=np.array([q for q in shapely.get_parts(RB)],object); RT=shapely.STRtree(RB)
    def along(c):   # face the nearest curb: angle of the closest piece of road edge
        i=RT.nearest(shapely.points(c)); L=shapely.line_locate_point(RB[i],shapely.points(c)); a=shapely.get_coordinates(shapely.line_interpolate_point(RB[i],np.maximum(L-1.5,0))); b=shapely.get_coordinates(shapely.line_interpolate_point(RB[i],L+1.5)); return np.arctan2(b[:,1]-a[:,1],b[:,0]-a[:,0])
    def pts(n,k,a=None,q=None):
        d=pd.read_csv(f'raw/{n}.csv.gz',low_memory=False); d=d[pd.to_numeric(d.longitude,errors='coerce').notna()]; d=d if q is None else d[q(d)]; c=planim.model(d[['longitude','latitude']].values.astype(float)); P.append(np.c_[c,np.full(len(c),k),along(c)*1e4]); print(n,len(c))
    pts('hydrants',1); pts('catchbasins',2); pts('linknyc',3,q=lambda d:d.link_installation_status.eq('Live')); pts('shelters',4); pts('seats',5)
    d,g=planim.load('coolingtowers'); ce=shapely.centroid(g); P.append(np.c_[shapely.get_x(ce),shapely.get_y(ce),np.full(len(d),6),np.sqrt(shapely.area(g))*50]); print('cooling towers',len(d))
    np.save('work/points.npy',np.concatenate(P)); print(round(time.time()-t))
