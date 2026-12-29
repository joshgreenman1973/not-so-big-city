"""People and vehicles on the Brooklyn Bridge. Run after spans.py, traffic.py and people.py.

The city's street file lists the footpath as a road above the traffic lanes, and the walking model puts people on the ground beneath the approaches.
This draws the traffic, lifts the walkers onto the raised walkway and drops the cyclists there: the city moved bicycles to a lane on the roadway on Sept. 14, 2021."""
import gzip,json
import numpy as np
import spans
W=(21,24),(22,23); o=spans.brooklyn(); up=o.walk
rd=lambda f:json.loads(gzip.decompress(open(f,'rb').read()))
def wr(f,d): open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':')).encode(),9,mtime=0))
sv=lambda q:((q[:,:2]-o.m)@o.c,(q[:,:2]-o.m)@o.n)
# ---- vehicles, and the height of the road along the whole footpath
Z=[]; shown=gone=0
for f in ('10_11','10_12','11_11'):
    p=f'site/roads/{f}.bin'; d=rd(p); keep=[]
    for r in d['paths']:
        q=np.array(r[13+6*r[12]:]).reshape(-1,3)/10; s,v=sv(q)
        if (abs(v)<13).all() and s.min()>-1000 and s.max()<830:
            if r[2]==4: r[2]=2; r[11]=107; shown+=1
            if r[2]==0 and abs(r[4])>150 and r[5]==335 and abs(v).max()<4.6: gone+=1; Z+=list(zip(s,q[:,2])); continue
        keep.append(r)
    d['paths']=keep; wr(p,d)
print('vehicle pieces shown',shown,'cycle pieces dropped',gone)
if Z: Z=np.array(sorted(set(Z))); np.save('work/bb_path.npy',Z)
Z=np.load('work/bb_path.npy')
def height(s):
    e=np.interp(s,Z[:,0],Z[:,1]); a=np.clip((s+565)/60,0,1)*np.clip((540-s)/60,0,1); edge=np.clip(s,-505,480); lift=up(edge)-o.deck(edge)
    return np.where((s>-505)&(s<480),up(edge),e+lift*a)
# ---- walkers: one path from Tillary Street to Park Row
R={}; F={t:rd(f'site/walk/{t[0]}_{t[1]}.bin') for t in W}; mine=[]
for t,D in F.items():
    for r in D:
        i=10+(4 if r[2]&4 else 0); q=np.array(r[i+1:]).reshape(-1,3).cumsum(0)/10; s,v=sv(q)
        if (abs(v)<4.5).all() and s.max()<=801 and s.min()>=-995 and np.ptp(s)>18: mine.append((t,r,q,s))
mine.sort(key=lambda m:-m[3].max()); print([(m[0],m[1][2],int(m[3][0]),int(m[3][-1])) for m in mine])
for t in W[::-1]:
    g=[m for m in mine if m[0]==t]; a,b=g[0],g[-1]; assert all(m[3][0]>m[3][-1] for m in g)
    P=np.vstack([m[2] for m in g]); s,v=sv(P); S=np.unique(np.r_[s,np.arange(np.ceil(s.min()/12)*12,s.max(),12)])[::-1]; y=np.clip(np.interp(S,s[::-1],v[::-1]),-9,9); y=np.where((S>-505)&(S<480),-.3,y)
    xy=o.m+S[:,None]*o.c+y[:,None]*o.n; p=np.rint(np.c_[xy,height(S)]*10).astype(int); long=max(g,key=lambda m:np.ptp(m[3]))[1]
    if t==(22,23): N=(a[1][0],b[1][1]); p0=p[-1]
    else: p[0]=p0
    n=[a[1][0],b[1][1],2,18,*long[4:10],len(p),*p[0].tolist(),*np.diff(p,axis=0).ravel().tolist()]
    ids={id(m[1]) for m in g}; wr(f'site/walk/{t[0]}_{t[1]}.bin',[r for r in F[t] if id(r) not in ids]+[n]); print(t,'points',len(p),'heights',p[::12,2]/10)
