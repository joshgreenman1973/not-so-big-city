"""The outer courts of the U.S.T.A. Billie Jean King National Tennis Center, drawn by hand. The city's outlines wrap each court and its stands in one wall, so the shapes here are
read off the city's 2024 aerial photograph instead. Tall stands take their height from the 2017 laser scan where it caught them; small bleachers, umbrellas and most light masts are estimated by eye.
Frame: x across a court (toward the northeast), y along it (toward the northwest), heights above the court's own ground."""
from handkit import *
D=np.array([-.408,.913]); D=D/np.hypot(*D); E=np.array([D[1],-D[0]])
def make(tenniscourt,skin,facing):
    def aim(s,cx,cy,z):
        "draw in the court's own frame, with 0 at its ground"
        s.c=np.array([cx,cy],float); s.u=E; s.v=D; s.g=s.loc(max(sh.get_parts(s.fp0),key=lambda p:p.area)); s.o=z-s.base; s.color=[.66,.67,.68]
        p=s.plain; s.P=dict(green=p([.36,.56,.30]),blue=p([.16,.32,.58]),navy=p([.14,.21,.36]),bench=p([.66,.68,.70]),riser=p([.42,.44,.47]),side=p([.55,.57,.58]),aisle=p([.80,.80,.77]),deck=p([.72,.70,.66]),steel=p([.55,.57,.59]),lamp=p([.95,.95,.92]),fence=p([.13,.27,.20]),cloth=p([.94,.94,.92]))
    def quad(s,q,n,k):
        q=np.asarray(q,float)+[0,0,s.o]; m=np.cross(q[1]-q[0],q[2]-q[0]); q=q if m@np.asarray(n,float)>0 else q[::-1]; s.put([[q[0],q[1],q[2]],[q[0],q[2],q[3]]],k)
    def solid(s,P,z0,z1,k): s.solid(P,z0+s.o,z1+s.o,k)
    def stand(s,x0,x1,y0,y1,lo,hi,face,n,seat='bench',aisles=0,rail=.9):
        "rows of benches rising away from the side they face"
        P=s.P; along=face in 'ew'; W0,W1=(y0,y1) if along else (x0,x1); L=(x1-x0) if along else (y1-y0); sg=1 if face in 'wn' and along or face=='s' else -1
        org={'w':x0,'e':x1,'s':y0,'n':y1}[face]; f=lambda t,w,z:(org+sg*t,w,z) if along else (w,org+sg*t,z); nv=lambda t,w,z:(sg*t,w,z) if along else (w,sg*t,z); T=np.linspace(0,L,n+1); Z=np.linspace(lo,hi,n)
        for i in range(n):
            a,b,z,low=T[i],T[i+1],Z[i],-.6 if i==0 else Z[i-1]
            quad(s,[f(a,W0,z),f(a,W1,z),f(b,W1,z),f(b,W0,z)],(0,0,1),P[seat]); quad(s,[f(a,W0,low),f(a,W1,low),f(a,W1,z),f(a,W0,z)],nv(-1,0,0),P['riser'])
            for w,m in ((W0,-1),(W1,1)): quad(s,[f(a,w,-.6),f(b,w,-.6),f(b,w,z),f(a,w,z)],nv(0,m,0),P['side'])
            for w in np.linspace(W0,W1,aisles+2)[1:-1]: quad(s,[f(a-.05,w-.55,z+.05),f(a-.05,w+.55,z+.05),f(b,w+.55,z+.05),f(b,w-.55,z+.05)],(0,0,1),P['aisle'])
        quad(s,[f(L,W0,-.6),f(L,W1,-.6),f(L,W1,hi+rail),f(L,W0,hi+rail)],nv(1,0,0),P['side']); quad(s,[f(L,W0,hi),f(L,W1,hi),f(L,W1,hi+rail),f(L,W0,hi+rail)],nv(-1,0,0),P['side'])
    def court(s,x=0.,y=0.,L=39.4,W=21.4,wall=True):
        tenniscourt(s,x,y,.5+s.o,(0,1),L,W,s.P['green'],s.P['blue'],WHITE)
        if wall:
            R=sh.box(x-W/2,y-L/2,x+W/2,y+L/2); solid(s,R-R.buffer(-.18,join_style=2),0,1.4,s.P['fence'])
    def hedge(s,y,w=19.): solid(s,(-w/2,y-.5,w/2,y+.5),0,1.7,s.P['fence'])
    def mast(s,x,y,h=17.,z=0.):
        s.spin(x,y,[(.24,z-.8+s.o),(.15,h+s.o)],s.P['steel'],6)
        for q in (h-.9,h+.2): solid(s,(x-.35,y-1.5,x+.35,y+1.5),q,q+.75,s.P['lamp'])
    def bench(s,side,w=1.8,x=10.9):       # two short sets of three rows beside a court
        for y0,y1 in ((-17.,-2.5),(2.5,17.)): stand(s,x,x+w,y0,y1,.45,1.35,'w',3,rail=.1) if side=='e' else stand(s,-x-w,-x,y0,y1,.45,1.35,'e',3,rail=.1)
    def umbrellas(s,W,step=3.7,r=1.45):   # tables under umbrellas, spread over an area given in map meters
        G=sh.Polygon([(np.asarray(p)-s.c)@np.c_[s.u,s.v] for p in W]); x0,y0,x1,y1=G.bounds; rg=np.random.default_rng(7)
        for j,y in enumerate(np.arange(y0,y1,step*.87)):
            for x in np.arange(x0+(j%2)*step/2,x1,step):
                if rg.random()<.86 and G.contains(sh.Point(x,y)): s.spin(x,y,[(r,2.25+s.o),(.05,2.85+s.o)],s.P['cloth'],8); s.spin(x,y,[(.05,-.2+s.o),(.05,2.4+s.o)],s.P['steel'],3); s.spin(x,y,[(.55,.7+s.o),(.55,.78+s.o),(.02,.79+s.o)],s.P['bench'],6)
    H=15.4
    def upper(s,west,south,east=True):    # Courts 4, 5 and 6: back-to-back stands on the north, a raised walk between courts
        court(s); stand(s,-H+.1 if not west else -14.,H-.1 if east else 14.,20.,26.,.7,5.6,'s',8,aisles=3,rail=0.); stand(s,-H+.1 if not west else -14.,H-.1 if east else 14.,26.,31.,1.,5.6,'n',7,'navy',3,rail=0.)
        stand(s,-10.2,10.2,-20.-south,-20.,.7,4.8,'n',9,aisles=2)
        for o,wide in ((-1,not west),(1,east)):
            stand(s,*((10.9,13.3) if o>0 else (-13.3,-10.9)),-18.,18.,.5,1.9,'w' if o>0 else 'e',4,aisles=2,rail=.1)
            if wide: solid(s,(13.3,-20.,H,20.) if o>0 else (-H,-20.,-13.3,20.),-.6,2.1,s.P['deck'])
        for y in (-11.,11.): mast(s,-14.6,y,18.)
    def c4(s): aim(s,34827.3,28374.,4.62); upper(s,True,8.)
    def c5(s): aim(s,34855.5,28386.5,4.53); upper(s,False,7.); umbrellas(s,[(34865.2,28357.9),(34890.7,28369.2),(34885,28350.6),(34874.3,28348.9)],3.3)
    def c6(s): aim(s,34883.7,28399.,4.45); upper(s,False,8.,False); [mast(s,14.6,y,18.) for y in (-11.,11.)]
    def c12(s):       # the tall stand on the east side, 10 meters in the scan
        aim(s,34924.5,28356.8,4.85); court(s,W=19.); stand(s,9.7,28.4,-20.,20.,.6,9.6,'w',20,aisles=4); solid(s,(17.,-6.,19.6,6.),3.,6.1,s.P['aisle']); stand(s,-13.2,-9.7,-19.5,19.5,.5,1.9,'e',4,aisles=2,rail=.1); solid(s,(-16.6,-20.,-13.2,20.),-.6,2.2,s.P['deck'])
        mast(s,-17.1,-21.7,18.6); mast(s,-17.1,21.9,18.); mast(s,28.8,0.,17.); hedge(s,-20.6); hedge(s,20.6)
    def lower(s,n0,n1,west,east):         # courts along the south edge
        court(s); stand(s,n0,n1,20.,25.,.6,3.5,'s',6,aisles=2)
        if west: bench(s,'w')
        if east: bench(s,'e')
        hedge(s,-20.5); [mast(s,-13.8,y) for y in (-11.,11.)]
    def c7(s): aim(s,34938.,28297.9,5.76); lower(s,-13.5,8.5,False,True)
    def c8(s): aim(s,34963.3,28308.9,5.55); lower(s,-8.5,8.5,True,True)
    def c9(s): aim(s,34988.7,28320.4,5.33); lower(s,-8.5,19.,True,False); stand(s,10.9,19.5,-19.5,19.5,.6,4.6,'w',10,aisles=3); mast(s,20.2,11.); mast(s,20.2,-11.)
    def c13(s): aim(s,35042.6,28344.3,5.11); lower(s,-13.,8.5,False,True); stand(s,-17.,-10.9,-19.5,12.,.6,3.6,'e',7,aisles=2)
    def c14(s): aim(s,35068.1,28355.6,4.9); lower(s,-8.5,8.5,True,True)
    def c15(s): aim(s,35093.1,28366.9,4.68); lower(s,-8.5,8.5,True,True)
    def c16(s): aim(s,35118.4,28378.2,4.49); lower(s,-8.5,11.,True,False); [mast(s,13.6,y) for y in (-11.,11.)]
    def c10(s): aim(s,35058.6,28416.2,4.62); court(s); stand(s,-28.4,-10.9,-20.,20.,.6,8.4,'e',18,'navy',4); solid(s,(-20.5,-6.,-18.,6.),3.,5.2,s.P['aisle']); bench(s,'e',2.1); hedge(s,-20.5); hedge(s,20.5); [mast(s,14.9,y) for y in (-11.,11.)]
    def c11(s): aim(s,35086.1,28428.6,4.48); court(s); stand(s,10.9,26.2,-20.,20.,.6,7.7,'w',16,aisles=4); solid(s,(17.5,-6.,20.,6.),3.,5.2,s.P['aisle']); bench(s,'w',2.1); hedge(s,-20.5); hedge(s,20.5)
    def practice(s):
        aim(s,34826.,28438.9,4.69); X=[(np.array(p)-s.c)@np.c_[s.u,s.v] for p in ((34800,28427.6),(34813,28433.3),(34826,28438.9),(34839,28444.7),(34852,28450.4))]; solid(s,s.g-sh.unary_union([sh.box(x-5.49,y-11.89,x+5.49,y+11.89) for x,y in X]),-.5,.22,s.P['green'])
        for x,y in X: tenniscourt(s,x,y,.22+s.o,(0,1),23.78,10.98,s.P['green'],s.P['blue'],WHITE)
        solid(s,s.g-s.g.buffer(-.15,join_style=2),0,2.6,s.P['fence'])
    def court17(s):   # a sunken round bowl
        aim(s,35149.6,28426.5,2.49); P=s.P; O=np.array([.9,.6]); N=48; th=np.arange(N)*2*np.pi/N; U=np.c_[np.cos(th),np.sin(th)]; top=8.4-s.o; R=30.3
        def inner(k,z): t=np.minimum(18.7/np.maximum(abs(U[:,1]),1e-6),10.8/np.maximum(abs(U[:,0]),1e-6)); return np.c_[O+U*(t*k)[:,None],np.full(N,z+s.o)]
        ring=lambda r,z:np.c_[U*r,np.full(N,z+s.o)]
        tenniscourt(s,*O,.1+s.o,(0,1),37.4,21.6,P['green'],P['blue'],WHITE); s.put(skin([inner(1,0),inner(1,1.1)],'in'),P['fence'])
        A,B=inner(1,1.1),ring(22.4,4.2); s.put(skin([A,B],'up'),P['navy']); s.put(skin([ring(22.4,4.2),ring(23.6,4.2)],'up'),P['deck'])
        n=8; r=np.linspace(23.6,R-.6,n+1); z=np.linspace(5.,top-.9,n)
        for i in range(n): s.put(skin([ring(r[i],4.2 if i==0 else z[i-1]),ring(r[i],z[i])],'in'),P['riser']); s.put(skin([ring(r[i],z[i]),ring(r[i+1],z[i])],'up'),P['bench'])
        s.put(skin([ring(R-.6,z[-1]),ring(R-.6,top)],'in'),P['side']); s.put(skin([ring(R-.6,top),ring(R,top)],'up'),P['aisle']); s.put(skin([ring(R,-.5),ring(R,top)],'out'),P['side'])
        for i in range(0,N,4):
            w=np.array([-U[i][1],U[i][0],0])*.5
            for a,b,h in ((A[i],B[i],.1),(ring(23.6,5.2)[i],ring(R-.6,top-.7)[i],.12)): s.put(facing([[a-w+[0,0,h],a+w+[0,0,h],b+w+[0,0,h]],[a-w+[0,0,h],b+w+[0,0,h],b-w+[0,0,h]]],'up'),P['aisle'])
        for a in (45,135,225,315): q=np.array([np.cos(np.radians(a)),np.sin(np.radians(a))])*(R+1.); mast(s,*q,21.,1.6)
    def village(s):   # the middle food stand, and the tables and tents around it
        aim(s,35067.5,28505.,4.01); s.mass(s.g,3.4+s.o,s.wall([.45,.27,.22],[.45,.27,.22],3.2,(.6,.5),1,3.6,.9),cap=s.P['steel'],clip=False); tents=[]
        for i in range(4):
            for j in range(3):
                x,y=-10.5+i*7.,-1.+j*7.
                if (i,j) in ((0,0),(3,2)): continue
                tents.append(sh.box(x-3.6,y-3.6,x+3.6,y+3.6)); s.put(so.loft([s.ring(x-3.4,y-3.4,x+3.4,y+3.4,3.2+s.o),s.ring(x-1.2,y-1.2,x+1.2,y+1.2,4.1+s.o),s.ring(x-.05,y-.05,x+.05,y+.05,5.7+s.o)]),s.P['cloth'])
                for a in (-3.2,3.2):
                    for b in (-3.2,3.2): s.spin(x+a,y+b,[(.06,-.3+s.o),(.06,3.3+s.o)],s.P['steel'],3)
        T=sh.unary_union(tents); w=lambda g:sh.transform(g,lambda X:s.c+X[:,:1]*s.u+X[:,1:]*s.v)
        G=sh.Polygon([(35056.8,28554.5),(35099.5,28565.9),(35079.5,28477.3),(35050,28452.3),(35036,28473),(35048,28503),(35058,28524)])-w(T).buffer(1.8)-s.fp0.buffer(2.); [umbrellas(s,np.asarray(p.exterior.coords)[:-1],3.9) for p in sh.get_parts(G) if p.area>60]
    def indoor(s):    # one long gable roof running corner to corner, with open wells and a terrace of small courts
        aim(s,35169.,28534.,2.35); loc=lambda W:sh.Polygon([(np.asarray(p)-s.c)@np.c_[s.u,s.v] for p in W]); k=s.wall([.70,.71,.71],[.70,.71,.71],6.,(.72,.42),3,5.2,2.); roof=s.plain([.66,.67,.68]); seam=s.plain([.57,.58,.60]); clay=s.plain([.62,.33,.27])
        n=np.array([1.,-1.094])/1.482; m=np.array([1.094,1.])/1.482; h=lambda x,y:16.-.021*(x*m[0]+y*m[1])-.18*abs((x-10.5)*n[0]+y*n[1])
        terrace=loc([(35103,28536),(35124.5,28526),(35109.5,28476),(35070,28470),(35070,28480)]); wells=[loc(W) for W in ([(35116,28563.5),(35128,28558),(35127,28536),(35110,28534)],[(35166,28513.5),(35178,28508),(35168,28461),(35154,28468)])]
        cut=sh.unary_union([terrace,*wells]); body=s.g-cut; big=300.; p0=np.array([10.5,0.]); half=[sh.Polygon([p0-m*big,p0+m*big,p0+m*big+n*o*big,p0-m*big+n*o*big]) for o in (-1,1)]
        for o in half:
            for g in sh.get_parts(body&o):
                if g.geom_type!='Polygon' or g.area<3: continue
                g=sh.geometry.polygon.orient(sh.simplify(g,.2)); t=np.asarray(op.up(g,0.),float).reshape(-1,3); t[:,2]=h(t[:,0],t[:,1]); s.put(t,roof)
        for g in sh.get_parts(body):
            g=sh.geometry.polygon.orient(sh.simplify(g,.2))
            for r in (g.exterior,*g.interiors):
                r=sh.segmentize(r,30.); X=np.asarray(r.coords)
                for a,b in zip(X,X[1:]):
                    if np.hypot(*(b-a))>.05: s.put([[[*a,-1.5],[*b,-1.5],[*b,h(*b)+.5]],[[*a,-1.5],[*b,h(*b)+.5],[*a,h(*a)+.5]]],k)
        for t in np.arange(-100,101,9.):      # roof seams, running down from the ridge
            for o in (-1,1):
                l=sh.LineString([p0+m*t,p0+m*t+n*o*90]).buffer(.16,cap_style=2)&body.buffer(-.4)
                for g in sh.get_parts(l):
                    if g.geom_type=='Polygon' and g.area>.5: q=np.asarray(op.up(sh.geometry.polygon.orient(g),0.),float).reshape(-1,3); q[:,2]=h(q[:,0],q[:,1])+.16; s.put(q,seam)
        s.solid(terrace&s.g,-1.,3.2,clay)
        for w,f in zip(wells,(3.2,8.)):
            s.solid(w&s.g,-1.,f,s.P['deck']); c=np.array(w.centroid.coords[0])
            for a in (-14.,-5.,5.,13.): q=c+np.array([.05,.9])*a; s.box(*q,5.,4.,f,f+2.4,s.P['aisle'])
        ax=np.array([35113.,28503.]); u=np.array([15.,50.])/np.hypot(15.,50.)
        for i in range(-2,3): q=(ax+u*i*8.4-s.c)@np.c_[s.u,s.v]; r=lambda a,b:sh.affinity.rotate(sh.box(q[0]-a,q[1]-b,q[0]+a,q[1]+b),-7.,origin=tuple(q)); s.solid((r(5.5,2.75)-r(5.2,2.5))&terrace,3.1,3.32,WHITE); s.solid(r(.06,2.9),3.1,4.,DARK)
    F=dict(c4=(764853,c4),c5=(768908,c5),c6=(216951,c6),c12=(634375,c12),c7=(152445,c7),c8=(631208,c8),c9=(383091,c9),c13=(846263,c13),c14=(486025,c14),c15=(417040,c15),c16=(428359,c16),c10=(523760,c10),c11=(735196,c11),practice=(358512,practice),court17=(697168,court17),village=(184970,village),indoor=(407756,indoor))
    import pandas as pd; A=pd.read_pickle('work/attrs.pkl').bin.values; fp=np.load('work/fp_model.npy',allow_pickle=True)
    def wrap(i,f):
        def g(s): s.fp0=sh.from_wkb(fp[i]); f(s)
        return g
    return {'usta_'+n:(int(A[i]),wrap(i,f)) for n,(i,f) in F.items()}
