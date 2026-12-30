"""Third look at roofs built from the laser scan, for the ones steady.py let through. Tanks, vents, stairheads and parapets on a flat roof can come out joined into one crumpled sheet.
Rebuilds those roofs in level steps, and keeps a step version only when the crumpling is gone and it still fits the readings held back for the test better than the city's plain shape did.
Roofs that slope or curve smoothly are left alone. Run after steady.py; changes work/shapes/new.pkl in place, lists what it did in work/shapes/calm.json and prints the numbers for onetile.py."""
import sys; sys.path.insert(0,'bake'); import json,pickle,time,numpy as np,collections
from multiprocessing import Pool
import relief,shapes,shapes_score as ss
from steady import rough
def kinds(S):
    "share of the roof that is crumpled (sloped, and bent against a neighbor), and share in smooth slopes"
    T=[s['T'] for s in S if s.get('T') is not None and len(s['T']) and s['g'] is not None]; tot=sum(s['g'].area for s in S if s['g'] is not None)
    if not T: return 0.,0.
    a=np.concatenate(T).reshape(-1,3,3); n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); ar=np.linalg.norm(n,axis=1)/2; k=ar>1e-6; a=a[k]; n=n[k]/(2*ar[k,None]); n*=np.sign(n[:,2:3]+1e-9); p=ar[k]*n[:,2]; sl=np.degrees(np.arccos(np.clip(n[:,2],0,1))); key={}
    for t,q in enumerate(np.round(a,2)):
        for u,v in ((0,1),(1,2),(2,0)): key.setdefault(tuple(sorted((tuple(q[u]),tuple(q[v])))),[]).append(t)
    E=np.array([v for v in key.values() if len(v)==2]); m=np.zeros(len(a)); c=np.zeros(len(a))
    if len(E):
        g=np.degrees(np.arccos(np.clip((n[E[:,0]]*n[E[:,1]]).sum(1),-1,1)))
        for j in (0,1): np.add.at(m,E[:,j],g>14); np.add.at(c,E[:,j],1)
    bent=(m>=2)|(m>=c); up=sl>9; return float(p[up&bent].sum()/tot),float(p[up&~bent].sum()/tot)
def job(a):
    i,o=a; A=shapes.A; c,s=kinds(o['S']); cl=str(A.cls[i])[:1]
    if c<.1 or s>max(.3,c) or cl in 'MAB': return i,c,s,None
    try:
        p=shapes.pts(i); H=(A.height_roof[i] or 0)*.3048; H=0 if H!=H else H; cap=o['grade']+H if H else 1e9; near=[]
        for j in shapes.FT.query(shapes.sh.buffer(shapes.fp[i],2.),'intersects'):
            if j!=i and ((A.height_roof[j] or 0)*.3048>H+8 or shapes.SRC[j]==1): near.append((shapes.fp[j],9999. if shapes.SRC[j]==1 else o['grade']+A.height_roof[j]*.3048))
        rng=np.random.default_rng(i); te=rng.random(len(p))<.2; k=ss.roofonly(np.c_[p,te]); h=k[k[:,4]>0][:,:4]; h=h[rng.permutation(len(h))[:12000]]; B=[]; old=(o.get('laser') or o['final'])[0]
        for steps,jm,hard in ((1.3,1.,False),(2.2,.55,False),(3.4,.55,False),(1.3,1.,True),(2.2,.55,True),(3.4,.55,True)):
            r=relief.build(p[~te],shapes.fp[i],o['base'],shapes.TK.get(i,()),jump=o['jump']*jm,near=near,top=cap,steps=steps,hard=hard)
            if r is None: continue
            f=ss.score(r[0],h)[:2]; c1,s1=kinds(r[1])
            if c1>max(.3*c,.03) or f[0]<max(.62,old-.17,o['now'][0]+.03): continue
            B.append((f[0]-c1-.0004*len(r[1])-.02*hard,(steps,jm,hard),f))
        for best in sorted(B,key=lambda b:-b[0]):
            r=relief.build(p,shapes.fp[i],o['base'],shapes.TK.get(i,()),jump=o['jump']*best[1][1],near=near,top=cap,steps=best[1][0],hard=best[1][2]); c1,_=kinds(r[1])
            if c1<=max(.35*c,.04) and max(x['z'] for x in r[1])<=max(x['z'] for x in o['S'])+6: break
        else: return i,c,s,dict(kept=False,old=old,tried=len(B))
        return i,c,s,dict(kept=True,S=r[1],tris=len(r[0]),steps=best[1],laser=best[2],final=ss.score(r[0],h)[:2],old=old,left=c1)
    except Exception as e: return i,c,s,dict(kept=False,err=f'{type(e).__name__}: {e}'[:120])
if __name__=='__main__':
    LEFT={int(k) for k,v in json.load(open('work/shapes/calm.json')).items() if not v['kept']} if 'left' in sys.argv else set()     # 'left': only the ones an earlier run gave up on
    t=time.time(); R=pickle.load(open('work/shapes/new.pkl','rb')); mon=pickle.load(open('work/shapes/monuments.pkl','rb')); W=[(i,o) for i,o in R.items() if o and o.get('pick')=='laser' and o.get('S') and not o.get('cut') and i not in mon and ('left' not in sys.argv or i in LEFT)]; C=collections.Counter(); O={}
    with Pool(8,shapes.init) as P:
        for i,c,s,q in P.imap_unordered(job,W,chunksize=4):
            C['smooth' if q is None else 'stepped' if q['kept'] else 'error' if 'err' in q else 'left']+=1
            if q is None: continue
            O[i]=dict(crumpled=round(c,2),smooth=round(s,2),**{k:v for k,v in q.items() if k!='S'})
            if q['kept']: R[i].update(S=q['S'],tris=q['tris'],laser=q['laser'],final=q['final'],steady=q['steps'])
    print(dict(C),round(time.time()-t),'s'); print([v for v in O.values() if 'err' in v][:3]); json.dump({str(k):v for k,v in O.items()},open('work/shapes/calm2.json' if 'left' in sys.argv else 'work/shapes/calm.json','w'),default=float)
    if 'dry' not in sys.argv: pickle.dump(R,open('work/shapes/new.pkl','wb'))
    print('IDS',*[i for i,v in O.items() if v['kept']])
