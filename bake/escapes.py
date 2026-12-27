"""Fire escapes -> work/escapes.npz. A building has one if a city housing inspector's violation mentions it (data.cityofnewyork.us/d/wvxf-dwi5), leaving out violations for not having one.
Other apartment buildings get one when at least 35% of buildings of the same class, floors and era have such a violation. That share runs low, since many buildings with one were never cited.
The violation often says front or rear. Where along the wall each stands, and how many, follow the width of the wall."""
import sys; sys.path.insert(0,'bake'); import numpy as np,shapely as sh,pandas as pd,json,pickle,collections
L=lambda f:{int(r['bin']) for r in json.load(open(f'raw/escapes/{f}.json')) if r.get('bin') and int(r['bin'])%1000000}
Y,FR,RE=L('yes'),L('front'),L('rear'); A=pd.read_pickle('work/attrs.pkl'); G=sh.make_valid(sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True))); BT=sh.STRtree(G)
A['c']=A.cls.astype(str).str[:1]; A['fl']=pd.to_numeric(A.floors,errors='coerce').fillna(0).round().astype(int); y=pd.to_numeric(A.year,errors='coerce').fillna(0); A['e']=np.digitize(y,[1,1902,1917,1930,1948,1969]); A['fe']=A.bin.isin(Y); m=A.main==True
sub=np.where(A.c=='C',A.cls.astype(str).str[:2],A.c); A['k']=[f'{a}|{min(b,13)}|{c}' for a,b,c in zip(sub,A.fl,A.e)]; g=A[m].groupby('k').fe.agg(['mean','size']); good=set(g.index[(g['mean']>=.35)&(g['size']>=20)]); est=m&A.k.isin(good)&A.c.isin(list('CDS'))&(A.fl.between(3,7))&~A.fe; has=(m&A.fe&(A.fl.between(2,14)))|est; S=np.flatnonzero(has); print('cited',int((m&A.fe).sum()),'estimated',int(est.sum()),'groups',len(good)); print(A[has].groupby('c').size().to_dict(),'newest estimated',int(y[est].max()))
C=np.load('work/city.npz'); br=C['br']; ro=np.r_[0,np.cumsum(C['rn'].astype(np.int64))]; xyz=C['xy']; lo=C['lo']; gz=C['gz']; rh=C['rh']; rz=C['rz']; M=pickle.load(open('work/city_mesh.pkl','rb')); DEM=np.load('work/dem4b.npy',mmap_mode='r')
def ground(x,y):
    u=np.clip(np.asarray(x)/4-.5,0,11998.9); v=np.clip(np.asarray(y)/4-.5,0,11998.9); i=u.astype(int); j=v.astype(int); a=u-i; c=v-j; Z=lambda r,s:DEM[r,s].astype(float)/100; return Z(j,i)*(1-a)*(1-c)+Z(j,i+1)*a*(1-c)+Z(j+1,i)*(1-a)*c+Z(j+1,i+1)*a*c
