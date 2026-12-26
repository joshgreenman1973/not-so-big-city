"""Rooftop water tanks: the city lists which buildings have them, the 2017 laser scan shows where. Looks for a small round cone standing clear of the roof on
every side. Also run on buildings with no tank on file, as a check on false finds. usage: tanks.py part parts"""
import numpy as np, pandas as pd, sys, json, time
from scipy.ndimage import maximum_filter
from scipy.spatial import cKDTree
rr=np.arange(-4,5)*.5; DISC=np.hypot(*np.meshgrid(rr,rr))<=2.05; off=np.stack(np.meshgrid(np.arange(-3,4)*.25,np.arange(-3,4)*.25),-1).reshape(-1,2)
def cone(q,h):
    """best z = a - b r over 49 trial centres, scored on the closest 85 percent of points"""
    c=q.mean(0)+off; d=np.hypot(q[:,None,0]-c[None,:,0],q[:,None,1]-c[None,:,1]); n=len(h); k=max(6,int(n*.85)); w=np.ones_like(d)
    for _ in range(3):
        sw=w.sum(0); md=(w*d).sum(0)/sw; mh=(w*h[:,None]).sum(0)/sw; b=-(w*(d-md)*(h[:,None]-mh)).sum(0)/np.maximum((w*(d-md)**2).sum(0),1e-6); a=mh+b*md; r=np.abs(a-b*d-h[:,None]); w=(r<=np.sort(r,0)[k-1]).astype(float)
    s=np.sqrt((w*r*r).sum(0)/w.sum(0)); j=np.argmin(s); return c[j],a[j],b[j],s[j],d[:,j]
def find(x,y,z):
    base=np.percentile(z,20); x0,y0=x.min()-3,y.min()-3; i=((x-x0)*2).astype(int); j=((y-y0)*2).astype(int); g=np.full((j.max()+7,i.max()+7),-999.,np.float32); np.maximum.at(g,(j,i),z); mx=maximum_filter(g,footprint=DISC); J,I=np.nonzero((g==mx)&(g>base+3.2)); out=[]
    if not len(J): return out
    P=np.c_[x,y]; K=cKDTree(P); done=[]
    for e in np.argsort(-g[J,I]):
        t=g[J[e],I[e]]; c=np.array([x0+I[e]/2+.25,y0+J[e]/2+.25])
        if any(np.hypot(*(c-q))<2.6 for q in done): continue
        cap=np.array(K.query_ball_point(c,2.4)); cap=cap[z[cap]>t-1.7]
        if len(cap)<7: continue
        cap=np.array(K.query_ball_point(P[cap].mean(0),3.2)); cap=cap[z[cap]>t-1.7]
        if len(cap)<7: continue
        ce,a,b,rms,d=cone(P[cap],z[cap]); R=np.percentile(d,95)
        if not(.22<b<1.0 and rms<.17 and 1.2<R<3.1): continue
        if len(np.unique(((np.arctan2(P[cap,1]-ce[1],P[cap,0]-ce[0])+np.pi)/(np.pi/4)).astype(int)%8))<6: continue
        eave=a-b*R; ring=np.array(K.query_ball_point(ce,R+3.2)); ring=ring[np.hypot(*(P[ring]-ce).T)>R+.7]
        if len(ring)<8: continue
        low=z[ring]<eave-2.6; sec=((np.arctan2(P[ring,1]-ce[1],P[ring,0]-ce[0])+np.pi)/(np.pi/4)).astype(int)%8
        if low.mean()<.88 or len(np.unique(sec[low]))<5: continue
        done.append(ce); out.append((*ce,a,R,b,np.percentile(z[ring],40),rms,len(cap),low.mean()))
    return out
if __name__=='__main__':
    t=time.time(); part,parts=int(sys.argv[1]),int(sys.argv[2]); A=pd.read_pickle('work/attrs.pkl').reset_index(drop=True); X=(A.cx.values-912000)*.3048006096; Y=(A.cy.values-119000)*.3048006096
    h=pd.to_numeric(A.height_roof,errors='coerce').values*.3048; T=np.flatnonzero((A.tanks.values>0)&(A.src.values!=1)); rng=np.random.default_rng(4); key=np.clip(np.nan_to_num(h)//6,0,20)*10+np.clip((np.nan_to_num(A.year.values)-1880)//20,0,7)
    po=np.flatnonzero((A.tanks.values==0)&(A.src.values!=1)&(h>14)); N=[]
    for k,n in pd.Series(key[T]).value_counts().sort_index().items():
        q=po[key[po]==k]; N.append(rng.choice(q,min(n,len(q)),replace=False))
    N=np.concatenate(N); low=rng.choice(np.flatnonzero((A.tanks.values==0)&(h<11)&(h>5)&(A.area_ft.values>1500)),4000,replace=False); want=np.unique(np.r_[T,N,low]).astype(int); J=[]
    for f,a,b,w in json.load(open('work/lidar_idx.json')):
        m=(X[want]>a-60)&(X[want]<a+w+60)&(Y[want]>b-60)&(Y[want]<b+w+60)
        if m.any(): J.append((f,want[m]))
    J.sort(key=lambda j:-len(j[1])); R={}
    for f,w in J[part::parts]:
        Z=np.load(f); ids=Z['ids']; m=np.flatnonzero(np.isin(ids,w))
        if not len(m): continue
        st=np.r_[0,np.cumsum(Z['cnt'])]; x,y,z,fl=Z['x'],Z['y'],Z['z'],Z['f']; ox,oy,_=Z['o']
        for k in m:
            s=slice(st[k],st[k+1]); g=((fl[s]&3)==1)&(z[s]<20000)
            R.setdefault(int(ids[k]),[]).extend(find(x[s][g]/20.+ox,y[s][g]/20.+oy,z[s][g]/50.) if g.sum()>=40 else [])
    pd.to_pickle((R,T,N,low),f'work/tanks_{part}.pkl'); print('part',part,'files',len(J[part::parts]),'buildings',len(R),'finds',sum(map(len,R.values())),round(time.time()-t),flush=True)
