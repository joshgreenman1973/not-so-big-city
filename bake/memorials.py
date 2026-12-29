"""Five monuments the building file gets wrong: Grant's Tomb, the Soldiers' and Sailors' Monument, the High Bridge Water Tower, Green-Wood Cemetery's gate, and the Prison Ship Martyrs
Monument, which it leaves out. Positions, widths and heights are read off the 2017 laser scan (bake/scanspot.py puts the readings in work/shapes/spots/). What a scan can't show, such as how many
columns there are, comes from the Landmarks Preservation Commission's reports LP-0900, LP-0932, LP-0319 and LP-0149. Carving is simplified.
Usage: memorials.py add (once: puts the Martyrs Monument at the end of the added buildings), shape (after monuments.py; then onetile.py with the numbers it prints, far.py, pack_misc.py), names (after labels.py and explore.py)."""
import sys; sys.path.insert(0,'bake'); import pickle,numpy as np,shapely as sh,solids as so
GRANT,SAILORS,TOWER,GATE=1073926,880913,815315,571322; MARTYRS_BIN=3388338
BRONZE,MARBLE,STONE,STEEL,WHITE,BROWN,DARK=11,4,7,8,3,13,17
class Kit:
    def __init__(s,c,deg): a=np.radians(deg); s.c=np.asarray(c,float); s.u=np.array([np.cos(a),np.sin(a)]); s.v=np.array([-s.u[1],s.u[0]]); s.T=[]
    def at(s,x,y): return s.c+s.u*x+s.v*y
    def add(s,t,k): s.T.append((t,k))
    def box(s,x,y,L,W,z0,z1,k): s.add(so.box(s.at(x,y),s.u,L,W,z0,z1),k)
    def ring(s,x0,y0,x1,y1,z): return np.array([[*s.at(x,y),z] for x,y in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))])
    def lathe(s,x,y,prof,n,k,a0=0.): s.add(so.lathe(s.at(x,y),prof,n,a0),k)
    def spin(s,prof,n,k,a0=0.): s.lathe(0,0,prof,n,k,a0)
    def around(s,r,a,L,W,z0,z1,k): e=np.array([np.cos(a),np.sin(a)]); s.add(so.box(s.c+e*r,[-e[1],e[0]],L,W,z0,z1),k)
    def roof(s,x0,y0,x1,y1,z0,z1,k,along='x',hip=0.):
        if along=='x': m=(y0+y1)/2; top=np.array([[*s.at(x,y),z1] for x,y in ((x0+hip,m-.05),(x1-hip,m-.05),(x1-hip,m+.05),(x0+hip,m+.05))])
        else: m=(x0+x1)/2; top=np.array([[*s.at(x,y),z1] for x,y in ((m-.05,y0+hip),(m+.05,y0+hip),(m+.05,y1-hip),(m-.05,y1-hip))])
        s.add(so.loft([s.ring(x0,y0,x1,y1,z0),top]),k)
    def panel(s,x,y,w,z0,z1,k,side='y',th=.12):
        "a pointed window or door lying on a wall"
        t=np.linspace(0,1,5); h=min(w*.9,(z1-z0)*.5); P=sh.Polygon([(-w/2,0),(w/2,0),*[(w/2*np.cos(a*np.pi/2),z1-z0-h+h*np.sin(a*np.pi/2)**.8) for a in t],*[(-w/2*np.sin(a*np.pi/2),z1-z0-h+h*np.cos(a*np.pi/2)**.8) for a in t[1:]]]).buffer(0)
        s.add(so.slab(P,(*s.at(x,y),z0),s.u if side=='y' else s.v,th),k)
def column(k,x,y,r,z0,z1,c,n=14,ionic=False):
    h=z1-z0; k.lathe(x,y,[(r*1.25,z0),(r*1.25,z0+h*.03),(r,z0+h*.04),(r*.97,z0+h*.4),(r*.82,z1-h*.07),(r*1.2,z1-h*.03),(r*1.2,z1)] if ionic else [(r,z0),(r*.97,z0+h*.4),(r*.8,z1-h*.08),(r*1.2,z1-h*.035),(r*1.2,z1)],n,c)
