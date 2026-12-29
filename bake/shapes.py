"""Truer building shapes. Each building picked by shapescan.py is rebuilt from the 2017 laser scan (relief.py) and, where OpenStreetMap contributors have mapped its pieces, from
those (osmparts.py). One laser reading in five is held back and used only to score the candidates against the shape drawn before: the share of roof readings within a meter.
A new shape is kept only if it scores clearly better. Buildings finished after the scan can't be scored, so they take the mapped pieces when their height agrees with the city's
own figure. Writes work/shapes/new.pkl."""
import sys; sys.path.insert(0,'bake'); import os,glob,json,time,pickle,numpy as np,shapely as sh,pandas as pd,collections
from multiprocessing import Pool
import relief,shapes_score as ss,osmparts as op
from dem_check import at
def index():
    D=collections.defaultdict(list)
    for f in glob.glob('work/shapes/scan/*.npz')+glob.glob('work/shapes/scan[23]/*.npz'):
        z=np.load(f); s=np.r_[0,np.cumsum(z['cnt'])]
        for i,a,b in zip(z['ids'],s,s[1:]): D[int(i)].append((f,int(a),int(b)))
    return dict(D)
def init():
    global fp,A,SRC,P,J,OUT,OT,IX,TK,LOT,FT,tiles; import tiles; tiles.init(); fp=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); A=pd.read_pickle('work/attrs.pkl'); SRC=np.load('work/city.npz')['src']; P,J=pickle.load(open('work/osmparts.pkl','rb')); IX=pickle.load(open('work/shapes/index.pkl','rb')); TK={}
    for f in sorted(glob.glob('work/tanks_[0-9].pkl')):
        for k,v in pickle.load(open(f,'rb'))[0].items(): TK.setdefault(k,[]).extend([(w[0],w[1],w[3]) for w in v])
    OUT=pickle.load(open('work/shapes/outlines.pkl','rb')); OT=sh.STRtree([q['g'] for q in OUT]); LOT=pickle.load(open('work/shapes/lots.pkl','rb')); FT=sh.STRtree(fp)
def now(i):
    "the building as the model drew it before"
    if i in tiles.M: return tiles.M[i].reshape(-1,3,3)/np.array([500,500,100.])
    R,base,grade,_=tiles.building(i); O=[]; k=0
    while k<len(R):
        q=R[k]; H=[]; k+=1
        while k<len(R) and R[k]['hole']: H.append(R[k]['X']); k+=1
        if len(q['X'])<3: continue
        g=sh.make_valid(sh.Polygon(q['X'],[h for h in H if len(h)>2]))
        for r in sh.get_parts(g):
            if r.geom_type!='Polygon' or r.area<.05: continue
            if q['p'] is None: O.append(op.up(r,float(q['z'])))
            else: X0=q['X'][0]; f=lambda X:tiles.planez(q['p'],X[:,0]-X0[0],X[:,1]-X0[1]); O+=[op.up(c,f) for c in op.cut(r,[])] if q['p'][0]==1 else [op.up(c,f) for x in range(1) for c in sub(r)]
    return np.concatenate(O) if O else np.zeros((0,3,3))
def sub(r,step=2.):
    "small pieces, so a ridge inside the outline is followed closely enough to score"
    b=r.bounds; xs=np.arange(b[0],b[2]+step,step); ys=np.arange(b[1],b[3]+step,step); C=sh.box(*[a.ravel() for a in (*np.meshgrid(xs,ys),*np.meshgrid(xs+step,ys+step))]); I=sh.intersection(C,r); return [g for x in I for g in sh.get_parts(x) if g.geom_type=='Polygon' and g.area>.02]
def pts(i):
    L=IX.get(i)
    if not L: return None
    return np.concatenate([np.load(f)['p'][a:b] for f,a,b in L])/np.array([100.,100,100,1])
def ground(i): X=sh.get_coordinates(fp[i]); return X,at(X[:,0],X[:,1])
def mapped(i,base,grade):
    "OpenStreetMap pieces as rings and triangles, plus how much of the outline they cover"
    js=J.get(i,[]); g=sh.make_valid(fp[i]); Q=[P[j] for j in js]; H=(A.height_roof[i] or 0)*.3048
    U=sh.union_all([sh.make_valid(q['g']) for q in Q]) if Q else sh.Polygon()
    ex=[]
    for k in OT.query(g,'intersects'):
        q=OUT[k]
        if q['g'].area<4 or sh.intersection(q['g'],U).area>.25*q['g'].area or sh.intersection(q['g'],g).area<.75*q['g'].area: continue
        ex.append(q)
    Q=Q+ex; U=sh.union_all([U]+[sh.make_valid(q['g']) for q in ex]) if ex else U
    cov=sh.intersection(U,g).area/g.area if Q else 0.; return Q,U,cov,g
def flat(q,z0,g=None):
    "a level piece: rings with one height, walls down to where the piece starts"
    p=sh.geometry.polygon.orient(g if g is not None else q['g']); lo=z0+q['z0'] if q['z0']>.6 else -1e6; return dict(g=p,z=z0+q['z1'],low=lo,rings=[(np.asarray(r.coords)[:-1],np.full(len(r.coords)-1,lo)) for r in (p.exterior,*p.interiors)],T=None)
