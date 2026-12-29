"""What has been built along the Gowanus Canal since the city last mapped it: the public walks beside 420 Carroll Street and Society Brooklyn and at 300 Huntington Street.
Park outlines and walks are OpenStreetMap's (ODbL). Which ground is planted, where the young trees stand and the railing at the water are drawn from photographs, not surveyed.
Run after cover.py, trees and fences.py; then yards.py. Safe to run again. Changes site/c, the trees in site/t, work/trees.npz and work/fences.npz."""
import sys,os,json,gzip,shutil; sys.path.insert(0,'bake'); import numpy as np,shapely as sh,planim,pickle,rasterio,tiles
from rasterio.features import rasterize
from scipy.spatial import cKDTree
E={e['id']:e for e in json.load(open('raw/play/canal.json'))['elements']}; at=lambda i:planim.model(np.array([(a['lon'],a['lat']) for a in E[i]['geometry']]))[:,:2]
PARKS={1390434542:[1390434543],1558420868:[1530383505,1530383506,1530383507],1254105725:[1254105727,1576148215]}
fp=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); FT=sh.STRtree(fp); WG=sh.from_wkb(pickle.load(open('work/water.pkl','rb'))); WT=sh.STRtree(WG); rng=np.random.default_rng(11)
PAVE,BED,TREES,RAIL=[],[],[],[]
for i,walks in PARKS.items():
    P=sh.make_valid(sh.Polygon(at(i))); b=sh.union_all(fp[FT.query(P,'intersects')]).buffer(1.2); P=P.difference(b); w=sh.union_all(WG[WT.query(P.buffer(30),'intersects')]); edge=sh.intersection(w.boundary,P.buffer(3.5)); W=sh.union_all([sh.LineString(at(j)) for j in walks])
    L=max((sh.LineString(at(j)) for j in walks),key=lambda l:l.length); gaps=sh.union_all([sh.LineString([a+n*12,a-n*12]).buffer(2.2,cap_style=2) for s in np.arange(9,L.length-5,17.) for a,c in [(np.array(L.interpolate(s).coords[0]),np.array(L.interpolate(s+.5).coords[0]))] for n in [np.array([a[1]-c[1],c[0]-a[0]])/np.hypot(*(c-a))]])
    hard=sh.union_all([W.buffer(1.9),gaps,w.buffer(1.4)]); bed=sh.union_all([q for q in sh.get_parts(P.difference(hard).buffer(-.5).buffer(.5)) if q.area>9]); PAVE.append(P); BED.append(bed)
    x0,y0,x1,y1=bed.bounds; C=rng.uniform((x0,y0),(x1,y1),(6000,2)); C=C[sh.contains_xy(bed.buffer(-.7),C[:,0],C[:,1])]; got=[]
    for c in C:
        if all(np.hypot(*(c-g))>6.2 for g in got): got.append(c)
    TREES+=got; RAIL+=[np.asarray(g.coords) for g in sh.get_parts(sh.line_merge(edge) if edge.geom_type.startswith('Multi') else edge) if g.length>3]; print(E[i]['tags'].get('name'),'paved',round(P.area-bed.area),'planted',round(bed.area),'trees',len(got),'railing',round(edge.length))
