"""Recover roof pitch from the 2017 laser scan, one roof tier at a time.
For each tier: take laser returns at least 0.4 m inside its outline. Hold out every 4th point. Fit flat / lean-to / gable / hip on the rest by trimmed least squares
(best-fitting 80%, so chimneys, dormers and overhanging trees don't steer the plane). Keep a pitched form only if it clearly beats flat. Score everything on the held-out points."""
import numpy as np, numba as nb, glob, sys, os, time
from multiprocessing import Pool
@nb.njit(cache=True)
def inside(px,py,X,Y,marg):
    n=len(X); c=False; d2=1e18; j=n-1
    for i in range(n):
        xi,yi,xj,yj=X[i],Y[i],X[j],Y[j]
        if (yi>py)!=(yj>py) and px<(xj-xi)*(py-yi)/(yj-yi)+xi: c=not c
        dx=xj-xi;dy=yj-yi;L=dx*dx+dy*dy;t=0. if L==0 else min(1.,max(0.,((px-xi)*dx+(py-yi)*dy)/L)); ex=xi+t*dx-px;ey=yi+t*dy-py; d2=min(d2,ex*ex+ey*ey); j=i
    return c and d2>marg*marg
@nb.njit(cache=True)
def trimmed(f,z,w):
    # z ~ a + b*f, reweighted on the closest 80%
    n=len(z); a=0.;b=0.
    r=np.empty(n)
    for it in range(6):
        sw=sf=sz=sff=sfz=0.
        for i in range(n):
            if w[i]: sw+=1;sf+=f[i];sz+=z[i];sff+=f[i]*f[i];sfz+=f[i]*z[i]
        den=sw*sff-sf*sf
        if den<1e-9: b=0.;a=sz/max(sw,1.)
        else: b=(sw*sfz-sf*sz)/den;a=(sz-b*sf)/sw
        for i in range(n): r[i]=abs(z[i]-a-b*f[i])
        cut=np.partition(r,int(n*.8))[int(n*.8)]
        for i in range(n): w[i]=r[i]<=cut
    s=0.;k=0
    for i in range(n):
        if r[i]<=cut: s+=r[i]*r[i];k+=1
    return a,b,(s/max(k,1))**.5
@nb.njit(cache=True)
def score(f,z,a,b):
    # trimmed RMS and share within 0.5 m on held-out points
    n=len(z)
    if n<4: return -1.,-1.
    r=np.abs(z-a-b*f); q=np.sort(r)[:max(1,int(n*.8))]; return (q*q).mean()**.5,(r<.5).mean()
