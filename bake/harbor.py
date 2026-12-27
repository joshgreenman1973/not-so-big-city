"""Harbor, river and ocean floor from NOAA's topobathymetric grid (NCEI 1/9 arc-second), sampled to 8 m, model metres, NAVD88.
Used only where the 2017 laser terrain has no reading (deep water). -> work/bath8.npy, rows from y=-1792"""
import numpy as np, rasterio, time, sys
from rasterio.vrt import WarpedVRT; from rasterio.enums import Resampling; from affine import Affine
from concurrent.futures import ThreadPoolExecutor
B='/vsicurl/https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/dem/NCEI_ninth_Topobathy_2014_8483/northeast_sandy/ncei19_'
F=['n40x50_w074x25_2018v2','n40x50_w074x00_2018v2','n40x75_w074x25_2015v1','n40x75_w074x00_2015v1','n41x00_w074x25_2015v1','n41x00_w074x00_2015v1','n40x75_w073x75_2015v1','n41x00_w073x75_2015v1']   # the last two hold the water east of 73.75 degrees: the Rockaways' end and Little Neck Bay
if '--more' in sys.argv: F=F[-2:]
k=1/0.3048006096; W,H,Y0=6000,6148,-1792
T=Affine(8*k,0,912000,0,-8*k,119000+(Y0+H*8)*k)
def one(f):
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=4,CPL_VSIL_CURL_CACHE_SIZE=200000000):
        with rasterio.open(B+f+'.tif') as s:
            print(f,s.crs,s.shape,s.overviews(1),s.nodata,flush=True)
            with WarpedVRT(s,crs='EPSG:2263',transform=T,width=W,height=H,resampling=Resampling.bilinear,nodata=-9999,dtype='float32') as v: return v.read(1)
t=time.time(); out=np.full((H,W),np.nan,np.float32)
with ThreadPoolExecutor(6) as p:
    for a in p.map(one,F): m=(a>-9000)&~np.isfinite(out); out[m]=a[m]
out=out[::-1]
if '--more' in sys.argv: old=np.load('work/bath8.npy'); out=np.where(np.isnan(old),out,old)     # add the last two sheets to a grid already made
from scipy.ndimage import distance_transform_edt
gap=np.isnan(out[:,:110]); i=distance_transform_edt(np.isnan(out),return_distances=False,return_indices=True); out[:,:110][gap]=out[tuple(i)][:,:110][gap]     # NOAA has no sheet west of 74.25 degrees: the first half mile off Tottenville takes the nearest depth
np.save('work/bath8.npy',out); print('missing',np.isnan(out).mean(),'range',np.nanmin(out),np.nanmax(out),round(time.time()-t))
