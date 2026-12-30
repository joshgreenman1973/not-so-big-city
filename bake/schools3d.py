"""Schools drawn from photographs. The outline, the floor of the model they stand on, the measured roofs and the overall heights are the city's; wall colors, window spacing, gables, towers,
porticos and trim are read from pictures and drawn to fit, so their sizes are estimates. Usage: schools3d.py [names]  then onetile.py with the numbers printed, far.py, stamp.py."""
import sys; sys.path.insert(0,'bake'); import pickle,numpy as np,pandas as pd,shapely as sh,solids as so
from handkit import *
LIME=[.74,.71,.63]; RED=[.53,.27,.21]
def marktwain(s):
    s.color=C=[.77,.69,.53]; s.trim=CREAM; k=s.wall(C,[.72,.64,.50],3.3,(.56,.60),3,4.6,3.4,band=[.83,.78,.66],every=3); s.levels(k); z=18.
    s.cornice((-53,-29,45,29),z+.3,.45,.7); s.parapet(sh.simplify(s.g&sh.box(-53,-29,45,29),.5),z,1.1); s.solid((s.g&sh.box(-53,-29,45,29)).buffer(.25,join_style=2),-1.5,1.6,CREAM)
    for sd,p in (('s',-29),('n',29)):
        for t in (-44,-4,36): s.solid(sh.box(t-7,p-.6,t+7,p+1) if sd=='s' else sh.box(t-7,p-1,t+7,p+.6),17.2,20.6,CREAM)
        for t in (-51,-37,-11,3,29,43):
            for q in (-.0,): x,y=s.on(sd,t,p,.2); s.box(x,y,.9,.5,1.5,17.5,CREAM)
    s.solid((-10.5,-30.,2.5,-29),0,6.6,CREAM); s.door('s',-4,-30,3.,3.8,1.2,9); s.door('s',-8,-30,1.6,2.8,1.2,DARK); s.door('s',0,-30,1.6,2.8,1.2,DARK)
    for i in range(6): s.solid((-8,-31.8-.4*i-.4,0,-31.8-.4*i+.6),-1.5,1.2-.2*i,CREAM)
    s.pole(-4,-27,19)
def ps39(s):      # Samuel B. Leonard, 1877: the tower stands over the 6th Avenue door
    s.color=C=[.57,.27,.23]; s.trim=STONE; s.roofk=17; k=s.wall(C,C,2.75,(.52,.56),2,4.2,2.6,'round',brick=True,band=[.68,.60,.55],every=1); s.mass(s.g&sh.box(-18.4,-9.2,16.2,9.2),14.4,k); s.mass(s.g,9.6,k,clip=True)
    s.solid((s.g&sh.box(-18.4,-9.2,16.2,9.2)).buffer(.2,join_style=2),-1.5,1.6,STONE)
    s.cornice((-18.3,-9,16,9),15.1,.9,.8,17); s.mansard(-18.3,-9,16,9,15.,18.6,1.5,17); s.roof(16,-5,18.3,5,9.6,11.6,17,'y',1.)
    # end pavilions and the entrance tower on the west front
    for y in (-6.6,6.6): s.mass((-19.,y-2.6,-14,y+2.6),14.6,k,clip=False); s.cornice((-19.,y-2.6,-14,y+2.6),15.3,.9,.8,17); s.mansard(-19,y-2.6,-14,y+2.6,15.2,20.2,1.1,17); s.window('w',y,-19.4,1.3,16.,18.2,trim=.35)
    t=s.wall(C,C,2.2,(.5,.55),2,4.2,2.6,'round'); s.mass((-19.9,-2.3,-15,2.3),19.4,t,clip=False); s.window('w',0,-19.95,2.1,14.6,18.6,mull=1); s.cornice((-19.9,-2.3,-15,2.3),20.3,1.1,1.,17); s.mansard(-19.9,-2.3,-15,2.3,20.3,22.3,1.2,17)
    s.door('w',0,-20,1.9,3.,1.5,9)
    for i in range(8): s.solid((-21.2-.35*i-.35,-1.6,-21.2-.35*i+.5,1.6),-1.5,1.5-.19*i,BROWN)
def ps34(s):
    s.color=C=[.62,.30,.20]; s.trim=BROWN; s.roofk=17; k=s.wall(C,C,3.0,(.42,.56),2,4.4,1.6,'arch'); s.mass(s.g,13.2,k); s.solid(s.g.buffer(.15,join_style=2),-1.5,1.3,BROWN); s.cornice(s.g,13.5,.55,.55,BROWN)
    f=s.wall(C,C,3.4,(.4,.55),2,4.6,1.6,'arch'); s.mass((-8.6,-17.3,8.2,13.8),13.3,f,clip=False); G=sh.Polygon([(-8.6,13.2),(8.2,13.2),(-.2,17.6)]); s.plate('s',G,-17,1,.7,0); s.plate('n',G,13.6,1,.7,0); s.roof(-8.8,-17.6,8.4,14,13.3,17.9,17,'y',0,.7)
    s.window('s',-.2,-17.3,3.2,6.6,12.6,mull=2,k=DARK,trim=.55); s.door('s',-.2,-17.4,2.6,4.2,.8,9,deep=1.)
    for x in (-5.6,5.2): s.window('s',x,-17.3,1.5,7.2,11.6,trim=.35)
    s.plate('s',s.arch(-.2,1.4,14.,15.6),-17.3,DARK,.1,.45)
    for a,b,c,d in ((-22,-18,-14,-8),(14,-18,21,-8),(-31,11,-20,18),(20,10,31,17)): s.roof(a,b,c,d,13.5,15.2,17,'y',2.5)