def frommap(i,base,grade):
    Q,U,cov,g=mapped(i,base,grade)
    if not Q or cov<.2: return None
    S=[]; T=[]; est=0
    for q in Q:
        t=op.mesh(q)+[0,0,grade]; T.append(t)
        if q['s']=='flat':
            S.append(flat(q,grade))
            if q['z0']>.6: b=op.up(q['g'],grade+q['z0'])[:,::-1]; S.append(dict(g=None,z=None,rings=None,T=b))
        else: S.append(dict(g=q['g'],z=grade+q['z1']-.5*(q['rh'] or 0),low=grade+q['z0'],rings=None,T=t))
    rest=sh.difference(g,sh.buffer(U,.8)); rest=sh.buffer(sh.buffer(rest,-1.2),1.2); ra=rest.area
    if ra>max(25,.05*g.area):   # an unmapped podium: as many floors as the lot's floor area leaves for it
        L=LOT.get(i); hi=[q for q in Q if q['z0']<8]; fa=sum(q['g'].area*max(1,q['z1']/3.6) for q in hi); fl=(L/ra-fa/ra) if L else 0; fl=float(np.clip(np.round(fl),1,6)) if L else 2.; h=1.+4.*fl; est=round(ra)
        for r in sh.get_parts(sh.make_valid(sh.simplify(rest,.3))):
            if r.geom_type=='Polygon' and r.area>8: q=dict(z0=0.,z1=h,g=r); S.append(flat(q,grade)); T.append(op.walls(r,0.,h)+[0,0,grade]); T.append(op.up(r,grade+h))
    return np.concatenate(T),S,cov,est,max(q['z1'] for q in Q)
def job(i):
    try: return job_(i)
    except Exception as e: return i,dict(i=i,pick=None,err=f'{type(e).__name__}: {e}'[:120])
def job_(i):
    t=time.time(); y=A.construction_year[i]; H=(A.height_roof[i] or 0)*.3048; X,z=ground(i)
    if not np.isfinite(z).any(): return i,None
    base=float(np.nanmin(z))-.25; grade=float(np.nanmedian(z)); o=dict(i=i,bin=int(A.bin[i]),src=int(SRC[i]),year=y,area=float(fp[i].area),H=H); p=pts(i); new=SRC[i]==1 and y>=2017
    try: m=frommap(i,base,grade)
    except Exception as e: m=None; o['maperr']=str(e)[:80]
    if m is not None: o.update(cov=m[2],est=m[3],topmap=m[4])
    near=[]; captop=grade+H if H else 1e9
    if p is not None:       # buildings next door that are taller, or newer than the survey and so of uncertain height when scanned
        for j in FT.query(sh.buffer(fp[i],2.),'intersects'):
            if j!=i and ((A.height_roof[j] or 0)*.3048>H+8 or SRC[j]==1): near.append((fp[j],9999. if SRC[j]==1 else grade+A.height_roof[j]*.3048))
    if p is not None and len(p)>60:
        rng=np.random.default_rng(i); te=rng.random(len(p))<.2; h=ss.roofonly(p)[:0] if len(p)<60 else None; k=ss.roofonly(np.c_[p,te]); h=k[k[:,4]>0][:,:4]; h=h[rng.permutation(len(h))[:12000]]
        if len(h)>=25 and (h[:,3]>0).sum()>=20:
            a=ss.score(now(i),h); o['now']=a[:2]; best=None
            for jump in (1.,2.2):
                try: r=relief.build(p[~te],fp[i],base,TK.get(i,()),jump=jump,near=near,top=captop)
                except Exception as e: o['err']=str(e)[:90]; r=None
                if r is None: continue
                b=ss.score(r[0],h); v=b[0]-.008*len(r[0])/1000
                if best is None or v>best[0]+.004: best=(v,jump,b[:2],len(r[0]))
            if best: o['laser']=best[2]; o['jump']=best[1]; o['tris']=best[3]
            if m is not None: c=ss.score(m[0],h); o['map']=c[:2]
    a=o.get('now'); b=o.get('laser'); c=o.get('map') if m is not None and m[2]>.8 and m[3]==0 else None; S=None
    if a is not None:
        need=max(a[0]+.25,.0 if a[0]<.6 else 2) if SRC[i]==2 else a[0]+(.08 if SRC[i]==1 else .12 if a[0]<.7 else .2); q=max([x[0] for x in (b,c) if x is not None],default=0)
        old=not y>=2017; ht=ss.roofonly(p)[:,2]; stale=SRC[i]==1 and H>5+1.5*(np.quantile(ht,.995)-grade)       # the city records a taller building than the scan saw
        if stale: q=0.; new=True
        if q>=max(need,.65 if q<a[0]+.4 else .55): o['pick']='map' if c is not None and c[0]>=q-.05 else 'laser'
        elif q<.65 and (new or not y>0): o['pick']='late'
        elif SRC[i]==1 and m is not None and m[2]>.2 and (o.get('map') or (0,))[0]>a[0]+.08: o['pick']='late'
    else: o['pick']='late' if SRC[i]==1 else None
    if o.get('pick')=='late': o['pick']='mapnew' if m is not None and m[2]>.2 and (abs(m[4]/max(H,1)-1)<.12 or m[4]>H) and SRC[i]==1 else None
    if o.get('pick')=='laser':
        cap=max(now(i)[...,2].max(),grade+H)
        for turn in range(3):       # pieces that are the tower next door: take their readings out and build again
            r=relief.build(p,fp[i],base,TK.get(i,()),jump=o['jump'],near=near,top=captop)
            if r is None: break
            bad=[s for s in r[1] if s.get('g') is not None and s['z']>cap+12 and any(sh.distance(s['g'],g_)<1.5 and (s['z']>cap+40 if h_>9000 else -8<s['z']-h_<20 if s['z']>cap+40 else abs(s['z']-h_)<5) for g_,h_ in near)]
            if not bad: break
            if turn==2: r=None; break
            u=sh.union_all([sh.buffer(s['g'],1.) for s in bad]); p=p[~(sh.contains_xy(u,p[:,0],p[:,1])&(p[:,2]>cap+6))]; o['cut']=o.get('cut',0)+len(bad)
        if r is None: o['pick']=None
        else: S=r[1]; f=ss.score(r[0],h); o['final']=f[:2]; o['tris']=len(r[0]); o['laser']=f[:2] if o.get('cut') else o['laser']
    elif o.get('pick') in ('map','mapnew'): S=m[1]; o['tris']=len(m[0])
    o['base']=base; o['grade']=grade; o['S']=S; o['sec']=time.time()-t; return i,o