def grant():
    k=Kit((25139.11,35552.91),-21.); C=MARBLE; b=lambda x,y,L,W,a,z,c=C:k.box(x,y,L,W,a,z,c); g=39.2; H=13.45
    b(0,0,2*H+2.6,2*H+2.6,g,41.2); b(0,0,2*H+1.7,2*H+1.7,41.2,42.7); b(0,0,2*H-.9,2*H-.9,42.7,58.4); b(0,0,2*H+1.6,2*H+1.6,58.,58.35); b(0,0,29.9,29.9,58.35,58.8); b(0,0,27.6,27.6,58.8,60.55)
    w=sh.box(-13.95,-13.95,13.95,13.95); w=w-w.buffer(-.75,join_style=2); X=so.prism(w,60.5,61.3).reshape(-1,3); k.add(np.c_[k.c+X[:,:1]*k.u+X[:,1:2]*k.v,X[:,2]].reshape(-1,3,3),C)
    # Doric half-columns on three sides under a band and a small cornice, with small square windows between them, and corner piers
    for i in range(4):
        e,f=((1,0),(0,1),(-1,0),(0,-1))[i]; p=lambda t,o:(e*o-f*t,f*o+e*t); L=lambda l,w:(w,l) if e else (l,w)
        for t in (-1,1): b(*p(t*11.75,H-.25),*L(3.4,1.),42.7,58.)
        b(*p(0,H-.2),*L(27.3,1.2),50.9,53.3); b(*p(0,H-.1),*L(27.9,1.9),53.3,53.85); b(*p(0,H-.25),*L(9.5,.75),55.2,57.2)
        if i==3: continue
        for t in np.linspace(-9.,9.,6): column(k,*p(t,H-.25),.83,42.7,50.9,C)
        for t in np.linspace(-7.2,7.2,5): b(*p(t,H-.43),*L(1.15,.2),47.2,48.5,DARK)
    # the portico to the south: ten columns in two rows, and its steps
    b(0,-16.4,20.6,5.4,g,42.7); b(0,-16.55,20.,4.1,50.9,53.2); b(0,-16.55,20.9,4.6,53.2,53.75)
    for x in np.linspace(-9.,9.,6): column(k,x,-17.75,.83,42.7,50.9,C); b(x,-17.6,1.6,1.6,53.7,54.5)
    for x in (-9,-5.4,5.4,9): column(k,x,-14.95,.83,42.7,50.9,C)
    b(0,-13.05,3.,.3,42.7,48.6,BRONZE); b(-.3,-25.,19.4,14.,g,41.8)
    for i in range(6): b(-.3,-18.9-.42*i-.21,17.,.42,g,42.7-.19*(i+.5))
    for i in range(8): b(-.3,-32.-.4*i-.2,17.,.4,g,41.8-.21*(i+.6))
    for s in (-1,1): b(s*9.2-.3,-31.6,1.7,4.2,g,43.); k.lathe(s*9.2-.3,-31.6,[(.75,42.95),(.8,43.5),(.55,44.2),(.3,44.6),(.05,44.9)],8,C)
    # the drum: a pedestal, a ring of Ionic columns, and the inner wall that rises behind it to the stepped cone
    k.spin([(11.2,60.5),(11.2,61.7),(10.45,61.9),(10.3,65.5),(10.75,65.6),(10.75,65.95)],48,C); k.spin([(8.35,65.9),(8.35,77.4),(8.95,77.7),(8.95,78.2)],48,C)
    for a in np.arange(40)*2*np.pi/40: p=9.95*np.array([np.cos(a),np.sin(a)]); column(k,*p,.42,65.95,72.3,C,8,True)
    k.spin([(8.3,72.25),(10.45,72.3),(10.45,73.5),(11.25,73.9),(11.25,74.45),(8.3,74.75)],48,C)
    for a in np.arange(40)*2*np.pi/40: k.around(10.95,a,.5,.3,74.4,75.1,C)
    for a in np.arange(24)*2*np.pi/24: k.around(8.4,a,.4,.25,74.7,77.5,C)
    z=np.arange(78.2,86.1,.5); r=np.interp(z+.25,[78.2,79,80,81,82,83,84,85,86.2],[8.65,7.65,6.7,5.68,4.63,3.65,2.64,1.72,.85]); prof=[]
    for a,q in zip(z,r): prof+=[(q,a),(q,a+.499)]
    k.spin(prof+[(.55,86.2),(.05,86.6)],40,C); return k.T,dict(far=(5,True)),39.6
