"""Rebuilds one building's shape from laser points. The points become a height grid turned to face the building's walls. Grid cells that run smoothly into each other
form a surface; a jump in height starts a new one. Each surface gets straightened edges and the simplest form that fits it: level, a single slope or, for domes, bowls
and warped roofs, a mesh of triangles within about a foot of the readings. Walls drop from every edge to whatever lies below."""
import numpy as np,shapely as sh,numba as nb
from scipy import ndimage as nd
from scipy.spatial import Delaunay
from rasterio.features import shapes as rshapes,rasterize
from affine import Affine
import mapbox_earcut as ec
DEBUG=None
def turned(g,f):
    "applies f to every corner; rings are closed by hand, since rounding can leave the first and last a hair apart"
    if g.geom_type=='Polygon': return sh.Polygon(*[(lambda L:(L[0],L[1:]))([np.asarray(f(np.asarray(r.coords)[:-1])) for r in (g.exterior,*g.interiors)])][0]) if not g.is_empty else g
    if g.geom_type in ('MultiPolygon','GeometryCollection'): return sh.multipolygons([turned(q,f) for q in sh.get_parts(g) if q.geom_type=='Polygon'])
    return sh.transform(g,f)
@nb.njit(cache=True)
def spread(ix,iy,z,W,H):
    "middle 60 percent of the heights in each cell; z must be sorted"
    n=np.zeros((H,W),np.int32)
    for i in range(len(z)): n[iy[i],ix[i]]+=1
    k=np.zeros((H,W),np.int32); a=np.zeros((H,W)); b=np.zeros((H,W))
    for i in range(len(z)):
        y,x=iy[i],ix[i]
        if k[y,x]==int(n[y,x]*.2): a[y,x]=z[i]
        if k[y,x]==min(n[y,x]-1,int(n[y,x]*.8)): b[y,x]=z[i]
        k[y,x]+=1
    return b-a
def canopy(q,z,f,ground):
    "share of the outline under trees, and which readings are leaves: pulses split there and heights scatter, which roofs rarely do. Nothing over 26 m is taken for a tree"
    c=1.5; o=q.min(0)-2*c; ix,iy=((q-o)/c).astype(np.int32).T; W,H=int(ix.max())+3,int(iy.max())+3; s=np.argsort(z,kind='stable'); n=np.zeros((H,W)); k=np.zeros((H,W)); t=np.full((H,W),-1e9); np.add.at(n,(iy,ix),1); np.add.at(k,(iy,ix),~f); np.maximum.at(t,(iy,ix),z)
    sp=spread(ix[s],iy[s],z[s],W,H); ok=n>=3; r=nd.uniform_filter(np.where(ok,k/np.maximum(n,1),0),3)/np.maximum(nd.uniform_filter(ok*1.,3),1/9); hi=ok&(t>ground+3); v=hi&(t<ground+26)&(r>.25)&(nd.uniform_filter(sp,3)>.8); v=nd.binary_opening(v,iterations=1); v=nd.binary_dilation(v)&(r>.18)&(t<ground+26)
    return float(v.sum()/max(1,hi.sum())),v[iy,ix]
def turn(t): u,v=t[:,1]-t[:,0],t[:,2]-t[:,0]; return u[:,0]*v[:,1]-u[:,1]*v[:,0]
def facing(P):
    "main direction of the walls, 0 to 90 degrees"
    s=c=0.
    for p in sh.get_parts(P):
        X=np.asarray(p.exterior.coords); d=np.diff(X,axis=0); L=np.hypot(*d.T); t=np.arctan2(d[:,1],d[:,0])*4; s+=(L*np.sin(t)).sum(); c+=(L*np.cos(t)).sum()
    return np.arctan2(s,c)/4
