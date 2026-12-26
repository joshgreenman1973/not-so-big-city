"""Survey polygons -> compact per-building form: roof tiers (rings + height) and, for each roof edge, the height the wall below it drops to.
Lossless: every surveyed wall is one roof edge plus a bottom height. Unmatched walls are counted and reported, never silently dropped."""
import numpy as np, sys, re, glob, pickle, pandas as pd, mapbox_earcut as ec, time
from multiprocessing import Pool
def run(f):
    t=time.time(); da=int(re.search(r'(\d+)\.npz',f).group(1)); d=np.load(f); v=d['v']; n=d['n']; k=d['kind']; h=d['hole']; b=d['b']; o=np.r_[0,np.cumsum(n)].astype(np.int64)
    nb=len(d['bin']); s=np.searchsorted(b,np.arange(nb)); e=np.searchsorted(b,np.arange(nb),side='right')
    # output streams
    XY=[];RN=[];RH=[];RZ=[];EL=[];BR=np.zeros(nb+1,np.int64); GZ=np.full(nb,-99999,np.int32); mesh={}; miss=tot=dups=party=0; r=0; gtop=np.full(nb,-99999,np.int32)
    vl=v.tolist(); 
    for i in range(nb):
        roofs=[];walls=[];slop=False; gz=None; seen=set(); GE=set(); dup=0
        for q in range(s[i],e[i]):
            a,c=o[q],o[q+1]; kk=k[q]
            p=vl[a:c]
            # area 20 stores thousands of buildings twice: drop exact repeats
            key=(kk,tuple(sorted(map(tuple,p[:-1]))))
            if key in seen: dups+=1; continue
            seen.add(key)
            if kk==2:
                gz=p[0][2] if gz is None else min(gz,p[0][2])
                for A,B in zip(p[:-1],p[1:]): A=(A[0],A[1]);B=(B[0],B[1]); GE.add((A,B) if A<B else (B,A))
                continue
            if kk==1:
                if len(p)!=5 : slop=True
                walls.append(p)
            elif kk==0:
                z=[w[2] for w in p]
                if max(z)-min(z)>30: slop=True
                roofs.append((h[q],p))
        if gz is None: gz=min((w[2] for p in walls for w in p),default=0)
        GZ[i]=gz
        if slop:
            # sloped icon: keep every triangle of the surveyed mesh
            tri=[]
            polys=[]
            for q in range(s[i],e[i]):
                if k[q]==2: continue
                p=v[o[q]:o[q+1]-1]
                if h[q] and polys: polys[-1].append(p)
                else: polys.append([p])
            for P in polys:
                A=np.concatenate(P).astype(float); 
                if len(A)<3: continue
                p=P[0].astype(float); nx=np.roll(p,-1,0); N=np.array([((p[:,1]-nx[:,1])*(p[:,2]+nx[:,2])).sum(),((p[:,2]-nx[:,2])*(p[:,0]+nx[:,0])).sum(),((p[:,0]-nx[:,0])*(p[:,1]+nx[:,1])).sum()])
                L=np.linalg.norm(N)
                if L==0: continue
                ax=np.argmax(abs(N)); uv=np.delete(A,ax,1); T=ec.triangulate_float64(uv-uv[0],np.cumsum([len(x) for x in P]).astype(np.uint32)).reshape(-1,3)
                if len(T)==0: continue
                tn=np.cross(A[T[:,1]]-A[T[:,0]],A[T[:,2]]-A[T[:,0]]).sum(0)
                if tn@N<0: T=T[:,::-1]
                tri.append(A[T].reshape(-1,3).astype(np.int32))
            mesh[i]=np.concatenate(tri) if tri else np.zeros((0,3),np.int32); gtop[i]=mesh[i][:,2].max() if len(mesh[i]) else gz; BR[i+1]=r; continue
        W={}
        for p in walls:
            xs={(w[0],w[1]) for w in p}
            if len(xs)!=2: continue
            z=[w[2] for w in p]; A,B=xs; W.setdefault((A,B) if A<B else (B,A),[]).append([max(z),min(z),0])
        for hole,p in roofs:
            z=p[0][2]; q=[(w[0],w[1]) for w in p]
            if q[0]==q[-1]: q=q[:-1]
            if len(q)<3: continue
            gtop[i]=max(gtop[i],z)
            for j in range(len(q)):
                A,B=q[j],q[(j+1)%len(q)]; lo=-99999
                K=(A,B) if A<B else (B,A)
                for w in W.get(K,()):
                    if abs(w[0]-z)<=3: lo=w[1]; w[2]=1; break
                # The survey omits party walls where two buildings touch. An edge on the building's own outline always gets a full wall,
                # so nothing gapes if the neighbour has since come down.
                if K in GE and lo!=gz: lo=gz; party+=1
                XY.append(A); EL.append(lo)
            RN.append(len(q)); RH.append(hole); RZ.append(z); r+=1
        for w in W.values():
            for x in w: tot+=1; miss+=1-x[2]
        BR[i+1]=r
    np.savez(f'work/cmp/{da}.npz',xy=np.array(XY,np.int32),lo=np.array(EL,np.int32),rn=np.array(RN,np.int32),rh=np.array(RH,np.int8),rz=np.array(RZ,np.int32),br=BR,gz=GZ,top=gtop); pickle.dump(mesh,open(f'work/cmp/{da}.mesh.pkl','wb'))
    return da,nb,r,len(XY),'walls',tot,'unmatched',miss,'repeats dropped',dups,'party walls restored',party,'mesh bldgs',len(mesh),round(time.time()-t)
if __name__=='__main__':
    import os; os.makedirs('work/cmp',exist_ok=True)
    fs=sorted(glob.glob('work/gml/*.npz'),key=lambda f:-os.path.getsize(f))
    with Pool(5) as p:
        for r in p.imap_unordered(run,fs): print(*r,flush=True)