def sailors():
    k=Kit((23800.72,33179.31),0.); C=WHITE; S=np.radians(241.); g=25.
    k.spin([(8.5,g),(8.5,26.5),(8.,26.55),(8.,27.6),(7.7,27.65),(7.7,28.4),(6.95,28.45),(6.95,29.1),(6.6,29.3)],48,STONE)
    k.spin([(6.55,29.2),(6.5,32.3),(6.75,32.4),(7.1,32.8),(7.1,33.2),(5.95,33.3),(5.95,34.3),(5.7,34.4),(5.7,35.3)],48,C)
    for z in np.arange(30.,32.2,.7): k.spin([(6.4,z),(6.62,z+.08),(6.62,z+.58),(6.4,z+.66)],48,C)
    k.spin([(3.95,35.2),(3.95,46.4)],36,C)
    for z in np.arange(35.9,46.,.9): k.spin([(3.9,z),(4.05,z+.08),(4.05,z+.72),(3.9,z+.8)],36,C)
    for i in range(12): a=S+np.pi/12+i*np.pi/6; p=5.*np.array([np.cos(a),np.sin(a)]); r=.52; k.lathe(*p,[(.72,35.3),(.72,35.6),(r,35.75),(r*.97,40.5),(r*.85,45.),(r*1.05,45.1),(r*1.5,46.15),(r*1.5,46.4)],14,C)
    k.spin([(3.9,46.35),(5.6,46.4),(5.65,48.1),(6.1,48.5),(6.5,48.9),(6.5,49.35),(5.2,49.5),(5.1,51.8),(5.25,51.95),(4.,52.75),(2.6,53.6),(1.75,54.2)],48,C); k.spin([(1.3,54.),(1.2,54.7),(.7,55.1),(.55,55.6),(.85,56.),(.6,56.5),(.05,56.75)],12,C)
    for i in range(24): a=S+i*np.pi/12; k.around(6.,a,.75 if i%2 else .5,.25,49.3,50.95 if i%2==0 else 50.6,C)
    k.around(6.75,S,2.9,.7,29.2,33.6,C); k.around(7.1,S,1.7,.1,29.2,32.5,BRONZE); k.around(4.1,S,1.,.1,42.4,44.4,DARK); return k.T,dict(far=(5,True)),25.9
def tower(a0):
    k=Kit((27704.13,38783.84),0.); C=STONE; f=1/np.cos(np.pi/8); g=60.3; O=lambda p:[(r*f,z) for r,z in p]
    k.spin(O([(4.95,g),(4.95,62.1),(4.62,62.2),(4.6,66.2),(4.85,66.35),(4.75,66.8),(4.15,67.9)]),8,C,a0); k.spin(O([(4.1,67.8),(4.08,94.2),(4.45,94.5),(4.85,94.7),(4.85,95.15),(4.2,95.3),(4.2,102.8),(4.7,103.2),(5.15,103.5),(5.15,103.95)]),8,C,a0)
    k.spin(O([(5.25,103.9),(5.05,104.2),(4.2,105.),(3.5,106.),(2.95,107.),(2.5,108.),(2.25,109.),(2.15,109.7)]),8,STEEL,a0); k.spin(O([(1.75,109.6),(1.75,113.05)]),8,STONE,a0); k.spin(O([(2.7,112.95),(2.6,113.2),(1.95,113.9),(1.4,114.8),(.9,115.8),(.5,116.8),(.3,117.6)]),8,STEEL,a0); k.spin([(.14,117.5),(.08,121.),(.03,122.4)],6,STEEL); k.add(so.sphere((*k.c,118.6),.4,10,6),STEEL); k.box(0,0,1.7,.1,120.8,121.3,STEEL)
    def lancet(a,t,r,w,z0,z1,c,pop=.1):
        e=np.array([np.cos(a),np.sin(a)]); u=np.array([-e[1],e[0]]); n=np.linspace(0,np.pi,7); P=sh.Polygon([(-w/2,0),(w/2,0),*[(w/2*np.cos(q),z1-z0-w/2+w/2*np.sin(q)) for q in n]]); k.add(so.slab(P.buffer(0),(*(k.c+e*r+u*t),z0),u,pop),c)
    for i in range(8):
        a=a0+np.pi/8+i*np.pi/4
        for t in (-.85,.85): lancet(a,t,4.2,1.25,96.1,102.2,C,.3); lancet(a,t,4.24,.85,96.4,101.95,DARK,.3)
        for t in np.linspace(-1.6,1.6,5): k.add(so.box(k.c+np.array([np.cos(a),np.sin(a)])*4.35+np.array([-np.sin(a),np.cos(a)])*t,[-np.sin(a),np.cos(a)],.35,.75,93.8,94.6),C)
        lancet(a,0,1.76,.8,110.2,112.6,DARK)
        if i%2==0:
            for z in (71.,79.,87.): lancet(a,0,4.12,.95,z,z+3.1,C,.2); lancet(a,0,4.16,.6,z+.2,z+2.9,DARK,.2)
    return k.T,dict(far=(8,True)),61.2
