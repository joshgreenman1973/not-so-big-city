"""The Statue of Liberty from the 2017 laser scan: about 2,300 readings on the statue and 70,000 on the fort and pedestal. The robe is a smooth surface fitted to the readings
(distance from a central axis, by direction and height); the head, right arm, torch, tablet and crown are simple solids placed on their readings. Sizes the scan can't settle
come from the National Park Service: top of the base to the torch 151 feet 1 inch; head 17 feet 3 inches from chin to crown and 10 feet across."""
import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sl, solids as so
from scipy.interpolate import PchipInterpolator as pch
C=np.array([18256.5,21759.5]); FT=.3048; COPPER,GOLD=1,2
AZ=[48.,53,57.5,63.5,69.5,72.5,75.5,77.7]; AX=pch(AZ,[.2,.2,1.5,1.8,1.3,.9,.4,.3]); AY=pch(AZ,[.2,.3,0,-.3,.1,.1,.05,0])
def robe(p,z0,z1,nt=60,dz=.7):
    "r(direction, height) by least squares, kept smooth, with stray readings weighted down"
    h=np.clip(p[:,2],48,77.7); ax,ay=AX(h),AY(h); q=p[:,:2]-np.c_[ax,ay]; r=np.hypot(*q.T); t=np.arctan2(q[:,1],q[:,0])%(2*np.pi)
    nz=int(round((z1-z0)/dz))+1; Z=np.linspace(z0,z1,nz); f=t/(2*np.pi)*nt; g=np.clip((p[:,2]-z0)/(Z[1]-Z[0]),0,nz-1.001); i,j=f.astype(int),g.astype(int); a,b=f-i,g-j; n=np.arange(len(p)); K=lambda i,j:(i%nt)+j*nt
    M=sp.csr_matrix((np.r_[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b],(np.r_[n,n,n,n],np.r_[K(i,j),K(i+1,j),K(i,j+1),K(i+1,j+1)])),(len(p),nt*nz)); I,J=np.meshgrid(np.arange(nt),np.arange(nz)); I,J=I.ravel(),J.ravel(); m=len(I)
    L1=sp.csr_matrix((np.r_[-2*np.ones(m),np.ones(m),np.ones(m)],(np.r_[:m,:m,:m],np.r_[K(I,J),K(I+1,J),K(I-1,J)])),(m,m)); w=(J>0)&(J<nz-1); k=np.arange(w.sum()); L2=sp.csr_matrix((np.r_[-2*np.ones(len(k)),np.ones(len(k)),np.ones(len(k))],(np.r_[k,k,k],np.r_[K(I[w],J[w]),K(I[w],J[w]+1),K(I[w],J[w]-1)])),(len(k),m))
    W=np.ones(len(p))
    for _ in range(12):
        A=M.T@sp.diags(W)@M+1.6*L1.T@L1+1.1*L2.T@L2+1e-4*sp.eye(m); x=sl.spsolve(A.tocsc(),M.T@(W*r)); e=r-M@x; W=1/(1+(np.where(e>0,e,e*.8)/.35)**2)
    R=x.reshape(nz,nt); th=np.arange(nt)*2*np.pi/nt; X,Y=AX(np.clip(Z,48,77.7)),AY(np.clip(Z,48,77.7)); return R,Z,th,X,Y,e
