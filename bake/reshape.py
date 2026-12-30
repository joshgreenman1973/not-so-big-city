"""Puts the truer shapes from shapes.py and monuments.py into the finished map: opens only the 500 m tiles that hold them, swaps those buildings' geometry and leaves everything else in
the tile alone, then does the same for the distant view's list (work/far.pkl; run far.py afterward). Keeps the untouched originals in work/shapes/t0, so it can be run again."""
import sys; sys.path.insert(0,'bake'); import os,gzip,json,pickle,shutil,collections,time,numpy as np,shapely as sh
from multiprocessing import Pool
from tiles import enc,Pack
import solids as so,osmparts as op
T=500.; DROP=65535; KEEP='work/shapes/t0'; EXTRA={}; HOW={'laser':0,'map':1,'mapnew':1,'drawn':2,'filed':3,'lot':3}; NEWER='work/newer/fix.pkl'; TALLER='work/newer/heights.pkl'
def dec(body,e):
    a=np.frombuffer(body,np.uint8,e[1]*2,e[0]).astype(np.int32); q=a[:e[1]]|(a[e[1]:]<<8); d=(q>>1)^-(q&1); v=np.cumsum(d.reshape(-1,e[3]),0); return ((v+32768)&65535)-32768
def read(f):
    b=gzip.open(f).read(); n=int.from_bytes(b[:4],'little'); h=json.loads(b[4:4+n]); body=b[4+n:]; S={}
    for k,e in h['s'].items(): S[k]=(dec(body,e),e[3]) if e[2]=='d' else (np.frombuffer(body,{'B':np.uint8,'b':np.int8,'I':np.uint32}[e[2]],e[1],e[0]).copy(),0)
    return S,{k:v for k,v in h.items() if k!='s'}
def write(f,S,meta):
    P=Pack(); [P.add(k,v,s) for k,(v,s) in S.items()]; return P.out(f,**meta)
def pieces(o,base):
    "rings [(xy, z cm, wall bottoms cm, hole)], triangles (n,3,3) and paint, from one result"
    R=[]; M=[]; K=[]
    for s in o['S']:
        if s['rings'] is not None:
            z=s['z']
            for n,(X,lo) in enumerate(s['rings']):
                X=np.asarray(X,float); lo=np.asarray(lo,float); l=np.where(np.isnan(lo),DROP,np.clip(np.nan_to_num(np.round((lo-base)*100)),0,65000)); l=np.where((l<DROP)&(l<40),0,l); R.append((X,int(np.clip(round((z-base)*100),0,65000)),l.astype(int),n>0))
        if s['T'] is not None and len(s['T']): M.append(s['T']); K.append(np.full(len(s['T']),s.get('k',0)))
    return R,(np.concatenate(M) if M else np.zeros((0,3,3))),(np.concatenate(K) if K else np.zeros(0,int))
def mark(o):   # how the card describes the check: the share of held-back readings within a meter, 126 for an estimated podium, 127 for none
    q=None if o.get('mon') else o.get('laser') if o['pick']=='laser' else o.get('map') if o['pick']=='map' else None; return int(round(q[0]*100)) if q and q[0]==q[0] else 126 if o.get('est') and o['pick']!='laser' else 127
GEO=('nr','src','err','rn','rk','rz','v','lo','pp','mi','mi2','mv','mc')
PER=('bin','base','year','cls','fl','mat','tank','fc','us','gr')
def start(k,f):
    "building shapes as they were before this script first ran, everything else as the tile is now"
    A,_=read(k); B,meta=read(f); n=len(A['bin'][0]); B.update({q:(B[q][0][:n],B[q][1]) for q in PER if q in B}); assert (A['bin'][0]==B['bin'][0]).all(),f     # without the buildings a run of this script added
    return {**{q:v for q,v in B.items() if q not in GEO},**{q:v for q,v in A.items() if q in GEO}},meta
