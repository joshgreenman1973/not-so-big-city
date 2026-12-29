"""The Manhattan Bridge Arch and Colonnade at Canal Street and the Bowery, and the stretch of road through it that neither the ground survey nor the bridge outlines cover.
Position, widths and heights are read off the 2017 laser scan. The size of the opening and the 31-foot columns are from the Landmarks Preservation Commission's report, LP-0899. Carving is simplified.
Usage: canalarch.py points (fetches the scan here), shape (after monuments.py; then onetile.py 764338, far.py, pack_misc.py), road (last, on the finished map square), name (after labels.py and attributes.py)."""
import sys; sys.path.insert(0,'bake'); import pickle,numpy as np,shapely as sh,solids as so
ID=764338; FT=.3048; C=np.array([22434.42,24652.44]); A=np.radians(23.1); U=np.array([np.cos(A),np.sin(A)]); V=np.array([-U[1],U[0]]); G=19.45; STONE=4; PTS='work/shapes/canalarch.npy'
at_=lambda x,y:C+U*x+V*y
W1=[(22419.2,24649.7),(22412.2,24654.2),(22406.7,24659.4),(22402.2,24664.8),(22398.6,24671.8)]; W2=[(22447.5,24661.5),(22448.5,24668.8),(22448.8,24678),(22447.6,24685),(22445.3,24692.4)]
def smooth(L):
    from scipy.interpolate import CubicSpline
    L=np.array(L); t=np.r_[0,np.cumsum(np.hypot(*np.diff(L,axis=0).T))]; f=CubicSpline(t,L); return sh.LineString(f(np.linspace(0,t[-1],22)))
def build(fp):
    T=[]; b=lambda x,y,L,W,z0,z1:T.append((so.box(at_(x,y),U,L,W,z0,z1),STONE)); w=36*FT; top=G+40*FT; sp=top-w/2
    a=np.linspace(0,np.pi,25); hole=sh.Polygon([(-w/2,-1.),*[(-w/2*np.cos(t),sp-G+w/2*np.sin(t)) for t in a],(w/2,-1.)]); T.append((so.slab(sh.box(-12.1,-.6,12.1,18.3).difference(hole),(*C,G),U,9.8),STONE))
    ring=sh.LineString([(-w/2*np.cos(t)*1.0,sp-G+w/2*np.sin(t)) for t in a]).buffer(.75,cap_style=2).difference(hole); T.append((so.slab(ring,(*C,G),U,10.3),STONE))
    for s in (-1,1):
        m=s*(12.1+w/2)/2; L=12.1-w/2; b(m,0,L+.1,10.9,G-.8,G+1.); b(m,0,L+.05,10.3,G+1.,23.5); b(m,0,L+.1,10.7,23.5,23.9)
        for f in (-1,1):
            q=lambda h,d,z:np.array([[*at_(m+x,f*(4.8+y)),z] for x,y in ((-h,0),(h,0),(h,d),(-h,d))])[::f]
            T.append((so.loft([q(1.5,.75,23.9),q(1.35,.7,25.),q(.75,.5,34.2),q(.1,.3,35.1)]),STONE))   # the engaged obelisks
        T.append((so.lathe(at_(m,4.9),[(2.3,G-.5),(2.3,23.9),(1.9,24.1),(1.75,26.5),(1.2,28.2),(.55,29.4),(.1,30.)],12),STONE))   # the winged figures, as plain masses
        x=s*14.7; b(x,2.,5.3,4.6,G-.8,20.4); b(x,2.,4.9,4.,20.4,30.35); b(x,2.,5.5,4.8,31.4,32.); b(x,2.,4.9,4.1,30.35,33.7)
        l=smooth(W1 if s<0 else W2); n=l.length; T.append((so.prism(l.buffer(2.1,cap_style=2),G-1.8,20.4),STONE)); T.append((so.prism(l.buffer(1.65,cap_style=2),30.35,31.5,True),STONE)); T.append((so.prism(l.buffer(2.05,cap_style=2),31.5,32.,True),STONE)); T+=[(so.prism(g,32.,33.7),STONE) for g in sh.get_parts(l.buffer(1.7,cap_style=2)-l.buffer(1.35,cap_style=2))]
        mid=at_(0,18.)
        def spot(d,o):
            p=np.array(l.interpolate(d).coords[0]); r=np.array(l.interpolate(min(d+.3,n)).coords[0])-np.array(l.interpolate(max(d-.3,0)).coords[0]); r/=np.hypot(*r); k=np.array([-r[1],r[0]]); k=k if k@(mid-p)>0 else -k; return p+k*o,r
        for d in np.linspace(2.6,n-4.2,6):
            c,r=spot(d,1.); T.append((so.box(c,r,1.35,1.35,20.4,20.9),STONE)); T.append((so.lathe(c,[(.56,20.9),(.56,24.),(.47,29.9),(.66,30.1),(.66,30.36)],14),STONE)); c,r=spot(d,-1.); T.append((so.box(c,r,1.25,1.2,20.4,30.36),STONE))
        c,r=spot(n-1.5,0); T.append((so.box(c,r,2.6,3.3,20.4,30.36),STONE))
    for f in (-1,1): b(0,f*5.1,1.5,.9,top-.2,top+1.9)
    b(0,0,24.5,10.2,35.4,35.8); b(0,0,25.2,10.9,37.3,37.9); b(0,0,26.8,12.1,37.9,38.6); b(0,0,24.3,9.8,38.6,39.7)
    P=sh.box(-12.1,-4.9,12.1,4.9); P=P-P.buffer(-.8,join_style=2); T.append((np.concatenate([so.prism(P,39.7,41.)]).reshape(-1,3)@np.array([[*U,0],[*V,0],[0,0,1.]])+[*C,0],STONE)); T[-1]=(T[-1][0].reshape(-1,3,3),STONE)
    return T,dict(top=41.-G,far=(8,False),mat=None)
