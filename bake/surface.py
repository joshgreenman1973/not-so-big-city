"""Refresh the ground and water surface where the ground grid changed (after harbor.py --more and fill.py), leaving everything else in those squares alone.
Compares work/dem4b.npy with work/dem4b_before.npy. -> site/t/*.bin, site/city0.bin, site/edge.bin and the block offsets in site/manifest.json"""
import sys; sys.path.insert(0,'bake'); import json,gzip,io,os,pickle,numpy as np,shapely as sh,tiles,far
from multiprocessing import Pool
from reshape import read,write
from tiles import surface,clipcells
T=500; B=2000; N=32
def start(): far.init(); global W; W=np.load('work/wat4.npy',mmap_mode='r')
def near(k):
    a,b=k; f=f'site/t/{a}-{b}.bin'; g=np.arange(126)*4.; x,y=np.meshgrid(a*T+g,b*T+g); h=tiles.at(x.ravel(),y.ravel()).reshape(126,126)
    if not np.isfinite(h).any(): return k,None
    if not os.path.exists(f): return k,'no file'
    S,m=read(f); wat=np.asarray(W[b*125:b*125+126,a*125:a*125+126]); h=np.where(np.isfinite(h),h,np.nanmean(h)); s,d=surface(h,wat); new='dem' not in S; S['dem']=(np.round(s*20).astype(int),126)
    if wat.any(): S['dep']=(np.round(d*20).astype(int),126)
    c=clipcells(a*T,b*T,4.,125)
    if c: S['tm']=(c[0],0); S['tv']=(np.round(c[1]*50).astype(int),2)
    write(f,S,m); return k,'new' if new else 'redone'
def block(k):
    i,j=k; x0=i*B; y0=j*B; g=np.arange(N+1)*B/N; gx,gy=np.meshgrid(x0+g,y0+g); from rasterio.features import rasterize; from affine import Affine
    q=far.HT.query(sh.box(x0,y0,x0+B,y0+B)); hg=[(far.HW[n],1) for n in q]; wn=(rasterize(hg,out_shape=(N+1,N+1),transform=Affine(B/N,0,x0-B/N/2,0,B/N,y0-B/N/2),fill=0,dtype='uint8') if hg else np.zeros((N+1,N+1),'uint8')).astype(bool)
    H=np.nanmean([far.elev((gx+dx).ravel(),(gy+dy).ravel()) for dx in(-16,0,16) for dy in(-16,0,16)],0).reshape(N+1,N+1); H=np.nan_to_num(H); wn|=(gy<600)&(H<-.6); return k,*surface(H,wn)
def strays():
    "take out the bridge decks that lie wholly outside the city"
    D=pickle.load(open('work/decks.pkl','rb')); tiles.init(); DK={}; N=set()
    for r in tiles.decks(): [DK.setdefault((int(cx//T),int(cy//T)),[]).append((v,t,e)) for v,t,e,cx,cy in r[0][0]]
    A={}
    for r in D:
        if r: [A.setdefault((int(cx//T),int(cy//T)),[]).append(len(v)) for v,t,e,cx,cy in r[0][0]]
    for k,n in A.items():
        if len(n)==len(DK.get(k,[])): continue
        f=f'site/t/{k[0]}-{k[1]}.bin'; S,m=read(f); [S.pop(q,None) for q in ('sv','si','se')]
        if k in DK: S.update(tiles.deckrows(DK[k],(k[0]+.5)*T,(k[1]+.5)*T))
        write(f,S,m); N.add(k)
    print('squares cleared of decks outside the city',sorted(N))
if __name__=='__main__' and 'decks' in sys.argv: strays(); sys.exit()
if __name__=='__main__':
    a=np.load('work/dem4b_before.npy'); d=a!=np.load('work/dem4b.npy'); yy,xx=np.nonzero(d); K=sorted({(int(x)+u,int(y)+v) for x,y in set(zip((xx*4//T).tolist(),(yy*4//T).tolist())) for u in (-1,0) for v in (-1,0)}); K=[k for k in K if 0<=k[0]<96 and 0<=k[1]<96]
    M=json.load(open('site/manifest.json')); raw=open('site/city0.bin','rb').read(); F={(q[0],q[1]):raw[q[2]:q[2]+q[3]] for q in M['blocks']}; Q=[k for k in F if any(k[0]*4-1<=t[0]<=k[0]*4+4 and k[1]*4-1<=t[1]<=k[1]*4+4 for t in K)]
    with Pool(8,start) as p: r=p.map(near,K,chunksize=2); print('near squares',{str(v):sum(q[1]==v for q in r) for v in {q[1] for q in r}}, [q[0] for q in r if q[1]=='no file']); R=p.map(block,Q,chunksize=1)
    n=0
    for k,s,dp in R:
        X,m=read(io.BytesIO(F[k])); o=X['dem'][0].reshape(N+1,N+1); e=np.round(s*20).astype(int); g=np.round(dp*20).astype(int); n+=int((np.abs(o-e)>1).any() or (np.abs(X['dep'][0].reshape(N+1,N+1)-g)>1).any()); X['dem']=(e,N+1); X['dep']=(g,N+1); write('work/one.bin',X,m); F[k]=open('work/one.bin','rb').read()
    O=0; out=[]
    for q in M['blocks']: b=F[(q[0],q[1])]; q[2]=O; q[3]=len(b); O+=len(b); out.append(b)
    open('site/city0.bin','wb').write(b''.join(out)); json.dump(M,open('site/manifest.json','w'),separators=(',',':')); json.dump(M['blocks'],open('work/faridx.json','w')); print('distant blocks redone',len(Q),'changed',n)
    start(); far.edge(); os.remove('work/one.bin')
