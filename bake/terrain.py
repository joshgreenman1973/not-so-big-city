"""Bare-earth ground and harbor floor from the 2017 NOAA/NYC topobathy laser survey (1 ft grid, NAVD88 ft), read straight from the public
bucket and averaged to one citywide grid in model metres. Cell = 4 m. Output int16 centimetres; -32768 = no data."""
import rasterio, numpy as np, urllib.request, sys
from rasterio.enums import Resampling
from concurrent.futures import ThreadPoolExecutor
B='https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/dem/NYC_topobathy_BE_DEM_2017_9307/'
FT=0.3048006096; X0,Y0=912000.0,119000.0; CELL=4/FT; W=H=12000
urls=[u for u in open('raw/demurls.txt').read().split()]
def one(u):
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIPLEX='YES',GDAL_HTTP_MAX_RETRY=6,GDAL_HTTP_RETRY_DELAY=2,VSI_CACHE=True):
        with rasterio.open('/vsicurl/'+u) as d:
            k=8; a=d.read(1,out_shape=(int(np.ceil(d.height/k)),int(np.ceil(d.width/k))),resampling=Resampling.average,masked=True).filled(np.nan).astype(np.float32)
            a[a<-1e5]=np.nan
            return u[-7:-4],d.bounds,a,d.res
G=np.zeros((H,W),np.float32); N=np.zeros((H,W),np.float32)
with ThreadPoolExecutor(10) as ex:
    for t,b,a,r in ex.map(one,urls):
        h,w=a.shape; px=(b.right-b.left)/w; py=(b.top-b.bottom)/h
        xs=((b.left+(np.arange(w)+.5)*px-X0)/CELL).astype(int); ys=((b.top-(np.arange(h)+.5)*py-Y0)/CELL).astype(int)
        ok=np.isfinite(a); X,Y=np.meshgrid(xs,ys); m=ok&(X>=0)&(X<W)&(Y>=0)&(Y<H)
        np.add.at(G,(Y[m],X[m]),a[m]); np.add.at(N,(Y[m],X[m]),1); print(t,a.shape,int(m.sum()),flush=True)
o=np.full((H,W),-32768,np.int16); m=N>0; o[m]=np.clip(np.round(G[m]/N[m]*FT*100),-32767,32767); np.save('work/dem4.npy',o); print('cells with data',m.mean(),'range',o[m].min()/100,o[m].max()/100)
