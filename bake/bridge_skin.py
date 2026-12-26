"""Give every laser point on the bridges the direction its surface faces, worked out from its neighbors, so the viewer can draw overlapping discs that read as solid towers.
Points strung along a line (cables, railings) are flagged and stay small and round. Points within 2.6 m of dry ground are left out: they are cars, fences and shrubs beneath the span.
Writes site/br/*.bin and the bridge list in site/manifest.json. Values: x, y, z in twentieths of a meter, then the packed direction."""
import sys; sys.path.insert(0,'bake'); import numpy as np,pickle,json,os,glob,time,bridges,tiles
from scipy.spatial import cKDTree
from multiprocessing import Pool
def pack(n,line):   # half-octahedral direction, 6 bits each way; the disc size and a flag for cables are added below
    n=np.where(n[:,2:]<0,-n,n); s=np.abs(n).sum(1); a=n[:,0]/s; b=n[:,1]/s; u,v=(a+b),(a-b); q=lambda t:np.clip(np.round((t*.5+.5)*63),0,63).astype(int); return q(u)|q(v)<<6|line.astype(int)<<14
def skin(a):
    i,p=a; from dem_check import at
    p=np.asarray(p,float); g=at(p[:,0],p[:,1]); g=np.where(np.isfinite(g),g,-9); p=p[~((g>.6)&(p[:,2]<g+2.6))]
    if len(p)<50: return i,None,None
    K=cKDTree(p); N=np.zeros((len(p),3)); L=np.zeros(len(p),bool); far=np.zeros(len(p))
    for s in range(0,len(p),60000):
        d,k=K.query(p[s:s+60000],k=16,distance_upper_bound=2.6); ok=np.isfinite(d); far[s:s+60000]=d[:,7]; k=np.where(ok,k,0); q=p[k]*ok[...,None]; c=ok.sum(1)[:,None]; m=q.sum(1)/c; r=(p[k]-m[:,None])*ok[...,None]; w,v=np.linalg.eigh(np.einsum('nki,nkj->nij',r,r)/c[...,None]); N[s:s+60000]=v[:,:,0]; L[s:s+60000]=(w[:,1]<.16*w[:,2])|(c[:,0]<6)|(w[:,0]>.3*w[:,1])&(c[:,0]<12)
    keep=L&np.isfinite(far)|(far<1.25)|(p[:,2].max()>45)   # elevated lines only: stray returns with too few neighbors, such as wires and leaves
    return (i,p[keep],pack(N,L)[keep]) if keep.sum()>50 else (i,None,None)
LEGS={1886:(55,63,19,46),217:(50,58,16,39)}   # Manhattan and Williamsburg bridges: the laser, looking down, misses most of the tower legs under the deck
def legs(i,p,c):   # estimated: the tower's outline just above the deck, repeated down to its stone pier
    if i not in LEGS: return p,c
    lo,hi,a,b=LEGS[i]; o=np.floor(p[:,:2].min(0)/4); k=(np.floor(p[:,:2]/4)-o).astype(int); L=np.unique(np.c_[k,np.floor(p[:,2]/2).astype(int)],axis=0); L=L[L[:,2]>30]; H=np.zeros(k.max(0)+1,int); np.add.at(H,(L[:,0],L[:,1]),1)
    m=(H[k[:,0],k[:,1]]>=16)&(p[:,2]>=lo)&(p[:,2]<hi); q,qc=p[m],c[m]; P=[p];C=[c]
    for s in range(1,9): r=q-[0,0,s*(hi-lo)]; w=(r[:,2]>=a)&(r[:,2]<b); P.append(r[w]); C.append(qc[w])
    print('tower legs filled',i,int(sum(map(len,P[1:])))); return np.concatenate(P),np.concatenate(C)
