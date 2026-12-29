"""The new towers of Gowanus and lower Fourth Avenue, which the city's files give only as an outline and one height. Outlines are the city's; upper floors come from the
pieces OpenStreetMap contributors have mapped where there are any (work/gowanus_osm.pkl, ODbL) and otherwise from photographs and published floor counts. Wall colors, window
sizes and setbacks are read by eye from photographs (sources in bake/method.py), so they are drawn, not measured. A wall's paint number is 32 plus a row of FACADE in site/shaders.js."""
import pickle,numpy as np,shapely as sh,solids as so
W=lambda n:32+n
CREAM,CHAR,BRICK,DGLASS,LGLASS,NAVY,GRID544,GRID499,PLEAT,PLEATD,B125,COPPER,PALE,ARCH,TERRA,TAN,BLANK,MECH,FRAME,OXBLOOD,IRON,GOLD,STONE,PALEBASE,WGLASS,SBRICK=map(W,range(26))
ROOF,SLAB=W(26),W(27); N0=1082840
def ang(g):
    q=np.asarray(sh.minimum_rotated_rectangle(g).exterior.coords); d=np.diff(q,axis=0); d=np.r_[d,-d]; d=d/np.linalg.norm(d,axis=1)[:,None]; u=d[np.argmax(d@[.88,-.47])]; return u,np.array([-u[1],u[0]])
class Lot:
    "local coordinates: a runs from the west end of the lot to the east, b from the south to the north, both in meters"
    def __init__(s,g,base):
        s.g=max(sh.get_parts(g),key=lambda q:q.area); s.base=base; s.u,s.v=ang(s.g); X=np.asarray(s.g.exterior.coords)@np.c_[s.u,s.v]; s.o=X.min(0); s.A,s.B=np.ptp(X,axis=0); s.T={}; s.area(s.g,1.2,ROOF)
    def rect(s,a0,a1,b0,b1): o=s.o; return sh.Polygon([(o[0]+a)*s.u+(o[1]+b)*s.v for a,b in ((a0,b0),(a1,b0),(a1,b1),(a0,b1))])
    def frac(s,a0,a1,b0,b1): return s.rect(a0*s.A,a1*s.A,b0*s.B,b1*s.B)
    def add(s,t,k): s.T.setdefault(k,[]).append(np.asarray(t,float))
    def area(s,g,z,k):
        import osmparts as op
        s.add(op.up(g,s.base+z),k)
    def up(s,g,z1,style,z0=None,cap=ROOF):
        "walls of one piece, each wall two triangles as wide and high as the wall itself: the page measures them to space the windows"
        for p in sh.get_parts(g):
            if p.geom_type!='Polygon' or p.area<3: continue
            p=sh.geometry.polygon.orient(sh.simplify(p,.25)); lo=s.base-1.5 if z0 is None else s.base+z0
            for r in (p.exterior,*p.interiors):
                X=np.asarray(r.coords)
                for a,b in zip(X,X[1:]):
                    d=b-a; l=np.hypot(*d)
                    if l<.05: continue
                    k=style(np.array([d[1],-d[0]])/l) if callable(style) else style; h=s.base+z1; s.add([[[*a,lo],[*b,lo],[*b,h]],[[*a,lo],[*b,h],[*a,h]]],k)
            s.area(p,z1,cap)
    def balconies(s,g,z0,n,fh,spots,deep=1.7,wide=4.):
        "slabs wrapped around chosen corners of a rectangle, one a floor"
        X=np.asarray(sh.geometry.polygon.orient(g).exterior.coords)[:-1]
        for c in spots:
            p=X[c%len(X)]; q=[(X[(c+j)%len(X)]-p) for j in(-1,1)]; q=[e/np.linalg.norm(e) for e in q]; o=-(q[0]+q[1]); foot=sh.union_all([sh.Polygon([p,p+q[0]*wide,p+q[0]*wide-q[1]*deep,p-q[1]*deep]),sh.Polygon([p,p+q[1]*wide,p+q[1]*wide-q[0]*deep,p-q[0]*deep]),sh.Polygon([p,p-q[0]*deep,p+o*deep,p-q[1]*deep])]).buffer(.01)
            foot=max(sh.get_parts(foot),key=lambda f:f.area)
            for i in range(n): z=s.base+z0+i*fh; s.add(so.prism(foot,z-.24,z,True),SLAB)
    def done(s,mat,far=(9,True)): return dict(T=[(np.concatenate(t),k) for k,t in s.T.items()],info=dict(far=far),how='drawn',mat=76+mat)