def erasmus(s):
    s.color=C=[.68,.63,.53]; s.trim=STONE; s.roofk=16; k=s.wall(C,[.62,.57,.48],4.4,(.70,.64),4,4.3,1.8,band=[.76,.73,.66],every=2); s.mass(s.g,17.4,k); s.crenel(s.g,17.4,h=1.3,step=3.2)
    for r,a in (((-60,-43.5,100,-32.),'x'),((-60,33.4,62,42.),'x'),((-91.5,-43,-80,-8),'y'),((80,-42,100,-7),'y')): s.roof(*r,17.5,22.6,16,a,4)
    s.mass((57,8,101.4,41),25.5,k,clip=True); s.crenel(s.g&sh.box(57,8,101.4,41),25.5,h=1.3,step=3.2)
    def tower(cx,cy,h,side,p,w=11.,d=11.):
        t=s.wall([.72,.68,.59],None,3.6,(.58,.62),3,4.3,6.,band=[.77,.74,.67],every=1,brick=False); s.mass((cx-d/2,cy-w/2,cx+d/2,cy+w/2),h,t,clip=False); s.cornice((cx-d/2,cy-w/2,cx+d/2,cy+w/2),h-.6,.3,.5); s.crenel((cx-d/2,cy-w/2,cx+d/2,cy+w/2),h,h=1.7,step=1.9)
        for a in (-1,1):
            for b in (-1,1): s.turret(cx+a*d/2,cy+b*w/2,1.45,-1.5,h+4.4)
        s.window(side,cy,p,4.6,8.,11.6,flat=True,mull=3); s.window(side,cy,p,4.6,12.6,16.2,flat=True,mull=3); s.window(side,cy,p,4.6,17.2,21.2,mull=3,point=True); s.door(side,cy,p,3.4,5.6,.4,17,True,1.5)
    tower(-88.2,-1.5,29.,'w',-93.8); tower(97.,4.5,29.,'e',102.6)
    # the hall beside the Flatbush Avenue tower, with its great window
    b=s.wall(C,None,6.,(.42,.6),3,12.,2.,'arch'); s.mass((-102.4,27.2,-72,41.),19.5,b,clip=False); s.gable('w',34.1,-102.3,13.8,19.4,26.8,STONE,5,cap=STONE,back=0,shoulder=.8); s.roof(-102,27.2,-72,41,19.5,26.,16,'x'); s.window('w',34.1,-102.6,8.6,5.6,19.4,point=True,mull=4,trim=.6); s.window('w',34.1,-102.6,1.6,21.,24.,point=True)
    for y in (27.4,40.8): s.turret(-102,y,1.,-1.5,24.)
    for sd,p,L in (('s',-45,(-84,-58,-20,8,52,86)),('w',-92.6,(-33,17)),('e',101,(-33,))):
        for t in L: s.gable(sd,t,p,9.5,17.3,24.6,STONE,5,cap=STONE,back=8,win=(3.2,1.2,4.6,2,'f'))
def flushing(s):
    s.color=C=[.66,.62,.53]; s.trim=STONE; k=s.wall(C,[.60,.56,.48],4.2,(.68,.62),4,4.2,2.,band=[.77,.75,.69],every=2); s.levels(k)
    for g,z in s.tiers:
        for p in sh.get_parts(g):
            if p.geom_type=='Polygon' and p.area>200 and z>13.5: s.cornice(p,z-1.2,.22,.35); s.crenel(p,z,h=1.2,step=3.)
    T=(-45,30.6,-31,45); t=s.wall([.70,.66,.58],None,3.5,(.66,.66),3,4.3,5.,band=[.79,.77,.71],every=1,brick=False); s.mass(T,32.8,t,clip=False); s.crenel(T,32.8,h=2.2,step=2.); s.cornice(T,31.4,.35,.7)
    for x in (-45,-31): 
        for y in (30.6,45): s.turret(x,y,1.15,-1.5,35.4)
    for i in range(5): s.spin(-38,30.6,[(2.7,7.2+4.3*i),(2.7,8.4+4.3*i)],STONE,10,np.pi/10); s.spin(-38,30.6,[(2.5,8.4+4.3*i),(2.5,11.6+4.3*i)],DARK,10,np.pi/10)
    for i in range(5):
        for a in np.arange(-4,1)*np.pi/5+.0: s.box(-38+2.55*np.cos(a),30.6+2.55*np.sin(a),.28,.28,8.4+4.3*i,11.6+4.3*i,STONE)
    s.door('s',-38,30.4,3.2,4.6,.4,9,True,1.2)
    # the hall on the lawn, with its row of pointed windows
    for y in np.linspace(-20,7,6): s.window('w',y,-32.1,3.1,4.2,12.6,point=True,mull=2,trim=.35); s.box(-32.6,y+2.7,1.1,.9,-1.5,14.2,STONE)
    s.window('s',-20.5,-28.1,5.4,4.4,13.6,point=True,mull=3)
def curtis(s):
    s.color=C=[.66,.61,.52]; s.trim=STONE; s.roofk=9; k=s.wall(C,[.60,.55,.46],4.,(.70,.64),4,4.2,2.,band=[.77,.74,.68],every=2); s.mass(s.g,20.,k); s.crenel(s.g,20.,h=1.3,step=3.2)
    c,u,v,g=s.c,s.u,s.v,s.g; a=np.radians(-27.5); o=s.at(37.2,40.6); u2=u*np.cos(a)+v*np.sin(a); s.c,s.u=o,u2; s.v=np.array([-u2[1],u2[0]])     # the main front stands at an angle to the rest
    t=s.wall([.71,.67,.58],None,3.6,(.60,.66),3,4.3,6.,band=[.78,.76,.70],every=1,brick=False); T=(-5.2,-9.4,5.2,1.6); s.mass(T,35.,t,clip=False); s.crenel(T,35.,h=2.,step=2.1); s.cornice(T,33.6,.35,.7)
    for x in (-5.2,5.2):
        for y in (-9.4,1.6): s.turret(x,y,1.35,-1.5,39. if x<0 or y>0 else 41.6)
    for i in range(4): s.window('n',0,1.6,4.8,8+5.2*i,11.8+5.2*i,flat=True,mull=3)
    s.door('n',0,1.7,3.2,5.,.6,17,True,1.6); s.mass((-29,-15.5,29,-.3),21.,k,clip=False); s.crenel((-29,-15.5,29,-.3),21.,h=1.3,step=3.); s.roof(-28,-14.8,28,-1.2,21.,28.,9,'x',3)
    for x,w,p in ((-24.5,9.5,1.4),(24.5,9.5,1.4),(-12.,8.,-.1),(12.,8.,-.1)): 
        if p>0: s.mass((x-w/2,-15.5,x+w/2,p),21.,k,clip=False)
        s.gable('n',x,p,w,20.9,29.2 if p>0 else 27.4,STONE,5,cap=STONE,back=9,win=(3.,1.4,5.,2,'f'),shoulder=.8)
    s.c,s.u,s.v,s.g=c,u,v,g