@nb.njit(cache=True)
def cells(ix,iy,z,f,W,H):
    "per cell: highest reading that isn't a lone spike, lowest reading, and how many returns weren't first"
    n=np.zeros((H,W),np.int32); a=np.full((H,W),-1e9); b=np.full((H,W),-1e9); lo=np.full((H,W),1e9); k2=np.zeros((H,W),np.int32)
    for i in range(len(z)):
        y,x=iy[i],ix[i]; n[y,x]+=1; k2[y,x]+=not f[i]; lo[y,x]=min(lo[y,x],z[i])
        if z[i]>a[y,x]: b[y,x]=a[y,x]; a[y,x]=z[i]
        elif z[i]>b[y,x]: b[y,x]=z[i]
    for y in range(H):
        for x in range(W):
            if n[y,x]>=4 and a[y,x]-b[y,x]>1.5: a[y,x]=b[y,x]
    return n,a,lo,k2
@nb.njit(cache=True)
def grow(lab,Z,todo):
    "hand each leftover cell to the neighboring surface closest in height"
    H,W=lab.shape
    for it in range(400):
        ch=0; new=lab.copy()
        for y in range(H):
            for x in range(W):
                if lab[y,x] or not todo[y,x]: continue
                b=0;d=1e9
                for q in range(max(0,y-1),min(H,y+2)):
                    for p in range(max(0,x-1),min(W,x+2)):
                        if lab[q,p] and abs(Z[q,p]-Z[y,x])<d: d=abs(Z[q,p]-Z[y,x]); b=lab[q,p]
                if b: new[y,x]=b; ch+=1
        lab=new
        if not ch: break
    return lab
@nb.njit(cache=True)
def label(Z,ok,thr):
    H,W=Z.shape; L=np.zeros((H,W),np.int32); n=0; st=np.empty((H*W,2),np.int32)
    for y in range(H):
        for x in range(W):
            if L[y,x] or not ok[y,x]: continue
            n+=1; L[y,x]=n; st[0]=(y,x); k=1
            while k:
                k-=1; a=int(st[k,0]); b=int(st[k,1])
                for w in range(4):
                    q=a+(w==0)-(w==1); p=b+(w==2)-(w==3)
                    if 0<=q<H and 0<=p<W and ok[q,p] and not L[q,p] and abs(Z[q,p]-Z[a,b])<thr: L[q,p]=n; st[k]=(q,p); k+=1
    return L,n
def crisp(Z,inside,k=2,it=2):
    "each cell takes its height from the flattest or most evenly sloping 5-by-5 patch that holds it, so noise goes and edges stay sharp"
    H,W=Z.shape; n=(2*k+1)**2; sx=n*k*(k+1)/3; g=np.arange(-k,k+1.); a=np.ones(2*k+1)
    for _ in range(it):
        m0=Z[inside].mean() if inside.any() else 0; Q=Z-m0; f=lambda A,u,v:nd.correlate1d(nd.correlate1d(A,u,0,mode='nearest'),v,1,mode='nearest'); M=f(Q,a,a)/n; gx=f(Q,a,g)/sx; gy=f(Q,g,a)/sx; V=f(Q*Q,a,a)/n-M*M-(gx*gx+gy*gy)*sx/n; V=np.maximum(V,0)+1e-4*(gx*gx+gy*gy); best=np.full((H,W),1e18); out=Q.copy()
        for dy in range(-k,k+1):
            for dx in range(-k,k+1):
                sh_=lambda A:nd.shift(A,(dy,dx),order=0,mode='nearest',prefilter=False); v=sh_(V)*(1+.02*(dx*dx+dy*dy)); w=v<best; e=sh_(M)+sh_(gx)*dx+sh_(gy)*dy; best=np.where(w,v,best); out=np.where(w,e,out)
        Z=out+m0
    return Z
def facade(Z,got,lo,cell,inside,ground):
    "cells hit only on a wall: well above what's below and well under the roof beside them"
    hi=nd.maximum_filter(np.where(got,Z,-1e9),3); dn=nd.minimum_filter(np.where(~inside,ground,np.where(got,np.minimum(Z,lo),1e9)),3); return got&(hi-Z>1.2)&(Z-dn>1.2)
