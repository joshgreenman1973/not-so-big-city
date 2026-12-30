"""Bus shelters -> site/roads. Run after traffic.py. The city's list (t4f2-8md7) gives each shelter's coordinates and the
number of the bus stop it serves, but half the coordinates are rounded to four decimals, which is about 5 m either way.
So each shelter keeps its published place along the street and moves to the curb its stop is on, a normal distance back
from it, clear of the stop's pole, buildings, trees and hydrants. Prints the counts for the method page -> work/shelters.json."""
import sys,json,gzip,glob,pickle,collections; sys.path.insert(0,'bake')
import numpy as np,pandas as pd,shapely as sh
from planim import model
from dem_check import at
LONG,DEEP,BACK=4.25,1.5,1.4        # the drawn shelter's length and depth, and its middle's distance from the curb. Meters
# usage: shelters.py; shelterscan.py; shelters.py write
def load():
    t=pd.DataFrame(json.load(open('raw/traffic/shelters.json'))); t['fine']=[min(len(a.partition('.')[2]),len(b.partition('.')[2]))>=5 for a,b in zip(t.longitude,t.latitude)]
    s=pd.concat([pd.read_csv(f'raw/bus/gtfs_{b}/stops.txt') for b in ('b','bx','m','q','si','busco')]).drop_duplicates('stop_id'); s['busstopid']=s.stop_id.astype(str)
    t=t.merge(s[['busstopid','stop_lon','stop_lat']],on='busstopid',how='left'); t['p']=list(model(t[['longitude','latitude']].to_numpy(float))); t['s']=list(model(t[['stop_lon','stop_lat']].to_numpy(float))); return t
def fixtures():
    F=collections.defaultdict(list)
    for f in glob.glob('site/roads/*_*.bin'):
        d=json.load(gzip.open(f))
        for k in ('stops','hydrants','links','links5','links5ad','newsstands','docks'): F[k]+=d.get(k,[])
    return {k:np.array(v,float).reshape(-1,4)/[10,10,10,1000] for k,v in F.items()}
def place(t):
    bed=sh.make_valid(sh.from_wkb(pickle.load(open('work/pl_roadbed.pkl','rb'))[1])); road=sh.STRtree(bed)
    rim=np.array([r for r in sh.get_parts(sh.boundary(bed)) if r.length>6],object); RT=sh.STRtree(rim)
    walls=sh.STRtree(sh.make_valid(sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True))))
    F=fixtures(); poles=sh.STRtree(sh.points(F['stops'][:,:2])); trees=np.load('work/trees.npz'); solid=np.concatenate([np.c_[trees['x'],trees['y']]]+[F[k][:,:2] for k in F if k!='stops']); near=sh.STRtree(sh.points(solid))
    out=[]; how=collections.Counter()
    for p,s,fine in zip(t.p,t.s,t.fine):
        P=sh.Point(p); i=RT.nearest(P); far=P.distance(rim[i]); onroad=len(road.query(P,predicate='within'))>0
        gap=np.hypot(*(p-s)) if np.isfinite(s).all() else np.inf
        if far>12 and not onroad and not len(walls.query(P,predicate='within')) and fine:      # a terminal or plaza, away from any curb
            c=np.array(rim[i].interpolate(rim[i].project(P)).coords[0]); v=c-p; out.append((*p,np.arctan2(v[1],v[0]))); how['kept']+=1; continue
        if gap<60:        # the curb where its bus stops, if the published point is nearer to another
            q=sh.Point(s); j=RT.nearest(q); near_s=P.distance(rim[j])
            if j!=i and near_s<(12 if fine else 18): i=j; how['curb of its stop']+=1
        r=rim[i]; L=r.length; l0=r.project(P); best=None
        ring=r.is_ring; on=lambda l:np.array(r.interpolate(l%L if ring else min(max(l,0),L)).coords[0])
        for back in (BACK,1.1):
            for step in np.arange(0,14.1,.5):
                for l in ((l0+step,l0-step) if step else (l0,)):
                    a,b=on(l-LONG/2),on(l+LONG/2); u=b-a; n=np.hypot(*u)
                    if n<LONG*.97: continue                     # around a corner
                    u/=n; m=on(l); v=np.array([-u[1],u[0]])
                    if len(road.query(sh.Point(m+v*.6),predicate='within')): v=-v
                    c=m+v*back; box=sh.Polygon([c+u*x+v*y for x,y in ((-LONG/2,-DEEP/2),(LONG/2,-DEEP/2),(LONG/2,DEEP/2),(-LONG/2,DEEP/2))])
                    cost=step*(1 if fine else .6)+(back<BACK)*3
                    if best and cost>=best[0]: continue
                    if len(road.query(sh.buffer(box,-.15),predicate='intersects')): continue
                    cost+=25*(len(walls.query(box,predicate='intersects'))>0)+12*(len(poles.query(sh.buffer(box,.25),predicate='intersects'))>0)+8*(len(near.query(sh.buffer(box,.2),predicate='intersects'))>0)
                    if best is None or cost<best[0]: best=(cost,c,-v)
        if best is None: v=on(l0)-p; out.append((*p,np.arctan2(v[1],v[0]))); how['no straight curb']+=1; continue
        out.append((*best[1],np.arctan2(best[2][1],best[2][0]))); how['clear' if best[0]<8 else 'tight']+=1
    return np.array(out),how