def build(p,top):
    "p: readings (x, y, height); top: height of the top of the base"
    q=np.c_[p[:,:2]-C,p[:,2]]; q=q[q[:,2]>top+.1]; T=[]
    tab=(q[:,0]>4.6)&(q[:,1]>1.2)&(q[:,2]>65)&(q[:,2]<74); arm=(q[:,2]>75.5)&(q[:,1]<-3.2)|(q[:,2]>77.5); b=q[~tab&~arm]; R,Z,th,X,Y,e=robe(b,top-.05,77.6)
    n=108; t2=np.arange(n)*2*np.pi/n; R=np.array([np.interp(t2,np.r_[th,2*np.pi],np.r_[r,r[0]]) for r in R]); th=t2; zz=Z[:,None]   # the folds are drawn: the readings are too far apart to show them
    low=np.clip((69-zz)/5,0,1); up=1-low; fold=low*.17*np.sin(19*th+1.3*np.sin(3*th+1)+.05*(zz-48))*(.65+.35*np.sin(5*th+2))+up*.12*np.sin(9*th+.62*(zz-69)+.8*np.sin(2*th)); R=np.maximum(R+fold*np.clip((zz-top)/2+.5,.5,1),.6)
    s=np.clip((Z-75.4)/2.2,0,1)**1.6; R=R*(1-s[:,None])+np.minimum(R,1.55)*s[:,None]   # shoulders draw in to the neck
    T.append((so.loft([np.c_[x+r*np.cos(th),y+r*np.sin(th),np.full(len(th),z)] for r,z,x,y in zip(R,Z,X,Y)],(False,True)),COPPER))
    f=np.radians(-31); F=np.array([np.cos(f),np.sin(f),0]); S=np.array([-F[1],F[0],0]); hc=np.array([.95,-.55,79.6])   # which way she faces, from the spread of the crown's rays
    head=[]
    for a in np.linspace(-1,1,15): k=np.sqrt(max(0,1-a*a))**.8; c=hc+[0,0,a*17.25*FT/2]+F*(.12-.25*a); head.append(so.circle(c,max(k*1.72,.02),18,c[2],max(k*1.52,.02))@np.eye(3)); h=head[-1]; d=h[:,:2]-c[:2]; h[:,:2]=c[:2]+d[:,:1]*F[:2]+d[:,1:]*S[:2]
    T.append((so.loft(head),COPPER)); T.append((so.tube([hc+[0,0,-4.6],hc+[0,0,-1.4]]-F*.15,[1.7,1.15],12),COPPER))
    T.append((so.tube([hc+F*1.55+[0,0,.4],hc+F*2.05+[0,0,-.35]],[.12,.26],6),COPPER))   # nose
    d0=hc+[0,0,1.05]; tilt=np.radians(14); ring=[]
    for t in np.radians(np.arange(-105,106,15)): ring.append(d0+(F*np.cos(t)*1.95+S*np.sin(t)*1.72)*np.cos(tilt)+[0,0,1.95*np.cos(t)*np.sin(tilt)*.4])
    ring=np.array(ring); T.append((so.tube(ring,.34,6),COPPER)); T.append((so.tube(ring+[0,0,.62],.26,6),COPPER))
    for t in np.radians(np.arange(-75,76,25)):
        o=(F*np.cos(t)+S*np.sin(t))*np.cos(np.radians(26))+[0,0,np.sin(np.radians(26))]; a=d0+(F*np.cos(t)*1.95+S*np.sin(t)*1.72)*.95+[0,0,.5]; T.append((so.tube([a,a+o*2.75],[.27,.05],4),COPPER))
    ha=np.array([4.9,2.0,66.8]); T.append((so.tube([[2.0,3.6,72.6],[3.3,4.3,69.3],[4.3,3.4,67.4],ha],[1.5,1.35,1.0,.62],10),COPPER)); T.append((so.sphere(ha,.72,8,6),COPPER))   # left forearm and hand, under the tablet
    T.append((so.sphere([-1.3,-3.2,74.6],2.0,14,10),COPPER))
    # right arm: from the shoulder to the hand, through the middle of its readings
    A=np.array([[-1.3,-3.2,74.6],[-1.75,-4.0,77.4],[-1.45,-4.7,80.2],[-1.0,-5.6,83.0],[-.62,-6.7,85.4],[-.35,-7.5,86.9]]); T.append((so.tube(A,[2.0,1.75,1.45,.95,.72,.62],12),COPPER))
    t=np.array([-.30,-7.8]); T.append((so.lathe(C*0+t,[(.42,85.6),(.5,87.0),(.75,87.6),(1.65,88.15),(1.78,88.3),(1.78,89.35),(1.62,89.35),(1.62,88.6),(.95,88.6),(1.05,90.1),(1.15,90.6)],18),COPPER))
    tip=top+151.083*FT; T.append((so.lathe(t,[(.95,90.6),(1.2,91.2),(1.1,91.9),(.7,92.7),(.32,93.3),(.03,tip)],12),GOLD))
    k=q[tab]; c=k.mean(0); u,s_,v=np.linalg.svd(k-c); n=v[2]; n=n if n@F>0 else -n; up=np.array([0,0,1.])-n*n[2]; up/=np.linalg.norm(up); long=v[0] if abs(v[0]@up)>.5 else v[1]; long=long if long[2]>0 else -long; wd=np.cross(long,n); H,W_,D=23.58*FT,13.58*FT,2*FT; a=(k-c)@long; b_=(k-c)@wd; c=c+long*(a.max()+a.min())/2+wd*(b_.max()+b_.min())/2-n*D/2
    v8=np.array([c+x*wd*W_/2+y*n*D/2 for x,y in ((-1,-1),(1,-1),(1,1),(-1,1))]); T.append((so.out(so.loft([v8-long*H/2,v8+long*H/2])),COPPER))
    info=dict(robe=len(b),miss=float(np.median(abs(e))),within=float((abs(e)<.5).mean()),tablet=(len(k),np.round(n,2).tolist(),np.round(long,2).tolist(),np.round([np.ptp(a),np.ptp(b_)],1).tolist())); return [(t_+np.r_[C,0],k_) for t_,k_ in T],info