def morris(s):
    s.color=C=[.70,.66,.56]; s.trim=STONE; s.roofk=9; k=s.wall(C,[.74,.71,.63],3.8,(.70,.62),4,4.5,3.,band=[.77,.75,.68],every=1); s.g_=s.g; M=s.g&sh.box(-50,-45,50,-13); s.mass(s.g-sh.box(-50,-45,50,-13),13.,s.wall(C,None,6,(.5,.7),4,9,2,'arch')); s.g=M; s.measured(k,26.4)
    for z in (): pass
    s.g=s.g_; s.crenel(sh.box(-32,-38,32,-21),26.4,h=1.1,step=3.)
    T=(-6.6,-41.4,7.6,-26.5); t=s.wall([.73,.70,.61],None,3.6,(.62,.62),3,4.5,7.,band=[.79,.77,.71],every=1,brick=False); s.mass(T,45.2,t,clip=False); s.crenel(T,45.2,h=2.1,step=2.2); s.cornice(T,43.4,.4,.8); s.cornice(T,31.,.3,.6)
    for x in (T[0],T[2]):
        for y in (T[1],T[3]): s.turret(x,y,1.9,-1.5,53.6 if (x<0)==(y>-35) and x<0 else 50.6,cone=None)
    for z in (10.,15.,20.,25.,36.): s.window('s',.5,-41.4,6.,z,z+3.8,flat=True,mull=4)
    s.door('s',.5,-41.5,3.8,6.,.6,17,True,1.6)
    for x in (-38.5,38.5):
        s.gable('s',x,-44.1,12.6,26.3,39.4,STONE,6,STONE,0,win=(4.4,2.,6.4,3,'f'),shoulder=1.); s.window('s',x,-44.4,1.3,34.2,36.6,point=True); s.gable('n',x,-14,12.6,26.3,38.6,STONE,6,STONE,0,win=(4.4,2.,6.4,3,'f'),shoulder=1.)
        for y in (-37,-22): s.gable('w' if x<0 else 'e',y,-46.6 if x<0 else 45.6,8.,26.3,34.4,STONE,4,STONE,6,win=(3.,1.4,5.,2,'f'))
        for q in (-6.4,6.4): s.turret(x+q,-44,.8,18.,31.)
    for x in (-24,-15,16,25): s.gable('s',x,-38,5.6,26.3,32.6,STONE,3,STONE,6,win=(2.2,1.,4.,1,'f'))
def boys(s):      # James W. Naughton, 1891
    s.color=C=[.53,.27,.21]; s.trim=12; s.roofk=17; k=s.wall(C,[.47,.24,.18],3.1,(.56,.62),2,4.7,5.,'arch',band=[.50,.31,.25],every=1); low=s.g&sh.box(-60,-30,-28,30); s.mass(low,4.6,k); s.g=(s.g-sh.box(-60,-30,-28.4,30)); s.measured(k,22.5,12); s.solid(s.g.buffer(.18,join_style=2),-1.5,4.6,BROWN); s.cornice(s.g,22.8,.5,.6,12)
    # campanile at Madison Street, round tower at Putnam Avenue
    T=(49.6,17.9,55.8,24.1); t=s.wall(C,None,2.6,(.34,.4),1,6.,6.,'arch'); s.mass(T,37.5,t,clip=False); s.cornice(T,38.,.5,.7,12); s.mass(T,44.4,s.wall(C,None,1.9,(.62,.80),1,6.,.2,'arch'),37.8,clip=False); s.cornice(T,44.9,.6,.8,12); s.roof(*T,44.9,53.,9,'x',3.05,.5)
    for x in (T[0],T[2]):
        for y in (T[1],T[3]): s.turret(x,y,.55,34.,46.6,12,cone=1.6,ck=12)
    s.spin(54.2,-13.,[(3.5,-1.5),(3.5,27.4),(3.9,27.8),(3.9,28.4)],1,24); s.spin(54.2,-13.,[(4.1,28.3),(2.2,33.),(.08,39.6)],9,24)
    for z,h in ((6.,3.),(11.,3.),(16.,3.),(21.8,3.6)):
        for a in np.radians([-150,-115,-80,-45,-10,25,60]): c=np.array([54.2+3.5*np.cos(a),-13.+3.5*np.sin(a)]); s.put(so.box(c,(-np.sin(a),np.cos(a)),1.25,.16,z,z+h),DARK); s.put(so.box(c,(-np.sin(a),np.cos(a)),1.8,.22,z+h,z+h+.4),12)
    s.gable('e',4,54.2,13.,22.4,34.6,1,0,12,10,win=(4.6,1.4,6.4,3)); s.window('e',4,54.5,1.2,30.,32.); s.door('e',4,54.2,4.2,5.4,.3,9,False,1.2)
    for y in (-5.5,13.2): s.gable('e',y,54.2,4.6,22.4,29.4,1,0,12,5,win=(1.7,1.2,4.2,1))
    for x in (12,30,44): s.gable('n',x,19.2 if x<35 else 24,6.,22.4,30.2,1,0,12,6,win=(2.2,1.2,4.6,1))
    for x in (-20,-2,18,34): s.gable('s',x,-8 if x<5 else -6.1,6.,22.4,30.2,1,0,12,6,win=(2.2,1.2,4.6,1))
