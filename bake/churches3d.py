"""Nine houses of worship drawn from photographs, on the city's own outlines. The heights of naves and towers follow the city's roof records and laser scan. Buttresses, windows and tracery are drawn to fit. Built by schools3d.py."""
import numpy as np,shapely as sh,solids as so
from handkit import *
def hall(s,x0,x1,y0,y1,aisle,za,ze,zr,k,kc,roof,ends='we',butt=None,bay=6.):
    "a nave with lower aisles, windows above them, a pitched roof and buttresses"
    c=(y0+y1)/2; s.mass((x0,y0,x1,y1),za,k,clip=False); a,b=y0+aisle,y1-aisle
    for q,r in ((y0,a),(b,y1)): s.put(so.loft([s.ring(x0,q,x1,r,za),(s.ring(x0,r-.05,x1,r,za+1.8) if q==y0 else s.ring(x0,q,x1,q+.05,za+1.8))]),roof)
    s.mass((x0,a,x1,b),ze,kc,za,clip=False); s.roof(x0,a,x1,b,ze,zr,roof,'x',0,.3)
    if butt is not None:
        n=max(2,int(round((x1-x0)/bay)))
        for i in range(n+1):
            x=x0+(x1-x0)*i/n
            for y,d in ((y0,-1),(y1,1)): s.box(x,y+d*.35,.9,1.3,-1.5,za-.6,butt); s.spin(x,y+d*.35,[(.5,za-.7),(.5,za+.6),(.05,za+3.)],butt,4,0)
def stpatrick(s):    # James Renwick Jr., 1879; spires 1888
    s.color=C=[.79,.77,.71]; s.trim=MARBLE; p=s.plain(C); k=s.tall(C,6.,2.2); kc=s.tall(C,6.,15.4); tr=s.tall(C,7.5,2.6)
    hall(s,-50,36,-17.5,17.5,8.6,13.2,24.6,33.8,k,kc,16,butt=p); s.mass((-14.5,-22.6,14.5,22.6),13.2,k,clip=False); s.mass((-7.6,-22.6,7.6,22.6),24.6,tr,clip=False); s.roof(-7.6,-22.6,7.6,22.6,24.6,33.8,16,'y',0,.3)
    for sd,q in (('s',-22.6),('n',22.6)): s.gable(sd,0,q,15.2,24.4,35.,p,0,MARBLE,2); s.rose(sd,0,q-.3 if sd=='s' else q+.3,20.5,3.6); s.door(sd,0,q,3.4,6.,.4,17,True,1.2); s.pinnacles(-7.6,q,7.6,q,25,8,.7,p)
    s.mass((36,-8.5,43,8.5),24.6,kc,clip=False); s.roof(36,-8.5,43.4,8.5,24.6,33.6,16,'x',4.); s.mass(sh.Point(37,0).buffer(12.4,4)&sh.box(37,-13,60,13),13.2,k,clip=False); s.mass((43,-5.6,54,5.6),17.,s.tall(C,3.8,2.2),clip=False); s.mass(sh.Point(54,0).buffer(5.6,2),17.,s.tall(C,3.8,2.2),clip=False); s.roof(43,-5.6,59,5.6,17,23,16,'x',4.)
    s.spin(0,0,[(1.6,33),(1.4,37),(.8,43),(.05,50)],16,8)
    F=-59.3; s.mass((F+1.,-9,-49,9),24.6,p,clip=False); s.gable('w',0,F+1,17.4,24.4,40.,p,0,MARBLE,8,rk=16); s.rose('w',0,F+.7,21.6,4.1,12)
    s.plate('w',sh.Polygon([(-5.6,0),(5.6,0),(5.6,10),(0,17.2),(-5.6,10)]),F+1,p,1.8); s.plate('w',s.arch(0,7.4,.8,12.6,True),F-.8,STONE,.2); s.plate('w',s.arch(0,5.4,.8,10.6,True),F-.9,DARK,.2); s.plate('w',sh.box(-2.2,.8,2.2,6.4),F-1.1,BRONZE,.2)
    for i in range(9): s.plate('w',sh.Polygon([(-7+i*1.75-.12,33.),(-7+i*1.75+.12,33.),(-7+i*1.75+.12,33.6),(-7+i*1.75-.12,33.6)]),F+.6,MARBLE,.2) if abs(-7+i*1.75)<5 else None
    for y in (-14.4,14.4):
        T=(F,y-5.1,F+10.2,y+5.1); s.mass(T,26.,s.tall(C,10,2.),clip=False); s.mass((T[0]+.3,T[1]+.3,T[2]-.3,T[3]-.3),43.,s.tall(C,10,27.4),25.9,clip=False); s.cornice(T,26.3,.4,.6); s.cornice(T,43.2,.2,.6); s.door('w',y,F,3.,5.4,.4,17,True,1.2)
        for x in (T[0],T[2]):
            for q in (T[1],T[3]): s.box(x,q,1.7,1.7,-1.5,43.,p); s.spin(x,q,[(1.1,42.6),(1.1,46.5),(1.35,46.8),(.05,55)],p,4,0)
        for sd,q,t in (('w',F,y),('e',F+10.2,y),('s',T[1],F+5.1),('n',T[3],F+5.1)): s.gable(sd,t,q+(.4 if sd in 'ws' else -.4),6.4,42.8,51.,p,0,MARBLE,1)
        s.spin(F+5.1,y,[(4.5,43),(4.5,55.4),(4.8,55.8),(4.5,56.4)],s.tall(C,3.,44.2),8,np.pi/8); s.spire(F+5.1,y,4.5,56,100.6,p)
        for a in np.arange(8)*np.pi/4+np.pi/8: s.spin(F+5.1+4.5*np.cos(a),y+4.5*np.sin(a),[(.45,52),(.45,57),(.05,62.5)],p,4,0)
