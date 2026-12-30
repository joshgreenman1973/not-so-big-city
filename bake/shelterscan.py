"""Finds each bus shelter's roof in the 2017 laser scan -> work/shelterscan.npy (row, points, along, toward curb, height, x, y).
Run after shelters.py has made its first placement (work/shelters.npy). A shelter's roof is a level patch about 14 by 5 feet,
8 to 9 feet above the sidewalk. The search covers 16 m either way along the curb and keeps the best level patch of that size."""
import sys,io,os,json; sys.path.insert(0,'bake')
import numpy as np,lidar,laspy,pyproj
from concurrent.futures import ThreadPoolExecutor
from dem_check import at
X=np.load('work/shelters.npy'); FT=lidar.FT; TO=(6539,6347); OUT='work/shelterscan.npy'; R=16
H=lidar.H; ks=[k if isinstance(k,str) else '-'.join(map(str,k)) for k in H]; B=json.load(open('raw/ept.json'))['bounds']; S=B[3]-B[0]
K=np.array([list(map(int,k.split('-'))) if k.count('-')==3 else (-1,0,0,0) for k in ks]); ok=K[:,0]>=0; w=S/2.**np.maximum(K[:,0],0); KX=B[0]+K[:,1]*w; KY=B[1]+K[:,2]*w
I=pyproj.Transformer.from_crs(*TO,always_xy=True); F=pyproj.Transformer.from_crs(TO[1],TO[0],always_xy=True)
def cloud(x,y):
    c=np.array([I.transform((x+a)/FT+lidar.X0,(y+b)/FT+lidar.Y0) for a in (-R,R) for b in (-R,R)]); a,b=c.min(0),c.max(0); q=np.flatnonzero(ok&(KX<b[0])&(KX+w>a[0])&(KY<b[1])&(KY+w>a[1])); P=[]
    for i in q:
        l=laspy.read(io.BytesIO(lidar.get(ks[i]))); lx,ly=np.asarray(l.x),np.asarray(l.y); m=(lx>=a[0])&(lx<=b[0])&(ly>=a[1])&(ly<=b[1]); P.append(np.c_[lx[m],ly[m],np.asarray(l.z)[m]])
    P=np.concatenate(P); fx,fy=F.transform(P[:,0],P[:,1]); return np.c_[(np.array(fx)-lidar.X0)*FT-x,(np.array(fy)-lidar.Y0)*FT-y,P[:,2]]
def find(i):
    x,y,a=X[i]; g=at(np.array([x]),np.array([y]))[0]
    try: Q=cloud(x,y)
    except Exception as e: return (i,-1,0,0,0,x,y)
    h=Q[:,2]-g; m=(h>1.9)&(h<3.4); u=np.array([-np.sin(a),np.cos(a)]); v=np.array([np.cos(a),np.sin(a)]); A,C,h=Q[m,:2]@u,Q[m,:2]@v,h[m]; best=(0,0,0,0)
    for s in np.arange(-R+2.2,R-2,.25):
        k1=abs(A-s)<3.3
        if k1.sum()<12: continue
        for c in np.arange(-5,1.3,.25):
            near=k1&(abs(C-c)<1.7); k=near&(abs(A-s)<2.15)&(abs(C-c)<.78)
            if k.sum()<12: continue
            z=np.median(h[k]); lev=abs(h-z)<.16; n=len(np.unique(np.floor((A[k&lev]-s+3)*2)*50+np.floor((C[k&lev]-c+2)*2))); q=n-.5*(k&~lev).sum()/max(1,k.sum())*n-.15*((near&lev).sum()-(k&lev).sum())-.25*abs(s)
            if q>best[0]: best=(q,s,c,z)
    p=np.array([x,y])+u*best[1]+v*best[2]; return (i,*best,*p)
if __name__=='__main__':      # with two numbers, k and n, does every nth stretch of the list, so several can run at once
    k_,n_=map(int,sys.argv[1:3]) if len(sys.argv)>2 else (0,1); OUT=OUT.replace('.npy',f'_{k_}.npy') if n_>1 else OUT; lim=len(X); done=np.load(OUT) if os.path.exists(OUT) else np.zeros((0,7)); have=set(done[done[:,1]>=0,0].astype(int)); todo=[i for i in np.lexsort((X[:,0]//500,X[:,1]//500)) if i not in have and i%n_==k_][:lim]; rows=[tuple(r) for r in done if r[1]>=0]
    with ThreadPoolExecutor(10) as ex:
        for n,r in enumerate(ex.map(find,todo),1):
            rows.append(r)
            if n%200==0 or n==len(todo): np.save(OUT,np.array(rows)); q=np.array(rows)[:,1]; print(n,'of',len(todo),'found',(q>=12).sum(),'failed',(q<0).sum(),flush=True)
