"""Mapped flooding -> a water surface the viewer can draw.
The city's maps say where water would stand and give a depth band, not a depth. The surface here is an estimate: along a mapped edge the depth is known
(4 inches at the outer edge of rain flooding, 1 foot where the deeper band begins), so the water level there is the measured ground plus that depth,
and between the edges the level is the smoothest one that fits. High tides don't need guessing: the level is NOAA's measured average higher high tide, interpolated between tide stations, plus the sea level rise the map assumes.
Sandy's level is the ground along the edge of the mapped surge, smoothed over a few kilometers and checked against the tide gauges that recorded it. Edges against a wall or open water say nothing about depth and are left out. Buildings are cut out with their surveyed outlines."""
import sys,os,glob,gzip,json,time; sys.path.insert(0,'bake'); os.environ.setdefault('PYTHONWARNINGS','ignore')
import numpy as np, shapely as sh, pyogrio, planim, warnings; warnings.simplefilter('ignore')
from pyogrio.raw import read
from rasterio.features import rasterize
from affine import Affine
import scipy.sparse as sp
from scipy.sparse.linalg import cg
IN=.0254; FT=planim.FT; PX,PY=planim.PX,planim.PY; N=12000; OUT='site/w'; H='raw/flood/'
S={ # id: (kind, source, layer)
 'r1':('rain','limited',None),'r2':('rain','Moderate_Flood_2_13_inches_per_hr_with_Current',None),'r3':('rain','Moderate_Flood_2_13_per_hr_with_2050',None),'r4':('rain','Extreme_Flood_3_66',None),
 't50':('tide',H+'ht/future_high_tide_sea_level_rise.gdb','future_high_tide_2050'),'t80':('tide',H+'ht/future_high_tide_sea_level_rise.gdb','future_high_tide_2080'),'t100':('tide',H+'ht/future_high_tide_sea_level_rise.gdb','future_high_tide_2100'),
 'sandy':('surge','raw/flood/sandy/sandy.geojson',None)}
RISE={'t50':23,'t80':45,'t100':65,'r3':30,'r4':58} # inches of sea level rise, from each map's own documentation
def sp2model(c): B=np.c_[np.ones(len(c)),c[:,0]-1e6,c[:,1]-2e5]; return np.c_[(c[:,0]+B@PX-912000)*FT,(c[:,1]+B@PY-119000)*FT]
def shapes(k):
    kind,src,layer=S[k]
    if src=='limited': return None
    if src.endswith('.geojson'):
        import json as J; d=J.load(open(src)); g=np.array([sh.from_geojson(J.dumps(f['geometry'])) for f in d['features']]); g=sh.transform(sh.force_2d(g),planim.model); c=np.full(len(g),3)
    else:
        p=src if src.endswith('.gdb') else [x for x in glob.glob('raw/flood/storm/x/**/*.gdb',recursive=True) if src in x][0]; m,_,w,f=read(p,layer=layer or pyogrio.list_layers(p)[0][0]); g=sh.from_wkb(w); crs=str(m['crs'])
        g=sh.transform(sh.force_2d(g),sp2model if '2263' in crs else planim.model if '4326' in crs else (_ for _ in ()).throw(ValueError(crs))); i=[n.lower() for n in m['fields']].index('flooding_category') if kind=='rain' else None; c=np.asarray(f[i]).astype(int) if i is not None else np.full(len(g),3)
    q,ix=sh.get_parts(g,return_index=True); return q,c[ix]
