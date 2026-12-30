"""New Jersey across the water, in simple shapes, so the city doesn't end at a void -> site/nj.bin (buildings, in far.py's format), site/njland.bin (ground) and site/nj.webp (ground picture).
Out to 5 km from the city limits. Data from fetch_nj.py. Outlines and most heights are Overture's; a building with no height on record gets one from its floors or its size. It's scenery: nothing here is checked against a survey."""
import sys; sys.path.insert(0,'bake'); import numpy as np,shapely as sh,json,gzip,pyarrow.parquet as pq,planim,tiles,time,math,glob,os
from PIL import Image; from rasterio.features import rasterize; from affine import Affine; from scipy.ndimage import map_coordinates,gaussian_filter
T0=time.time(); lap=lambda *a:print(f'{time.time()-T0:.0f}s',*a,flush=True); FAR=5000
SLIP=[(18480,22872),(18545,22905),(18610,22855),(18660,22802),(18735,22772),(18735,22700),(18655,22700),(18560,22800)]   # Ellis Island's ferry slip, where the elevation file has a mound in open water
def slip(P,z):
    import shapely as sh
    return np.where(sh.contains_xy(sh.buffer(sh.Polygon(SLIP),4),P[:,0],P[:,1]),0,z)

def geo(f,cols=()):
    t=pq.read_table(f'raw/nj/{f}.parquet'); g=sh.transform(sh.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)),planim.model); return g,{c:np.array(t[c].to_pylist(),object) for c in cols}
def region():
    C=sh.from_wkb(open('work/city.wkb','rb').read()); s=sh.transform(sh.make_valid(sh.geometry.shape(json.load(open('raw/nj/state.json'))['features'][0]['geometry'])),planim.model)
    b=gzip.open('site/apron.bin').read(); near=sh.simplify(sh.buffer(sh.simplify(C,40),FAR),60); r=sh.intersection(sh.buffer(s,40),near).intersection(sh.box(-6000,-3000,40000,47500)); r=sh.difference(r,sh.buffer(C,-2.5))
    # the state's outline and the city limits don't quite meet in the harbor, so fill the slivers between them
    u=sh.union(r,C); hole=[g for g in sh.get_parts(sh.difference(sh.buffer(sh.buffer(u,260,quad_segs=4),-260.5,quad_segs=4),u)) if 40<g.area<2e5 and g.distance(r)<2 and g.distance(C)<2]; print('slivers filled',[round(g.area) for g in hole if g.area>1000]); r=sh.union_all([r,*[sh.buffer(g,2.5) for g in hole]]); r=sh.difference(r,sh.buffer(C,-2.5)); return C,s,r
def merc(lo,la,z=13): n=2**z*256; return (lo+180)/360*n,(1-np.arcsinh(np.tan(np.radians(la)))/np.pi)/2*n
class Dem:
    def __init__(s):
        F=[tuple(map(int,os.path.basename(f)[:-4].split('_')[1:])) for f in glob.glob('raw/nj/dem/*.png')]; s.x=min(f[0] for f in F); s.y=min(f[1] for f in F); W=max(f[0] for f in F)-s.x+1; H=max(f[1] for f in F)-s.y+1; s.a=np.zeros((H*256,W*256),np.float32)
        for x,y in F: q=np.asarray(Image.open(f'raw/nj/dem/13_{x}_{y}.png').convert('RGB')).astype(np.float32); s.a[(y-s.y)*256:(y-s.y+1)*256,(x-s.x)*256:(x-s.x+1)*256]=q[...,0]*256+q[...,1]+q[...,2]/256-32768
        # model metres to longitude and latitude, by a fit good to well under a metre here
        lo,la=np.meshgrid(np.linspace(-74.34,-73.86,30),np.linspace(40.46,41.0,30)); m=planim.model(np.c_[lo.ravel(),la.ravel()])/1e4; P=s.poly(m); s.c=np.linalg.lstsq(P,np.c_[lo.ravel(),la.ravel()],rcond=None)[0]; e=P@s.c; assert np.abs(e-np.c_[lo.ravel(),la.ravel()]).max()<2e-5
    poly=staticmethod(lambda m:np.stack([m[:,0]**i*m[:,1]**j for i in range(5) for j in range(5-i)],1))
    def __call__(s,p): l=s.poly(np.asarray(p)/1e4)@s.c; x,y=merc(l[:,0],l[:,1]); return map_coordinates(s.a,[y-s.y*256-.5,x-s.x*256-.5],order=1,mode='nearest').clip(-60,400)
