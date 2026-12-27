"""The city's 2017 land cover survey (six-inch cells, Open Data he6d-2qns) -> three-foot cells, read straight from the zip because it unpacks to 130 GB.
Each cell keeps two numbers: the commonest ground class among its 36 survey cells (0 if every one is tree or building), and how many of the 36 are tree plus how many are building."""
import rasterio, numpy as np, time, sys
from rasterio.windows import Window
from concurrent.futures import ThreadPoolExecutor
F='/vsizip/raw/cover/Land_Cover.zip/Land_Cover/NYC_2017_LiDAR_LandCover.img'; K=6; G=(2,3,4,6,7,8)
def cell(a):
    h,w=a.shape[0]//K,a.shape[1]//K; best=np.zeros((h,w),np.uint8); out=np.zeros((h,w),np.uint8)
    def count(c): m=(a[:h*K,:w*K]==c).reshape(h,K,w*K); return np.add.reduceat(m.sum(1,dtype=np.uint8),np.arange(0,w*K,K),axis=1,dtype=np.uint8)
    for c in G: n=count(c); q=n>best; out[q]=c; best[q]=n[q]
    return out,count(1),count(5)
if __name__=='__main__':
    t=time.time(); R=1920
    with rasterio.open(F) as d, ThreadPoolExecutor(6) as ex:
        W,H=d.width//K,d.height//K; tr=d.transform*rasterio.Affine.scale(K); p=dict(driver='GTiff',width=W,height=H,count=3,dtype='uint8',crs=d.crs,transform=tr,compress='deflate',zlevel=1,tiled=True,blockxsize=512,blockysize=512,BIGTIFF='YES',num_threads=4)
        with rasterio.open('raw/cover/cover3ft.tif','w',**p) as o:
            for y in range(0,H*K,R):
                a=d.read(1,window=Window(0,y,W*K,min(R,H*K-y))); s=np.linspace(0,W,7).astype(int); q=list(ex.map(lambda i:cell(a[:,s[i]*K:s[i+1]*K]),range(6)))
                for b in range(3): o.write(np.concatenate([z[b] for z in q],1),b+1,window=Window(0,y//K,W,q[0][0].shape[0]))
                if y//R%10==0: print(y//K,H,round(time.time()-t),flush=True)
    print('done',round(time.time()-t))
