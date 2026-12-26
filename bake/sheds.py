"""Active sidewalk sheds -> site/sheds.bin. Which buildings have one comes from the city's permits, by way of Josh Greenman's sidewalk shed tracker (raw/sheds/sheds.json).
A permit names the building and nothing more: only about 1 in 100 gives a length and none is mapped. So the position is worked out here. A shed is drawn along every wall
that looks straight across a sidewalk at a street, with no other building in between, up to 3 metres deep and stopping 18 inches short of the curb."""
import sys; sys.path.insert(0,'bake'); import json,pickle,gzip,struct,datetime as dt,collections, numpy as np, pandas as pd, shapely as sh, planim
FAR,DEEP,GAP=18.,3.,.46; J=json.load(open('raw/sheds/sheds.json')); want={int(j['bin']):j for j in J}
m=pd.read_pickle('work/master.pkl'); b=m['bin'].fillna(0).astype(np.int64).values; F=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)) if False else None
raw=np.load('work/fp_model.npy',allow_pickle=True); G=sh.from_wkb(raw) if isinstance(raw[0],(bytes,bytearray)) else raw; print(len(G),len(b),sh.bounds(G[:1]))
pick=np.flatnonzero(np.isin(b,list(want))); miss=[k for k in want if k not in set(b[pick].tolist())]; print('permits for',len(want),'buildings; on the map',len(set(b[pick].tolist())),'with no outline',len(miss))
k,w,f,q=pickle.load(open('work/pl_roadbed.pkl','rb')); R=sh.make_valid(sh.from_wkb(w)[np.isin(q,[350000,350010])]); RT=sh.STRtree(R); BT=sh.STRtree(G); D=np.load('work/dem4b.npy',mmap_mode='r')
def ground(x,y):
    u=np.clip(np.asarray(x)/4-.5,0,11998.9); v=np.clip(np.asarray(y)/4-.5,0,11998.9); i=u.astype(int); j=v.astype(int); a=u-i; c=v-j; Z=lambda r,s:D[r,s].astype(float)/100; return Z(j,i)*(1-a)*(1-c)+Z(j,i+1)*a*(1-c)+Z(j+1,i)*(1-a)*c+Z(j+1,i+1)*a*c
# walls: outline with small jogs smoothed away, cut into steps of about 1.5 m
P=[];Q=[];N=[];O=[];E=[];L=[];edges=[]
for o in pick:
    g=sh.simplify(sh.buffer(sh.buffer(G[o],.9,join_style='mitre'),-.9,join_style='mitre'),.45)
    for p in sh.get_parts(g):
        if p.is_empty or p.area<12: continue
        c=sh.get_coordinates(sh.get_exterior_ring(p))[::1]; c=c if sh.is_ccw(sh.get_exterior_ring(p)) else c[::-1]; n=len(c)-1; e0=len(edges)
        for i in range(n):
            d=c[i+1]-c[i]; l=np.hypot(*d); edges.append((o,c[i],c[i+1],l,e0,n)); s=max(1,int(round(l/1.5))); t=(np.arange(s)+.5)/s; u=d/max(l,1e-9); P.append(c[i]+d*t[:,None]); N.append(np.tile([u[1],-u[0]],(s,1))); O.append(np.full(s,o)); E.append(np.full(s,len(edges)-1))
P=np.concatenate(P);N=np.concatenate(N);O=np.concatenate(O);E=np.concatenate(E); print('wall steps',len(P))
def first(tree,geo,a,z,own=None):
    ln=sh.linestrings(np.stack([a,z],1)); i,j=tree.query(ln,predicate='intersects'); 
    if own is not None: k=own[i]!=j; i,j=i[k],j[k]
    d=sh.distance(sh.points(a[i]),sh.intersection(ln[i],geo[j])); o=np.full(len(a),np.inf); np.minimum.at(o,i,d); return o
def look(reach,sel):
    a=P[sel]+N[sel]*.35; z=P[sel]+N[sel]*reach; r=first(RT,R,a,z)+.35; h=first(BT,G,a,z,O[sel])+.35; return np.where(r<h,r,np.inf)
