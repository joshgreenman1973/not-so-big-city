"""Whole city blocks as single shapes, for the color-block view from a distance. Buildings on one tax block with the same kind of use are joined across gaps of up to about 80 feet into one outline, as tall as their average height weighted by ground covered. Buildings over 60 meters and over twice their neighbors' average stay separate. Writes site/blocks.bin, and site/uses.png with the use that covers the most ground around each 40-meter square, for the view of the whole city."""
import sys; sys.path.insert(0,'bake'); import numpy as np,pandas as pd,shapely as sh,gzip,json,os; from tiles import use; from multiprocessing import Pool
def join(a):
    g,u,h,z=a; ar=sh.area(g); out=[]; H=np.average(h,weights=ar+1); tall=(h>60)&(h>2*H); taken=None
    for i in np.flatnonzero(tall): out.append((sh.convex_hull(g[i]) if ar[i]<900 else g[i],u[i],h[i],z[i]))
    ks=sorted(set(u[~tall]),key=lambda k:-ar[(u==k)&~tall].sum())
    for k in ks:
        q=(u==k)&~tall
        if k==0 and len(ks)>1: continue
        s=sh.buffer(sh.union_all(sh.buffer(g[q],13,quad_segs=1,join_style='mitre',mitre_limit=2)),-13,join_style='mitre',mitre_limit=2)
        if taken is not None: s=sh.difference(s,taken)
        taken=s if taken is None else sh.union(taken,s); s=sh.simplify(sh.buffer(s,-.5),2.2)
        for p in sh.get_parts(s):
            if p.geom_type!='Polygon' or p.area<45: continue
            i=np.flatnonzero(q)[sh.intersects(p,g[q])] if q.sum()>1 else np.flatnonzero(q)
            if not len(i): i=np.flatnonzero(q)
            out.append((p,k,np.average(h[i],weights=ar[i]+1),z[i].min()))
    return [(np.asarray(sh.get_coordinates(sh.simplify(sh.get_exterior_ring(sh.get_geometry(p,0)),1.6))[:-1]),int(k),float(h),float(z)) for p,k,h,z in out]
if __name__=='__main__':
    A=pd.read_pickle('work/attrs.pkl'); G=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True))
    U=use(A); mx=np.load('work/mixed.npy'); U=np.where(mx>0,mx,U).astype(np.uint8); # 8 more means shops at street level
    h=pd.to_numeric(A.height_roof,errors='coerce').to_numpy(float)*.3048; alt=(A.grz-A.ggz).to_numpy(float)*.3048; h=np.where(np.isfinite(h)&(h>1),h,np.where(np.isfinite(alt)&(alt>1),alt,6.)); z=pd.to_numeric(A.ggz,errors='coerce').fillna(pd.to_numeric(A.ground_elevation,errors='coerce')).fillna(10).to_numpy(float)*.3048
    b=pd.to_numeric(A.bbl,errors='coerce').fillna(pd.to_numeric(A.base_bbl,errors='coerce')).fillna(0).astype('int64').to_numpy()//10000; ok=~sh.is_empty(G)&~sh.is_missing(G); G=sh.make_valid(G); o=np.flatnonzero(ok); o=o[np.argsort(b[o],kind='stable')]; cut=np.flatnonzero(np.diff(b[o]))+1; S=np.split(o,cut); print(len(S),'tax blocks')
    with Pool(6) as p: R=[r for q in p.imap(join,[(G[s],U[s],h[s],z[s]) for s in S],chunksize=100) for r in q]
    R=[r for r in R if 3<=len(r[0])<250]; T=np.array([(r[0].mean(0)//4000)@[1,100] for r in R]); R=[R[i] for i in np.argsort(T,kind='stable')]; T=np.sort(T)
    from scipy.ndimage import gaussian_filter; from PIL import Image; c=sh.centroid(G[o]); X=np.clip((sh.get_x(c)//40).astype(int),0,1199); Y=np.clip((sh.get_y(c)//40).astype(int),0,1199); ar=sh.area(G[o]); M=np.zeros((7,1200,1200),np.float32)
    for k in range(1,7): w=U[o]%8==k; np.add.at(M[k],(Y[w],X[w]),ar[w]); M[k]=gaussian_filter(M[k],2.2)
    q=M.argmax(0).astype(np.uint8); q[M.max(0)<2]=0; Image.fromarray(q[::-1]*40).save('site/uses.png',optimize=True); print('uses.png',os.path.getsize('site/uses.png')//1024,'KB',np.bincount(q.ravel()))
    n=np.array([len(r[0]) for r in R],np.uint8); k=np.array([r[1] for r in R],np.uint8); H=np.round(np.array([r[2] for r in R])*10).clip(0,65535).astype(np.uint16); Z=np.round(np.array([r[3] for r in R])*10).clip(-300,3000).astype(np.int16); P=np.round(np.concatenate([r[0] for r in R])).clip(0,65535).astype(np.uint16)
    head=json.dumps(dict(n=len(R),v=len(P),sq=np.unique(T,return_counts=True)[1].tolist())).encode(); head+=b' '*(-len(head)%4)
    raw=len(head).to_bytes(4,'little')+head+P.tobytes()+H.tobytes()+Z.tobytes()+n.tobytes()+k.tobytes(); gzip.open('site/blocks.bin','wb',9).write(raw); print(len(R),'shapes',len(P),'corners',os.path.getsize('site/blocks.bin')//1024,'KB'); print(np.bincount(k),np.percentile(H/10,[5,50,95,100]))