def trinity(s):      # Richard Upjohn, 1846
    s.color=C=[.55,.42,.34]; s.trim=STONE; p=s.plain(C); s.trim=p; k=s.tall(C,5.2,2.); kc=s.tall(C,5.2,12.6); hall(s,-30,24,-8.4,15,5.4,10.6,17.,22.4,k,kc,17,butt=p,bay=5.4)
    s.mass(s.g&sh.box(-35,-23,-9,-8.4),11.,k); s.mass(s.g&sh.box(-35,15,-9,23),9.,k); s.mass(s.g&sh.box(18,-14,25,-8.4),9.,k); s.mass(s.g&sh.box(18,15,25,21),9.,k)
    T=(24,-2,34.2,8.2); c=(29.1,3.1); s.mass(T,30.,p,clip=False); s.mass((24.5,-1.5,33.7,7.7),44.,s.tall(C,4.4,31.6),29.9,clip=False); s.cornice(T,30.2,.35,.6); s.cornice((24.5,-1.5,33.7,7.7),44.2,.4,.7); s.crenel((24.5,-1.5,33.7,7.7),44.2,h=1.5,step=1.6)
    for x in (T[0],T[2]):
        for y in (T[1],T[3]): s.box(x,y,1.8,1.8,-1.5,38,p); s.box(x*.9+c[0]*.1,y*.9+c[1]*.1,1.5,1.5,38,45,p); s.spin(x*.92+c[0]*.08,y*.92+c[1]*.08,[(.95,44.5),(.95,48.5),(1.15,48.8),(.05,56)],p,8)
    s.spire(*c,4.3,44.2,84.4,p); s.box(*c,.25,.25,84,86.2,10); s.box(*c,.2,1.2,85,85.3,10)
    for i in range(4): a=i*np.pi/2; d=np.array([np.cos(a),np.sin(a)]); s.put(so.box(np.array(c)+d*3.5,(-d[1],d[0]),1.6,1.4,47,51.4),p)
    s.window('e',c[1],T[2],4.2,13.,24.,point=True,mull=3); s.rose('e',c[1],T[2],27.4,1.2,4); s.door('e',c[1],T[2],3.4,6.,.6,BRONZE,True,1.6); [s.window(sd,c[0],q,3.4,14,24,point=True,mull=2) for sd,q in (('s',T[1]),('n',T[3]))]