def square(C,lim=1.3):
    "edges that nearly follow the building's own directions are made to follow them, moving no corner more than about half a meter; curves keep their shape"
    X=sh.get_coordinates(C); K,inv=np.unique((X*1000).round().astype(np.int64),axis=0,return_inverse=True); inv=inv.ravel(); V=K/1000.; n=len(V); E=set(); o=0
    for g in C:
        for q in (g.exterior,*g.interiors):
            m=len(q.coords); i=inv[o:o+m]; o+=m; E.update((min(a,b),max(a,b)) for a,b in zip(i[:-1],i[1:]) if a!=b)
    E=np.array(sorted(E)); 
    if not len(E): return C
    d=abs(V[E[:,0]]-V[E[:,1]]); L=np.hypot(*d.T); o=np.argsort(-L); N=V.copy()
    for ax in (0,1):   # edges running along the other axis share this coordinate
        par=np.arange(n); lo=V[:,ax].copy(); hi=lo.copy(); w=np.zeros(n); sm=np.zeros(n)
        def f(a):
            while par[a]!=a: par[a]=par[par[a]]; a=par[a]
            return a
        for e in o:
            if d[e,ax]<=.34*d[e,1-ax]:
                a,b=E[e]; w[f(a)]+=L[e]; sm[f(a)]+=L[e]*(V[a,ax]+V[b,ax])/2; a,b=f(a),f(b)
                if a!=b and max(hi[a],hi[b])-min(lo[a],lo[b])<=lim: par[b]=a; lo[a]=min(lo[a],lo[b]); hi[a]=max(hi[a],hi[b]); w[a]+=w[b]; sm[a]+=sm[b]
        r=np.array([f(a) for a in range(n)]); k=w[r]>0; N[k,ax]=(sm[r]/np.maximum(w[r],1e-9))[k]
    N=np.where(abs(N-V)<=lim,N,V); return sh.make_valid(sh.set_coordinates(C.copy(),N[inv]))
def borders(L,n):
    "how many cell sides each pair of surfaces shares"
    a=np.r_[L[:-1].ravel(),L[:,:-1].ravel()]; b=np.r_[L[1:].ravel(),L[:,1:].ravel()]; w=(a!=b)&(a>0)&(b>0); a,b=a[w].astype(np.int64),b[w].astype(np.int64); k,c=np.unique(np.minimum(a,b)*(n+1)+np.maximum(a,b),return_counts=True); return dict(zip(k.tolist(),c.tolist()))
def tidy(L,Z,inside,cell,amin,ground):
    "small and thin patches join the neighbor they share the most edge with, and ragged borders are smoothed"
    full=L>0
    for it in range(6):
        u,L1=np.unique(L,return_inverse=True); L=L1.reshape(L.shape).astype(np.int32); n=int(L.max()); idx=np.arange(1,n+1)
        a=nd.sum_labels(inside,L,idx)*cell**2; h=nd.median(Z,L,idx); e=thick(L)*cell; t=nd.maximum(e,L,idx); D=borders(L,n); nb_={}
        for k,v in D.items(): p,q=k//(n+1),k%(n+1); nb_.setdefault(p,[]).append((v,q)); nb_.setdefault(q,[]).append((v,p))
        low=h<ground+2.6; bad=(a<amin)|(t<1.05)|(low&(t<2.3)); to=np.arange(n+1); ch=0
        for r in np.argsort(a):
            k=r+1
            if not bad[r] or k not in nb_: continue
            c=[(v/(1+.15*abs(h[q-1]-h[r])),q) for v,q in nb_[k] if not(low[r] and low[q-1] and t[r]<2.3) and to[q]!=k]
            if not c: continue
            q=max(c)[1]
            while to[q]!=q: q=to[q]
            if q!=k: to[k]=q; ch+=1
        for k in range(1,n+1):
            q=k
            while to[q]!=q: q=to[q]
            to[k]=q
        L=to[L].astype(np.int32)
        if not ch: break
    # smooth borders: each cell takes the surface that fills most of the meter or so around it
    r=max(1,int(round(1./cell))); u=np.unique(L[L>0]); best=np.zeros(L.shape); out=L.copy(); yy,xx=np.mgrid[-r:r+1,-r:r+1]; w=(xx*xx+yy*yy<=r*r+.3).astype(float); sl=nd.find_objects(L)
    for k in u:
        b=sl[k-1]; b=tuple(slice(max(0,q.start-r-1),q.stop+r+1) for q in b); v=nd.correlate((L[b]==k).astype(float),w,mode='constant'); g=v>best[b]; best[b]=np.where(g,v,best[b]); out[b]=np.where(g,k,out[b])
    return np.where(full,out,0).astype(np.int32)
