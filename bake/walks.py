"""Where bluestone sidewalks are likely -> site/stone.png. One pixel per 24 m, row 0 at the south edge. 2: near row houses built before 1915 in a historic district; 1: near old three- to five-story row houses elsewhere.
No record says what any sidewalk is made of; the shader draws the odds from this."""
import numpy as np, pandas as pd, json
from PIL import Image
from scipy.ndimage import binary_dilation as grow
N,C=2000,24.
A=pd.read_pickle('work/attrs.pkl'); P=np.array([[*q] for q in __import__('shapely').get_coordinates(__import__('shapely').centroid(__import__('shapely').from_wkb(np.load('work/fp_model.npy',allow_pickle=True))))])
assert len(P)==len(A)
L=pd.read_csv('raw/lpc.csv.gz',low_memory=False); L['bin']=pd.to_numeric(L.bin,errors='coerce'); L=L.drop_duplicates('bin').set_index('bin').reindex(A.bin.values)
yr=pd.to_numeric(A.year,errors='coerce').fillna(0).values; fl=pd.to_numeric(A.floors,errors='coerce').fillna(0).values; cl=A.cls.astype(str).values
row=L.build_type.astype(str).str.contains('Row|Town',case=False).values; made=L.date_combo.astype(str).str.extract(r'(1[789]\d\d)')[0].astype(float).values
hd=L.hist_dist.notna().values&row&(np.nan_to_num(made,nan=9999)<1915)
old=(yr>1800)&(yr<1912)&(fl>=3)&(fl<=5)&np.isin(np.array([c[:2] for c in cl]),['A4','A5','A9','B1','B3','B9','C0','C2','C3','C5','S2','S3'])
def cells(k,need):
    n=np.zeros((N,N),int); q=(P[k]/C).astype(int); q=q[(q>=0).all(1)&(q<N).all(1)]; np.add.at(n,(q[:,1],q[:,0]),1); return grow(n>=need,np.ones((3,3)))
a,b=cells(old,2),cells(hd,1); im=np.where(b,2,np.where(a,1,0)).astype('u1')
Image.fromarray(im*100).save('site/stone.png',optimize=True)
json.dump(dict(row=int(hd.sum()),old=int(old.sum())),open('work/walks.json','w')); print(hd.sum(),old.sum(),(im==2).sum(),(im==1).sum()); print('1st St',im[int(19925/C),int(23803/C)])
