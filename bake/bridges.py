"""Bridges, viaducts and elevated lines. Outline from the city's planimetric survey; deck height from the 2017 laser scan (low percentile of readings
inside the outline, so traffic, trains and overhead steel don't lift it). Towers, cables and piers of bridges over tidal water: the laser points themselves."""
import numpy as np, pandas as pd, shapely, glob, os, sys, pickle, time, json, io
from multiprocessing import Pool
from rasterio.features import rasterize; from rasterio.transform import from_origin
import mapbox_earcut as ec; from scipy.spatial import cKDTree
sys.path.insert(0,'bake'); T=500.
def load():
    d=pd.read_pickle('work/ln_transstruct.pkl'); d=d[d.feat_code.isin([2300,2320,2330,2340,2350])].reset_index(drop=True); g=shapely.from_wkb(d.wkb.values); g=np.array([shapely.make_valid(x) for x in g],object); return d,shapely.simplify(g,.05)
def init():
    global D,G,tree,LT,LB
    D,G=load(); tree=shapely.STRtree(G); LB=[]
    for f in sorted(glob.glob('work/lidar/*.npz')): c=[int(v) for v in os.path.basename(f)[:-4].split('_')]; LB.append(f)
    m=json.load(open('work/lidar_idx.json')); LT=(shapely.STRtree([shapely.box(a,b,a+w,b+w) for _,a,b,w in m]),[x[0] for x in m])
def cutgrid(p,c):
    """split a polygon along a c-metre grid so the deck can bend"""
    x0,y0,x1,y1=p.bounds; out=[]
    for i in range(int(np.floor(x0/c)),int(np.floor(x1/c))+1):
        s=shapely.clip_by_rect(p,i*c,y0-1,i*c+c,y1+1)
        if s.is_empty: continue
        for j in range(int(np.floor(y0/c)),int(np.floor(y1/c))+1):
            q=shapely.clip_by_rect(s,x0-1,j*c,x1+1,j*c+c)
            out+= [r for r in shapely.get_parts(shapely.get_parts(q)) if r.geom_type=='Polygon' and r.area>.05] if not q.is_empty else []
    return out
def lowest(p):
    from dem_check import at
    c=np.array(p.exterior.coords if p.geom_type=='Polygon' else p.convex_hull.exterior.coords); return max(float(np.nanpercentile(at(c[:,0],c[:,1]),60)),0.)
def span(p,Z,ox,oy,st):
    """Where the scan missed a stretch of a long straight deck (over open water, mostly), carry the deck across
    on a smooth curve that leaves each side at the slope measured there. Returns the grid and what is still missing."""
    n=np.isnan(Z); r=np.asarray(shapely.minimum_rotated_rectangle(p).exterior.coords); e=np.diff(r[:3],axis=0); w=np.hypot(*e.T); L,B=w.max(),w.min()
    if L<150 or B>L/7: return Z,n
    u=e[w.argmax()]/L; c=np.array(p.centroid.coords[0]); yy,xx=np.mgrid[:Z.shape[0],:Z.shape[1]]; S=(xx*st+ox-c[0])*u[0]+(yy*st+oy-c[1])*u[1]; V=(xx*st+ox-c[0])*-u[1]+(yy*st+oy-c[1])*u[0]
    s=np.sort(S[~n]); g=np.flatnonzero(np.diff(s)>40)
    for k in g:
        a,b=s[k],s[k+1]; q=[]
        for lo,hi,x in ((a-90,a,a),(b,b+90,b)):
            m=~n&(S>=lo)&(S<=hi)
            if m.sum()<20: q=None; break
            f=np.polyfit(S[m]-x,Z[m],1); keep=np.abs(np.polyval(f,S[m]-x)-Z[m])<1.2; f=np.polyfit((S[m]-x)[keep],Z[m][keep],1); q.append((f[1],np.clip(f[0],-.05,.05)))
        if q is None: continue
        m=np.isnan(Z)&(S>a-14)&(S<b+14)&(np.abs(V)<B/2+12); t=np.clip((S[m]-a)/(b-a),0,1); h=b-a; (z0,d0),(z1,d1)=q; Z[m]=(2*t**3-3*t**2+1)*z0+(t**3-2*t**2+t)*h*d0+(3*t**2-2*t**3)*z1+(t**3-t**2)*h*d1
    return Z,np.isnan(Z)