def girls(s):     # Naughton, 1886, with a wing of 1912
    s.color=C=[.61,.30,.20]; s.trim=12; s.roofk=17; k=s.wall(C,[.55,.27,.18],2.9,(.46,.62),2,4.8,3.6,'round',band=[.50,.32,.26],every=1); N=s.g&sh.box(15,-22,30,10); O=s.g; s.g=O-sh.box(15,-22,30,10); s.measured(k,16.8,12); s.solid(s.g.buffer(.15,join_style=2),-1.5,3.4,BROWN); s.cornice(s.g,17.2,.6,.7,12)
    s.g=N; w=s.wall([.56,.36,.31],[.70,.64,.56],3.4,(.72,.64),3,4.6,3.,band=[.74,.69,.61],every=1); s.mass(N,21.,w); s.roof(16,-20.5,26,6.5,21.,26.4,17,'y',0)
    for t,p,sd in ((21,-20.8,'s'),(21,7,'n')): s.gable(sd,t,p,10.,20.9,28.2,MARBLE,5,STONE,0,win=(3.,1.4,5.,2,'f'))
    for y in (-14,-2): s.gable('e',y,26,7.,20.9,27.,MARBLE,4,STONE,6,win=(2.6,1.,4.4,2,'f'))
    s.g=O; T=(-10.2,-23.2,-.8,-14.5); s.mass(T,24.6,s.wall(C,None,3.1,(.42,.56),2,4.8,3.6,'arch'),clip=False); s.cornice(T,25.2,.7,.8,12); c=((T[0]+T[2])/2,(T[1]+T[3])/2)
    s.put(so.loft([s.ring(*T,25.2),s.ring(T[0]+2.4,T[1]+2.2,T[2]-2.4,T[3]-2.2,31.),s.ring(T[0]+2.5,T[1]+2.3,T[2]-2.5,T[3]-2.3,31.6)]),17); s.box(*c,3.6,3.4,31.5,34.4,12); s.roof(c[0]-2.4,c[1]-2.3,c[0]+2.4,c[1]+2.3,34.4,42.,17,'x',2.35)
    for sd,p,t in (('s',T[1],c[0]),('w',T[0],c[1]),('e',T[2],c[1])): s.window(sd,t,p,2.,20.4,23.9,mull=1)
    s.door('s',c[0],T[1],3.,4.6,.6,9,False,1.6); s.solid((c[0]-3.2,T[1]-2,c[0]+3.2,T[1]),6.6,8.,12)
    for x in (-21.5,11.5): s.mansard(x-4.6,-25.2,x+4.6,-12,17.,23.8,2.2,17); s.gable('s',x,-25.1,4.4,17.,22.6,1,0,12,3,win=(1.6,1.,3.6,1))
    for x in (-14.5,3.8): s.gable('s',x,-22.3,3.2,17.,21.6,1,0,12,3,win=(1.4,.8,3.2,1))
def jamaica(s):
    s.color=C=[.66,.58,.45]; s.trim=CREAM; k=s.wall(C,[.72,.68,.58],4.6,(.66,.66),4,4.4,4.8,band=[.79,.76,.68],every=3); s.levels(k,least=600); z=21.3; s.cornice(s.g,z,.7,.9); s.parapet(s.g.buffer(-.4,join_style=2),z,1.1,.4); s.solid(s.g.buffer(.2,join_style=2),-1.5,4.4,CREAM)
    s.portico('s',.4,-32,18.4,4.6,6,4.4,17.4,r=.75,ped=3.8,steps=9); s.door('s',.4,-32,2.4,3.4,4.4,17); s.solid((-9.5,-32.2,10.3,-12),z,z+2.2,CREAM)
    c=(.4,-21.); s.box(*c,9.4,9.4,z,z+5.6,CREAM); s.cornice((c[0]-4.7,c[1]-4.7,c[0]+4.7,c[1]+4.7),z+5.9,.5,.6)
    s.spin(*c,[(3.9,z+5.8),(3.9,z+7.2),(3.3,z+7.4)],CREAM,8,np.pi/8)
    for i in range(8): a=i*np.pi/4; s.spin(c[0]+3.2*np.cos(a),c[1]+3.2*np.sin(a),[(.36,z+7.2),(.3,z+13.)],WHITE,8)
    s.spin(*c,[(2.3,z+7.2),(2.3,z+13)],DARK,8,np.pi/8); s.spin(*c,[(3.9,z+13),(4.1,z+13.6),(3.,z+14.2),(2.7,z+16.6),(1.4,z+18.),(1.2,z+20.6),(1.6,z+20.8),(.5,z+22.6),(.06,z+27.5)],16,8,np.pi/8)
def newtown(s):   # C. B. J. Snyder's Dutch gables and copper lantern
    s.color=C=[.72,.60,.40]; s.trim=STONE; s.roofk=16; k=s.wall(C,[.66,.55,.37],4.,(.70,.62),4,4.4,3.,band=[.76,.72,.63],every=2); s.measured(k,17.2); s.cornice(s.g,17.4,.4,.5)
    T=(-16.2,-26.,-6.8,-14.); t=s.wall(C,None,3.1,(.56,.62),3,4.5,4.,band=[.76,.72,.63],every=1); s.mass(T,25.,t,clip=False); s.gable('s',-11.5,-25.8,9.4,24.9,35.2,2,6,STONE,0,win=(3.6,1.,4.4,2),shoulder=.8); s.gable('n',-11.5,-14.2,9.4,24.9,35.2,2,6,STONE,0)
    s.put(so.loft([s.ring(-15.6,-25.4,-7.4,-14.6,25.),s.ring(-13.4,-22.2,-9.6,-17.8,33.4),s.ring(-13.2,-22.,-9.8,-18,34.2)]),16)
    for x in (T[0],T[2]):
        for y in (T[1],T[3]): s.turret(x,y,1.05,17.,28.2,cone=5.,ck=9)
    c=(-11.5,-20.); s.spin(*c,[(2.6,34.),(2.6,35.4),(1.9,35.6),(1.8,38.8),(2.3,39.),(2.3,39.4),(1.7,40.4),(.9,41.4),(.8,43.),(1.05,43.2),(.3,44.4),(.05,46.8)],9,8,np.pi/8)
    for i in range(8): a=i*np.pi/4; s.put(so.box((c[0]+1.72*np.cos(a),c[1]+1.72*np.sin(a)),(-np.sin(a),np.cos(a)),.75,.2,36.,38.4),DARK)
    s.door('s',-11.5,-26.,3.,4.6,.4,9,True,1.2)
    for x,w in ((-49,11),(-31,10)): s.gable('s',x,-21.9,w,17.1,26.8,2,6,STONE,8,win=(3.4,1.2,4.8,2,'f'),shoulder=.6)
    for y in (-14,): s.gable('w',y,-55.9,11,17.1,26.8,2,6,STONE,8,win=(3.4,1.2,4.8,2,'f'),shoulder=.6)
    for x in (12,30,48): s.gable('s',x,-27.8,9,17.1,25.,2,5,STONE,7,win=(3.,1.2,4.6,2,'f'),shoulder=.6)
