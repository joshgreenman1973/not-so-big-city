"""Far view: 2 km blocks. Large buildings keep their real tiers (simplified to 0.5 m); small ones become oriented boxes of the measured size and median roof height.
Near the camera the viewer swaps these for the full tiles."""
import sys; sys.path.insert(0,'bake'); import numpy as np, pandas as pd, pickle, shapely, json, gzip, os, time, tiles, warnings; warnings.simplefilter("ignore")
from tiles import Pack, clipcells, surface
from dem_check import at
from multiprocessing import Pool
from PIL import Image
B=2000.; N=32; PAL=json.load(open('bake/palette.json')); OUT='site/far'
def hexc(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
def newer(): return pickle.load(open('work/newer/fix.pkl','rb')) if os.path.exists('work/newer/fix.pkl') else dict(gone=[],extra=[],attr={},fix={})     # buildings added, removed and changed by newer.py
def init():
    global BA,GT,TREES,FP,FPT,HW,HT,GONE
    PO=pickle.load(open('work/pools.pkl','rb')); NW=newer(); GONE=set(PO['gone'])|set(NW['gone'])
    BA=np.load('work/bath8.npy'); GT=pickle.load(open('work/ground_tiles.pkl','rb')); FP=shapely.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); 
    for j,g in PO['cut'].items(): FP[j]=shapely.from_wkb(g)
    FP=np.r_[FP,np.array([e['g'] for e in NW['extra']]+[None],object)[:-1]]; FPT=shapely.STRtree(FP)
    hs=pickle.load(open('work/pl_hydro.pkl','rb')); HW=shapely.from_wkb(pickle.load(open('work/water.pkl','rb'))); HT=shapely.STRtree(HW)
    z=np.load('work/trees.npz'); TREES=np.c_[z['x'],z['y'],z['r']].astype(np.float32); TREES=TREES[np.argsort(TREES[:,0])]
def elev(x,y):
    h=at(x,y); q=~np.isfinite(h); 
    if q.any(): r=np.clip(((y[q]+1792)/8).astype(int),0,BA.shape[0]-1); c=np.clip((x[q]/8).astype(int),0,BA.shape[1]-1); h[q]=BA[r,c]
    return h
def edge():
    # the cut edge: outline every 20 m with ground (or water) level and depth
    LP=[np.asarray(shapely.segmentize(q.exterior,20).coords)[:-1] for q in tiles.CITY.geoms]; e=np.concatenate(LP); h=elev(e[:,0].copy(),e[:,1].copy()); h=np.nan_to_num(h); hw=pickle.load(open('work/pl_hydro.pkl','rb')); W=shapely.union_all(HW); wa=shapely.contains_xy(shapely.buffer(W,8),e[:,0],e[:,1])|(e[:,1]<600); sf,dp=surface(h,wa&(h<.6)); E=Pack(); E.add('xy',np.round((e-24000)*1).astype(int),2); E.add('z',np.round(sf*20),1); E.add('d',np.round(dp*20),1); E.add('n',[len(q) for q in LP],1); E.out('site/edge.bin')
