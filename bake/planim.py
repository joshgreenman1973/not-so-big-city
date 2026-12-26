"""City planimetric polygons (2022 aerial capture) -> model metres, datum shift removed, thinned to a 6 cm tolerance, clipped to 500 m tiles."""
import csv, gzip, sys, numpy as np, shapely, pyproj, pickle, time, os, pandas as pd
csv.field_size_limit(10**9); T=pyproj.Transformer.from_crs(4326,2263,always_xy=True); PX,PY=np.load('work/shift.npy'); FT=0.3048006096
def model(c):
    x,y=T.transform(c[:,0],c[:,1]); B=np.c_[np.ones(len(x)),x-1e6,y-2e5]; return np.c_[(x+B@PX-912000)*FT,(y+B@PY-119000)*FT]
def load(n):
    p=f'raw/{n}.csv.gz'; d=pd.read_csv(p if os.path.exists(p) else f'raw/{n}.csv',low_memory=False).rename(columns={'feature_co':'feat_code','sub_featur':'sub_code'}); g=shapely.from_wkt(d.the_geom.values); return d,shapely.transform(g,model)
#     layer -> class id  (paint order = list order)
C={'park':1,'openspace':2,'parking':3,'sidewalk_int':4,'sidewalk':5,'plaza':6,'boardwalk':7,'road':8,'shoulder':9,'intersection':10,'driveway':11,'median':12,'court':13,'field':14,'water':15,'marsh':16,'beach':17,'pier':18,'pool':19,'grate':20,'entrance':21,'exit':22,'cemetery':23,'jetty':24,'golf':25,'track':26,'medgreen':27}
def layers(name):
    d,g=load(name); s=pd.to_numeric(d.get('sub_code',pd.Series(0,index=d.index)),errors='coerce').fillna(0).astype(int); f=pd.to_numeric(d.get('feat_code',s*0),errors='coerce').fillna(0).astype(int); k=np.zeros(len(d),int)
    if name=='roadbed': k=s.map({350000:8,350010:10,350020:9,350030:11}).fillna(8)
    elif name=='sidewalk': k=s.map({380000:5,380010:4}).fillna(5)
    elif name=='hydro': k=f.map({2600:15,2610:15,2620:15,2630:15,2640:16,2650:17,2660:15})
    elif name=='hydrostruct': k=f.map({2800:18,2810:24,2820:24})
    elif name=='railstruct': k=f.map({2470:20,2485:21,2480:22,2140:0,2160:0})
    elif name in('park','openspace','median'): print(name,pd.crosstab(f,s).stack().loc[lambda x:x>0].to_dict()); k=f*0+C[name]
    else: k=k*0+C[{'pools':'pool'}.get(name,name)]
    return np.asarray(k).astype(int),g,f.values,s.values
if __name__=='__main__':
    n=sys.argv[1]; t=time.time(); k,g,f,s=layers(n); a=shapely.get_num_coordinates(g).sum(); g=shapely.simplify(g,.06,preserve_topology=True); b=shapely.get_num_coordinates(g).sum()
    pickle.dump((k,shapely.to_wkb(g),f,s),open(f'work/pl_{n}.pkl','wb')); print(n,len(g),'verts',a,'->',b,np.round(shapely.total_bounds(g)),round(time.time()-t),flush=True)