def stpaul(s):       # 1766, steeple 1796
    s.color=C=[.47,.44,.40]; s.trim=12; k=s.wall(C,C,4.9,(.36,.62),4,5.,1.2,'round',brick=False); B=(-19,-12,16,12); s.mass(B,11.,k,clip=False); s.cornice(B,11.5,.6,.8,12); s.roof(-19,-12,21,12,11.5,18.,17,'x',0,.5); s.parapet(B,11.5,.9,.2,CREAM)
    for x in (-19,16):
        for y in (-12,12):
            for j in range(9): s.box(x,y,2. if j%2 else 1.4,1.4 if j%2 else 2.,.2+j*1.2,1.2+j*1.2,12)
    P=sh.Polygon([(-12.4,11.5),(12.4,11.5),(0,18.4)]); s.plate('e',P,21,12,.5); s.plate('e',P.buffer(-1.,join_style=2),21.2,CREAM,.3); s.plate('w',P,-19,12,.4,0); s.solid((16,-12,21,12),10.2,11.5,12); s.solid((16,-12,21.4,12),-1,.5,STONE)
    for y in (-10.8,-3.7,3.7,10.8): s.spin(20.2,y,[(.85,.5),(.72,1.2),(.62,9.4),(.95,10.2)],12,12)
    s.window('e',0,16,4.4,2.,9.4,mull=2,frame=12); [s.door('e',y,16,1.8,3.4,.5,CREAM,True,.3,12) for y in (-7.2,7.2)]
    c=(-17.4,0); T=(-22,-4.6,-12.8,4.6); s.mass(T,20.,s.tall(C,9,3.,False),clip=False); s.cornice(T,20.4,.5,.7,12); T2=(-21.4,-4,-13.4,4); s.mass(T2,29.,s.tall([.55,.42,.35],8,21.4,False),20.3,clip=False); s.cornice(T2,29.4,.5,.8,12); s.pinnacles(-21.2,-3.8,-13.6,3.8,30,4,.5,12)
    for r,z0,z1 in ((3.1,29.4,37.4),(2.5,37.8,44.),(1.8,44.4,48.6)):
        s.spin(*c,[(r*.8,z0),(r*.8,z1)],DARK,8,np.pi/8); s.spin(*c,[(r*1.12,z1-.2),(r*1.2,z1+.5)],CREAM,8,np.pi/8)
        for i in range(8): a=i*np.pi/4+np.pi/8; s.spin(c[0]+r*np.cos(a),c[1]+r*np.sin(a),[(.32,z0),(.28,z1)],CREAM,8)
    s.spire(*c,1.7,49,63.5,8); s.spin(*c,[(.05,63.3),(.4,63.8),(.05,64.4)],10,8)
def grace(s):        # James Renwick Jr., 1846
    s.color=C=[.76,.73,.66]; s.trim=MARBLE; p=s.plain(C); k=s.tall(C,4.8,1.8); kc=s.tall(C,4.8,10.4); hall(s,-27,15,-14.5,6.5,5.2,8.8,14.6,20.6,k,kc,16,butt=p,bay=5.)
    s.mass((-2,-20,7,12),14.,s.tall(C,9,2.),clip=False); s.roof(-2,-20,7,12,14,20.4,16,'y'); [s.gable(sd,2.5,q,9.,13.9,21.2,p,0,MARBLE,1,win=(2.2,1.5,4.4,1,'p')) for sd,q in (('s',-20),('n',12))]
    low=s.g&sh.box(-31,-24,17,-14.5); s.mass(low,6.5,k); s.mass(s.g&sh.box(-15,6.5,15,17),7.,k); s.mass(s.g&sh.box(-5,11,15,22),12.,k); n=s.wall([.70,.67,.60],None,3.4,(.44,.6),2,4.,2.,'arch')
    for g,z in s.tiers:
        for q in sh.get_parts(g):
            if q.geom_type=='Polygon' and q.area>12 and q.centroid.x>15 and z<29: s.mass(q,z,n,clip=False)
    c=(-29.4,-4); T=(-33.8,-8.4,-25,.4); s.mass(T,20.,p,clip=False); s.mass((-33.4,-8,-25.4,0),33.,s.tall(C,4.,21.4),19.9,clip=False); s.cornice(T,20.3,.3,.6); s.crenel((-33.4,-8,-25.4,0),33.,h=1.4,step=1.6)
    for x in (T[0],T[2]):
        for y in (T[1],T[3]): s.box(x,y,1.5,1.5,-1.5,27,p); s.box(x*.93+c[0]*.07,y*.93+c[1]*.07,1.3,1.3,27,33.5,p); s.spin(x*.93+c[0]*.07,y*.93+c[1]*.07,[(.8,33),(.8,36.4),(1.,36.6),(.05,42.5)],p,4,0)
    s.spin(*c,[(3.5,33),(3.5,40.5),(3.8,40.8),(3.5,41.2)],s.tall(C,2.6,34),8,np.pi/8); s.spire(*c,3.5,41,70,p); s.rose('w',-4,T[0],16.,2.5,6); s.plate('w',sh.Polygon([(-7.6,0),(-.4,0),(-.4,8),(-4,13),(-7.6,8)]),T[0],p,1.4); s.plate('w',s.arch(-4,4.8,.4,9.4,True),T[0]-1.2,STONE,.2); s.plate('w',s.arch(-4,3.4,.4,8.2,True),T[0]-1.3,DARK,.2)
    [s.door('w',y,-27,2.2,4.,.3,17,True,.7) for y in (-11.8,3.6)]