def thick(L):
    "distance from each cell to the edge of its own surface, in cells"
    e=np.zeros(L.shape); sl=nd.find_objects(L)
    for k,b in enumerate(sl,1):
        if b is None: continue
        b=tuple(slice(max(0,q.start-1),q.stop+1) for q in b); m=L[b]==k; d=nd.distance_transform_edt(np.pad(m,1))[1:-1,1:-1]; e[b]=np.where(m,d,e[b])
    return e
def plane(x,y,z):
    w=np.ones(len(z),bool)
    for _ in range(5):
        A=np.c_[x[w],y[w],np.ones(w.sum())]; q=np.linalg.lstsq(A,z[w],rcond=None)[0]; r=abs(z-(q[0]*x+q[1]*y+q[2])); w=r<=max(np.quantile(r,.85),.03)
    return q,r
def carpet(P,at,X,Y,z,tol,cap):
    "triangles over the polygon, adding points where the miss is largest"
    B=[]
    for r in (P.exterior,*P.interiors):
        c=np.asarray(sh.segmentize(r,3.).coords)[:-1]; c=c if len(c)>3 else np.asarray(sh.segmentize(r,r.length/6).coords)[:-1]; B.append(c)
    B=np.concatenate(B); V=np.c_[B,at(B)]; todo=np.ones(len(z),bool)
    for it in range(14):
        D=Delaunay(V[:,:2],qhull_options='QJ Qbb Qc'); s=D.find_simplex(np.c_[X,Y]); t=D.transform[s]; b=np.einsum('nij,nj->ni',t[:,:2],np.c_[X,Y]-t[:,2]); b=np.c_[b,1-b.sum(1)]; e=abs((V[D.simplices[s],2]*b).sum(1)-z); e[(s<0)|~todo]=0
        if e.max()<tol or len(V)>=cap: break
        o=np.lexsort((-e,s)); f=o[np.r_[True,s[o][1:]!=s[o][:-1]]]; f=f[e[f]>max(tol,e.max()*.3)]; f=f[np.argsort(-e[f])][:max(8,cap-len(V))]; todo[f]=False; V=np.r_[V,np.c_[X[f],Y[f],z[f]]]
    S=D.simplices; c=V[S,:2].mean(1); sh.prepare(P); S=S[sh.contains_xy(P,c[:,0],c[:,1])]; T=V[S]; a=turn(T); T=T[abs(a)>1e-4]; a=a[abs(a)>1e-4]; T[a<0]=T[a<0][:,::-1]; return T,B
def levels(z,gap=1.1):
    "heights that most of the readings sit at, at least gap apart"
    z=np.sort(z); O=[]; left=np.ones(len(z),bool)
    while left.sum()>max(6,.03*len(z)) and len(O)<9:
        a=z[left]; j=np.searchsorted(a,a+.7,'right')-np.arange(len(a)); k=int(np.argmax(j)); m=float(np.median(a[k:k+j[k]])); O.append(m); left&=abs(z-m)>gap/2+.15
    O=np.sort(O); K=[O[0]] if len(O) else []
    for m in O[1:]:
        if m-K[-1]>=gap*.8: K.append(m)
    return np.array(K)
def jumble(Z,cell):
    "how much a surface tilts every which way within a few meters: 0 for level roofs, slopes and domes, toward 1 for a heap"
    sm=nd.gaussian_filter(Z,.8/cell); gx,gy=nd.sobel(sm,1)/8/cell,nd.sobel(sm,0)/8/cell; w=int(round(5/cell))|1; m=nd.uniform_filter(np.minimum(np.hypot(gx,gy),3),w); c=np.minimum(1,3/np.maximum(np.hypot(gx,gy),1e-6)); return np.where(m>.12,1-np.hypot(nd.uniform_filter(gx*c,w),nd.uniform_filter(gy*c,w))/np.maximum(m,1e-6),0)
