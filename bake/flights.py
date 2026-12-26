"""Pack one recorded day of flights for the viewer: site/air.bin. Run after fetch_flights and terrain.

Height is the aircraft's own satellite reading, moved from the ellipsoid to the model's sea level. Where there is none, its
pressure altitude is used, corrected hour by hour from the aircraft that report both. On the ground, the model's ground is used."""
import collections, gzip, json, re
import numpy as np, shapely as sh
from planim import model
from dem_check import at

FT=.3048; GEOID=-32.7; TOP=3700.; DAY0=1797465600   # Dec. 17, 2026, midnight in Greenwich
PORT={'LGA':(40.7769,-73.8740),'JFK':(40.6413,-73.7781),'EWR':(40.6895,-74.1745),'TEB':(40.8501,-74.0608)}
JET4={'A3','A4','A5'}

def thin(t,q,tol):
    """fewest points that keep the aircraft within tol metres of where it was at every recorded moment"""
    keep=np.zeros(len(t),bool); keep[[0,-1]]=True; todo=[(0,len(t)-1)]
    while todo:
        a,b=todo.pop()
        if b-a<2: continue
        f=((t[a+1:b]-t[a])/max(1e-6,t[b]-t[a]))[:,None]; d=np.abs(q[a]+(q[b]-q[a])*f-q[a+1:b]); d[:,2]*=1.6; e=np.linalg.norm(d,axis=1); k=int(e.argmax())
        if e[k]>tol: keep[a+1+k]=True; todo+=[(a,a+1+k),(a+1+k,b)]
    return np.flatnonzero(keep)

A=[json.loads(l) for l in gzip.open('raw/air/day.jsonl.gz','rt')]
diff=collections.defaultdict(list)
for a in A:
    for p in a['p']:
        if isinstance(p[3],(int,float)) and p[4] is not None and p[3]<6000: diff[int(p[0]//3600%24)].append(p[4]-p[3])
hourly=np.array([np.median(diff[h]) for h in range(24)]); base=min(min(p[0] for p in a['p']) for a in A); DAY0=int(base//86400*86400)
port={k:model(np.array([[x,y]]))[0] for k,(y,x) in PORT.items()}
city=sh.from_wkb(open('work/city.wkb','rb').read()); sh.prepare(city); types=[]; tix={}; out=[]; touch=[]; n=0; land=collections.Counter()
for a in A:
    cat=collections.Counter(p[9] for p in a['p'] if p[9]).most_common(1); cat=cat[0][0] if cat else ''
    if cat[:1] in 'CD' and cat: continue                                    # ground vehicles and beacons
    P=a['p']; t=np.array([p[0] for p in P])-DAY0; xy=model(np.array([[p[2],p[1]] for p in P],float)); gnd=np.array([p[3]=='ground' for p in P])
    z=np.array([p[4]*FT-GEOID if p[4] is not None else (p[3]+hourly[int(p[0]//3600%24)])*FT-GEOID if isinstance(p[3],(int,float)) else np.nan for p in P],float)
    inside=sh.contains_xy(city,*xy.T); g=np.full(len(t),np.nan); g[inside]=at(*xy[inside].T); g=np.where(np.isfinite(g),g,0.); z=np.where(gnd,g,np.maximum(z,g))
    ok=np.isfinite(z)&(z<TOP)&(xy[:,0]>-1500)&(xy[:,0]<49500)&(xy[:,1]>-2500)&(xy[:,1]<48500)&(inside|(z>45)); call=''
    names=[p[8] for p in P]; idx=np.flatnonzero(ok)
    if len(idx)<3: continue
    cut=np.flatnonzero((np.diff(t[idx])>90)|(np.diff(idx)>1)|(np.linalg.norm(np.diff(xy[idx],axis=0),axis=1)/np.maximum(.5,np.diff(t[idx]))>330))+1
    for s in np.split(idx,cut):
        s=s[np.r_[True,np.diff(t[s])>.05]]
        if len(s)<3: continue
        q=np.c_[xy[s],z[s]]; far=np.linalg.norm(q[:,:2]-q[0,:2],axis=1).max()
        if far<60: continue                                                # parked all the while, so its heading isn't known
        k=thin(t[s],q,5. if q[:,2].max()<40 else 9.); q=q[k]; T=t[s][k]; name=next((v for v in [names[j] for j in s]+names if v),'')
        G=gnd[s]; where=['','']
        if G.any() and not G.all():
            for e,side in ((np.flatnonzero(G)[0],1),(np.flatnonzero(G)[-1],0)):
                d={u:np.hypot(*(xy[s][e]-c)) for u,c in port.items()}; u=min(d,key=d.get)
                if d[u]<3200 and (not G[0] if side else not G[-1]): where[side]=u; land[u+(' landing' if side else ' takeoff')]+=1
            i=np.flatnonzero(~G[:-1]&G[1:]); touch+= [z[s][j]-g[s][j] for j in i if t[s][j+1]-t[s][j]<6]
        private=bool(a['flags']&12) or not re.match(r'[A-Z]{3}\d',name or ''); ty=(a['t'] or '',a['desc'] or '',cat)
        if ty not in tix: tix[ty]=len(types); types.append(ty)
        # only airline and charter flight numbers are kept; private aircraft, and any whose owner asked not to be tracked, are drawn but not named
        d=np.diff(np.c_[np.rint(T*2),np.rint(q)].astype(int),axis=0,prepend=0); out.append([tix[ty],'' if private else name,*where,d.ravel().tolist()]); n+=len(T)
out.sort(key=lambda r:r[4][0]); meta=dict(from_='2026-12-16T19:00-05:00',to='2026-12-17T19:00-05:00',day0=DAY0,types=types,tracks=out)
raw=json.dumps(meta,separators=(',',':')).encode(); open('site/air.bin','wb').write(gzip.compress(raw,9,mtime=0))
up=np.array(touch); stats=dict(tracks=len(out),points=n,read=sum(len(a['p']) for a in A),land=dict(land),touchdowns=len(up),above=[round(float(v),1) for v in np.percentile(up,[10,50,90])]); json.dump(stats,open('work/air/stats.json','w')); print(stats,len(raw)//1000,'KB raw',len(open('site/air.bin','rb').read())//1000,'KB')
