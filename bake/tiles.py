"""Pack the city into 500 m tiles for the browser. Geometry rounded to 2 cm across, 1 cm up; ground to 5 cm. See METHODOLOGY.md for the format."""
import numpy as np, pandas as pd, json, gzip, os, sys, pickle, shapely, time, mapbox_earcut as ec
from multiprocessing import Pool
sys.path.insert(0,'bake'); from dem_check import at, D
CITY=shapely.from_wkb(open('work/city.wkb','rb').read()); CITYP=shapely.from_wkb(open('work/city.wkb','rb').read()); shapely.prepare(CITYP)
T=500.; OUT='site/t'; KN=['flat','lean','gable','hip']
# recorded construction years that can't be right: a permit years later, or a building the records call older than its own street (from the year-built map)
BADYEAR=[1023728,1025451,1090495,4003487,3329438,1043902,1028714,1082634,1000811,1016046,1085493,1022577,1043853,1035406,1023455,1085588,1081693,1085695,3000250,3392981,1087080,1013572]
def use(A):
    """1 house, 2 apartments, 3 offices, 4 stores and workplaces, 5 hotels and hospitals, 6 schools and public buildings, 0 garages and sheds. Condominiums that hold only businesses count as what they are; worker.js repeats that rule"""
    c=A.cls.fillna('').astype(str).values; f=np.array([x[:1] for x in c]); u=np.full(len(c),4,np.uint8); u[np.isin(f,['A','B'])]=1; u[np.isin(f,['C','D','R','S','N',''])]=2; u[f=='O']=3; u[np.isin(f,['H','I'])]=5; u[np.isin(f,['W','Y','M','P','J'])]=6; fl=np.nan_to_num(pd.to_numeric(A.floors,errors='coerce').to_numpy(float)); u[np.isin(c,['RK','RG','RW','RS','RC','R5','RI'])]=4; u[(c=='RB')|(np.isin(c,['RC','R5','RI'])&(fl>=7))]=3; u[np.isin(c,['RH','RA'])]=5; u[(A.feature_code.values==5110)|(f=='G')]=0; return u
def decks():
    "bridge decks, without the few the city's files map entirely outside the city, such as the Atlantic Beach Bridge"
    for r in pickle.load(open('work/decks.pkl','rb')):
        if r and len(r[0][0]):
            v=np.concatenate([q[0][:,:2] for q in r[0][0]])
            if shapely.contains_xy(CITY,v[:,0],v[:,1]).mean()>.02: yield r
def deckrows(dk,x0,y0):
    V_=[];I_=[];E_=[];s_=0
    for v,t_,e_ in dk: V_.append(np.c_[(v[:,:2]-[x0,y0])*50,v[:,2]*100]);I_.append(t_+s_);E_.append(e_+s_);s_+=len(v)
    return dict(sv=(np.round(np.concatenate(V_)).astype(int),3),si=(np.concatenate(I_).ravel(),3),se=(np.concatenate(E_).ravel(),2))
def enc(a,stride=1):
    """delta along each column, zigzag, split low/high bytes: shrinks well and decodes in one pass"""
    a=np.asarray(a).astype(np.int32).reshape(-1,stride); d=np.diff(a,axis=0,prepend=0).ravel(); d=((d+32768)&65535)-32768; z=((d<<1)^(d>>31))&0xFFFF; z=z.astype(np.uint16); return np.r_[(z&255).astype(np.uint8),(z>>8).astype(np.uint8)].tobytes()
class Pack:
    def __init__(s): s.h={}; s.b=[]; s.o=0
    def add(s,n,a,stride=0):
        a=np.asarray(a)
        if stride: raw=enc(a,stride); e=[s.o,a.size,'d',stride]
        else: raw=a.tobytes(); e=[s.o,a.size,{'uint8':'B','int8':'b','uint32':'I'}[a.dtype.name],1]
        s.h[n]=e; pad=(-len(raw))%4; s.b.append(raw+b'\0'*pad); s.o+=len(raw)+pad
    def out(s,p,**meta):
        h=json.dumps(dict(s=s.h,**meta),separators=(',',':')).encode(); h+=b' '*((-len(h))%4); b=np.uint32(len(h)).tobytes()+h+b''.join(s.b); z=gzip.compress(b,9,mtime=0); open(p,'wb').write(z); return len(z)
