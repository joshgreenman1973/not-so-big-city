"""How well the laser finds play equipment and hoops: compares it with equipment people mapped on OpenStreetMap. Writes work/parks/check.json."""
import sys; sys.path.insert(0,'bake'); import parks as pk,numpy as np,shapely as sh,json
from scipy.spatial import cKDTree
pk.init(); T=sh.STRtree(sh.points([e[2:] for e in pk.EQ])); hit=tot=sw=swt=0; extra=[0,0]; off=[]
for p in pk.P:
    g=p['g']
    if p['roof']: continue
    eq=[pk.EQ[k] for k in T.query(g,predicate='intersects')]; b=g.bounds
    if not eq: continue
    r=pk.near(g.centroid.coords[0],np.hypot(b[2]-b[0],b[3]-b[1])/2+3); C,free,_=pk.comps(r,g)
    if free<.6 or len(r)<20: continue   # only where trees leave a clear view
    S=[q for q in C if q['t']=='structure' and pk.real(q)]; W=[q for q in C if q['t']=='swing']; pts=np.concatenate([q['r'][:,:2] for q in S]) if S else np.zeros((0,2)); wts=np.concatenate([q['r'][:,:2] for q in W]) if W else np.zeros((0,2))
    for e in eq:
        c=np.array(e[2:])
        if e[1] in('structure','structure;slide','multi_play'): tot+=1; d=np.hypot(*(pts-c).T).min() if len(pts) else 99; hit+=d<4; off.append(d)
        if e[1] in('swing','swings'): swt+=1; sw+=(np.hypot(*(wts-c).T).min() if len(wts) else 99)<4
    if sum(e[1] in('structure','structure;slide','multi_play','climbingframe','slide','playhouse') for e in eq)>=2:
        E=np.array([e[2:] for e in eq])
        for q in S: extra[1]+=1; extra[0]+=np.hypot(*(E-q['c']).T).min()<9
out=dict(structures_mapped=tot,structures_found=int(hit),swings_mapped=swt,swings_found=int(sw),found=extra[1],found_mapped=int(extra[0])); print(out); json.dump(out,open('work/parks/check.json','w'))
