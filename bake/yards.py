"""Packs the fences and fire escapes for the viewer, one file per 500 m square -> site/yards/. Run after fences.py and escapes.py."""
import numpy as np,json,gzip,os,glob,shutil
DEM=np.load('work/dem4b.npy',mmap_mode='r')
def ground(p):
    u=np.clip(p[:,0]/4-.5,0,11998.9); v=np.clip(p[:,1]/4-.5,0,11998.9); i=u.astype(int); j=v.astype(int); a=u-i; c=v-j; Z=lambda r,s:DEM[r,s].astype(float)/100; return Z(j,i)*(1-a)*(1-c)+Z(j,i+1)*a*(1-c)+Z(j+1,i)*(1-a)*c+Z(j+1,i+1)*a*c
f=np.load('work/fences.npz'); a,e=f['a'],f['e']; m=(a+e)/2; za,ze=ground(a),ground(e); P=np.load('work/escapes.npz')['p']; T=(m//500).astype(int)@[1000,1]; Q=(P[:,:2]//500).astype(int)@[1000,1]; os.makedirs('site/yards',exist_ok=True); [os.remove(x) for x in glob.glob('site/yards/*')]; tot=0; names=[]
O=np.argsort(T,kind='stable'); OQ=np.argsort(Q,kind='stable'); T=T[O]; Q=Q[OQ]
for k in np.unique(np.r_[T,Q]):
    i=O[np.searchsorted(T,k):np.searchsorted(T,k,'right')]; j=OQ[np.searchsorted(Q,k):np.searchsorted(Q,k,'right')]; o=np.array([k//1000*500+250,k%1000*500+250]); s=lambda v:np.round(v*100).clip(-32767,32767).astype('<i2')
    p=P[j]; raw=np.array([len(i),len(j)],'<u4').tobytes()+p[:,8].astype('<u4').tobytes()+np.c_[s(a[i]-o),s(e[i]-o),s(za[i]),s(ze[i])].tobytes(order='C')+np.c_[s(p[:,:2]-o),s(p[:,2]),np.round(p[:,3]*10000).astype('<i2')].tobytes(order='C')+np.c_[f['t'][i],np.round(f['h'][i]*20)].astype('u1').tobytes()+np.c_[p[:,4],np.round(p[:,5]*50),np.round(p[:,6]*20),p[:,7]].astype('u1').tobytes()
    n=f'{k//1000}-{k%1000}'; names.append(n); q=gzip.compress(raw,9,mtime=0); tot+=len(q); open(f'site/yards/{n}.bin','wb').write(q)
json.dump(names,open('site/yards/index.json','w'),separators=(',',':')); print(len(names),'squares',tot//1024//1024,'MB')