def planez(p,x,y):
    ct,st=np.cos(p[1]),np.sin(p[1]); u=x*ct+y*st-p[2]; v=-x*st+y*ct-p[3]; k=int(p[0])
    f=v if k==1 else -np.abs(v-p[6]) if k==2 else -np.maximum(np.abs(v),np.abs(u)-p[6]) if k==3 else 0*u
    return p[7]+p[8]*f
def init():
    global C,ro,F,A,M,cl,tr,PL,US,PO
    PO=pickle.load(open('work/pools.pkl','rb'))   # buildings mapped on top of an open-air pool
    C={k:v for k,v in np.load('work/city.npz').items()}; ro=np.r_[0,np.cumsum(C['rn'].astype(np.int64))]; F=np.load('work/roof_fit.npy'); F[(F[:,17]>480)|(F[:,7]>480),0]=-1  # the 2017 scan has stray points near 600 m over central Queens; no roof is higher than 473 m
    A=pd.read_pickle('work/attrs.pkl'); M=pickle.load(open('work/city_mesh.pkl','rb')); cl={c:i for i,c in enumerate(json.load(open('work/classes.json')))}; US=use(A); A['year']=np.where(np.isin(A.bin.values,BADYEAR),0,A.year.values)
    A={c:A[c].values for c in ('bin','year','cls','floors','units','mat','tanks','src','height_roof','ground_elevation','feature_code','addr','matname','arch','style','ldate','hd','lname','name','bbl','area_ft','main','construction_year')}