def terrace(L,ZL,Z,inside,got,cell,steps=None):
    "a surface that is mostly level, or too jumbled to be a dome or a slope, is cut into flat steps; smooth curves are left alone"
    lap=abs(Z-nd.uniform_filter(Z,3)); sm=nd.gaussian_filter(Z,1.5); g=np.hypot(nd.sobel(sm,0),nd.sobel(sm,1))/8/cell; L=L.copy(); top=int(L.max()); J=jumble(Z,cell) if steps else None
    for k,b in enumerate(nd.find_objects(L),1):
        if b is None: continue
        m=L[b]==k
        if m.sum()*cell**2<20: continue
        c=nd.binary_erosion(m)&got[b]&inside[b]
        if c.sum()<16: continue
        z=Z[b][c]; lo,hi=np.quantile(z,[.1,.9])
        if hi-lo<.7: continue
        even=(g[b][c]<.1).mean(); jum=np.quantile(lap[b][c],.7); inc=np.median(g[b][c])
        heap=steps and J[b][c].mean()>.22
        if steps and not heap and (g[b][c]<.18).mean()>.15: yy,xx=np.nonzero(c); v=slice(None,None,max(1,len(z)//4000)); y_,x_,z_=yy[v]*cell,xx[v]*cell,z[v]; heap=min(np.quantile(plane(x_,y_,z_)[1],.8),np.quantile(curve(x_,y_,z_),.8))>.5   # setbacks run together: neither a slope nor a curve fits, and part of it is level
        if not (even>.5 or (jum>.08 and inc<.9) or heap): continue
        q=levels(z,steps if heap else 1.1)
        if len(q)<2: continue
        a=np.abs(nd.median_filter(ZL[b],5)[...,None]-q).argmin(-1); v=np.stack([nd.uniform_filter(((a==t)&m)*1.,5) for t in range(len(q))]); a=v.argmax(0); s_=L[b]
        for t in range(len(q)):
            w,n=nd.label((a==t)&m); s_[w>0]=w[w>0]+top; top+=n
    return L
def curve(x,y,z):
    "distance of each reading from the best-fitting simple curved surface"
    a,b=x-x.mean(),y-y.mean(); M=np.c_[a*a,a*b,b*b,a,b,np.ones(len(a))]; w=np.ones(len(a),bool)
    for _ in range(3): c=np.linalg.lstsq(M[w],z[w],rcond=None)[0]; r=abs(M@c-z); w=r<=max(.3,np.quantile(r,.8))
    return r
def bleed(L,Z,inside,cell,near,top):
    "cells along the outline that belong to a taller neighbor: thin strips far above the roof beside them, or strips that reach the height of the tower next door"
    out=np.zeros(L.shape,bool); n=int(L.max()); idx=np.arange(1,n+1); h=nd.median(Z,L,idx); a=nd.sum_labels(inside,L,idx)*cell**2; t=nd.maximum(thick(np.where(inside,L,0))*cell,L,idx); edge=nd.distance_transform_edt(inside)*cell<1.2; D=borders(L,n); nb_={}
    for k,v in D.items(): p,q=k//(n+1),k%(n+1); nb_.setdefault(p,[]).append((v,q)); nb_.setdefault(q,[]).append((v,p))
    for k in range(1,n+1):
        m=(L==k)&inside
        if a[k-1]>.3*a.sum() or k not in nb_ or not (m&edge).any(): continue
        low=h[max(nb_[k])[1]-1]; w=t[k-1]*2 if t[k-1]*2<8 else 99
        if w<3.4 and h[k-1]>low+4: out|=m; continue
        if w<8 and near is not None and h[k-1]>low+8:
            N=near[m&edge]; N=N[N>0]
            if len(N)>3 and (abs(np.median(N)-h[k-1])<max(8.,.2*(h[k-1]-low)) or np.median(N)>9000 and h[k-1]>top+15): out|=m
    return out
def build(p,P,ground,tanks=(),cell=None,tol=.3,amin=5.,cap=900,jump=1.,near=(),top=1e9,steps=None,hard=False):
    """p: x,y,z,first (meters). P: outline. ground: height of the lowest wall foot.
    -> triangles (n,3,3) with true heights, and the list of surfaces (polygon, middle height, lowest neighbor)"""
    P=sh.make_valid(P); th=facing(P); O=np.asarray(P.centroid.coords[0]); c,s=np.cos(th),np.sin(th); Q=np.array([[c,-s],[s,c]]); q=(p[:,:2]-O)@Q; R=turned(P,lambda a:(a-O)@Q)
    if cell is None:
        for cell in (.5,.75,1.,1.5,2.):
            if len(np.unique((q//cell).astype(int)@[100003,1]))*cell**2>.62*P.area: break
    b=R.bounds; pad=3*cell; x0,y0=b[0]-pad,b[1]-pad; W=int((b[2]-x0+pad)/cell)+1; H=int((b[3]-y0+pad)/cell)+1; ix=((q[:,0]-x0)/cell).astype(int); iy=((q[:,1]-y0)/cell).astype(int); w=(ix>=0)&(iy>=0)&(ix<W)&(iy<H)&(p[:,2]<480)
    for x,y,r in tanks: t=(np.array([x,y])-O)@Q; w&=np.hypot(q[:,0]-t[0],q[:,1]-t[1])>r+.6
    ix,iy,z,f=ix[w],iy[w],p[w,2],p[w,3]>0
    if len(z)<25: return None
    sv,leaf=canopy(q[w],z,f,ground)
    if sv>.45: return None      # mostly trees: nothing to build from
    if sv>.02: ix,iy,z,f=ix[~leaf],iy[~leaf],z[~leaf],f[~leaf]
    n,Z,lo,k2=cells(ix,iy,z,f,W,H); T_=Affine(cell,0,x0,0,cell,y0); inside=rasterize([(R,1)],out_shape=(H,W),transform=T_,fill=0,dtype='uint8',all_touched=True).astype(bool); got=(n>0)&inside
    if got.sum()<12: return None
    i=nd.distance_transform_edt(~got,return_distances=False,return_indices=True); Z0=Z; Z=Z[tuple(i)]; bad=facade(Z,got,lo,cell,inside,ground); got&=~bad; i=nd.distance_transform_edt(~got,return_distances=False,return_indices=True); Z=Z[tuple(i)]; M=nd.median_filter(Z,3); Z=np.where(abs(Z-M)>.6,M,Z); raw=Z; Z=crisp(Z,inside)
    m5=nd.median_filter(Z,5); full=inside|nd.binary_dilation(inside,iterations=3); i=nd.distance_transform_edt(~inside,return_distances=False,return_indices=True); Z=Z[tuple(i)]; ZL=nd.median_filter(Z,3)
    L,m=label(ZL,full,jump*max(.8,.95*cell)); L=tidy(L,ZL,inside,cell,amin,ground); NZ=None
    if near: NZ=rasterize([(turned(sh.buffer(g,1.6),lambda a:(a-O)@Q),h) for g,h in sorted(near,key=lambda a:a[1])],out_shape=(H,W),transform=T_,fill=0,dtype='float32')
    b_=bleed(L,ZL,inside,cell,NZ,top)
    if b_.any() and (got&~b_).sum()>12:
        got&=~nd.binary_dilation(b_); i=nd.distance_transform_edt(~got,return_distances=False,return_indices=True); Z=Z[tuple(i)]; ZL=nd.median_filter(Z,3); m5=nd.median_filter(Z,5); L,m=label(ZL,full,jump*max(.8,.95*cell)); L=tidy(L,ZL,inside,cell,amin,ground)
    L=tidy(terrace(L,ZL,Z,inside,got,cell,steps),ZL,inside,cell,max(amin,8.),ground)
    if steps: L=tidy(terrace(L,ZL,Z,inside,got,cell,steps),ZL,inside,cell,max(amin,12.),ground); JM=jumble(Z,cell)
    Lf=L.copy(); i=nd.distance_transform_edt(L==0,return_distances=False,return_indices=True); Lf=L[tuple(i)]
    V=[(sh.geometry.shape(g_),int(v)) for g_,v in rshapes(Lf.astype(np.int32),transform=T_)]; C=np.array([v for v,_ in V]); C=sh.coverage_simplify(C,.9 if cell<1 else 1.3*cell); C=square(C,1.3 if cell<1 else 2.); I=sh.intersection(C,R); X_=x0+(np.arange(W)+.5)*cell; Y_=y0+(np.arange(H)+.5)*cell; S=[]
    for (g0,k),gi in zip(V,I):
        m_=(L==k)&inside&got; 
        if m_.sum()<4: m_=(L==k)&inside
        if not m_.any(): continue
        e=nd.binary_erosion(L==k,iterations=1)&m_; m_=e if e.sum()>=max(6,.25*m_.sum()) else m_; yy,xx=np.nonzero(m_); zz=Z[m_]; o=abs(zz-m5[m_])<.6; o=o if o.sum()>max(8,.4*len(o)) else np.ones(len(zz),bool); yy,xx,zz=yy[o],xx[o],zz[o]; x,y=X_[xx],Y_[yy]
        zs=np.sort(zz); w=max(1,int(len(zs)*.7)); j=np.argmin(zs[w-1:]-zs[:len(zs)-w+1]); wd=zs[j+w-1]-zs[j]; lv=float(np.median(zs[j:j+w])); kind,pl=0,None
        rough_=float(np.median(abs(raw[m_]-Z[m_]))) if m_.any() else 0.
        if wd>.5:
            pl,r=plane(x,y,zz); 
            fl=abs(zz-lv); quad=curve(x,y,zz) if len(zz)>30 else r; bent=np.quantile(quad,.8)
            if np.quantile(r,.8)<.32 and np.hypot(*pl[:2])<3: kind=1
            elif (fl<.9).mean()>.85 and bent>.45*np.quantile(fl,.8): kind=0     # a level roof with equipment on it
            elif (r<.8).mean()>.9 and np.hypot(*pl[:2])<3 and bent>.45*np.quantile(r,.8): kind=1
            else: kind=2
            if steps and kind and JM[m_].mean()>.2 and np.quantile(fl,.7)<1.6: kind=0      # a small heap is drawn level
            if hard and kind==2: kind=0      # calm.py's last resort: every piece that is neither level nor a plain slope is drawn level
        for g_ in sh.get_parts(gi):
            if g_.geom_type=='Polygon' and g_.area>.4: S.append(dict(g=g_,k=k,kind=kind,lv=lv,pl=pl,xyz=(x,y,zz),rough=rough_))
    if not S: return None
    byk={}
    for q_ in S: byk.setdefault(q_['k'],q_)
    IZ={}
    def at(k,X):
        q_=byk[k]
        if q_['kind']==0: return np.full(len(X),q_['lv'])
        if q_['kind']==1: return X@q_['pl'][:2]+q_['pl'][2]
        if k not in IZ: m_=(L==k)&got&inside&(abs(Z-m5)<.9); e=nd.binary_erosion(L==k,iterations=max(1,int(round(.8/cell))))&m_; m_=e if e.sum()>.3*m_.sum() and e.sum()>5 else m_ if m_.any() else L==k; j=nd.distance_transform_edt(~m_,return_distances=False,return_indices=True); IZ[k]=nd.uniform_filter(nd.median_filter(Z[tuple(j)],3),3)
        jx=np.clip((X[:,0]-x0)/cell-.5,0,W-1.001); jy=np.clip((X[:,1]-y0)/cell-.5,0,H-1.001); u,v=jx.astype(int),jy.astype(int); a_,b_=jx-u,jy-v; A=IZ[k]; return A[v,u]*(1-a_)*(1-b_)+A[v,u+1]*a_*(1-b_)+A[v+1,u]*(1-a_)*b_+A[v+1,u+1]*a_*b_
    if DEBUG is not None: DEBUG.append(dict(Z0=Z0,raw=raw,Z=Z,L=L,got=got,inside=inside,S=S,R=R,x0=x0,y0=y0,cell=cell))
    tr=sh.STRtree([q_['g'] for q_ in S]); ks=np.array([q_['k'] for q_ in S])
    def who(M_,k,inn):
        o=np.full(len(M_),-1); i_,j_=tr.query(sh.points(M_),'intersects'); w=ks[j_]!=k; o[i_[w]]=ks[j_[w]]; e=np.flatnonzero((o<0)&inn)
        if len(e): own=np.zeros(len(M_),bool); own[i_[~w]]=True; e=e[~own[e]]; o[e]=ks[tr.nearest(sh.points(M_[e]))] if len(e) else -1
        o[(o==k)]=-2; return o
    sh.prepare(R); T=[]; out=[]
    back=lambda X:np.asarray(X)@Q.T+O
    for q_ in S:
        g_=sh.geometry.polygon.orient(q_['g']); k=q_['k']; low=1e9; RG=[]; t0=len(T)
        if q_['lv']<ground+1.6 and q_['kind']<2: continue        # open ground inside the outline
        if q_['kind']==2:
            x,y,zz=q_['xyz']; w=sh.contains_xy(g_.buffer(.2),x,y)
            if w.sum()<4: w[:]=True
            if w.sum()>6000: w&=np.random.default_rng(0).random(len(w))<6000/w.sum()
            t,_=carpet(g_,lambda X:at(k,X),x[w],y[w],zz[w],float(np.clip(3.5*q_['rough'],tol if g_.area<400 else tol*1.4,1.6)),int(min(cap,40+g_.area/3.5))); step=3.
        else:
            v=np.concatenate([np.asarray(r.coords)[:-1] for r in (g_.exterior,*g_.interiors)]); e=np.cumsum([len(r.coords)-1 for r in (g_.exterior,*g_.interiors)]).astype(np.uint32); f_=ec.triangulate_float64(v,e).reshape(-1,3); t=np.concatenate([v[f_],at(k,v)[f_][...,None]],2) if len(f_) else np.zeros((0,3,3)); step=None
            if len(t): a=turn(t); t[a<0]=t[a<0][:,::-1]; t=t[abs(a)>1e-5]
        T.append(t)
        for r in (g_.exterior,*g_.interiors):
            c_=np.asarray((sh.segmentize(r,step) if step else r).coords); A,B=c_[:-1],c_[1:]; d=B-A; ln=np.hypot(*d.T); o=ln>.02; A,B,d,ln=A[o],B[o],d[o],ln[o]; nrm=np.c_[d[:,1],-d[:,0]]/ln[:,None]; zA,zB=at(k,A),at(k,B); mid=(A+B)/2+nrm*.12; inn=sh.contains_xy(R,mid[:,0],mid[:,1]); nk=who(mid,k,inn); LO=np.full(len(A),np.nan)
            for e_,(a_,b_,za,zb,i_,m_) in enumerate(zip(A,B,zA,zB,inn,nk)):
                if m_>=0:
                    zl=at(m_,np.array([a_,b_])); l0,l1=zl; zlv=byk[m_]
                    if zlv['lv']<ground+1.6 and zlv['kind']<2: l0=l1=ground
                    elif za<=l0+.05 and zb<=l1+.05: continue
                    else: l0=min(l0,za)-.25; l1=min(l1,zb)-.25
                else: l0=l1=ground
                low=min(low,l0,l1)
                if za-l0<.03 and zb-l1<.03: continue
                LO[e_]=min(l0,l1); T.append(np.array([[[*a_,l0],[*b_,l1],[*b_,zb]],[[*a_,l0],[*b_,zb],[*a_,za]]]))
            RG.append((back(A),LO))
        m_=None
        if q_['kind']: m_=np.concatenate(T[t0:]).copy(); m_[...,:2]=back(m_[...,:2])
        out.append(dict(g=turned(g_,back),z=q_['lv'] if q_['kind']==0 else float(np.median(q_['xyz'][2])),low=low if low<1e8 else ground,rings=None if q_['kind'] else RG,T=m_))
    if not T: return None
    T=np.concatenate(T); T[...,:2]=T[...,:2]@Q.T+O; e=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); return T[e>1e-4],out