def gate():
    k=Kit((22477.,18302.6),9.6); C=BROWN; R=STEEL; g=27.3; m=-.6; b=lambda x0,x1,y0,y1,a,z,c=C:k.box((x0+x1)/2,(y0+y1)/2,x1-x0,y1-y0,a,z,c)
    def pointed(w,s,h,n=9):
        "a pointed arch: width, height where it springs, height of its tip"
        t=np.linspace(0,1,n); r=((w/2)**2+(h-s)**2)/w; cx=w/2-r; e=np.arcsin((h-s)/r); q=[(cx+r*np.cos(e*a),s+r*np.sin(e*a)) for a in t]; return sh.Polygon([(-w/2,-1.5),(w/2,-1.5),*q,*[(-x,z) for x,z in q[::-1]]]).buffer(0)
    G0=28.3; sf=lambda P,x,y,th,c:k.add(so.slab(P,(*k.at(x,y),G0),k.u,th),c)
    for x in (-4.2,3.95):   # each gateway: a deep pointed arch, a relief under it, the lower door in that, and an open gable above
        W=5.6; A=pointed(4.7,5.2,9.9); sf(sh.box(-W/2,-1.,W/2,11.2).difference(A),x,m,3.6,C); D=pointed(4.,3.7,5.6); I=pointed(4.8,5.2,10.); sf(I.difference(D),x,m,1.2,C); sf(I.buffer(-.35).intersection(sh.box(-3,6.1,3,12)),x,m,1.5,MARBLE); sf(sh.box(-W/2,11.2,W/2,11.55),x,m,4.1,C)
        for s in (-1,1):
            y=m+s*1.75; V=sh.Polygon([(-2.75,8.),(2.75,8.),(0,17.2)])-A; V=V-sh.Polygon([(-1.05,12.),(1.05,12.),(0,15.4)]); [sf(q,x,y,.5,C) for q in sh.get_parts(V) if q.area>.1]; k.lathe(x,y,[(.12,45.3),(.4,45.7),(.1,46.1),(.02,46.8)],6,C)
    for x in (-8.35,7.85):   # the outer piers and their pinnacles
        b(x-1.25,x+1.25,m-2.9,m+2.9,g,33.4); b(x-1.1,x+1.1,m-2.3,m+2.3,33.4,39.3); b(x-1.3,x+1.3,m-2.5,m+2.5,39.3,39.7)
        for s in (-1,1): k.lathe(x,m+s*1.7,[(.5,39.6),(.5,42.2),(.7,42.3),(.05,45.4)],8,C)
        b(x-.8,x+.8,m-.8,m+.8,39.6,44.6); k.lathe(x,m,[(1.15,44.5),(1.15,45.1),(.75,45.3),(.12,49.2),(.3,49.4),(.02,49.9)],8,C)
    b(-1.55,1.35,m-2.6,m+2.6,g,33.6); b(-1.35,1.15,m-2.2,m+2.2,33.6,39.4); b(-1.5,1.3,m-2.4,m+2.4,39.3,39.75)
    for sx in (-1,1):   # the open niche, then the clock stage and the spire
        for sy in (-1,1): b(-.1+sx*1.05-.28,-.1+sx*1.05+.28,m+sy*1.35-.3,m+sy*1.35+.3,39.6,44.9); k.lathe(-.1+sx*1.15,m+sy*1.45,[(.32,44.8),(.32,48.6),(.45,48.7),(.03,51.4)],6,C)
        for y in (m-1.35,m+1.35): k.add(so.bar([*k.at(sx*7.4,y),41.2],[*k.at(sx*1.3,y),46.6],.42,.6),C)     # flying buttresses
    b(-1.35,1.15,m-1.6,m+1.6,44.7,45.3); b(-1.15,.95,m-1.2,m+1.2,45.3,50.6)
    for s in (-1,1): c=k.at(-.1,m+s*1.2); k.add(so.slab(sh.Point(0,0).buffer(.72),(*c,48.2),k.u,.16),MARBLE); k.panel(-.1,m+s*1.2,.9,45.5,47.2,DARK)
    k.lathe(-.1,m,[(1.75,50.5),(1.8,51.1),(1.2,51.4),(.85,53.),(.25,55.9),(.4,56.1),(.03,56.7)],8,C)
    # the office to the west and the chapel to the east, under slate roofs
    def wing(x0,x1,y0,y1,e,r,along='x',hip=0.):
        b(x0,x1,y0,y1,g,e); k.roof(x0-.3,y0-.3,x1+.3,y1+.3,e-.05,r,R,along,hip)
        if along=='y' and not hip:
            for y,s in ((y0,-1),(y1,1)): k.add(so.slab(sh.Polygon([(-(x1-x0)/2,0),((x1-x0)/2,0),(0,r-e-.25)]),(*k.at((x0+x1)/2,y-s*.1),e-.1),k.u,.5),C)
    wing(-31.,-17.7,-7.1,2.5,33.4,37.); wing(-17.7,-11.8,-8.4,3.3,33.4,39.4,'y'); wing(-30.2,-27.,-7.4,2.8,33.4,38.5,'y'); wing(-11.8,-9.3,-2.6,1.3,33.4,35.6); wing(8.9,11.8,-2.6,1.3,33.4,35.6); wing(11.7,17.3,-4.4,3.1,33.4,39.4,'y',2.4); wing(17.3,23.2,-2.4,1.4,33.4,35.7)
    for x,y0,y1,w,h in ((-25,-7.1,2.5,.9,32.4),(-22.6,-7.1,2.5,.9,32.4),(-20.2,-7.1,2.5,.9,32.4),(-14.75,-8.4,3.3,1.9,34.6),(-28.6,-7.4,2.8,1.1,33.),(14.5,-4.4,3.1,1.7,32.8),(19.4,-2.4,1.4,.9,32.2),(21.5,-2.4,1.4,.9,32.2)):
        for y in (y0,y1): k.panel(x,y,w+.4,29.7,h+.25,STONE,th=.1); k.panel(x,y,w,29.9,h,DARK,th=.16)
    return k.T,dict(far=(5,False)),28.3
