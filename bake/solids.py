"""Small kit for drawing monuments as triangles: every function returns an (n, 3, 3) array in meters, wound to face outward."""
import numpy as np, shapely as sh, osmparts as op
def turn(a): c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1.]])
def quad(a,b,c,d): return np.array([[a,b,c],[a,c,d]],float)
def loft(rings,cap=(True,True)):
    "joins rings of equal length, listed bottom to top, each running counterclockwise"
    R=[np.asarray(r,float) for r in rings]; O=[]
    for a,b in zip(R,R[1:]): a1,b1=np.roll(a,-1,0),np.roll(b,-1,0); O+=[np.stack([a,a1,b1],1),np.stack([a,b1,b],1)]
    if cap[0]: r=R[0]; c=r.mean(0); O.append(np.stack([np.repeat(c[None],len(r),0),np.roll(r,-1,0),r],1))
    if cap[1]: r=R[-1]; c=r.mean(0); O.append(np.stack([np.repeat(c[None],len(r),0),r,np.roll(r,-1,0)],1))
    T=np.concatenate(O); k=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); return T[k>1e-6]
def circle(c,r,n=16,z=0.,ry=None,a0=0.): t=np.arange(n)*2*np.pi/n+a0; return np.c_[c[0]+r*np.cos(t),c[1]+(r if ry is None else ry)*np.sin(t),np.full(n,z)]
def lathe(c,prof,n=20,a0=0.): return loft([circle(c,max(r,.01),n,z,a0=a0) for r,z in prof])
def tube(P,r,n=8,cap=(True,True)):
    "round bar along a path; r may change along it"
    P=np.asarray(P,float); r=np.broadcast_to(np.asarray(r,float),(len(P),)); t=np.gradient(P,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; u=np.cross(t[0],[0,0,1.]); u=u if np.linalg.norm(u)>.05 else np.cross(t[0],[1.,0,0]); R=[]; a=np.arange(n)*2*np.pi/n
    for p,d,k in zip(P,t,r): u=u-d*(u@d); u/=np.linalg.norm(u); v=np.cross(d,u); R.append(p+k*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*v))
    return loft(R,cap)
def bar(a,b,w,h=None):
    "square bar between two points"
    a,b=np.asarray(a,float),np.asarray(b,float); h=h or w; d=(b-a)/np.linalg.norm(b-a); s=np.cross(d,[0,0,1.]); s=s if np.linalg.norm(s)>.02 else np.array([1.,0,0]); s/=np.linalg.norm(s); u=np.cross(s,d); q=np.array([[-1,-1],[-1,1],[1,1],[1,-1]])[::-1]*[w/2,h/2]; o=q[:,:1]*s+q[:,1:]*u; T=loft([a+o,b+o]); return out(T)
def box(c,u,L,W,z0,z1):
    "upright box: center, direction of its length, length, width, bottom, top"
    u=np.asarray(u,float)/np.hypot(*u); v=np.array([-u[1],u[0]]); c=np.asarray(c,float)[:2]; q=np.array([c+a*L/2*u+b*W/2*v for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]); return loft([np.c_[q,np.full(4,z)] for z in (z0,z1)])
def out(T):
    "turns every face of a convex solid outward"
    c=T.reshape(-1,3).mean(0); n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); f=(n*(T.mean(1)-c)).sum(1)<0; T=T.copy(); T[f]=T[f][:,::-1]; return T
def prism(P,z0,z1,bottom=False):
    "a flat outline, holes and all, raised between two heights"
    g=sh.geometry.polygon.orient(P); T=[op.walls(g,z0,z1),op.up(g,z1)]
    if bottom: T.append(op.up(g,z0)[:,::-1])
    return np.concatenate(T)
def slab(P,o,u,thick):
    "an upright outline (across, up) with thickness: o its corner on the ground, u the direction across; used for arches"
    u=np.asarray(u,float)/np.hypot(*u); v=np.array([-u[1],u[0]]); T=prism(P,-thick/2,thick/2,True); X=T.reshape(-1,3); Y=np.c_[o[0]+X[:,0]*u[0]-X[:,2]*v[0],o[1]+X[:,0]*u[1]-X[:,2]*v[1],o[2]+X[:,1]]; return Y.reshape(-1,3,3)
def sphere(c,r,n=12,m=8,zr=None): c=np.asarray(c,float); a=np.linspace(-np.pi/2,np.pi/2,m+1); return loft([circle(c,max(r*np.cos(b),.01),n,c[2]+(zr or r)*np.sin(b)) for b in a])
