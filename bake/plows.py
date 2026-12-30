"""Which streets are plowed first. Joins the Sanitation Department's snow designation for each street, in the city's street centerline file, to the
model's road pieces. Run after traffic.py, buses.py and centerlines.py. The code is 100,000 times 1 critical, 2 sector, 3 haulster or 4 another agency, added to a record's truck share."""
import csv,gzip,json,glob,sys,re,collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0,'bake'); import planim
csv.field_size_limit(10**9)
P={r['physicalid']:'CSHV'.find(r['snow_priority'])+1 for r in csv.DictReader(open('raw/snowpriority.csv')) if r['snow_priority']}
pt,hd,kd=[],[],[]
for r in csv.DictReader(gzip.open('raw/cscl.csv.gz','rt')):
    k=P.get(r['physicalid'])
    if not k: continue
    for part in re.findall(r'\(([-0-9][^()]*)\)',r['the_geom']): q=np.array([list(map(float,s.split()[:2])) for s in part.split(',')]); pt.append(q); kd.append(k)
n=[len(q) for q in pt]; A=np.asarray(planim.model(np.vstack(pt)))[:,:2]; X,H,K=[],[],[]; o=0
for c,k in zip(n,kd):
    q=A[o:o+c]; o+=c
    for a,b in zip(q,q[1:]):
        L=np.hypot(*(b-a)); m=int(L//10)+1; t=(np.arange(m)+.5)/m; X.append(a+t[:,None]*(b-a)); H.append(np.full(m,np.arctan2(*(b-a)[::-1]))); K.append(np.full(m,k))
X=np.vstack(X); H=np.concatenate(H); K=np.concatenate(K); T=cKDTree(X); tot=collections.Counter()
for f in sorted(glob.glob('site/roads/*_*.bin')):
    d=json.loads(gzip.decompress(open(f,'rb').read()))
    for r in d['paths']:
        r[7]%=100000
        if r[2] not in (1,2,3): continue
        q=np.array(r[13+6*r[12]:]).reshape(-1,3)[:,:2]/10; L=np.hypot(*np.diff(q,axis=0).T); D=np.r_[0,L.cumsum()]; v=collections.Counter()
        for w in (.25,.5,.75):
            i=min(np.searchsorted(D,w*D[-1]),len(L)); i=max(i,1); a=q[i-1]+(q[i]-q[i-1])*((w*D[-1]-D[i-1])/max(L[i-1],.01)); h=np.arctan2(*(q[i]-q[i-1])[::-1]); c=[j for j in T.query_ball_point(a,14) if abs(np.sin(H[j]-h))<.3]
            if c: v[int(K[min(c,key=lambda j:np.hypot(*(X[j]-a)))])]+=1
        k=v.most_common(1)[0][0] if v else 0; r[7]+=100000*k; tot[k]+=D[-1]/1609.34
    open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':')).encode(),9,mtime=0))
print({'none C S H V'.split()[k]:round(v) for k,v in sorted(tot.items())},'miles, counting both directions')