if __name__=='__main__':
    C,state,R=region(); sh.prepare(R); lap('region km2',round(R.area/1e6)); dem=Dem(); lap('ground read')
    wg,wa=geo('water',('subtype','class')); lg,la=geo('land_use',('subtype','class')); sg,sa=geo('segment',('subtype','class')); lap('shapes read')
    x0,y0,x1,y1=[int(v) for v in R.bounds]; H=4096; S=(y1-y0)/H; Wd=int(math.ceil((x1-x0)/S)); t=Affine(S,0,x0,0,S,y0); poly=lambda g:np.isin(sh.get_type_id(g),(3,6)); area=lambda q,**k:rasterize([(g,1) for g in q],out_shape=(H,Wd),transform=t,fill=0,dtype='uint8',**k).astype(bool) if len(q) else np.zeros((H,Wd),bool)
    near=lambda g:g[sh.intersects(sh.box(x0,y0,x1,y1),g)&~sh.is_empty(g)]; hexc=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
    # water is what Overture maps as water, plus everything between the state's shore and the city limits that the ground file puts at or below sea level
    water=area(near(sh.make_valid(wg[poly(wg)]))); X,Y=np.meshgrid(x0+(np.arange(Wd)+.5)*S,y0+(np.arange(H)+.5)*S); Z=dem(np.c_[X.ravel(),Y.ravel()]).reshape(H,Wd); print('ground range',Z.min(),Z.max())
    rgb=np.empty((H,Wd,3)); rgb[:]=hexc('#b9b7ae'); st,cl=la['subtype'],la['class']; PK=np.isin(st,['park','recreation','golf','cemetery','protected','horticulture','agriculture','grass','managed'])|np.isin(cl,['grass','meadow','park','golf_course','cemetery','nature_reserve']); IN=np.isin(st,['developed','transportation','construction'])&np.isin(cl,['industrial','railway','landfill','quarry','brownfield','airport']); pol=poly(lg)
    rgb[area(near(sh.make_valid(lg[pol&IN])))]=hexc('#a9a8a2'); rgb[area(near(sh.make_valid(lg[pol&PK])))]=hexc('#8ea37c')
    k,c=sa['subtype'],sa['class']; WID={'motorway':30,'trunk':24,'primary':18,'secondary':15,'tertiary':12,'residential':9,'unclassified':9,'living_street':8}; rd=np.array([WID.get(str(q),0) for q in c])*(k=='road'); road=np.zeros((H,Wd),np.float32)
    for w in sorted(set(rd)-{0}): g=near(sg[rd==w]); road=np.maximum(road,area(sh.buffer(g,max(w/2,S*.55),quad_segs=1))*min(1.,w/(S*1.2)))
    g=near(sg[(k=='rail')]); rl=area(sh.buffer(g,S*.5,quad_segs=1)); rgb[rl]=rgb[rl]*.5+hexc('#6e6a64')*.5; q=road[...,None]*.85; rgb=rgb*(1-q)+hexc('#dcdad3')*q; lap('ground painted'); rgb[water&(road<.1)]=hexc('#7a96a3')
    a=water&~((road>.6)&False); a=gaussian_filter(a.astype(np.float32),.6)*255; Image.fromarray(np.dstack([rgb,255-a])[::-1].round().clip(0,255).astype(np.uint8),'RGBA').save('site/nj.webp',quality=78,alpha_quality=80,method=6,exact=True); lap('picture',os.path.getsize('site/nj.webp')//1024,'KB',Wd,H)
    # ground, in 75 m squares, cut where the edge crosses them
    G=75; i0,j0=math.floor(x0/G),math.floor(y0/G); I,J=np.meshgrid(np.arange(i0,x1//G+1),np.arange(j0,y1//G+1)); I=I.ravel(); J=J.ravel(); bx=sh.box(I*G,J*G,I*G+G,J*G+G); full=sh.contains(R,bx); cut=~full&sh.intersects(R,bx); tri=[]
    b=np.c_[I,J][full]*G; o=lambda u,v:b+[u*G,v*G]; tri=[np.stack([o(0,0),o(1,0),o(1,1)],1).reshape(-1,2),np.stack([o(0,0),o(1,1),o(0,1)],1).reshape(-1,2)]
    for q in sh.get_parts(sh.intersection(sh.simplify(R,1),bx[cut])):
        if q.geom_type!='Polygon' or q.area<1: continue
        for v in sh.get_parts(sh.constrained_delaunay_triangles(q)): c_=np.asarray(v.exterior.coords)[:3]; tri.append(c_ if sh.is_ccw(v.exterior) else c_[::-1])
    BA=np.load('work/bath8.npy'); depth=lambda q:np.clip(-np.nan_to_num(map_coordinates(BA,[(q[:,1]+1792)/8-.5,np.maximum(q[:,0],2)/8-.5],order=1,mode='nearest'),nan=-2.5),.4,40)
    V=np.concatenate(tri); K,ix=np.unique(np.round(V-24000).astype(int),axis=0,return_inverse=True); P=K+24000.; pxz=lambda p,A:map_coordinates(A.astype(np.float32),[(p[:,1]-y0)/S-.5,(p[:,0]-x0)/S-.5],order=1,mode='nearest'); wt=pxz(P,water); hz=pxz(P,gaussian_filter(Z,1.2)); sea=gaussian_filter((water&(Z<1.5)).astype(np.float32),1.5); f=pxz(P,sea); hz=np.where(f>.35,0,np.maximum(hz,.35)); hz=slip(P,hz); lap('ground corners',len(K),'triangles',len(ix)//3)
    # the outer edge, where the model stops
    E=[]; cb=sh.buffer(C,30); sh.prepare(cb)
    for r in [q for p in sh.get_parts(R) for q in [p.exterior] if p.area>1e6]:
        L=np.asarray(sh.segmentize(sh.simplify(r,2),75).coords); n=~sh.contains_xy(cb,(L[1:,0]+L[:-1,0])/2,(L[1:,1]+L[:-1,1])/2); E.append(np.c_[L[:-1],L[1:]][n])
    E=np.concatenate(E); ez=np.c_[np.where(pxz(E[:,:2],sea)>.35,0,np.maximum(dem(E[:,:2]),.35)),np.where(pxz(E[:,2:],sea)>.35,0,np.maximum(dem(E[:,2:]),.35))]
    p=tiles.Pack(); p.add('xy',K,2); p.add('z',np.round(hz*10).astype(int),1); p.add('d',np.round(depth(P)*10).astype(int),1); p.add('i',ix.ravel()&65535,3); p.add('ih',(ix.ravel()>>16).astype(np.uint8)); p.add('e',np.round(E-24000).astype(int),4); p.add('ez',np.round(ez*10).astype(int),2); print('land',p.out('site/njland.bin'),dict(ox=x0,oy=y0,w=Wd*S,h=H*S))
    # buildings
    bg,ba=geo('building',('height','num_floors','class','subtype')); c=sh.centroid(bg); cx,cy=sh.get_x(c),sh.get_y(c); ar=sh.area(bg); keep=sh.contains_xy(R,cx,cy)&sh.contains_xy(state,cx,cy)&(ar>28); bg=sh.make_valid(bg[keep]); cx,cy,ar=cx[keep],cy[keep],ar[keep]; h=np.array([float(v) if v else np.nan for v in ba['height'][keep]]); fl=np.array([float(v) if v else np.nan for v in ba['num_floors'][keep]]); cl=ba['class'][keep]; sb=ba['subtype'][keep]
    rec=np.isfinite(h); byfl=~rec&np.isfinite(fl); h=np.where(rec,h,np.where(byfl,fl*3.2+1,np.where(ar>2500,9,np.where(ar>400,8,np.where(ar<60,3.2,7.2))))).clip(2.5,320); lap('buildings',len(h),'height on record',int(rec.sum()),'from floors',int(byfl.sum()),'guessed',int((~rec&~byfl).sum()),'tallest',np.sort(h)[-5:])
    us=np.where(np.isin(cl,['house','detached','semidetached_house','terrace','bungalow','duplex'])|(ar<260)&(h<13),1,np.where((sb=='commercial')|(cl=='office')&(h>20),3,np.where(np.isin(sb,['industrial','transportation'])|(ar>1800)&(h<16),4,np.where(np.isin(sb,['education','civic','religious']),6,2)))); base=np.maximum(dem(np.c_[cx,cy]),.4); env=sh.oriented_envelope(bg); n=sh.get_num_coordinates(env); ok=n==5; xy=sh.get_coordinates(env); s0=np.r_[0,np.cumsum(n)][:-1]; w=np.zeros(len(h)); d=w.copy(); an=w.copy(); q=np.flatnonzero(ok); p0,p1,p2=xy[s0[q]],xy[s0[q]+1],xy[s0[q]+2]; w[q]=np.hypot(*(p1-p0).T); d[q]=np.hypot(*(p2-p1).T); an[q]=np.arctan2(*(p1-p0).T[::-1])%np.pi; k=np.sqrt(np.clip(ar/np.maximum(w*d,1e-3),.3,1))
    big=(h>30)|(np.maximum(w,d)>62)|(ar>500)&(k<.84); ec=sh.get_coordinates(sh.centroid(env)); rng=np.random.default_rng(3); print('drawn in outline',int(big.sum()))
    import facades; A=facades.AT; pick=lambda fams,p,m:np.array([A[f][z%len(A[f])] for f,z in zip(rng.choice(fams,m,p=p),rng.integers(0,99,m))])+16; m=len(h); col=np.where(us==1,pick(['siding','red','stucco','tan'],[.62,.2,.1,.08],m),np.where(h>45,pick(['glass','conc','red','tan'],[.5,.2,.18,.12],m),np.where(us==4,pick(['conc','gray','metal','red'],[.45,.2,.2,.15],m),pick(['red','tan','stucco','conc'],[.55,.2,.1,.15],m))))
    import nj_bridges; DK=nj_bridges.build(dem,C)
    B=2000; T=np.c_[ec[:,0]//B,ec[:,1]//B].astype(int); blobs=[]; idx=[]; off=0; o=np.lexsort((T[:,1],T[:,0])); cuts=np.flatnonzero(np.any(np.diff(T[o],axis=0),axis=1))+1
    for g in np.split(o,cuts):
        bi,bj=T[g[0]]; mx,my=bi*B+B/2,bj*B+B/2; p=tiles.Pack(); G_=[i for i in g if big[i]]; s_=g[~big[g]&(w[g]>0)]; V=[];RN=[];RK=[];RZ=[];NR=[];LO=[];keepb=[]
        for i in G_:
            r=0
            for a in sh.get_parts(sh.simplify(bg[i],1.)):
                if a.geom_type!='Polygon' or a.area<25: continue
                for q_,ring in enumerate([a.exterior,*[z for z in a.interiors if sh.Polygon(z).area>60]]):
                    v=np.asarray(ring.coords)[:-1]
                    if len(v)<3: continue
                    V.append(np.round((v-[mx,my])*20)); RN.append(len(v)); RK.append(16 if q_ else 0); RZ.append(min(65000,round(h[i]*100))); LO.append(0); r+=1
            if r: NR.append(r); keepb.append(i)
        if keepb: e=np.array(keepb); p.add('nr',NR,1); p.add('rn',RN,1); p.add('rk',np.array(RK,np.uint8)); p.add('rz',RZ,1); p.add('rl',LO,1); p.add('v',np.concatenate(V),2); p.add('base',np.round((base[e]-.6)*20).astype(int),1); p.add('year',np.zeros(len(e),int),1); p.add('mat',col[e].astype(np.uint8)); p.add('ev',np.zeros(len(e),np.uint8)); p.add('err',np.full(len(e),127,np.int8)); p.add('loc',np.zeros(len(e),np.uint8)); p.add('us',us[e].astype(np.uint8))
        if len(s_): p.add('bx',np.round((ec[s_]-[mx,my])*20),2); p.add('bw',np.clip(np.round(np.c_[w*k,d*k][s_]*4),1,255).astype(np.uint8).ravel()); p.add('ba',(np.round(an[s_]/np.pi*256)%256).astype(np.uint8)); p.add('bh',np.clip(np.round(h[s_]*8),8,255).astype(np.uint8)); p.add('bb',np.round((base[s_]-.4)*20),1); p.add('by',np.zeros(len(s_),np.uint8)); p.add('bm',col[s_].astype(np.uint8)); p.add('be',np.zeros(len(s_),np.uint8)); p.add('br',np.full(len(s_),127,np.int8)); p.add('bl',np.zeros(len(s_),np.uint8)); p.add('bu',us[s_].astype(np.uint8))
        if (bi,bj) in DK:
            v_=[];i_=[];e_=[];n0=0
            for v,t_,e in DK.pop((bi,bj)): v_.append(np.c_[(v[:,:2]-[mx,my])*20,v[:,2]*100]); i_.append(t_+n0); e_.append(e+n0); n0+=len(v)
            p.add('sv',np.round(np.concatenate(v_)).astype(int),3); p.add('si',np.concatenate(i_).ravel(),3); p.add('se',np.concatenate(e_).ravel(),2); p.add('sl',np.zeros(n0,np.uint8))
        f='work/nj_.bin'; p.out(f); d_=open(f,'rb').read(); blobs.append(d_); idx.append([int(bi),int(bj),off,len(d_),round(float(base[g].min()),1),round(float((base[g]+h[g]).max()),1)]); off+=len(d_)
    print('deck blocks without buildings',list(DK)); os.remove('work/nj_.bin'); open('site/nj.bin','wb').write(b''.join(blobs)); json.dump(dict(rect=[x0,y0,round(Wd*S,2),round(H*S,2)],blocks=idx),open('site/nj.json','w'),separators=(',',':')); json.dump(dict(buildings=int(len(h)),height=int(rec.sum()),floors=int(byfl.sum()),guess=int((~rec&~byfl).sum()),km2=round(R.area/1e6)),open('work/nj.json','w')); lap('blocks',len(idx),round(off/1e6,2),'MB')
