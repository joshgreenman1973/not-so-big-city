"""Join each building to its public records: tax lot (year, floors, class, address), landmarks file (material, architect), water tank filings, cooling towers."""
import pandas as pd, numpy as np, json, re
m=pd.read_pickle('work/master2.pkl'); P=pd.read_csv('raw/pluto.csv.gz',low_memory=False); P=P.drop_duplicates('bbl').set_index(P.bbl.astype('int64'))
b=pd.to_numeric(m.mappluto_bbl,errors='coerce').fillna(pd.to_numeric(m.base_bbl,errors='coerce')).fillna(0).astype('int64'); J=P.reindex(b.values)
m['bbl']=b.values; m['addr']=J.address.values; m['cls']=J.bldgclass.fillna('').values; m['units']=J.unitsres.fillna(0).values; m['lotfl']=J.numfloors.fillna(0).values
# recorded floor count belongs to the lot's main building only: the one with the most height x area
v=m.area_ft*m.height_roof.clip(lower=1); main=v.groupby(m.bbl).transform('max')==v; m['main']=main&(m.bbl>0); m['floors']=np.where(m.main,m.lotfl,0)
y=pd.to_numeric(m.construction_year,errors='coerce'); m['year']=y.where(y.between(1650,2027),pd.to_numeric(pd.Series(J.yearbuilt.values,index=m.index),errors='coerce').where(m.main)).fillna(0).astype(int)
m.loc[(m.bbl==2026050040)&(m.year==1933),'year']=0   # Rikers Island: the city gives its whole lot one year, but its jails opened over decades, starting in 1932
L=pd.read_csv('raw/lpc.csv.gz',low_memory=False); L['bin']=pd.to_numeric(L.bin,errors='coerce'); L=L[L.bin%1000000!=0].drop_duplicates('bin').set_index('bin').reindex(m.bin.values)
def mat(s):
    s=str(s).lower()
    if s in('nan','0','not determined',''): return 0
    for k,c in (('brownstone',2),('sandstone',2),('cast iron',7),('buff',10),('yellow',10),('tan brick',10),('cream',10),('roman brick',10),('white brick',12),('gray brick',11),('grey brick',11),('glazed',12),('brick',1),('limestone',3),('marble',12),('terra',13),('granite',4),('stone',4),('wood',5),('clapboard',5),('shingle',5),('stucco',6),('concrete',8),('masonry',8),('glass',9),('curtain',9),('steel',9),('metal',9),('aluminum',9),('iron',7)):
        if k in s: return c
    return 0
m['mat']=L.mat_prim.map(mat).values; clean=lambda c:L[c].where(~L[c].astype(str).isin(['0','Not determined','nan'])).values
for a,c in (('matname','mat_prim'),('arch','arch_build'),('style','style_prim'),('ldate','date_combo'),('hd','hist_dist'),('lname','build_nme')): m[a]=clean(c)
T=pd.read_csv('raw/tanks.csv.gz'); T=T[(T.reporting_year>=2023)]; q=T.groupby(['bin','reporting_year']).tank_num.nunique().groupby('bin').max(); m['tanks']=pd.Series(m.bin).map(q).fillna(0).clip(upper=6).astype(int).values
dup=m.duplicated('bin',keep=False)&(m.tanks>0); m.loc[dup&~(v.groupby(m.bin).transform('max')==v),'tanks']=0
print('PLUTO matched',J.address.notna().mean().round(4),'main',m.main.sum(),'floors recorded',(m.floors>0).sum(),'year known',(m.year>0).mean().round(4),'material documented',(m['mat']>0).sum(),'tank bldgs',(m.tanks>0).sum()); print(m['mat'].value_counts().to_dict()); print(L.mat_prim[(m['mat'].values==0)&L.mat_prim.notna().values].value_counts().head(8).to_dict())
m.drop(columns=['gbin','gA','gx','gy','last_edited_date'],errors='ignore').to_pickle('work/attrs.pkl')
