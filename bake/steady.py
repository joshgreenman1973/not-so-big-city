"""Second look at roofs that came out of the laser scan jagged. Rebuilds each with its jumbled parts cut into level steps and keeps that version when it is much calmer and still
fits the readings held back for the test. Run after shapes.py; changes work/shapes/new.pkl in place and lists what it did in work/shapes/steady.json."""
import sys; sys.path.insert(0,'bake'); import json,pickle,time,numpy as np,shapely as sh,collections
from multiprocessing import Pool
import relief,shapes,shapes_score as ss
def rough(S):
    "share of the roof that is steep, times the average bend between neighboring triangles"
    T=[s['T'] for s in S if s.get('T') is not None and len(s['T']) and s['g'] is not None]; tot=sum(s['g'].area for s in S if s['g'] is not None)
    if not T: return 0.
    a=np.concatenate(T).reshape(-1,3,3); n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); ar=np.linalg.norm(n,axis=1)/2; k=ar>1e-6; a=a[k]; n=n[k]/(2*ar[k,None]); n*=np.sign(n[:,2:3]+1e-9); p=ar[k]*n[:,2]; sl=np.degrees(np.arccos(np.clip(n[:,2],0,1))); key={}
    for t,q in enumerate(np.round(a,2)):
        for u,v in ((0,1),(1,2),(2,0)): key.setdefault(tuple(sorted((tuple(q[u]),tuple(q[v])))),[]).append(t)
    E=np.array([v for v in key.values() if len(v)==2])
    if not len(E): return 0.
    g=np.degrees(np.arccos(np.clip((n[E[:,0]]*n[E[:,1]]).sum(1),-1,1))); w=np.minimum(p[E[:,0]],p[E[:,1]]); return float(p[sl>18].sum()/tot*(g*w).sum()/max(w.sum(),1e-9))
def job(a):
    i,o=a; J0=rough(o['S']); y=shapes.A.construction_year[i]
    if y>=2013 and (J0>6 or i in (239217,885029) or o['final'][0]<.6):      # going up when the scan was flown: the mapped pieces show it finished
        try: m=shapes.frommap(i,o['base'],o['grade'])
        except Exception: m=None
        z=max(s['z'] for s in o['S'] if s['z'] is not None)-o['grade']
        if m and m[2]>.8 and m[3]==0 and m[4]>.94*z and len(shapes.J.get(i,[]))>2: return i,J0,dict(kept=True,mapped=True,S=m[1],tris=len(m[0]),steps=-1,top=(round(z),m[4]))
    if J0<6: return i,J0,None
    try:
        p=shapes.pts(i); H=(shapes.A.height_roof[i] or 0)*.3048; cap=o['grade']+H if H else 1e9; near=[]
        for j in shapes.FT.query(sh.buffer(shapes.fp[i],2.),'intersects'):
            if j!=i and ((shapes.A.height_roof[j] or 0)*.3048>H+8 or shapes.SRC[j]==1): near.append((shapes.fp[j],9999. if shapes.SRC[j]==1 else o['grade']+shapes.A.height_roof[j]*.3048))
        rng=np.random.default_rng(i); te=rng.random(len(p))<.2; k=ss.roofonly(np.c_[p,te]); h=k[k[:,4]>0][:,:4]; h=h[rng.permutation(len(h))[:12000]]; best=None
        for steps,jm in ((1.3,1.),(2.2,1.),(2.2,.55),(3.4,.55)):
            r=relief.build(p[~te],shapes.fp[i],o['base'],shapes.TK.get(i,()),jump=o['jump']*jm,near=near,top=cap,steps=steps)
            if r is None: continue
            f=ss.score(r[0],h)[:2]; J=rough(r[1]); v=f[0]-.012*J
            if best is None or v>best[0]: best=(v,(steps,jm),f,J)
        old=(o.get('laser') or o['final'])
        if best is None or best[3]>max(.62*J0,4.5) or best[2][0]<max(.6,old[0]-.16,o['now'][0]+.06): return i,J0,dict(kept=False,try_=None if best is None else (best[1],round(best[2][0],3),round(best[3],1)),old=round(old[0],3))
        r=relief.build(p,shapes.fp[i],o['base'],shapes.TK.get(i,()),jump=o['jump']*best[1][1],near=near,top=cap,steps=best[1][0]); z=max(s['z'] for s in r[1])
        if z>max(s['z'] for s in o['S'])+4: return i,J0,dict(kept=False,tall=z,old=round(old[0],3))
        return i,J0,dict(kept=True,S=r[1],tris=len(r[0]),steps=best[1],laser=best[2],J=rough(r[1]),final=ss.score(r[0],h)[:2],old=round(old[0],3))
    except Exception as e: return i,J0,dict(kept=False,err=f'{type(e).__name__}: {e}'[:120])
if __name__=='__main__':
    t=time.time(); a=[x for x in sys.argv[1:] if x!='dry']; R=pickle.load(open('work/shapes/new.pkl','rb')); W=[(i,o) for i,o in R.items() if o and o.get('pick')=='laser' and o.get('S') and not o.get('cut') and not o.get('steady') and (not a or i in set(map(int,a[0].split(','))))]; print(len(W),'to look at',flush=True); C=collections.Counter(); O={}
    with Pool(8,shapes.init) as P:
        for n,(i,J0,q) in enumerate(P.imap_unordered(job,W,chunksize=2)):
            if q is None: C['calm']+=1; continue
            C['stepped' if q['kept'] else 'error' if 'err' in q else 'left']+=1; O[i]=dict(J0=round(J0,1),**{k:v for k,v in q.items() if k!='S'})
            if q.get('mapped'): R[i].update(S=q['S'],tris=q['tris'],pick='mapnew',steady=-1); C['mapped']+=1
            elif q['kept']: R[i].update(S=q['S'],tris=q['tris'],laser=q['laser'],final=q['final'],steady=q['steps'])
            if n%500==0: print(n,dict(C),round(time.time()-t),'s',flush=True)
    print(dict(C),round(time.time()-t),'s'); json.dump({str(k):v for k,v in O.items()},open('work/shapes/steady.json','w'),default=float)
    if a:
        for i,v in O.items(): print(i,v)
    pickle.dump({i:R[i] for i in O if R[i].get('steady')} if 'dry' in sys.argv else R,open('work/shapes/steady_try.pkl' if 'dry' in sys.argv else 'work/shapes/new.pkl','wb'))
