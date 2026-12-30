"""Street sweepers' rounds. Reads the Sweep app's data (posted street-cleaning rules, and when the Sanitation Department's sweepers usually pass, from
their GPS records) and strings the blocks into rounds. Run after traffic.py and docks.py. Writes site/sweep/<i>_<j>.bin on the same 2 km squares as site/roads.
python bake/sweep.py /path/to/sweep"""
import json,gzip,glob,sys,os,collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0,'bake'); import planim
SRC=sys.argv[1]; V=3.1 # metres a second while sweeping, about 7 miles an hour: an assumption
d=json.load(open(SRC+'/ios/Sweep/Data/faces.json')); P=np.frombuffer(open(SRC+'/ios/Sweep/Data/points.bin','rb').read(),'<i4').reshape(-1,2)/1e6
XY=np.asarray(planim.model(P[:,::-1]))[:,:2]
R=[]; cars=[]; seen=set(); rec=[]
for f in sorted(glob.glob('site/roads/*_*.bin')):
    b=json.loads(gzip.open(f).read()); cars.append(np.array(b['curb'],float).reshape(-1,4)[:,:2]*.1)
    for a in b['paths']:
        k=(a[0],a[1])
        if a[2] not in (1,2) or k in seen: continue
        seen.add(k); n=a[12]; q=np.array(a[13+6*n:],float).reshape(-1,3)*.1; D=np.r_[0,np.hypot(*np.diff(q[:,:2],axis=0).T).cumsum()]
        if D[-1]<8: continue
        M=[a[13+6*i:19+6*i] for i in range(n)]; i=len(R); R.append((a[0],a[1]*.1,q,D,a[4]/100>1,[(a[1]*.1+m[0]*.1,m[2]*.1,m[3]//10,m[3]%10,m[4],m[5]) for m in M if m[5]<3],a[4]/100,a[5]/100*(a[3]-1)))
        for u in np.arange(3,D[-1],8): j=min(np.searchsorted(D,u),len(D)-1); v=q[j]-q[j-1]; w=(u-D[j-1])/(D[j]-D[j-1]); rec.append((*(q[j-1]+w*v)[:2],np.arctan2(v[1],v[0]),i,u))
rec=np.array(rec); T=cKDTree(rec[:,:2]); cars=np.vstack(cars); C=cKDTree(cars)
OB=[np.array(json.loads(gzip.open(f).read()).get('docks',[]),float).reshape(-1,4)[:,:2]*.1 for f in glob.glob('site/roads/*_*.bin')]
for c in json.load(open('site/streetlife.json'))['cafes']:
    if c[1]: h=c[5]/1000; OB+=[np.array([[c[2]*.1+np.cos(h)*u,c[3]*.1+np.sin(h)*u] for u in (-4,-2,0,2,4)])]
O=cKDTree(np.vstack(OB)); print('road pieces',len(R),'parked cars',len(cars))
chain=collections.defaultdict(list)
for i,r in enumerate(R): chain[r[0]].append(i)
for c in chain.values(): c.sort(key=lambda i:R[i][1])
def pose(i,u):
    q,D=R[i][2],R[i][3]; j=min(max(np.searchsorted(D,u),1),len(D)-1); v=q[j]-q[j-1]; w=np.clip((u-D[j-1])/max(D[j]-D[j-1],.01),0,1); return q[j-1]+w*v,np.arctan2(v[1],v[0])
def on(c,s): # which piece of a street holds distance s
    for i in chain[c]:
        if R[i][1]-.5<=s<=R[i][1]+R[i][3][-1]+.5: return i,s-R[i][1]
L=[]; why=collections.Counter(); zones=[]
for F in d['faces']:
    k,n=F[6],F[7]; q=XY[k:k+n]
    if n<2: why['one sign']+=1; continue
    if not np.isfinite(q).all() or q.min()<0: why['off the map']+=1; continue
    zones.append((F[5][0],q)); st=F[9]
    if len(st)<5 or st[0]<.35*st[1]: why['no regular pass on record']+=1; continue
    ln=np.r_[0,np.hypot(*np.diff(q,axis=0).T).cumsum()]; mid=np.array([np.interp(ln[-1]*w,ln,q[:,a]) for w in (.3,.5,.7) for a in (0,1)]).reshape(3,2); h=np.arctan2(*(mid[2]-mid[0])[::-1])
    best=None
    for j in T.query_ball_point(mid[1],17):
        x,y,a,i,u=rec[j]; i=int(i)
        if abs(np.sin(a-h))>.25: continue
        lat=(mid[1][0]-x)*np.sin(a)-(mid[1][1]-y)*np.cos(a)
        if R[i][4] and lat<0: continue # two-way: this curb belongs to the other direction
        s=abs(lat)+.3*np.hypot(mid[1][0]-x,mid[1][1]-y)
        if best is None or s<best[0]: best=(s,i,u,a,np.sign(lat) or 1)
    if not best: why['no street alongside']+=1; continue
    _,i,u,a,sd=best; c=R[i][0]; s=R[i][1]+u; half=ln[-1]/2; s0,s1=s-half,s+half
    lo=[C_ for C_ in C.query_ball_point(mid[1],half+6)]; lt=[]
    if lo:
        p,_h=pose(i,u); e=cars[lo]-p[:2]; al=e[:,0]*np.cos(a)+e[:,1]*np.sin(a); la=e[:,0]*np.sin(a)-e[:,1]*np.cos(a); g=(la*sd>.8)&(la*sd<13)&(abs(al)<half+3); lt=la[g]
    if len(lt)<1: why['nobody parks there']+=1; continue
    lat=float(np.median(lt)); mark=min((m for i2 in chain[c] for m in R[i2][5] if m[0]>s+2),key=lambda m:m[0],default=None)
    if mark and mark[0]-mark[1]<s1+12: s1=mark[0]-mark[1]-4
    if s1-s0<15: why['too short']+=1; continue
    pts=[]
    W=np.linspace(s0,s1,max(2,int((s1-s0)/7)+1)); Z=[]
    for w in W:
        z=on(c,w)
        if z: p,b=pose(*z); Z.append((p,b))
    hit=np.array([bool(O.query_ball_point((p[0]+lat*np.sin(b),p[1]-lat*np.cos(b)),3.4)) for p,b in Z]); hit=np.array([hit[max(0,n-1):n+2].any() for n in range(len(Z))]) if len(Z) else hit
    for n,(p,b) in enumerate(Z): # out around bike docks and dining platforms
        if n%2 and n<len(Z)-1 and not hit[max(0,n-1):n+2].any(): continue
        e=R[i][6]+(R[i][7] if sd>0 else 0) if hit[n] else lat; pts.append((p[0]+e*np.sin(b),p[1]-e*np.cos(b),p[2],b))
    if len(pts)<2: why['off the end']+=1; continue
    L.append(dict(p=np.array(pts),rule=F[5][0],t=st[3]*60.,m=mark if mark and mark[0]-s1<40 else None,len=s1-s0,c=c,i=i,sd=sd,s0=s0,s1=s1,lat=lat))
print(len(d['faces']),'block sides;',len(L),'usable;',dict(why))
S=np.array([l['p'][0][:2] for l in L]); K=cKDTree(S); rules=[r[:3] for r in d['rules']]; E=[]
for i,l in enumerate(L):
    e=l['p'][-1]
    for j in K.query_ball_point(e[:2],48):
        if j==i: continue
        b=L[j]; r,o=rules[l['rule']],rules[b['rule']]
        if r[0]!=o[0] or abs(r[1]-o[1])>60: continue
        v=b['p'][0]; tu=np.arctan2(np.sin(v[3]-e[3]),np.cos(v[3]-e[3])); gap=np.hypot(*(v[:2]-e[:2]))
        if abs(tu)>2.2 or ((v[0]-e[0])*np.cos(e[3])+(v[1]-e[1])*np.sin(e[3]))<2: continue
        dt=(b['t']-l['t'])/60-(l['len']/V+30)/60
        if -8<dt<14: E.append((abs(dt)+(.6 if abs(tu)>.5 else 0)+(.6 if tu>.5 else 0)+gap/60,i,j))
by=collections.defaultdict(list)
for i,l in enumerate(L): by[(l['c'],l['sd'])].append(i)
for A in by.values(): # farther along the same street, past blocks where nobody parks
    A.sort(key=lambda i:L[i]['s0'])
    for n,i in enumerate(A):
        for j in A[n+1:n+5]:
            l,b=L[i],L[j]; gap=b['s0']-l['s1']; r,o=rules[l['rule']],rules[b['rule']]
            if gap<2 or gap>420 or r[0]!=o[0] or abs(r[1]-o[1])>60: continue
            dt=(b['t']-l['t'])/60-(l['len']/V+30+gap/6)/60
            if -12<dt<20 and all(on(l['c'],w) for w in np.arange(l['s1'],b['s0'],20)): E.append((abs(dt)*.6+gap/150,i,j))
E.sort(); nx,pv,top={}, {}, list(range(len(L)))
def root(i):
    while top[i]!=i: top[i]=top[top[i]]; i=top[i]
    return i
for _,i,j in E:
    if i in nx or j in pv or root(i)==root(j): continue
    nx[i]=j; pv[j]=i; top[root(j)]=root(i)
runs=[]; err=[]
for i in range(len(L)):
    if i in pv: continue
    G=[i]
    while G[-1] in nx: G.append(nx[G[-1]])
    line=[]; stops=[]; sw=[]; T0=[]; lane=lambda l:(lambda r:r[6]+(r[7] if l['sd']>0 else 0))(R[l['i']])
    def drive(l,a,b,ends=True): # in the travel lane, stopping where the lights say
        M=sorted((m for i2 in chain[l['c']] for m in R[i2][5] if a<m[0]-m[1]-4<b),key=lambda m:m[0]); W=sorted([(w,None) for w in np.arange(a,b,12)]+[(m[0]-m[1]-4,m) for m in M],key=lambda w:w[0])
        for w,m in W:
            z=on(l['c'],w)
            if not z: continue
            z,b2=pose(*z); line.append((z[0]+lane(l)*np.sin(b2),z[1]-lane(l)*np.cos(b2),z[2],b2))
            if m and m[4]!=-1: stops.append((len(line)-1,m[2],m[3],m[4]))
    far=lambda i: (R[chain[L[i]['c']][0]][1],R[chain[L[i]['c']][-1]][1]+R[chain[L[i]['c']][-1]][3][-1])
    a0,_=far(G[0]); s0=L[G[0]]['s0']; lo=s0-14
    while lo>max(a0,s0-500) and on(L[G[0]]['c'],lo-12): lo-=12
    drive(L[G[0]],lo,s0-13)
    for n,g in enumerate(G):
        l=L[g]; p=l['p']
        if n: # around the corner, or on along the street
            k=L[G[n-1]]; a=line[-1]; b=p[0]; g_=np.hypot(b[0]-a[0],b[1]-a[1])
            if l['c']==k['c']: drive(k,k['s1']+14,l['s0']-13)
            else:
                m=k['m']
                if m and m[4]!=-1: stops.append((len(line)-1,m[2],m[3],m[4]))
                A=np.array(a[:2])+g_*.45*np.array([np.cos(a[3]),np.sin(a[3])]); B=b[:2]-g_*.45*np.array([np.cos(b[3]),np.sin(b[3])])
                for w in np.arange(1,8)/8: xy=(1-w)**3*np.array(a[:2])+3*(1-w)**2*w*A+3*(1-w)*w*w*B+w**3*b[:2]; line.append((*xy,a[2]+(b[2]-a[2])*w,0))
        sw.append(len(line)); line+=[tuple(q) for q in p]; sw.append(len(line)-1)
    l=L[G[-1]]; _,a1=far(G[-1]); hi=l['s1']+14
    if l['m'] and l['m'][4]!=-1: stops.append((len(line)-1,l['m'][2],l['m'][3],l['m'][4]))
    while hi<min(a1,l['s1']+500) and on(l['c'],hi+12): hi+=12
    drive(l,l['s1']+13,hi)
    q=np.array(line)[:,:2]; D=np.r_[0,np.hypot(*np.diff(q,axis=0).T).cumsum()]; T=np.zeros(len(D)); t=0; S_={x[0]:x for x in stops}; on_=np.zeros(len(D),bool)
    for a,b in zip(sw[::2],sw[1::2]): on_[a+1:b+1]=True
    for k in range(1,len(D)): T[k]=t=t+(D[k]-D[k-1])/(V if on_[k] else 6.2)+(20 if k-1 in S_ else 0)
    T0=[L[g]['t']-(T[a]+T[b])/2 for g,a,b in zip(G,sw[::2],sw[1::2])]
    t0=float(np.median(T0)); err+=[abs(x-t0)/60 for x in T0]; r=rules[L[i]['rule']]
    runs.append([r[0],round(t0),[(round(D[x[0]]*10),*x[1:]) for x in stops],line,[round(D[x]*10) for x in sw],len(G)])
miles=sum(l['len'] for l in L)/1609.34; print('rounds',len(runs),'blocks a round, median/mean/max',*[round(float(f([r[5] for r in runs])),1) for f in (np.median,np.mean,np.max)],'| miles',round(miles),'| minutes from the usual time, median and 90th',np.percentile(err,[50,90]).round(1))
out=collections.defaultdict(lambda:dict(runs=[],zones=[])); cell=lambda x,y:(int(x//2000),int(y//2000))
def pack(q): q=np.round(np.asarray(q)*10).astype(int); return np.vstack([q[:1],np.diff(q,axis=0)]).ravel().tolist()
for n,r in enumerate(runs):
    q=np.array(r[3])[:,:3]
    for c in {cell(*x[:2]) for x in q}: out[c]['runs'].append([n,r[0],r[1],[v for s in r[2] for v in s],r[4],pack(q)])
for k,q in zones:
    q=q[[0,-1]] if len(q)==2 or np.hypot(*(q[-1]-q[0]))>.995*np.hypot(*np.diff(q,axis=0).T).sum() else q
    for c in {cell(*x) for x in q}: out[c]['zones'].append([k,pack(q)])
os.makedirs('site/sweep',exist_ok=True)
for f in glob.glob('site/sweep/*.bin'): os.remove(f)
for c,o in out.items(): o['rules']=rules; open(f'site/sweep/{c[0]}_{c[1]}.bin','wb').write(gzip.compress(json.dumps(o,separators=(',',':')).encode(),9,mtime=0))
off=sorted({x.strip().split(':')[-1][:8] for x in open(SRC+'/ios/Sweep/Data/asp-2026.ics') if x.startswith('DTSTART') and ':2026' in x})
json.dump(dict(off=off,tiles=sorted(f'{a}_{b}' for a,b in out),from_=d['sweeps']['from'],to=d['sweeps']['to'],signs=d['pulled'],rounds=len(runs),sides=len(zones),swept=len(L)),open('site/sweep/index.json','w'),separators=(',',':'))
print('MB',round(sum(os.path.getsize(f) for f in glob.glob('site/sweep/*'))/1e6,2),'tiles',len(out),len(off),off[:2]); n=np.array([r[5] for r in runs]); print('blocks in rounds of 4 or more',round(n[n>=4].sum()/n.sum(),2))
