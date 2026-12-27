"""A page per address -> site/a/i-j.bin and site/a/city.json: how much direct sun reaches the front of each building through the year, and which mapped floods reach its walls.
Sun: a 2 m height map of everything the model builds (roofs over the 2017 laser ground) is scanned outward from a point 1.5 m above the ground and 2.2 m in front of the wall that faces the nearest street. The result is the height of the skyline
every 5 degrees of the compass between the farthest northeast sunrise and northwest sunset; the page lays the sun's path over it. Trees, elevated tracks, sidewalk sheds and New Jersey aren't in it. Floods: the same mapped surfaces the viewer draws, read along every wall. Run after tiles.py, newer.py, residents.py and flood.py."""
import sys,os,glob,gzip,json,time; sys.path.insert(0,'bake'); os.environ.setdefault('PYTHONWARNINGS','ignore')
import numpy as np, shapely as sh, warnings; warnings.simplefilter('ignore')
from multiprocessing import Pool
from rasterio.features import rasterize
from affine import Affine
from numba import njit, prange
from reshape import read
T0=time.time(); lap=lambda *a:print(f'{time.time()-T0:.0f}s',*a,flush=True)
AZ=np.arange(55,306,5); FL=['r1','r2','r3','r4','t50','t80','t100','sandy']; PAD=40; W=(500+2*PAD)//2
def heights(k):
    """highest roof over each 2 m cell of one square and a margin around it, in meters above sea level, and the square's building table"""
    i,j=map(int,k.split('-')); S,m=read(f'site/t/{k}.bin'); g=lambda n:S[n][0] if n in S else None; nr=g('nr'); Z=np.full((W,W),-99.,np.float32)
    if nr is None: return k,None,None
    nr=nr.ravel(); base=g('base').ravel()/20; top=np.zeros(len(nr)); tr=Affine(2,0,-250-PAD,0,2,-250-PAD); cx=-250-PAD+1+2*np.arange(W)
    if g('rn') is not None and len(g('rn')):
        rn=g('rn').ravel(); rk=g('rk'); rz=g('rz').ravel()&65535; v=g('v')*.02; pp=g('pp'); o=np.r_[0,np.cumsum(rn)]; who=np.repeat(np.arange(len(nr)),nr); p=0; r=0; J=[]; sl=[]
        while r<len(rn):
            ring=v[o[r]:o[r+1]]; kd=rk[r]&15; h=[]; q=r+1
            if rk[r]&16: r+=1; continue
            while q<len(rn) and rk[q]&16 and who[q]==who[r]: h.append(v[o[q]:o[q+1]]); q+=1
            b=who[r]; z=rz[r]/100
            if len(ring)>2:
                P=sh.Polygon(ring,[x for x in h if len(x)>2] if not kd else [])
                if kd: sl.append((P,b,kd,ring[0],pp[p])); top[b]=max(top[b],min((pp[p][5]&65535)/100,z+9 if z else 1e9))
                else: J.append((P,base[b]+z)); top[b]=max(top[b],z)
            if kd: p+=1
            r=q
        J.sort(key=lambda a:a[1])
        if J: Z=np.maximum(Z,rasterize(J,out_shape=(W,W),transform=tr,fill=-99,dtype='float32'))
        for P,b,kd,c,q in sl:
            x0,y0,x1,y1=P.bounds; a,b0=[int(max(0,(t+250+PAD)//2)) for t in (x0,y0)]; a1,b1=[int(min(W,(t+250+PAD)//2+1)) for t in (x1,y1)]
            if a1<=a or b1<=b0: continue
            X,Y=np.meshgrid(cx[a:a1],cx[b0:b1]); I=sh.contains_xy(P,X,Y); th=q[0]/1e4; u=(X-c[0])*np.cos(th)+(Y-c[1])*np.sin(th)-q[1]/100; w=-(X-c[0])*np.sin(th)+(Y-c[1])*np.cos(th)-q[2]/100; L=q[3]/100
            F=w if kd==1 else -np.abs(w-L) if kd==2 else -np.maximum(np.abs(w),np.abs(u)-L); z=np.maximum(0,(q[5]&65535)/100+q[4]/1e4*F)+base[b]; Z[b0:b1,a:a1]=np.maximum(Z[b0:b1,a:a1],np.where(I,z,-99))
    mi=g('mi') if g('mi') is not None else g('mi2')
    if mi is not None and len(mi):
        mi=mi.reshape(-1,2)&65535; mv=g('mv'); wh=np.repeat(mi[:,0],mi[:,1]); z=(mv[:,2]&65535)/100; np.maximum.at(top,wh,z); T=mv[:,:2].reshape(-1,3,2)*.02; h=(z+base[wh]).reshape(-1,3); e=T[:,1:]-T[:,:1]; A=np.abs(e[:,0,0]*e[:,1,1]-e[:,0,1]*e[:,1,0]); ok=A>.01
        if ok.any():
            t=T[ok]; q=h[ok].mean(1); s=np.argsort(q); Z=np.maximum(Z,rasterize(zip(sh.polygons(np.concatenate([t,t[:,:1]],1))[s],q[s]),out_shape=(W,W),transform=tr,fill=-99,dtype='float32'))
            C=((T.mean(1)+250+PAD)//2).astype(int); I=((C>=0)&(C<W)).all(1); np.maximum.at(Z,(C[I,1],C[I,0]),h[I].mean(1))
    return k,Z,dict(bin=g('bin'),year=g('year').ravel(),cls=g('cls').ravel(),fl=g('fl').ravel()&65535,fc=g('fc'),src=g('src'),top=top-g('gr').ravel()/20)
@njit(parallel=True,fastmath=True)
def skyline(H,x,y,z,az):
    n=len(x); O=np.zeros((n,len(az)),np.float32)
    for q in prange(n):
        for a in range(len(az)):
            s,c=np.sin(az[a]),np.cos(az[a]); d=1.5; best=0.
            while d<1600:
                i=int((x[q]+s*d)*.5); j=int((y[q]+c*d)*.5)
                if i<0 or j<0 or i>=H.shape[1] or j>=H.shape[0]: break
                t=(H[j,i]-z[q])/d
                if t>best: best=t
                if (460-z[q])/d<best: break   # nothing in the city is tall enough to clear this from farther out
                d+=1.4 if d<60 else 2.5 if d<250 else 5
            O[q,a]=np.degrees(np.arctan(best))
    return O
def sunpath(doy,step=4):
    """the sun over City Hall every few minutes of one day: the viewer's own formula"""
    t=np.arange(0,1440,step)/60; g=2*np.pi/365*(doy-1+(t+5)/24); L=np.radians(40.7128)
    d=.006918-.399912*np.cos(g)+.070257*np.sin(g)-.006758*np.cos(2*g)+.000907*np.sin(2*g)-.002697*np.cos(3*g)+.00148*np.sin(3*g); e=229.18*(.000075+.001868*np.cos(g)-.032077*np.sin(g)-.014615*np.cos(2*g)-.040849*np.sin(2*g))
    h=np.radians((t*60+300+e-4*74.006)/4-180); alt=np.arcsin(np.sin(L)*np.sin(d)+np.cos(L)*np.cos(d)*np.cos(h)); az=np.arctan2(-np.sin(h),np.tan(d)*np.cos(L)-np.sin(L)*np.cos(h)); return np.degrees(az)%360,np.degrees(alt)
def sunmin(Q,doy):
    a,h=sunpath(doy); k=h>.3; j=np.clip(np.round((a[k]-55)/5).astype(int),0,len(AZ)-1); n=np.zeros(len(Q),int)
    for jj,hh in zip(j,h[k]): n+=(Q[:,jj]*1.5<hh)
    return n*4
if __name__=='__main__':
    ks=sorted(os.path.basename(f)[:-4] for f in glob.glob('site/t/*.bin')); D=np.load('work/dem4b.npy').astype(np.float32)/100; D[D<-300]=0
    H=np.repeat(np.repeat(D,2,0),2,1); G=D; tab={}; N=H.shape[0]; lap('ground',H.shape)
    with Pool(8) as p:
        for k,Z,t in p.imap_unordered(heights,ks,16):
            if t is None: continue
            i,j=map(int,k.split('-')); x=i*250-PAD//2; y=j*250-PAD//2; a,b,c,d=max(x,0),min(x+W,N),max(y,0),min(y+W,N); s=H[c:d,a:b]; np.maximum(s,Z[c-y:d-y,a-x:b-x],out=s); tab[k]=t
    lap('roofs over',int((H-np.repeat(np.repeat(D,2,0),2,1)>1.5).sum()*4/1e6),'square km')
    # the wall that faces the nearest street
    FP=np.load('work/fp_model.npy',allow_pickle=True); FP=sh.from_wkb(FP) if isinstance(FP[0],bytes) else FP; ti=np.load('work/btile.npy'); O=np.lexsort((np.arange(len(ti)),ti[:,1],ti[:,0])); u,st,ct=np.unique(ti[O],axis=0,return_index=True,return_counts=True); J={f'{a}-{b}':O[s:s+c] for (a,b),s,c in zip(u,st,ct)}
    K=[];I=[];F=[];lab=0
    for k,t in tab.items():
        ids=J.get(k,[]); L=json.loads(gzip.open(f'site/d/{k}.bin').read())
        for q in range(len(ids)):
            if t['fc'][q]!=1 and L[q][0]: K.append(k); I.append(q); F.append(ids[q])
        X=[q for q in range(len(ids),len(t['bin'])) if L[q][0]]
        if X:   # towers newer.py added stand only in the square's file
            S,_=read(f'site/t/{k}.bin'); a,b=map(int,k.split('-')); o=np.r_[0,np.cumsum(S['rn'][0].ravel())]; w=np.repeat(np.arange(len(t['bin'])),S['nr'][0].ravel()); V=S['v'][0]*.02+[a*500+250,b*500+250]
            for q in X:
                R=[sh.Polygon(V[o[r]:o[r+1]]).buffer(0) for r in np.flatnonzero(w==q) if o[r+1]-o[r]>2]
                if R: K.append(k); I.append(q); F.append(-1); FP=np.append(FP,sh.union_all(R)) if False else FP; tab[k].setdefault('geo',{})[q]=sh.union_all(R)
    geo=np.array([FP[f] if f>=0 else tab[k]['geo'][q] for k,q,f in zip(K,I,F)],object); K=np.array(K); I=np.array(I); n=len(K); lap(n,'buildings with an address,',int(sum(f<0 for f in F)),'of them added towers')
    P,w=sh.get_parts(geo,return_index=True); P=sh.orient_polygons(sh.simplify(P,.7)) if hasattr(sh,'orient_polygons') else sh.normalize(sh.simplify(P,.7)); R=sh.get_exterior_ring(P); c,ri=sh.get_coordinates(R,return_index=True); same=ri[1:]==ri[:-1]; A=c[:-1][same]; B=c[1:][same]; e=w[ri[:-1][same]]; d=B-A; l=np.hypot(*d.T)
    ar=np.zeros(len(P)); np.add.at(ar,ri[:-1][same],A[:,0]*B[:,1]-A[:,1]*B[:,0]); sg=np.sign(ar[ri[:-1][same]]); ok=l>1.5; A,B,e,d,l,sg=[q[ok] for q in (A,B,e,d,l,sg)]; out=np.c_[d[:,1],-d[:,0]]/l[:,None]*sg[:,None]; mid=(A+B)/2
    import doors; lap('walls',len(mid))
    best=np.zeros(len(mid),np.float32)
    for a in range(0,len(mid),200000):
        Q=mid[a:a+200000]; o_=out[a:a+200000]; r,i=doors.tree.query(Q,k=10,distance_upper_bound=60,workers=-1); hit=i<len(doors.C); i=np.where(hit,i,0); v=Q[:,None]-doors.C[i]; lat=np.abs((v*doors.RT[i]).sum(2)); al=np.abs((v*doors.D[i]).sum(2)); face=-(v*o_[:,None]).sum(2)/np.maximum(np.hypot(v[...,0],v[...,1]),.1)
        best[a:a+200000]=np.where(hit,lat+2*al+np.where(face<.6,50,0),1e3).min(1)-np.minimum(l[a:a+200000],10)*.4
    s=np.lexsort((best,e)); e2=e[s]; f=np.r_[True,e2[1:]!=e2[:-1]]; fr=np.full(n,-1); fr[e2[f]]=s[f]; keep=fr>=0; cost=np.where(keep,best[fr],1e3); lap('front walls',int(keep.sum()),'near a street',round(float((cost<45).mean()),4))
    fx=mid[fr]+out[fr]*2.2; 
    for _ in range(6):   # a point that lands on a neighboring roof moves farther out
        i=np.clip((fx//2).astype(int),0,N-1); g=G[i[:,1]//2,i[:,0]//2]; bad=H[i[:,1],i[:,0]]-g>1.2; fx[bad]+=out[fr][bad]*.8
    lap('blocked spots',int(bad.sum())); i=np.clip((fx//2).astype(int),0,N-1); z=G[i[:,1]//2,i[:,0]//2]+1.5; good=keep&~bad
    np.savez('work/address_pts.npz',k=K,i=I,x=fx,z=z,good=good)
    sky=skyline(H,fx[:,0],fx[:,1],z.astype(np.float64),np.radians(AZ.astype(float))); q=np.clip(np.round(sky/1.5),0,60).astype(np.uint8); q[~good]=0; lap('skylines',np.percentile(sky,[5,25,50,75,95]).round(1)); del H
    city=dict(az=[55,5,len(AZ)],alt=1.5,n=int(good.sum()),pct={})
    for name,day in (('jun',172),('dec',355)): m=sunmin(q[good],day); city['pct'][name]=[int(x) for x in np.percentile(m,np.arange(0,101,2))]; lap(name,'median minutes',np.median(m),'none',round(float((m==0).mean()),3))
    # floods along every wall: the surfaces the viewer draws
    m=np.maximum(1,np.ceil(l/4).astype(int)); w=np.repeat(np.arange(len(l)),m); u=(np.arange(len(w))-np.repeat(np.r_[0,np.cumsum(m)[:-1]],m)+.5)/m[w]; X=A[w]+(B-A)[w]*u[:,None]+out[w]*2.5; who=e[w]; band=np.zeros((n,8),np.uint8); deep=np.zeros((n,8),np.float32); GX=np.clip((X//4).astype(int),0,len(G)-1); gz=G[GX[:,1],GX[:,0]]; TI=((X-2)//500).astype(int); tk=TI[:,0]*1000+TI[:,1]; so=np.argsort(tk,kind='stable'); uk,us,uc=np.unique(tk[so],return_index=True,return_counts=True)
    for f,name in enumerate(FL):
        for kk,s0,c0 in zip(uk,us,uc):
            p=f'site/w/{name}/{kk//1000}-{kk%1000}.bin'
            if not os.path.exists(p): continue
            b=gzip.open(p).read(); h=np.frombuffer(b,np.uint32,4); M=126*126; cov=np.frombuffer(b,np.uint8,M,16).reshape(126,126).astype(float); cat=np.frombuffer(b,np.uint8,M,16+M).reshape(126,126); dv=(np.frombuffer(b,np.uint8,M,16+2*M).astype(np.uint16)|np.frombuffer(b,np.uint8,M,16+3*M).astype(np.uint16)<<8).view(np.int16).reshape(126,126); zz=(np.cumsum(dv,1)+np.int32(np.uint32(h[1])))/50
            r=so[s0:s0+c0]; uv=np.clip((X[r]-2-TI[r]*500)/4,0,124.999); a=uv.astype(int); t=uv-a; cv=np.zeros(len(r)); sw=np.zeros(len(r)); sz=np.zeros(len(r)); bb=np.zeros(len(r)); bd=np.zeros(len(r),int)
            for dx in (0,1):
                for dy in (0,1):
                    wt=np.abs(1-dx-t[:,0])*np.abs(1-dy-t[:,1]); C=cat[a[:,1]+dy,a[:,0]+dx]; co=cov[a[:,1]+dy,a[:,0]+dx]*wt; cv+=co; on=C>0; sw+=wt*on; sz+=wt*on*zz[a[:,1]+dy,a[:,0]+dx]; mx=on&(co>bb); bb=np.where(mx,co,bb); bd=np.where(mx,C,bd)
            wet=(cv>=127)&(sw>0); 
            if wet.any(): np.maximum.at(band[:,f],who[r[wet]],bd[wet]); np.maximum.at(deep[:,f],who[r[wet]],(sz[wet]/sw[wet]-gz[r[wet]]))
        lap(name,'buildings touched',int((band[:,f]>0).sum()))
    city['wet']={k:int((band[:,f]>0).sum()) for f,k in enumerate(FL)}; city['all']=n
    os.makedirs('site/a',exist_ok=True); [os.remove(p) for p in glob.glob('site/a/*.bin')]; tot=0; s=np.lexsort((I,K)); ks_,b0,cn=np.unique(K[s],return_index=True,return_counts=True); dd=np.clip(np.round(deep[:,2:]*10),0,255).astype(np.uint8)
    for k,a,c in zip(ks_,b0,cn):
        r=s[a:a+c]; t=tab[k]; i=I[r]; o=np.array([int(x) for x in k.split('-')])*500; xy=np.round((fx[r]-o)*10).astype(np.int16)
        by=np.array([c],np.uint32).tobytes()+t['bin'][i].astype(np.uint32).tobytes()+i.astype(np.uint16).tobytes()+t['year'][i].astype(np.uint16).tobytes()+np.clip(np.round(t['top'][i]*10),0,65535).astype(np.uint16).tobytes()+t['fl'][i].astype(np.uint16).tobytes()+(t['cls'][i]&65535).astype(np.uint16).tobytes()+xy[:,0].tobytes()+xy[:,1].tobytes()+good[r].astype(np.uint8).tobytes()+t['src'][i].tobytes()+band[r].T.tobytes()+dd[r].T.tobytes()+q[r].T.tobytes()
        z_=gzip.compress(by,9,mtime=0); open(f'site/a/{k}.bin','wb').write(z_); tot+=len(z_)
    json.dump(city,open('site/a/city.json','w'),separators=(',',':')); lap(len(ks_),'files',round(tot/1e6,1),'MB',city['pct'],city['wet'])
