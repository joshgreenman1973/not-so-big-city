"""Master building list = the city's current footprint file. Each is linked to its 2014 surveyed roof by DOITT_ID, then the two outlines are compared.
Model frame: metres, x east / y north, from EPSG:2263 (912000,119000 ft)."""
import pandas as pd, numpy as np, shapely, pyproj, glob, time, re
t=time.time(); FT=0.3048006096; X0,Y0=912000.0,119000.0
d=pd.read_csv('raw/buildings.csv.gz',low_memory=False)
g=shapely.from_wkt(d.the_geom.values); print('wkt',round(time.time()-t))
c=shapely.get_coordinates(g); T=pyproj.Transformer.from_crs(4326,2263,always_xy=True); print(T.description)
x,y=T.transform(c[:,0],c[:,1]); g=shapely.set_coordinates(g,np.c_[x,y])
d['geom_ok']=shapely.is_valid(g); g=np.where(d.geom_ok,g,shapely.make_valid(g))
d['area_ft']=shapely.area(g); ce=shapely.centroid(g); d['cx']=shapely.get_x(ce); d['cy']=shapely.get_y(ce)
# gml index
rows=[]
for f in sorted(glob.glob('work/gml/*.npz')):
    z=np.load(f); da=int(re.search(r'(\d+)\.npz',f).group(1)); o=np.r_[0,np.cumsum(z['n'])]; v=z['v']/100.
    q=np.flatnonzero((z['kind']==2)&(z['hole']==0)); nb=len(z['bin'])
    # ground-ring area + centroid by shoelace
    A=np.zeros(nb);CX=np.zeros(nb);CY=np.zeros(nb); gz=np.full(nb,np.nan)
    lens=z['n'][q]; idx=np.repeat(o[q],lens)+np.concatenate([np.arange(n) for n in lens]); rid=np.repeat(np.arange(len(q)),lens); last=np.r_[rid[1:]!=rid[:-1],True]
    p=v[idx]; base=np.repeat(v[o[q]],lens,axis=0); pp=p-base; nx=np.roll(pp,-1,axis=0); cr=(pp[:,0]*nx[:,1]-nx[:,0]*pp[:,1]); cr[last]=0
    a=np.bincount(rid,cr)/2; sx=np.bincount(rid,(pp[:,0]+nx[:,0])*cr*~last)/6; sy=np.bincount(rid,(pp[:,1]+nx[:,1])*cr*~last)/6
    bb=z['b'][q]; s=np.sign(a); a=np.abs(a); sx*=s; sy*=s
    np.add.at(A,bb,a); np.add.at(CX,bb,sx+a*v[o[q],0]); np.add.at(CY,bb,sy+a*v[o[q],1]); gz[bb]=v[o[q],2]
    rk=np.flatnonzero(z['kind']==0); rz=np.full(nb,-1e9); np.maximum.at(rz,z['b'][rk],v[o[rk],2])
    rows.append(pd.DataFrame(dict(da=da,gi=np.arange(nb),gbin=z['bin'],doitt_id=z['doitt'],gA=A,gx=CX/np.maximum(A,1e-9),gy=CY/np.maximum(A,1e-9),ggz=gz,grz=rz)))
G=pd.concat(rows,ignore_index=True); print('gml',len(G),'dup doitt',(G[G.doitt_id>0].doitt_id.duplicated()).sum(),round(time.time()-t))
G1=G[G.doitt_id>0].sort_values('gA').drop_duplicates('doitt_id',keep='last')
m=d.merge(G1,on='doitt_id',how='left'); ok=m.da.notna(); print('linked by id',ok.sum(),'of',len(m))
dx=(m.gx-m.cx)[ok]; dy=(m.gy-m.cy)[ok]; r=np.hypot(dx,dy); rel=((m.gA/m.area_ft)[ok])
print('centroid offset ft median dx,dy',dx.median(),dy.median(),'pct |r|',np.percentile(r,[50,90,95,99]).round(2)); print('area ratio pct',np.percentile(rel,[1,5,50,95,99]).round(3))
good=(r<3)&(rel.between(.95,1.05)); print('outline agrees',good.sum())
dh=((m.ground_elevation+m.height_roof)-m.grz)[ok][good]; print('top height diff (footprint file - gml) ft pct',np.percentile(dh.dropna(),[1,5,25,50,75,95,99]).round(1))
un=m[~ok]; print('unlinked by year',un.construction_year.fillna(0).astype(int).clip(lower=2010).value_counts().sort_index().tail(18).to_dict()); print('gml not in current list',(~G1.doitt_id.isin(d.doitt_id)).sum())
m.drop(columns='the_geom').to_pickle('work/master.pkl'); G.to_pickle('work/gmlidx.pkl'); np.save('work/fp_wkb.npy',shapely.to_wkb(g),allow_pickle=True); print(round(time.time()-t))
