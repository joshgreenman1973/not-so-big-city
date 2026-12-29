"""Trees that only the laser scan found, checked against the city's 2017 land cover survey. A tall thin thing isn't always a tree: where the survey shows
no tree canopy within about 2 m, it's more likely a light pole, sign, truck or boat, and comes out. Shrub-height ones standing in grass or soil stay.
Filters work/trees.npz (the full list stays in work/trees_all.npz) and the tree lists already packed in site/t."""
import sys; sys.path.insert(0,'bake'); import numpy as np, rasterio, os, json, gzip, glob, time, shutil, cover, tiles
from multiprocessing import Pool
from scipy.spatial import cKDTree
def judge():
    if not os.path.exists('work/trees_all.npz'): shutil.copy('work/trees.npz','work/trees_all.npz')
    t=dict(np.load('work/trees_all.npz')); x,y=t['x'].astype(float),t['y'].astype(float); D=rasterio.open('raw/cover/cover3ft.tif'); a,b=cover.inverse(x,y); r=np.floor((D.transform.f-b)/-D.transform.e).astype(int); c=np.floor((a-D.transform.c)/D.transform.a).astype(int); q=np.zeros(len(x)); C=D.read(2); cl=lambda v,n:np.clip(v,0,n-1)
    for i in range(-2,3):
        for j in range(-2,3): q+=C[cl(r+i,D.height),cl(c+j,D.width)]/900
    g=D.read(1)[cl(r,D.height),cl(c,D.width)]; roof=D.read(3)[cl(r,D.height),cl(c,D.width)]>=18
    from scipy.ndimage import distance_transform_edt as edt
    W=edt(np.load('work/wat4.npy')); sea=(t['src']==2)&(W[cl(np.floor((y+2)/4).astype(int),12001),cl(np.floor((x+2)/4).astype(int),12001)]>=2)     # false readings over the ocean, hundreds of meters offshore
    out=(t['src']==2)&(q<.1)&~((g==0)&~roof)&~(np.isin(g,(2,3))&~roof&(t['h']<5)); had=int(out.sum()); out|=sea; n=lambda m:int((out&m).sum())
    json.dump(dict(laser=int((t['src']==2).sum()),out=n(out),paved=n(np.isin(g,(6,7))&~roof),water=n((g==4)&~roof),roof=n(roof),rail=n((g==8)&~roof),offshore=int(out.sum())-had,height=float(np.median(t['h'][out]))),open('work/nottrees.json','w')); return t,out
def built(t):
    "trees that stood where a building newer than the scan is drawn now"
    import pickle,shapely as sh; b=pickle.load(open('work/newer/fix.pkl','rb')); g=[e['g'] for e in b['extra'] if e['year']>=2014 or e['how']=='laser']+[sh.union_all([q['g'] for q in o['S'] if q['g'] is not None]) for o in b['fix'].values() if o['how']=='lot']
    m=np.zeros(len(t['x']),bool); m[np.unique(sh.STRtree(g).query(sh.points(np.c_[t['x'],t['y']]),'intersects')[0])]=True; return m
def init(P,o): global K,O; K=cKDTree(P); O=o
def tile(f):
    b=gzip.open(f).read(); m=int(np.frombuffer(b[:4],'<u4')[0]); h=json.loads(b[4:4+m]); s=h.pop('s'); body=b[4+m:]
    if 'tx' not in s: return 0,0
    def dec(e): a=np.frombuffer(body,np.uint8,e[1]*2,e[0]).astype(np.int32); q=a[:e[1]]|(a[e[1]:]<<8); d=(q>>1)^-(q&1); v=np.cumsum(d.reshape(-1,e[3]),0); return ((v+32768)&65535)-32768
    i,j=map(int,os.path.basename(f)[:-4].split('-')); X=dec(s['tx']); d,k=K.query(X*.05+[i*500+250,j*500+250]); w=~(O[k]&(d<.2)); n=len(w)
    if w.all(): return n,0
    P=[]; H={}; o=0
    for key,e in s.items():
        L=e[1]*2 if e[2]=='d' else e[1]*{'B':1,'b':1,'I':4}[e[2]]; raw=body[e[0]:e[0]+L]; e2=[o,*e[1:]]
        if key=='tx': v=X[w]; raw=tiles.enc(v,2); e2=[o,v.size,'d',2]
        elif key in('th','tr','ts','tp','td'): raw=np.frombuffer(raw,np.uint8)[w].tobytes(); e2=[o,int(w.sum()),'B',1]
        H[key]=e2; pad=(-len(raw))%4; P.append(raw+b'\0'*pad); o+=len(raw)+pad
    if not w.any(): [H.pop(q,None) for q in('tx','th','tr','ts','tp','td')]
    q=json.dumps(dict(s=H,**h),separators=(',',':')).encode(); q+=b' '*((-len(q))%4); open(f,'wb').write(gzip.compress(np.uint32(len(q)).tobytes()+q+b''.join(P),9,mtime=0)); return n,int((~w).sum())
if __name__=='__main__':
    t0=time.time(); t,out=judge(); print(json.load(open('work/nottrees.json')),flush=True)
    b=built(t)&~out; print('inside newer buildings',int(b.sum())); out|=b
    if '--dry' in sys.argv: sys.exit()
    n=len(out); np.savez('work/trees.npz',**{k:v[~out] if len(v)==n else v for k,v in t.items()})
    with Pool(8,init,(np.c_[t['x'],t['y']],out)) as p: r=np.array(p.map(tile,sorted(glob.glob('site/t/*.bin')),chunksize=16))
    print('tiles hold',r[:,0].sum(),'trees; taken out',r[:,1].sum(),round(time.time()-t0),'s')