if __name__=='__main__':
    F=[]
    for o in S: # the walls that reach the ground, joined where they run straight
        R=[]; top0=(A.grz.iat[o] if np.isfinite(A.grz.iat[o]) else 0)*30.48
        if o in M or br[o]==br[o+1]:
            c=sh.get_coordinates(sh.get_exterior_ring(sh.get_parts(G[o])[0])) if not sh.is_empty(G[o]) else []
            if len(c)<4: continue
            c=c if sh.is_ccw(sh.linearrings(c)) else c[::-1]; R.append((c[:-1],np.ones(len(c)-1,bool),top0,True))
        else:
            for r in range(br[o],br[o+1]):
                X=xyz[ro[r]:ro[r+1]]/500.; l=lo[ro[r]:ro[r+1]]
                if len(X)>2: R.append((X,(l==-888888)|((l!=-999999)&(l<=gz[o]+2)),rz[r],(((X[:,0]*np.roll(X[:,1],-1)-np.roll(X[:,0],-1)*X[:,1]).sum())>0)!=bool(rh[r])))
        for X,low,top,out in R:
            n=len(X); run=None
            def flush():
                if run and np.hypot(*(X[run[1]]-X[run[0]]))>3.4: q=(X[run[0]],X[run[1]]); q=q if out else q[::-1]; F.append((o,*q[0],*q[1],top))
            for v in range(n):
                if not low[v]: flush(); run=None; continue
                w=(v+1)%n; g_=X[w]-X[v]; lg=np.hypot(*g_)
                if run:
                    d=X[run[1]]-X[run[0]]; ld=np.hypot(*d)
                    if run[1]==v and lg>1e-6 and (d@g_)/(ld*lg+1e-9)>.985: run[1]=w; continue
                    flush()
                run=[v,w] if lg>1e-6 else None
            flush()
    F=np.array(F,float); O=F[:,0].astype(int); a=F[:,1:3]; b=F[:,3:5]; W=np.hypot(*(b-a).T); u=(b-a)/W[:,None]; no=np.c_[u[:,1],-u[:,0]]; k_,w_,f_,q_=pickle.load(open('work/pl_roadbed.pkl','rb')); RB=sh.make_valid(sh.from_wkb(w_)[np.isin(q_,[350000,350010])]); RT=sh.STRtree(RB); print('walls',len(F))
    def first(tree,geo,a,z,own=None):
        ln=sh.linestrings(np.stack([a,z],1)); i,j=tree.query(ln,predicate='intersects')
        if own is not None: q=own[i]!=j; i,j=i[q],j[q]
        d=sh.distance(sh.points(a[i]),sh.intersection(ln[i],geo[j])); o=np.full(len(a),np.inf); np.minimum.at(o,i,d); return o
    p=a+(b-a)*.5+no*.3; road=first(RT,RB,p,p+no*45); wall=first(BT,G,p,p+no*45,O); own=sh.contains(G[O],sh.points(p+no*.5)); face=(road<wall)&~own; clear=(wall>2.2)&~own; P=[]; by=collections.defaultdict(list); lost=collections.Counter()
    for i in range(len(F)): by[O[i]].append(i)
    for o in S:
        I=np.array(by.get(o,[]),int); bn=int(A.bin.iat[o]); fl=int(A.fl.iat[o]); st=[i for i in I if face[i]]
        if not len(I): lost['no wall']+=1; continue
        if st: r=min(road[i] for i in st); st=[i for i in st if road[i]<=r+7]
        use=[]
        if st and (bn in FR or bn not in RE): st.sort(key=lambda i:-W[i]); use=[st[0]]+[i for i in st[1:3] if W[i]>12]
        if bn in RE or not st:
            f=no[st[0]] if st else None; q=[i for i in I if clear[i] and not face[i] and (f is None or no[i]@f<-.8)]; q.sort(key=lambda i:-W[i]); use+=q[:1]
        if not use: lost['no clear wall']+=1; continue
        for i in use:
            c=(a[i]+b[i])/2; z=float(ground(*(c+no[i]*.5))); H=F[i,5]/100-z; H=H if np.isfinite(H) else 0.; n=min(fl,int(round(H/2.75)))
            if H<5.4 or n<2: lost['wall too low']+=1; continue
            fh=min(H/n,4.); bays=max(1,int(W[i]//2.9)); bw=W[i]/bays; w=min(max(2.3,2*bw-.7),4.6,W[i]-.5) if bays>1 else min(2.6,W[i]-.5); N=1 if W[i]<10 else min(7,int(round(W[i]/9.5)))
            for s in range(N):
                t=(s+.5)/N*bays; t=(round(t) if bays>1 else .5)*bw; t=min(max(t,w/2+.2),W[i]-w/2-.2); q=a[i]+u[i]*t+no[i]*.02; P.append((*q,z,np.arctan2(no[i][1],no[i][0]),n,fh,w,1 if bn in Y else 0,bn))
    P=np.array(P); np.savez('work/escapes.npz',p=P); print(len(P),'fire escapes on',len(np.unique(P[:,8])),'buildings; cited',len(np.unique(P[P[:,7]==1,8])),'; left out',dict(lost))