def block(a):
    bi,bj,rows,decks=a; x0=bi*B;y0=bj*B; cx=x0+B/2;cy=y0+B/2; P=Pack(); S=Pack(); from rasterio.features import rasterize; from affine import Affine
    k=np.arange(N+1)*B/N; gx,gy=np.meshgrid(x0+k,y0+k); q=HT.query(shapely.box(x0,y0,x0+B,y0+B)); hg=[(HW[i],1) for i in q]
    wn=(rasterize(hg,out_shape=(N+1,N+1),transform=Affine(B/N,0,x0-B/N/2,0,B/N,y0-B/N/2),fill=0,dtype='uint8') if hg else np.zeros((N+1,N+1),'uint8')).astype(bool)
    # mean of nine samples per node, so a lone pit or pile doesn't stand for 62 m of ground
    H=np.nanmean([elev((gx+dx).ravel(),(gy+dy).ravel()) for dx in(-16,0,16) for dy in(-16,0,16)],0).reshape(N+1,N+1); H=np.nan_to_num(H); wn|=(gy<600)&(H<-.6); sf,dp=surface(H,wn); P.add('dem',np.round(sf*20),N+1); P.add('dep',np.round(dp*20),N+1); cc=clipcells(x0,y0,B/N,N)
    if cc: P.add('tm',cc[0]); P.add('tv',np.round((cc[1]-B/2)*20),2)
    # ground image, 4 m a pixel, averaged from 1 m
    R=2000; t=Affine(1,0,x0,0,1,y0); C=np.zeros((R,R),np.uint8); L=[]
    for ti in range(bi*4,bi*4+4):
        for tj in range(bj*4,bj*4+4):
            g=GT.get((ti,tj)); 
            if not g: continue
            j=0
            while j<len(g[0]):
                e=j+1
                while e<len(g[0]) and g[2][e]: e+=1
                if len(g[3][j])>2: L.append((shapely.Polygon(g[3][j],[h for h in g[3][j+1:e] if len(h)>2]),int(g[0][j])))
                j=e
    if L: C=rasterize(L,out_shape=(R,R),transform=t,fill=0,dtype='uint8')
    if hg: C=np.where((rasterize(hg,out_shape=(R,R),transform=t,fill=0,dtype='uint8')>0)&(C==0),15,C)
    V=np.zeros((R,R),np.uint8)   # the land cover survey, wherever only parks or nothing is mapped
    for ti in range(4):
        for tj in range(4):
            f=f'site/c/{bi*4+ti}-{bj*4+tj}.bin'
            if os.path.exists(f): d=np.bitwise_xor.accumulate(np.frombuffer(gzip.open(f).read(),np.uint8).reshape(500,250),0); V[tj*500:tj*500+500,ti*500:ti*500+500]=np.stack([d&15,d>>4],-1).reshape(500,500)
    V[~np.isin(C,(0,1,2,23))]=0; C[V==7]=15
    yy=y0+np.arange(R)+.5
    if y0<600: d_=np.repeat(np.repeat(sf*0+dp,1,0),1,1); from scipy.ndimage import zoom; dd=zoom(dp,R/(N+1),order=1)[:R,:R]; C=np.where((C==0)&(dd>.3)&(yy[:,None]<600),15,C)
    i=FPT.query(shapely.box(x0,y0,x0+B,y0+B)); F=rasterize([(FP[j],1) for j in i if j not in GONE],out_shape=(R,R),transform=t,fill=0,dtype='uint8') if len(i) else np.zeros((R,R),'uint8')
    lut=np.array([hexc(PAL['ground'][str(c)]) for c in range(28)]); rgb=lut[C]; cv=(V>0)&(V!=7); rgb[cv]=np.array([hexc(c) for c in PAL['cover']])[V[cv]]; a0,a1=np.searchsorted(TREES[:,0],[x0-8,x0+B+8]); tr=TREES[a0:a1]; tr=tr[(tr[:,1]>y0-8)&(tr[:,1]<y0+B+8)]
    if len(tr):
        K=rasterize([(shapely.buffer(shapely.Point(x,y),float(r),quad_segs=2),1) for x,y,r in tr],out_shape=(R,R),transform=t,fill=0,dtype='uint8').astype(bool)&(C!=15); rgb[K]=rgb[K]*.35+hexc(PAL['canopy'])*.65
    rgb[F>0]=hexc(PAL['building'])
    w=C==15
    if w.any():
        q=np.arange(R)/R*250; X,Y=np.meshgrid(x0+np.arange(250)*8+4.,y0+np.arange(250)*8+4.); D=-elev(X.ravel(),Y.ravel()).reshape(250,250); D=np.where(D<-.6,1.2,np.clip(np.nan_to_num(D,nan=1.),.1,60)); D=np.repeat(np.repeat(D,8,0),8,1); m=(1-np.exp(-D/PAL['depth']))[...,None]; wc=hexc(PAL['shallow'])*(1-m)+hexc(PAL['deep'])*m; rgb[w]=wc[w]
    im=rgb.reshape(500,4,500,4,3).mean((1,3)); os.makedirs(OUT,exist_ok=True); Image.fromarray(im[::-1].round().astype(np.uint8)).save(f'{OUT}/{bi}_{bj}.webp',quality=82,method=6)
    nb=0
    if len(rows):
        rows=[r for r in rows]; big=[r for r in rows if r[7]]; sm=[r for r in rows if not r[7]]; loc=lambda r:int(r[8]-bi*4)|(int(r[9]-bj*4)<<2)
        if big:
            V=[];RN=[];RK=[];RZ=[];LO=[];NR=[]
            for r in big:
                NR.append(len(r[7]))
                for v,z,lo,h in r[7]: V.append(np.round((v-[cx,cy])*20)); RN.append(len(v)); RK.append(16 if h else 0); RZ.append(np.clip(round(z*100),0,65000)); LO.append(np.clip(round(lo*100),0,65000))
            P.add('nr',NR,1); P.add('rn',RN,1); P.add('rk',np.array(RK,np.uint8)); P.add('rz',RZ,1); P.add('rl',LO,1); P.add('v',np.concatenate(V),2)
            P.add('base',[round(r[1]*20) for r in big],1); P.add('year',[r[5] for r in big],1); P.add('mat',np.array([r[6] for r in big],np.uint8)); P.add('ev',np.array([r[3] for r in big],np.uint8)); P.add('err',np.array([r[4] for r in big],np.int8)); P.add('loc',np.array([loc(r) for r in big],np.uint8)); P.add('us',np.array([r[15] for r in big],np.uint8)); nb=len(big)
        if sm:
            A=np.array([(r[10],r[11],r[12],r[13],r[14],r[1],r[2],r[3],r[4],r[5],r[6],loc(r),r[15]) for r in sm]); size=A[:,2]*A[:,3]*np.maximum(A[:,6],3)**.5; o=np.argsort(-size); A=A[o]; n0=int(max(min(len(A),60),len(A)*.12))
            for Q,A_ in ((P,A[:n0]),(S,A[n0:])):
                # coarse size steps, then west to east, so neighbours pack well but the first n are still the largest n
                if not len(A_): continue
                g=np.arange(len(A_))//max(1,len(A_)//8+1); A_=A_[np.lexsort((A_[:,0],g))]; Q.add('bx',np.round((A_[:,:2]-[cx,cy])*20),2); Q.add('bw',np.clip(np.round(A_[:,2:4]*4),1,255).astype(np.uint8).ravel()); Q.add('ba',(np.round(A_[:,4]/np.pi*256)%256).astype(np.uint8)); Q.add('bh',np.clip(np.round(A_[:,6]*8),8,255).astype(np.uint8)); Q.add('bb',np.round(A_[:,5]*20),1); Q.add('by',np.clip(A_[:,9]-1799,0,255).astype(np.uint8)); Q.add('bm',A_[:,10].astype(np.uint8)); Q.add('be',A_[:,7].astype(np.uint8)); Q.add('br',A_[:,8].astype(np.int8)); Q.add('bl',A_[:,11].astype(np.uint8)); Q.add('bu',A_[:,12].astype(np.uint8))
    if decks:
        V_=[];I_=[];E_=[];L_=[];s_=0
        for v,t_,e_,x,y in decks: V_.append(np.c_[(v[:,:2]-[cx,cy])*20,v[:,2]*100]);I_.append(t_+s_);E_.append(e_+s_);L_+=[int(x//500-bi*4)|(int(y//500-bj*4)<<2)]*len(v);s_+=len(v)
        P.add('sv',np.round(np.concatenate(V_)),3); P.add('si',np.concatenate(I_).ravel(),3); P.add('se',np.concatenate(E_).ravel(),2); P.add('sl',np.array(L_,np.uint8))
    ss=S.out(f'{OUT}/{bi}_{bj}.bin') if S.h else 0; f=f'work/far_{bi}_{bj}.bin'; P.out(f); d=open(f,'rb').read(); os.remove(f)
    return bi,bj,d,ss,os.path.getsize(f'{OUT}/{bi}_{bj}.webp'),nb,im.astype(np.uint8),float(sf.min()),float(max(sf.max(),max([r[1]+max(z for _,z,_,_ in r[7]) for r in rows if r[7]],default=0)))
if __name__=='__main__':
    t=time.time(); F=pickle.load(open('work/far.pkl','rb')); A=pd.read_pickle('work/attrs.pkl'); bt=np.load('work/btile.npy'); fp=shapely.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); NW=newer(); EX=NW['extra']; fp=np.r_[fp,np.array([e['g'] for e in EX]+[None],object)[:-1]]; bt=np.r_[bt,np.array([[int(e['g'].centroid.x//500),int(e['g'].centroid.y//500)] for e in EX],int).reshape(-1,2)]; en=shapely.oriented_envelope(fp); c=shapely.centroid(en); ex,ey=shapely.get_x(c),shapely.get_y(c); ar=shapely.area(fp)
    n=shapely.get_num_coordinates(en); st=np.r_[0,np.cumsum(n)]; xy=shapely.get_coordinates(en); ok=n==5; p0=xy[st[:-1]];p1=xy[np.minimum(st[:-1]+1,len(xy)-1)];p2=xy[np.minimum(st[:-1]+2,len(xy)-1)]; w=np.hypot(*(p1-p0).T);d=np.hypot(*(p2-p1).T);an=np.arctan2(*(p1-p0).T[::-1])%np.pi; k=np.sqrt(np.clip(ar/np.maximum(w*d,1e-3),.3,1)); w*=k;d*=k; print('rects',ok.mean(),round(time.time()-t))
    yr=A.year.values.copy();yr[np.isin(A.bin.values,tiles.BADYEAR)]=0;mt=A.mat.values.copy();us=tiles.use(A); yr=np.r_[yr,[e['year'] for e in EX]].astype(int); mt=np.r_[mt,[e.get('mat',0) for e in EX]].astype(int); us=np.r_[us,[2 if (e.get('du') or 0)>0 or e['kind']=='apartments' else 3 for e in EX]].astype(int); J={}
    for i,o in NW['fix'].items(): yr[i]=o.get('newyear',yr[i])
    for i,o in NW['attr'].items(): mt[i]=o['mat']
    for i,m in pickle.load(open('work/shapes/monuments.pkl','rb')).items():
        if 'mat' in m: mt[i]=m['mat']
    import facades; wc=np.load('work/facade.npy').astype(int); ids=np.r_[A.bin.values,[e['bin'] for e in EX]]; wc=np.r_[wc,[0]*len(EX)]; mt=np.array([m if m else w or facades.extra(b) for m,w,b in zip(mt,wc,ids)])     # wall colors from facades.py
    from recent_towers import FAR_TINT
    for b, color in FAR_TINT.items(): mt[ids==b]=16+color
    gone=set(pickle.load(open('work/pools.pkl','rb'))['gone'])
    for i,base,top,ev,e,big in F:
        if i in gone or not ok[i] and not big: continue
        a,b=bt[i]; J.setdefault((a//4,b//4),[]).append((i,base,top,ev,e,yr[i],mt[i],big,a,b,ex[i],ey[i],w[i],d[i],an[i],us[i]))
    DK={}
    for r in tiles.decks():
        [DK.setdefault((int(q[3]//B),int(q[4]//B)),[]).append(q) for q in r[0][1]]
    ks=[(a,b) for a in range(24) for b in range(-1,24) if tiles.CITYP.intersects(shapely.box(a*B,b*B,a*B+B,b*B+B))]; print(len(ks),'blocks',round(time.time()-t),flush=True)
    M=np.zeros((25*500,24*500,3),np.uint8); M[:]=hexc(PAL['ground']['0']); O=0; idx=[]; blob=[]; T_=[0,0,0]
    with Pool(8,init) as p:
        for bi,bj,d_,ss,gs,nb,im,z0,z1 in p.imap_unordered(block,sorted([(a,b,J.get((a,b),[]),DK.get((a,b))) for a,b in ks],key=lambda j:-len(j[2]))):
            idx.append([bi,bj,O,len(d_),ss,round(z0,1),round(z1,1)]); blob.append(d_); O+=len(d_); M[(bj+1)*500:(bj+2)*500,bi*500:bi*500+500]=im; T_[0]+=ss;T_[1]+=gs;T_[2]+=nb
    open('site/city0.bin','wb').write(b''.join(blob)); Image.fromarray(M[::-1]).resize((2000,2083),Image.LANCZOS).save('site/far/all.webp',quality=86,method=6)
    init(); edge()
    json.dump(idx,open('work/faridx.json','w')); print('city0',round(O/1e6,2),'MB; small boxes',round(T_[0]/1e6,2),'MB; ground images',round(T_[1]/1e6,2),'MB; large buildings',T_[2],'overview',os.path.getsize('site/far/all.webp'),round(time.time()-t))