def points(): import subprocess; subprocess.run([sys.executable,'bake/scanspot.py','22340','24570','22520','24740',PTS],check=True)
def road():
    import bridges,mapbox_earcut as ec,os,shutil
    from scipy.spatial import cKDTree; from reshape import read,write; from dem_check import at
    P=np.load(PTS); P=P[np.isin(P[:,3],(2,17))]; K=cKDTree(P[:,:2]); D,g=bridges.load(); near=sh.box(22340,24570,22520,24740); dk=sh.union_all([sh.intersection(x,near) for x in g[sh.STRtree(g).query(near,'intersects')]])
    def z(X):
        o=np.full(len(X),np.nan)
        for i,k in enumerate(K.query_ball_point(X,1.6)):
            if len(k)>4: o[i]=np.quantile(P[k,2],.8)   # high enough to stay on the road where its edge drops to the street
        return o
    loc=lambda x0,y0,x1,y1:sh.Polygon([at_(x,y) for x,y in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))]); R=sh.union_all([loc(-5.4,-6,5.4,9),loc(-26,-85,27,-4.6)]); R=sh.difference(R,sh.buffer(dk,-.15)); R=sh.union_all([q for q in sh.get_parts(R) if q.geom_type=='Polygon' and q.area>4])
    cells=[]; b=R.bounds
    for x in np.arange(np.floor(b[0]/2)*2,b[2],2):
        for y in np.arange(np.floor(b[1]/2)*2,b[3],2):
            q=sh.intersection(R,sh.box(x,y,x+2,y+2))
            for r in sh.get_parts(q):
                if r.geom_type!='Polygon' or r.area<.05: continue
                h=z(np.array([r.centroid.coords[0]]))[0]; gz=float(at(*np.array(r.centroid.coords[0])[:,None])[0])
                v_=(np.array(r.centroid.coords[0])-C)@V; e_=abs((np.array(r.centroid.coords[0])-C)@U)
                if (np.isfinite(h) and 18.6<h<21.2 and h>gz-.25) or (v_>-16 and e_<16): cells.append(r)
    S0=sh.difference(sh.buffer(sh.buffer(sh.buffer(sh.union_all([*cells,sh.intersection(dk,sh.buffer(sh.union_all(cells),8))]),2.5,join_style=2),-4.5,join_style=2),2.,join_style=2),dk); S0=sh.buffer(sh.buffer(S0,-.4),.45,join_style=2); S0=max(sh.get_parts(S0),key=lambda q:q.area).simplify(.25)
    cells=[]; b=S0.bounds; good=[(p,h) for x in np.arange(b[0],b[2],2) for y in np.arange(b[1],b[3],2) for p in [np.array([x,y])] for h in [z(p[None])[0]] if np.isfinite(h) and 18.8<h<21.]; N=cKDTree([p for p,_ in good]); nh=np.array([h for _,h in good])
    for x in np.arange(np.floor(b[0]/4)*4,b[2],4):
        for y in np.arange(np.floor(b[1]/4)*4,b[3],4): cells+=[q for q in sh.get_parts(sh.intersection(S0,sh.box(x,y,x+4,y+4))) if q.geom_type=='Polygon' and q.area>.02]
    level=lambda X:np.median(nh[N.query(X,k=5)[1]],axis=1)
    print('road added',round(S0.area),'square meters'); f='site/t/44-49.bin'; k='work/canalarch_44-49.bin'; S,m=read(f)
    if not os.path.exists(k): shutil.copy(f,k)      # the square as it was, whose road pieces every run starts from
    O,_=read(k); S.update({q:O[q] for q in ('sv','si','se')}); ox,oy=22250.,24750.; v=S['sv'][0].reshape(-1,3).astype(float); X=np.c_[v[:,0]/50+ox,v[:,1]/50+oy]; d=np.hypot(*(X-C).T); h=z(X); dz=h-v[:,2]/100; w=(d<55)&np.isfinite(dz)&(abs(dz)<.8); v[w,2]+=np.clip((55-d[w])/15,0,1)*dz[w]*100; print('road corners moved to the scan',int(w.sum()),'largest',abs(dz[w]).max().round(2))
    si,se=[S['si'][0].reshape(-1,3)],[S['se'][0].reshape(-1,2)]; vs=[v]; n=len(v)
    for r in cells:
        r=sh.geometry.polygon.orient(r); X=np.array(r.exterior.coords)[:-1]; h=level(X)+.05; t=np.asarray(ec.triangulate_float64(X,np.array([len(X)],np.uint32))).reshape(-1,3); vs.append(np.c_[(X-[ox,oy])*50,h*100]); si.append(t+n)
        for i in range(len(X)):
            j=(i+1)%len(X); e=(X[i]+X[j])/2
            if S0.exterior.distance(sh.Point(e))<.12 if S0.geom_type=='Polygon' else S0.boundary.distance(sh.Point(e))<.12: se.append(np.array([[n+i,n+j]]))
        n+=len(X)
    S['sv']=(np.round(np.concatenate(vs)).astype(int),3); S['si']=(np.concatenate(si),3); S['se']=(np.concatenate(se),2); write(f,S,m); print('corners',len(v),'->',n); lanes(z)
