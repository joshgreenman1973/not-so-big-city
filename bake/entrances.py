"""Subway entrances on the street: stairs down, covered stairs up to elevated lines, and elevators. Positions are the MTA's.
Which way each stair runs and its size aren't recorded: a stair lines up with the curb and heads toward the middle of its station."""
import json, pickle
from collections import Counter
import numpy as np, shapely as sh
from planim import model
from dem_check import at
from curbs import curbs, roadway, ashore
E=json.load(open('raw/traffic/subway_entrances.json')); S={s['gtfs_stop_id']:s for s in json.load(open('raw/traffic/subway_stations.json'))}
poly=lambda k:sh.from_wkb(pickle.load(open(f'work/pl_{k}.pkl','rb'))[1])
out=sh.STRtree(np.concatenate([poly(k) for k in ('sidewalk','plaza','openspace','park','median','roadbed')]))
rows=[]; skipped=Counter()
for e in E:
    t=e['entrance_type']; s=S.get(e['gtfs_stop_id'])
    if t in('Station House','Easement - Passage','Underpass','Walkway','Overpass','Ramp'): skipped[t]+=1; continue
    up=s is not None and s['structure'] in('Elevated','Viaduct')
    if s is not None and s['structure'] in('Open Cut','Embankment','At Grade'): skipped[s['structure']]+=1; continue
    rows.append((float(e['entrance_longitude']),float(e['entrance_latitude']),2 if t=='Elevator' else 1 if up else 0,float((s or e).get('gtfs_longitude',e['entrance_longitude'])),float((s or e).get('gtfs_latitude',e['entrance_latitude'])),e['stop_name'],e['daytime_routes'],t.startswith('Easement')))
xy=model(np.array([r[:2] for r in rows])); mid=model(np.array([r[3:5] for r in rows])); kind=np.array([r[2] for r in rows]); ease=np.array([r[7] for r in rows])
near=np.zeros(len(xy),bool); near[np.unique(out.query(sh.points(xy),predicate='dwithin',distance=1.5)[0])]=True; open_=near&~ease; skipped['inside a building']=int((~open_).sum())
snap=curbs(); xy,keep,moved,_=ashore(roadway(),snap,xy); keep&=open_
q,n,d=snap(xy); v=q-xy; far=np.hypot(*v.T); v=np.where(far[:,None]>.05,v/np.maximum(far,.05)[:,None],0)        # toward the curb
gap=np.array([.95,1.05,1.15])[kind]+.45; close=(d<gap)&(far>.05); xy=np.where(close[:,None],q-v*gap[:,None],xy)          # clear of the curb
tang=np.c_[-v[:,1],v[:,0]]; lone=far<=.05; g=mid-xy; tang[lone]=g[lone]/np.maximum(1,np.hypot(*g[lone].T))[:,None]; turn=np.where((tang*g).sum(1)<0,-1,1); tang*=turn[:,None]
# the whole stair has to fit on the pavement: look for the nearest spot and heading where it does
paved=sh.STRtree(np.concatenate([poly(k) for k in ('sidewalk','plaza','openspace','park','median')])); bed=sh.STRtree(poly('roadbed')); span=np.array([(-2.6,2.6),(-4.2,6.4),(-1.2,1.2)])
U,W=[g.ravel() for g in np.meshgrid(np.linspace(0,1,6),(-1,0,1))]
def off(p,t,k):          # share of the stair's footprint that isn't on pavement
    lo,hi=span[k].T; a=lo[:,None]+(hi-lo)[:,None]*U; b=half[k][:,None]*W; n=np.c_[-t[:,1],t[:,0]]; q=(p[:,None]+t[:,None]*a[...,None]+n[:,None]*b[...,None]).reshape(-1,2)
    pts=sh.points(q); on=np.zeros(len(q),bool); on[np.unique(paved.query(pts,predicate='within')[0])]=True; on[np.unique(bed.query(pts,predicate='within')[0])]=False; return 1-on.reshape(len(p),-1).mean(1)
half=np.array([.95,1.05,1.15]); cost=off(xy,tang,kind); bad=np.flatnonzero((cost>.01)&keep); first=len(bad)
base,way=xy[bad].copy(),tang[bad].copy(); home=model(np.array([r[:2] for r in rows]))[bad]; best=cost[bad]*30; ring=[(0.,0.)]+[(r*np.cos(a),r*np.sin(a)) for r in (.6,1.2,1.8,2.6,3.6,5,7,9) for a in np.linspace(0,2*np.pi,12,endpoint=False)]
for turn in (0,np.pi,.15,-.15,np.pi/2,-np.pi/2):
    c,s_=np.cos(turn),np.sin(turn); t=way@np.array([[c,s_],[-s_,c]])
    for d in ring:
        p=base+np.array(d); w=off(p,t,kind[bad])*30+np.hypot(*(p-home).T)*.12+(abs(turn)>1.2)*.5*(turn!=np.pi)+(turn==np.pi)*.3; b=w<best; best[b]=w[b]; xy[bad[b]],tang[bad[b]]=p[b],t[b]
cost=off(xy,tang,kind); fits=cost<=.17; skipped['no room on the sidewalk']=int((keep&~fits).sum()); print('partly off the pavement at first',first,'after',int(((cost>.01)&keep).sum()),'left out',skipped['no room on the sidewalk']); keep&=fits; print('moved from the listed spot, m',np.percentile(np.hypot(*(xy-model(np.array([r[:2] for r in rows]))).T)[keep],[50,90,99]).round(1))
z=at(*xy.T); keep&=np.isfinite(z)
R=[[int(round(x*10)),int(round(y*10)),int(round(h*10)),int(round(np.arctan2(t[1],t[0])*1000)),int(k),r[5],r[6]] for (x,y),h,t,k,r,ok in zip(xy,z,tang,kind,rows,keep) if ok]
c=Counter(r[4] for r in R); json.dump(dict(counts=dict(down=c[0],up=c[1],lifts=c[2],listed=len(E),skipped=dict(skipped)),rows=R),open('site/entrances.json','w'),separators=(',',':'),ensure_ascii=False); print(len(R),dict(c),'moved',moved,dict(skipped))