def martyrs(a0=1.5):
    k=Kit((24090.12,22041.69),a0+45); C=MARBLE; b=lambda s,z0,z1:k.box(0,0,2*s,2*s,z0,z1,C)
    for s,z in ((7.8,31.65),(6.9,31.8),(5.9,31.95),(4.95,32.15),(4.2,32.4),(3.5,32.75)): b(s,30.6,z)
    k.spin([(3.2,32.7),(3.2,33.2),(2.95,33.5)],28,C); t=np.arange(40); z=np.array([33.4,36,40,45,50,55,60,63.6]); r=np.array([2.95,2.88,2.8,2.7,2.6,2.47,2.33,2.22])
    k.add(so.loft([np.c_[k.c[0]+(q-.17*(t%2))*np.cos(t*np.pi/20),k.c[1]+(q-.17*(t%2))*np.sin(t*np.pi/20),np.full(40,h)] for q,h in zip(r,z)]),C); k.spin([(2.2,63.5),(2.25,64.6),(2.4,64.7),(3.05,65.9),(3.05,66.05)],32,C); b(3.08,66.,66.95)
    k.spin([(2.5,66.9),(2.45,68.3),(1.9,68.7),(1.35,69.3),(1.,69.9)],20,C); k.spin([(.75,69.8),(.7,70.6),(1.,71.),(1.7,72.4),(2.05,73.3),(2.05,73.75),(1.3,73.95),(1.05,74.4),(.6,75.),(.05,75.4)],20,BRONZE); k.around(3.05,np.radians(a0+45),1.4,.12,32.75,35.2,BRONZE)
    P=[]
    for i in range(4):   # the four eagles on their short columns
        a=np.radians(a0+i*90); p=25.15*np.array([np.cos(a),np.sin(a)]); q=k.c+p; P.append(q); e=[so.box(q,k.u,1.3,1.3,30.6,31.9),so.lathe(q,[(.46,31.8),(.44,34.),(.5,34.1),(.5,34.2)],12),so.box(q,k.u,1.05,1.05,34.2,34.5)]; [k.add(x,C) for x in e]; k.add(so.lathe(q,[(.2,34.45),(.36,34.9),(.3,35.25),(.14,35.5),(.03,35.7)],8),BRONZE); k.add(so.box(q,k.u,1.1,.25,34.8,35.2),BRONZE)
    return k.T,dict(far=(6,True)),31.4