def snap(X,x0,y0): return np.round((X-[x0,y0])*50).astype(int)
def tile(a):
    (ti,tj),L=a; f=f'site/t/{ti}-{tj}.bin'; k=f'{KEEP}/{ti}-{tj}.bin'
    if not os.path.exists(k): shutil.copyfile(f,k)
    S,meta=start(k,f); x0,y0=(ti+.5)*T,(tj+.5)*T
    n0=len(read(k)[0]['bin'][0]); E=EXTRA.get((ti,tj),[]); m_=len(E)     # buildings newer.py adds go after the city's own, so nothing else that counts them changes
    for q,z in dict(bin=[e['bin'] for e in E],base=[round(e['base']*20) for e in E],year=[e['year'] for e in E],cls=[e['cls'] for e in E],fl=[round(e['fl']*10) if e['fl']==e['fl'] else 0 for e in E],mat=[e.get('mat',0) for e in E],tank=[0]*m_,fc=[2]*m_,us=[e['us'] for e in E],gr=[round((e['grade']-e['base'])*20) for e in E],nr=[0]*m_,src=[(0 if e['how']=='survey' else 1)|16 for e in E],err=[127]*m_).items():
        if q in S: v_,s_=S[q]; S[q]=(np.r_[np.asarray(v_).ravel()[:n0],np.array(z,int)].astype(v_.dtype),s_)
    bin_=S['bin'][0]; n=len(bin_); nr=S['nr'][0].ravel(); rs=np.r_[0,np.cumsum(nr)]; e2=lambda k,s:S[k][0] if k in S else np.zeros((0,s),int)
    rn=e2('rn',1).ravel()&65535; vs=np.r_[0,np.cumsum(rn)].astype(int); rk=S['rk'][0] if 'rk' in S else np.zeros(0,int); rz=e2('rz',1).ravel()&65535; v=e2('v',2); lo=e2('lo',1).ravel()&65535; pp=e2('pp',6); pk=np.r_[0,np.cumsum((rk&15)>0)].astype(int)
    mi=(S['mi'][0].ravel()&65535 if 'mi' in S else S['mi2'][0].astype(int) if 'mi2' in S else np.zeros(0,int)).reshape(-1,2); mv=e2('mv',3); ms=np.r_[0,np.cumsum(mi[:,1])].astype(int); mesh={}
    for (b,c),s in zip(mi,ms): mesh.setdefault(int(b),[]).append((mv[s:s+c],np.zeros(c//3,int)))
    base=S['base'][0].ravel()/20.; src=S['src'][0]; err=S['err'][0]; NR=[];RN=[];RK=[];RZ=[];V=[];LO=[];PP=[]; new={int(i):o for i,o in L}; tri=0; lost=0; W=[]
    at={int(b):j for j,b in enumerate(bin_)}; bt=np.load('work/btile.npy',mmap_mode='r'); here=np.flatnonzero((bt[:,0]==ti)&(bt[:,1]==tj)); own={int(i):j for j,i in enumerate(here)}; done={(own[i] if o['bin']%1000000==0 and len(here)==n0 else at[o['bin']]):o for i,o in new.items()}     # the city reuses a number ending in six zeros, so those go by position
    assert len(done)==len(new); done.update({n0+k_:dict(e,pick={'map':'mapnew','survey':'file'}.get(e['how'],e['how'])) for k_,e in enumerate(E)})
    for j in range(n):
        o=done.get(j)
        if o is None or o.get('keep'): r0,r1=rs[j],rs[j+1]; a0,a1=vs[r0],vs[r1]; NR.append(r1-r0); RN.append(rn[r0:r1]); RK.append(rk[r0:r1]); RZ.append(rz[r0:r1]); V.append(v[a0:a1]); LO.append(lo[a0:a1]); PP.append(pp[pk[r0]:pk[r1]])
        else: mesh.pop(j,None); NR.append(0)
        if o is None: continue
        if o['pick']=='paint': S['mat'][0][j]=o['mat']; continue
        R,M,K=pieces(o,base[j])
        for X,z,l,h in R:
            q=snap(X,x0,y0); d=(q!=np.roll(q,-1,0)).any(1); q=q[d]; l=l[d]
            if len(q)<3: continue
            NR[-1]+=1; RN.append([len(q)]); RK.append([(16 if h else 0)|32]); RZ.append([z]); V.append(q); LO.append(l)
        if len(M):
            Q=np.c_[snap(M.reshape(-1,3)[:,:2],x0,y0),np.clip(np.round((M.reshape(-1,3)[:,2]-base[j])*100),0,65000).astype(int)]; t=Q.reshape(-1,3,3); g=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)>1; Q=t[g].reshape(-1,3); mesh.setdefault(j,[]).append((Q,K[g])); tri+=g.sum()
        if o.get('newyear'): S['year'][0][j]=o['newyear']
        if 'mat' in o: S['mat'][0][j]=o['mat']
        if o['pick']=='gone': continue
        if o['pick']=='file':
            if o.get('how')=='file': src[j]=1|(int(src[j])&16); err[j]=127
            continue
        src[j]=3|(HOW[o['pick']]<<2)|(int(src[j])&16); was=int(err[j]); err[j]=mark(o); W.append(j); lost+=was!=127
    J=lambda L,s=0:np.concatenate([np.asarray(x).reshape(-1,s) if s else np.asarray(x).ravel() for x in L]) if L else np.zeros((0,s) if s else 0,int)
    S['nr']=(np.array(NR),1); S['src']=(src.astype(np.uint8),0); S['err']=(err.astype(np.int8),0); [S.pop(k,None) for k in ('mi','mi2','mv','mc')]
    S['rn']=(J(RN),1); S['rk']=(J(RK).astype(np.uint8),0); S['rz']=(J(RZ),1); S['v']=(J(V,2),2); S['lo']=(J(LO),1); p=J(PP,6); S.pop('pp',None)
    if len(p): S['pp']=(p,6)
    if mesh:
        mo=[(j,len(q)) for j in sorted(mesh) for q,_ in mesh[j]]; flat=np.array(mo).ravel(); mc=J([c for j in sorted(mesh) for _,c in mesh[j]])
        S['mi' if max(c for _,c in mo)<65000 else 'mi2']=(flat,2) if max(c for _,c in mo)<65000 else (flat.astype(np.uint32),0); S['mv']=(J([q for j in sorted(mesh) for q,_ in mesh[j]],3),3)
        if mc.any(): S['mc']=(mc,1) if mc.max()>255 else (mc.astype(np.uint8),0)     # paint numbers past 255 are the hand-drawn schools and churches
    a0=os.path.getsize(k); a1=write(f,S,meta); return (ti,tj),a0,a1,len(W),int(tri),len(J(RN)),lost
def slices(P,base,step,fill):
    "the distant view of a drawn monument: its plan at a few heights"
    M=np.concatenate([t for t,_ in P]); z=M[...,2]; z0,z1=z.min(),z.max(); H=np.linspace(max(z0,base),z1,max(2,int(np.ceil((z1-base)/step)))+1); O=[]
    for a,b in zip(H,H[1:]):
        w=(z.max(1)>a+.05)&(z.min(1)<b-.05); g=[]
        for t in M[w]:
            q=clipz(clipz(t,a,1),b,-1)
            if len(q)>1: g.append(sh.convex_hull(sh.MultiPoint(q[:,:2])))
        u=sh.buffer(sh.union_all(sh.buffer(g,.45)),-.15)
        for p in sh.get_parts(u):
            if fill: p=sh.Polygon(p.exterior)
            p=sh.simplify(p,.5)
            if p.is_empty or p.area<2: continue
            p=sh.geometry.polygon.orient(p); O+=[(np.asarray(r.coords)[:-1],b-base,max(0,a-base-.3),k) for r,k in [(p.exterior,0)]+[(h,1) for h in p.interiors if sh.Polygon(h).area>25]]
    return O
def rings(s,base):
    "one piece of a rebuilt building for the distant view"
    if s.get('g') is None or s.get('z') is None: return []
    O=[]; g=sh.simplify(sh.geometry.polygon.orient(s['g']),.5); lo=s['low'] if s.get('low') is not None else -1e6
    for k,r in enumerate((g.exterior,*g.interiors)):
        X=np.asarray(r.coords)[:-1]
        if len(X)>2 and (sh.Polygon(X).area>(60 if k else 12)): O.append((X,s['z']-base,max(0,lo-base-.3) if lo>base+.6 else 0,k>0))
    return O
def extras():
    "what newer.py adds, sorted into squares, with a building class and a use for the lights"
    if not os.path.exists(NEWER): return None
    q=pickle.load(open(NEWER,'rb')); import pandas as pd,tiles; A=pd.read_pickle('work/attrs.pkl'); cl=json.load(open('work/classes.json')); us=np.asarray(tiles.use(A)).astype(int); typ={}
    N=pickle.load(open('work/shapes/monuments.pkl','rb'))
    for k_,e in enumerate(q['extra']):
        m=N.get(len(A)+k_)
        if m: e.update(S=[dict(g=None,z=None,rings=None,T=t_,k=k) for t_,k in m['T']],mat=m['mat'],mon=m)     # drawn by hand in monuments.py
        du=e.get('du') or 0; k='A1' if du==1 else 'B1' if du==2 else 'C1' if du>2 and 0<e['fl']<=4 else 'D1' if du>0 or e['kind'] in ('apartments','residential') else 'O4' if e['kind'] in('commercial','office') else ''; w=A.cls.values==k; typ.setdefault(k,int(np.bincount(us[w]).argmax()) if w.any() else 0); e['cls']=cl.index(k) if k in cl else 0; e['us']=typ[k]; c=e['g'].centroid; e['tile']=(int(c.x//T),int(c.y//T)); EXTRA.setdefault(e['tile'],[]).append(e)
    return q
def details(q,bt,A):
    "names, and the cards of added buildings"
    ids=collections.defaultdict(list); [ids[tuple(map(int,b))].append(i) for i,b in enumerate(bt)]; have=A.lname.notna().values|A.name.notna().values; W=collections.defaultdict(dict)
    for i,n in q['names'].items():
        if not have[i]: W[tuple(map(int,bt[i]))].setdefault(i,{})[1]=n
    for i,a in q['attr'].items(): W[tuple(map(int,bt[i]))].setdefault(i,{}).update(a['det'])
    for t in {*W,*EXTRA}:
        f=f'site/d/{t[0]}-{t[1]}.bin'; D=json.loads(gzip.open(f).read()); I=ids[t]; D=D[:len(I)]
        for i,c in W.get(t,{}).items():
            for k,v in c.items(): D[I.index(i)][k]=v
        for e in EXTRA.get(t,[]):
            n=lambda v:None if v is None or v!=v else v; r=[n(e['addr']) and ' '.join(e['addr'].split()),n(e.get('name')),None,None,None,None,None,int(n(e.get('bbl')) or 0),int(n(e.get('du')) or 0)]
            for k,v in (e.get('det') or {}).items(): r[k]=n(v)
            D.append(r)
        open(f,'wb').write(gzip.compress(json.dumps(D,separators=(',',':')).encode(),9,mtime=0))
def empty(q,A):
    "take the shops off buildings that are gone, and any left standing away from a corrected outline"
    J=collections.defaultdict(dict); n=0; g=lambda i:None if i in out else sh.union_all([s['g'] for s in q['fix'][i]['S'] if s['g'] is not None]); out=set(q['gone'])
    for i in list(out)+[i for i,o in q['fix'].items() if o['how'] in('lot','map')]: c=G0[i].centroid; J[(int(c.x//T),int(c.y//T))][int(A.bin.values[i])]=g(i)
    for t,B in J.items():
        f=f'site/shops/{t[0]}-{t[1]}.bin'
        if not os.path.exists(f): continue
        o=json.loads(gzip.open(f).read()); k=[j for j,b in enumerate(o['b']) if b not in B or B[b] is not None and sh.distance(B[b].boundary,sh.Point(o['x'][j]/50+t[0]*T,o['y'][j]/50+t[1]*T))<1.2]
        if len(k)<len(o['b']): n+=len(o['b'])-len(k); o={a:[v[j] for j in k] for a,v in o.items()}; open(f,'wb').write(gzip.compress(json.dumps(o,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0))
    print('storefronts taken off',n)
def clipz(P,h,s):
    O=[]
    for i in range(len(P)):
        a,b=P[i-1],P[i]; d,e=s*(a[2]-h),s*(b[2]-h)
        if (d>=0)!=(e>=0): O.append(a+(b-a)*d/(d-e))
        if e>=0: O.append(b)
    return np.array(O).reshape(-1,3)
def results():
    R=pickle.load(open('work/shapes/new.pkl','rb'))
    if os.path.exists('work/shapes/new2.pkl'): R.update(pickle.load(open('work/shapes/new2.pkl','rb')))
    R={i:o for i,o in R.items() if o and o.get('pick') and o.get('S')}
    if os.path.exists(NEWER):
        q=pickle.load(open(NEWER,'rb')); R.update(q['fix']); import pandas as pd; b=pd.read_pickle('work/attrs.pkl').bin; R.update({i:dict(i=i,bin=int(b[i]),pick='gone',S=[]) for i in q['gone']}); [R.setdefault(i,dict(i=i,bin=int(b[i]),pick='paint',S=[],keep=True)).update(mat=a['mat']) for i,a in q['attr'].items()]
        if os.path.exists(TALLER): R.update(pickle.load(open(TALLER,'rb')))     # heights corrected by taller.py
    return {i:o for i,o in R.items() if i!=987267}     # the Queens Museum stays as it is: the hidden opening flies through it
if __name__=='__main__':
    t=time.time(); os.makedirs(KEEP,exist_ok=True); R=results(); import pandas as pd; A=pd.read_pickle('work/attrs.pkl'); bt=np.load('work/btile.npy'); N=pickle.load(open('work/shapes/monuments.pkl','rb'))
    for i,m in N.items():
        if i<len(A): R[i]=dict(i=i,bin=int(A.bin[i]),pick=m.get('how','laser'),S=m.get('S',[])+[dict(g=None,z=None,rings=None,T=t_,k=k) for t_,k in m['T']],keep=m['info'].get('keep',False),mon=m,**({'mat':m['mat']} if 'mat' in m else {}))
    NW=extras()
    J=collections.defaultdict(list); [J[tuple(map(int,bt[i]))].append((i,o)) for i,o in R.items()]; [J[t_] for t_ in EXTRA]; old=[f[:-4] for f in os.listdir(KEEP)]
    for k in old:   # a tile changed last time and not this time goes back to its original
        if tuple(map(int,k.split('-'))) not in J: write(f'site/t/{k}.bin',*start(f'{KEEP}/{k}.bin',f'site/t/{k}.bin'))
    with Pool(8,extras) as p: r=list(p.imap_unordered(tile,sorted(J.items(),key=lambda a:-len(a[1]))))
    print(len(R),'buildings in',len(r),'tiles;',f'{sum(x[1] for x in r)/1e6:.1f} -> {sum(x[2] for x in r)/1e6:.1f} MB; triangles',sum(x[4] for x in r),'largest growth',sorted([(x[2]-x[1],x[0]) for x in r])[-5:],round(time.time()-t),'s')
    if NW: details(NW,bt,A); global G0; G0=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); empty(NW,A)
    ALL=R; R={i:o for i,o in ALL.items() if o['pick'] not in('paint','gone')}
    L=[o for o in R.values() if o['pick']=='laser' and not o.get('mon') and o.get('laser') and o.get('now')]; q=lambda k:np.array([o[k][0] for o in L]); s1=np.load('work/city.npz')['src']; nm=A.lname.notna().values
    json.dump(dict(laser=len(L),map=sum(o['pick'] in('map','mapnew') for o in R.values()),est=sum(bool(o.get('est')) for o in R.values() if o['pick']=='mapnew'),newer=len(NW['fix']) if NW else 0,drawn=len(N),unchecked=int(sum(x[6] for x in r)),before=float(np.median(q('now'))),after=float(np.median(q('laser'))),low=float(np.quantile(q('laser'),.1)),
        box=int(sum(s1[i]==1 for i in R)),survey=int(sum(s1[i]==0 for i in R)),named=int(sum(nm[i] for i in R)),bins=sorted(int(o['bin']) for o in R.values())),open('work/shapes/stats.json','w'))
    json.dump(sorted(int(o['bin']) for o in R.values() if o['pick'] in('map','mapnew')),open('site/osm-shapes.json','w'),separators=(',',':'))
    if not os.path.exists('work/shapes/far0.pkl'): shutil.copyfile('work/far.pkl','work/shapes/far0.pkl')
    F=pickle.load(open('work/shapes/far0.pkl','rb')); G=[]
    for i,base,top,ev,e,big in F:
        o=ALL.get(i)
        if o is not None and o['pick']!='paint':
            if o.get('mon'):
                m=o['mon']; ft=m['info'].get('far',(12,True)); L=slices(m['T'],base,*ft) if ft else []; big=(big or []) if o['keep'] else []; big=big+L
                for s in m.get('S',[]): big+=rings(s,base)
                big=big or None
            else:
                L=[q for s in o['S'] for q in rings(s,base)]; area=[abs(sh.Polygon(q[0]).area) for q in L if not q[3]]; z=[q[1] for q in L if not q[3]]
                if L: k=np.argsort(z); c=np.cumsum(np.array(area)[k]); top=float(np.array(z)[k][np.searchsorted(c,c[-1]*.5)]); big=L if max(z)>28 or sum(area)>2500 else None
            if o['pick']=='gone': continue
            if o['pick']!='file': ev=5+HOW[o['pick']]; e=127
        G.append((i,base,top,ev,e,big))
    for k,e in enumerate(NW['extra'] if NW else []):
        L=slices(e['mon']['T'],e['base'],*e['mon']['info'].get('far',(12,True))) if e.get('mon') else [q for s in e['S'] for q in rings(s,e['base'])]; G.append((len(A)+k,e['base'],e['h'],5+HOW.get({'map':'mapnew'}.get(e['how'],e['how']),-5),127,L if L and (e['h']>28 or e['g'].area>2500 or e['how']=='survey') else None))
    pickle.dump(G,open('work/far.pkl','wb')); print('far list written',round(time.time()-t),'s')
