"""What lies on land the city's street map leaves blank, from the 2017 land cover survey -> one 1 m grid per 500 m tile, site/c/i-j.bin.
Only blank land, whole parks, open space and cemeteries take it; streets, sidewalks, courts and water keep their mapped outlines. Under trees and buildings, where the survey can't see the ground, the nearest visible ground stands in.
Parks are the exception: there, ground hidden by trees stays green past 2.5 m, unless it's in a playground that's mostly paved where it can be seen."""
import numpy as np, rasterio, shapely, pickle, json, sys, os, time, gzip, glob, pyproj
from multiprocessing import Pool
from rasterio.features import rasterize
from rasterio.windows import Window
from scipy import ndimage as nd
sys.path.insert(0,'bake'); import planim
T=500; M=60; N=T+2*M; BASE=(0,1,2,13,14,23,27)   # 27 is a whole park; planted medians share its color, so grid() sets them apart as 28
# survey class -> code drawn: 0 leave the map's own green, 1 grass, 2 bare soil, 3 paving, 4 road, 5 track bed, 6 marsh, 7 water, 8 bare soil on a court or field
NONE=gzip.compress(bytes(T*T//2),9,mtime=0)   # a tile with nothing to add
CODE=np.array([0,0,1,2,7,0,4,3,5],np.uint8); FT=planim.FT
def inverse(x,y):   # model metres -> survey feet
    X,Y=x/FT+912000,y/FT+119000; a,b=X.copy(),Y.copy()
    for _ in range(4): B=np.stack([np.ones_like(a),a-1e6,b-2e5],-1); a,b=X-B@planim.PX,Y-B@planim.PY
    return a,b
def init():
    global GT,D,WG,WT,PG,PT
    GT=pickle.load(open('work/ground_tiles.pkl','rb')); D=rasterio.open('raw/cover/cover3ft.tif')
    F=json.load(open('raw/wetlands.geojson'))['features']; F=[f for f in F if f['properties']['classname'] in('Estuarine','Emergent','Scrub/Shrub')]
    WG=np.array([shapely.make_valid(shapely.transform(shapely.from_geojson(json.dumps(f['geometry'])),planim.model)) for f in F],object); WT=shapely.STRtree(WG); import parkscan; PG=np.array([p['g'] for p in parkscan.playgrounds() if not p['roof']],object); PT=shapely.STRtree(PG)
PARKY=(0,1,2,13,14,15,19,23,25,26,27)   # what parks and open space are painted with, before the streets go on
def polys(i,j):
    g=GT.get((i,j)); L=[]
    if not g: return L
    a=0; road=False
    while a<len(g[0]):
        e=a+1
        while e<len(g[0]) and g[2][e]: e+=1
        k=int(g[0][a]); road|=k not in PARKY
        if len(g[3][a])>2: L.append((shapely.Polygon(g[3][a],[h for h in g[3][a+1:e] if len(h)>2]),(28 if k==27 and road else k)+1))
        a=e
    return L
def grid(i,j):
    x0,y0=i*T-M,j*T-M; t=rasterio.Affine(1,0,x0,0,1,y0); L=[p for a in(-1,0,1) for b in(-1,0,1) for p in polys(i+a,j+b)]
    C=rasterize(L,out_shape=(N,N),transform=t,fill=1,dtype='uint8')-1 if L else np.zeros((N,N),np.uint8)
    X,Y=np.meshgrid(x0+np.arange(N)+.5,y0+np.arange(N)+.5); a,b=inverse(X,Y); r,c=(D.transform.f-b)/-D.transform.e,(a-D.transform.c)/D.transform.a; r=np.floor(r).astype(int);c=np.floor(c).astype(int)
    r0,c0=r.min(),c.min(); S=D.read(window=Window(c0,r0,c.max()-c0+1,r.max()-r0+1),boundless=True,fill_value=0)[:,r-r0,c-c0]
    return C,S
def job(k):
    i,j=k; C,S=grid(i,j); base=np.isin(C,BASE); v=CODE[S[0]].copy()
    if not base[M:-M,M:-M].any(): return k,NONE,np.zeros(8,int)
    solid=S[2]>=18   # building
    curb=nd.binary_dilation(np.isin(C,(8,9,10)),iterations=2); src=base&(v>0)&~solid&~((v==4)&curb)
    if not src.any(): return k,NONE,np.zeros(8,int)
    # drop specks: anything under 6 square metres joins its surroundings, and so do ponds under 12
    for q in range(1,8):
        l,n=nd.label(src&(v==q)); 
        if n: s=np.bincount(l.ravel()); s[0]=99; src&=~((s<(12 if q==7 else 6))[l]&(l>0))
    if not src.any(): return k,NONE,np.zeros(8,int)
    far,ix=nd.distance_transform_edt(~src,return_indices=True); v=v[ix[0],ix[1]]
    q=PT.query(shapely.box(i*T-M,j*T-M,i*T+T+M,j*T+T+M)); t=rasterio.Affine(1,0,i*T-M,0,1,j*T-M); hid=(C==27)&(far>2.5)&~solid
    for g in q:   # playgrounds
        m=rasterize([(PG[g],1)],out_shape=(N,N),transform=t,fill=0,dtype='uint8')>0; see=m&src; hard=np.isin(CODE[S[0]],(3,4))&see
        if see.sum()>20 and hard.sum()>.6*see.sum(): v[m&hid]=3; hid&=~m
    v[hid]=0; f=np.isin(C,(13,14)); dirt=f&(v==2)
    w=WT.query(shapely.box(i*T-M,j*T-M,i*T+T+M,j*T+T+M))
    if len(w):
        m=rasterize([(WG[q],1) for q in w],out_shape=(N,N),transform=rasterio.Affine(1,0,i*T-M,0,1,j*T-M),fill=0,dtype='uint8')>0; v[m&np.isin(v,(1,2))]=6
    g=nd.distance_transform_edt(C==0,return_distances=False,return_indices=True) if (C!=0).any() else None
    v=np.where(base&(C!=0)&(v==1),0,v)   # green already
    ix=nd.distance_transform_edt(~base|f,return_distances=False,return_indices=True); v=v[ix[0],ix[1]] if (base&~f).any() else v*0   # carry on under the mapped streets, so their edges stay clean
    v[dirt]=8   # on courts, ballfields and pitches, only the bare soil: infields, and grass that's worn away. The viewer paints it over them
    out=v[M:-M,M:-M]; cnt=np.bincount(v[M:-M,M:-M][(base&(C==0)&~solid)[M:-M,M:-M]],minlength=8)[:8]
    p=out[:,0::2]|(out[:,1::2]<<4); q=p.copy(); q[1:]^=p[:-1]; return k,gzip.compress(q.tobytes(),9,mtime=0),cnt
if __name__=='__main__':
    t=time.time(); import tiles
    ks=[(a,b) for a in range(96) for b in range(96) if tiles.CITY.intersects(shapely.box(a*T,b*T,a*T+T,b*T+T))]
    if len(sys.argv)>1: ks=[tuple(map(int,s.split('-'))) for s in sys.argv[1:]]
    else: os.makedirs('site/c',exist_ok=True); [os.remove(f) for f in glob.glob('site/c/*')]
    os.makedirs('site/c',exist_ok=True); tot=np.zeros(8,np.int64); by=n=0
    with Pool(min(8,len(ks)),init) as p:
        for k,b,c in p.imap_unordered(job,ks,chunksize=4):
            if b: open(f'site/c/{k[0]}-{k[1]}.bin','wb').write(b); by+=len(b); n+=1; tot+=c
    if len(sys.argv)<2: json.dump((tot/4046.86).round().astype(int).tolist(),open('work/cover.json','w'))
    print('tiles',len(ks),'written',n,round(by/1e6,2),'MB; blank land, acres by code',(tot/4046.86).round().astype(int).tolist(),round(time.time()-t),'s')