def deck(i):
    p=G[i]; b=np.array(p.bounds); m=12; ox,oy=np.floor(b[:2])-m; W=int(b[2]-ox)+m+1; H=int(b[3]-oy)+m+1; S=np.full((H,W),np.nan,np.float32)
    for k in LT[0].query(shapely.box(ox,oy,ox+W,oy+H)):
        z=np.load(LT[1][k]); a,c,w=z['o']; w=int(w); s=z['dsm'][::-1]; x0,y0=int(a-ox),int(c-oy); X0,Y0=max(x0,0),max(y0,0); X1,Y1=min(x0+w,W),min(y0+w,H)
        if X1<=X0 or Y1<=Y0: continue
        q=s[Y0-y0:Y1-y0,X0-x0:X1-x0]; v=np.where(q==-32768,np.nan,q/50.); S[Y0:Y1,X0:X1]=np.fmax(S[Y0:Y1,X0:X1],v)
    R=rasterize([(shapely.buffer(p,-.6),1)],out_shape=(H,W),transform=from_origin(ox,oy+H,1,1),fill=0,dtype='uint8')[::-1].astype(bool) if not shapely.buffer(p,-.6).is_empty else np.zeros((H,W),bool)
    S[~R]=np.nan; S[S>250]=np.nan   # aircraft and birds
    from dem_check import at
    if np.isfinite(S).any():   # open water seen where the 2022 deck was not yet built in 2017
        yy,xx=np.nonzero(S<2.2); S[yy[w_:=at(xx+ox+.5,yy+oy+.5)<-.9],xx[w_]]=np.nan
    if D.feat_code[i]!=2300 or D.name[i]=='NO NAME': S[S>lowest(p)+40]=np.nan   # neighbouring towers
    ok=np.isfinite(S)
    if ok.sum()<6: return i,None
    # coarse node grid of deck height: 35th percentile in an 11 m window every 4 m, holes filled, lightly smoothed
    st=4; gy,gx=np.mgrid[0:H:st,0:W:st]; Z=np.full(gy.shape,np.nan); P=np.pad(S,6,constant_values=np.nan)
    for a in range(gy.shape[0]):
        rows=P[a*st:a*st+13]; 
        for c in range(gy.shape[1]):
            w=rows[:,c*st:c*st+13]; w=w[np.isfinite(w)]
            if len(w)>=6: Z[a,c]=np.percentile(w,35)
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    # ground seen where a span in the 2022 outline was not standing in 2017: a node at grade beside deck 8 m higher
    yy,xx=np.nonzero(np.isfinite(Z))
    if len(yy)>8 and p.area>2000:
        zz=Z[yy,xx]; gr=at(xx*4.+ox,yy*4.+oy); K=cKDTree(np.c_[xx,yy]*4.); hi=np.array([np.percentile(zz[a],85) for a in K.query_ball_point(np.c_[xx,yy]*4.,36)]); lowp=(zz<np.maximum(gr,0)+2.2)&(hi>zz+8); Z[yy[lowp],xx[lowp]]=np.nan
    # towers fill the outline where they stand: drop nodes far from the deck level within 60 m, refill from neighbours
    for lim in (6,3):
        yy,xx=np.nonzero(np.isfinite(Z)); zz=Z[yy,xx]
        if len(zz)<8: break
        K=cKDTree(np.c_[xx,yy]*4.); nb=K.query_ball_point(np.c_[xx,yy]*4.,60); md=np.array([np.percentile(zz[a],40) for a in nb]); bad=(zz-md>lim)|(zz-md<-lim*2); Z[yy[bad],xx[bad]]=np.nan
    n=np.isnan(Z)
    if n.all(): return i,None
    Z,n=span(p,Z,ox,oy,st)
    idx=distance_transform_edt(n,return_distances=False,return_indices=True); Zf=Z[tuple(idx)]; w=(~n).astype(float); sg=1.6
    Zs=gaussian_filter(np.where(n,0,Z),sg)/np.maximum(gaussian_filter(w,sg),1e-6); Zs=np.where(gaussian_filter(w,sg)>.02,Zs,Zf)
    # a deck can't climb faster than 9 percent: anything standing above that envelope is steel, a tower or a lorry
    from scipy.ndimage import median_filter
    if min(Zs.shape)>0:
        Zs=np.minimum(Zs,median_filter(Zs,size=5,mode='nearest')+.35); r=range(-14,15)
        Zs=np.min([np.pad(Zs,14,mode='edge')[14+dy:14+dy+Zs.shape[0],14+dx:14+dx+Zs.shape[1]]+np.hypot(dx,dy)*st*.09 for dx in r for dy in r if dx*dx+dy*dy<=210],axis=0)
    def h(x,y):
        u=np.clip((x-ox)/st,0,Zs.shape[1]-1.001);v=np.clip((y-oy)/st,0,Zs.shape[0]-1.001);a=u.astype(int);c=v.astype(int);a=np.minimum(a,Zs.shape[1]-2) if Zs.shape[1]>1 else a*0;c=np.minimum(c,Zs.shape[0]-2) if Zs.shape[0]>1 else c*0;f=u-a;g=v-c;A=np.minimum(a+1,Zs.shape[1]-1);C=np.minimum(c+1,Zs.shape[0]-1); return Zs[c,a]*(1-f)*(1-g)+Zs[c,A]*f*(1-g)+Zs[C,a]*(1-f)*g+Zs[C,A]*f*g
    out={}
    for lod,cell in ((0,10.),(1,40.)):
        q=p if lod==0 else shapely.simplify(p,.8); q=shapely.make_valid(q); bd=q.boundary; shapely.prepare(bd); T_=[]
        for r in cutgrid(q,cell):
            rings=[np.asarray(e.coords)[:-1] for e in (r.exterior,*r.interiors)]; v=np.concatenate(rings); e=np.cumsum([len(a) for a in rings]); t=ec.triangulate_float64(v,e.astype(np.uint32)).reshape(-1,3)
            on=[]; s=0
            for a in rings:
                nx=np.roll(a,-1,0); mid=(a+nx)/2; ob=shapely.dwithin(bd,shapely.points(mid),.02); n=len(a); on+= [(s+j,s+(j+1)%n) for j in np.flatnonzero(ob)]; s+=n
            T_.append((np.c_[v,h(v[:,0],v[:,1])],t,np.array(on,int).reshape(-1,2),r.centroid.x,r.centroid.y))
        out[lod]=T_
    return i,(out,float(np.nanmedian(Z)),(ox,oy,st,Zs.astype(np.float32)))
if __name__=='__main__' and len(sys.argv)>1:   # re-measure named rows only
    out=pickle.load(open('work/decks.pkl','rb')); t=time.time()
    with Pool(6,init) as p:
        for i,r in p.imap_unordered(deck,map(int,sys.argv[1:])): out[i]=r
    print('re-measured',len(sys.argv)-1,round(time.time()-t))
    pickle.dump(out,open('work/decks.pkl','wb'))
elif __name__=='__main__':
    t=time.time(); m=[]
    for f in glob.glob('work/lidar/*.npz'): m.append((f,*np.load(f)['o'].tolist()))
    json.dump(m,open('work/lidar_idx.json','w')); d,g=load(); o=np.argsort(-shapely.area(g)); out=[None]*len(d); bad=0
    with Pool(8,init) as p:
        for i,r in p.imap_unordered(deck,o): out[i]=r; bad+=r is None
    pickle.dump(out,open('work/decks.pkl','wb')); print('decks',len(d),'no laser reading',bad,'near tris',sum(len(t[1]) for r in out if r for t in r[0][0]),'far tris',sum(len(t[1]) for r in out if r for t in r[0][1]),round(time.time()-t))
