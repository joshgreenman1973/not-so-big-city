"""How closely a building's modelled roof follows the 2017 laser scan. zmap() draws triangles into a half-meter height grid; score() compares laser returns with it."""
import sys; sys.path.insert(0,'bake')
import numpy as np,numba as nb,glob,json,os,pickle
from multiprocessing import Pool
@nb.njit(cache=True)
def zmap(T,x0,y0,W,H,c):
    Z=np.full((H,W),-1e9)
    for t in range(len(T)):
        ax,ay,az=T[t,0,0]-x0,T[t,0,1]-y0,T[t,0,2]; bx,by,bz=T[t,1,0]-x0,T[t,1,1]-y0,T[t,1,2]; dx,dy,dz=T[t,2,0]-x0,T[t,2,1]-y0,T[t,2,2]
        D=(bx-ax)*(dy-ay)-(dx-ax)*(by-ay)
        if D<1e-7: continue     # walls and undersides
        i0=max(0,int((min(ax,bx,dx))/c-.5));i1=min(W-1,int((max(ax,bx,dx))/c+.5)); j0=max(0,int((min(ay,by,dy))/c-.5));j1=min(H-1,int((max(ay,by,dy))/c+.5))
        for j in range(j0,j1+1):
            y=(j+.5)*c
            for i in range(i0,i1+1):
                x=(i+.5)*c; u=((x-ax)*(dy-ay)-(dx-ax)*(y-ay))/D; v=((bx-ax)*(y-ay)-(x-ax)*(by-ay))/D
                if u>=-1e-6 and v>=-1e-6 and u+v<=1.000001:
                    z=az+u*(bz-az)+v*(dz-az)
                    if z>Z[j,i]: Z[j,i]=z
    return Z
@nb.njit(cache=True)
def miss(Z,px,py,pz,x0,y0,c):
    "for each point, how far it is above (+) or below the surface, taking the best of the nine cells around it"
    H,W=Z.shape; r=np.full(len(px),np.nan)
    for k in range(len(px)):
        i=int((px[k]-x0)/c); j=int((py[k]-y0)/c); b=1e9; lo=1e9; hi=-1e9
        for q in range(max(0,j-1),min(H,j+2)):
            for p in range(max(0,i-1),min(W,i+2)):
                z=Z[q,p]
                if z>-1e8:
                    if abs(pz[k]-z)<abs(b): b=pz[k]-z
                    lo=min(lo,z);hi=max(hi,z)
        if b<1e8: r[k]=0. if lo<=pz[k]<=hi else b
        else: r[k]=99.
    return r
def points(cols=None):
    "building number -> laser returns (x, y, z, is it a first return). Heights NAVD88 metres"
    P={}
    for f in cols or glob.glob('work/lidar/*.npz'):
        z=np.load(f); ox,oy=z['o'][:2]; x=z['x']/20.+ox; y=z['y']/20.+oy; h=z['z']/50.; fr=(z['f']&3)==1; s=np.r_[0,np.cumsum(z['cnt'])]
        for i,a,b in zip(z['ids'],s,s[1:]): P.setdefault(int(i),[]).append(np.c_[x[a:b],y[a:b],h[a:b],fr[a:b]])
    return P
def score(T,p,c=.5):
    "share of first returns within a meter of the surface, and the average miss (capped at 15 m)"
    p=p[(p[:,3]>0)&(p[:,2]<480)]
    if len(p)<10: return None
    x0,y0=p[:,0].min()-1,p[:,1].min()-1; W=int((p[:,0].max()-x0+1)/c)+1; H=int((p[:,1].max()-y0+1)/c)+1; Z=zmap(T,x0,y0,W,H,c); r=miss(Z,p[:,0],p[:,1],p[:,2],x0,y0,c); return float(np.mean(abs(r)<1)),float(np.minimum(abs(r),15).mean()),len(p),r

def roofonly(p,c=.5,up=1.5):
    "drops returns off walls: anything more than 1.5 m below another return within about a meter"
    from scipy import ndimage as nd
    x=((p[:,0]-p[:,0].min())/c).astype(int); y=((p[:,1]-p[:,1].min())/c).astype(int); g=np.full((y.max()+1,x.max()+1),-1e9); np.maximum.at(g,(y,x),p[:,2]); g=nd.maximum_filter(g,footprint=np.hypot(*np.mgrid[-2:3,-2:3])<=2.05); return p[g[y,x]-p[:,2]<=up]
