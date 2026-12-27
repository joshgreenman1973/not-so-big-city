"""Where delivery riders can start and finish. Restaurants come from the storefront files (bake/shops.py) and homes from the
resident estimates (bake/residents.py). Each is tied to the street outside its door: which street, how far along it and how
far to the side, in a gap between parked cars where there is one. Homes are gathered into groups about 40 metres long.
Writes site/deliver/<block>.bin and index.json. No trip is real: site/riders.js makes them up from the citywide counts below."""
import json,gzip,glob,os,time,collections
import numpy as np, pandas as pd, shapely as sh
from scipy.spatial import cKDTree
T0=time.time(); say=lambda *a:print(f'{time.time()-T0:5.1f}s',*a,flush=True)
# NYC Department of Consumer and Worker Protection.
# NYC Delivery Workers: An Update on the Minimum Pay Rate, October 2026, Appendix A: weekly restaurant deliveries, second quarter of 2026
WEEKLY=3385385
# A Minimum Pay Rate for App-Based Restaurant Delivery Workers in NYC, November 2022, Table 3: share of deliveries by e-bike and motorcycle, fourth quarter of 2021
BYBIKE=.658+.017
# Figure 10, read off the chart in two-hour steps from midnight: e-bike workers connected, and their deliveries per hour
ON=[1480,600,480,1250,2650,4050,4800,5450,6090,6000,5350,2620]; PER=[2.52,1.12,.68,.81,1.22,1.74,2.01,1.68,1.93,2.72,2.82,2.25]
two=np.array(ON)*np.array(PER); hour=np.interp(np.arange(24)+.5,np.r_[-1,np.arange(12)*2+1,25],np.r_[two[-1],two,two[0]]); hour/=hour.sum()
# survey answers, same study: 229 named a moped and 2,316 an e-bike. The city thinks many more use mopeds.
MOPED=229/(229+2316)
WEIGHT={1:1.,3:1.,2:.4}   # restaurants and takeout food count fully; cafes and bakeries at 40 percent, an assumption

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
KEY,CH,S,X,Y,DX,DY,SIDE,LEFT,BOTH=map(np.array,(KEY,CH,S,X,Y,DX,DY,SIDE,LEFT,BOTH)); C=np.c_[X,Y]; D=np.c_[DX,DY]; RT=np.c_[DY,-DX]; tree=cKDTree(C); say(len(C),'places along',len(set(CH)),'streets')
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

# restaurants
E=[]
for f in glob.glob('site/shops/*-*.bin'):
    d=json.loads(gzip.open(f).read()); i,j=map(int,os.path.basename(f)[:-4].split('-'))
    for q,k in enumerate(d['k']):
        if (k&31) in WEIGHT and not k&64 and d['n'][q]: E.append((i*500+d['x'][q]/50,j*500+d['y'][q]/50,d['a'][q]/1000,k&31,d['n'][q],d['t'][q],d['b'][q]))
P=np.array([e[:2] for e in E]); a=np.array([e[2] for e in E]); at=door(P,np.c_[np.sin(a),-np.cos(a)]); say(len(E),'restaurants and cafes,',(at<0).sum(),'with no ordinary street outside')
out=collections.defaultdict(lambda:dict(e=[],n=[],t=[],b=[],h=[])); W=0; ne=0; lost=0; LAT=[]
for e,i,p in zip(E,at,P):
    if i<0: continue
    lat=(p-C[i])@RT[i]; q=stop(CH[i],S[i],i,1 if lat>0 else -1)
    if not q: lost+=1; continue
    s,l=q
    if abs(l)>abs(lat)-.7: l=np.sign(lat)*max(1.5,abs(lat)-.7)
    b=out[KEY[i]]; b['e']+=[int(CH[i]),round(s*10),round(l*10),e[3]]; b['n'].append(e[4]); b['t'].append(e[5] or 0); b['b'].append(int(e[6])); W+=WEIGHT[e[3]]; ne+=1; LAT.append(abs(l))
say(ne,'placed,',lost,'too close to a corner; median',np.median(LAT).round(1),'m from the middle of the street')
# homes
A=pd.read_pickle('work/attrs.pkl'); raw=np.load('work/fp_model.npy',allow_pickle=True); G=sh.from_wkb(raw) if isinstance(raw[0],(bytes,bytearray)) else raw; c=sh.centroid(G); B=pd.DataFrame(dict(bin=A['bin'].fillna(0).astype(np.int64).values,x=sh.get_x(c),y=sh.get_y(c)))
R=pd.read_pickle('work/residents.pkl'); R=R[R.est>0].drop_duplicates('bin').merge(B[B.bin>0].drop_duplicates('bin'),on='bin'); H=R[['x','y']].to_numpy(); ok=np.isfinite(H).all(1); H=H[ok]; ppl=R.est.to_numpy()[ok]; hi=door(H,k=16,far=70); say(len(H),'homes,',f'{ppl[hi<0].sum()/ppl.sum():.1%} of residents with no street outside')
g=pd.DataFrame(dict(i=hi,p=ppl)); lat=((H-C[np.maximum(hi,0)])*RT[np.maximum(hi,0)]).sum(1); g['sg']=np.where(lat>0,1,-1); g=g[g.i>=0]; g['c']=CH[g.i]; g['q']=(S[g.i]//40).astype(int); g=g.sort_values('p',ascending=False).groupby(['c','sg','q']).agg(i=('i','first'),p=('p','sum')).reset_index(); nh=0
for c_,sg,i,p in zip(g.c,g.sg,g.i,g.p):
    q=stop(c_,S[i],i,sg)
    if q: out[KEY[i]]['h']+=[int(c_),round(q[0]*10),round(q[1]*10),max(1,round(p))]; nh+=1
say(nh,'groups of homes')
os.makedirs('site/deliver',exist_ok=True); [os.remove(f) for f in glob.glob('site/deliver/*') if not f.endswith('.txt')]; size=0
for k,b in out.items():
    z=gzip.compress(json.dumps(b,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0); size+=len(z); open('site/deliver/'+os.path.basename(files[k]),'wb').write(z)
json.dump(dict(blocks=sorted(os.path.basename(files[k])[:-4] for k in out),weight=round(W,1),places=ne,groups=nh,weekly=WEEKLY,bike=round(BYBIKE,3),hours=[round(float(v),4) for v in hour],moped=round(MOPED,3),part={str(k):v for k,v in WEIGHT.items()}),open('site/deliver/index.json','w')); say(len(out),'files',round(size/1e6,2),'MB; peak hour',round(WEEKLY/7*BYBIKE*hour.max()),'deliveries at',int(hour.argmax()))
