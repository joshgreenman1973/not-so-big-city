"""City limits (water included, with Liberty and Ellis Islands) and the finished ground grid: 2017 laser terrain, NOAA topobathymetry where the laser has nothing. -> work/city.wkb, work/dem4b.npy"""
import sys, json; sys.path.insert(0,'bake'); import numpy as np, shapely, planim
from shapely.geometry import shape; from scipy.ndimage import map_coordinates; from rasterio.features import rasterize; from affine import Affine
g=[shapely.transform(shape(f['geometry']),planim.model) for f in json.load(open('raw/boro_water.geojson'))['features']]; u=shapely.buffer(shapely.buffer(shapely.union_all(g),2),-2)
fp=shapely.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); c=shapely.centroid(fp); shapely.prepare(u); out=~shapely.contains(u,fp); u=shapely.union_all([u,*shapely.buffer(fp[out],3)])   # buildings on the line stay whole
u=shapely.MultiPolygon([shapely.Polygon(p.exterior).simplify(.6) for p in shapely.get_parts(u) if p.area>20000]); open('work/city.wkb','wb').write(u.wkb); print('parts',len(u.geoms),'km2',round(u.area/1e6,1),'buildings on the line',out.sum())
D=np.load('work/dem4.npy').astype(np.float32); D[D==-32768]=np.nan; D/=100; B=np.load('work/bath8.npy'); M=rasterize([(shapely.buffer(u,6),1)],out_shape=D.shape,transform=Affine(4,0,0,0,4,0),fill=0,dtype='uint8')>0
import pickle
hs=pickle.load(open('work/pl_hydro.pkl','rb')); hw=[shapely.make_valid(x) for x in shapely.from_wkb(hs[1])[hs[0]==15]]
land=shapely.union_all([shapely.transform(shape(f['geometry']),planim.model) for f in json.load(open('raw/boro_land.geojson'))['features']]); ext=shapely.difference(shapely.difference(u,shapely.buffer(land,25)),shapely.union_all(hw)); hw+=[p for p in shapely.get_parts(ext) if p.geom_type=='Polygon' and p.area>400]; pickle.dump(shapely.to_wkb(np.array(hw,object)),open('work/water.pkl','wb')); print('open water added beyond the city layer, km2',round(ext.area/1e6,1))
# over tidal water the laser grid holds the water's surface (a flat -0.46 m), not the floor: use the soundings there
Wt=rasterize([(g,1) for g in hw],out_shape=D.shape,transform=Affine(4,0,0,0,4,0),fill=0,dtype='uint8')>0; tidal=Wt&M&~(D>.6)
r=(np.isnan(D)&M)|tidal; yy,xx=np.nonzero(r); D[yy,xx]=map_coordinates(B,[(yy*4+2+1792)/8-.5,(xx*4+2)/8-.5],order=1,mode='nearest'); D[tidal]=np.minimum(D[tidal],-.15); D[~M]=np.nan
np.save('work/dem4b.npy',np.where(np.isfinite(D),np.round(D*100),-32768).astype(np.int16)); print('laser cells',(M&~r).sum(),'NOAA cells',r.sum(),'missing',(M&~np.isfinite(D)).sum())