def building(i):
    """-> dict of rings with final heights. Decides, tier by tier, whether survey or laser sets the roof."""
    a,b=C['br'][i],C['br'][i+1]; src=C['src'][i]; yr=A['construction_year'][i]; gz=C['gz'][i]/100.
    laser_ok=src!=1 or (np.isfinite(yr) and yr<=2016)
    R=[];chk=[]
    if i in PO['cut']:   # a new building whose outline includes its pool: keep the building, open up the pool
        X=np.asarray(shapely.from_wkb(PO['cut'][i]).exterior.coords)[:-1]; z=C['rz'][a]/100.; R.append(dict(X=X,z=z,zz=np.full(len(X),z),hole=0,lo=np.full(len(X),-888888),k=0,p=None,fl=0)); b=a
    if i in PO['gone']: b=a
    for r in range(a,b):
        X=C['xy'][ro[r]:ro[r+1]]/500.; z=C['rz'][r]/100.; hole=C['rh'][r]; lo=C['lo'][ro[r]:ro[r+1]]; f=F[r]; k=0; fl=0; p=None
        nexthole=r+1<b and C['rh'][r+1]
        if not hole and laser_ok and np.isfinite(f[0]) and f[0]>=0:
            lv,sh,n=f[17],f[18],f[16]
            if f[0]==0:
                if n>=12 and np.isfinite(z): chk.append((z-lv,ro[r+1]-ro[r],n))
                # laser is newer: where one level clearly dominates and disagrees by more than 0.75 m, it wins
                if (not np.isfinite(z)) or (sh>=.5 and n>=20 and abs(z-lv)>.75) or (src==1 and sh>=.35 and n>=12 and abs(z-lv)>.4): 
                    if lv>gz+1.8: z=float(lv); fl|=1
            elif not nexthole:
                q=planez(f,X[:,0]-X[0,0],X[:,1]-X[0,1]); 
                if q.min()>gz+.8 and q.max()<max(z,gz)+9: p=f; k=int(f[0]); fl|=1; np.isfinite(z) and chk.append((z-(q.min()+q.max())/2,1,n))
        if not np.isfinite(z): z=gz+3 if np.isfinite(gz) else 3.
        zz=np.full(len(X),z) if p is None else planez(p,X[:,0]-X[0,0],X[:,1]-X[0,1]); 
        R.append(dict(X=X,z=z,zz=zz,hole=int(hole),lo=lo,k=k,p=p,fl=fl))
    # holes follow their tier's height
    last=None
    for q in R:
        if q['hole'] and last is not None and last['fl']: q['z']=last['z'];q['zz']=np.full(len(q['X']),last['z']);q['fl']=last['fl']
        elif not q['hole']: last=q
    changed=any(q['fl'] for q in R)
    xs=np.concatenate([q['X'] for q in R]) if R else np.zeros((0,2)); g=at(xs[:,0],xs[:,1]) if len(xs) else np.array([np.nan]); gm=np.nanmin(g) if np.isfinite(g).any() else np.nan
    base=np.nanmin([gz if np.isfinite(gz) else np.nan,gm]) if np.isfinite(gz) or np.isfinite(gm) else 0.; base=float(base)-.25
    grade=float(np.nanmedian(g)) if np.isfinite(g).any() else (gz if np.isfinite(gz) else 0.)
    if changed and len(R)>1:
        E={}
        for j,q in enumerate(R):
            key=(q['X']*500).round().astype(np.int64); n=len(key)
            for v in range(n): A_,B_=tuple(key[v]),tuple(key[(v+1)%n]); E.setdefault((A_,B_) if A_<B_ else (B_,A_),[]).append(j)
        for j,q in enumerate(R):
            key=(q['X']*500).round().astype(np.int64); n=len(key); L=np.zeros(n)
            for v in range(n):
                A_,B_=tuple(key[v]),tuple(key[(v+1)%n]); o=[x for x in E[(A_,B_) if A_<B_ else (B_,A_)] if x!=j]
                if not o: L[v]=0 if q['lo'][v]!=-999999 else -1
                else:
                    zo=min(R[x]['zz'].min() for x in o); L[v]=(zo-base if max(q['zz'][v],q['zz'][(v+1)%n])>zo+.02 else -1)
                    if L[v]==0: L[v]=.01
            q['L']=L
    else:
        g0=C['gz'][i]
        for q in R:
            lo=q['lo'].astype(float); q['L']=np.where(lo==-999999,-1,np.where((lo==-888888)|(lo<=g0+2),0,lo/100-base))
    return R,base,grade,chk
def clipcells(x0,y0,c,n):
    """terrain cells on the city line: mask of whole cells, and exact triangles for the cut ones"""
    b=shapely.box(x0,y0,x0+c*n,y0+c*n)
    if CITYP.contains(b): return None
    if not CITYP.intersects(b): return np.zeros(n*n,np.uint8),np.zeros((0,2))
    ix,iy=np.meshgrid(np.arange(n),np.arange(n)); q=shapely.box(x0+ix.ravel()*c,y0+iy.ravel()*c,x0+(ix.ravel()+1)*c,y0+(iy.ravel()+1)*c); full=shapely.contains(CITYP,q); cut=shapely.intersects(CITYP,q)&~full; V=[]
    for g in shapely.intersection(CITY,q[cut]):
        for r in shapely.get_parts(g):
            if r.geom_type!='Polygon' or r.area<.05: continue
            v=np.concatenate([np.asarray(e.coords)[:-1] for e in (r.exterior,*r.interiors)]); e=np.cumsum([len(a.coords)-1 for a in (r.exterior,*r.interiors)]).astype(np.uint32); V.append(v[ec.triangulate_float64(v,e)])
    return full.astype(np.uint8),(np.concatenate(V)-[x0,y0] if V else np.zeros((0,2)))