def stuyvesant(s):
    s.color=C=[.70,.64,.53]; s.trim=STONE; k=s.wall(C,[.73,.70,.62],3.7,(.66,.66),3,4.7,7.,band=[.77,.74,.67],every=1); s.levels(k); z=27.8; g=s.g; s.solid(s.g.buffer(.25,join_style=2),-1.5,6.6,STONE); s.cornice(s.g,23.6,.7,.8); s.cornice(s.g,z,.5,.6); s.parapet(s.g,z,1.)
    for sd,p in (('w',-32.2),('e',32.2)):
        for t in ((-9,-3,3,8.4) if sd=='w' else (-14.6,-7.3,0,7.3,14.6)): s.solid((p-.55,t-.55,p+.4,t+.55) if sd=='w' else (p-.4,t-.55,p+.55,t+.55),6.6,23.,STONE)
        w=18.6 if sd=='w' else 16; s.plate(sd,sh.Polygon([(-w/2,23.6),(w/2,23.6),(w/2,24.6),(0,29.8),(-w/2,24.6)]),p,STONE,1.1); s.window(sd,0,p-.6 if sd=='w' else p+.6,4.,24.,27.4,mull=2,trim=.25)
        for t in (-6,0,6): s.door(sd,t,p,2.,3.6,.4,9 if t==0 else 17,False,1.2)
def wadleigh(s):
    s.color=C=[.56,.29,.22]; s.trim=STONE; s.roofk=9; k=s.wall(C,[.74,.71,.63],3.8,(.74,.60),4,4.4,3.,band=[.77,.74,.67],every=1); A=s.g; low=A&sh.box(-16,6.8,16,40); s.mass(low,12.5,s.wall(C,None,6,(.5,.7),3,9,2,'arch')); s.g=A-sh.box(-16,6.8,16,40)-sh.box(-27,-17,-13,-4); s.measured(k,26.8); s.cornice(s.g,27.2,.4,.7); s.g=A
    T=(-24.6,-15.,-15.4,-6.); t=s.wall(C,[.74,.71,.63],3.,(.62,.58),3,4.4,4.,band=[.77,.74,.67],every=1); s.mass(T,41.,t,clip=False); s.cornice(T,41.4,.5,.9); s.crenel(T,41.4,h=1.4,step=1.9)
    for x in (T[0],T[2]):
        for y in (T[1],T[3]): s.turret(x,y,.8,30.,43.6,cone=2.4,ck=STONE)
    s.roof(T[0]+.6,T[1]+.6,T[2]-.6,T[3]-.6,41.6,55.2,9,'x',3.9)
    for sd,p,t in (('s',T[1],-20),('w',T[0],-10.5),('e',T[2],-10.5)): s.window(sd,t,p,3.2,34.6,39.4,mull=2,point=True); s.gable(sd,t,p,3.6,41.4,46.6,STONE,0,STONE,3)
    s.door('s',-20,-15.1,3.,4.8,.4,9,True,1.3)
    for x in (-27.6,27.6):
        for sd,p in (('s',-31),('n',31)): s.gable(sd,x,p,13.2,26.7,40.6,1,7,STONE,0,win=(4.,1.8,6.2,3,'f'),shoulder=.8); s.window(sd,x,p-.3 if sd=='s' else p+.3,1.4,35.,37.6)
    for x in (-10,0,10): s.gable('s',x,-10.2,5.8,26.7,33.4,STONE,3,STONE,5,win=(2.8,1.,4.4,2,'f'))
    for sd,p in (('w',-34),('e',34)):
        for y in (-22,16): s.gable(sd,y,p,6.4,26.7,34.,STONE,3,STONE,5,win=(3.,1.,4.6,2,'f'))
def ps166(s):
    s.color=C=[.66,.65,.62]; s.trim=STONE; s.roofk=5; k=s.wall(C,[.62,.61,.58],3.9,(.72,.64),4,4.4,3.,band=[.76,.75,.71],every=1,brick=False); A=s.g; s.mass(A&sh.box(0,-16,30,-5),8.,k); s.g=A-sh.box(0,-16,30,-5.2); s.measured(k,21.8); s.cornice(s.g,22.2,.35,.6); s.g=A; f=14.9
    s.roof(-31.6,-4.8,31.6,14.4,22.,28.4,5,'x',3)
    s.mass((-4.6,8,4.6,f+1.),25.4,s.wall([.70,.69,.66],None,3.2,(.7,.62),3,4.4,5.,brick=False,band=[.78,.77,.73],every=1),clip=False); s.crenel((-4.6,8,4.6,f+1.),25.4,h=1.5,step=1.8)
    for x in (-4.6,4.6): s.turret(x,f+1.,1.3,-1.5,30.)
    s.door('n',0,f+1.1,2.8,4.4,.4,9,True,1.2)
    for z in (9.6,14.2,18.8): s.window('n',0,f+1.,4.4,z,z+3.2,flat=True,mull=2)
    for x,w in ((-24.5,10.5),(24.5,10.5),(-12.,6.),(12.,6.)): s.gable('n',x,f+.1,w,21.8,31.4 if w>8 else 28.2,STONE,5 if w>8 else 0,MARBLE,8,win=(w*.36,1.4,5.2,3 if w>8 else 1,'f'),shoulder=.8)
    for x in (-19,-30,19,30): s.turret(x,f+.2,.6,16.,26.6)
def ps109(s):
    s.color=C=[.70,.64,.54]; s.trim=STONE; s.roofk=16; k=s.wall(C,[.65,.59,.50],3.9,(.70,.62),4,4.4,3.,band=[.76,.73,.67],every=1); s.measured(k,22.2); s.cornice(s.g,22.6,.45,.7)
    for y,w in ((17,11.8),(-17,11.8)):
        for sd,p in (('w',-31),('e',31)): s.gable(sd,y,p,w if sd=='w' else 9.8,22.1,34.4 if sd=='w' else 33.,k=STONE,step=0,cap=MARBLE,back=0,win=(3.8,2.,6.2,3,'f'),shoulder=.8); s.window(sd,y,p-.3 if sd=='w' else p+.3,1.2,30.2,32.)
    for x in (-23,-15): s.gable('s',x,-22.9,4.,22.1,29.2,STONE,0,MARBLE,4,win=(1.8,1.,4.2,1,'f')); s.gable('n',x,22.9,4.,22.1,29.2,STONE,0,MARBLE,4,win=(1.8,1.,4.2,1,'f'))
    for x in (13,22): s.gable('s',x,-22.9,4.,22.1,29.2,STONE,0,MARBLE,4,win=(1.8,1.,4.2,1,'f')); s.gable('n',x,22.9,4.,22.1,29.2,STONE,0,MARBLE,4,win=(1.8,1.,4.2,1,'f'))
    for y in (-6.6,0,6.6): s.gable('w',y,-6.1,3.6,22.1,30.,STONE,0,MARBLE,5,win=(1.8,1.,4.4,1,'f'))
    c=(4.,0); s.spin(*c,[(1.7,30.),(1.7,33.),(1.3,33.2),(1.25,36.),(1.75,36.3),(1.2,37.4),(.5,39.4),(.06,42.4)],9,8,np.pi/8); s.solid((-8.6,-3.,-6,3.),-1,5.4,STONE); s.door('w',0,-8.6,2.6,3.8,.4,9,True,.8)
