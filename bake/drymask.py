"""Where Walk may set someone down -> site/drymask.bin, gzipped: two maps of 8-meter squares, 6,000 by 6,000, one bit each, rows from the south.
1. No place to walk: three-quarters or more water, or outside the city limits, where the model has no streets. 2. Parks and playgrounds, where any spot will do."""
import numpy as np, gzip, pickle, shapely as sh
from rasterio.features import rasterize; from affine import Affine
W=np.load('work/wat4.npy',mmap_mode='r')[:12000,:12000]; m=np.asarray(W,dtype=np.float32).reshape(6000,2,6000,2).mean((1,3))>=.75
R=lambda g:rasterize([(q,1) for q in g],out_shape=(6000,6000),transform=Affine(8,0,0,0,8,0),fill=0,dtype='uint8').astype(bool)
C=sh.from_wkb(open('work/city.wkb','rb').read()); m|=~R([C.buffer(10)]); g=sh.from_wkb(pickle.load(open('work/pl_park.pkl','rb'))[1]); park=R(g[sh.area(g)>300])&~m
open('site/drymask.bin','wb').write(gzip.compress(b''.join(np.packbits(q,axis=None,bitorder='little').tobytes() for q in (m,park)),9,mtime=0))
f=lambda x,y:(bool(m[int(y/8),int(x/8)]),bool(park[int(y/8),int(x/8)]))
print(m.mean().round(3),'NJ side of Hudson',f(20300,25600),'1st St yard',f(23803,19915),'Bryant Park',f(23711,29171),'New Jersey',f(19000,27000))