def scanned(X,t):
    """Where shelterscan.py found a roof, use it. One roof can't serve two shelters: the better match keeps it."""
    R=np.concatenate([np.load(f) for f in glob.glob('work/shelterscan*.npy')]); R=R[R[:,1]>=12]; R=R[np.argsort(-R[:,1])]; Y=X.copy(); hit=np.zeros(len(X),bool); used=[]
    for i,q,s,c,z,x,y in R:
        i=int(i)
        if any(abs(x-a)<3 and abs(y-b)<3 for a,b in used): continue
        used.append((x,y)); Y[i,:2]=x,y; hit[i]=True
    return Y,hit
def tidy(X,hit):
    """Set back any roof whose edge would hang over the model's roadway, and line each up with the curb beside it."""
    bed=sh.make_valid(sh.from_wkb(pickle.load(open('work/pl_roadbed.pkl','rb'))[1])); road=sh.STRtree(bed); rim=np.array([r for r in sh.get_parts(sh.boundary(bed)) if r.length>6],object); RT=sh.STRtree(rim); n=0
    for i in np.flatnonzero(hit):
        p=X[i,:2]; r=rim[RT.nearest(sh.Point(p))]; L=r.length; l=r.project(sh.Point(p)); on=lambda q:np.array(r.interpolate(q%L).coords[0]); a,b=on(l-2),on(l+2); u=b-a; m=np.hypot(*u)
        if m<3.6 or sh.Point(p).distance(r)>6: continue
        u/=m; v=np.array([-u[1],u[0]]); v=-v if len(road.query(sh.Point(on(l)+v*.6),predicate='within')) else v; X[i,2]=np.arctan2(-v[1],-v[0]); back=(p-on(l))@v
        if back<1.05: X[i,:2]=p+v*(1.05-back); n+=1
    return X,n
def poles(X):
    """A stop's pole that lands inside a shelter moves just past the end of it. The timetable's stop coordinates are approximate."""
    T=sh.STRtree(sh.points(X[:,:2])); moves={}
    for f in glob.glob('site/roads/*_*.bin'):
        d=json.load(gzip.open(f)); s=d.get('stops',[]); ch=False
        for k in range(0,len(s),4):
            p=np.array(s[k:k+2])/10
            for j in T.query(sh.Point(p).buffer(3.4)):
                c=X[j]; v=np.array([np.cos(c[2]),np.sin(c[2])]); u=np.array([-v[1],v[0]]); a,b=(p-c[:2])@u,(p-c[:2])@v
                if abs(a)<LONG/2+.35 and -DEEP/2-.25<b<DEEP/2+.6:
                    q=c[:2]+u*(LONG/2+.75)*(1 if a>=0 else -1)+v*.45; z=at(np.array([q[0]]),np.array([q[1]]))[0]
                    if int(q[0]*10)//10000!=s[k]//10000 or int(q[1]*10)//10000!=s[k+1]//10000 or not np.isfinite(z): continue
                    n=[round(q[0]*10),round(q[1]*10),round(z*10),s[k+3]]; moves[f'{s[k]},{s[k+1]}']=n; s[k:k+4]=n; ch=True; break
        if ch: open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':')).encode(),9,mtime=0))
    for f in glob.glob('site/curbs/*_*.bin'):
        d=json.load(gzip.open(f)); ch=False
        for r in d.get('b',[]):
            n=moves.get(f'{r[0]},{r[1]}')
            if n and (n[0]//10000,n[1]//10000)==(r[0]//10000,r[1]//10000): r[:4]=n; ch=True
            elif n: raise SystemExit('pole crosses squares '+f)
        if ch: open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':'),ensure_ascii=False).encode(),7,mtime=0))
    old=json.load(open('work/stopmoves.json')) if glob.glob('work/stopmoves.json') else {}; json.dump({**old,**moves},open('work/stopmoves.json','w')); return len(moves)
if __name__=='__main__':
    t=load(); X,how=place(t); moved=np.hypot(*(X[:,:2]-np.array(list(t.p))).T); print(len(X),dict(how),'moved',np.percentile(moved,[50,75,90,99]).round(1)); np.save('work/shelters.npy',X)
    if 'write' in sys.argv:
        X,hit=scanned(X,t); X,n=tidy(X,hit); off=np.hypot(*(X[:,:2]-np.array(list(t.p))).T); print('from the scan',hit.sum(),'set back',n,'published off by',np.percentile(off[hit],[50,75,90,95]).round(1))
        z=at(*X[:,:2].T); ok=np.isfinite(z); R=np.rint(np.c_[X[:,:2]*10,z*10,X[:,2]*1000][ok]).astype(int); B=collections.defaultdict(list)
        for r in R.tolist(): B[f'{r[0]//20000}_{r[1]//20000}']+=r
        for f in glob.glob('site/roads/*_*.bin'):
            k=f[11:-4]; d=json.load(gzip.open(f))
            if d.get('shelters',[])==B.get(k,[]): B.pop(k,0); continue
            d['shelters']=B.pop(k,[]); open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':')).encode(),9,mtime=0))
        assert not B,list(B)
        json.dump(dict(n=int(ok.sum()),coarse=int((~t.fine).sum()),scan=int(hit.sum()),median=round(float(np.median(off[hit])),1),p90=round(float(np.percentile(off[hit],90)),1)),open('work/shelters.json','w')); print('written',ok.sum(),'poles moved',poles(X))