def ps64(s):      # C. B. J. Snyder, 1906, French Renaissance; a terrace on 9th Street
    s.color=C=[.55,.25,.20]; s.trim=CREAM; s.roofk=16; k=s.wall(C,[.78,.74,.64],3.9,(.74,.62),4,4.5,4.6,band=[.79,.76,.67],every=4); A=s.g; ct=sh.box(6.5,-12,28.4,12); s.g=A-ct; s.mass(A&ct,4.9,k); s.mass(s.g,22.,k); s.solid(s.g.buffer(.2,join_style=2),-1.5,4.3,CREAM); s.cornice(s.g,22.6,.9,.9)
    B=[(-28,12.2,-7,23),(-28,-23,-7,-12.8),(-13,-20,6.4,20),(1,12.2,28,23),(1,-23,28,-12.2)]; [s.mansard(*b,22.6,28.,1.6,16) for b in B]
    for sd,p,L in (('w',-28,(17.6,-17.9)),('e',28,(17.6,-17.6))):
        for y in L:
            for t in (-3,3): s.gable(sd,y+t,p,2.8,22.5,27.6,CREAM,0,9,2.5,win=(1.4,.9,3.4,1,'f'),shoulder=3.)
    for y in (-3.4,0,3.4): s.gable('w',y,-14.7,2.6,22.5,27.4,CREAM,0,9,2.5,win=(1.3,.9,3.3,1,'f'),shoulder=3.)
    for x in (-22,-14): s.gable('s',x,-23,2.8,22.5,27.6,CREAM,0,9,2.5,win=(1.4,.9,3.4,1,'f'),shoulder=3.); s.gable('n',x,23,2.8,22.5,27.6,CREAM,0,9,2.5,win=(1.4,.9,3.4,1,'f'),shoulder=3.)
    s.box(-20.5,0,1.,24.6,-1.5,3.2,CREAM); s.door('w',0,-14.8,2.6,3.6,.6,9,False,1.)
def ridder(s):    # Walter C. Martin, 1931: Art Deco, with a stepped tower at the corner
    s.color=C=[.70,.67,.59]; s.trim=STONE; k=s.wall(C,[.52,.50,.45],3.4,(.56,.76),3,4.3,3.6,brick=False); s.levels(k,s.wall(C,None,2.6,(.34,.7),2,4.3,1.5,brick=False),least=30)
    for g,z in s.tiers:
        for p in sh.get_parts(g):
            if p.geom_type=='Polygon' and p.area>300 and z>20 and z<25:
                X=np.asarray(sh.geometry.polygon.orient(sh.simplify(p,.6)).exterior.coords)
                for a,b in zip(X,X[1:]):
                    l=np.hypot(*(b-a)); d=(b-a)/l; n=max(1,int(round(l/3.4))); m=np.array([d[1],-d[0]])
                    if l>6: [s.put(so.box(a+d*(i*l/n)+m*.15,d,.8,.7,-1.5,z+(1.5 if i%4==0 else .7)),STONE) for i in range(n+1)]
    c=(30.4,-27.)
    for r,z0,z1,n in ((9.6,23.,32.6,16),(6.9,32.,39.4,16),(4.5,39.,42.6,16)):
        for i in range(n): a=i*2*np.pi/n+np.pi/n; s.put(so.box((c[0]+r*np.cos(a),c[1]+r*np.sin(a)),(-np.sin(a),np.cos(a)),1.,.7,z0,z1),STONE)
    s.spin(*c,[(4.4,42.6),(4.2,44.),(3.4,45.6),(1.9,46.8),(.05,47.3)],STONE,24)
    a=np.radians(-45); q=np.array([np.cos(a),np.sin(a)]); s.put(so.box(np.array(c)+q*14.6,(-q[1],q[0]),7.,1.2,-1.5,9.4),STONE); s.put(so.box(np.array(c)+q*15.3,(-q[1],q[0]),3.4,.2,.8,5.2),9); s.put(so.box(np.array(c)+q*15.25,(-q[1],q[0]),2.6,.2,6.2,8.4),BRONZE)
def ps108(s):     # Naughton, 1895
    s.color=C=[.62,.33,.23]; s.trim=12; s.roofk=17; k=s.wall(C,[.50,.29,.22],2.7,(.52,.60),2,4.4,5.,'arch',band=[.50,.31,.25],every=1); A=s.g; lo=A&sh.box(-30,-16,30,-10.2); s.mass(lo,4.4,k); s.g=A-sh.box(-30,-16,30,-10.2); s.mass(s.g,18.4,k); s.solid(s.g.buffer(.2,join_style=2),-1.5,4.8,12); s.cornice(s.g,18.9,.6,.7,12)
    for a,b in ((-29.4,-18),(18,29.4)): s.roof(a,-10,b,14.2,18.8,27.,17,'y',5.2)
    s.roof(-18,-8.5,18,11.8,18.8,26.6,17,'x',0); s.roof(-10,-9.5,10,14.2,18.8,28.6,17,'y',6)
    for x,w,p in ((-23.6,6.4,14.3),(23.6,6.4,14.3)): s.gable('n',x,p,w,18.6,27.2,1,0,12,6,win=(2.6,1.2,4.8,1),shoulder=1.5)
    s.gable('n',0,14.4,7.4,18.6,29.4,1,0,12,8,win=(3.4,1.2,5.,2,'f'),shoulder=4.); 
    for x in (-7,7,-14,14): s.gable('n',x,14.2 if abs(x)<10 else 12,3.,18.6,24.6,1,0,12,4,win=(1.4,.9,3.6,1),shoulder=2.)
    for x in (-6.4,0,6.4): s.window('n',x,14.3,4.,13.4,17.6,mull=2,trim=.4)
    s.door('n',0,14.3,3.6,4.,.3,9,False,1.); 
    for x in (-19,19): s.box(x,0,1.6,3.,24.,30.,1)
