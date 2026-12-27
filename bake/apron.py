"""New Jersey's stretch of the harbor, so Liberty and Ellis Islands stand in water instead of on columns of their own.
Water only, from Liberty State Park to the city limits, colored by NOAA's soundings (work/bath8.npy). -> site/apron.bin"""
import sys; sys.path.insert(0,'bake'); import numpy as np, shapely as sh, tiles
from scipy.ndimage import map_coordinates, gaussian_filter; from rasterio.features import shapes; from affine import Affine
B=np.load('work/bath8.npy'); C=sh.from_wkb(open('work/city.wkb','rb').read())
depth=lambda x,y: np.clip(-map_coordinates(B,[(y+1792)/8-.5,(x)/8-.5],order=1,mode='nearest'),.1,60)
# cut straight across from the park's southern tip and from the pier north of Ellis Island to the city limits
box=sh.Polygon([(17340,21960),(18560,20420),(20600,20420),(20600,23640),(18985,23640),(17000,23900)]); x0,y0,x1,y1=[int(v) for v in box.bounds]
a=gaussian_filter(np.nan_to_num(B[(y0+1792)//8:(y1+1792)//8+1,x0//8:x1//8+1],nan=5),.7); y0=(y0+1792)//8*8-1792; x0=x0//8*8
W=sh.union_all([sh.geometry.shape(g) for g,v in shapes((a<-.3).astype(np.uint8),transform=Affine(8,0,x0,0,8,y0)) if v]).intersection(box)
main=max(C.geoms,key=lambda g:g.area); g=sh.difference(W,main.buffer(-1)); g=max(sh.get_parts(g),key=lambda q:q.area)
g=sh.Polygon(g.exterior).buffer(-6).buffer(12).buffer(-6).simplify(1.5).difference(main.buffer(-1)).difference(sh.union_all([q for q in C.geoms if q is not main]).buffer(-3)); g=max(sh.get_parts(g),key=lambda q:q.area)
print('km2',round(g.area/1e6,2),'holes',len(g.interiors))
P=[];S=40
for i in range(int(g.bounds[0]//S),int(g.bounds[2]//S)+1):
    for j in range(int(g.bounds[1]//S),int(g.bounds[3]//S)+1):
        c=sh.box(i*S,j*S,i*S+S,j*S+S).intersection(g)
        for q in sh.get_parts(c):
            if q.geom_type!='Polygon' or q.area<.05: continue
            T=sh.get_parts(sh.constrained_delaunay_triangles(q)); P+=[np.asarray(t.exterior.coords)[2::-1] if sh.is_ccw(t.exterior)==False else np.asarray(t.exterior.coords)[:3] for t in T]
V=np.concatenate(P); K,ix=np.unique(np.round((V-24000)*4).astype(int),axis=0,return_inverse=True); X=K/4+24000
o=np.asarray(sh.segmentize(g.exterior,20).coords)[:-1]; E=tiles.Pack()
E.add('xy',K,2); E.add('d',np.round(depth(X[:,0],X[:,1])*20).astype(int),1); E.add('i',ix.ravel().astype(int),3)
E.add('ex',np.round((o-24000)*4).astype(int),2); E.add('ed',np.round(depth(o[:,0],o[:,1])*20).astype(int),1); print('points',len(K),'triangles',len(ix)//3,'bytes',E.out('site/apron.bin'))