road=look(FAR,np.arange(len(P))); ok=np.isfinite(road)&(road>=1.2+GAP); has=set(O[ok].tolist()); left=np.array([o for o in pick if o not in has]); print('buildings with a wall on a street',len(has),'without',len(left))
# set back from the street: the one side that faces it most squarely
sel=np.flatnonzero(np.isin(O,left)); r2=look(80.,sel); far=np.full(len(P),np.inf); far[sel]=r2; back=0
for o in left:
    s=np.flatnonzero((O==o)&np.isfinite(far)); 
    if not len(s): continue
    e,n=np.unique(E[s],return_counts=True); near=np.array([np.median(far[s][E[s]==q]) for q in e]); best=e[np.argmin(near-n*1.5*.5)]; t=s[E[s]==best]; ok[t]=True; road[t]=99; back+=1
print('set back, drawn on one side',back,'not drawn',len(left)-back)
# runs of steps -> bays of up to 24 feet
V=[]; tot=0; per=collections.Counter()
for e in np.unique(E[ok]):
    o,a,z,l,e0,n=edges[e]; s=np.flatnonzero(E==e) if False else np.arange(np.searchsorted(E,e),np.searchsorted(E,e,side='right')); k=ok[s]; w_=np.where(k,np.minimum(DEEP,road[s]-GAP),0); u=(z-a)/max(l,1e-9); no=np.array([u[1],-u[0]]); st=l/len(s); i=0
    while i<len(s):
        if not k[i]: i+=1; continue
        j=i
        while j<len(s) and k[j]: j+=1
        s0,s1=i*st,j*st; i=j
        dep=float(np.percentile(w_[round(s0/st):round(s1/st)],20))
        if dep<1.2 or s1-s0<1.4: continue
        end=s1>=l-.01
        if end: # carry the roof round an outside corner onto the next street wall
            nx=e0+(e-e0+1)%n; x=np.searchsorted(E,nx); 
            if x<len(E) and E[x]==nx and ok[x]:
                q=edges[nx]; v=(q[2]-q[1])/max(q[3],1e-9); 
                if u[0]*v[1]-u[1]*v[0]>.5: s1+=min(DEEP,road[x]-GAP)
        m_=max(1,int(np.ceil((s1-s0)/7.3))); c=np.linspace(s0,s1,m_+1); tot+=s1-s0
        for y in range(m_):
            A=a+u*c[y]; B=a+u*c[y+1]; mid=(A+B)/2+no*dep/2; V.append((b[o],A[0],A[1],B[0],B[1],dep,float(ground(*mid)),(y==0)|(y==m_-1)<<1)); per[int(b[o])]+=1
V=np.array(V,dtype=float); order=np.argsort(V[:,0],kind='stable'); V=V[order]; ub,ix=np.unique(V[:,0].astype(np.int64),return_inverse=True); day=lambda s:(dt.date.fromisoformat(s)-dt.date(2000,1,1)).days
h=json.dumps(dict(n=len(V),b=len(ub),asof=dt.date.fromtimestamp(__import__('os').path.getmtime('raw/sheds/sheds.json')).isoformat())).encode(); h+=b' '*(-len(h)%4)
o=struct.pack('<I',len(h))+h+ub.astype('<u4').tobytes()+np.array([[day(want[int(x)]['first']),day(want[int(x)]['exp'])] for x in ub],'<i4').T.tobytes()+ix.astype('<i4').tobytes()+np.round(V[:,1:5]*50).astype('<i4').T.tobytes()+np.round(V[:,5]*100).astype('<i4').tobytes()+np.round(V[:,6]*100).astype('<i4').tobytes()+V[:,7].astype('<i4').tobytes()
open('site/sheds.bin','wb').write(gzip.compress(o,9,mtime=0)); print('buildings drawn',len(ub),'bays',len(V),'miles',round(tot/1609.344,1),'median length ft',round(float(np.median(list(per.values())))*7.3/.3048),'MB',round(len(gzip.compress(o))/1e6,2))
json.dump(dict(permits=len(want),nomap=len(miss),drawn=len(ub),back=back,miles=round(tot/1609.344)),open('work/sheds.json','w'))