def ps66(s):      # Harry S. Shields Jr., 1899
    s.color=C=[.50,.31,.25]; s.trim=12; s.roofk=17; k=s.wall(C,[.44,.28,.23],2.9,(.50,.62),2,4.4,3.4,band=[.55,.45,.38],every=1); s.measured(k,12.4,12); s.solid(s.g.buffer(.15,join_style=2),-1.5,3.2,BROWN); s.cornice(s.g,12.8,.5,.6,12)
    T=(-18.6,-6.4,-14.,-1.6); s.mass(T,19.,s.wall(C,None,2.2,(.36,.4),1,5.4,4.),clip=False); s.cornice(T,19.4,.4,.6,12); s.mass(T,22.6,s.wall(C,None,1.5,(.62,.84),1,3.2,.1,'arch'),19.2,clip=False); s.cornice(T,23.,.5,.6,12); s.roof(*T,23.,25.2,17,'x',2.2,.5)
    s.gable('w',3.,-17.8,6.8,12.3,19.6,1,0,12,8,win=(2.4,1.,4.4,1)); s.gable('w',8.6,-17.2,4.2,12.3,17.,1,0,12,5,win=(1.4,.8,3.2,1)); s.gable('w',-9.4,-16.1,4.6,12.3,17.6,1,0,12,5,win=(1.6,.8,3.4,1))
    s.door('w',3.,-17.9,3.2,3.8,.8,BRONZE,False,1.4); s.roof(-15.,1,9,8.5,12.8,18.,17,'x',2)
def ps107(s):     # Naughton, 1894
    s.color=C=[.60,.36,.28]; s.trim=12; s.roofk=17; k=s.wall(C,[.52,.33,.27],2.6,(.52,.62),2,4.3,4.2,band=[.52,.35,.29],every=1); s.measured(k,17.6,12); s.solid(s.g.buffer(.18,join_style=2),-1.5,3.9,12); s.cornice(s.g,18.,.55,.7,12)
    s.gable('n',0,15.1,13.4,17.6,26.4,1,0,12,10,win=(5.,1.,4.8,3,'f')); s.window('n',0,15.4,1.3,23.,24.8)
    for x in (-15.6,15.6): s.gable('n',x,15.1,3.4,17.8,22.4,1,0,12,4,win=(1.4,.7,3.,1),shoulder=1.)
    s.door('n',0,15.2,3.2,4.,.3,9,False,1.2)
    for x in (-5,0,5): s.window('n',x,15.1,3.2,13.2,17.,mull=2,trim=.35)
    for x in (-12,12): s.box(x,10,2.,1.4,21.,26.,1)
def johnjay(s):
    s.color=C=[.50,.27,.22]; s.trim=STONE; k=s.wall(C,[.74,.71,.63],4.2,(.72,.64),4,4.7,5.6,band=[.76,.73,.66],every=1); s.levels(k,least=60); z=26.8; s.solid(s.g.buffer(.25,join_style=2),-1.5,5.4,STONE); s.cornice(s.g,23.4,.8,.8); s.cornice(s.g,z+.1,.4,.5); s.parapet(s.g,z,1.1)
    for y in (-30,-14,14,30):      # quoins at the corners of the 7th Avenue front
        for j in range(12): s.box(-49.1 if abs(y)>20 or True else 0,y-np.sign(y)*(.7 if j%2 else 1.),.5,1.4 if j%2 else 2.,5.6+j*1.5,6.7+j*1.5,STONE)
    s.solid((-49.6,-4.4,-46.8,4.4),-1,8.6,STONE); s.plate('w',sh.Polygon([(-4.8,8.6),(4.8,8.6),(3.4,10.4),(0,12.2),(-3.4,10.4)]),-49.2,STONE,1.2); s.door('w',0,-49.6,3.,4.4,.4,9,False,.8)
    for a in (-2.9,2.9): s.spin(-50.,a,[(.5,-.5),(.45,6.6),(.65,7.)],STONE,10)
def ps15(s):      # Simon Williams, 1877: two gabled wings joined by a hall under a small bell tower
    s.color=C=[.60,.29,.20]; s.trim=12; s.roofk=17; k=s.wall(C,C,2.7,(.38,.60),2,4.,1.,'arch'); s.mass(s.g,7.4,k); s.solid(s.g.buffer(.12,join_style=2),-1.5,.9,STONE)
    for x in (-6,6.4):
        L=4.9 if x>0 else 5.1; s.roof(x-L,-7.2,x+L,7.3,7.3,12.6,17,'y',0,.45)
        for sd,p in (('s',-7.1),('n',7.2)): s.plate(sd,sh.Polygon([(x-L,7.3),(x+L,7.3),(x,12.4)]),p,1,.3,0); s.window(sd,x,p+(-.15 if sd=='s' else .15),1.3,8.2,10.8,trim=.25)
    s.roof(-3,-3.2,3.4,3.3,7.3,10.6,17,'x',0,.3); s.mass((-1.4,-4.6,1.8,-1.4),11.4,k,clip=False); s.box(.2,-3.,2.6,2.6,11.4,13.4,WHITE); s.roof(-1.7,-4.9,2.1,-1.1,13.3,18.6,17,'x',1.85); s.solid((-2.2,-6.2,2.6,-3.),-1,3.4,WHITE); s.door('s',.2,-6.2,1.6,2.4,.4,9,False,.3,WHITE)
def ps9(s):       # C. B. J. Snyder, 1896, Flemish gables over West End Avenue
    s.color=C=[.68,.55,.38]; s.trim=STONE; s.roofk=16; k=s.wall(C,[.74,.68,.56],3.2,(.66,.60),3,4.3,3.,band=[.76,.71,.61],every=1); A=s.g; s.mass(A&sh.box(-10.,5,16.5,17),9.6,k); s.g=A-sh.box(-10.,5.,16.5,17); s.measured(k,21.8); s.cornice(s.g,22.2,.35,.6); s.g=A
    for sd,p,L in (('w',-22,((-10.6,9.6),(8.4,9.6),(-1.2,6.))),('s',-16,((-15.6,10.4),(0,8.),(15.6,10.4)))):
        for t,w in L: s.gable(sd,t,p,w,21.7,31.8 if w>9 else 28.6,2,6 if w>9 else 4,STONE,7,win=(w*.36,1.3,4.8,2,'f'),shoulder=.7); s.window(sd,t,p-.3,1.1,28.4 if w>9 else 26.6,30.2 if w>9 else 27.8) if w>9 else None
        for t,w in L[:2]: s.spin(*s.on(sd,t,p,0),[(.3,31.6),(.45,32.2),(.05,33.6)],STONE,8)
    s.door('s',0,-16.1,2.8,3.8,.3,9,False,1.)
