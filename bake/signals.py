"""Where traffic lights and walk signals stand. Run after traffic.py and people.py.
Which crossings have lights is mapped. No public file gives the poles, so these follow the city's usual layout:
for each way traffic arrives, a light on an arm at the far right corner and a second on a pole at the far left, and a walk signal at each end of each crosswalk."""
import gzip, json, pickle
from collections import defaultdict
from pathlib import Path
import numpy as np, shapely as sh
from scipy.spatial import cKDTree
from dem_check import at
from curbs import curbs
say=lambda *a:print(*a,flush=True)
snap=curbs(); D=np.load('work/heads.npz'); P,M,half=D['P'],D['M'],D['half']; n=len(P); h=M[:,0]-np.pi; F=np.c_[np.cos(h),np.sin(h)]; R=np.c_[np.sin(h),-np.cos(h)]
def pole(xy,far):
    """On the sidewalk's edge beside a spot, or the spot itself where there is no sidewalk near."""
    q,_,d=snap(xy); ok=d<far; return np.where(ok[:,None],q,xy),ok
right,okr=pole(P,6); left,okl=pole(P-R*(2*half+1.4)[:,None],6); say('approaches',n,'right corner on a sidewalk',okr.mean().round(3),'left',okl.mean().round(3))
# ---- crosswalks with a light: both ends, and the way each faces
W=[]
for f in sorted(Path('site/walk').glob('*_*.bin')):
    for r in json.load(gzip.open(f)):
        if r[2]<4: continue
        k=r[14]; p=np.array(r[15:15+3*k],float).reshape(-1,3); p=p.cumsum(0)*.1; W.append((*p[0],*p[-1],np.hypot(*np.diff(p[:,:2],axis=0).T).sum(),*r[10:14]))
W=np.array(W); say('crosswalks with a light',len(W)); A=np.r_[W[:,:2],W[:,3:5]]; B=np.r_[W[:,3:5],W[:,:2]]; L=np.r_[W[:,6],W[:,6]]; S=np.r_[W[:,7:],W[:,7:]]
# ---- share poles: arms first, then second lights, then walk signals within reach of one
spots=[]; arms=defaultdict(list)
def share(xy,reach,tag):
    out=np.full(len(xy),-1)
    if spots:
        d,i=cKDTree(np.array(spots)).query(xy); out[d<reach]=i[d<reach]
    left_=np.flatnonzero(out<0)
    if len(left_):
        t=cKDTree(xy[left_]); done={}
        for a,j in enumerate(left_):
            if j in done: continue
            for b in t.query_ball_point(xy[j],reach):
                if left_[b] not in done: done[left_[b]]=len(spots)
            spots.append(xy[j])
        for j,v in done.items(): out[j]=v
    say(tag,'on',len(np.unique(out)),'poles; all so far',len(spots)); return out
use=okr|~okl; a=share(right,2.6,'lights on arms'); b=share(left,6.5,'second lights'); end,oke=pole(A,9); keep=L>3.5; w=np.full(len(A),-1); w[keep]=share(end[keep],7.5,'walk signals')
Q=np.array(spots); z=at(*Q.T); z=np.where(np.isfinite(z),z,0.); tall=np.zeros(len(Q),bool); V=[];X=[];K=[]; ARMS=np.array([3.6,5.2,6.8]); reach=ARMS[np.abs(half[:,None]*.95+.7-ARMS).argmin(1)]
tiles=defaultdict(lambda:defaultdict(list)); key=lambda q:f'{int(q[0]//2000)}_{int(q[1]//2000)}'; r1=lambda v:int(round(float(v)))
seen=set()
for i in range(n):
    q=Q[a[i]]; k=(a[i],r1(h[i]*3))
    if k in seen: continue
    seen.add(k); tall[a[i]]=True; t=tiles[key(q)]; base=[r1(q[0]*10),r1(q[1]*10),r1(z[a[i]]*10)]; face=r1(M[i,0]*1000); sig=[int(v) for v in M[i,1:]]; t['arms']+=[*base,face,r1(reach[i]*10)]; c=q-R[i]*reach[i]+0
    t['heads']+=[r1(c[0]*10),r1(c[1]*10),r1((z[a[i]]+5.35)*10),face,*sig]
two=set()
for i in range(n):
    if b[i]<0 or b[i]==a[i]: continue
    k=(b[i],r1(h[i]*3))
    if k in two: continue
    two.add(k); q=Q[b[i]]-F[i]*.24; tiles[key(q)]['heads']+=[r1(q[0]*10),r1(q[1]*10),r1((z[b[i]]+3.55)*10),r1(M[i,0]*1000),*[int(v) for v in M[i,1:]]]
three=set(); m=0
for i in np.flatnonzero(w>=0):
    v=B[i]-Q[w[i]]; g=np.arctan2(v[1],v[0]); k=(w[i],r1(g*2.4))
    if k in three: continue
    three.add(k); u=np.array([np.cos(g),np.sin(g)]); q=Q[w[i]]+u*.27; tiles[key(q)]['walks']+=[r1(q[0]*10),r1(q[1]*10),r1((z[w[i]]+2.72)*10),r1(g*1000),*[int(v) for v in S[i]],r1(L[i]*10)]; m+=1
for i in np.flatnonzero(~tall): q=Q[i]; tiles[key(q)]['posts']+=[r1(q[0]*10),r1(q[1]*10),r1(z[i]*10),0]
out=Path('site/signals'); out.mkdir(exist_ok=True); [p.unlink() for p in out.glob('*.bin')]; size=0
for k,t in tiles.items(): y=gzip.compress(json.dumps(t,separators=(',',':')).encode(),9,mtime=0); size+=len(y); (out/f'{k}.bin').write_bytes(y)
C=dict(crossings=int(len(np.unique(M[:,1]))),arms=int(sum(len(t['arms'])//5 for t in tiles.values())),heads=int(sum(len(t['heads'])//7 for t in tiles.values())),walks=m,posts=int((~tall).sum()),onSidewalk=round(float(okr.mean()),3)); (out/'index.json').write_text(json.dumps(dict(blocks=sorted(tiles),counts=C),separators=(',',':'))); say(C,'MB',round(size/1e6,2))