@nb.njit(cache=True)
def fit(px,py,pz,X,Y):
    """returns kind,theta,u0,v0,halfU,halfV,inset, eave z, slope b (z = a + b*f), rms, flat z, flat rms, held-out rms (chosen, flat), within-half-metre (chosen, flat), n"""
    out=np.zeros(19); n0=len(px)
    # dominant direction from edge lengths (angle mod 90, folded 4x)
    s=c=0.; j=len(X)-1
    for i in range(len(X)):
        dx=X[i]-X[j];dy=Y[i]-Y[j];L=(dx*dx+dy*dy)**.5;t=np.arctan2(dy,dx)*4;s+=L*np.sin(t);c+=L*np.cos(t);j=i
    th=np.arctan2(s,c)/4; ct,st=np.cos(th),np.sin(th); U=X*ct+Y*st; V=-X*st+Y*ct; u0=(U.min()+U.max())/2;v0=(V.min()+V.max())/2;hu=(U.max()-U.min())/2;hv=(V.max()-V.min())/2
    pu=px*ct+py*st-u0; pv=-px*st+py*ct-v0
    tr=np.arange(n0)%4!=0; te=~tr; z=pz[tr]; zt=pz[te]; n=len(z); u=pu[tr];v=pv[tr];ut=pu[te];vt=pv[te]; w=np.ones(n,nb.boolean); zero=np.zeros(n); zt0=np.zeros(len(zt))
    # dominant level: the 0.6 m band holding the most returns, so a few wall or canopy hits can't drag a flat roof
    zs=np.sort(z); lo=0; bc=0; med=zs[n//2]
    for hi in range(n):
        while zs[hi]-zs[lo]>.6: lo+=1
        if hi-lo+1>bc: bc=hi-lo+1; med=zs[lo:hi+1].mean()
    for i in range(n): w[i]=abs(z[i]-med)<3
    a,_,fr=trimmed(zero,z,w); lv=med; out[10]=a;out[11]=fr;out[13],out[15]=score(zt0,zt,a,0.); out[7]=a;out[9]=fr;out[12]=out[13];out[14]=out[15]; out[16]=n0; out[17]=lv; out[18]=bc/n; out[1]=th;out[2]=u0;out[3]=v0;out[4]=hu;out[5]=hv
    if fr<.12 or n<12: return out
    best=fr; bk=0
    for o in range(2):                              # ridge along u (o=0) or along v (o=1)
        if o==0: al,ac,atl,atc,L,W=u,v,ut,vt,hu,hv
        else: al,ac,atl,atc,L,W=v,u,vt,ut,hv,hu
        # lean-to: linear across
        for i in range(n): w[i]=abs(z[i]-a)<3.5
        A,B,r=trimmed(ac,z,w)
        if r<best*.85 and abs(B)*2*W>.25 and abs(B)<.6: best=r;bk=1;out[0]=1;out[6]=0;out[7]=A;out[8]=B;out[9]=r;out[1]=th+(0 if o==0 else np.pi/2);cho=o;off=0.;ins=-1.
        for k in range(-3,4):
            of=k*W*.1
            f=-np.abs(ac-of)
            for i in range(n): w[i]=abs(z[i]-a)<3.5
            A,B,r=trimmed(f,z,w)
            if B>.12 and B<2.2 and B*W>.5 and r<best*(.8 if bk==0 else .93): best=r;bk=2;out[0]=2;out[6]=of;out[7]=A;out[8]=B;out[9]=r;out[1]=th+(0 if o==0 else np.pi/2);cho=o;off=of;ins=-1.
        if L>=W*.95:                                  # hip: four equal slopes, optional short ridge
            for q in range(3):
                rl=max(0.,L-W)*(1. if q==0 else .5 if q==1 else 1.35)
                f=-np.maximum(np.abs(ac),np.abs(al)-rl)
                for i in range(n): w[i]=abs(z[i]-a)<3.5
                A,B,r=trimmed(f,z,w)
                if B>.12 and B<2.2 and B*W>.5 and r<best*(.8 if bk==0 else .9): best=r;bk=3;out[0]=3;out[6]=rl;out[7]=A;out[8]=B;out[9]=r;out[1]=th+(0 if o==0 else np.pi/2);cho=o;off=0.;ins=rl
    if bk==0: return out
    if cho==0: al,ac=ut,vt
    else: al,ac=vt,ut
    if bk==1: f=ac.copy()
    elif bk==2: f=-np.abs(ac-off)
    else: f=-np.maximum(np.abs(ac),np.abs(al)-ins)
    out[12],out[14]=score(f,zt,out[7],out[8])
    # must hold up on points the fit never saw
    if not(out[12]<out[13]*.8 and out[12]<.75 or (bk==1 and out[12]<out[13]*.75)): out[0]=0;out[1]=th;out[6]=0;out[7]=out[10];out[8]=0;out[9]=fr;out[12]=out[13];out[14]=out[15];return out
    # record centre in the chosen axis frame
    if cho==1: out[2],out[3]=v0,-u0; out[4],out[5]=hv,hu; out[8]=out[8] if bk!=1 else out[8]*-1; out[6]=out[6] if bk!=2 else -out[6]
    return out
@nb.njit(cache=True)
def tiers(px,py,pz,XY,ro,rh,r0,r1,out,unused):
    for r in range(r0,r1):
        out[r-r0,0]=-1
        if rh[r]: continue
        X=XY[ro[r]:ro[r+1],0]/500.;Y=XY[ro[r]:ro[r+1],1]/500.; ox,oy=X[0],Y[0]; X=X-ox;Y=Y-oy
        m=np.zeros(len(px),nb.boolean)
        x0,x1,y0,y1=X.min(),X.max(),Y.min(),Y.max()
        for i in range(len(px)):
            x=px[i]-ox;y=py[i]-oy
            if x>x0 and x<x1 and y>y0 and y<y1 and inside(x,y,X,Y,.4): m[i]=True
        # holes belonging to this tier follow it immediately
        q=r+1
        while q<r1 and rh[q]:
            HX=XY[ro[q]:ro[q+1],0]/500.-ox;HY=XY[ro[q]:ro[q+1],1]/500.-oy
            for i in range(len(px)):
                if m[i] and inside(px[i]-ox,py[i]-oy,HX,HY,0.): m[i]=False
            q+=1
        k=m.sum()
        if k<8: out[r-r0,16]=k; continue
        # long tiers: cap points for speed, evenly
        idx=np.flatnonzero(m)
        if len(idx)>1200: idx=idx[::len(idx)//1200+1]
        rng=np.arange(len(idx)); 
        for i in range(len(rng)): rng[i]=(i*7919+13)%len(idx)          # scatter so the 1-in-4 holdout is spatially mixed
        if len(np.unique(rng))==len(idx): idx=idx[rng]
        out[r-r0]=fit(px[idx]-ox,py[idx]-oy,pz[idx],X,Y); out[r-r0,16]=k
@nb.njit(cache=True)
def nowalls(x,y,z):
    """drop columns of returns that climb a wall: any 0.75 m cell whose returns span more than 1.2 m"""
    n=len(x); k=np.empty(n,np.int64); x0,y0=x.min(),y.min()
    for i in range(n): k[i]=int((x[i]-x0)/.75)*1000003+int((y[i]-y0)/.75)
    o=np.argsort(k); keep=np.ones(n,nb.boolean); i=0
    while i<n:
        j=i;lo=hi=z[o[i]]
        while j<n and k[o[j]]==k[o[i]]: lo=min(lo,z[o[j]]);hi=max(hi,z[o[j]]);j+=1
        if hi-lo>1.2:
            for q in range(i,j): keep[o[q]]=False
        i=j
    return keep
def init():
    global C,ro
    C={k:v for k,v in np.load('work/city.npz').items()}; ro=np.r_[0,np.cumsum(C['rn'].astype(np.int64))]
def do(ids,cnt,x,y,z):
    o=np.r_[0,np.cumsum(cnt)]; R=[];I=[]
    for j,i in enumerate(ids):
        a,b=C['br'][i],C['br'][i+1]
        if a==b: continue
        t=np.zeros((b-a,19)); s=slice(o[j],o[j+1]); X_,Y_,Z_=x[s],y[s],z[s]; k_=nowalls(X_,Y_,Z_); tiers(X_[k_],Y_[k_],Z_[k_],C['xy'],ro,C['rh'],a,b,t,0); R.append(t); I.append(np.arange(a,b))
    return (np.concatenate(I),np.concatenate(R).astype(np.float32)) if R else (np.zeros(0,int),np.zeros((0,19),np.float32))
def one(a):
    f,multi=a; d=np.load(f); ids=d['ids']; fl=d['f']; q=(fl&3)==(fl>>2); own=np.repeat(np.arange(len(ids)),d['cnt'])[q]; cnt=np.bincount(own,minlength=len(ids)); nz=cnt>0; ids=ids[nz]; cnt=cnt[nz]; ox,oy,_=d['o']; x=d['x'][q]/20.+ox;y=d['y'][q]/20.+oy;z=d['z'][q]/50.; s=np.isin(ids,multi); pt=np.repeat(s,cnt)
    I,R=do(ids[~s],cnt[~s],x[~pt],y[~pt],z[~pt]); return I,R,(np.repeat(ids[s],cnt[s]),x[pt],y[pt],z[pt])
if __name__=='__main__':
    t=time.time(); fs=sorted(glob.glob('work/lidar/*.npz'),key=lambda f:-os.path.getsize(f)); fs=fs[:int(sys.argv[1])] if len(sys.argv)>1 else fs
    al=np.concatenate([np.load(f)['ids'] for f in fs]); u,c=np.unique(al,return_counts=True); multi=u[c>1]; print(len(fs),'columns',len(u),'buildings with laser points; straddling columns',len(multi),flush=True)
    nr=np.load('work/city.npz')['rn'].shape[0]; O=np.full((nr,19),np.nan,np.float32); P=[]
    with Pool(int(os.environ.get('NP','8')),init) as p:
        for I,R,s in p.imap_unordered(one,[(f,multi) for f in fs]): O[I]=R; P.append(s)
    init(); i,x,y,z=map(np.concatenate,zip(*P)); o=np.argsort(i,kind='stable'); ids,cnt=np.unique(i[o],return_counts=True); I,R=do(ids,cnt,x[o],y[o],z[o]); O[I]=R
    np.save('work/roof_fit.npy',O); k=O[:,0]; print({n:int((k==j).sum()) for j,n in enumerate(['flat','lean-to','gable','hip'])},'too few points',int((k==-1).sum()),round(time.time()-t))
    for j,n in enumerate(['flat','lean-to','gable','hip']):
        q=O[k==j]; 
        if len(q): print(n,'held-out rms: flat %.2f -> fitted %.2f m; within 0.5 m: %.0f%% -> %.0f%%'%(np.median(q[:,13]),np.median(q[:,12]),100*q[:,15].mean(),100*q[:,14].mean()))