def irving(s):    # C. B. J. Snyder, 1913
    s.color=C=[.60,.55,.46]; s.trim=STONE; s.roofk=TAR; k=s.wall(C,[.56,.51,.43],4.1,(.66,.60),3,4.6,9.6,band=[.72,.69,.61],every=5); s.levels(k,least=40); W=s.g&sh.box(-49,-29,2.6,29); s.solid(W.buffer(.3,join_style=2),-1.5,9.2,STONE); s.cornice(W,9.8,.7,.8); z=43.5; s.cornice(W,33.8,.4,.5); s.cornice(W,z+.4,2.,.5,16); s.cornice(W,z-.1,1.1,.7,STONE)
    X=[(-48,y) for y in np.arange(-27,28,1.8)]
    for x,y in X: s.box(-49.,y,1.6,.4,z-1.1,z-.2,16)
    for x in np.arange(-47,2,1.8): s.box(x,-29.,.4,1.6,z-1.1,z-.2,16); s.box(x,29.,.4,1.6,z-1.1,z-.2,16)
    for y in np.arange(-24.6,25,4.1): s.window('w',y,-48.3,2.6,1.,4.6,flat=True,mull=1,trim=.1) if abs(y)>3 else None; s.window('w',y,-48.3,2.6,5.6,8.6,flat=True,mull=1,trim=.1)
    s.solid((-49.6,-3.2,-48,3.2),-1,7.6,STONE); s.cornice((-49.6,-3.2,-48,3.2),7.9,.5,.6); s.door('w',0,-49.7,2.6,3.6,.3,BRONZE,False,.4)
def gwash(s):     # William H. Gompert, 1925
    s.color=C=[.52,.27,.21]; s.trim=CREAM; k=s.wall(C,[.74,.71,.64],4.4,(.66,.62),4,4.5,4.6,band=[.79,.77,.71],every=3); s.levels(k,least=300); 
    top=[(g,z) for g,z in s.tiers if z>36 and z<42 and g.area>300]
    for g,z in top: s.cornice(g,z,.7,.8); s.parapet(sh.simplify(g,.6).buffer(-.4,join_style=2),z,1.1,.35)
    for sd,p in (('n',37.),): s.portico('n',4.6,p-.6,20.,5.,6,22.4,38.6,r=.85,ped=0,steps=0); s.solid((-6.4,36.,15.6,42.6),-1.5,22.4,CREAM)
    c=(4.6,26.); z=41.3; s.box(*c,14.,13.,z,46.8,CREAM); s.cornice((c[0]-7,c[1]-6.5,c[0]+7,c[1]+6.5),47.2,.6,.7); s.box(*c,9.,9.,46.8,52.2,1); s.cornice((c[0]-4.5,c[1]-4.5,c[0]+4.5,c[1]+4.5),52.6,.6,.7)
    for sd,p in (('n',c[1]+4.5),('s',c[1]-4.5)): s.plate(sd,sh.Point(c[0],49.6).buffer(1.35),p,WHITE,.2)
    for sd,p in (('e',c[0]+4.5),('w',c[0]-4.5)): s.plate(sd,sh.Point(c[1],49.6).buffer(1.35),p,WHITE,.2)
    s.spin(*c,[(3.,52.4),(3.,60.),(3.6,60.3),(3.6,60.8)],DARK,8,np.pi/8)
    for i in range(8): a=i*np.pi/4+np.pi/8; s.spin(c[0]+3.2*np.cos(a),c[1]+3.2*np.sin(a),[(.55,52.4),(.5,60.4)],WHITE,8)
    s.spin(*c,[(3.9,60.4),(3.9,61.2),(2.9,61.6),(2.7,63.),(2.1,64.8),(1.3,66.),(1.2,68.6),(1.5,68.8),(.6,70.4),(.06,74.)],WHITE,12)
S={'marktwain':(3188221,marktwain),'ps39':(3021932,ps39),'ps34':(3065733,ps34),'erasmus':(3336215,erasmus),'flushing':(4113172,flushing),'curtis':(5106483,curtis),'morris':(2004526,morris),'boys':(3051641,boys),'girls':(3053020,girls),'jamaica':(4448806,jamaica),'newtown':(4045629,newtown),
 'stuyvesant':(1020419,stuyvesant),'wadleigh':(1055204,wadleigh),'ps166':(1032308,ps166),'ps109':(1052383,ps109),'ps64':(1079685,ps64),'ridder':(2009867,ridder),'ps108':(3087131,ps108),'ps66':(4191497,ps66),'ps107':(3026517,ps107),'johnjay':(3025510,johnjay),'ps15':(2067131,ps15),'ps9':(1032754,ps9),'irving':(1017828,irving),'gwash':(1076751,gwash)}
def build(sets,only=None):
    A=pd.read_pickle('work/attrs.pkl'); ix={int(b):i for i,b in enumerate(A.bin.values)}; bt=np.load('work/btile.npy'); fp=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); st=Rows(); src=source([ix[b] for b,_ in sets.values()],bt,fp); O={}
    for n,(b,f) in sets.items():
        h=Hand(ix[b],fp,src[ix[b]],st); f(h); O[ix[b]]=h.done(); print(n,b,ix[b],'triangles',sum(len(t) for t in h.T.values()))
    st.save(); print('styles',len(st.rows)); return O
if __name__=='__main__':
    sets=dict(S)
    try: from churches3d import S as C; sets.update(C)
    except ImportError: pass
    try: from landmarks3d import S as K; sets.update(K)
    except ImportError: pass
    O=build(sets); P='work/shapes/monuments.pkl'; M=pickle.load(open(P,'rb')); M.update(O); pickle.dump(M,open(P,'wb')); want=sys.argv[1:]; ix=dict(zip(sets,O)); print('IDS',*[ix[n] for n in (want or sets)])
