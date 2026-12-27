"""Reads the 2017 laser scan at full detail for the buildings whose shapes most need it: named landmarks, buildings the city's 3D file doesn't match
(they were otherwise plain blocks) and large buildings whose surveyed roof misses the scan. Streams only the pieces of the scan that hold them.
Writes work/shapes/scan/, one file per 185 m square: building number, then x, y (cm), height (cm, NAVD88) and whether each point is a first return."""
import sys; sys.path.insert(0,'bake'); import os,io,time,pickle,collections,numpy as np,shapely as sh,pandas as pd
from multiprocessing import Pool
from concurrent.futures import ThreadPoolExecutor
MORE='--more' in sys.argv; ALSO=[int(x) for x in sys.argv[sys.argv.index('--also')+1].split(',')] if '--also' in sys.argv else []; OUT='work/shapes/scan3' if ALSO else 'work/shapes/scan2' if MORE else 'work/shapes/scan'
def pick():
    A=pd.read_pickle('work/attrs.pkl'); g=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); a=sh.area(g); s=np.load('work/city.npz')['src']; y=A.construction_year.values; now=pd.read_pickle('work/shape_now.pkl').set_index('i').now.reindex(range(len(g))).values; old=~(y>=2018)
    w=(A.lname.notna().values&(a>100)&old)|((s==1)&old&(a>400))|((s==0)&(a>1500)&(now<.5))
    if MORE: w=~w&old&((s==2)|((s==0)&(a>400)&(now<.55)))   # second pass: the city's hand-made landmark models and smaller buildings that miss the scan
    return np.array(ALSO) if ALSO else np.flatnonzero(w),g        # --also: a few by number, such as the Rose Center, which shares its outline with a newer wing
def init():
    global lidar,B,CO,ex,G,T; import lidar,pyproj
    T=pyproj.Transformer.from_crs(6539,6347,always_xy=True); B=pyproj.Transformer.from_crs(6347,6539,always_xy=True); CO=collections.defaultdict(list); ex=ThreadPoolExecutor(12)
    for k in lidar.H: d,x,y,z=map(int,k.split('-')); CO[(d,x,y)].append(k)
    G=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True))
def utm(x,y): return T.transform(np.asarray(x)/lidar.FT+lidar.X0,np.asarray(y)/lidar.FT+lidar.Y0)
def corners(i): b=G[i].bounds; return utm([b[0]-1,b[2]+1,b[2]+1,b[0]-1],[b[1]-1,b[1]-1,b[3]+1,b[3]+1])
def cell(a):
    import laspy
    (cx,cy),ids=a; out=f'{OUT}/{cx}_{cy}.npz'
    if os.path.exists(out): return 0,0
    s=lidar.SIZE/256; lo=np.array([lidar.CX+cx*s,lidar.CY+cy*s]); K=[k for d in range(9) for k in CO.get((d,cx>>(8-d),cy>>(8-d)),[])]; want=set()
    for i in ids:
        x,y=corners(i)
        for d in (9,10,11):
            q=lidar.SIZE/2**d; n=2**(d-8)
            for u in range(max(cx*n,int((min(x)-lidar.CX)//q)),min(cx*n+n-1,int((max(x)-lidar.CX)//q))+1):
                for v in range(max(cy*n,int((min(y)-lidar.CY)//q)),min(cy*n+n-1,int((max(y)-lidar.CY)//q))+1): want.update(CO.get((d,u,v),[]))
    L=[]; nb=0; g=[G[i].buffer(.6) for i in ids]; [sh.prepare(q) for q in g]; O=[[] for _ in ids]
    for d in ex.map(lidar.get,K+sorted(want)):
        nb+=len(d); l=laspy.read(io.BytesIO(d)); x,y=np.asarray(l.x),np.asarray(l.y); c=np.asarray(l.classification); m=(x>=lo[0])&(x<lo[0]+s)&(y>=lo[1])&(y<lo[1]+s)&(c!=7)&(c!=18)
        if not m.any(): continue
        x,y=B.transform(x[m],y[m]); x=(np.asarray(x)-lidar.X0)*lidar.FT; y=(np.asarray(y)-lidar.Y0)*lidar.FT; z=np.asarray(l.z)[m]; f=np.asarray(l.return_number)[m]==1
        for k,q in enumerate(g):
            b=q.bounds; w=np.flatnonzero((x>b[0])&(x<b[2])&(y>b[1])&(y<b[3]))
            if len(w): w=w[sh.contains_xy(q,x[w],y[w])]; O[k].append(np.c_[x[w]*100,y[w]*100,np.minimum(z[w],600)*100,f[w]].round().astype(np.int32))
    keep=[(i,np.concatenate(o)) for i,o in zip(ids,O) if o]; np.savez_compressed(out,ids=np.array([i for i,_ in keep]),cnt=np.array([len(o) for _,o in keep]),p=np.concatenate([o for _,o in keep]) if keep else np.zeros((0,4),np.int32)); return sum(len(o) for _,o in keep),nb
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); t=time.time(); ids,_=pick(); init(); J=collections.defaultdict(list); s=lidar.SIZE/256
    for i in ids:
        x,y=corners(i)
        for u in range(int((min(x)-lidar.CX)//s),int((max(x)-lidar.CX)//s)+1):
            for v in range(int((min(y)-lidar.CY)//s),int((max(y)-lidar.CY)//s)+1): J[(u,v)].append(int(i))
    J=sorted(J.items(),key=lambda a:-len(a[1])); print(len(ids),'buildings in',len(J),'squares',round(time.time()-t),'s',flush=True)
    if '--dry' in sys.argv: sys.exit()
    n=b=0
    with Pool(6,init) as p:
        for i,(k,q) in enumerate(p.imap_unordered(cell,J)):
            n+=k; b+=q
            if i%100==0 or i==len(J)-1: print(i+1,f'{n/1e6:.1f}M points kept, {b/1e9:.1f} GB read, {time.time()-t:.0f}s',flush=True)
    print('DONE',flush=True)