top=lambda n,gr=5.,fh=3.05:gr+n*fh+.9
rnd=lambda g,r:g.buffer(-r,join_style=2).buffer(r,quad_segs=2)
def parts(O,g,lo=0): return [(w&g if (w&g).area>.7*w.area else w,float(t.get('height',0)),float(t.get('min_height',0))) for w,t in O if 'building:part' in t and sh.intersection(w,g).area>.5*w.area and float(t.get('height',0))>lo]
def build(fp,extra,base):
    O=pickle.load(open('work/gowanus_osm.pkl','rb')); out={}; L=lambda i:Lot(fp[i],base(i))
    named=lambda g,h:next(w for w,t in O if 'building:part' not in t and t.get('height')==h and sh.intersection(w,g).area>.5*w.area)
    # 420 Carroll Street, FXCollaborative: a pale tower with a gold top on the canal, a charcoal one behind it, a stone-colored base
    l=L(886684); l.up(l.g,8.6,STONE); t=Lot(named(l.g,'68.3'),l.base); d=named(l.g,'52.3')
    w=t.g.buffer(-1.4,join_style=2); l.up(w,top(14),CREAM,8.6); l.up(w&t.frac(.08,.95,.22,1),top(17),CREAM,8.6); core=w&t.frac(.2,.93,.3,.9); l.up(core,top(18),CREAM,8.6); l.up(core.buffer(-1.6,join_style=2),65.4,GOLD); l.up(core&t.frac(.42,.85,.45,.75),68.3,GOLD)
    q=Lot(d,l.base); d=d.buffer(-.8,join_style=2); l.up(d,top(3),STONE); l.up(d&q.frac(.0,1,.06,.93),top(15),CHAR,8.6); l.up(q.frac(.25,.7,.3,.7),55,MECH); out[886684]=l.done(20)
    # 395 Carroll Street, the taller half of the Westmark, Hamish Whitefield: brick to the seventh floor, glass above with balconies around the corners
    l=L(877996); l.up(l.g,top(6),BRICK); l.up(l.g.buffer(-2.2,join_style=2),top(7),BRICK); a0=.5*l.A; hi=l.rect(a0,l.A-4,.42*l.B,.86*l.B); lo=l.rect(a0,l.A-7,.1*l.B,.42*l.B); l.up(hi,top(20,fh=3.),WGLASS); l.up(lo,top(15,fh=3.),WGLASS); l.up(l.rect(a0+6,l.A-14,.5*l.B,.74*l.B),68.6,MECH)
    l.balconies(hi,5+8*3.,13,3.,(0,1,2,3)); l.balconies(lo,5+8*3.,8,3.,(0,1)); out[877996]=l.done(32)
    # its nine-story neighbor, once 325 Bond Street
    l=L(882045); l.up(l.g,top(6,4.4),BRICK); l.up(l.g.buffer(-2.4,join_style=2),top(7,4.4)-.5,BRICK); out[882045]=l.done(1)
    # Nevins Landing, Fogarty Finger: a pale brick base with some arched windows, white concrete towers with rounded corners
    for i,n,m,cut in ((858208,16,12,.72),(884050,21,16,.74)):
        l=L(i); l.up(l.g,top(5),PALE); lo=rnd(l.frac(.09,.86,.13,.86),5); hi=rnd(l.frac(.24,.86,.13,cut+.1),5); l.up(lo,top(m),ARCH); l.up(hi,top(n),ARCH); l.up(l.frac(.42,.7,.32,.6),top(n)+4.2-(1.2 if n>20 else 0),PALEBASE); out[i]=l.done(39)
    # Society Brooklyn, SLCE: brick bases on a concrete ground floor, dark glass towers set back from the canal, tall blank tops
    for i,tw,st,cap,bal in ((878125,(.2,.62,.52,.92),(.62,.72,.56,.92),(.3,.52,.62,.82),(0,1,2,3)),(879966,(.18,.6,.3,.9),(.6,.72,.42,.9),(.28,.5,.46,.7),(0,))):
        l=L(i); l.up(l.g,top(3,5.6),SBRICK); l.up(l.g.buffer(-3,join_style=2),top(4,5.6),DGLASS); hi=l.frac(*tw); l.up(hi,top(17,5.6,3.2),DGLASS); l.up(l.frac(*st),top(12,5.6,3.2),DGLASS); l.up(l.frac(*cap),68.6,PALEBASE); l.balconies(hi,5.6+5*3.2,12,3.2,bal,1.6,5.5); out[i]=l.done(35)
    # Douglass Port and Union Channel, Fogarty Finger: pleated fronts, whose folds are in the city's outline, tied by pale bands
    l=L(880559); l.up(l.g,top(11,4.6,3.),PLEATD); l.up(l.g.buffer(-1.2,join_style=2),top(12,4.6,3.),PLEAT); l.up(l.frac(.3,.55,.3,.6),45.5,MECH); out[880559]=l.done(20)
    l=L(883394); l.up(l.g,top(6,4.4,2.95),PLEAT); l.up(l.g.buffer(-2.6,join_style=2),28.6,NAVY); [l.up(l.frac(*q)&l.g.buffer(-4),30.6,MECH) for q in ((.55,.72,.25,.4),(.7,.86,.5,.68))]; out[883394]=l.done(51)
    # 499 President Street, SLCE: a beige grid of wide windows over a dark ground floor, set back at the top as mapped
    l=L(883135); [l.up(w,h,MECH if w.area<100 else GRID499,None if z<6 else z) for w,h,z in parts(O,l.g)]; out[883135]=l.done(25)
    # 125 Third Street, Fogarty Finger: gray-tan brick with rounded corners, two floors taller at its west end
    l=L(883520); l.up(l.g,top(3,4.6,3.),B125); X=l.g; l.up(rnd(X&l.frac(0,.5,0,1),3),top(13,4.6,3.),B125); l.up((X&l.frac(.45,.97,.05,1)).buffer(-.8,join_style=2),top(11,4.6,3.),B125); out[883520]=l.done(17)
    # 363 and 365 Bond Street, Hill West: brick along the water, a beige-framed glass tower and a dark one, with every setback mapped
    for i,tw,mat in ((877865,FRAME,5),(883793,IRON,20)):
        l=L(i); l.up(l.g,4.6,OXBLOOD)
        for w,h,z in parts(O,l.g): l.up(w,h,MECH if w.area<75 else tw if h>26 else OXBLOOD,None if z<6 else z)
        out[i]=l.done(mat)
    # 655 Union Street, on Fourth Avenue: dark metal, set back three times as mapped
    l=L(885617); [l.up(w,h,MECH if w.area<30 else NAVY,None if z<6 else z) for w,h,z in parts(O,l.g)]; out[885617]=l.done(37)
    # 164 Fourth Avenue: copper-colored bands between ribbons of glass
    l=L(884879); l.up(l.g,13.9,COPPER); [l.up(w,h,MECH if w.area<75 else COPPER) for w,h,z in parts(O,l.g)]; l.up(l.g&l.frac(.42,1,0,1),37.9,COPPER); l.up((l.g&l.frac(.42,1,0,1)).buffer(-2.2,join_style=2),53.3,COPPER); out[884879]=l.done(9)
    # 544 Carroll Street, Avery Hall: a pale metal grid of large windows, its top three floors set back from the avenue
    l=L(886812); l.up(l.g,top(11,4.6),GRID544); l.up((l.g&l.frac(0,.88,.06,1)).buffer(-.6,join_style=2),top(14,4.6),GRID544); out[886812]=l.done(42)
    # 288 Fourth Avenue: a terra cotta front on the avenue, charcoal panels on the sides
    l=L(887457); f=lambda n:TERRA if abs(n@l.u)>.7 else BLANK; l.up(l.g,top(4,4.),f); l.up(l.frac(.22,1,0,1)&l.g,top(12,4.),f); l.up(l.frac(.4,.62,.25,.75),43.8,BLANK); out[887457]=l.done(6)
    # 335 Bond Street, Maison Bond: pale brick with a few arched windows
    l=L(887126); l.up(l.g,top(6,5.2,3.1),PALE); l.up(l.g.buffer(-1,join_style=2),25.7,PALE); out[887126]=l.done(15)
    # Anagram Gowanus, 450 Union Street, SO-IL: greenish tan brick that climbs in steps from Bond Street to the canal. The outline is its tax lot's
    k,e=next((k,e) for k,e in enumerate(extra) if e['bin']==3429697); l=Lot(e['g'],e['base']+.3); S=((0,.1,6),(.1,.19,7),(.19,.28,8),(.28,.36,10),(.36,.44,13),(.44,.52,15),(.52,.6,17),(.6,.68,18),(.68,.8,20),(.8,.88,17),(.88,.95,13),(.95,1,9)); l.up(l.g,top(5,fh=3.1),TAN)
    for a,b,n in S: l.up(l.frac(a,b,.12 if n<14 else .22,1)&l.g,min(top(n-1,fh=3.1),66),TAN)
    l.up(l.frac(.69,.77,.45,.8),68,MECH); out[N0+k]=l.done(20); return out
