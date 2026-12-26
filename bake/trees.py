"""Trees. Position, species and trunk size from the Parks Department's tree inventory; height and crown from the 2017 laser scan.
Where the laser shows canopy over open ground and the inventory has no tree, a laser-only tree is added (backyards, woods, cemeteries)."""
import numpy as np, pandas as pd, glob, sys, os, shapely, time
from multiprocessing import Pool
from scipy.ndimage import maximum_filter, gaussian_filter, uniform_filter
sys.path.insert(0,'bake'); from dem_check import at
from rasterio.features import rasterize; from rasterio.transform import from_origin
def init():
    global geo,tree,RD
    fp=shapely.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); st=shapely.from_wkb(pd.read_pickle('work/ln_transstruct.pkl').wkb.values); geo=np.concatenate([shapely.buffer(fp,1.6,quad_segs=2),shapely.buffer(st,3)]); tree=shapely.STRtree(geo)   # walls and eaves just outside a footprint read as canopy, so keep 1.6 m clear
    import pickle; k,g,f,s=pickle.load(open('work/pl_railstruct.pkl','rb')); rl=pd.read_pickle('work/ln_railline.pkl'); el=shapely.buffer(shapely.from_wkb(rl.wkb[rl.feat_code.isin([2410,2430])].values),6); hs=pickle.load(open('work/pl_hydro.pkl','rb')); wat=shapely.from_wkb(hs[1])[np.isin(hs[0],[15])]; RD=(shapely.STRtree(np.concatenate([el,wat])),np.concatenate([el,wat]))
def one(f):
    d=np.load(f); ox,oy,W=d['o']; W=int(W); S=d['dsm'].astype(np.float32)/50; S[d['dsm']==-32768]=np.nan
    cx,cy=np.meshgrid(ox+np.arange(W)+.5,oy+W-np.arange(W)-.5); G=at(cx.ravel(),cy.ravel()).reshape(W,W); H=S-G; H[~np.isfinite(H)]=0; H[(H>45)|(H<0)]=0
    b=shapely.box(ox,oy,ox+W,oy+W); T=from_origin(ox,oy+W,1,1); m=np.zeros((W,W),bool)
    for tr,gg in ((tree,geo),RD):
        q=tr.query(b)
        if len(q): m|=rasterize([(gg[i],1) for i in q],out_shape=(W,W),transform=T,fill=0,dtype='uint8',all_touched=True).astype(bool)
    H[m]=0; raw=H
    F=maximum_filter(H,3); sm=gaussian_filter(F,1.1); cov=uniform_filter((F>2.5).astype(np.float32),5)
    pk=(sm==maximum_filter(sm,7))&(sm>3.2)&(cov>.55); r,c=np.nonzero(pk); h=F[r,c]
    # crown radius: walk out until canopy falls below 45% of the top
    rad=np.full(len(r),1.5,np.float32); al=np.ones(len(r),bool)
    for R in (2,3,4,5,6,7,8):
        v=np.zeros(len(r))
        for a in range(8):
            rr=np.clip(r+int(round(R*np.sin(a*np.pi/4))),0,W-1);cc=np.clip(c+int(round(R*np.cos(a*np.pi/4))),0,W-1); v+=F[rr,cc]>h*.45
        al&=v>=5; rad[al]=R
    return os.path.basename(f),cx[r,c],cy[r,c],h,rad,(float(ox),float(oy),W,F.astype(np.float16) if False else None)
def inv(a):
    f,xy=a; d=np.load(f); ox,oy,W=d['o']; W=int(W); S=d['dsm'].astype(np.float32)/50; S[d['dsm']==-32768]=np.nan; i=np.flatnonzero((xy[:,0]>=ox+4)&(xy[:,0]<ox+W-4)&(xy[:,1]>=oy+4)&(xy[:,1]<oy+W-4))
    if not len(i): return i,np.zeros(0)
    b=shapely.box(ox,oy,ox+W,oy+W); q=tree.query(b); m=rasterize([(geo[j],1) for j in q],out_shape=(W,W),transform=from_origin(ox,oy+W,1,1),fill=0,dtype='uint8')>0 if len(q) else np.zeros((W,W),bool); S[m]=np.nan
    c=(xy[i,0]-ox).astype(int);r=(oy+W-xy[i,1]).astype(int); v=np.full((len(i),21),np.nan,np.float32); k=0
    for dr in range(-2,3):
        for dc in range(-2,3):
            if abs(dr)+abs(dc)<=3 and k<21: v[:,k]=S[np.clip(r+dr,0,W-1),np.clip(c+dc,0,W-1)]; k+=1
    with np.errstate(all='ignore'):
        import warnings; warnings.simplefilter('ignore'); top=np.nanmax(v,1)
    return i,top-at(xy[i,0],xy[i,1])
