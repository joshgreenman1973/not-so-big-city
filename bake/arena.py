"""Barclays Center, drawn for monuments.py. The outline, the roof, the canopy over the plaza with its oval opening and the planted subway entrance come from the 2017 laser scan.
The scan looks down, so the heights of the steel bands on the sides, the glass between them and the lettering are estimated from photographs.
`--fetch` streams the part of the scan the building's own outline leaves out into raw/flatbush/arena/scan/."""
import sys; sys.path.insert(0,'bake'); import os,glob,json,numpy as np,shapely as sh,solids as so,osmparts as op,mapbox_earcut as ec
from scipy.ndimage import median_filter,gaussian_filter,label,binary_opening,distance_transform_edt
LATTICE,SEDUM,LOBBY,SOFFIT,BLUE,PALE=14,15,16,17,18,3; I=318108; G0=13.9; D='raw/flatbush/arena/'
# where the lower band's top and bottom are, in meters above sea level, around the building
BAND=[(24008,21070,30,25),(24025,21100,30,25),(24045,21106,30,24.3),(24060,21103,29.5,19.5),(24074,21100,28.8,16.2),(24100,21092,28,16.6),(24180,21071,27,16.6),(24187,21040,27,17),(24170,20965,27,17),(24120,20956,26.5,17),(24070,20968,26,17),(24062,20973,25.6,17),(24050,20996,27,18.6),(24038,21020,28.6,21.6),(24022,21050,29.8,24.6)]
# how far up the glass goes behind it before the upper band starts
GLASS=[(24035,21035,0),(24050,21065,0),(24075,21092,0),(24100,21088,2.6),(24135,21080,4.4),(24165,21071,3),(24182,21060,1.2),(24185,21025,1.2),(24170,20972,1.2),(24110,20962,1.2),(24075,20970,2.4),(24064,20976,4),(24056,20992,2.8),(24047,21008,.6)]
def fetch():
    import shapescan as S; S.init(); S.G=[sh.box(23925,20915,24090,21185)]; S.OUT=D+'scan'; os.makedirs(S.OUT,exist_ok=True); l=S.lidar; s=l.SIZE/256; x,y=S.corners(0)
    for u in range(int((min(x)-l.CX)//s),int((max(x)-l.CX)//s)+1):
        for v in range(int((min(y)-l.CY)//s),int((max(y)-l.CY)//s)+1): print(u,v,S.cell(((u,v),[0])),flush=True)
def readings():
    P=[np.load(f)['p'] for f in glob.glob(D+'scan/*.npz')]
    for f in ('129_115','129_116','130_115'):
        z=np.load(f'work/shapes/scan2/{f}.npz'); s=np.r_[0,np.cumsum(z['cnt'])]; P+=[z['p'][a:b] for i,a,b in zip(z['ids'],s,s[1:]) if i==I]
    return np.concatenate(P)[:,:3]/100.
X0,Y0,X1,Y1,Q=23985,20925,24215,21130,.5
def grid(p):
    w,h=int((X1-X0)/Q),int((Y1-Y0)/Q); k=(p[:,0]>X0)&(p[:,0]<X1)&(p[:,1]>Y0)&(p[:,1]<Y1)&(p[:,2]<62)&(p[:,2]>5); p=p[k]; o=np.argsort(p[:,2]); T=np.full((h,w),np.nan); T[((p[o,1]-Y0)/Q).astype(int),((p[o,0]-X0)/Q).astype(int)]=p[o,2]
    i=distance_transform_edt(np.isnan(T),return_distances=False,return_indices=True); return median_filter(T[tuple(i)],5)
def region(m,r=1.2,s=.25):
    m=binary_opening(m,iterations=2); L,n=label(m); j,i=np.nonzero(L); parts=[]
    for k in range(1,n+1):
        jj,ii=np.nonzero(L==k)
        if len(jj)<120: continue
        parts.append(sh.union_all(sh.box(X0+ii*Q-.01,Y0+jj*Q-.01,X0+ii*Q+Q+.01,Y0+jj*Q+Q+.01)).buffer(r).buffer(-2*r).buffer(r).simplify(s))
    return parts
def biggest(g): return max(sh.get_parts(g),key=lambda q:q.area)
def dense(ring,step=1.):
    L=sh.LineString(ring.coords); n=max(8,int(L.length/step)); X=sh.get_coordinates(sh.line_interpolate_point(L,np.arange(n)*L.length/n)); return X if sh.LinearRing(X).is_ccw else X[::-1]
def smooth(v,s):
    from scipy.ndimage import gaussian_filter1d; return gaussian_filter1d(np.asarray(v,float),s,axis=0,mode='wrap')
def along(X,C,*k):
    "values given at a few places, eased around a ring"
    C=np.array(C,float); L=sh.LinearRing(X); c=np.r_[0,np.cumsum(np.hypot(*np.diff(np.r_[X,X[:1]],axis=0).T))]; at=np.array([L.project(sh.Point(q)) for q in C[:,:2]]); o=np.argsort(at); at=at[o]; T=c[-1]; return [smooth(np.interp(c[:-1],np.r_[at-T,at,at+T],np.tile(C[o,j],3)),3) for j in k]
def outward(X): t=np.roll(X,-1,0)-np.roll(X,1,0); t/=np.maximum(np.hypot(*t.T),1e-6)[:,None]; return np.c_[t[:,1],-t[:,0]]
def band(X,lo,hi,bulge,steps=6,lean=0.):
    "a strip of facade that swells outward between two heights"
    N=smooth(outward(X),2); R=[np.c_[X+N*(np.asarray(bulge)*np.sin(np.pi*t)+lean*t)[:,None],lo+(hi-lo)*t] for t in np.linspace(0,1,steps)]; return so.loft(R,(False,False))
def sheet(g,z,up=True):
    "a flat-ish surface whose height comes from the points of its edges"
    O=[]
    for q in sh.get_parts(g):
        if q.geom_type!='Polygon' or q.area<.5: continue
        R=[np.asarray(r.coords)[:-1] for r in (q.exterior,*q.interiors)]; V=np.concatenate(R); T=ec.triangulate_float64(V,np.cumsum([len(r) for r in R]).astype(np.uint32)).reshape(-1,3); P=np.c_[V,z(V)][T]; n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0])[:,2]; P[(n<0)==up]=P[(n<0)==up][:,::-1]; O.append(P)
    return np.concatenate(O)
def lettering(X,mid,z,size,text='BARCLAYS CENTER'):
    "the name, its letters bent around the canopy"
    from fontTools.ttLib import TTCollection; from fontTools.pens.recordingPen import DecomposingRecordingPen
    F=[f for f in TTCollection('/System/Library/Fonts/Optima.ttc').fonts if f['name'].getDebugName(4)=='Optima Bold'][0]; S=F.getGlyphSet(); cm=F.getBestCmap(); u=F['head'].unitsPerEm; k=size/(F['OS/2'].sCapHeight/u)/u if getattr(F['OS/2'],'sCapHeight',0) else size/(.7*u); x=0; polys=[]
    for c in text:
        g=S[cm[ord(c)]]; p=DecomposingRecordingPen(S); g.draw(p); C=[]; cur=[]
        for op_,a in p.value:
            if op_=='moveTo': cur=[a[0]]
            elif op_=='lineTo': cur.append(a[0])
            elif op_ in('qCurveTo','curveTo'):
                pts=[cur[-1],*a]
                if op_=='curveTo' and len(a)==3:
                    b=np.array(pts,float); t=np.linspace(0,1,7)[1:,None]; cur+=[tuple(v) for v in (1-t)**3*b[0]+3*(1-t)**2*t*b[1]+3*(1-t)*t**2*b[2]+t**3*b[3]]
                else:
                    off=[np.array(q,float) for q in a[:-1]]; s0=np.array(cur[-1],float); e=np.array(a[-1],float)
                    for i,q in enumerate(off): en=(q+off[i+1])/2 if i+1<len(off) else e; t=np.linspace(0,1,5)[1:,None]; cur+=[tuple(v) for v in (1-t)**2*s0+2*(1-t)*t*q+t*t*en]; s0=en
            elif op_ in('closePath','endPath') and len(cur)>2: C.append(sh.make_valid(sh.Polygon(cur))); cur=[]
        g_=sh.Polygon()
        for q in sorted(C,key=lambda q:-q.area): g_=g_.symmetric_difference(q)
        polys+= [sh.affinity.translate(sh.affinity.scale(g_,k,k,origin=(0,0)),x)] if not g_.is_empty else []; x+=g.width*k*1.03
    polys=[sh.affinity.translate(q,-x/2+size*.6) for q in polys]; e=size*.62; s=-x/2-size*.9; polys.append(sh.Polygon([(s-e,-.1*size),(s+e,-.1*size),(s+e*.75,.3*size),(s+e*1.05,.62*size),(s+e*.72,1.25*size),(s-e*.72,1.25*size),(s-e*1.05,.62*size),(s-e*.75,.3*size)]))     # the bank's shield, without its eagle
    L=sh.LinearRing(X); s0=L.project(sh.Point(mid)); n=L.length; N=smooth(outward(X),2); O=[]; pt=lambda s:sh.get_coordinates(sh.line_interpolate_point(L,np.mod(s,n)))
    for q in polys:
        for r in sh.get_parts(sh.segmentize(q,.6)):
            if r.geom_type!='Polygon': continue
            T=op.up(sh.geometry.polygon.orient(r),0.).reshape(-1,3); a=pt(s0+T[:,0]-.3); b=pt(s0+T[:,0]+.3); t=b-a; t/=np.hypot(*t.T)[:,None]; o=np.c_[t[:,1],-t[:,0]]; O.append(np.c_[(a+b)/2+o*1.55,z+T[:,1]].reshape(-1,3,3))
    return np.concatenate(O),x
def build(fp):
    p=readings(); H=grid(p); yy,xx=np.mgrid[0:H.shape[0],0:H.shape[1]]; cx,cy=X0+(xx+.5)*Q,Y0+(yy+.5)*Q; T=[]
    own=biggest(fp[I]).simplify(.3); main=own-sh.box(24186.6,20970,24215,21008)-sh.Polygon([(24118,20954.6),(24178.5,20985),(24190,20925),(24100,20925)]); main=biggest(main)
    can=(H>25.3)&(H<32.6)&(cx<24072)&(cy>21040)&(cy<21110); can=biggest(sh.union_all(region(can))); hole=max((sh.Polygon(r) for r in can.interiors),key=lambda q:q.area) if can.interiors else None
    low=(H<18)&(cx>24016)&(cx<24052)&(cy>21064)&(cy<21101); hole=hole or biggest(sh.union_all(region(low))); can=sh.Polygon(can.exterior)
    skin=biggest(sh.union_all([main,can.buffer(.3)]).buffer(2.5).buffer(-5).buffer(2.5)); X=smooth(dense(skin.exterior),2.5); skin=sh.Polygon(X); t1,b1=along(X,BAND,2,3); hole=sh.Polygon(smooth(dense(hole.exterior),2))
    roof=biggest(sh.union_all(region((H>34.5)&sh.contains_xy(main.buffer(.5),cx,cy),2.5))).intersection(skin.buffer(-.7)); roof=biggest(roof.buffer(-2).buffer(2)); Y=smooth(dense(roof.exterior),3); roof=sh.Polygon(Y); gl,=along(Y,GLASS,2)
    near=lambda V,X,v:v[sh.STRtree(sh.points(X)).nearest(sh.points(V))]
    J=lambda V:H[np.clip(((V[:,1]-Y0)/Q).astype(int),0,H.shape[0]-1),np.clip(((V[:,0]-X0)/Q).astype(int),0,H.shape[1]-1)]; N=outward(Y); rim=smooth(np.maximum(J(Y-N*2.2),36.5),6); led=near(Y,X,t1); b2=led+.2+gl
    def ease(V): d=np.hypot(V[:,None,0]-X[None,:,0],V[:,None,1]-X[None,:,1])+.05; w=d**-3; return (w*b1).sum(1)/w.sum(1)     # the underside, eased between the edges around it
    glass=main.buffer(-1.6).buffer(-3).buffer(3).intersection(sh.affinity.scale(skin,1,1).buffer(-1.4)); glass=biggest(glass); W=dense(glass.exterior); wb=ease(W)
    # the lower band runs around the building and out over the plaza as the canopy
    T.append((band(X,b1,t1,np.full(len(X),1.05)),LATTICE)); T.append((sheet(skin-hole-roof.buffer(-.5),lambda V:near(V,X,t1)),SOFFIT)); U=skin-hole-glass.buffer(-.3); T.append((sheet(U,ease,False),SOFFIT))
    h=np.asarray(hole.exterior.coords)[:-1]; h=h if sh.LinearRing(h).is_ccw else h[::-1]; T.append((so.loft([np.c_[h,ease(h)],np.c_[h,near(h,X,t1)+.35]],(False,False))[:,::-1],LATTICE))
    T.append((so.loft([np.c_[W,np.full(len(W),G0-1.5)],np.c_[W,wb+.3]],(False,False)),LOBBY)); T.append((sheet(glass,lambda V:np.full(len(V),11.)),SOFFIT))      # the ground floor, and the floor plan that keeps walkers out
    V=dense(roof.buffer(-.9).exterior); T.append((so.loft([np.c_[V,near(V,X,t1)-.4],np.c_[V,near(V,Y,b2)+.6]],(False,False)),LOBBY))
    T.append((band(Y,b2,rim,1.3+.0*rim),LATTICE)); T.append((sheet(roof-roof.buffer(-1.5),lambda V:near(V,Y,b2),False),SOFFIT))
    # the roof: steel at the rim, planted inside
    pad=biggest(sh.union_all(region((H>57.6)&(cx>24095)&(cx<24145)&(cy>21000)&(cy<21040),.8))).minimum_rotated_rectangle; inp=sh.contains_xy(pad.buffer(2.5),cx,cy); top=float(np.median(H[sh.contains_xy(pad,cx,cy)]))+.1
    S=gaussian_filter(np.where(H>34,H,np.nan_to_num(H,nan=40)),2); S=np.where(inp,np.minimum(S,top-.5),S); r=[Y]; from scipy.spatial import Delaunay
    for d in (2,4.5): r.append(dense(biggest(roof.buffer(-d)).exterior,1.6))
    inn=roof.buffer(-6); a,b=np.meshgrid(np.arange(X0,X1,3.),np.arange(Y0,Y1,3.)); g=np.c_[a.ravel(),b.ravel()]; g=g[sh.contains_xy(inn,*g.T)]; V=np.concatenate([*r,g]); Z=S[np.clip(((V[:,1]-Y0)/Q).astype(int),0,H.shape[0]-1),np.clip(((V[:,0]-X0)/Q).astype(int),0,H.shape[1]-1)]; Z[:len(Y)]=rim
    E=Delaunay(V).simplices; c=V[E].mean(1); E=E[sh.contains_xy(roof,*c.T)]; c=V[E].mean(1); P=np.c_[V,Z][E]; n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0])[:,2]; P[n<0]=P[n<0][:,::-1]; ins=sh.contains_xy(biggest(roof.buffer(-4.4)),*c.T); T+=[(P[~ins],LATTICE),(P[ins],SEDUM)]
    T.append((so.prism(pad,56,top),PALE))
    # the two lower wings behind, and the planted roof over the subway stairs
    for w in sh.get_parts(own-skin.buffer(.05)):
        if w.geom_type=='Polygon' and w.area>40: w=w.simplify(.4); z=H[sh.contains_xy(w.buffer(-1),cx,cy)]; T.append((so.prism(w,9.6,float(np.quantile(z,.25))),13))
    s=biggest(sh.union_all(region((H>14.8)&(H<22)&(cx>23990)&(cx<24016)&(cy>21098)&(cy<21126),.8))); K=dense(s.exterior,1.2); m=sh.contains_xy(s.buffer(-1),cx,cy)&(H>15)&(H<18.8); A_=np.linalg.lstsq(np.c_[cx[m]-24000,cy[m]-21110,np.ones(m.sum())],H[m],rcond=None)[0]; z=lambda V:np.clip((V-[24000,21110])@A_[:2]+A_[2],14.1,19.3); q=biggest(s.buffer(-.8)); a,b=np.meshgrid(np.arange(23985,24020,1.6),np.arange(21095,21130,1.6)); g=np.c_[a.ravel(),b.ravel()]; g=g[sh.contains_xy(q.buffer(-.6),*g.T)]; k2=dense(q.exterior,1.2)
    V=np.concatenate([k2,g]); E=Delaunay(V).simplices; E=E[sh.contains_xy(q,*V[E].mean(1).T)]; P=np.c_[V,z(V)][E]; n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0])[:,2]; P[n<0]=P[n<0][:,::-1]; T.append((P,SEDUM)); ed=smooth(z(K),1.5)+.35; T.append((so.loft([np.c_[K,np.full(len(K),13.)],np.c_[K,ed]],(False,False)),LATTICE)); T.append((sheet(s-q,lambda V:near(V,K,ed)),LATTICE)); T.append((so.loft([np.c_[k2,z(k2)-.6],np.c_[k2,near(k2,K,ed)]],(False,False))[:,::-1],LATTICE))
    name,wide=lettering(X,(24009.5,21077),25.9,2.7); T.append((name,BLUE))
    # the event screens: one over the doors, one around the far side of the opening
    c=np.array(hole.centroid.coords[0]); d=np.array([-.75,.66]); d/=np.hypot(*d); f=sh.LineString([c-d*60,c]).intersection(glass.exterior); a=max((np.array(q.coords[0]) for q in sh.get_parts(f)),key=lambda q:q@d); k=int(np.argmin(np.hypot(*(W-a).T))); o=outward(W)[k]; e=dense(hole.buffer(-.5).exterior,1.); e=np.roll(e,-int(np.argmax(e@d)),axis=0); n=len(e); e=e[int(n*.24):int(n*.80)]
    json.dump([['Barclays Center',*(a+o*.05).round(2).tolist(),16.8,round(float(np.arctan2(o[1],o[0])),3),22,4.8,.5,'barclays'],['Barclays Center',*c.round(2).tolist(),25.3,0,round(float(np.hypot(*np.diff(e,axis=0).T).sum()),1),4.4,.1,'barclays',e.round(2).tolist()]],open('work/shapes/arena.json','w'))
    return T,dict(canopy=round(can.area),opening_ft=[round(v/.3048) for v in sorted(np.hypot(*np.diff(np.asarray(hole.minimum_rotated_rectangle.exterior.coords)[:3],axis=0).T))],center=c.round(1).tolist(),name=round(wide,1),far=(5,True))
if __name__=='__main__':
    if '--fetch' in sys.argv: fetch()
    T,info=build(sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True))); print(info,'triangles',{k:0 for k in ()} or sum(len(t) for t,_ in T))
    for t,k in T: print(k,len(t),t.reshape(-1,3).min(0).round(1),t.reshape(-1,3).max(0).round(1),np.isnan(t).any())