def stthomas(s):     # Cram, Goodhue & Ferguson, 1914
    s.color=C=[.72,.69,.61]; s.trim=STONE; p=s.plain(C); k=s.tall(C,5.6,2.); kc=s.tall(C,5.6,18.4); s.mass(s.g,16.5,k); s.mass((-31,-5,38,12),30.4,kc,16.4,clip=False); s.roof(-31,-5,37.6,12,30.4,35.2,17,'x',0,.2)
    for x in np.arange(-31,27,5.7): [s.box(x,y,1.,1.6,16.4,28.6,p) for y in (-5.4,12.4)]; s.box(x,15.2,1.,.8,-1.5,15.6,p)
    F=39.; s.plate('e',sh.Polygon([(-3,16),(12.4,16),(12.4,31),(4.6,36.6),(-3,31)]),38.,p,1.); s.rose('e',4.7,38.5,24.4,4.2,12); s.solid((38,-1.6,40.4,11),-1.5,17.,p); s.crenel((38,-1.6,40.4,11),17.,h=1.4,step=1.5); s.plate('e',s.arch(4.7,7.8,.6,14.4,True),40.4,STONE,.2); s.plate('e',s.arch(4.7,5.8,.6,12.2,True),40.5,DARK,.2); s.plate('e',sh.box(2.7,.6,6.7,5.4),40.7,BRONZE,.2)
    for i in range(9): s.box(40.7,.5+i*1.05,.3,.45,14.8,16.4,MARBLE)
    T=(25.6,-15,37.4,-3.6); s.mass(T,26.,s.tall(C,11,6.),clip=False); s.mass((26,-14.6,37,-4),45.,s.tall(C,3.7,28.),25.9,clip=False); s.cornice(T,26.3,.25,.5); s.crenel((26,-14.6,37,-4),45.,h=1.8,step=1.7)
    for x in (T[0],T[2]):
        for y in (T[1],T[3]): s.box(x,y,2.,2.,-1.5,30.,p); s.box(x*.97+31.5*.03,y*.97-9.3*.03,1.6,1.6,30,45.,p); s.turret(x*.96+31.5*.04,y*.96-9.3*.04,1.,44,48.6,p,cone=1.6,ck=p)
    for y in (-3.,12.2): s.turret(38.,y,.9,20,34.,p,cone=4.,ck=p)