def airfield(x,y,src):
    """Laser-only trees on the runways and aprons of LaGuardia and Kennedy: parked planes and ground equipment, not trees."""
    import pickle,shapely as sh; k,w=pickle.load(open('work/pl_roadbed.pkl','rb'))[:2]; g=sh.from_wkb(w); g=g[sh.area(g)>1e6]; out=np.zeros(len(x),bool)
    for q in g: sh.prepare(q); b=q.bounds; m=np.flatnonzero((src==2)&(x>b[0])&(x<b[2])&(y>b[1])&(y<b[3])); out[m[sh.contains_xy(q,x[m],y[m])]]=True
    return out
if __name__=='__main__':
    t=time.time(); import planim
    d=pd.read_csv('raw/trees.csv.gz',low_memory=False); d=d[d.location.notna()&d.tpstructure.eq('Full')&~d.tpcondition.isin(['Dead'])]; p=shapely.from_wkt(d.location.values); xy=planim.model(shapely.get_coordinates(p)); print('standing inventory trees',len(d))
    fs=sorted(glob.glob('work/lidar/*.npz'),key=lambda f:-os.path.getsize(f)); H=np.full(len(d),np.nan,np.float32)
    with Pool(int(os.environ.get('NP','4')),init) as pool:
        for i,h in pool.imap_unordered(inv,[(f,xy) for f in fs]): 
            if len(i): H[i]=np.fmax(H[i],h)
        print('inventory heights',round(time.time()-t),flush=True); L=[r[1:5] for r in pool.imap_unordered(one,fs)]
    lx,ly,lh,lr=map(np.concatenate,zip(*L)); print('laser canopy tops',len(lx),round(time.time()-t))
    from scipy.spatial import cKDTree
    K=cKDTree(np.c_[lx,ly]); dd,ii=K.query(xy,distance_upper_bound=4.5); has=np.isfinite(dd); near=np.zeros(len(lx),bool)
    for q in K.query_ball_point(xy,3.5): near[q]=True
    gs=d.genusspecies.fillna('').str.split(' ').str[0]; con=gs.isin(['Pinus','Picea','Abies','Tsuga','Cedrus','Juniperus','Thuja','Taxus','Metasequoia','Taxodium','Chamaecyparis','Cryptomeria']); 
    dbh=pd.to_numeric(d.dbh,errors='coerce').fillna(0).clip(0,80).values; est=np.clip(2.5+.62*dbh**.92,2.5,28)
    ok=np.isfinite(H)&(H>2.2)&(H<42)&(H<est*1.7+3); h=np.where(ok,H,est); rad=np.where(has,lr[np.minimum(ii,len(lr)-1)],np.clip(.8+.16*dbh,.8,8)); rad=np.clip(rad,h*.17,h*.62)
    keep=~near&(lr>=lh*.14); o=np.r_[lx,xy[:,0]][np.r_[keep,np.ones(len(xy),bool)]]
    X=np.r_[xy[:,0],lx[keep]];Y=np.r_[xy[:,1],ly[keep]];HH=np.r_[h,lh[keep]];R=np.r_[rad,np.clip(lr[keep],lh[keep]*.2,lh[keep]*.6)]; SRC=np.r_[np.where(ok,0,1),np.full(keep.sum(),2)]; CON=np.r_[con.values,np.zeros(keep.sum(),bool)]
    names=pd.Series(d.genusspecies.fillna('').str.split(' - ').str[-1].values); top=names.value_counts().index[:254].tolist(); sp=np.r_[names.map({n:i+1 for i,n in enumerate(top)}).fillna(0).values,np.zeros(keep.sum())]
    ok_=~airfield(X,Y,SRC); print('false trees on airfields',int((~ok_).sum()))
    np.savez('work/trees.npz',x=X,y=Y,h=HH,r=R,src=SRC,con=CON,sp=sp.astype(np.uint8),dbh=np.r_[dbh,np.zeros(keep.sum())].astype(np.uint8),names=np.array(['']+top)); print('total',len(X),'measured inv',ok.sum(),'estimated inv',(~ok).sum(),'laser-only',keep.sum(),'height pct',np.percentile(HH,[5,50,95]).round(1),round(time.time()-t))
    T=dict(np.load('work/trees.npz')); np.savez('work/trees.npz',**{k:(v if k=='names' else v[ok_]) for k,v in T.items()})
