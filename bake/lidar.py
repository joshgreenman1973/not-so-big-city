"""Stream the 2017 NYC topobathy laser scan (22.8 billion points; public NOAA bucket) down to ~1.45 m octree spacing (about 2 billion points),
column by column. Keeps (a) every return that lands on a current building footprint, (b) a 1 m max-height raster of everything else. Raw tiles are never stored."""
import http.client, json, io, os, sys, time, numpy as np, laspy, pyproj, shapely, pandas as pd, threading
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
from rasterio.features import rasterize
from rasterio.transform import from_origin
FT=0.3048006096; X0,Y0=912000.0,119000.0; HOST='noaa-nos-coastal-lidar-pds.s3.amazonaws.com'; PRE='/entwine/geoid18/9306/ept-data/'
CX,CY=562538.0,4482568.0; SIZE=47488.0; D=5; CS=SIZE/2**D
H=json.load(open('work/hier.json')); L=threading.local()
def get(k):
    for a in range(7):
        try:
            if not hasattr(L,'c'): L.c=http.client.HTTPSConnection(HOST,timeout=45)
            L.c.request('GET',PRE+k+'.laz'); r=L.c.getresponse(); d=r.read()
            if r.status==200: return d
            time.sleep(1+a*2)
        except Exception:
            if hasattr(L,'c'): del L.c
            time.sleep(.5+a*2)
    raise RuntimeError('lost '+k)
def init():
    global geo,tree,T
    geo=shapely.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); tree=shapely.STRtree(geo); T=pyproj.Transformer.from_crs(6347,6539,always_xy=True)
def col(a):
    cx,cy,keys=a; out=f'work/lidar/{cx}_{cy}.npz'
    if os.path.exists(out): return cx,cy,0,0,0
    t=time.time(); x0=CX+cx*CS; y0=CY+cy*CS
    # quadratic fit UTM -> model metres; residual asserted < 2 mm
    gx,gy=np.meshgrid(np.linspace(0,CS,7),np.linspace(0,CS,7)); gx=gx.ravel(); gy=gy.ravel(); fx,fy=T.transform(gx+x0,gy+y0)
    A=lambda u,v:np.c_[np.ones(len(u)),u,v,u*u,u*v,v*v]; mx=(np.array(fx)-X0)*FT; my=(np.array(fy)-Y0)*FT; px=np.linalg.lstsq(A(gx,gy),mx,rcond=None)[0]; py=np.linalg.lstsq(A(gx,gy),my,rcond=None)[0]
    assert max(abs(A(gx,gy)@px-mx).max(),abs(A(gx,gy)@py-my).max())<.002
    ox,oy=np.floor(mx.min()),np.floor(my.min()); W=int(np.ceil(max(mx.max()-ox,my.max()-oy)))+2
    q=tree.query(shapely.box(mx.min(),my.min(),mx.max(),my.max()))
    if len(q)==0: return cx,cy,0,0,0
    R=rasterize([(geo[i],int(i)+1) for i in q],out_shape=(W*2,W*2),transform=from_origin(ox,oy+W,.5,.5),fill=0,dtype='int32')
    P=[]; nb=0
    with ThreadPoolExecutor(14) as ex:
        for d in ex.map(get,keys):
            nb+=len(d); l=laspy.read(io.BytesIO(d)); c=np.asarray(l.classification); m=(c!=7)&(c!=18)
            u=np.asarray(l.x)[m]-x0; v=np.asarray(l.y)[m]-y0; i=(u>=0)&(u<CS)&(v>=0)&(v<CS)
            if not i.any(): continue
            z=np.asarray(l.z)[m][i]; P.append((u[i],v[i],z,np.minimum(np.asarray(l.return_number)[m][i],3)|(np.minimum(np.asarray(l.number_of_returns)[m][i],3)<<2),c[m][i]))
    u,v,z,f,c=[np.concatenate(k) for k in zip(*P)]; B=A(u,v); X=B@px; Y=B@py; del B
    r=((oy+W-Y)*2).astype(int); k=((X-ox)*2).astype(int); b=R[r,k]
    m=b>0; o=np.argsort(b[m],kind='stable'); bs=b[m][o]; ids,cnt=np.unique(bs,return_counts=True)
    n=~m; S=np.full((W,W),-32768,np.int16); gr,gk=(r[n]//2),(k[n]//2); np.maximum.at(S,(gr,gk),np.clip(z[n]*50,-32000,32000).astype(np.int16))
    BR=np.zeros((W,W),np.uint8); q17=n&(c==17); BR[r[q17]//2,k[q17]//2]=1
    np.savez_compressed(out,ids=ids-1,cnt=cnt,x=np.round((X[m][o]-ox)*20).astype(np.uint16),y=np.round((Y[m][o]-oy)*20).astype(np.uint16),z=np.clip(np.round(z[m][o]*50),-32000,32000).astype(np.int16),f=f[m][o].astype(np.uint8),o=np.array([ox,oy,W]),dsm=S,br=BR)
    return cx,cy,len(u),int(m.sum()),nb
if __name__=='__main__':
    os.makedirs('work/lidar',exist_ok=True); cols={}
    for k in H:
        d,x,y,z=map(int,k.split('-'))
        if d>8: continue
        if d>=D: cols.setdefault((x>>(d-D),y>>(d-D)),[]).append(k)
    up={}
    for k in H:
        d,x,y,z=map(int,k.split('-'))
        if d<D: up.setdefault((d,x,y),[]).append(k)
    for (cx,cy),v in cols.items():
        for d in range(D): v+=up.get((d,cx>>(D-d),cy>>(D-d)),[])
    # densest first so stragglers don't hold the pool
    J=sorted([(cx,cy,v) for (cx,cy),v in cols.items()],key=lambda a:-len(a[2])); 
    if len(sys.argv)>1: J=J[:int(sys.argv[1])]
    print(len(J),'columns',flush=True); t=time.time(); s=p=b=0
    with Pool(8,init) as pool:
        for i,(cx,cy,n,k,nb) in enumerate(pool.imap_unordered(col,J)):
            s+=n;p+=k;b+=nb
            if i%20==0 or i==len(J)-1: print(i+1,f'{s/1e6:.0f}M pts, {p/1e6:.0f}M on buildings, {b/1e9:.1f} GB, {time.time()-t:.0f}s',flush=True)
    print('DONE',flush=True)