def stbart(s):       # Bertram Goodhue, 1919, with an older porch; dome 1930
    s.color=C=[.68,.46,.36]; L=[.74,.70,.61]; s.trim=STONE; p=s.plain(C); q=s.plain(L); k=s.wall(C,L,4.6,(.40,.44),2,5.4,5.5,'arch',band=L,every=1); lo=s.tall(L,5.2,2.,False)
    s.mass(s.g&sh.box(-33,-9,33,25),9.4,lo); s.mass((-28,2,30,22),25.6,s.tall(C,5.8,14.,False),clip=False); s.roof(-28,2,30,22,25.6,30.4,5,'x',0,.4); s.mass((-3.4,-5,17.4,29),25.6,p,clip=False); s.roof(-3.4,-5,17.4,29,25.6,31.,5,'y',0,.4); s.mass((-28,-5,-3.4,2),14.,s.tall(C,4.6,9.8,False),9.3,clip=False)
    for sd,w,t in (('s',-5,7),('n',29,7)): s.gable(sd,t,w,21,25.4,32.,p,0,STONE,1); s.rose(sd,t,w-.3 if sd=='s' else w+.3,20.4,4.8,12)
    s.gable('w',12,-28,20.4,25.4,31.6,p,0,STONE,1); s.window('w',12,-28.3,9.6,10.6,25.6,mull=4,trim=.7)
    s.solid((-32.4,-1,-28,24),-1.5,9.,q); s.cornice((-32.4,-1,-28,24),9.4,.4,.5)
    for y,w,h in ((12,5.6,6.),(4.2,3.8,4.6),(19.8,3.8,4.6)): s.plate('w',s.arch(y,w+1.6,-1,h+2.2),-32.4,MARBLE,.3); s.plate('w',s.arch(y,w,-.2,h+1.4),-32.6,BRONZE,.2)
    c=(7,12); s.spin(*c,[(9.6,28),(9.6,34.8),(10.1,35.2),(9.6,35.6)],s.tall(C,3.6,30.4,False),16); r=9.2
    for i in range(5):       # rings of tile in two colors
        a,b=np.pi/2*i/5.4,np.pi/2*(i+1)/5.4; z=lambda t:35.6+9.*np.sin(t); s.spin(*c,[(r*np.cos(a),z(a)),(r*np.cos((a+b)/2),z((a+b)/2)),(r*np.cos(b),z(b))],2 if i%2==0 else CREAM,24)
    s.spin(*c,[(1.4,44.),(1.4,45.4),(.6,46.4),(.05,48.6)],10,8); s.mass(s.g&sh.box(-5,-31,33,-10.9),18.7,s.wall(C,None,4.,(.42,.6),3,4.4,4.,'arch',band=L,every=2)); s.roof(-3.6,-29.6,31,-15,18.7,22.6,5,'x',4)
def centralsyn(s):   # Henry Fernbach, 1872
    s.color=C=[.50,.37,.31]; L=[.70,.62,.50]; s.trim=STONE; p=s.wall(C,win=(.01,.01),band=L,every=1,brick=False,fh=3.); k=s.tall(C,4.8,3.2,False); s.mass(s.g,17.4,k); s.mass((-18,-6,18,8),24.,s.tall(C,4.8,18.6,False),17.3,clip=False); s.roof(-18,-6,18,8,24,27.,17,'x'); s.cornice(s.g,17.8,.4,.7); s.crenel(s.g,17.8,h=1.5,step=1.3)
    F=20.6; s.solid((14,-6,F,7),-1.5,20.6,p); s.cornice((14,-6,F,7),21.,.35,.7); s.crenel((14,-6,F,7),21.,h=1.4,step=1.1); s.rose('e',.5,F,13.6,2.9,12)
    for y in (-2.3,.5,3.3): s.door('e',y,F,1.7,3.8,1.2,13,False,.5)
    for i in range(6): s.solid((F+.6+.4*i,-4.6,F+1.05+.4*i,5.6),-1.5,1.2-.22*i,BROWN)
    for y in (-9.2,10.2):
        T=(F-6.4,y-3.4,F+.7,y+3.4); s.mass(T,22.4,p,clip=False); s.cornice(T,22.8,.4,.8); [s.window('e',y+d,F+.7,1.1,9.4,13.4) for d in (-1.1,1.1)]; s.window('e',y,F+.7,1.5,16,20.); s.door('e',y,F+.7,1.7,3.6,1.2,13,False,.5); c=(F-2.9,y)
        s.spin(*c,[(2.7,22.6),(2.7,30.4),(3.2,30.9),(3.2,31.6)],s.tall(C,2.,23.6,False),8,np.pi/8); s.spin(*c,[(2.2,31.4),(2.2,32.),(2.9,33.2),(3.05,34.4),(2.7,35.8),(1.7,37.),(.8,37.8),(.3,38.6)],9,16); s.spin(*c,[(3.12,34.2),(3.12,34.7)],10,16); s.spin(*c,[(.3,38.5),(.5,39.2),(.12,39.8),(.05,41.6)],10,8)
    for x,y in ((-19.6,-13.4),(-19.6,13.4),(20.3,-13.8),(20.3,14.6)): s.turret(x,y,.7,14,21.6,p,cone=1.8,ck=10)