def surface(h,wat):
    """ground or water surface, and water depth. Tidal water stands at 0 (NAVD88); ponds keep their surveyed surface"""
    t=wat&(h<.6); return np.where(t,0.,h),np.where(t,np.clip(-h,.1,60),np.where(wat,1.2,0))
def tile(a):
    ti,tj,ids,gr,trees,pts,wat,dk=a; far=[]; x0=(ti+.5)*T; y0=(tj+.5)*T; P=Pack(); st=dict(b=len(ids),pitched=0,laser=0,icons=0,checked=0); B=[];V=[];K=[];Z=[];N=[];LO=[];PP=[];det=[]; err=[]
    mesh=[];mo=[]
    for n,i in enumerate(ids):
        R,base,grade,chk=building(i); e=127
        if i in M:
            mm=M[i]; g=at(mm[:,0]/500.,mm[:,1]/500.); base=float(np.nanmin(np.r_[g,C['gz'][i]/100]))-.25; mo.append((n,len(mm))); mesh.append(np.c_[(mm[:,0]/500.-x0)*50,(mm[:,1]/500.-y0)*50,mm[:,2]-base*100]); R=[]; st['icons']+=1; grade=float(np.nanmedian(g)) if np.isfinite(g).any() else base+.25
        if chk: w=np.array(chk); o=np.argsort(w[:,0]); cw=np.cumsum(w[o,2]); d=w[o,0][np.searchsorted(cw,cw[-1]/2)]; e=int(np.clip(round(d*20),-126,126)); st['checked']+=1; err.append(d)
        for q in R:
            V.append(np.round((q['X']-[x0,y0])*50)); N.append(len(q['X'])); K.append(q['k']|(16 if q['hole'] else 0)|(32 if q['fl'] else 0)); Z.append(np.clip(round((q['z']-base)*100),0,65000)); LO.append(np.where(q['L']<0,65535,np.clip(np.round(q['L']*100),0,65000)))
            if q['k']: p=q['p']; PP.append([round(((p[1]+np.pi)%(2*np.pi)-np.pi)*1e4),round(p[2]*100),round(p[3]*100),round(p[6]*100),round(p[8]*1e4),round((p[7]-base)*100)])
        kk=[q['k'] for q in R]; ev=2 if any(kk) else 1 if any(q['fl'] for q in R) else 0
        st['pitched']+=ev==2; st['laser']+=ev==1; src=C['src'][i]
        big=[(np.asarray(shapely.simplify(shapely.LinearRing(q['X']),.5).coords)[:-1],q['zz'].mean()-base,max(0,q['L'][q['L']>=0].min()-.3) if (q['L']>=0).any() else 0,q['hole']) for q in R if len(q['X'])>2 and (not q['hole'] or shapely.Polygon(q['X']).area>60)] if R and (max(q['zz'].max() for q in R)-base>28 or A['area_ft'][i]>27000) else None
        if R: w_=np.array([abs(shapely.Polygon(q['X']).area) for q in R if not q['hole']]); z_=np.array([q['zz'].mean()-base for q in R if not q['hole']]); o_=np.argsort(z_); c_=np.cumsum(w_[o_]); top=float(z_[o_][np.searchsorted(c_,c_[-1]*.5)]) if len(z_) else 3.
        else: top=0.
        far.append((i,base,top,int(ev),e,big))
        B.append([int(A['bin'][i]),round(base*20),A['year'][i],cl.get(A['cls'][i],0),min(round(float(A['floors'][i])*10),65000),A['mat'][i],int(src)|(ev<<2)|(int(bool(A['main'][i]))<<4),A['tanks'][i],e,len(R),{2100:0,5110:1}.get(int(A['feature_code'][i] or 0),2),round((grade-base)*20),int(US[i])])
        s=lambda v:None if v is None or (isinstance(v,float) and np.isnan(v)) or v!=v else v
        nm=s(A['lname'][i]) or s(A['name'][i]); x=[s(A['addr'][i]) if A['main'][i] or not s(A['addr'][i]) else s(A['addr'][i]),nm,s(A['matname'][i]),s(A['arch'][i]),s(A['style'][i]),s(A['ldate'][i]),s(A['hd'][i]),int(A['bbl'][i]),int(A['units'][i])]; det.append(x)
    if B:
        B=np.array(B,dtype=np.int64); P.add('bin',B[:,0].astype(np.uint32)); 
        for c,n in ((1,'base'),(2,'year'),(3,'cls'),(4,'fl'),(9,'nr')): P.add(n,B[:,c],1)
        for c,n in ((5,'mat'),(6,'src'),(7,'tank'),(10,'fc'),(12,'us')): P.add(n,B[:,c].astype(np.uint8))
        P.add('err',B[:,8].astype(np.int8)); P.add('gr',B[:,11],1)
        if N: P.add('rn',np.array(N),1); P.add('rk',np.array(K,np.uint8)); P.add('rz',np.array(Z),1); P.add('v',np.concatenate(V),2); P.add('lo',np.concatenate(LO),1)
        if PP: P.add('pp',np.array(PP),6)
        if mesh: P.add('mi',np.array([x for t in mo for x in t]),2) if max(c for _,c in mo)<65000 else P.add('mi2',np.array([x for t in mo for x in t],np.uint32)); P.add('mv',np.round(np.concatenate(mesh)),3)
    k=np.arange(126)*4.; gx,gy=np.meshgrid(ti*T+k,tj*T+k); h=at(gx.ravel(),gy.ravel()).reshape(126,126)
    if np.isfinite(h).any():
        h=np.where(np.isfinite(h),h,np.nanmean(h)); sf,dp=surface(h,wat); P.add('dem',np.round(sf*20),126); 
        if wat.any(): P.add('dep',np.round(dp*20),126)
        cc=clipcells(x0-T/2,y0-T/2,4.,125)
        if cc: P.add('tm',cc[0]); P.add('tv',np.round(cc[1]*50),2)
    if dk:
        [P.add(k_,v_,s_) for k_,(v_,s_) in deckrows(dk,x0,y0).items()]
    if gr: 
        cls,rn,hv,vv=gr; P.add('gc',np.array(cls,np.uint8)); P.add('gn',np.array(rn),1); P.add('gh',np.array(hv,np.uint8)); P.add('gv',np.round((np.concatenate(vv)-[x0,y0])*50),2)
    if trees is not None and len(trees):
        o=np.lexsort((trees[:,0],trees[:,1]//25)); t=trees[o]; P.add('tx',np.round((t[:,:2]-[x0,y0])*20),2); P.add('th',np.clip(np.round(t[:,2]*5),0,255).astype(np.uint8)); P.add('tr',np.clip(np.round(t[:,3]*10),0,255).astype(np.uint8)); P.add('ts',(t[:,4].astype(int)|(t[:,5].astype(int)<<2)).astype(np.uint8)); P.add('tp',t[:,6].astype(np.uint8)); P.add('td',t[:,7].astype(np.uint8))
    if pts is not None and len(pts): P.add('px',np.round((pts[:,:2]-[x0,y0])*50),2); P.add('pk',pts[:,2].astype(np.uint8)); P.add('pa',np.round(pts[:,3]),1)
    if not P.h: return None
    sz=P.out(f'{OUT}/{ti}-{tj}.bin'); ds=0
    if len(det): z=gzip.compress(json.dumps(det,separators=(',',':')).encode(),9,mtime=0); open(f'site/d/{ti}-{tj}.bin','wb').write(z); ds=len(z)
    return ti,tj,sz,ds,st,np.array(err,np.float32),far
if __name__=='__main__':
    t=time.time(); os.makedirs(OUT,exist_ok=True); os.makedirs('site/d',exist_ok=True); A0=pd.read_pickle('work/attrs.pkl'); json.dump(['']+sorted(c for c in A0.cls.unique() if c),open('work/classes.json','w'))
    fp=shapely.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); ce=shapely.centroid(fp); bx=np.floor(shapely.get_x(ce)/T).astype(int); by=np.floor(shapely.get_y(ce)/T).astype(int); np.save('work/btile.npy',np.c_[bx,by]); J={}
    for i,(a,b) in enumerate(zip(bx,by)): J.setdefault((a,b),[]).append(i)
    G=pickle.load(open('work/ground_tiles.pkl','rb')); tz=np.load('work/trees.npz'); TR={}; ta=np.c_[tz['x'],tz['y'],tz['h'],tz['r'],tz['src'],tz['con'],tz['sp'],tz['dbh']]; ta=ta[np.hypot(ta[:,0]-35115.25,ta[:,1]-28116.42)>30]; k=(np.floor(ta[:,0]/T)*1000+np.floor(ta[:,1]/T)).astype(int); o=np.argsort(k); u,s=np.unique(k[o],return_index=True); 
    for a,b,c in zip(u,s,np.r_[s[1:],len(o)]): TR[(a//1000,a%1000)]=ta[o[b:c]]
    pt=np.load('work/points.npy'); PT={}; k=(np.floor(pt[:,0]/T)*1000+np.floor(pt[:,1]/T)).astype(int); o=np.argsort(k); u,s=np.unique(k[o],return_index=True)
    for a,b,c in zip(u,s,np.r_[s[1:],len(o)]): PT[(a//1000,a%1000)]=pt[o[b:c]]
    hs=pickle.load(open('work/pl_hydro.pkl','rb')); from rasterio.features import rasterize; from affine import Affine
    hg=shapely.from_wkb(pickle.load(open('work/water.pkl','rb'))); WAT=rasterize([(g,1) for g in hg],out_shape=(12001,12001),transform=Affine(4,0,-2,0,4,-2),fill=0,dtype='uint8').astype(bool); np.save('work/wat4.npy',WAT)
    DK={}; 
    for r in decks():
        [DK.setdefault((int(cx//T),int(cy//T)),[]).append((v,t_,e_)) for v,t_,e_,cx,cy in r[0][0]]
    dem=set(); 
    for a in range(95):
        for b in range(95):
            if np.isfinite(D[b*125:b*125+125:5,a*125:a*125+125:5]).any(): dem.add((a,b))
    ks=sorted(set(J)|set(G)|dem|set(TR)|set(DK)); ks=[k for k in ks if 0<=k[0]<96 and 0<=k[1]<96]
    if len(sys.argv)>1: x,y,r=map(int,sys.argv[1:4]); ks=[k for k in ks if abs(k[0]-x)<=r and abs(k[1]-y)<=r]
    print(len(ks),'tiles',round(time.time()-t),flush=True); jobs=[(a,b,J.get((a,b),[]),G.get((a,b)),TR.get((a,b)),PT.get((a,b)),WAT[b*125:b*125+126,a*125:a*125+126],DK.get((a,b))) for a,b in ks]; jobs.sort(key=lambda j:-len(j[2])); S={}; tot=dt=0; I={}; E=[]; FAR=[]
    with Pool(8,init) as p:
        for r in p.imap_unordered(tile,jobs,chunksize=2):
            if r is None: continue
            a,b,s,d,st,e,fr=r; FAR+=fr; tot+=s;dt+=d; I[f'{a}-{b}']=[st['b'],s]; E.append(e)
            for k,v in st.items(): S[k]=S.get(k,0)+int(v)
    np.save('work/err.npy',np.concatenate(E)); pickle.dump(FAR,open('work/far.pkl','wb')); print(S,f'tiles {tot/1e6:.1f} MB, details {dt/1e6:.1f} MB',round(time.time()-t)); json.dump(dict(stats=S,tiles=I),open('work/tileindex.json','w'))