if __name__=='__main__':
    t=time.time(); D,G=bridges.load(); R=pickle.load(open('work/bridgepts.pkl','rb')); rng=np.random.default_rng(1); RR=[]; B=[]; tot=n=0; cut=0
    def halves(k,i,p,c):
        if len(p)<50: return
        a=int(np.ptp(p[:,1])>np.ptp(p[:,0]))
        if np.ptp(p[:,a])<3100: RR.append((k,i,p,c)); return
        m=(p[:,a].min()+p[:,a].max())/2; s=p[:,a]<=m; halves(k+'a',i,p[s],c[s]); halves(k+'b',i,p[~s],c[~s])
    with Pool(5) as P:
        O={i:(p,c) for i,p,c in P.imap_unordered(skin,sorted(R.items(),key=lambda x:-len(x[1])),chunksize=1)}
    for i in R:
        if O[i][0] is not None: cut+=len(R[i])-len(O[i][0]); halves(f'{i}',i,*legs(i,*O[i]))
    for f in glob.glob('site/br/*'): os.remove(f)
    for key,i,p,cd in RR:
        q=np.floor(p/.62).astype(np.int64); _,f=np.unique(q[:,0]*10**10+q[:,1]*10**5+q[:,2],return_index=True); p=p[f]; dd=cKDTree(p).query(p,k=7,distance_upper_bound=6)[0]; dd=np.where(np.isfinite(dd),dd,0).max(1)*.72; kx=np.floor(p[:,0]/4).astype(np.int64)*100000+np.floor(p[:,1]/4).astype(np.int64); o=np.unique(np.c_[kx,np.floor(p[:,2]/2)],axis=0)[:,0]; uk,uc=np.unique(o,return_counts=True); tower=uc[np.searchsorted(uk,kx)]>=9; size=tower*np.digitize(dd,[.85,1.2,1.65])*(cd[f]<1<<14)+2*(cd[f]>=1<<14); c=np.round((p[:,:2].min(0)+p[:,:2].max(0))/2); v=np.round(np.c_[p[:,:2]-c,p[:,2]]*20); v=np.c_[v,cd[f]|size<<12]
        if abs(v[:,:2]).max()>32700: print('too long',i); continue
        r=rng.integers(0,16,len(v)); v=v[np.lexsort((v[:,2],v[:,1]//40,v[:,0]//40,r))]; K=tiles.Pack(); K.add('v',v[:,:3],3); K.add('q',v[:,3],1); s=K.out(f'site/br/{key}.bin'); tot+=s; n+=len(v); nm=str(D.name[i]); B.append([nm if nm not in('NO NAME','nan') else '',int(c[0]),int(c[1]),int(np.hypot(*(p[:,:2].max(0)-p[:,:2].min(0)))/2)+5,int(p[:,2].max())+2,len(v),key])
    for i,(p,z,o) in (pickle.load(open('work/cables.pkl','rb')) if os.path.exists('work/cables.pkl') else {}).items():   # fitted cables over the river (bake/cables.py)
        c=np.round((p[:,:2].min(0)+p[:,:2].max(0))/2); v=np.c_[np.round(np.c_[p[:,:2]-c,p[:,2]]*20),1<<14|z<<12]; r=rng.integers(0,16,len(v)); v=v[np.lexsort((v[:,2],v[:,1]//40,v[:,0]//40,r))]; K=tiles.Pack(); K.add('v',v[:,:3],3); K.add('q',v[:,3],1); tot+=K.out(f'site/br/{i}c.bin'); n+=len(v); B.append([o['name'],int(c[0]),int(c[1]),int(np.hypot(*np.ptp(p[:,:2],0))/2)+5,int(p[:,2].max())+2,len(v),f'{i}c'])
    m=json.load(open('site/manifest.json')); print('before',sum(b[5] for b in m['bridges']),len(m['bridges'])); m['bridges']=B; json.dump(m,open('site/manifest.json','w'),separators=(',',':')); print('points',n,'files',len(B),round(tot/1e6,2),'MB; left out near the ground',cut,round(time.time()-t),'s')