def emanuel(s):      # Kohn, Butler & Stein, 1929
    s.color=C=[.75,.70,.60]; s.trim=STONE; p=s.plain(C); k=s.tall(C,7.4,9.,False); s.levels(k,s.tall(C,3.4,3.,False),least=20); s.mass((-31,-19,16,7),39.3,k,clip=False); s.roof(-38,-17.5,16,5.5,39.3,43.,17,'x',0,.1)
    F=-39.2; s.plate('w',sh.Polygon([(-18,-1),(5,-1),(5,38),(-6.5,43.6),(-18,38)]),F,p,.8); s.plate('w',s.arch(-6.5,14.4,8,35.6),F-.4,STONE,.2); s.plate('w',s.arch(-6.5,13,8,34.6),F-.5,p,.2); s.rose('w',-6.5,F-.6,27.2,4.9,12)
    for i in range(5): s.window('w',-6.5+(i-2)*2.3,F-.6,1.5,10.,20.6,trim=.25)
    for y in (-11,-6.5,-2): s.door('w',y,F-.4,2.2,4.2,.3,BRONZE,False,.7)
    for y in (-18.,5.): s.turret(-38.4,y,1.8,-1.5,37,p)
    for x in np.arange(-28,16,7.4): s.box(x,-20.9,1.6,1.4,-1.5,33,p); s.box(x,7.6,1.6,1.4,-1.5,33,p)
    T=(15.6,-21.4,23.6,-13); s.mass(T,58.,p,clip=False); s.cornice(T,58.4,.4,.7); [s.window(sd,t+d,q,1.2,48,56) for sd,q,t in (('s',T[1],19.6),('w',T[0],-17.2),('e',T[2],-17.2),('n',T[3],19.6)) for d in (-2,0,2)]; s.roof(*T,58.4,66.4,9,'x',3.9,.2)
    s.mass(s.g&sh.box(-35,9,-7,22),15.,s.tall(C,5.,2.4,False)); [s.spin(x,15,[(4.6,15),(4.6,17),(4.2,19),(3,21),(1.4,22.2),(.05,22.8)],k_,16) for x,k_ in ((-26,5),(-15,5))]
def marble(s):       # Samuel A. Warner, 1854
    s.color=C=[.78,.76,.71]; s.trim=MARBLE; p=s.plain(C); k=s.tall(C,5.2,2.4,False); s.mass(s.g,14.6,k); s.cornice(s.g,15.,.35,.6); s.roof(-20,-11,19,10,15,21.4,17,'x',0,.2); s.gable('e',-.5,19.2,21.2,14.8,22.4,p,0,MARBLE,1); s.gable('w',-.5,-20,21.2,14.8,22.,p,0,MARBLE,1)
    T=(14.6,-4.7,23,3.7); c=(18.8,-.5); s.mass(T,24.,p,clip=False); s.cornice(T,24.4,.3,.5); T2=(14.9,-4.4,22.7,3.4); s.mass(T2,33.6,s.tall(C,3.9,25.4,False),24.3,clip=False); s.mass(T2,40.,p,33.5,clip=False); s.cornice(T2,34.,.25,.5); s.cornice(T2,40.4,.4,.6); s.pinnacles(15.1,-4.2,22.5,3.2,41,6,.6,p)
    for sd,q,t in (('e',22.7,-.5),('w',14.9,-.5),('s',-4.4,18.8),('n',3.4,18.8)): s.plate(sd,sh.Point(t,37).buffer(1.9,1),q,STONE,.2); s.plate(sd,sh.Point(t,37).buffer(1.4,1),q,DARK,.1,.26)
    s.spin(*c,[(3.1,40.4),(3.1,46.2),(3.6,46.6),(3.1,47.)],s.tall(C,2.4,41.4,False),8,np.pi/8); s.spire(*c,2.9,47,64.6,p); s.spin(*c,[(.05,64.4),(.3,65),(.05,65.6)],10,8); s.window('e',-.5,23,3.2,9.4,19.6,mull=2); s.door('e',-.5,23,2.8,5.,.5,13,False,1.)
    for y in (-11,10): s.turret(19,y,.95,-1.5,21,p,cone=6.,ck=p); s.window('e',y*.62,19.2,2.4,4,11.6,mull=1)
S={'stpatrick':(1081150,stpatrick),'trinity':(1001028,trinity),'stpaul':(1001231,stpaul),'grace':(1008997,grace),'stthomas':(1034531,stthomas),'stbart':(1036450,stbart),'centralsyn':(1036488,centralsyn),'emanuel':(1081210,emanuel),'marble':(1015764,marble)}