def octagon():
    "which way the tower's corners point"
    P=np.load('work/shapes/spots/tower.npy'); P=P[(P[:,3]!=7)&(P[:,2]>69)&(P[:,2]<94)]; d=P[:,:2]-[27704.13,38783.84]; r=np.hypot(*d.T); w=(r>3.6)&(r<5); d,r=d[w],r[w]; t=np.arctan2(d[:,1],d[:,0]); best=min(np.radians(np.arange(0,45,1.)),key=lambda a:np.std(r*np.cos((t-a)%(np.pi/4)-np.pi/8))); print('corners at',np.degrees(best)); return best
def index():
    X=pickle.load(open('work/newer/fix.pkl','rb'))['extra']; n=1082840; return next((n+i for i,e in enumerate(X) if e['bin']==MARTYRS_BIN),None)
def add():
    import shutil,os
    f='work/newer/fix.pkl'; q=pickle.load(open(f,'rb'))
    if index() is None:
        shutil.copy(f,'work/newer/fix_before_martyrs.pkl'); g=sh.Point(24090.12,22041.69).buffer(2.95); q['extra'].append(dict(bin=MARTYRS_BIN,g=g,h=43.,how='laser',year=1908,fl=0.,addr='100 WASHINGTON PARK',name="Prison Ship Martyrs' Monument",kind='yes',du=0.,bbl=0.,base=31.1,grade=31.6,S=[dict(g=g,z=74.,low=-1e6,rings=None,T=None)],i=None,det={3:'McKim, Mead & White'})); pickle.dump(q,open(f,'wb'))
        F=pickle.load(open('work/far.pkl','rb')); F.append((index(),31.1,43.,8,127,None)); pickle.dump(F,open('work/far.pkl','wb'))
    print('Martyrs Monument is',index())
def trees():
    "the scan's tall thin column had been taken for a tree; it and any others standing inside the five monuments come out"
    import nottrees as nt
    O=pickle.load(open('work/shapes/monuments.pkl','rb')); t=dict(np.load('work/trees.npz')); X=np.c_[t['x'],t['y']]; out=np.zeros(len(X),bool); F=[]
    for i in (GRANT,SAILORS,TOWER,GATE,index()):
        M=np.concatenate([q for q,_ in O[i]['T']]); w=(M[...,2].max(1)>M[...,2].min()+4)&(abs((M[:,1,0]-M[:,0,0])*(M[:,2,1]-M[:,0,1])-(M[:,1,1]-M[:,0,1])*(M[:,2,0]-M[:,0,0]))>.01); g=sh.union_all([sh.Polygon(q[:,:2]) for q in M[w]]).buffer(.4); q=sh.contains_xy(g,X[:,0],X[:,1]); out|=q; print(i,'trees inside',int(q.sum()),t['h'][q].round(1).tolist(),t['src'][q].tolist()); c=g.centroid; F.append(f'site/t/{int(c.x//500)}-{int(c.y//500)}.bin')
    nt.init(X,out); [print(f,nt.tile(f)) for f in F]; n=len(out); np.savez('work/trees.npz',**{k:v[~out] if len(v)==n else v for k,v in t.items()})