def ground():
    U=sh.union_all(PAVE); D=set()
    for g in sh.get_parts(U): x0,y0,x1,y1=g.bounds; D|={(a,b) for a in range(int(x0//500),int(x1//500)+1) for b in range(int(y0//500),int(y1//500)+1)}
    for i,j in sorted(D):
        f=f'site/c/{i}-{j}.bin'; q=np.frombuffer(gzip.open(f).read(),np.uint8).reshape(500,250).copy()
        for r in range(1,500): q[r]^=q[r-1]
        v=np.zeros((500,500),np.uint8); v[:,0::2]=q&15; v[:,1::2]=q>>4; t=rasterio.Affine(1,0,i*500,0,1,j*500); m=lambda G:rasterize([(g,1) for h in G for g in sh.get_parts(h)],out_shape=(500,500),transform=t,fill=0,dtype='uint8')>0
        v[m(PAVE)]=3; v[m(BED)]=1; p=v[:,0::2]|(v[:,1::2]<<4); q=p.copy(); q[1:]^=p[:-1]; open(f,'wb').write(gzip.compress(q.tobytes(),9,mtime=0)); print('ground',f)
def trees():
    X=np.array(TREES); T=dict(np.load('work/trees.npz')); w=cKDTree(np.c_[T['x'],T['y']]).query(X)[0]>2.5; X=X[w]
    if not len(X): return print('trees already in')
    h=rng.uniform(4.2,6.8,len(X)); r=h*rng.uniform(.27,.36,len(X)); n=len(X); new=dict(x=X[:,0],y=X[:,1],h=h,r=r,src=np.full(n,3),con=np.zeros(n,bool),sp=np.zeros(n,int),dbh=np.full(n,4)); m=len(T['x'])
    np.savez('work/trees.npz',**{k:np.r_[v,new[k].astype(v.dtype)] if len(v)==m else v for k,v in T.items()}); key=(X//500).astype(int)
    for i,j in {tuple(k) for k in key}:
        f=f'site/t/{i}-{j}.bin'; b=gzip.open(f).read(); z=int(np.frombuffer(b[:4],'<u4')[0]); H=json.loads(b[4:4+z]); s=H.pop('s'); body=b[4+z:]; k=(key==[i,j]).all(1); P=[]; O={}; o=0
        def dec(e): a=np.frombuffer(body,np.uint8,e[1]*2,e[0]).astype(np.int32); q=a[:e[1]]|(a[e[1]:]<<8); d=(q>>1)^-(q&1); v=np.cumsum(d.reshape(-1,e[3]),0); return ((v+32768)&65535)-32768
        add=dict(th=np.round(h[k]*5),tr=np.round(r[k]*10),ts=np.full(k.sum(),3),tp=np.zeros(k.sum()),td=np.full(k.sum(),4))
        for q,e in s.items():
            raw=body[e[0]:e[0]+(e[1]*2 if e[2]=='d' else e[1]*{'B':1,'b':1,'I':4}[e[2]])]; e2=[o,*e[1:]]
            if q=='tx': v=np.r_[dec(e),np.round((X[k]-[i*500+250,j*500+250])*20).astype(int)]; raw=tiles.enc(v,2); e2=[o,v.size,'d',2]
            elif q in add: raw+=add[q].astype(np.uint8).tobytes(); e2=[o,len(raw),'B',1]
            O[q]=e2; pad=(-len(raw))%4; P.append(raw+b'\0'*pad); o+=len(raw)+pad
        assert 'tx' in s,f; q=json.dumps(dict(s=O,**H),separators=(',',':')).encode(); q+=b' '*((-len(q))%4); open(f,'wb').write(gzip.compress(np.uint32(len(q)).tobytes()+q+b''.join(P),9,mtime=0)); print('trees',f,int(k.sum()))
def rail():
    if not os.path.exists('work/fences0.npz'): shutil.copy('work/fences.npz','work/fences0.npz')
    f=dict(np.load('work/fences0.npz')); a=[];e=[]
    for c in RAIL:
        for p,q in zip(c,c[1:]): n=max(1,int(np.ceil(np.hypot(*(q-p))/12))); s=np.linspace(0,1,n+1)[:,None]; r=p+(q-p)*s; a+=list(r[:-1]); e+=list(r[1:])
    a,e=np.array(a),np.array(e); w=np.hypot(*(e-a).T)>.3; a,e=a[w],e[w]; np.savez('work/fences.npz',a=np.r_[f['a'],a],e=np.r_[f['e'],e],t=np.r_[f['t'],np.full(len(a),6)],h=np.r_[f['h'],np.full(len(a),1.1)]); print('railing pieces',len(a))
if __name__=='__main__': ground(); trees(); rail()