def prepare():
    os.makedirs('work/shapes',exist_ok=True); pickle.dump(index(),open('work/shapes/index.pkl','wb')); A=pd.read_pickle('work/attrs.pkl')
    if not os.path.exists('work/shapes/outlines.pkl'): pickle.dump(op.read('raw/osmparts/new.json',True),open('work/shapes/outlines.pkl','wb'))
    if not os.path.exists('work/shapes/lots.pkl'): L=pd.read_csv('raw/pluto.csv.gz',usecols=['bbl','bldgarea'],low_memory=False).dropna(); L=dict(zip(L.bbl.astype('int64'),L.bldgarea*.092903)); pickle.dump({i:L[b] for i,b in enumerate(A.bbl) if b in L and L[b]>0},open('work/shapes/lots.pkl','wb'))
def todo():
    A=pd.read_pickle('work/attrs.pkl'); s=np.load('work/city.npz')['src']; P,J=pickle.load(open('work/osmparts.pkl','rb')); IX=pickle.load(open('work/shapes/index.pkl','rb')); y=A.construction_year.values; h=A.height_roof.fillna(0).values*.3048
    new=[i for i in np.flatnonzero((s==1)&~(y<2017)&(h>12)) if i in J]; return sorted(set(IX)|set(map(int,new)))
MONUMENTS=(438863,790445,163185,409919,60451,236931,264833,551961,613571,885414,680886,883043,318108,764338,1073926,880913,815315,571322,1083398)   # drawn one by one in monuments.py, canalarch.py and memorials.py
if __name__=='__main__':
    prepare(); t=time.time(); a=sys.argv[1:]; W=todo(); more=a==['more']; S2=set(int(i) for f in glob.glob('work/shapes/scan2/*.npz') for i in np.load(f)['ids']) if more else set(); old=pickle.load(open('work/shapes/new.pkl','rb')) if more else {}; W=[int(x) for x in a[0].split(',')] if a and not more else [i for i in W if i not in MONUMENTS and (i not in old or i in S2)]; out='new2' if more else 'try' if a else 'new'; print(len(W),'buildings',flush=True); R={}
    with Pool(8,init) as p:
        for n,(i,o) in enumerate(p.imap_unordered(job,W,chunksize=4)):
            if o: R[i]=o
            elif more: R[i]=dict(i=i,pick=None)
            if n%500==0: print(n,round(time.time()-t),'s',flush=True)
            if n%2000==1999: pickle.dump(R,open(f'work/shapes/{out}.part.pkl','wb'))
    pickle.dump(R,open(f'work/shapes/{out}.pkl','wb')); print('failed',[(i,o['err']) for i,o in R.items() if str(o.get('err','')).split(':')[0].endswith(('Error','Exception'))][:12]); print('DONE',len(R),collections.Counter(o.get('pick') for o in R.values()),round(time.time()-t),'s')
    if len(W)<60:
        for i,o in sorted(R.items()): print(i,o.get('bin'),f"pick {o.get('pick')} now {o.get('now')} laser {o.get('laser')} map {o.get('map')} cov {o.get('cov')} est {o.get('est')} tris {o.get('tris')} {o.get('sec',0):.1f}s {o.get('err','')} {o.get('maperr','')}")
