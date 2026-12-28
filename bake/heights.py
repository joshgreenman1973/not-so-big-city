"""Checks the height of every building as drawn against the records: the city's roof height, the 2017 laser scan and the tax-lot file's floor count.
python bake/heights.py -> work/heights.pkl and a summary. Heights are meters from the middle of the ground around the building to its highest roof."""
import os,sys; sys.path.insert(0,'bake')
import glob,pickle,numpy as np,pandas as pd,shapely as sh,multiprocessing as mp
from reshape import read
from dem_check import at
def one(k):
    "each building in one map square: its highest roof, the height half its roof area is at or below, and the roof area at each height"
    S,_=read(k)
    if 'bin' not in S: return []
    a_,b_=os.path.basename(k)[:-4].split('-'); tk_=int(a_)*1000+int(b_)
    g=lambda n:np.asarray(S[n][0]).astype(np.int64).ravel()&65535; n=len(S['bin'][0]); L=[[] for _ in range(n)]
    if 'rz' in S:
        rn,z=g('rn'),g('rz')/100; V=np.asarray(S['v'][0],float)/50; hole=(np.asarray(S['rk'][0])&16)>0; e=np.r_[0,np.cumsum(rn)]; own=np.repeat(np.arange(n),g('nr')); last=None
        for r in range(len(rn)):
            v=V[e[r]:e[r+1]]; ar=abs(np.dot(v[:,0],np.roll(v[:,1],-1))-np.dot(v[:,1],np.roll(v[:,0],-1)))/2
            if hole[r]: last is not None and last.__setitem__(1,max(0,last[1]-ar))
            else: last=[z[r],ar]; L[own[r]].append(last)
    mi=g('mi').reshape(-1,2) if 'mi' in S else S['mi2'][0].astype(np.int64).reshape(-1,2) if 'mi2' in S else np.zeros((0,2),int)
    if len(mi):
        M=np.asarray(S['mv'][0]).astype(np.int64); q=M.astype(float); q[:,2]=(M[:,2]&65535)/100; q[:,:2]/=50; a=0
        for i,c in mi:
            t=q[a:a+c].reshape(-1,3,3); a+=c; ar=abs((t[:,1,0]-t[:,0,0])*(t[:,2,1]-t[:,0,1])-(t[:,1,1]-t[:,0,1])*(t[:,2,0]-t[:,0,0]))/2; L[i]+= [[zz,aa] for zz,aa in zip(t[:,:,2].mean(1),ar) if aa>.02]
    out=[]; bs=np.asarray(S['base'][0]).ravel()/20
    for i,l in enumerate(L):
        if not l: out.append((tk_,i,int(S['bin'][0][i]),np.nan,np.nan,None,bs[i])); continue
        l=np.array(l); l=l[np.argsort(l[:,0])]; w=np.cumsum(l[:,1]); out.append((tk_,i,int(S['bin'][0][i]),l[-1,0],l[min(len(l)-1,np.searchsorted(w,w[-1]/2)),0],l.astype(np.float32),bs[i]))
    return out
def ground(fp):
    X,j=sh.get_coordinates(fp,return_index=True); z=at(X[:,0],X[:,1]); d=pd.DataFrame(dict(j=j,z=z)).groupby('j').z; n=len(fp); a=np.full(n,np.nan); b=a.copy(); m=d.median(); a[m.index]=m.values; m=d.min(); b[m.index]=m.values; return a,b
def report(H):
    print(len(H),'not drawn',H.drawn.isna().sum(),'no city height',(~(H.city>0)).sum(),'no laser',H.laser.isna().sum())
    for n,a,b in (('drawn-city','drawn','city'),('drawn-laser','drawn','laser'),('city-laser','city','laser')):
        d=(H[a]-H[b])[H[b]>0].dropna(); print(n,len(d),'median',round(d.median(),2),{k:round((d.abs()<k).mean()*100,1) for k in (1,2,3,5,10)},'over by 5+',(d>5).sum(),'under by 5+',(d<-5).sum())
if __name__=='__main__':
    import shapes; shapes.init(); fp,A=shapes.fp,shapes.A
    with mp.Pool(6) as p: R=[x for r in p.imap_unordered(one,sorted(glob.glob('site/t/*.bin')),20) for x in r]
    D=pd.DataFrame(R,columns=['tile','j','bin','top','mid','prof','base']).drop_duplicates(['tile','j']).set_index(['tile','j']); bt=np.load('work/btile.npy'); tk=bt[:,0]*1000+bt[:,1]; j_=pd.Series(tk).groupby(tk).cumcount().values; D=D.reindex(pd.MultiIndex.from_arrays([tk,j_])); assert (D.bin.fillna(0).values==np.where(D.bin.isna(),0,A.bin.values)).all(); C=np.load('work/city.npz'); F=np.load('work/roof_fit.npy'); br,rh=C['br'],C['rh']; F[(F[:,17]>480)|(rh>0),17]=np.nan
    gm,gl=ground(fp); off=gm-D.base.values; T=D.top.values; H=pd.DataFrame(dict(bin=A.bin.astype(int).values,addr=A.addr.values,src=C['src'],yr=A.construction_year.values,fl=A.floors.values,lotfl=A.lotfl.values,cls=A.cls.values,fc=A.feature_code.values,area=sh.area(fp),grade=gm,slope=gm-gl))
    H['drawn']=T-off; H['mid']=D.mid.values-off; H['city']=A.height_roof.values*.3048; H['cityground']=A.ground_elevation.values*.3048
    ok=np.isfinite(F[:,17])&(F[:,16]>=12)&(F[:,18]>=.3); z=np.where(ok,F[:,17],-np.inf); o=np.repeat(np.arange(len(A)),np.diff(br)); lv=np.full(len(A),-np.inf); np.maximum.at(lv,o,z); H['laser']=np.where(np.isfinite(lv),lv-gm,np.nan); nn=np.zeros(len(A)); np.add.at(nn,o,np.where(np.isfinite(F[:,16]),F[:,16],0)); H['npts']=nn
    c=H.city.fillna(0).values; lim=c+np.maximum(3,.2*c); H['over']=[0. if p is None or not isinstance(p,np.ndarray) else float(p[p[:,0]-o>l,1].sum()) for p,o,l in zip(D.prof.values,off,lim)]; H.to_pickle('work/heights.pkl'); report(H)