def lanes(z):
    "the lanes over it follow the same heights, and two paths beneath lose a bump where they touched its edge"
    import json,gzip,os,shutil
    f,k='site/roads/11_12.bin','work/canalarch_roads.bin'
    if not os.path.exists(k): shutil.copy(f,k)
    d=json.loads(gzip.open(k).read()); n=0
    for p in d['paths']:
        a=13+p[12]*6; q=np.array(p[a:],float).reshape(-1,3); X=q[:,:2]/10; w=np.hypot(*(X-C).T)
        if not (w<55).any(): continue
        h=z(X); dz=h-q[:,2]/10; m=(w<55)&np.isfinite(dz)&(abs(dz)<1.6)&(q[:,2]>184); q[m,2]+=dz[m]*10; n+=int(m.sum())
        if p[0] in (26916,32764):
            for i in range(1,len(q)-1):
                if w[i]<55 and q[i,2]>max(q[i-1,2],q[i+1,2])+20: q[i,2]=(q[i-1,2]+q[i+1,2])/2; n+=1
        p[a:]=np.rint(q).astype(int).ravel().tolist()
    open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':')).encode(),6,mtime=0)); print('lane points',n)
def name():
    "the city's building file leaves it unnamed on Forsyth Street, so its card, the search and the floating names get the landmark's own name"
    import json,gzip
    N='Manhattan Bridge Arch and Colonnade'; B=1087221; x,y=22433,24652; rd=lambda f:json.loads(gzip.open(f).read()); wr=lambda f,d:open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0))
    from reshape import read
    j=int(np.flatnonzero(read('site/t/44-49.bin')[0]['bin'][0].ravel()==B)[0]); f='site/d/44-49.bin'; d=rd(f); r=list(d[j]); r+=[None]*(5-len(r)); r[1]=N; r[3]=r[3] if r[3] and str(r[3])!='nan' else 'Carrère & Hastings'; r[4]=r[4] if r[4] and str(r[4])!='nan' else 'Beaux-Arts'; d[j]=r; wr(f,d); print(r)
    f='site/search/names.bin'; d=[q for q in rd(f) if q[3]!=B]+[[N,x,y,B,71,'FORSYTH STREET']]; wr(f,d); f='site/labels.json'; L=[q for q in json.load(open(f)) if q[0]!=N]+[[N,x,y,42,'l',19,'Manhattan',[x,y,B,71]]]; L.sort(key=lambda o:-o[5]); json.dump(L,open(f,'w'),separators=(',',':'),ensure_ascii=False)
if __name__=='__main__':
    a=sys.argv[1]
    if a=='name': name(); sys.exit()
    if a=='points': points()
    elif a=='road': road()
    else:
        O=pickle.load(open('work/shapes/monuments.pkl','rb')); fp=None; T,i=build(fp); i.pop('mat'); O[ID]=dict(T=T,info=i,how='laser'); pickle.dump(O,open('work/shapes/monuments.pkl','wb')); print(ID,'triangles',sum(len(t) for t,_ in T))
