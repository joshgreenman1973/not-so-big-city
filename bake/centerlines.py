"""Which two-way streets with one lane each way get a yellow center line. Run after traffic.py and buses.py.

The federal sign and marking manual asks for one on through streets at least 20 feet wide that carry 4,000 vehicles a day or more. Here that means the model's
traffic estimate for the street, or any scheduled bus route. Streets with more lanes, and truck routes, already have one. The mark is 10,000 added to a road record's truck share."""
import gzip,json,glob,zipfile,io,sys
import numpy as np,pandas as pd
from scipy.spatial import cKDTree
sys.path.insert(0,'bake'); import planim
DAY,WIDE=4000/2/24,20*.3048
P,H=[],[]
for z in sorted(glob.glob('raw/bus/*.zip')):
    s=pd.read_csv(io.BytesIO(zipfile.ZipFile(z).read('shapes.txt'))).sort_values(['shape_id','shape_pt_sequence']); q=np.asarray(planim.model(s[['shape_pt_lon','shape_pt_lat']].to_numpy(float)))[:,:2]
    d=np.diff(q,axis=0); L=np.hypot(*d.T); ok=(s.shape_id.values[1:]==s.shape_id.values[:-1])&(L>.5)&(L<900)
    for a,v,l in zip(q[:-1][ok],d[ok],L[ok]):
        n=int(l//12)+1; t=(np.arange(n)+.5)/n; P.append(a+t[:,None]*v); H.append(np.full(n,np.arctan2(v[1],v[0])))
P=np.vstack(P); H=np.concatenate(H); k=np.unique(np.c_[np.round(P/6),np.round(H*4)],axis=0,return_index=True)[1]; P,H=P[k],H[k]; T=cKDTree(P); print('bus points',len(P))
F={f:json.loads(gzip.decompress(open(f,'rb').read())) for f in sorted(glob.glob('site/roads/*_*.bin'))}
A=[]; chain={}
for d in F.values():
    for r in d['paths']:
        r[7]%=10000
        if r[2]!=1 or r[3]!=1 or r[4]<=100: continue
        q=np.array(r[13+6*r[12]:]).reshape(-1,3)[:,:2]/10; L=np.hypot(*np.diff(q,axis=0).T); D=np.r_[0,L.cumsum()]; m=np.clip(np.array([.25,.5,.75])*D[-1],0,D[-1]); x=np.c_[np.interp(m,D,q[:,0]),np.interp(m,D,q[:,1])]
        i=np.clip(np.searchsorted(D,m)-1,0,len(L)-1); h=np.arctan2(*(q[i+1]-q[i])[:,::-1].T); bus=sum(any(abs(np.sin(H[j]-a))<.3 for j in T.query_ball_point(p,9)) for p,a in zip(x,h))>=2
        wide=2*(r[9]/100+.4)>=WIDE; A.append((r,D[-1],wide and r[6]>=DAY,bus))
for r,l,v,b in A: c=chain.setdefault(r[0],[0,0]); c[0]+=l; c[1]+=l*(v or b)
M=dict(all=0,traffic=0,bus=0,marked=0)
for r,l,v,b in A:
    on=v or b or chain[r[0]][1]>.5*chain[r[0]][0]; l/=3218.7; M['all']+=l; M['traffic']+=l*v; M['bus']+=l*b; M['marked']+=l*on
    if on: r[7]+=10000
for f,d in F.items(): open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':')).encode(),9,mtime=0))
print({k:round(v) for k,v in M.items()},'miles')