def limited():
    """The tiled copy: a color per depth band, 3.6 m a pixel, read at every 2 m of the model's grid."""
    from PIL import Image; import pyproj
    Z=15; T=pyproj.Transformer.from_crs(2263,3857,always_xy=True); R=20037508.342789244; Y0,X0=12295,9624; M=np.zeros((52*256,53*256),np.uint8)
    for p in glob.glob('raw/flood/limited/z15/*.png'):
        if not os.path.getsize(p): continue
        y,x=map(int,os.path.basename(p)[:-4].split('_')); a=np.asarray(Image.open(p).convert('RGBA')).astype(int); wet=a[...,3]>100
        if not wet.any(): continue
        M[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=np.where(wet,np.where(a[...,:3].sum(-1)>LIMCUT,1,2),0)
    return M,T,R,Z,Y0,X0
LIMCUT=457
def limgrid(M,T,R,Z,Y0,X0,x,y):
    e=x/FT+912000; n=y/FT+119000
    B=np.c_[np.ones(len(e)),e-1e6,n-2e5]; e=e-B@PX; n=n-B@PY; mx,my=T.transform(e,n); s=2**Z*256/(2*R); c=((mx+R)*s-X0*256).astype(int); r=((R-my)*s-Y0*256).astype(int); ok=(r>=0)&(c>=0)&(r<M.shape[0])&(c<M.shape[1]); o=np.zeros(len(e),np.uint8); o[ok]=M[r[ok],c[ok]]; return o
def cover(k):
    """Share of each 4 m cell under water, and its band, from 1 m samples with buildings cut out."""
    G=np.zeros((N,N),np.uint8); C=np.zeros((N,N),np.uint8); BL=np.zeros((N,N),np.uint8); W=2000; F=sh.from_wkb(np.load('work/fp_wkb.npy',allow_pickle=True)); 
    if sh.bounds(F[:1])[0,0]>2e5: F=sh.transform(F,sp2model)
    FT_=sh.STRtree(F); q=shapes(k); tr=sh.STRtree(q[0]) if q else None; L=limited() if not q else None; raw=cut=0
    for bi in range(24):
        for bj in range(24):
            x0,y0=bi*W,bj*W; bx=sh.box(x0,y0,x0+W,y0+W); t=Affine(1,0,x0,0,1,y0)
            if q:
                i=tr.query(bx)
                if not len(i): continue
                a=rasterize([(q[0][j],int(q[1][j])) for j in i[np.argsort(-q[1][i])]] if S[k][0]!='rain' else [(q[0][j],int(q[1][j])) for j in i[np.argsort(-(q[1][i]==3).astype(int),kind='stable')]],out_shape=(W,W),transform=t,fill=0,dtype='uint8')
            else:
                g=np.arange(W//2)*2+1.; X,Y=np.meshgrid(x0+g,y0+g); a=limgrid(*L,X.ravel(),Y.ravel()).reshape(W//2,W//2).repeat(2,0).repeat(2,1)
                if not a.any(): continue
            i=FT_.query(bx); f=rasterize([(F[j],1) for j in i],out_shape=(W,W),transform=t,fill=0,dtype='uint8') if len(i) else np.zeros((W,W),'uint8'); raw+=int((a>0).sum()); cut+=int(((a>0)&(f>0)).sum()); a[f>0]=0
            b=a.reshape(W//4,4,W//4,4).transpose(0,2,1,3).reshape(W//4,W//4,16); s=slice(y0//4,y0//4+W//4),slice(x0//4,x0//4+W//4); G[s]=np.round((b>0).sum(-1)*15.9375); n=[(b==c).sum(-1) for c in (1,2,3)]; C[s]=np.where(G[s]>0,np.argmax(n,0)+1,0); BL[s]=f.reshape(W//4,4,W//4,4).sum((1,3))
    return G,C,BL,raw,cut
def tides():
    """Average higher high tide in metres above NAVD88 on a 500 m grid, from the NOAA stations that publish both."""
    L=[l for l in json.load(open('raw/flood/tides/datums.json')) if l.get('mhhw') is not None]; p=planim.model(np.array([[l['lon'],l['lat']] for l in L])); v=np.array([l['mhhw'] for l in L]); g=np.arange(96)*500+250.; X,Y=np.meshgrid(g,g); d=np.hypot(X[...,None]-p[:,0],Y[...,None]-p[:,1])+1200; w=d**-3.; return (w*v).sum(-1)/w.sum(-1)
def edgefield(w,z,m):
    """Middle value of the ground height along the surge's edge in each kilometre, filled and smoothed."""
    import scipy.ndimage as nd; r,c=w[m]//N//250,w[m]%N//250; q=r*48+c; o=np.argsort(q,kind='stable'); q=q[o]; v=z[m][o]; u,a=np.unique(q,return_index=True); F=np.full((48,48),np.nan)
    for i,s,e in zip(u,a,np.r_[a[1:],len(q)]):
        if e-s>=60: F[i//48,i%48]=np.median(v[s:e])
    has=np.isfinite(F); print('edge kilometres',int(has.sum()),np.round(np.percentile(F[has],[5,25,50,75,95]),2)); A=np.where(has,F,0.); n=nd.gaussian_filter(has.astype(float),2.2,mode='nearest'); f=nd.gaussian_filter(A,2.2,mode='nearest')/np.maximum(n,1e-9); ii=nd.distance_transform_edt(n<.004,return_distances=False,return_indices=True); return nd.zoom(f[ii[0],ii[1]],2,order=1,mode='nearest',grid_mode=True)
def sample(F,x,y):
    u=np.clip(x/500-.5,0,94.999); v=np.clip(y/500-.5,0,94.999); i=u.astype(int); j=v.astype(int); a=u-i; b=v-j; return F[j,i]*(1-a)*(1-b)+F[j,i+1]*a*(1-b)+F[j+1,i]*(1-a)*b+F[j+1,i+1]*a*b
def solve(k,G,C,D,wall,sea):
    kind=S[k][0]; wet=G>=128; ix=np.full(N*N,-1,np.int32); w=np.flatnonzero(wet.ravel()); ix[w]=np.arange(len(w)); n=len(w); d=D.ravel(); c=C.ravel()[w]; r,co=w//N,w%N; g=d[w]; ok=np.isfinite(g)
    rows=[];cols=[]; dg=np.zeros(n); tgt=np.zeros(n); wt=np.zeros(n); lam=.35 if kind=='rain' else .06; wall=wall.ravel(); sea=sea.ravel()
    for dr,dc in ((0,1),(0,-1),(1,0),(-1,0)):
        rr,cc=r+dr,co+dc; ins=(rr>=0)&(cc>=0)&(rr<N)&(cc<N); j=np.where(ins,rr*N+cc,0); m=np.where(ins,ix[j],-1); a=np.flatnonzero(m>=0); rows.append(a); cols.append(m[a]); dg[a]+=1
        # an outer edge that isn't a wall or the shore: the depth there is known
        e=np.flatnonzero((m<0)&ins&ok); e=e[~wall[j[e]]&~sea[j[e]]&np.isfinite(d[j[e]])]; h0=np.where(c[e]==3,0.,4*IN); z=(g[e]+d[j[e]])/2+h0; tgt[e]+=lam*z; wt[e]+=lam
        # where the shallow band meets the deep one, a foot
        e=a[(c[a]==1)&(c[m[a]]==2)]; e=e[ok[e]&ok[m[e]]]; z=(g[e]+g[m[e]])/2+12*IN
        for t in (e,m[e]): np.add.at(tgt,t,lam*z); np.add.at(wt,t,lam)
    F=None; t3=c==3
    if t3.any():
        z=tgt/np.maximum(wt,1e-9); m=(wt>0)&t3; F=tides()+RISE[k]*IN if k in RISE else edgefield(w,z,m); lv=sample(F,co*4+2.,r*4+2.); print(k,'level less ground at the mapped edge, m:',np.round(np.percentile((lv-z)[m],[10,25,50,75,90]),2),flush=True)
        if k=='sandy': q=planim.model(np.array([[-74.01417,40.700554],[-73.7649,40.8103]])); print('sandy at the Battery and Kings Point',np.round(sample(F,q[:,0],q[:,1]),2),'gauges 3.44 3.08',flush=True)
        if t3.all(): return w,lv,g,c,wt>0,F
        dg[t3]+=50; tgt[t3]+=50*lv[t3]
    pr=np.where(c==1,8*IN,np.where(c==2,20*IN,.3)); s=np.where(ok,2e-4 if kind=='rain' else 1e-6,0); A=sp.csr_matrix((np.full(sum(map(len,rows)),-1.,np.float64),(np.concatenate(rows),np.concatenate(cols))),shape=(n,n))+sp.diags(dg+wt+s+1e-9)
    b=tgt+s*np.nan_to_num(g+pr); x0=np.where(ok,g+pr,0.); M=sp.diags(1/(dg+wt+s+1e-9)); x,info=cg(A,b,x0=x0,rtol=1e-5,maxiter=2500 if kind=='rain' else 4000,M=M)
    print(k,'cells',n,'edges with a known depth',int((wt>0).sum()),'solver',info,flush=True); return w,x,g,c,wt>0,F
def drawn(G,C,BL):
    """What the viewer draws: water carried up to each wall, and a step inside it where the building hides it, so no dry gap shows along the wall."""
    op=16-BL.astype(np.int16); D=np.where(op>=4,np.minimum(255,G.astype(np.float32)*16/np.maximum(op,1)),0).round().astype(np.uint8); E=C.copy(); D[(op>=4)&(D==0)]=0; i=np.flatnonzero((op<4).ravel()); i=i[(i>N)&(i<N*N-N-1)]; f=D.ravel(); c=C.ravel(); v=np.stack([f[i+o] for o in (1,-1,N,-N)]); b=v.argmax(0); o=np.array([1,-1,N,-N])[b]; out=f.copy(); out[i]=v.max(0); e=E.ravel().copy(); e[i]=np.where(v.max(0)>0,c[i+o],0); return out.reshape(N,N),e.reshape(N,N)
def seasheet(k,F,x):
    """The level of the raised harbor on a 500 m grid."""
    open(f'{OUT}/{k}/sea.bin','wb').write(gzip.compress(np.round(F*100).astype('<i2').tobytes(),9,mtime=0)); return [round(float(v),2) for v in np.percentile(x,[5,50,95])]
def pack(k,G,C,Z,near):
    [os.remove(p) for p in glob.glob(f'{OUT}/{k}/*-*.bin')]; tot=0; nr=np.pad(near,((0,1),(0,1))); T=[]; g=np.pad(G,((0,1),(0,1))); c=np.pad(C,((0,1),(0,1))); z=np.pad(Z,((0,1),(0,1)))
    for i in range(96):
        for j in range(96):
            s=slice(j*125,j*125+126),slice(i*125,i*125+126); a=g[s]
            if a.max()<100: continue
            q=np.round(z[s]*50).astype(np.int32); has=nr[s]; base=int(q[has].min()); v=np.where(has,q-base,0)
            # carry the last level across dry cells, then keep only the steps between neighbours: small numbers pack well
            f=np.where(has,np.arange(126),0); np.maximum.accumulate(f,1,out=f); v=np.take_along_axis(v,f,1); dv=np.diff(v,axis=1,prepend=0).astype(np.int16).view(np.uint16); h=np.array([0x31465701,base&0xffffffff,126,0],np.uint32).tobytes()
            by=gzip.compress(h+a.tobytes()+c[s].tobytes()+(dv&255).astype(np.uint8).tobytes()+(dv>>8).astype(np.uint8).tobytes(),9,mtime=0); open(f'{OUT}/{k}/{i}-{j}.bin','wb').write(by); tot+=len(by); T.append(i*96+j)
    return T,tot
def main(k):
    t=time.time(); D=np.load('work/dem4b.npy').astype(np.float32); D[D==-32768]=np.nan; D/=100
    os.makedirs(f'{OUT}/{k}',exist_ok=True); G,C,BL,raw,cut=cover(k); print(k,'mapped km2',round(raw/1e6,2),'under buildings',round(cut/max(raw,1),4),round(time.time()-t),'s',flush=True)
    wall=np.load('work/wall4.npy'); sea=np.load('work/sea4.npy'); w,x,g,c,known,F=solve(k,G,C,D,wall,sea); ok=np.isfinite(g); dep=x-g; R={}
    for b,(lo,hi) in {1:(4,12),2:(12,999),3:(0,999)}.items():
        m=ok&(c==b)
        if m.any(): q=dep[m]/IN; R[b]=dict(cells=int(m.sum()),median=round(float(np.median(q)),1),p90=round(float(np.percentile(q,90)),1),within=round(float(((q>=lo-1)&(q<=hi+1)).mean()),3)); print(k,'band',b,R[b],flush=True)
    lev=float(np.median(x[c==3])) if (c==3).any() else 0.; Z=np.zeros(N*N,np.float32); Z[w]=np.where(ok,np.maximum(x,g+.03),x); Z=Z.reshape(N,N)
    # half-wet edge cells take the level beside them so the drawn edge stays flat
    import scipy.ndimage as nd; GD,CD=drawn(G,C,BL); near=nd.binary_dilation(GD>0,np.ones((3,3))); part=near&~(G>=128); ii=nd.distance_transform_edt(~(G>=128),return_distances=False,return_indices=True); Z[part]=Z[ii[0][part],ii[1][part]]; del ii
    T,tot=pack(k,GD,CD,Z,near); sea_=seasheet(k,F,x[c==3]) if F is not None else None
    # the whole city at 16 m: how much is wet, how much is a foot deep or more, how much is tide or surge
    from PIL import Image; f=lambda a:a.reshape(3000,4,3000,4).mean((1,3)); g_=G/255.; cov=f(g_); de=f(g_*(C==2)); ti=f(g_*(C==3)); im=np.stack([cov,de,ti],-1); Image.fromarray((im[::-1]*255).round().astype(np.uint8)).save(f'{OUT}/{k}.webp',lossless=True,quality=100,method=4)
    json.dump(dict(id=k,kind=S[k][0],km2=[round(float(g_[C==b].sum()*16/1e6),2) for b in (1,2,3)],level=round(lev,2),sea=sea_,bands=R,cut=round(cut/max(raw,1),4),tiles=T,mb=round(tot/1e6,2)),open(f'work/flood_{k}.json','w')); print(k,'done',len(T),'tiles',round(tot/1e6,2),'MB; overview',round(os.path.getsize(f'{OUT}/{k}.webp')/1e6,2),'MB; level',round(lev,2),'m',round(time.time()-t),'s',flush=True)
if __name__=='__main__':
    if sys.argv[1]=='masks':
        F=sh.from_wkb(np.load('work/fp_wkb.npy',allow_pickle=True)); F=sh.transform(F,sp2model) if sh.bounds(F[:1])[0,0]>2e5 else F; t=Affine(4,0,0,0,4,0); np.save('work/wall4.npy',rasterize(((f,1) for f in F),out_shape=(N,N),transform=t,fill=0,dtype='uint8',all_touched=True).astype(bool))
        import pickle; hw=sh.from_wkb(pickle.load(open('work/water.pkl','rb'))); s=rasterize(((f,1) for f in hw),out_shape=(N,N),transform=t,fill=0,dtype='uint8',all_touched=True).astype(bool); np.save('work/sea4.npy',s); from PIL import Image; q=rasterize(((f,1) for f in hw),out_shape=(3000,3000),transform=Affine(16,0,0,0,16,0),fill=0,dtype='uint8',all_touched=True); Image.fromarray(q[::-1]*255).convert('RGB').save(OUT+'/sea.webp',lossless=True,quality=100,method=6); print('walls',np.load('work/wall4.npy').mean().round(4),'water',s.mean().round(4))
    elif sys.argv[1]=='index':
        o=[json.load(open(f'work/flood_{k}.json')) for k in S]; [d.pop('bands') for d in o]; json.dump(o,open(OUT+'/index.json','w'),separators=(',',':')); print({d['id']:(d['km2'],d['level'],d['mb']) for d in o})
    else: main(sys.argv[1])