def shape():
    f='work/shapes/monuments.pkl'; O=pickle.load(open(f,'rb')); J={GRANT:grant,SAILORS:sailors,TOWER:lambda:tower(octagon()),GATE:gate}; m=index()
    if m: J[m]=martyrs
    from scipy.spatial import cKDTree
    for i,fn in J.items():
        T,info,g=fn(); O[i]=dict(T=T,info=info,how='laser',**({'mat':0} if i==m else {})); M=np.concatenate([t for t,_ in T]); n=np.linalg.norm(np.cross(M[:,1]-M[:,0],M[:,2]-M[:,0]),axis=1)/2; R=np.random.default_rng(1); c=R.choice(len(M),90000,p=n/n.sum()); a=np.sort(R.random((90000,2)),1); S=M[c,0]*a[:,:1]+M[c,1]*(a[:,1:]-a[:,:1])+M[c,2]*(1-a[:,1:])
        nm={GRANT:'grant',SAILORS:'sailors',TOWER:'tower',GATE:'gate'}.get(i,'martyrs'); P=np.load(f'work/shapes/spots/{nm}.npy'); P=P[(P[:,3]!=7)&(P[:,2]>g+1.5)]; hull=sh.MultiPoint(S[S[:,2]>g+6][:,:2]).convex_hull; P=P[sh.contains_xy(hull,P[:,0],P[:,1])]; d=cKDTree(S).query(P[:,:3])[0]; print(i,nm,'triangles',len(M),'top',round(S[:,2].max(),1),'readings',len(P),'distance to the shape, meters: half within',round(np.median(d),2),'nine in ten within',round(np.quantile(d,.9),2))
    pickle.dump(O,open(f,'wb')); print(*J)
def names():
    "cards, search and floating names"
    import json,gzip,pandas as pd; from reshape import read
    rd=lambda f:json.loads(gzip.open(f).read()); wr=lambda f,d:open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0)); row=lambda t,b:int(np.flatnonzero(read(f'site/t/{t}.bin')[0]['bin'][0].ravel()==b)[0])
    M='Prison Ship Martyrs’ Monument'; t='48-44'; j=row(t,MARTYRS_BIN); l=pd.read_csv('raw/lpc.csv.gz',low_memory=False); l=l[pd.to_numeric(l.bin,errors='coerce')==MARTYRS_BIN].iloc[0]; f=f'site/d/{t}.bin'; d=rd(f)[:j]; ok=lambda v:str(v) if isinstance(v,str) and v not in ('0','') else None
    d.append(['100 WASHINGTON PARK',M,ok(l.mat_prim),ok(l.arch_build),ok(l.style_prim),ok(str(l.date_combo)),ok(l.hist_dist),int(l.bbl),0]); wr(f,d); print(d[-1])
    f=f'site/about/{t}.bin'; a=rd(f); a['i']=a['i'][:j]+[a['i'][row(t,3388341)]]; wr(f,a); print(a['z'][a['i'][j]])
    f='site/about/55-77.bin'; a=rd(f); k=str(row('55-77',1089162)); a['l'][k].sort(key=lambda q:q[0]!='High Bridge Water Tower'); wr(f,a)     # its own designation before those of the bridge and pool it stands near
    f='site/search/names.bin'; N=[q for q in rd(f) if q[3]!=MARTYRS_BIN]+[[M,24090,22042,MARTYRS_BIN,141,'100 WASHINGTON PARK']]; wr(f,N); W=json.load(open('site/labels.json'))
    for n,x,y,z,b,s,B in ((M,24090,22042,76,MARTYRS_BIN,19,'Brooklyn'),('Soldiers’ and Sailors’ Monument',23801,33179,57,1083332,17,'Manhattan'),('High Bridge Water Tower',27704,38784,123,1089162,17,'Manhattan'),('Green-Wood Cemetery Gate',22477,18302,57,3395901,17,'Brooklyn')):
        q=next(q for q in N if q[3]==b and q[0].replace("'",'’')==n); W=[w for w in W if w[0]!=n]+[[n,x,y,z,'l',s,B,[q[1],q[2],b,q[4]]]]
    W.sort(key=lambda o:-o[5]); json.dump(W,open('site/labels.json','w'),separators=(',',':'),ensure_ascii=False)
if __name__=='__main__': globals()[sys.argv[1]]()
