"""Laser points on bridges over tidal water, above and below the deck: towers, cables, trusses, piers. Denser read of the same 2017 scan (0.7 m spacing)."""
import sys; sys.path.insert(0,'bake'); import numpy as np, json, io, shapely, pickle, time, laspy, pyproj, bridges, lidar
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
FT=lidar.FT; TF=pyproj.Transformer.from_crs(6347,6539,always_xy=True)
def pick():
    D,G=bridges.load(); hs=pickle.load(open('work/pl_hydro.pkl','rb')); w=shapely.from_wkb(hs[1]); w=w[shapely.area(w)>20000]; t=shapely.STRtree(w); dk=pickle.load(open('work/decks.pkl','rb')); L=[]
    for i,g in enumerate(G):
        if dk[i] is None: continue
        a=sum(shapely.area(shapely.intersection(g,shapely.make_valid(w[k]))) for k in t.query(g,'intersects')) if g.area<250000 else 0
        if a>600 and g.area>1500: L.append(i)
    return D,G,dk,L
def job(a):
    i,keys,g,grid=a; ox,oy,st,Z=grid; T=pyproj.Transformer.from_crs(6347,6539,always_xy=True); b=shapely.buffer(g,1.5); shapely.prepare(b); P=[]
    def rd(k):
        l=laspy.read(io.BytesIO(lidar.get(k))); c=np.asarray(l.classification); m=~np.isin(c,[2,7,9,18,40,41,45]); 
        if not m.any(): return None
        x,y=T.transform(np.asarray(l.x)[m],np.asarray(l.y)[m]); return np.c_[(x-lidar.X0)*FT,(y-lidar.Y0)*FT,np.asarray(l.z)[m],c[m]]
    with ThreadPoolExecutor(10) as ex:
        for r in ex.map(rd,keys):
            if r is None: continue
            r=r[shapely.contains_xy(b,r[:,0],r[:,1])]
            if len(r): P.append(r)
    if not P: return i,None
    P=np.concatenate(P); u=np.clip((P[:,0]-ox)/st,0,Z.shape[1]-1).round().astype(int); v=np.clip((P[:,1]-oy)/st,0,Z.shape[0]-1).round().astype(int); h=P[:,2]-Z[v,u]
    keep=((h>5.5)|((h>1.6)&(P[:,3]==17))|(h<-2.2))&(P[:,2]>1.2)&(P[:,2]<230); P=P[keep];h=h[keep]
    if len(P)<50: return i,None
    # stray returns (birds, noise): need company within 4 m
    from scipy.spatial import cKDTree
    K=cKDTree(P[:,:3]); n=K.query_ball_point(P[:,:3],4,return_length=True); P=P[n>=4]
    q=np.floor(P[:,:3]/.45).astype(np.int64); _,f=np.unique(q[:,0]*10**10+q[:,1]*10**5+q[:,2],return_index=True); return i,P[f,:3].astype(np.float32)
if __name__=='__main__':
    t=time.time(); D,G,dk,L=pick(); print(len(L),'bridges over water'); inv=pyproj.Transformer.from_crs(6539,6347,always_xy=True); H={}
    for k in json.load(open('work/hier.json')):
        d,x,y,z=map(int,k.split('-'))
        if d<=9: H.setdefault((d,x,y),[]).append(k)
    J=[]
    for i in L:
        x0,y0,x1,y1=G[i].bounds; cx,cy=inv.transform(np.array([x0,x1,x0,x1])/FT+lidar.X0,np.array([y0,y0,y1,y1])/FT+lidar.Y0); ks=[]
        for d in range(10):
            s=lidar.SIZE/2**d; xs=range(int((min(cx)-lidar.CX)//s),int((max(cx)-lidar.CX)//s)+1); ys=range(int((min(cy)-lidar.CY)//s),int((max(cy)-lidar.CY)//s)+1)
            for a in xs:
                for b in ys:
                    if (d,a,b) in H:
                        e=np.array([a,a+1,a,a+1])*s+lidar.CX; f=np.array([b,b,b+1,b+1])*s+lidar.CY; q=pyproj.Transformer.from_crs(6347,6539,always_xy=True) if False else None
                        ks+=H[(d,a,b)] if d<6 or G[i].distance(shapely.Point(*[(v-o)*FT for v,o in zip(TF.transform(e.mean(),f.mean()),(lidar.X0,lidar.Y0))]))<s*.75 else []
        J.append((i,ks,G[i],dk[i][2]))
    J.sort(key=lambda j:-len(j[1])); print('blocks to read',sum(len(j[1]) for j in J),flush=True); R={}
    with Pool(8) as p:
        for i,r in p.imap_unordered(job,J):
            if r is not None: R[i]=r
    pickle.dump(R,open('work/bridgepts.pkl','wb')); print('points',sum(map(len,R.values())),'on',len(R),round(time.time()-t)); print([(str(D.name[i]),len(R[i])) for i in sorted(R,key=lambda i:-len(R[i]))[:25]])
