"""Which street a front door opens on, and where along it there is room at the curb. Shared by deliver.py and streetlife.py."""
import json,gzip,glob,collections
import numpy as np
from scipy.spatial import cKDTree
KEY,CH,S,X,Y,DX,DY,SIDE,LEFT,BOTH=[[] for _ in range(10)]; marks=collections.defaultdict(list); curb=[]; ends={}
files=sorted(glob.glob('site/roads/*_*.bin'))
for k,f in enumerate(files):
    d=json.loads(gzip.open(f).read()); curb.append(np.array(d['curb'],float).reshape(-1,4)[:,:2]*.1)
    for a in d['paths']:
        n=a[12]; st=a[1]*.1; p=np.array(a[13+n*6:],float).reshape(-1,3)*.1; L=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,:2],axis=0).T))]
        for i in range(n):
            q=a[13+i*6:19+i*6]
            if q[5]<3: marks[a[0]].append((st+q[0]*.1,q[2]*.1))
        e=ends.setdefault(a[0],[1e9,-1e9]); e[0]=min(e[0],st); e[1]=max(e[1],st+L[-1])
        if a[2] not in (1,2) or L[-1]<4: continue
        m=max(1,int(L[-1]/6)); u=(np.arange(m)+.5)*L[-1]/m; j=np.clip(np.searchsorted(L,u,'right')-1,0,len(L)-2); g=np.maximum(L[j+1]-L[j],1e-6); t=((u-L[j])/g)[:,None]; q=p[j,:2]*(1-t)+p[j+1,:2]*t; v=(p[j+1,:2]-p[j,:2])/g[:,None]
        KEY+=[k]*m; CH+=[a[0]]*m; S+=list(st+u); X+=list(q[:,0]); Y+=list(q[:,1]); DX+=list(v[:,0]); DY+=list(v[:,1]); SIDE+=[a[9]/100]*m; LEFT+=[a[4]/100-a[5]/200]*m; BOTH+=[a[4]/100>1]*m
KEY,CH,S,X,Y,DX,DY,SIDE,LEFT,BOTH=map(np.array,(KEY,CH,S,X,Y,DX,DY,SIDE,LEFT,BOTH)); C=np.c_[X,Y]; D=np.c_[DX,DY]; RT=np.c_[DY,-DX]; tree=cKDTree(C)
curb=np.concatenate(curb); park=cKDTree(curb); marks={k:np.array(sorted(v)) for k,v in marks.items()}

def door(P,out=None,k=20,far=45):
    """the street each point opens on: nearest, on the right-hand side where traffic runs both ways, and faced by the front"""
    best=np.full(len(P),-1); 
    for a in range(0,len(P),40000):
        Q=P[a:a+40000]; dist,i=tree.query(Q,k=k,distance_upper_bound=far); ok=i<len(C); i=np.where(ok,i,0); v=Q[:,None]-C[i]; lat=(v*RT[i]).sum(2); al=np.abs((v*D[i]).sum(2)); cost=np.abs(lat)+al*2+np.where((lat<0)&BOTH[i],30,0)+np.where(ok,0,1e6)
        if out is not None: cost+=np.where(-(v*out[a:a+40000][:,None]).sum(2)<.5*np.maximum(dist,.1),40,0)
        j=cost.argmin(1); r=np.arange(len(Q)); best[a:a+40000]=np.where(cost[r,j]<far+25,i[r,j],-1)
    return best
def stop(c,s,i,sg):
    """a spot on the sidewalk's edge at the door, clear of corners and between parked cars: distance along and to the side"""
    M=marks.get(c); lo,hi=ends[c][0]+8,ends[c][1]-8
    if M is not None:
        b=M[M[:,0]<=s]; f=M[M[:,0]>s]
        if len(b): lo=max(lo,b[-1,0]+b[-1,1]+5)
        if len(f): hi=min(hi,f[0,0]-f[0,1]-5)
    if hi-lo<3: return None
    s2=min(max(s,lo),hi); o=C[i]+D[i]*(s2-S[i]); q=curb[park.query_ball_point(o+RT[i]*sg*(abs(SIDE[i])+1.5),13)]
    if len(q):
        v=q-o; al=v@D[i]; la=v@RT[i]*sg; keep=(la>1)&(np.abs(la-np.median(la))<1.2); al=np.sort(al[keep]); la=la[keep]
        if len(al):
            g=(al[1:]+al[:-1])/2; g=np.r_[g[np.diff(al)>5.4],al[-1]+3.3,al[0]-3.3]; g=g[(s2+g>=lo)&(s2+g<=hi)]
            if len(g): s2+=g[np.abs(g).argmin()]
            return s2,sg*(np.median(la)+1.75)
    return s2,(SIDE[i]+1.15 if sg>0 else LEFT[i]-.9)

