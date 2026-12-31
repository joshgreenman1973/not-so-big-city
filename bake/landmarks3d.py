"""Major civic and cultural landmarks drawn from photographs, on the city's own outlines. Eaves, roofs, domes and towers follow the city's roof records and laser scan. Columns, arches, windows and stairs are drawn to fit. Built by schools3d.py."""
import numpy as np,shapely as sh,solids as so
from handkit import *
def GREEN(s): return s.plain([.46,.58,.51])
def cols(s,a,b,n,z0,z1,r,k,m=12,cap=1.3):
    "round columns evenly from a to b"
    h=z1-z0
    for i in range(n):
        x,y=np.asarray(a,float)+(np.asarray(b,float)-a)*(i/(n-1) if n>1 else .5); s.spin(x,y,[(r*1.25,z0),(r*1.25,z0+h*.025),(r,z0+h*.045),(r*.98,z0+h*.4),(r*.84,z1-h*.07),(r*cap,z1-h*.01),(r*cap,z1)],k,m)
def row(s,side,t0,t1,p,n,w,z0,z1,flat=True,mull=1,k=DARK,trim=.3,skip=()):
    for i in range(n):
        if i not in skip: s.window(side,t0+(t1-t0)*(i+.5)/n,p,w,z0,z1,k,flat=flat,mull=mull,trim=trim)
def piers(s,side,t0,t1,p,n,w,z0,z1,k,out=.35):
    for i in range(n+1): t=t0+(t1-t0)*i/n; s.plate(side,sh.box(t-w/2,z0,t+w/2,z1),p,k,out)
def block(s,side,t0,t1,p,d0,d1,z0,z1,k):
    o=-1 if side in 'sw' else 1; a,b=sorted((p+o*d0,p+o*d1)); s.solid((t0,a,t1,b) if side in 'sn' else (a,t0,b,t1),z0,z1,k)
def stairs(s,side,t,p,w,z,run,n,k=STONE):
    for j in range(n): block(s,side,t-w/2,t+w/2,p,0,run*(j+1)/n,-1.5,z*(n-j)/(n+1),k)
def figure(s,x,y,z,h,k): s.spin(x,y,[(h*.17,z),(h*.13,z+h*.5),(h*.18,z+h*.76),(h*.06,z+h*.84),(h*.1,z+h*.92),(.02,z+h)],k,7)
def ground(s,P,z,h,k,out=.12): 
    "a course of stone running round the building"
    for p in sh.get_parts(s.poly(P)):
        if p.geom_type=='Polygon' and p.area>20: p=sh.simplify(p,.5); s.solid(p.buffer(out,join_style=2,mitre_limit=2)-p.buffer(-.1,join_style=2),z,z+h,k)
def balusters(s,P,z,k,h=1.1): s.parapet(P,z,h,.35,k)
def low(s,z):   # measured pieces no taller than z
    s.tiers=[(g,q) for g,q in s.tiers if q<=z]

def brooklyn(s):    # McKim, Mead & White, 1897-1927; glass entrance 2004
    s.color=C=[.83,.77,.65]; s.trim=p=s.plain(C); hi=s.plain([.89,.84,.73]); k=s.wall(C,C,6.2,(.42,.62),3,9.6,2.6,brick=False); A=s.g; N=A&sh.box(-90,13,70,34.6); s.g=A-sh.box(66,-60,90,13)-sh.box(-23.,33.6,6.,60); s.trim=hi
    s.mass(A&sh.box(66,-60,90,13),9,k); s.mass(s.g,33,lambda n:p if n[1]>.9 or n[0]<-.9 else k); s.cornice(N-sh.box(-23,20,6,60),33.4,1.1,1.1); s.cornice(s.g-N,33.4,.7,.8); ground(s,N,8.6,.7,hi); ground(s,N,26.4,.8,hi); s.parapet(N,33.4,1.3,.5,hi)
    for t0,t1,n in ((7,64,10),(-61,-24,6)):
        row(s,'n',t0,t1,33.6,n,2.6,2.8,6.6); row(s,'n',t0,t1,33.6,n,3.,11.5,18.4,mull=2); row(s,'n',t0,t1,33.6,n,2.4,21.2,24.8); piers(s,'n',t0,t1,33.6,n,1.2,9.3,26.4,hi,.7)
        for i in range(n+1): figure(s,t0+(t1-t0)*i/n,34.4,27.2,4.2,hi)
    row(s,'n',-82,-64,33.7,3,2.6,2.8,6.6); row(s,'n',-82,-64,33.7,3,3.,11.5,18.4,mull=2); row(s,'n',-82,-64,33.7,3,2.4,21.2,24.8); row(s,'w',14,33,-82.6,3,3.,11.5,18.4,mull=2); row(s,'w',14,33,-82.6,3,2.6,2.8,6.6)
    for x in (-73,57): s.mass((x-9,15,x+9,33.4),35.6,p,33,clip=False); [s.box(x,24,16-j*3.2,16-j*3.2,35.5+j*1.1,36.7+j*1.1,hi) for j in range(4)]
    s.mass((-21,10,4,41),37.5,p,clip=False); s.cornice((-21,10,4,41),37.9,.8,1.,hi); s.mass((-20,15,3,39),41.4,p,37.4,clip=False); s.cornice((-20,15,3,39),41.7,.4,.6,hi)
    s.spin(-8.5,27,[(11.2,41.4),(11.2,43.2),(10.8,43.3),(10.8,44.3),(10.2,44.4),(10.2,45.3),(9.4,45.4),(8.2,48.2),(6.2,50.4),(3.4,52.),(.05,52.6)],hi,32)
    s.portico('n',-8.5,41,25,5.2,6,8.8,25.2,hi,1.02,5.6,0); s.gable('n',-8.5,41,25,31.8,36.4,p,0,None,0,thick=.4); row(s,'n',-19,2,41,3,3.4,9.4,18.5,flat=False,mull=2,k=DARK)
    for i in range(9): figure(s,-17.5+i*2.25,46.5,26.9,1.3+3.2*(1-abs(i-4)/4.4),hi)
    g=s.plain([.60,.72,.74])
    for j,(r,z) in enumerate(((27,2.2),(23.5,3.6),(20,5.),(16.5,6.6))): s.solid(sh.affinity.scale(sh.Point(-8.5,46).buffer(r,12),1,.42)&sh.box(-60,46,60,80),z-.35,z,STEEL); s.solid(sh.affinity.scale(sh.Point(-8.5,46).buffer(r-.3,12),1,.42)&sh.box(-60,46,60,80),-1.5 if j==0 else z-1.6,z-.3,g)
def nypl(s):        # Carrère & Hastings, 1911
    s.color=C=[.84,.83,.79]; p=s.plain(C); s.trim=hi=s.plain([.90,.89,.85]); s.roofk=8; k=s.wall(C,C,5.7,(.42,.66),3,9.6,4.4,'round',brick=False); s.measured(lambda n:p if n[1]<-.9 else k,23.4,p); s.cornice(s.g,23.8,.8,.9); balusters(s,s.g,23.8,hi); ground(s,s.g,5.6,.5,hi); ground(s,s.g,18.6,.5,hi)
    for a in (-1,1):
        t0,t1=sorted((a*17,a*50)); row(s,'s',t0,t1,-37.8,6,2.9,7.2,15.6,flat=False,mull=2); row(s,'s',t0,t1,-37.8,6,1.8,2.,4.4); piers(s,'s',t0,t1,-37.8,6,.5,18.8,22.6,hi); cols(s,(t0,-38.6),(t1,-38.6),7,6.2,18.4,.62,hi); row(s,'s',t0,t1,-37.8,6,1.7,19.6,21.8)
        block(s,'s',*sorted((a*50.6,a*59)),-38,0,1.4,-1.5,23.8,p); s.window('s',a*54.8,-39.4,3.,7.2,15.6,mull=2); s.gable('s',a*54.8,-39,9,24,27.4,p,0,hi,3)
    s.mass((-15,-44,15,-36),21.4,p,clip=False); s.mass((-14,-43.4,14,-34),27.6,p,21.3,clip=False); s.cornice((-15,-44,15,-36),21.8,.9,1.1); s.cornice((-14,-43.4,14,-34),28,.6,.8); s.gable('s',0,-36,28,27.8,33.6,p,0,hi,9)
    for t in (-9,0,9): s.window('s',t,-44,4.9,3.,13.6,trim=.6); s.plate('s',sh.box(t-1.4,3,t+1.4,7.4),-44.2,BRONZE,.1,.3)
    for t in (-13.6,-4.5,4.5,13.6): block(s,'s',t-1.7,t+1.7,-44,0,2.4,2.,3.8,hi); cols(s,(t-.95,-45.4),(t+.95,-45.4),2,3.8,17.8,.62,hi); block(s,'s',t-1.8,t+1.8,-44,0,2.4,17.8,20.6,hi); figure(s,t,-44.4,22.2,4.8,hi)
    block(s,'s',-58,58,-38,0,9,-1.5,2.2,s.trim); stairs(s,'s',0,-47,30,2.1,9,7,hi)
    for t in (-18.5,18.5): block(s,'s',t-1.6,t+1.6,-47,2,8,-1.5,2.6,hi); s.box(t,-51.6,1.3,3.6,2.6,3.9,hi); s.spin(t,-53.2,[(.7,3.6),(.95,4.3),(.75,5.),(.05,5.4)],hi,8)
def met(s):         # Richard Morris Hunt 1902, McKim, Mead & White 1911-26, Roche Dinkeloo
    s.color=C=[.78,.74,.64]; p=s.plain(C); s.trim=hi=s.plain([.85,.81,.72]); gl=s.wall([.62,.64,.63],[.30,.36,.40],4.2,(.86,.9),1,11.,.8,brick=False); s.roofk=TAR; k=s.wall(C,C,7.,(.34,.5),3,9.4,2.8,brick=False)
    s.measured(lambda n:p if n[1]<-.9 else gl if abs(n[1])<.5 or n[1]>.9 else k,21.5,p); F=s.g&sh.box(-160,-100,160,-50); s.cornice(F,21.9,.9,1.); s.parapet(F,21.9,1.1,.4); ground(s,F,6.,.6,hi)
    s.mass((-31,-85,31,-52),25.4,p,clip=False); s.cornice((-31,-85,31,-52),22.2,1.1,1.2); s.cornice((-31,-85,31,-52),25.8,.5,.7)
    for t in (-17.6,0,17.6): s.window('s',t,-85,9.4,5.4,17.8,trim=1.,mull=5); s.plate('s',sh.box(t-4.6,10.8,t+4.6,11.4),-85.1,hi,.2,.3); s.plate('s',sh.box(t-2.6,5.4,t+2.6,10.4),-85.1,BRONZE,.1,.32)
    for t in (-26.4,-8.8,8.8,26.4):
        block(s,'s',t-2.9,t+2.9,-85,0,4.,-1.5,6.8,hi); cols(s,(t-1.7,-87.3),(t+1.7,-87.3),2,6.8,18.6,.8,hi); block(s,'s',t-3,t+3,-85,0,4.1,18.6,22.4,hi)
        for j in range(4): block(s,'s',t-2.6+j*.62,t+2.6-j*.62,-85,.2+j*.4,3.8-j*.4,22.4+j*1.25,23.7+j*1.25,p)
    for a in (-1,1):
        t0,t1=sorted((a*33,a*87)); row(s,'s',t0,t1,-83.4 if a<0 else -84.4,7,3.2,8.4,15.2,mull=2); row(s,'s',t0,t1,-83.4 if a<0 else -84.4,7,2.4,2.4,4.8); piers(s,'s',t0,t1,-83.4 if a<0 else -84.4,7,1.3,6.6,20.8,hi)
        t0,t1=sorted((a*91,a*150)); row(s,'s',t0,t1,-95,7,3.2,8.4,15.2,mull=2); row(s,'s',t0,t1,-95,7,2.4,2.4,4.8); piers(s,'s',t0,t1,-95,7,1.3,6.6,20.8,hi)
    stairs(s,'s',0,-89,60,5.2,15,13,hi)
def grandcentral(s):  # Reed & Stem, Warren & Wetmore, 1913
    s.color=C=[.77,.70,.57]; p=s.plain(C); s.trim=hi=s.plain([.84,.78,.66]); k=s.wall(C,C,5.6,(.44,.7),3,7.6,9.4,brick=False); of=s.wall(C,C,3.2,(.5,.55),2,4.2,2.,brick=False)
    for B,z in (((-46,-23,-29,43),39),((29,-23,46,43),39),((-43,-43,43,-22),38),((-29,30,29,43),21),((-29,-22,29,-9),21)): s.mass(B,z,k if B[1]!=-43 else p,clip=False)
    s.mass((-29,-9,29,30),34,of,clip=False); s.roof(-29,-9,29,30,34,41.4,GREEN(s),'x',5.); s.mass((-4,-22,4,-9),36,p,clip=False)
    for B in ((-46,-23,-29,43),(29,-23,46,43)): s.cornice(B,31.6,.9,1.2); s.cornice(B,39.4,.6,.8); s.roof(B[0]+1,B[1]+1,B[2]-1,B[3]-1,39.4,43,GREEN(s),'y',4.)
    S=(-43,-43,43,-22); s.cornice(S,31.6,1.5,1.7); s.cornice(S,38.5,.7,.9); s.roof(-42,-42,42,-23,38.5,42.4,GREEN(s),'x',5.); ground(s,s.g,8.6,.8,hi)
    row(s,'s',-41,41,-43,12,4.6,.4,6.4,mull=1,k=DARK)
    for t in (-19.5,0,19.5): s.window('s',t,-43,10.4,11.,28.4,mull=5,trim=.9); [s.plate('s',sh.box(t-5.1,z,t+5.1,z+.35),-43.1,hi,.12,.3) for z in (14.6,18.2,21.8)]
    for t in (-28.6,-9.75,9.75,28.6): block(s,'s',t-3.1,t+3.1,-43,0,2.4,9.4,11.,hi); cols(s,(t-1.7,-44.4),(t+1.7,-44.4),2,11,28.6,.92,hi,14); block(s,'s',t-3.2,t+3.2,-43,0,2.6,28.6,31.4,hi)
    for t in (-37,37): s.window('s',t,-43,3.4,12,19.6,mull=2); s.window('s',t,-43,3.4,22.4,26.4,flat=True,mull=2)
    for sd,q in (('w',-46),('e',46)): row(s,sd,-20,40,q,5,6.6,11,26.4,flat=False,mull=3); piers(s,sd,-20,40,q,5,2.2,9.4,30,hi,.8)
    block(s,'s',-9.4,9.4,-43,-3,1.4,38.5,40.4,hi); s.plate('s',sh.Point(0,42.6).buffer(2.9),-43.6,hi,.9); s.plate('s',sh.Point(0,42.6).buffer(2.1),-44.1,WHITE,.1,.2); s.plate('s',sh.box(-.12,42.6,.12,44.2),-44.25,DARK,.1,.2); s.plate('s',sh.box(0,42.5,1.2,42.7),-44.25,DARK,.1,.2)
    figure(s,0,-43,45.2,4.2,hi); figure(s,-1.7,-42.6,44.6,2.6,hi); figure(s,1.7,-42.6,44.6,2.6,hi)
    for a in (-1,1): s.spin(a*4.6,-43.2,[(1.5,40.4),(1.7,41.8),(1.,43.6),(.6,44.4),(.05,45.)],hi,8); s.spin(a*6.8,-43.2,[(1.2,40.4),(1.3,41.2),(.05,42.8)],hi,8)
def cityhall(s):    # Joseph-François Mangin & John McComb Jr., 1812
    s.color=C=[.85,.84,.80]; p=s.plain(C); s.trim=hi=s.plain([.91,.90,.87]); b=s.plain([.52,.42,.37]); k=s.wall(C,C,3.6,(.44,.62),4,6.4,2.4,'round',brick=False); s.roofk=8; s.g=s.g-sh.box(-9.2,-16,9.2,-11); s.mass(s.g,15.8,k); s.solid(s.g.buffer(.15,join_style=2),-1.5,1.9,b); s.cornice(s.g,8.7,.3,.5); s.cornice(s.g,16.2,.7,.8); balusters(s,s.g,16.2,hi,1.2)
    s.mass((-9,-11,9,18),19.8,s.wall(C,C,3.6,(.44,.5),4,4.,15.9,brick=False),15.7,clip=False); s.cornice((-9,-11,9,18),20.2,.6,.7); balusters(s,(-9,-11,9,18),20.2,hi,1.)
    for a in (-1,1): s.roof(*sorted((a*9.5,a*32))[:1],-9,sorted((a*9.5,a*32))[1],13,16.4,20.4,8,'x',4.) 
    s.portico('s',0,-11,18,4,8,2.6,7.9,hi,.36,0,0); balusters(s,(-9,-15,9,-11),9.6,hi,1.); stairs(s,'s',0,-15,20,2.5,5.5,8,hi); row(s,'s',-9,9,-11,5,1.9,10.4,14.6,flat=False)
    c=(0,-1.5); s.box(*c,8.4,8.4,20,22.4,hi); s.box(*c,6.6,6.6,22.4,27.6,p); s.cornice((-3.3,-4.8,3.3,1.8),27.9,.5,.6)
    for sd,q,t in (('s',-4.8,0),('n',1.8,0),('w',-3.3,-1.5),('e',3.3,-1.5)): s.plate(sd,sh.Point(t,25.2).buffer(1.35),q,WHITE,.15); s.plate(sd,sh.box(t-.08,25.2,t+.08,26.3),q,DARK,.1,.2)
    s.spin(*c,[(2.,27.8),(2.,32.4)],DARK,8,np.pi/8); [s.spin(c[0]+2.5*np.cos(a),c[1]+2.5*np.sin(a),[(.32,27.8),(.27,32.2)],hi,8) for a in np.arange(8)*np.pi/4]; s.spin(*c,[(3.,32.2),(3.1,32.9),(2.6,33.1),(2.3,34.4),(1.3,35.6),(.7,36.),(.6,36.8),(.05,37.)],hi,16); figure(s,*c,36.8,2.6,hi)
    row(s,'s',-32,-22,-18,3,1.9,3.2,7.2,flat=False) ; row(s,'s',22,32,-18,3,1.9,3.2,7.2,flat=False)
def federalhall(s): # Town & Davis, 1842
    s.color=C=[.77,.75,.69]; p=s.plain(C); s.trim=hi=s.plain([.83,.81,.75]); s.mass((-22,-12.6,22,12.6),15.4,p,clip=False)
    for sd in 'sn': q=-12.6 if sd=='s' else 12.6; row(s,sd,-21,21,q,8,2.2,5.2,12.4,mull=2); piers(s,sd,-21,21,q,8,1.4,4.2,15,hi,.7); row(s,sd,-21,21,q,8,1.6,.6,2.8)
    s.solid((-28,-14,28,14),-1.5,4.3,p); s.solid((-28,-14,28,14),15,17,hi); s.roof(-28,-14,28,14,17,21.6,8,'x',0,.4)
    for sd,q in (('w',-28),('e',28)):
        o=-1 if sd=='w' else 1; cols(s,(q-o*1.2,-12.6),(q-o*1.2,12.6),8,4.3,15.,.98,hi,16,1.35); s.plate(sd,sh.Polygon([(-14.3,17),(14.3,17),(0,21.9)]),q,hi,.5,0); s.plate(sd,sh.Polygon([(-12.4,17.5),(12.4,17.5),(0,21.1)]),q+o*.1,p,.2,.2); s.door(sd,0,q-o*6,3.,6.4,4.3,13,False,.3); row(s,sd,-11,11,q-o*6,5,1.7,5,9.6,skip=(2,))
    stairs(s,'w',0,-28,27,4.2,6.,12,hi); block(s,'w',-1.5,1.5,-28,2.4,5.4,-1.5,3.6,hi); figure(s,-31.9,0,3.6,4.,BRONZE); stairs(s,'e',0,28,27,1.4,1.4,4,hi)
def nyse(s):        # George B. Post, 1903
    s.color=C=[.82,.79,.72]; p=s.plain(C); s.trim=hi=s.plain([.88,.86,.80]); k=s.wall(C,C,4.2,(.5,.6),2,4.6,3.,brick=False); s.mass(s.g,40.2,lambda n:p if n[0]>.9 else k); s.levels(k,least=20); s.cornice(s.g,40.6,1.1,1.2); q=22.1
    s.plate('e',sh.box(-13.4,10.4,13.4,28),q,DARK,.1,.3); [s.plate('e',sh.box(-13.4,z,13.4,z+.3),q,hi,.12,.42) for z in np.arange(13,28,3)]; [s.plate('e',sh.box(t-.09,10.4,t+.09,28),q,hi,.12,.42) for t in np.arange(-12,13,1.6)]
    block(s,'e',-16,16,q,0,2.9,-1.5,9.6,p); s.plate('e',sh.box(-16.2,9.4,16.2,10.2),q+1.6,hi,3.4); cols(s,(q+1.7,-12.4),(q+1.7,12.4),6,10.2,27.6,1.05,hi,16,1.4)
    for t in (-15.2,15.2): block(s,'e',t-1.2,t+1.2,q,0,2.5,9.6,27.6,p)
    block(s,'e',-16.4,16.4,q,0,2.9,27.6,30.6,hi); s.plate('e',sh.Polygon([(-16.8,30.6),(16.8,30.6),(0,37.4)]),q+1.2,hi,2.8); s.plate('e',sh.Polygon([(-13.6,31.2),(13.6,31.2),(0,36.5)]),q+2.6,p,.2)
    for i in range(11): figure(s,q+3.,-10.5+i*2.1,31.3,1.+3.6*(1-abs(i-5)/5.6),hi)
    for t in np.linspace(-13.5,13.5,7): s.door('e',t,q+2.9,1.9,4.4,0,13,False,.3); s.window('e',t,q+2.9,1.5,6.6,8.4,flat=True)
    for a in (-1,1): row(s,'e',*sorted((a*16.6,a*20.6)),q,1,1.8,4,8); row(s,'e',*sorted((a*16.6,a*20.6)),q,1,1.8,12,17); row(s,'e',*sorted((a*16.6,a*20.6)),q,1,1.8,20,25)
def customhouse(s): # Cass Gilbert, 1907
    s.color=C=[.69,.65,.58]; p=s.plain(C); s.trim=hi=s.plain([.76,.72,.65]); s.roofk=s.plain([.44,.36,.33]); k=s.wall(C,C,5.2,(.44,.6),3,5.4,2.2,brick=False); s.measured(k,29.2,p); s.cornice(s.g,23.8,.5,.7); s.cornice(s.g,29.7,1.3,1.3); ground(s,s.g,8.6,.7,hi)
    N=[((44.2,-28.6),(43,28.6),8),((42,-30.6),(-29,-40.6),13),((27,33.8),(-29,40.8),10)]
    for a,b,n in N:
        a,b=np.array(a,float),np.array(b,float); d=(b-a)/np.hypot(*(b-a)); m=np.array([d[1],-d[0]]); m=m if m@a>0 else -m; cols(s,a+m*.9,b+m*.9,n,9.3,23,.78,hi); 
        for i in range(n-1): q=a+(b-a)*(i+.5)/(n-1); s.put(so.box(tuple(q+m*.1),d,2.4,.5,29.7,33.4),p); s.put(so.box(tuple(q+m*.3),d,1.3,.3,30.4,32.6),DARK)
    s.door('e',0,44,5.2,8.4,1.6,13,False,1.6); stairs(s,'e',0,44.4,22,2.6,8,8,hi)
    for y in (-25,-11.6,11.6,25): s.box(47.6,y,5.4,4.,-1.5,3.4,hi); figure(s,48,y,3.4,3.6,WHITE); figure(s,48.6,y-1.2,3.4,2.2,WHITE); figure(s,48.6,y+1.2,3.4,2.2,WHITE)
    s.box(43.6,0,1.6,9,29.7,35,hi); s.plate('e',sh.Point(0,32.6).buffer(2),44.4,p,.3)
def metopera(s):    # Wallace K. Harrison, 1966
    s.color=C=[.88,.86,.81]; p=s.plain(C); s.trim=p; fin=s.wall(C,[.55,.56,.55],2.1,(.46,.97),1,33.,.6,brick=False); s.mass((-68,-31,-60,31),15.5,fin); s.mass(s.g&sh.box(-61,-32,-9,-21),14,fin); s.mass((-60,-21,60.6,31),33.6,fin,clip=False); s.mass((-51,-11,-8,21),46,p,33,clip=False)
    s.plate('e',sh.box(-20.6,.4,30.6,32),60.7,DARK,.1,.2); F=sh.box(-21,-1.5,31,35); W=52/5
    for i in range(5):
        t=-21+W*(i+.5); F=F-s.arch(t,W-1.1,-2,32.6); [s.plate('e',sh.box(t+d-.07,.4,t+d+.07,31),60.9,STEEL,.12,.2) for d in np.arange(-4,4.1,2)]; [s.plate('e',sh.box(t-W/2,z,t+W/2,z+.16),60.9,STEEL,.12,.2) for z in np.arange(5.6,30,4.8)]
    s.plate('e',F,61,p,7.2,3.6); s.solid((60,-21,68,31),34.2,35,p); [s.plate('e',sh.box(-21+W*i+1.4,8,-21+W*(i+1)-1.4,24),61.1,s.plain(c),.12,.3) for i,c in ((0,[.74,.22,.15]),(4,[.84,.63,.20]))]
def dakota(s):      # Henry Janeway Hardenbergh, 1884
    s.color=C=[.74,.66,.52]; s.trim=t_=s.plain([.60,.49,.36]); p=s.plain(C); s.roofk=s.plain([.38,.36,.35]); k=s.wall(C,[.68,.60,.47],3.4,(.42,.6),2,4.3,1.8,band=[.60,.51,.40],every=2); s.measured(k,27.6,p)
    for z in (5.4,14.4,23.2,27.9): s.cornice(s.g,z,.35 if z<27 else .8,.5)
    G=[('w',-31.6,((-22.5,13),(22.5,13))),('s',-30.6,((-23.6,14),(23.6,14))),('e',31.6,((-22.5,13),(22.5,13))),('n',30.6,((-23.6,14),(23.6,14)))]
    for sd,q,L in G:
        for t,w in L: s.gable(sd,t,q,w,27.8,43.4,p,0,t_,8,win=(3.4,1.6,5.4,1),shoulder=1.2); s.window(sd,t,q,1.4,36,38.6,trim=.2); s.spin(*s.on(sd,t,q,0),[(.3,43.2),(.4,44),(.05,46)],COPPER,6)
        for t in (-9,0,9): s.gable(sd,t,q,4.6,27.8,35.2,p,0,t_,5,win=(1.6,1.,3.6)); 
        for t in (-14.5,14.5): x,y=s.on(sd,t,q,.2); s.spin(x,y,[(.6,8.),(1.9,10.),(1.9,29),(2.2,29.4),(1.2,33.),(.05,37.4)],p,8,np.pi/8); [s.window(sd,t,q+(-1.9 if sd in 'sw' else 1.9),1.3,z,z+2.4,flat=True,trim=.15) for z in (11,15.4,19.8,24.2)]
    s.door('w',0,-31.8,5.2,7.,0,13,False,.9); s.plate('w',sh.box(-5,5.4,5,9.8),-31.8,t_,.5)
def plaza(s):       # Henry Janeway Hardenbergh, 1907
    s.color=C=[.90,.89,.84]; p=s.plain(C); s.trim=hi=s.plain([.94,.93,.89]); s.roofk=G=s.plain([.38,.52,.45]); k=s.wall(C,C,3.5,(.40,.56),2,3.75,1.2,band=[.95,.94,.90],every=5); s.measured(k,62.4,G); s.solid(s.g.buffer(.25,join_style=2),-1.5,9.4,hi); s.cornice(s.g,10.,.9,.9); s.cornice(s.g,17.4,.4,.5); s.cornice(s.g,55,.6,.7); s.cornice(s.g,62.8,1.2,1.2); balusters(s,s.g,62.8,hi,1.1)
    for sd,q,L,t0,t1 in (('e',45.2,((-23,13),(20,13)),-29,27),('n',33.2,((-24,13),(32,12)),-32,40),('s',-33.2,((-30,12),(32,12)),-40,42)):
        n=int((t1-t0)/5.2); row(s,sd,t0,t1,q+(.3 if sd!='s' else -.3),n,2.8,2.,7.8,flat=False,mull=1)
        for t,w in L: s.gable(sd,t,q-(.6 if sd!='s' else -.6),w,63,85.6,p,0,hi,9,shoulder=9.,rk=G); [s.window(sd,t+d,q-(.3 if sd!='s' else -.3),1.5,z,z+2.4,flat=True,trim=.2) for d in (-3,0,3) for z in (65,69)]; s.window(sd,t,q-(.3 if sd!='s' else -.3),2.6,73.4,78,mull=1); s.spin(*s.on(sd,t,q,0),[(.4,85),(.5,86),(.05,89.6)],COPPER,6)
    s.spin(43,30.6,[(4.4,-1),(4.4,68),(4.9,68.4),(4.9,69.2),(4.,72),(2.6,77),(1.,81),(.05,86)],p,16); s.spin(43,30.6,[(4.6,69.2),(3.9,73),(2.6,78),(1.1,82),(.05,87)],G,16)
    for z in np.arange(12,66,3.75): [s.spin(43+4.42*np.cos(a),30.6+4.42*np.sin(a),[(.62,z),(.62,z+2.1)],DARK,4,a+np.pi/4) for a in (.1,.8,1.5)]
    s.solid((45,-6,48.4,6),3.8,4.5,BRONZE); stairs(s,'e',0,45,11,1.2,2.4,4,hi)
def stjohn(s):      # Heins & LaFarge, Ralph Adams Cram, begun 1892, unfinished
    s.color=C=[.62,.57,.50]; p=s.plain(C); s.trim=hi=s.plain([.70,.65,.57]); s.roofk=s.plain([.43,.45,.44]); k=s.tall(C,6.2,3.); s.measured(k,19.8,p); F=-88.4
    for y0,y1 in ((-37,-1),): pass
    c=-8.6
    s.mass((-88,-37.4,-73,20.4),42,p,clip=False); s.mass((-87.4,-36.6,-74,-22),65,s.tall(C,5.4,46.),41.9,clip=False); s.mass((-87.4,4.6,-74,19.6),49,p,41.9,clip=False); s.gable('w',c,-87.4,24,41.8,56.,p,0,hi,16,rk=s.roofk)
    s.rose('w',c,F,33.6,6.2,16); [s.window('w',c+d,F,2.2,43.2,48.4,mull=1) for d in (-4,0,4)]
    for t in (-37,-21.6,4.4,20): block(s,'w',t-1.7,t+1.7,-88,0,3.4,-1.5,30,p); block(s,'w',t-1.3,t+1.3,-88,0,2.2,30,46 if t>-20 else 64,p); x,y=s.on('w',t,-90,0); s.pinnacles(x-.4,y-1.,x+.4,y+1.,31.5,5.,.55,hi)
    for t,w,h in ((c,8.6,16.4),(-17.4,3.6,10.6),(.3,3.6,10.6),(-29.4,8.,14.6),(12.2,8.,14.6)):
        for j in range(4): s.plate('w',s.arch(t,w+2.4-j*.8,.6,h+2-j*.7,True)-(s.arch(t,w+1.6-j*.8,.5,h+1.3-j*.7,True)),F-1.7+j*.45,hi if j%2 else p,.5)
        s.plate('w',s.arch(t,w,.6,h,True),F,DARK,.2); s.plate('w',sh.box(t-w*.36,.6,t+w*.36,h*.5),F-.1,BRONZE,.2); s.gable('w',t,F-1.6,w+3.4,h*.86,h+6.5,p,0,hi,0,thick=.6) if w<4 else s.plate('w',sh.Polygon([(t-w/2-1.8,h*.8),(t+w/2+1.8,h*.8),(t,h+7.4)])-s.arch(t,w+2.,0,h+1.6,True),F-1.7,p,.7)
    for t in (-29.4,12.2): s.window('w',t,F,2.6,23,37,point=True,mull=1); [s.window('w',t+d,F,1.5,23,34,point=True) for d in (-3.6,3.6)]
    for z in (20.6,40.8): block(s,'w',-37.6,20.6,-88,0,.7,z,z+.8,hi)
    for x in np.arange(-68,-2,7.2): [s.box(x,y,1.6,3.2,-1.5,26,p) or s.spin(x,y,[(.9,25.8),(.9,28),(.05,32)],hi,4,np.pi/4) for y in (-27.4,14.2)]
    stairs(s,'w',c,-91.4,56,1.6,6,7,hi)
def riverside(s):   # Allen & Collens and Henry C. Pelton, 1930
    s.color=C=[.74,.72,.67]; p=s.plain(C); s.trim=hi=s.plain([.81,.79,.74]); s.roofk=s.plain([.47,.52,.50]); k=s.tall(C,5.6,2.4); up=s.tall(C,6.,25.); s.mass(s.g,12.,k)
    for g,z in s.tiers:
        for q in sh.get_parts(g):
            if q.geom_type=='Polygon' and q.area>12 and 12<z<60: s.mass(q,z if z<40 else 41,k if z<30 else up,clip=False)
    s.roof(-7,2.6,45,28.6,41,52.4,None,'x',0,.3); s.gable('e',15.6,45,26,40.8,53.6,p,0,hi,1); [s.gable('e',15.6,45.2,.1,40,40.2,p,0,None,0)]
    c=(-16.5,14.5); s.mass((-27,3.4,-6,25.6),62,s.tall(C,5.,40),clip=False); s.mass((-26.2,4.2,-6.8,24.8),84,s.tall(C,3.9,63.),61.9,clip=False); s.cornice((-27,3.4,-6,25.6),62.3,.3,.6); s.crenel((-26.2,4.2,-6.8,24.8),84,hi,1.8,1.8)
    s.mass((-24.4,6.2,-8.6,22.8),101,s.tall(C,3.,85.6),83.9,clip=False); s.crenel((-24.4,6.2,-8.6,22.8),101,hi,1.8,1.6); s.spin(*c,[(7.6,101),(7.4,110),(6.9,110.4),(6.6,113.4)],s.tall(C,2.8,102),8,np.pi/8); s.spire(*c,5.6,113.4,121.5,s.roofk)
    for x,y in ((-26.4,4.),(-6.6,4.),(-26.4,25),(-6.6,25)): s.box(x,y,2.6,2.6,-1.5,84,p); s.spin(x,y,[(1.4,83.8),(1.4,89),(1.7,89.4),(.05,96)],hi,8,np.pi/8)
    for x,y in ((-24.2,6.4),(-8.8,6.4),(-24.2,22.6),(-8.8,22.6)): s.spin(x,y,[(1.1,84),(1.1,104),(1.4,104.4),(.05,111)],hi,8,np.pi/8)
    q=29.4
    for j in range(4): s.plate('n',s.arch(-16.5,8.4-j*.9,0,13.6-j*.9,True),q+1.2-j*.3,hi if j%2 else p,.4)
    s.plate('n',s.arch(-16.5,4.4,0,10,True),q+1.2,DARK,.2,.35); s.plate('n',sh.box(-18.5,.2,-14.5,4.6),q+1.4,BRONZE,.2,.35); s.gable('n',-16.5,q+.6,11.,10.4,19.6,p,0,hi,0); s.window('n',-16.5,25.8,7.,24,38,point=True,mull=3)
    for x in np.arange(-3,45,6.8): s.box(x,29.8,1.5,2.4,-1.5,23,p); s.spin(x,29.8,[(.8,22.8),(.8,25),(.05,28.6)],hi,4,np.pi/4)
def lowlibrary(s):  # Charles Follen McKim, 1897
    s.color=C=[.77,.76,.72]; p=s.plain(C); s.trim=hi=s.plain([.83,.82,.78]); k=s.wall(C,C,5.4,(.40,.72),3,8.6,2.6,brick=False); s.mass(s.g,20.6,lambda n:p if n[0]<-.9 else k); s.cornice(s.g,17.4,.7,.9); s.cornice(s.g,21,.4,.6); s.solid((-30,-17,-22,17),16.6,21.6,p)
    O=sh.box(-16.6,-16.6,16.6,16.6)-sh.union_all([sh.Polygon([(a*17,b*17),(a*10.4,b*17),(a*17,b*10.4)]) for a in (-1,1) for b in (-1,1)]); s.mass(O,30,p,20.5,clip=False); s.cornice(O,30.4,.7,.9)
    for sd,q in (('w',-16.6),('e',16.6),('s',-16.6),('n',16.6)): L=sh.Point(0,23.4).buffer(5.2)&sh.box(-9,23.4,9,40); s.plate(sd,L.buffer(.4),q,hi,.2); s.plate(sd,L,q,DARK,.1,.24); [s.plate(sd,sh.box(t-.12,23.4,t+.12,28.4),q,hi,.12,.32) for t in (-2.2,0,2.2)]
    s.spin(0,0,[(16,30.2),(16,31.2),(15.2,31.3),(15.2,32.2),(14.4,32.3),(13.6,34.6),(11.6,37.4),(8.6,39.7),(4.8,41.1),(.05,41.6)],hi,40)
    cols(s,(-31,-15.6),(-31,15.6),10,4.6,16.4,.72,hi,14); block(s,'w',-17.4,17.4,-22,0,10.2,16.4,19.2,hi); block(s,'w',-17.4,17.4,-22,0,10.4,-1.5,4.6,p); s.plate('w',sh.box(-15.8,4.8,15.8,16.2),-22.,p,.1,.2); row(s,'w',-15,15,-30,5,2.6,5.4,13.4,mull=1); stairs(s,'w',0,-32.4,46,4.5,17,13,hi)
def farley(s):      # McKim, Mead & White, 1914
    s.color=C=[.78,.77,.73]; p=s.plain(C); s.trim=hi=s.plain([.84,.83,.79]); k=s.wall(C,C,5.9,(.42,.74),3,12.8,8.4,brick=False); s.roofk=8; s.g=s.g-sh.box(104,-45,118,45); s.measured(lambda n:p if n[0]>.9 else k,24.,p); s.cornice(s.g,24.5,1.,1.4); s.cornice(s.g,27.4,.4,.6); ground(s,s.g,7.2,.7,hi)
    s.solid((103,-45,112.4,45),20.6,25.,p); s.plate('e',sh.box(-44,8,44,20.6),104.2,DARK,.1,.2); [s.plate('e',sh.box(t-.9,8,t+.9,20.6),104.2,p,.3,.3) for t in np.linspace(-43.6,43.6,21)]; cols(s,(112.6,-43.4),(112.6,43.4),20,8,21.4,.86,hi,14); block(s,'e',-45,45,104,0,9.8,21.4,24.4,hi); block(s,'e',-45,45,104,0,10,-1.5,8,p); stairs(s,'e',0,114,90,7.8,12,15,hi)
    for a in (-1,1): block(s,'e',*sorted((a*45,a*59)),104,0,10.4,-1.5,25,p); block(s,'e',*sorted((a*45.6,a*58.4)),104,0,9.8,25,28.6,p); s.window('e',a*52,114.4,5.,8.6,18.4,trim=.7,mull=3); s.cornice((104,min(a*45,a*59),114.4,max(a*45,a*59)),25.2,.8,1.2); [cols(s,(114.9,a*52+d),(114.9,a*52+d),1,8,21.4,.7,hi) for d in (-5,5)]
def cloisters(s):   # Charles Collens, 1938, around medieval parts
    s.color=C=[.64,.58,.48]; p=s.plain(C); s.trim=hi=s.plain([.72,.66,.56]); s.roofk=s.plain([.50,.30,.22]); k=s.wall(C,C,5.6,(.22,.34),1,6.,3.4,'round',brick=False)
    s.measured(k,9.,p); T=(10.4,-15.2,21.6,-4.6); s.mass(T,37.4,p,clip=False); s.cornice(T,37.7,.5,.5); s.roof(*T,37.7,42.,s.roofk,'x',5.4,.4)
    for sd,q,t in (('s',T[1],16),('n',T[3],16),('w',T[0],-9.9),('e',T[2],-9.9)): [s.window(sd,t+d,q,1.1,z,z+4,trim=.25) for d in (-2.7,-1.1,1.1,2.7) for z in (31.6,)]; [s.window(sd,t+d,q,.9,25,28,trim=.2) for d in (-1.9,1.9)]; s.window(sd,t,q,.7,18,20.4,trim=.15)
def newmuseum(s):   # SANAA, 2007
    s.color=C=[.79,.80,.81]; p=s.wall(C,[.72,.73,.75],1.2,(.04,.9),1,1.2,0.,brick=False); s.trim=STEEL; s.levels(p,least=15); s.mass(s.g,9.8,p); s.plate('w',sh.box(-10.6,.2,10.6,4.4),-15.6,DARK,.2,.4)
def whitney(s):     # Renzo Piano, 2015
    s.color=C=[.70,.75,.78]; p=s.wall(C,[.65,.70,.74],1.1,(.03,.96),1,12.,0.,brick=False); s.trim=STEEL; s.levels(p,least=15); s.mass(s.g,5.2,s.wall([.6,.66,.7],[.30,.37,.42],2.4,(.9,.9),1,5.,.2,brick=False))
    s.plate('w',sh.box(-19,8,-3,15),-43,DARK,.1,.2); s.plate('w',sh.box(-16,30,-1,41),-36,DARK,.1,.3); [s.plate('w',sh.box(-16+i*2.5-.1,30,-16+i*2.5+.1,41),-36,STEEL,.12,.4) for i in range(7)]; s.plate('s',sh.box(-40,18.6,-30,24),-20,DARK,.1,.2); s.plate('s',sh.box(2,8.4,24,12),-20,DARK,.1,.2)
    for x0,x1,z in ((9,23,39.4),(20,33,32.4),(33,43,25.3)): s.parapet((x0,-14,x1,6),z,1.1,.08,STEEL)
def carnegie(s):    # William Tuthill, 1891
    s.color=C=[.66,.46,.31]; p=s.plain(C); s.trim=hi=s.plain([.72,.54,.39]); k=s.wall(C,C,3.6,(.46,.58),2,4.7,5.4,'arch',band=[.72,.54,.39],every=3); s.levels(k,least=20); s.mass(s.g,30,k); 
    for z in (6.6,16.6,26.2): s.cornice(s.g,z,.45,.6)
    s.cornice(s.g,30.5,1.1,1.1)
    for sd,q,t0,t1,n in (('e',31,-15,15,5),('n',23,-28,28,9)): row(s,sd,t0,t1,q,n,3.4,8.,15.2,flat=False,mull=1,trim=.45); piers(s,sd,t0,t1,q,n,.8,7,16.2,hi); row(s,sd,t0,t1,q,n,2.6,1.,5.,flat=False)
    s.solid((31,-9,34,9),4.8,5.6,DARK)
def borohall(s):    # Gamaliel King, 1848; cupola 1898
    s.color=C=[.80,.79,.74]; p=s.plain(C); s.trim=hi=s.plain([.87,.86,.81]); k=s.wall(C,C,3.9,(.36,.58),3,4.8,1.8,brick=False); s.mass(s.g&sh.box(-30,-20,30,13.6),17,k); s.cornice(s.g&sh.box(-30,-20,30,13.6),17.4,.8,1.); s.roof(-24,-17.6,24,13.6,17.4,21,8,'x',6.)
    s.portico('n',0,13,18.4,5,6,4.4,14.6,hi,.72,4.2,0); s.roof(-9.6,8,9.6,18,17.6,21.6,8,'y'); stairs(s,'n',0,18.4,19,4.2,7,12,hi); row(s,'n',-9,9,13.4,5,1.5,5.4,9.6)
    c=(0,-2); s.box(*c,10,10,19,24.4,p); s.cornice((-5,-7,5,3),24.8,.5,.7); s.box(*c,7,7,24.6,30,p); [s.plate(sd,sh.Point(t,27.4).buffer(1.3),q,WHITE,.2) for sd,q,t in (('s',-5.5,0),('n',1.5,0),('w',-3.5,-2),('e',3.5,-2))]; s.cornice((-3.5,-5.5,3.5,1.5),30.3,.5,.6)
    s.spin(*c,[(2.2,30.2),(2.2,35.4)],DARK,8); [s.spin(c[0]+2.8*np.cos(a),c[1]+2.8*np.sin(a),[(.36,30.2),(.3,35.2)],hi,8) for a in np.arange(8)*np.pi/4]; s.spin(*c,[(3.4,35.2),(3.5,36),(2.9,36.3),(2.6,37.8),(1.5,39.4),(.7,40),(.6,41),(.05,41.4)],hi,16); figure(s,*c,41.2,2.4,10)
def library(s):     # Alfred Morton Githens & Francis Keally, 1941
    s.color=C=[.83,.78,.66]; p=s.plain(C); s.trim=hi=s.plain([.88,.84,.73]); k=s.wall(C,C,6.4,(.24,.88),1,15.,1.6,brick=False); s.levels(p,least=30); s.mass(s.g,15.4,k); s.parapet(s.g,15.4,.9,.5)
    X=[(6,43),(15,35),(26,29),(38,28),(50,30)]; Q=sh.Polygon(X+[(46,18),(8,24)]); s.mass(Q,20.6,p,clip=False); s.parapet(Q,20.6,.7,.5); a,b=np.array((15.,35.)),np.array((38.,28.)); d=(b-a)/np.hypot(*(b-a)); m=np.array([-d[1],d[0]]); m=m if m[1]>0 else -m; c=np.array((26.,30.2))
    def slab(t,w,z0,z1,k_,o,th=.3): s.put(so.box(tuple(c+d*t+m*o),d,w,th,z0,z1),k_)
    slab(0,26,-1.5,20.2,p,.0,3.); slab(0,11,2.6,17.2,hi,1.6,.5); slab(0,8.2,2.6,15.8,DARK,1.8,.4)
    for t in (-3.9,3.9): slab(t,1.5,2.6,16.2,10,2.2,.8)
    for i in range(5):
        for j in range(3): slab(-2.2+j*2.2,1.3,7.2+i*1.7,8.4+i*1.7,10,2.1,.2)
    for t in (-10.4,10.4): slab(t,2.2,4,15,DARK,1.52,.2)
    for j in range(7): s.put(so.box(tuple(c+m*(3.+j*.9)),d,24,2.4+j*1.8 if False else 1.,-1.5,2.4-j*.34),hi)
def tweed(s):       # John Kellum & Leopold Eidlitz, 1881
    s.color=C=[.80,.77,.68]; p=s.plain(C); s.trim=hi=s.plain([.87,.84,.76]); k=s.wall(C,C,4.5,(.38,.6),2,6.6,1.6,brick=False); s.roofk=8; s.g=s.g-sh.box(-8.4,22.6,8.4,30); s.measured(k,18.6,p); s.cornice(s.g,7.2,.4,.6); s.cornice(s.g,19.1,1.,1.2); s.parapet(s.g,19.1,.9,.4)
    s.portico('n',0,22.6,16.4,4.8,4,5.6,16.4,hi,.8,4.4,0); stairs(s,'n',0,27.8,15,5.2,8,12,hi); row(s,'n',-7,7,22.8,3,2.,6.6,12.6)
def surrogate(s):   # John R. Thomas; Horgan & Slattery, 1907
    s.color=C=[.71,.64,.53]; p=s.plain(C); s.trim=hi=s.plain([.78,.72,.61]); k=s.wall(C,C,4.6,(.42,.58),2,5.,2.4,brick=False); R=s.plain([.40,.43,.45]); s.mass(s.g,29.4,k); s.cornice(s.g,29.9,1.1,1.2); s.cornice(s.g,11.4,.6,.7); s.cornice(s.g,24.6,.7,.8); G=sh.box(-28.6,-22.6,28.6,23.6); s.mansard(-28.4,-22.4,28.4,23.4,30,39.6,3.4,R); s.mass((-24.6,-18.6,24.6,19.6),41,p,38,clip=False); s.cornice((-25,-19,25,20),40,.4,.6,COPPER)
    cols(s,(-13.4,-26.2),(13.4,-26.2),8,12,24,.72,hi); block(s,'s',-14.6,14.6,-25,0,1.8,11.2,12,hi); block(s,'s',-14.6,14.6,-25,0,1.9,24,26,hi)
    for t in (-5.4,0,5.4): s.door('s',t,-25,2.6,5.4,.6,13,False,.6)
    for t in np.linspace(-23,23,7): s.gable('s',t,-22.4,3.4,30,35.6,hi,0,None,2.4,win=(1.3,.9,3.2)); s.gable('n',t,23.4,3.4,30,35.6,hi,0,None,2.4,win=(1.3,.9,3.2))
    s.gable('s',0,-23.6,9,30,40.4,hi,0,None,4,shoulder=3.,win=(2.6,1.2,5.4)); [figure(s,t,-26.6,26,3.4,hi) for t in np.linspace(-13,13,8)]
def jefferson(s):   # Frederick Clarke Withers & Calvert Vaux, 1877
    s.color=C=[.57,.25,.19]; cr=[.78,.71,.60]; p=s.plain(C); s.trim=hi=s.plain(cr); s.roofk=R=s.plain([.36,.37,.40]); k=s.wall(C,C,3.9,(.42,.62),1,6.6,1.8,'arch',band=cr,every=1); s.measured(k,16.4,p); s.cornice(s.g,16.8,.4,.5); ground(s,s.g,7.4,.4,hi); ground(s,s.g,11.6,.3,hi)
    s.gable('s',-4,-11.2,11,16.6,28.6,p,0,hi,6,win=(5.,1.,8.4,2,'p')); [s.window('s',-4+d,-11.3,2.4,8.4,15,point=True,mull=1) for d in (-3.2,0,3.2)]; s.gable('s',-15.4,-11.2,7.6,16.6,24.4,p,0,hi,4,win=(2.6,1.,5,1,'p')); s.gable('s',7,-11.2,7.,16.6,24.,p,0,hi,4,win=(2.4,1.,5,1,'p'))
    c=(17.6,-6.8)
    for j in range(9): s.spin(*c,[(4.3-j*.06,-1.5 if j==0 else j*3.3),(4.24-j*.06,j*3.3+2.8)],p,16); s.spin(*c,[(4.36-j*.06,j*3.3+2.8),(4.34-j*.06,j*3.3+3.3)],hi,16)
    s.spin(*c,[(4.2,29.6),(4.9,31.),(4.9,32.2),(3.7,32.4)],hi,16); s.box(*c,6.4,6.4,32.2,40.6,p); s.cornice((c[0]-3.2,c[1]-3.2,c[0]+3.2,c[1]+3.2),41,.5,.6)
    for sd,q,t in (('s',c[1]-3.2,c[0]),('n',c[1]+3.2,c[0]),('w',c[0]-3.2,c[1]),('e',c[0]+3.2,c[1])): s.plate(sd,sh.Point(t,37).buffer(2.2),q,hi,.15); s.plate(sd,sh.Point(t,37).buffer(1.8),q,WHITE,.1,.2); s.plate(sd,sh.box(t-.1,37,t+.1,38.5),q,DARK,.1,.28); s.plate(sd,sh.box(t,36.9,t+1.1,37.1),q,DARK,.1,.28); s.gable(sd,t,q,5,40.8,45,p,0,hi,1)
    s.spire(*c,3.9,41,53.5,R,4); s.spin(*c,[(.1,53),(.35,53.8),(.05,55)],10,6); s.pinnacles(c[0]-3.2,c[1]-3.2,c[0]+3.2,c[1]+3.2,41.6,4,.5,hi); [s.window('s',c[0]+d,-11.1,1.5,9,14,point=True) for d in (-1.2,1.2)]; s.door('s',c[0],-11.2,2.2,4.2,0,13,True,.6)
def radiocity(s):   # Edward Durell Stone and Associated Architects, 1932
    s.color=C=[.72,.68,.60]; p=s.plain(C); s.trim=hi=s.plain([.78,.74,.66]); k=s.wall(C,[.42,.41,.40],2.9,(.40,.66),1,3.8,6.4,brick=False); s.mass(s.g,27.2,lambda n:p if abs(n[1])>.9 else k)
    for g,z in s.tiers:
        for q in sh.get_parts(g):
            if q.geom_type=='Polygon' and q.area>30 and z>27.4: s.mass(q,z,k if q.bounds[0]<-30 else p,27.,clip=False)
    s.parapet(s.g,27.2,.6,.3)
    for t,c in ((-14,[.72,.58,.28]),(0,[.70,.30,.24]),(14,[.30,.45,.52])): [ (s.plate(sd,sh.Point(t,18).buffer(3.),q,STEEL,.25),s.plate(sd,sh.Point(t,18).buffer(2.7),q,s.plain(c),.12,.3),s.plate(sd,sh.Point(t,18).buffer(1.2),q,10,.12,.38)) for sd,q in (('s',s.g.bounds[1]),)]
def naturalhistory(s): # Cady, Berg & See 1892-1900; John Russell Pope 1936
    s.color=C=[.55,.37,.29]; br=[.58,.36,.27]; p=s.plain(C); st=[.80,.77,.71]; hi=s.plain(st); s.trim=hi; s.roofk=s.plain([.45,.33,.30]); gr=s.plain([.60,.42,.35]); k=s.wall(br,br,4.4,(.46,.62),2,5.2,2.2); q=s.wall(C,C,4.6,(.44,.64),2,5.4,2.2,'arch',brick=False)
    s.measured(lambda n:q if n[1]<-.5 else k,20.6,k); s.cornice(s.g,21,.5,.7,gr)
    for x,y in ((-12.6,-97),(11.6,-97),(101.6,-82.6)): s.spin(x,y,[(5.2,-1.5),(5.2,28),(5.7,28.6),(5.7,29.4),(4.2,33),(.05,41.5)],p,16); s.spin(x,y,[(5.8,29.4),(4.3,33.2),(.05,42)],s.roofk,16); [s.spin(x+5.25*np.cos(a),y+5.25*np.sin(a),[(.6,z),(.6,z+2.8)],DARK,4,a+np.pi/4) for a in np.arange(12)*np.pi/6 for z in (4,10,16,22)]
    for i in range(4): t=-6+i*4; s.door('s',t,-97.4,2.4,5.4,4.4,13,False,.5)
    stairs(s,'s',0,-97.6,18,4.2,8,10,gr)
    B=(94,1,109,39); s.mass(B,31,hi,clip=False); s.cornice(B,24.8,.9,1.2); s.cornice(B,31.4,.5,.7); s.window('e',20,109,12.6,3.4,22.6,trim=1.2,mull=3); s.plate('e',sh.box(13.8,11.2,26.2,12.2),109.1,hi,.3,.3); s.plate('e',sh.box(14.4,3.4,25.6,9),109.1,BRONZE,.1,.3)
    for t in (5.6,11.,29.,34.4): block(s,'e',t-1.6,t+1.6,109,0,3.,-1.5,5.2,hi); cols(s,(110.6,t),(110.6,t),1,5.2,20.4,.95,hi,14); block(s,'e',t-1.6,t+1.6,109,0,3.,20.4,23.,hi); figure(s,110.6,t,24.8,4.,hi)
    stairs(s,'e',20,112,36,3.3,9,9,hi)
def peristyle(s,C,z1,bay,r,deep=5.,z0=0.):
    "a glass hall inside a ring of tall columns, under a flat stone roof"
    s.color=C; p=s.plain(C); s.trim=p; g=s.wall([.66,.67,.66],[.32,.38,.42],3.2,(.92,.92),1,7.,.4,brick=False); G=sh.simplify(s.g,1.); I=G.buffer(-deep,join_style=2); s.mass(I,z1,g,clip=False); s.solid(G,z1-2.6,z1,p); X=np.asarray(sh.geometry.polygon.orient(G.buffer(-.9,join_style=2)).exterior.coords)
    for a,b in zip(X,X[1:]):
        l=np.hypot(*(b-a)); n=int(round(l/bay))
        for i in range(n): x,y=a+(b-a)*i/n; s.spin(x,y,[(r*.55,z0-1.5),(r*.62,z0+2),(r,z1*.55),(r*.7,z1-3.8),(r*2.2,z1-2.6)],p,8,np.pi/8)
def geffen(s): peristyle(s,[.88,.86,.81],23.,7.2,.75)
def edges(P,small=3.):
    "straight runs of an outline, each with the building on its left"
    X=np.asarray(sh.geometry.polygon.orient(sh.simplify(P,.3)).exterior.coords); return [(a,b,np.hypot(*(b-a))) for a,b in zip(X,X[1:]) if np.hypot(*(b-a))>small]
def ogee(t,w,z0,z1): h=min(w*1.05,(z1-z0)*.45); return sh.Polygon([(t-w/2,z0),(t+w/2,z0),(t+w/2,z1-h),(t+w*.36,z1-h*.55),(t+w*.12,z1-h*.25),(t,z1),(t-w*.12,z1-h*.25),(t-w*.36,z1-h*.55),(t-w/2,z1-h)])
def plaza47(s):     # Rosario Candela, 1928: brown brick with gold terra cotta, Venetian Gothic
    s.color=C=[.45,.33,.27]; Y=[.80,.68,.42]; y=s.trim=s.plain(Y); p=s.plain(C); k=s.wall(C,[.42,.30,.25],3.,(.40,.52),2,3.06,.7); f=s.wall([.66,.52,.36],None,1.9,(.62,.56),2,3.06,.7); G=s.g
    X=np.asarray(sh.geometry.polygon.orient(sh.simplify(G,.3)).exterior.coords); tip=np.array((18.7,-13.85)); s.mass(G,48.6,lambda n:f if n[0]>.55 and n[1]<-.3 else k); s.mass((-14.2,-11,9,8),52.8,k,48.5); s.mass((-14.2,-11,-8.6,-4.6),62.4,p,52.7); s.cornice((-14.2,-11,-8.6,-4.6),62.8,.4,.6,y)
    for z,o,h in ((10.2,.32,.6),(13.4,.38,.7),(42.6,.3,.45),(48.9,.75,.8)): s.cornice(G,z,o,h,y)
    s.parapet(G,48.9,1.,.3,y); st=[(a,b,l) for a,b,l in edges(G,1.8) if (a+b)[0]/2>-19 and ((a+b)[1]/2<-14 or (b-a)@np.array((-.8,.6))>.9*l)]
    for a,b,l in st:
        n=int(round(l/1.05))
        for i in range(n+1): t=l*i/n; s.slab(a,b,sh.box(max(0,t-.16),47.2,min(l,t+.16),48.3),y,.42)      # little brackets under the cornice
        s.slab(a,b,sh.box(0,46.9,l,47.2),y,.2)
    F=max((q for q in edges(G,1.5) if (q[0]+q[1])[0]/2>17.5),key=lambda q:(q[0]+q[1])[0],default=None)
    if F is not None:
        a,b,l=F
        for j in range(31): h=1.55; w=.42 if j%2 else .62; s.slab(a,b,sh.union_all([sh.box(0,j*h+.6,w,(j+1)*h+.6),sh.box(l-w,j*h+.6,l,(j+1)*h+.6)]),y,.14)      # toothed corner stones
        s.slab(a,b,ogee(l/2,min(l*.72,1.9),5.4,10.),y,.2); s.slab(a,b,ogee(l/2,min(l*.5,1.25),5.7,9.2),DARK,.1,.16)
    def gothic(a,b,l,t,w,z0,z1,n=1,balc=False):
        for i in range(n):
            c=t+(i-(n-1)/2)*(w+.55); s.slab(a,b,ogee(c,w+.75,z0-.35,z1+.85),y,.2); s.slab(a,b,ogee(c,w,z0,z1),DARK,.1,.14); s.slab(a,b,sh.box(c-.05,z0,c+.05,z1-.3),y,.1,.2); s.slab(a,b,sh.box(c-w/2,(z0+z1)/2,c+w/2,(z0+z1)/2+.12),y,.1,.2)
        W=n*(w+.55)+.5
        if balc: s.slab(a,b,sh.box(t-W/2,z0-1.1,t+W/2,z0-.75),y,1.05); [s.slab(a,b,sh.box(t-W/2+W*j/(4*n)-.07,z0-.8,t-W/2+W*j/(4*n)+.07,z0+.25),y,.14,.88) for j in range(4*n+1)]; s.slab(a,b,sh.box(t-W/2,z0+.2,t+W/2,z0+.36),y,.2,.86); [s.slab(a,b,sh.Polygon([(t+q-.14,z0-1.1),(t+q+.14,z0-1.1),(t+q+.1,z0-2.),(t+q-.1,z0-2.)]),y,.7) for q in (-W/2+.3,W/2-.3)]
    for a,b,l in st:
        if l<6: continue
        south=(a+b)[1]/2<-14; m=(2 if l<14 else 4)
        for j in range(m):
            t=l*(j+.5)/m; gothic(a,b,l,t,1.25,6.,9.2)
            if south and j in (0,2) or not south and j==m//2: gothic(a,b,l,t,1.3,15.4,19.,2 if south else 3,True)
        t=l/2; gothic(a,b,l,t,1.3,36.4,39.8,3 if l>9 else 1,True)
        for z in (24.6,30.7): gothic(a,b,l,l*.2,1.2,z,z+2.2); gothic(a,b,l,l*.8,1.2,z,z+2.2)
    a,b,l=max(st,key=lambda q:q[2]); s.slab(a,b,ogee(l*.62,3.4,-.5,5.4),y,.7); s.slab(a,b,ogee(l*.62,2.1,-.5,4.2),BRONZE,.1,.66)
    s.box(-11.4,-7.8,6.4,7.2,62.4,63.,p)
def flatiron(s):    # Daniel H. Burnham, 1902: limestone below, glazed terra cotta above
    s.color=C=[.75,.70,.61]; p=s.plain(C); hi=s.trim=s.plain([.82,.78,.70]); N=sh.box(-40,-20,26.6,20); G=(s.g&N).buffer(-1.15).buffer(-1.6).buffer(1.6,quad_segs=3); O=sh.simplify((s.g&N).buffer(-.2),.2); s.mass(s.g-N.buffer(-.6),4.8,s.wall([.42,.44,.42],[.32,.36,.36],1.9,(.86,.84),1,4.6,.2,brick=False),clip=False)
    base=s.wall(C,[.70,.65,.56],2.75,(.50,.62),2,4.2,.6,band=[.66,.61,.53],every=1,brick=False); mid=s.wall([.73,.67,.57],[.68,.62,.52],2.05,(.50,.60),2,3.86,1.1,brick=False); top=s.wall(C,C,2.75,(.44,.7),1,3.9,.4,brick=False)
    s.mass(G,17.6,base,clip=False); s.mass(G,69,mid,17.5,clip=False); s.mass(G,82,p,68.9,clip=False)
    for z,o,h in ((5.2,.5,.6),(12.6,.3,.45),(17.8,.75,.9),(22.2,.4,.5),(64.6,.45,.6),(69.2,.75,1.)): s.cornice(G,z,o,h,hi)
    for z in np.arange(1.1,17,1.05): s.cornice(G,z,.07,.62,p)      # cut stone courses
    for a,b,l in edges(G,1.2):
        n=max(1,int(round(l/2.75))); w=l/n
        for i in range(n):
            t=w*(i+.5); s.slab(a,b,s.arch(t,w*.56,70.4,78.6),DARK,.1); s.slab(a,b,s.arch(t,w*.56+.5,70.2,78.9)-s.arch(t,w*.56,70.2,78.6),hi,.3); s.slab(a,b,sh.box(t-w*.28,74.,t+w*.28,74.7),hi,.22); s.slab(a,b,sh.box(t-.06,70.4,t+.06,78.4),hi,.16)
            s.slab(a,b,sh.box(t-w*.2,79.6,t+w*.2,81.),DARK,.1)
        for i in range(n+1): t=min(max(w*i,.25),l-.25); s.slab(a,b,sh.box(t-.24,69.4,t+.24,79.),hi,.5); s.slab(a,b,sh.Polygon([(t-.3,82.6),(t+.3,82.6),(t+.24,80.9),(t-.24,80.9)]),hi,1.15)
        if l>18:      # three shallow bays roll out of each long side
            for q in (.24,.5,.76):
                W=5.6; s.put(np.zeros((0,3,3)),p); d=(b-a)/l; m=np.array([d[1],-d[0]]); c=a+d*l*q; B=sh.Polygon([tuple(c-d*W/2-m*.3),tuple(c+d*W/2-m*.3),tuple(c+d*W*.36+m*.85),tuple(c-d*W*.36+m*.85)]); s.mass(B,64.2,mid,23.,clip=False); s.solid(B.buffer(.2,join_style=2),22.4,23.1,hi); s.solid(B.buffer(.2,join_style=2),63.9,64.5,hi)
    s.solid(O.buffer(.1),82.6,83.7,hi); s.solid(O.buffer(.75,join_style=2),83.6,84.5,hi); s.solid(O.buffer(.35,join_style=2),84.4,85.1,hi); s.parapet(O,85.,1.9,.4,hi)
    X=O.exterior
    for t in np.arange(0,X.length,2.9): c=np.asarray(X.interpolate(t).coords[0]); s.box(*c,.7,.7,84.9,87.5,hi)
    I=G.buffer(-2.6,join_style=2); s.mass(I,91.6,top,84.,clip=False); s.cornice(I,91.8,.4,.5,hi); s.box(-18,2,6,4,91.6,94.2,p); s.box(-8,-6,4,3,91.6,93.6,STEEL); s.pole(20,-9,91.6,9)
def turn(s,a):
    "swing the drawing frame round so a front that stands at an angle can be drawn square"
    a=np.radians(a); R=lambda g:sh.affinity.rotate(g,-a,origin=(0,0),use_radians=True); s.u=s.u*np.cos(a)+s.v*np.sin(a); s.v=np.array([-s.u[1],s.u[0]]); s.g=R(s.g); s.tiers=[(R(g),z) for g,z in s.tiers]
def crown(s,eave,stone):
    "measured levels and slopes above the eaves, without the walls below"
    m=s.mass; s.mass=lambda *a,**k:None; s.measured(stone,eave,stone); del s.mass
def star(x,y,r): return sh.Polygon([(x+(r if i%2==0 else r*.4)*np.sin(i*np.pi/5),y+(r if i%2==0 else r*.4)*np.cos(i*np.pi/5)) for i in range(10)])
def macys(s):       # De Lemos & Cordes, 1902 (Broadway); Robert D. Kohn, 1924-31 (west)
    s.color=C=[.47,.27,.22]; Y=[.80,.75,.65]; s.trim=y=s.plain(Y); br=s.plain(C); cu=s.plain([.36,.50,.45]); gn=s.wall([.36,.50,.45],[.30,.38,.36],2.6,(.72,.7),2,4.6,.4,brick=False); E=s.g&sh.box(-3,-60,120,60); W=s.g-E
    base=s.wall(Y,[.70,.65,.56],5.4,(.62,.62),3,5.4,1.,brick=False); mid=s.wall(C,[.30,.33,.31],5.4,(.60,.80),3,4.5,.4); top=s.wall(Y,Y,5.4,(.3,.4),1,5.,3.,brick=False); wk=s.wall([.66,.57,.45],[.58,.49,.38],3.3,(.52,.58),2,4.1,1.)
    s.mass(E,11.4,base); s.mass(E,34.4,mid,11.3); s.mass(E,46.6,y,34.3); s.mass(E.buffer(-1.3,join_style=2),51.6,gn,46.5,cap=TAR,clip=False)
    for z,o,h in ((5.9,.35,.5),(11.8,.6,.8),(35.,.55,.9),(37.,.3,.4),(47.2,1.5,1.3)): s.cornice(E,z,o,h,y)
    s.cornice(E.buffer(-1.3,join_style=2),52.,.3,.5,cu); s.parapet(E.buffer(1.1,join_style=2),47.2,.9,.12,cu)
    for a,b,l in edges(E,15):
        if (b-a)[1]<-.5*l and (a+b)[0]/2<50: continue       # the party wall with the later building
        bway=abs((b-a)[1])>.5*l; n=int(round(l/5.6)); w=l/n
        for i in range(n):
            t=w*(i+.5); end=bway and i in (0,n-1); f=sh.box(t-w/2+.1,37,t+w/2-.1,45.8)
            s.slab(a,b,s.arch(t,w*.56+.9,37.4,45.6),y,.22); s.slab(a,b,s.arch(t,w*.56,37.8,45.),DARK,.1,.16); s.slab(a,b,sh.box(t-w*.28,40.2,t+w*.28,40.7),y,.12,.2); [s.slab(a,b,sh.box(t+q-.07,37.8,t+q+.07,44.6),y,.1,.2) for q in (-w*.1,w*.1)]
            if end:
                s.slab(a,b,sh.box(t-w/2,11.8,t+w/2,34.2),br,.3); [s.slab(a,b,sh.box(t-w*.42,38+j*1.5,t-w*.31,38.7+j*1.5)|sh.box(t+w*.31,38+j*1.5,t+w*.42,38.7+j*1.5),br,.14,.1) for j in range(5)]
                for z in (14,29): s.slab(a,b,sh.box(t-1.3,z-.5,t+1.3,z+4.1),y,.2,.3); s.slab(a,b,sh.box(t-.8,z,t+.8,z+3.3),DARK,.1,.46); s.slab(a,b,sh.Polygon([(t-1.6,z+4.1),(t+1.6,z+4.1),(t,z+5.4)]),y,.3,.3)
            else: s.slab(a,b,sh.box(t-w*.3,14.,t+w*.3,32.6),gn,.7)      # copper bay windows
        for i in range(1 if bway else 0,n if bway else n+1):
            t=min(max(w*i,.5),l-.5)
            if bway: d=(b-a)/l; m=np.array([d[1],-d[0]]); c=a+d*t+m*.55; s.spin(*c,[(.95,11.8),(.95,12.6),(.72,13.),(.7,20),(.6,32.6),(.95,33.6),(.95,34.2)],y,12)
            else: s.slab(a,b,sh.box(t-.45,11.8,t+.45,34.2),br,.4); s.slab(a,b,sh.box(t-.6,32.8,t+.6,34.2),y,.5)
            s.slab(a,b,sh.box(t-.4,35.,t+.4,46.),y,.4)
        if bway:
            s.slab(a,b,sh.box(l/2-9,6.4,l/2+9,9.8),y,.5); g=s.plain([.72,.56,.24])
            for j,q in enumerate((-6,-3,0,3,6)): s.slab(a,b,sh.box(l/2+q-.7,7.,l/2+q+.7,9.2),g,.2,.5)
    pk=s.plain([.72,.57,.47]); X=46; Q=-30.4; g=s.plain([.72,.56,.24])      # the old main entrance on 34th Street
    block(s,'s',X-6.3,X+6.3,Q,0,.9,-1,11.4,pk); s.window('s',X,Q-.9,6.,0,8.2,mull=2,frame=pk); block(s,'s',X-6.8,X+6.8,Q,0,1.4,10.4,11.6,pk); block(s,'s',X-6.6,X+6.6,Q,0,1.3,17.4,20.2,pk); s.window('s',X,Q-.2,6.,12.6,17.2,flat=True,mull=3)
    for q in (-5.3,-3.9,3.9,5.3): figure(s,X+q,Q-.9,12.8,4.7,WHITE)
    for q in (-4.6,4.6): block(s,'s',X+q-1.5,X+q+1.5,Q,0,1.3,11.6,12.8,pk)
    s.plate('s',sh.Point(X,13.4).buffer(1.5),Q-1.2,g,.3); s.plate('s',sh.Point(X,13.4).buffer(1.15),Q-1.5,WHITE,.1)
    crown_=[(t,z) for t,z in s.tiers if z>53 and t.centroid.x>-3 and t.area>25]; [s.mass(t,z,cu if z<53.5 else br,46.5,clip=False) for t,z in crown_]
    low_=W; s.mass(W,59.,wk); s.cornice(W,59.4,.4,.7,y); s.cornice(W,12.,.4,.6,y)
    for t,z in s.tiers:
        if z>60 and t.centroid.x<-3 and t.area>40: s.mass(t,z,wk,58.9,clip=False); s.cornice(t,z+.3,.15,.5,y)
    s.plate('e',sh.box(-10,84,-3,98),-53.1,WHITE,.25); s.plate('e',star(-6.5,94,2.8),-53.3,s.plain([.80,.12,.14]),.12)
def bam(s):         # Herts & Tallant, 1908
    s.color=C=[.88,.83,.72]; p=s.plain(C); s.trim=y=s.plain([.84,.77,.62]); tc=s.plain([.70,.36,.24]); gn=s.plain([.42,.56,.48]); gd=s.plain([.80,.62,.32]); k=s.wall(C,C,4.6,(.32,.36),2,4.8,3.); Q=-30.4
    s.measured(lambda n:p if n[0]<-.9 or n[0]>.9 else k,21.6,p); F=s.g&sh.box(-40,-40,-14.5,40)
    for sd,q in (('n',28.1),('s',-26.2)): s.plate(sd,sh.box(-30.4,0,-14.5,21.6),q,p,.5)
    F=F.buffer(.45,join_style=2)
    for z,o,h,c in ((5.6,.25,6.,y),(9.3,.35,.5,y),(10.,.6,.7,gn),(10.6,.4,.5,gd),(18.9,.25,.4,y),(20.6,.35,.5,gd),(21.6,1.,.9,gn),(22.5,1.7,.9,y),(22.9,1.4,.4,gd)): s.cornice(F,z,o,h,c)
    s.parapet(F,22.8,2.2,.5,y); X=np.asarray(F.exterior.coords)
    for a,b,l in edges(F,10):
        if (a+b)[0]/2>-16: continue
        n=int(round(l/3.4)); w=l/n
        for i in range(n): s.slab(a,b,sh.box(w*i+.7,23.3,w*(i+1)-.7,24.5),tc,.12); 
        for i in range(0,n+1,3): t=min(max(w*i,.5),l-.5); c=a+(b-a)/l*t; figure(s,*c,24.9,1.9,gd)
        for i in range(int(l/1.1)): t=.55+i*1.1; s.slab(a,b,sh.box(t-.2,20.7,t+.2,21.5),tc if i%2 else gn,.95)
    for j in range(5):
        t=1.+(j-2)*7.9; s.plate('w',s.arch(t,5.7,10.6,18.8),Q-.45,gd,.25); s.plate('w',s.arch(t,4.9,10.7,18.3),Q-.6,y,.25); s.window('w',t,Q-.7,3.7,11.4,17.5,mull=3,frame=gn,trim=.15); s.plate('w',sh.box(t-1.85,13.4,t+1.85,13.7),Q-.8,gn,.12,.2); s.plate('w',sh.Point(t,15.7).buffer(1.1)-sh.Point(t,15.7).buffer(.85),Q-.8,gn,.12,.2)
        s.window('w',t,Q-.45,2.6,4.4,8.2,flat=True,frame=y,mull=1,trim=.6)
    for sd,q in (('n',28.6),('s',-26.9)): s.plate(sd,s.arch(-22.4,5.2,10.6,18.8),q,gd,.3); s.plate(sd,s.arch(-22.4,4.4,10.7,18.3),q,p,.5); s.window(sd,-22.4,q+(.3 if sd=='n' else -.3),1.9,11.4,14.6,flat=True,frame=y,mull=1,trim=.5); s.plate(sd,sh.Point(-22.4,16.4).buffer(1.),q,y,.7); s.plate(sd,sh.Point(-22.4,16.4).buffer(.7),q,DARK,.1,.45); s.window(sd,-22.4,q,2.2,4.2,7.6,flat=True,trim=.6)
    gl=s.plain([.62,.76,.74]); [block(s,'w',-18,20,Q-.4,0,.6*(4-j),1.,3.9+.18*(j+1),y) for j in range(4)]
    for i in range(24): t=-19+i*40/24; z=8.7+.45*np.sin(i*2*np.pi/6); s.solid((Q-5.2,t,Q-.4,t+40/24-.1),z,z+.12,gl)      # the rippled glass canopy of 2012
    for i in range(6): t=-19+i*8; s.put(so.box((Q-2.8,t),(1,0),4.8,.14,8.3,8.55),STEEL)
def nycourt(s):     # Guy Lowell, 1927
    turn(s,-63.4); s.color=C=[.74,.72,.67]; p=s.plain(C); s.trim=hi=s.plain([.80,.78,.73]); P=sh.box(-18.4,-60,23.2,-38.45); s.g=(s.g-P).buffer(0); s.g=max(sh.get_parts(s.g),key=lambda q:q.area)
    lo=s.wall(C,[.66,.64,.60],2.6,(.46,.58),2,4.6,1.2,brick=False); mid=s.wall(C,[.58,.57,.53],5.2,(.42,.62),2,6.4,.6,brick=False); up=s.wall(C,C,5.2,(.30,.46),2,5.2,1.6,brick=False); fr=lambda a:(lambda n:p if n[1]<-.97 else a); F=sh.Polygon(s.g.exterior)
    s.mass(s.g,13.,fr(lo)); s.mass(s.g,28,fr(mid),12.9); s.mass(s.g,43.8,fr(up),27.9); crown(s,43.8,p)
    for z,o,h in ((13.4,.4,.7),(27.4,.4,.6),(30.2,.8,.8),(44.4,1.2,1.2)): s.cornice(F,z,o,h,hi)
    s.parapet(F,44.4,1.2,.4,hi)
    for a,b,l in edges(F,12):
        n=max(2,int(round(l/5.2))); w=l/n; front=(a+b)[1]/2<-37
        for i in range(n+1):
            t=min(max(w*i,.7),l-.7)
            if not front: s.slab(a,b,sh.box(t-.6,13.4,t+.6,24.6),hi,.4); s.slab(a,b,sh.box(t-.85,24.6,t+.85,26.8),hi,.65)
    for t in (-20.6,25.4): 
        for z in (15,21,32,38): s.window('s',t,-38.4,1.5,z,z+3.2,flat=True,trim=.35)
    for i in range(7): s.window('s',2.4+(i-3)*5.4,-38.45,2.1,19.4,22.4,flat=True,trim=.4); s.window('s',2.4+(i-3)*5.4,-38.45,2.4,12.4,17.2,flat=True,trim=.5)
    s.window('s',2.4,-38.5,4.,11.6,18.6,flat=True,trim=.9,mull=1); T,D=2.4,13.2; block(s,'s',T-20.8,T+20.8,-38.4,0,D+.3,-1.5,11.4,hi); r=.84
    for q,x0,x1 in ((D-1.4,T-19.4,T+19.4),): cols(s,(x0,-38.4-q),(x1,-38.4-q),10,11.4,25.,r,hi,14)
    for x in (T-19.4,T+19.4): cols(s,(x,-38.4-D+5.6),(x,-38.4-D+9.8),2,11.4,25.,r,hi,14)
    for x0,x1,d0,d1 in ((T-20.6,T+20.6,D-2.6,D),(T-20.6,T-18.1,0,D),(T+18.1,T+20.6,0,D)): block(s,'s',x0,x1,-38.4,d0,d1,25.,29.,hi)
    block(s,'s',T-20.6,T+20.6,-38.4,0,D,28.2,29.2,hi); block(s,'s',T-21.4,T+21.4,-38.4,0,D+.9,29.,29.9,hi); s.gable('s',T,-38.4-D,42.6,29.8,37.6,p,0,hi,D); s.plate('s',sh.Polygon([(T-16,30.7),(T+16,30.7),(T,36.2)]),-38.6-D,s.plain([.62,.60,.55]),.1)
    for i in range(13): h=.8+4.*(1-abs(i-6)/6.6); figure(s,T+(i-6)*2.2,-39.-D,30.6,h,hi)
    for t,z in ((T-20.4,30.6),(T,37.8),(T+20.4,30.6)): s.box(t,-37.8-D,1.7,1.7,z-1.,z+.6,hi); figure(s,t,-37.8-D,z+.6,4.2,hi)
    [block(s,'s',T-17,T+17,-38.7-D,0,10.*(j+1)/15,5,6.9+4.3*(15-j)/16,hi) for j in range(15)]
    for t in (T-18.7,T+18.7): block(s,'s',t-1.7,t+1.7,-38.7-D,0,8.,5,10.4,hi)
    h=[sh.Polygon(q) for q in s.g.interiors]; R=min(h,key=lambda q:abs(q.length**2/q.area-4*np.pi)); c=R.centroid; r=np.sqrt(R.area/np.pi)      # the rotunda in the middle court
    s.spin(c.x,c.y,[(r-.2,20),(r-.2,34.),(r-.6,34.2),(r*.86,36.8),(r*.62,39.),(r*.3,40.2),(1.7,40.4),(1.7,42.4),(1.2,42.8),(.05,43.6)],GREEN(s),28); s.pole(2.4,-32,45,13)
def bxcourt(s):     # Max Hausle & Joseph H. Freedlander, 1934
    s.color=C=[.80,.76,.65]; p=s.plain(C); s.trim=hi=s.plain([.84,.80,.70]); cop=s.plain([.72,.58,.30]); porch=sh.union_all([sh.box(-11,33.65,11,50),sh.box(-11,-50,11,-33.55),sh.box(37.95,-11,60,11),sh.box(-60,-11,-37.6,11)]); B=s.g-porch; court=sh.box(-14,-10,14,9.6); B=B-court
    lo=s.wall(C,C,5.35,(.24,.6),1,3.5,.8,brick=False); s.mass(B,5.,p); s.mass(B,11.6,lo,4.9); s.mass(B,48.6,p,11.5); s.mass(court,13.2,p); O=sh.Polygon(B.exterior); crown(s,48.6,p)
    for z,o,h in ((5.4,.35,6.5),(11.9,.25,.5),(13.7,.2,.3),(44.6,.18,.35),(48.9,.3,.5)): s.cornice(O,z,o,h,hi)
    gl=s.wall([.66,.52,.24],[.66,.52,.24],2.2,(.86,.66),2,4.05,.3,brick=False)
    for a,b,l in edges(O,30):
        n=11; m=6.2; w=(l-2*m)/n
        for i in range(-1,n+1):
            t=m+w*(i+.5) if 0<=i<n else (m*.62 if i<0 else l-m*.62)
            if i<0 or i>=n: continue
            s.slab(a,b,sh.box(t-1.12,14.2,t+1.12,43.6),gl,.12)
        for i in range(n+1): t=m+w*i; s.slab(a,b,sh.box(t-.95,13.8,t+.95,44.2),p,.55)
        for q in (0,l-m+.9): s.slab(a,b,sh.box(q,13.8,q+m-.9,44.2),p,.55); 
        for i in range(int(l/1.6)): t=.8+i*1.6; s.slab(a,b,sh.box(t-.5,45.3,t+.5,47.7),hi,.14 if i%2 else .24)      # the carved frieze
    for sd,q,t in (('n',33.7,.4),('s',-33.6,0),('e',38.05,-.3),('w',-37.6,0)):
        block(s,sd,t-10.4,t+10.4,q,0,4.6,-1.5,6.3,hi)
        for x in (-9.2,9.2): block(s,sd,t+x-1.2,t+x+1.2,q,0,4.5,6.3,10.6,p)
        for x in (-5.1,-1.75,1.75,5.1): c=s.on(sd,t+x,q,3.6); s.spin(*c,[(.72,6.3),(.62,6.6),(.56,10.2),(.72,10.6)],hi,12)
        block(s,sd,t-10.5,t+10.5,q,0,4.7,10.6,13.6,p); block(s,sd,t-10.8,t+10.8,q,0,5.,13.4,14.,hi); [s.window(sd,t+x,q,2.4,6.4,10.2,flat=True,frame=cop,mull=1) for x in (-5.4,0,5.4)]
        for i in range(9): c=s.on(sd,t+(i-4)*2.,q,4.6); s.box(*c,1.2 if sd in 'ns' else .4,.4 if sd in 'ns' else 1.2,11.2,13.,hi)
        [block(s,sd,t-10,t+10,q+(4.6 if sd in 'ne' else -4.6),0,3.*(j+1)/6,2,4.6+1.7*(6-j)/7,hi) for j in range(6)]; pk=s.plain([.80,.66,.60])
        for x in (-12.6,12.6): c=s.on(sd,t+x,q,4.2); s.box(*c,2.6,2.6,2,6.,pk); [figure(s,c[0]+e,c[1]+f,6.,3.4,pk) for e,f in ((-.7,.2),(.7,-.2),(0,.6))]
def ellis(s):       # Boring & Tilton, 1900
    turn(s,-26.8); s.color=C=[.56,.29,.23]; Y=[.80,.76,.66]; br=s.plain(C); s.trim=y=s.plain(Y); tile=6; cu=GREEN(s); grn=s.plain([.56,.66,.56]); M=sh.box(33,-26,154,26.6); k=s.wall(C,[.70,.60,.50],4.2,(.44,.54),2,5.4,1.4,'round',band=Y,every=1); kr=s.wall(C,C,3.6,(.40,.5),2,4.6,1.2)
    for g,z in s.tiers:
        for q in sh.get_parts(g-M):
            if q.geom_type=='Polygon' and q.area>12: s.mass(q,z,kr if z>4 else br,clip=False)
    for B in ((34.1,-24.2,72,26.2),(115,-24.4,152.9,26.)):
        g=s.g&sh.box(*B); s.mass(g,17.6,k); s.cornice(g,17.9,.8,1.1); s.parapet(g,17.9,1.2,.4,y); s.cornice(g,5.6,.25,.5); s.cornice(g,1.2,.25,2.4)
        for i in (0,1): x=B[0] if B[0]<50 else B[2]; [s.box(x,q,1.5,1.5,-1,17,y) for q in (B[1]+.6,B[3]-.8)]
    H=(72,-17.5,115,23.4); s.mass(H,20.4,br,clip=False); s.cornice(H,17.6,.5,1.); s.cornice(H,20.8,1.1,1.1); s.parapet(H,20.8,1.,.5,y); s.roof(75,-14.8,112,20.6,20.6,28.,tile,'x',12.)
    for z in (22.6,): [s.window('s',93.5+q,-12.,2.2,z-1,z+1.2,trim=.2) for q in (-9,0,9)]
    for sd,q in (('s',-17.5),('n',23.4)):
        o=-1 if sd=='s' else 1
        for t in (80.7,93.5,106.3):
            for j in range(9): a=np.pi*(j+.5)/9; s.plate(sd,sh.Polygon([(t+r*np.cos(b),11.4+r*np.sin(b)) for r,b in ((4.35,a-.16),(6.,a-.13),(6.,a+.13),(4.35,a+.16))]),q,y,.7)
            s.plate(sd,s.arch(t,9.6,0,16.2)-s.arch(t,8.6,-1,15.7),q,y,.5); s.window(sd,t,q,8.5,.6,15.6,mull=5,frame=grn,trim=.1)
            for z in (4.6,8.2,11.2): s.plate(sd,sh.box(t-4.2,z,t+4.2,z+.4),q,grn,.2,.3)
        for t in (73.4,87.1,99.9,113.6):
            for j in range(11): block(s,sd,t-1.35,t+1.35,q,0,.8,.2+j*1.05,1.1+j*1.05,y)
            block(s,sd,t-1.2,t+1.2,q,0,.6,11.6,17,y); figure(s,t,q+o*1.,13.2,3.6,y)
        block(s,sd,72,115,q,0,.55,-1.5,1.,y); [block(s,sd,73+i*3,74.6+i*3,q,0,.5,18.3,19.4,DARK) for i in range(14)]
    band=s.wall(C,Y,60.,(.001,.001),1,60.,140.,brick=False)
    for x in (71.2,115.8):
        for q in (-18.6,22.4):
            s.box(x,q,6.6,6.6,-1.5,22.4,br); [s.box(x,q,6.9,6.9,z,z+.7,y) for z in np.arange(1.,22,1.5)]; s.box(x,q,7.4,7.4,0,4.6,y); s.cornice((x-3.3,q-3.3,x+3.3,q+3.3),22.8,.7,.9)
            for a in (-2.3,2.3):
                for b in (-2.3,2.3): s.box(x+a,q+b,1.5,1.5,22.6,28.6,br); [s.box(x+a,q+b,1.65,1.65,z,z+.45,y) for z in (23.4,24.8,26.2,27.6)]
            s.box(x,q,3.6,3.6,22.6,28.6,DARK); s.box(x,q,6.4,6.4,27.8,28.8,y); s.cornice((x-3.1,q-3.1,x+3.1,q+3.1),29.4,.7,.7)
            for a,b in ((-3,-3),(3,-3),(-3,3),(3,3)): s.spin(x+a,q+b,[(.45,29.3),(.4,30.4),(.6,30.6),(.05,31.4)],cu,6)
            s.spin(x,q,[(2.9,29.3),(2.9,30.4),(2.7,30.6),(2.5,31.8),(1.9,33.1),(1.,34.),(.6,34.2),(.6,35.2),(.75,35.3),(.3,36.2),(.05,38.4)],cu,16)
    red=5; gl=8      # the glazed canopy to the ferry landing
    for i in range(8):
        y0=-20.5-i*5; [s.box(93.5+a,y0,.35,.35,-1,5.5,red) for a in (-3.2,3.2)]; s.box(93.5,y0,9.,.22,5.4,5.7,red)
    s.roof(88.9,-57,98.1,-18.4,5.7,7.4,red,'y',0.); s.roof(89.4,-56.8,97.6,-18.4,5.85,7.52,gl,'y',0.)
    s.pole(93.5,3,28,8)
def facing(t,way):       # turn every triangle to face up, down, in or out (from the middle), so it takes the light properly
    t=np.asarray(t,float).reshape(-1,3,3); n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); m=t.mean(1); d={'up':n[:,2],'down':-n[:,2],'out':(n[:,:2]*m[:,:2]).sum(1),'in':-(n[:,:2]*m[:,:2]).sum(1)}[way]; f=d<0; t[f]=t[f][:,::-1]; return t
def skin(R,way='out'):        # an open shell through rings of points
    T=[]
    for A,B in zip(R,R[1:]):
        for i in range(len(A)): j=(i+1)%len(A); T+=[[A[i],A[j],B[j]],[A[i],B[j],B[i]]]
    return facing(T,way)
def beam(a,b,w):    # a square steel member between two points
    a,b=np.asarray(a,float),np.asarray(b,float); d=(b-a)/np.linalg.norm(b-a); e=np.cross(d,[0,0,1.]); e=e/np.linalg.norm(e) if np.linalg.norm(e)>1e-3 else np.array([1.,0,0]); f=np.cross(d,e); q=[(e+f)*w/2,(f-e)*w/2,(-e-f)*w/2,(e-f)*w/2]; T=[]
    for i in range(4):
        u,v=q[i],q[(i+1)%4]; T+=[[a+u,a+v,b+v],[a+u,b+v,b+u]]
    T=np.array(T); n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); g=((T.mean(1)-(a+b)/2)*n).sum(1)<0; T[g]=T[g][:,::-1]; return T
def ashe(s):        # Rossetti, 1997; retractable roof by Rossetti, 2016
    s.color=[.93,.94,.94]; w=WHITE; w2=s.plain([.84,.86,.87]); st=s.plain([.25,.30,.40]); tan=s.plain([.74,.68,.54]); hi=s.plain([.80,.78,.72]); seat=s.plain([.17,.27,.46]); br=s.wall([.62,.33,.24],[.62,.33,.24],4.6,(.62,.5),3,4.6,1.4)
    O=np.array([(69.,34.),(34.,69.),(-34.,69.),(-69.,34.),(-69.,-34.),(-34.,-69.),(34.,-69.),(69.,-34.)]); ring=lambda k,z:np.c_[O*k,np.full(8,z)]
    # three storeys of brick around the foot, set in eight blocks
    B=sh.Polygon(O*.70); s.mass(B,9.6,br,clip=False); s.cornice(B,10.,.35,.6,hi)
    for a,b,l in edges(B,10):
        m=(a+b)/2; d=(b-a)/l; n=np.array([d[1],-d[0]]); Q=sh.Polygon([m-d*l*.33-n*3,m+d*l*.33-n*3,m+d*l*.33+n*4.2,m-d*l*.33+n*4.2]); s.mass(Q,14.2,br,clip=False); s.cornice(Q,14.6,.35,.6,hi)
    # the bowl: stepped underside, rim, seats inside
    R=[]; n=11
    for j in range(n+1): k=.56+.27*j/n; z=12.5+22.*j/n; R+=[ring(k,z)]+([ring(k,z+22./n*.7)] if j<n else [])
    s.put(skin(R),tan); s.put(skin([ring(.83,34.5),ring(.83,35.8),ring(.80,35.8),ring(.80,34.6)]),st); s.put(skin([ring(.80,34.6),ring(.52,16.),ring(.50,14.),ring(.26,2.)],'up'),seat)
    # the roof's own steel: it stands clear of the bowl
    P=np.concatenate([O[i]+(O[(i+1)%8]-O[i])*np.array([[0.],[1/3],[2/3]]) for i in range(8)])
    for i,p in enumerate(P):
        c=i%3==0; e=[*p*.985,40.6]; s.put(beam(e,[*p*.72,38.2],.55),st); s.put(beam([*p*.72,38.2],[*p*.72,41.5],.45),st); s.put(beam([*p*.80,35.6],[*p*.86,40.8],.5),st); s.put(beam([*p*.60,14.],[*p*.82,34.4],.6),st)
        if c:
            f=[*p*.955,-1.]; s.put(beam(f,e,1.15),st); h=[*p*.955,5.]
            for q in (P[(i+1)%24],P[i-1]): s.put(beam(h,[*q*.975,40.4],.85),st)
            s.put(beam(h,[*p*.80,35.],.8),st); s.box(*(p*.955),3.2,3.2,-1.,2.6,hi)
    s.put(skin([ring(.985,40.4),ring(1.,40.4),ring(1.,42.1),ring(.985,42.1)]),st); s.put(skin([ring(1.,41.2),ring(.45,41.4)],'down'),w2)
    K=[(1.004,42.),(.93,43.1),(.86,44.6),(.78,46.4),(.70,48.),(.60,49.6),(.5,50.6)]; s.put(skin([ring(k,z) for k,z in K],'up'),w)
    for i in range(8):      # seams in the fabric
        for f in np.arange(0,1,.125):
            p=O[i]+(O[(i+1)%8]-O[i])*f; d=(O[(i+1)%8]-O[i]); d=d/np.hypot(*d)*.16
            for (k,z),(k2,z2) in zip(K[:-2],K[1:-1]): a,b=p*k,p*k2; s.put(facing([[[*(a-d),z+.12],[*(a+d),z+.12],[*(b+d),z2+.12]],[[*(a-d),z+.12],[*(b+d),z2+.12],[*(b-d),z2+.12]]],'up'),w2)
    # two sliding panels, closed, as the 2017 scan found them
    h=lambda x,y:58.2-8.6*(x/41)**2-3.*(abs(y)/41)**2; X=np.linspace(-41,41,25)
    for o in (-1,1):
        Y=np.linspace(.25,41,9)*o; 
        for a,b in zip(X,X[1:]):
            for c,d in zip(Y,Y[1:]): s.put(facing([[[a,c,h(a,c)],[b,c,h(b,c)],[b,d,h(b,d)]],[[a,c,h(a,c)],[b,d,h(b,d)],[a,d,h(a,d)]]],'up'),w)
            y=41*o; s.put(facing([[[a,y,h(a,y)-1.1],[b,y,h(b,y)-1.1],[b,y,h(b,y)+.15]],[[a,y,h(a,y)-1.1],[b,y,h(b,y)+.15],[a,y,h(a,y)+.15]]],'out'),w2); y=39.6*o; s.put(facing([[[a,y,46.],[b,y,46.],[b,y,h(b,y)-.3]],[[a,y,46.],[b,y,h(b,y)-.3],[a,y,h(a,y)-.3]]],'out'),tan)
            if abs(a)>.1:
                s.put(beam([a,40.6*o,46.8],[a,40.6*o,h(a,41)-1.],.28),st)
                for c,d in zip(Y,Y[1:]): s.put([[[a-.13,c,h(a,c)+.1],[a+.13,c,h(a,c)+.1],[a+.13,d,h(a,d)+.1]],[[a-.13,c,h(a,c)+.1],[a+.13,d,h(a,d)+.1],[a-.13,d,h(a,d)+.1]]] if o>0 else [[[a+.13,c,h(a,c)+.1],[a-.13,c,h(a,c)+.1],[a-.13,d,h(a,d)+.1]],[[a+.13,c,h(a,c)+.1],[a-.13,d,h(a,d)+.1],[a+.13,d,h(a,d)+.1]]],w2)
        for x in (-41,41):
            for c,d in zip(Y,Y[1:]): s.put(facing([[[x,c,46.],[x,d,46.],[x,d,h(x,d)]],[[x,c,46.],[x,d,h(x,d)],[x,c,h(x,c)]]],'out'),w2)
def rail(s,a,b,z,k,h=1.,cell=1.15,th=.07):    # a white railing with crossed bars
    a,b=np.asarray(a,float),np.asarray(b,float); l=np.hypot(*(b-a)); n=max(1,int(round(l/cell))); w=l/n
    s.slab(a,b,sh.box(0,z+h-.1,l,z+h),k,.12); s.slab(a,b,sh.box(0,z+.08,l,z+.16),k,th)
    for i in range(n): s.slab(a,b,sh.LineString([(w*i,z+.12),(w*(i+1),z+h-.06)]).buffer(.035,cap_style=2),k,th); s.slab(a,b,sh.LineString([(w*i,z+h-.06),(w*(i+1),z+.12)]).buffer(.035,cap_style=2),k,th)
    for i in range(0,n+1,3): s.slab(a,b,sh.box(max(w*i-.08,0),z,min(w*i+.08,l),z+h+.12),k,.16,-.02)
def shutters(s,side,t,p,w,z0,z1,k,f):
    s.window(side,t,p,w,z0,z1,flat=True,frame=f,mull=1,trim=.12); s.plate(side,sh.box(t-w/2,(z0+z1)/2-.04,t+w/2,(z0+z1)/2+.04),p,f,.14,.24)
    for a in (-1,1): s.plate(side,sh.box(*sorted((t+a*(w/2+.14),t+a*(w/2+.68)))[:1],z0-.05,sorted((t+a*(w/2+.14),t+a*(w/2+.68)))[1],z1+.05),p,k,.12,.14)
def gracie(s):      # attributed to Ezra Weeks, 1799; ballroom wing by Mott B. Schmidt, 1966
    s.color=C=[.90,.84,.62]; p=s.plain(C); s.trim=hi=s.plain([.95,.95,.93]); gn=s.plain([.38,.47,.46]); br=s.plain([.56,.32,.25]); rf=s.plain([.44,.44,.43]); G=1.3; F=2.7
    H=(1.1,-10.2,16.2,12.6); s.mass(H,10.2,p,clip=False); s.cornice(H,10.5,.45,.55,hi); s.roof(1.1,-10.2,16.2,12.6,10.5,12.7,rf,'y',5.5)
    for z in np.arange(F+.35,10.,.42): s.solid(sh.box(*H).buffer(.03,join_style=2)-sh.box(*H).buffer(-.05,join_style=2),z,z+.05,s.plain([.80,.74,.54]))      # clapboards
    for x,y in ((4.,-5.5),(4.,7.5),(13.2,-5.5),(13.2,7.5)): s.box(x,y,1.,1.9,10.5,14.4,br); s.box(x,y,1.2,2.1,14.2,14.5,hi)
    W=(-19.4,-3.1,-3.6,12.7); s.mass(W,8.3,p,clip=False); s.cornice(W,8.7,.45,.6,hi); s.roof(-19.4,-3.1,-3.6,12.7,8.7,11.6,rf,'x',7.); s.mass((-3.7,-2.2,1.2,12.3),6.7,p,clip=False); s.cornice((-3.7,-2.2,1.2,12.3),7.1,.3,.45,hi)
    D=sh.union_all([sh.box(1.1,-12.9,19.4,-10.2),sh.box(16.2,-12.9,19.4,12.3)]); s.solid(D,-1.,F-.25,s.plain([.62,.63,.60])); s.solid(D.buffer(.12,join_style=2),F-.25,F,hi); s.solid(D.buffer(.2,join_style=2),6.15,6.75,hi)
    E=[((1.1,-12.7),(19.2,-12.7)),((19.2,-12.7),(19.2,12.2)),((19.2,12.2),(16.3,12.2))]
    for a,b in E: rail(s,a,b,6.75,hi)
    rail(s,(1.2,-12.8),(19.1,-12.8),F,hi); rail(s,(19.2,-12.7),(19.2,-2.2),F,hi); rail(s,(19.2,2.2),(19.2,12.2),F,hi)
    for a,b in (((1.2,-10.1),(16.1,-10.1)),((16.1,-10.1),(16.1,12.5)),((16.1,12.5),(1.2,12.5)),((1.2,12.5),(1.2,-10.1))): rail(s,a,b,10.5,hi,.95)
    for a,b,n in (((1.4,-12.6),(19.,-12.6),6),((19.,-12.6),(19.,-2.2),4),((19.,2.2),(19.,12.),4)): cols(s,a,b,n,F,6.2,.15,hi,8)
    [block(s,'e',-2.1,2.1,19.4,.3*i,.3*(i+1),-1.,F-(F-G)*(i+1)/7,s.plain([.46,.46,.45])) for i in range(6)]; [s.put(beam([19.4,y,F+.9],[21.3,y,G+1.],.1),hi) for y in (-2.1,2.1)]; [s.box(21.3,y,.2,.2,G-.5,G+1.2,hi) for y in (-2.1,2.1)]
    s.window('e',0,16.2,1.25,F,F+2.9,k=s.plain([.86,.86,.82]),trim=.5); [s.window('e',t,16.2,.45,F+.7,F+2.2,flat=True,trim=.1) for t in (-1.15,1.15)]
    for t in (-8.2,-4.3,4.3,8.6): shutters(s,'e',t,16.2,1.15,F+.45,F+2.75,gn,hi)
    for t in (-8.2,-4.3,0,4.3,8.6): shutters(s,'e',t,16.2,1.1,7.1,9.2,gn,hi)
    for t in (3.8,8.6,13.4): shutters(s,'s',t,-10.2,1.15,F+.45,F+2.75,gn,hi); shutters(s,'s',t,-10.2,1.1,7.1,9.2,gn,hi); shutters(s,'n',t,12.6,1.1,7.1,9.2,gn,hi); shutters(s,'n',t,12.6,1.15,F+.45,F+2.75,gn,hi)
    for t in (-6,-1.5,3,7.5): shutters(s,'w',t,1.1,1.1,7.6,9.4,gn,hi)
    for sd,q,T in (('s',-3.1,(-16.6,-11.5,-6.4)),('n',12.7,(-16.6,-11.5,-6.4)),('w',-19.4,(-.2,4.8,9.8))):
        for t in T: s.window(sd,t,q,1.7,G+.5,G+4.4,frame=hi,mull=1,trim=.2); s.plate(sd,sh.box(t-.85,G+2.4,t+.85,G+2.5),q,hi,.14,.24)
def quoins(s,side,t,p,z0,z1,k,way,out=.12):    # corner stones, long and short by turns
    for i in range(int((z1-z0)/.62)): w=1.15 if i%2 else .75; s.plate(side,sh.box(*((t,z0+i*.62) if way>0 else (t-w,z0+i*.62)),*((t+w,z0+i*.62+.56) if way>0 else (t,z0+i*.62+.56))),p,k,out)
def mcny(s):        # Joseph H. Freedlander, 1932
    s.color=C=[.56,.29,.22]; hi=s.trim=s.plain([.90,.89,.85]); p=s.plain(C); k=s.wall(C,C,3.5,(.34,.5),2,4.6,3.); T=5.; S=SLATE
    for g,z in s.tiers:
        if z<15 and g.area>25: s.mass(g,z,k,clip=False)
    M=(-18.,-8.4,17.6,7.9); s.mass(M,24.5,lambda n:p if n[1]>.9 else k,clip=False); s.roof(*M,24.6,31.5,S,'x'); [s.gable(sd,-.25,q,16.3,24.4,32.1,p,0,hi,0) for sd,q in (('w',-18.),('e',17.6))]
    for z,o,h in ((20.4,.35,.7),(24.7,.6,.7)): s.cornice(M,z,o,h)
    for x in (-15.4,15.): s.box(x,-3.2,1.7,3.4,27,35.6,p); s.box(x,-3.2,2.1,3.8,35.2,35.8,hi); s.box(x,-3.2,2.,3.7,33.6,33.9,hi)
    for W,a in (((-30.4,-3.7,-16.4,23.5),1),((16.5,-3.7,30.4,23.5),-1)):
        x0,y0,x1,y1=W; m=(x0+x1)/2; s.mass(W,22.6,lambda n:p if n[1]>.9 else k,clip=False); s.cornice(W,22.9,.6,.8); s.cornice(W,10.1,.2,.4); s.roof(x0,y0,x1,y1,22.9,27.4,S,'y',over=.3); s.gable('n',m,23.5,14.6,22.8,27.7,p,0,hi,0); s.window('n',m,23.8,1.5,23.9,25.6,trim=.25)
        for z,h in ((6.2,2.4),(11.6,2.7),(15.8,2.5),(19.6,1.9)):
            for t in (m-4,m,m+4): s.window('n',t,23.5,1.35,z,z+h,flat=True,mull=1,trim=.2); s.plate('n',sh.box(t-1.05,z+h+.2,t+1.05,z+h+.5),23.5,hi,.2)
        s.solid(sh.box(*W).buffer(.15,join_style=2)-sh.box(*W).buffer(-.1),-1.5,T,hi)
        for t,w in ((x0,1),(x1,-1)): quoins(s,'n',t,23.5,T,22.,hi,w)
        for sd,q in (('w',x0),('e',x1)): quoins(s,sd,23.5,q,T,22.,hi,-1)
        q=x1 if a>0 else x0; sd='e' if a>0 else 'w'; A=(q,9.4,q+3.,21.8) if a>0 else (q-3.,9.4,q,21.8); s.mass(A,9.1,p,clip=False,cap=S); s.cornice(A,9.4,.3,.5)
        for i in range(4): s.window(sd,10.9+i*3.1,q+3.*a,2.1,T+.1,T+3.4,trim=.22)
        s.window('n',(A[0]+A[2])/2,21.8,1.9,T+.1,T+3.4,trim=.22)
    R=sh.box(-16.4,7.9,16.5,22.6); s.solid(R,-1.5,T,hi); [s.parapet(sh.box(*q),T,1.05,.3,hi) for q in ()]
    for x0,x1 in ((-16.4,-5.6),(5.6,16.5)):
        block(s,'n',x0,x1,22.6,-.5,0,T,T+.2,hi); block(s,'n',x0,x1,22.6,-.5,0,T+.95,T+1.15,hi); [s.spin(x0+.4+i*.55,22.35,[(.1,T+.2),(.17,T+.45),(.08,T+.75),(.12,T+.95)],hi,6) for i in range(int((x1-x0-.4)/.55))]
        for x in (x0+.5,x1-.5): s.box(x,22.35,.9,.9,T,T+1.35,hi)
    [block(s,'n',-5.2,5.2,22.6,.36*i,.36*(i+1),0.,T-(T-2.9)*(i+1)/13,hi) for i in range(12)]; [block(s,'n',*sorted((a*5.2,a*6.)),22.6,0,4.6,0.,T-.3,hi) for a in (-1,1)]
    for z,h in ((6.,2.6),(11.6,2.7),(16.,2.4),(21.4,1.9)):
        for t in (-14.4,-11.4,-8.4,8.4,11.4,14.4): s.window('n',t,7.9,1.35,z,z+h,flat=True,mull=1,trim=.2); s.plate('n',sh.box(t-1.05,z+h+.2,t+1.05,z+h+.5),7.9,hi,.2)
    block(s,'n',-6.4,6.4,7.9,0,.5,T,20.4,hi); block(s,'n',-6.6,6.6,7.9,0,3.1,T,10.2,hi)
    s.window('n',0,11.,2.2,T,T+3.7,flat=True,trim=.5,mull=1); s.plate('n',sh.box(-1.9,T+4.2,1.9,T+4.6),11.,hi,.4); [s.window('n',t,11.,1.5,T+.8,T+3.4,flat=True,trim=.3) for t in (-4.2,4.2)]
    for t in (-3.9,0,3.9): s.window('n',t,8.4,1.6,10.8,14.3,flat=True,mull=1,trim=.25); s.window('n',t,8.4,1.5,15.6,17.9,flat=True,mull=1,trim=.2)
    cols(s,(-5.7,10.2),(5.7,10.2),4,10.2,18.7,.52,hi,14); block(s,'n',-6.5,6.5,7.9,0,3.,18.7,20.6,hi); s.gable('n',0,10.6,13.4,20.6,24.4,hi,0,hi,3.4); s.plate('n',sh.Polygon([(-5,21.1),(5,21.1),(0,23.6)]),10.8,s.plain([.80,.79,.75]),.1,.1)
def carnegiehouse(s): # Babb, Cook & Willard, 1902: Andrew Carnegie's house, now the Cooper Hewitt
    s.color=C=[.50,.27,.22]; hi=s.trim=s.plain([.80,.77,.69]); p=s.plain(C); k=s.wall(C,C,3.6,(.36,.5),2,4.3,2.5); cop=s.plain([.30,.36,.34]); G=1.6; M=(s.g&sh.box(-34,6,8.95,29)).buffer(0); M=max(sh.get_parts(M),key=lambda q:q.area)
    for g,z in s.tiers:
        c=g.centroid
        if g.area>14 and (c.x>10 or c.y<5): s.mass(g-M.buffer(.1),z,k,clip=False)
    s.mass(M,18.4,p); s.mass(M.buffer(.18,join_style=2),8.2,hi,clip=False)
    for z in np.arange(2.2,7.8,.75): s.solid(M.buffer(.21,join_style=2)-M.buffer(.1,join_style=2),z,z+.06,s.plain([.58,.55,.49]))
    for z,o,h in ((8.6,.4,.6),(13.9,.15,.3),(18.8,.95,.9)): s.cornice(M,z,o,h)
    x0,y0,x1,y1=M.bounds; B=(x0+.7,y0+1.2,x1-1.7,y1-1.2)
    for a,b,l in edges(M,3):        # balustrade
        s.slab(a,b,sh.box(0,19.75,l,19.95),hi,.3,.1); n=int(l/.6); [s.slab(a,b,sh.box(.3+i*.6-.1,18.8,.3+i*.6+.1,19.8),hi,.2,.14) for i in range(n)]
    s.mansard(*B,18.9,23.,3.,SLATE); s.cornice((B[0]+3,B[1]+3,B[2]-3,B[3]-3),23.2,.15,.35,cop)
    for sd,q,T in (('s',B[1]+1.2,np.linspace(-28.5,3.5,8)),('n',B[3]-1.2,np.linspace(-28.5,3.5,8)),('w',B[0]+1.2,(12.6,17.4,22.2))):
        for t in T: s.plate(sd,s.arch(t,2.5,19.,22.3),q,cop,2.4,0.); s.plate(sd,s.arch(t,1.5,19.7,21.7),q,DARK,.1,1.25)
    for x,y in ((-31,9.2),(-31,25.),(-17,8.6),(-3.4,8.6),(5.4,12),(-20,26.),(-1,25.6)): s.box(x,y,2.3,1.35,19,26.4,hi); s.box(x,y,2.6,1.65,25.8,26.3,hi); s.box(x,y,2.6,1.65,22.6,22.9,hi); [s.spin(x+d,y,[(.22,26.3),(.2,27.)],PAINTS.get(6,6),6) for d in (-.6,0,.6)]
    F=[]
    for a,b,l in edges(M,6):        # windows by twos and ones between stone corners
        n=max(1,int(round((l-2.6)/4.))); w=(l-2.6)/n
        for i in range(n):
            t=1.3+w*(i+.5); c=a+(b-a)/l*t; north=(b-a)[0]<-3; g=2.4 if north else .9
            for z,h,e in ((9.6,3.,1),(14.7,2.3,0)):
                s.slab(a,b,sh.box(t-1.15,z-.35,t+1.15,z+h+.4),hi,.16); s.slab(a,b,sh.box(t-.75,z,t+.75,z+h),DARK,.05,.16); s.slab(a,b,sh.box(t-.75,z+h*.5-.05,t+.75,z+h*.5+.05),hi,.05,.21); s.slab(a,b,sh.box(t-.04,z,t+.04,z+h),hi,.05,.21)
                if e: s.slab(a,b,sh.box(t-1.35,z+h+.4,t+1.35,z+h+.65),hi,.45); s.slab(a,b,sh.box(t-1.35,z-.6,t+1.35,z-.35),hi,.35)
            if not (north and abs(c[0]+12.5)<3.): s.slab(a,b,s.arch(t,2.3,g+1.3,7.),hi,.1,.2); s.slab(a,b,s.arch(t,1.8,g+1.5,6.75),DARK,.05,.31)
        for t0 in (0,l-1.2): [s.slab(a,b,sh.box(t0 if i%2 else t0+(.35 if t0 else 0),8.7+i*.62,t0+1.2 if i%2 else t0+1.2-(0 if t0 else .35),8.7+i*.62+.56),hi,.14) for i in range(15)]
    D=-12.5; gl=s.plain([.60,.70,.70]); q=y1+.2; s.window('n',D,q,2.6,2.3,6.6,k=s.plain([.12,.12,.12]),trim=.6); [block(s,'n',D-2.2,D+2.2,q,0,1.2+.35*(3-i),0.,2.4+.12*(i+1)-.1,hi) for i in range(3)]
    for r,z in ((3.4,6.7),(2.9,7.05),(2.2,7.35),(1.3,7.55)): s.solid(sh.Point(D,q).buffer(r,12)&sh.box(D-9,q,D+9,q+9),z-.14,z+.22,gl)
    s.solid((sh.Point(D,q).buffer(3.55,12)-sh.Point(D,q).buffer(3.3,12))&sh.box(D-9,q,D+9,q+9),6.25,6.75,cop)
GLYPH={'L':[[(0,1),(0,0),(.55,0)]],'O':[[(.15,0),(0,.2),(0,.8),(.15,1),(.5,1),(.65,.8),(.65,.2),(.5,0),(.15,0)]],'U':[[(0,1),(0,.2),(.15,0),(.5,0),(.65,.2),(.65,1)]],'I':[[(0,0),(0,1)]],'S':[[(.6,.85),(.45,1),(.15,1),(0,.85),(0,.62),(.6,.4),(.6,.15),(.45,0),(.15,0),(0,.15)]],'A':[[(0,0),(.35,1),(.7,0)],[(.13,.35),(.57,.35)]],'R':[[(0,0),(0,1),(.45,1),(.6,.85),(.6,.6),(.45,.48),(0,.48)],[(.3,.48),(.62,0)]],'M':[[(0,0),(0,1),(.4,.35),(.8,1),(.8,0)]],'T':[[(0,1),(.7,1)],[(.35,1),(.35,0)]],'N':[[(0,0),(0,1),(.6,0),(.6,1)]],'G':[[(.62,.82),(.47,1),(.15,1),(0,.8),(0,.2),(.15,0),(.47,0),(.62,.2),(.62,.48),(.38,.48)]],'D':[[(0,0),(0,1),(.4,1),(.62,.75),(.62,.25),(.4,0),(0,0)]]}
def sign(s,side,text,t0,t1,p,z,h,k,w=.13,out=.35):
    "raised letters spread evenly along a wall; they read left to right for someone facing it"
    n=len(text); W=[0 if c==' ' else max(x for l in GLYPH[c] for x,_ in l)*h for c in text]; f=1 if side in 'se' else -1
    for i,c in enumerate(text):
        if c!=' ': t=t0+(t1-t0)*(i+.5)/n-W[i]/2; g=sh.unary_union([sh.LineString([((t+x*h)*f,z+y*h) for x,y in l]).buffer(w,cap_style=2,join_style=2) for l in GLYPH[c]]); s.plate(side,g,p,k,.14,out)
def op_walls(P,z0,z1):
    import osmparts as op
    return op.walls(sh.geometry.polygon.orient(P if hasattr(P,'geom_type') else sh.box(*P)),z0,z1)
def tenniscourt(s,x,y,z,d,L,W,green,blue,line):
    "a hard court on its apron, long side along the direction d"
    d=np.asarray(d,float); d=d/np.hypot(*d); e=np.array([d[1],-d[0]]); q=lambda a0,b0,a1,b1:sh.Polygon([np.array((x,y))+d*a+e*b for a,b in ((a0,b0),(a1,b0),(a1,b1),(a0,b1))])
    s.solid(q(-L/2,-W/2,L/2,W/2)-q(-11.89,-5.49,11.89,5.49),z-.5,z,green); s.solid(q(-11.89,-5.49,11.89,5.49),z-.5,z,blue)
    for b in (-5.49,-4.12,4.12,5.49): s.solid(q(-11.89,b-.07,11.89,b+.07),z,z+.13,line)
    for a,w in ((-11.89,5.49),(11.89,5.49),(-6.4,4.12),(6.4,4.12)): s.solid(q(a-.07,-w,a+.07,w),z,z+.13,line)
    s.solid(q(-6.4,-.07,6.4,.07),z,z+.13,line); s.solid(q(-.05,-6.4,.05,6.4),z,z+1.,DARK); s.solid(q(-.07,-6.4,.07,6.4),z+.95,z+1.05,line)
def armstrong(s):   # Rossetti, 2018: terra cotta louvers north and south, a roof of two sliding fabric panels, drawn open
    s.color=[.30,.19,.17]; clad=s.plain([.29,.19,.17]); low=s.wall([.27,.19,.17],[.27,.19,.17],5.,(.74,.62),3,8.6,1.2); lou=s.plain([.60,.36,.25]); post=s.plain([.30,.29,.30]); w=s.plain([.86,.87,.87]); gray=s.plain([.62,.63,.64]); memb=s.plain([.94,.95,.95]); seam=s.plain([.80,.82,.83])
    seat=s.plain([.13,.19,.33]); aisle=s.plain([.62,.62,.60]); og=s.plain([.72,.38,.22]); green=s.plain([.36,.56,.30]); blue=s.plain([.16,.32,.58]); wall=s.plain([.10,.20,.42]); scr=s.plain([.16,.42,.70])
    X=56.; y0,y1=-48.,41.; cy=(y0+y1)/2; TOP=30.7
    R=lambda hx,hy,z:np.array([[hx,cy-hy,z],[hx,cy+hy,z],[-hx,cy+hy,z],[-hx,cy-hy,z]])
    # the bowl: court, two decks of seats, the concourse between them
    tenniscourt(s,0,cy,4.2,(0,1),41.,22.,green,blue,WHITE)
    s.put(op_walls((-X,y0,X,y1),-1.5,9.4),low); s.mass((-31,y1-1,-17,48),12.,clad,clip=False)
    s.put(skin([R(11.2,20.7,4.1),R(11.2,20.7,5.2)],'in'),wall); s.put(skin([R(11.2,20.7,5.2),R(33.,38.,12.4)],'up'),seat); s.put(skin([R(33.,38.,12.4),R(X-.1,44.4,12.4)],'up'),gray); s.put(skin([R(33.,38.,11.6),R(X-.1,44.4,11.6)],'down'),gray)
    def rake(x,a,b,za,zb,k,way='up',t=.0):      # a slope of seats on one long side
        for o in (-1,1): s.put(facing([[[o*x[0],a,za+t],[o*x[1],a,zb+t],[o*x[1],b,zb+t]],[[o*x[0],a,za+t],[o*x[1],b,zb+t],[o*x[0],b,za+t]]],way),k)
    a,b=cy-37.,cy+37.; rake((30.5,53.5),a,b,15.8,28.4,seat); rake((30.5,53.5),a,b,15.,27.4,gray,'down')
    for o in (-1,1):
        s.solid((min(o*30.2,o*30.6),a,max(o*30.2,o*30.6),b),15.,16.9,wall)
        for y in np.linspace(a+4,b-4,9): rake((30.7,53.4),y-.5,y+.5,15.86,28.4,aisle,t=.12); rake((11.4,32.9),cy+(y-cy)*.62-.45,cy+(y-cy)*.62+.45,5.3,12.35,aisle,t=.12)
    # north and south: dark corners, a band with the name, terra cotta louvers between
    for side,yo,o in (('s',y0,1),('n',y1,-1)):
        A=lambda d0,d1:sorted((yo+o*d0,yo+o*d1)); B=lambda x0,x1,d0,d1,z0,z1,k:s.solid((x0,A(d0,d1)[0],x1,A(d0,d1)[1]),z0,z1,k); full=side=='s'
        for e in (-1,1): xa,xb=sorted((e*38.5,e*(X+.05))); B(xa,xb,-.05,9.,9.3,TOP+.2 if full else 17.,clad)
        B(-38.5,38.5,-.05,1.,8.,11.4,clad); sign(s,side,'LOUIS ARMSTRONG STADIUM',-33.,33.,yo,11.6,1.7,w)
        n=24
        for i in range(n): z=12.6+(TOP-13.)*i/(n-1); B(-38.5,38.5,.05,.4,z-.19,z+.19,lou)
        for x in np.linspace(-38.4,38.4,28): B(x-.07,x+.07,-.12,.05,11.4,TOP,post)
        for x in np.linspace(-38.5,38.5,7): B(x-.35,x+.35,1.3,2.,9.4,TOP-.6,w)
        B(-38.5 if full else -X,38.5 if full else X,.0,2.2,TOP-.9,TOP+.5,w)
        c=yo+o*3.; B(-13.,13.,3.,5.5,17.5,24.,og); s.plate('n' if side=='s' else 's',sh.box(-6.2,18.,6.2,23.6),yo+o*5.5,scr,.15)
        for x0,x1 in ((-38.,-13.3),(13.3,38.)): B(x0,x1,2.6,2.9,12.4,TOP-6.,og)
    s.plate('s',sh.box(-X+4,17.,-X+15,24.),y0,scr,.3)      # the screen over the plaza
    # east and west: dark below, open steel above
    for e in (-1,1):
        x0,x1=sorted((e*(X+.05),e*(X-1.))); s.solid((x0,y0+9,x1,y1-9),9.3,13.6,clad); Y=np.linspace(y0+9 if e<0 else y0+9,y1-1,8)
        for y in Y: s.box(e*(X-.6),y,.7,.7,13.5,TOP-.4,w)
        for i in range(7):
            q=(Y[i],Y[i+1]) if i%2 else (Y[i+1],Y[i]); s.put(beam([e*(X-.6),q[0],13.6],[e*(X-.6),q[1],TOP-.6],.4),w)
        for y in Y: s.put(beam([e*(X-.8),y,TOP-.8],[e*30.,y,TOP-.8],.45),w)
        # the fixed roof and one fabric panel parked on it
        x0,x1=sorted((e*27.5,e*(X+.4))); s.solid((x0,y0-.2,x1,y1+.2),TOP-.3,TOP+.5,gray)
        zc=lambda t:TOP+.9+7.05*(1-abs(t)**2.4); T=np.linspace(-1,1,17); y=lambda t:cy-.5+t*43.; a_,b_=e*28.,e*51.5
        for t,u in zip(T,T[1:]): s.put(facing([[[a_,y(t),zc(t)],[b_,y(t),zc(t)],[b_,y(u),zc(u)]],[[a_,y(t),zc(t)],[b_,y(u),zc(u)],[a_,y(u),zc(u)]]],'up'),memb)
        for x in np.linspace(a_,b_,6):
            for t,u in zip(T,T[1:]): s.put(beam([x,y(t),zc(t)+.05],[x,y(u),zc(u)+.05],.22),seam)
        for t in T[::2]: s.put(beam([a_,y(t),zc(t)+.05],[b_,y(t),zc(t)+.05],.3),seam)
        for x in (a_,b_):
            foot=lambda t:max(TOP+.6,zc(t)-3.2)
            for i,(t,u) in enumerate(zip(T,T[1:])):
                s.put(beam([x,y(t),zc(t)],[x,y(u),zc(u)],.5),w); s.put(beam([x,y(t),foot(t)],[x,y(u),foot(u)],.4),w)
                if zc(t)-foot(t)>.4 or zc(u)-foot(u)>.4: s.put(beam([x,y(t),(foot if i%2 else zc)(t)],[x,y(u),(zc if i%2 else foot)(u)],.28),w)
def grandstand(s):  # Rossetti, 2016: a sunken bowl under a ring of fabric, with a skin of twisted fabric strips
    s.color=[.85,.85,.82]; fab=s.plain([.90,.90,.86]); fab2=s.plain([.80,.80,.76]); w=s.plain([.84,.85,.85]); steel=s.plain([.55,.57,.59]); deck=s.plain([.66,.65,.62]); br=s.plain([.38,.34,.31]); seat=s.plain([.14,.21,.36]); aisle=s.plain([.62,.62,.60]); wall=s.plain([.10,.20,.42])
    green=s.plain([.36,.56,.30]); blue=s.plain([.16,.32,.58]); dark=s.plain([.20,.20,.22]); shop=s.wall([.24,.23,.24],[.24,.23,.24],4.4,(.8,.62),2,4.2,.6); scr=s.plain([.16,.42,.70]); lamp=s.plain([.95,.95,.92])
    r0=48.6; Z=-4.7; d=np.array([.328,.945]); e=np.array([d[1],-d[0]]); O=np.array([1.5,0.]); N=72; th=np.arange(N)*2*np.pi/N; U=np.c_[np.cos(th),np.sin(th)]
    def inner(k,z):     # the court's apron, a rectangle, as N points in the same directions as the outline
        a,b=abs(U@d),abs(U@e); t=np.minimum(20.6/np.maximum(a,1e-6),11.2/np.maximum(b,1e-6)); return np.c_[O+U*(t*k)[:,None],np.full(N,z)]
    ring=lambda r,z:np.c_[U*r,np.broadcast_to(z,N)]
    tenniscourt(s,*O,Z+.05,d,41.,22.,green,blue,WHITE)
    s.put(skin([inner(1,Z),inner(1,Z+1.2)],'in'),wall); s.put(skin([inner(1,Z+1.2),ring(36.,2.4)],'up'),seat); s.put(skin([ring(36.,2.4),ring(r0-1.,2.4)],'up'),deck)
    I,Q=inner(1.02,Z+1.3),ring(35.8,2.5)
    for i in range(0,N,3):
        n=np.array([-U[i][1],U[i][0],0])*.5; A,B=I[i]+[0,0,.1],Q[i]+[0,0,.1]; s.put(facing([[A-n,A+n,B+n],[A-n,B+n,B-n]],'up'),aisle)
    top=lambda x:9.9-.063*x      # the ring's height above the ground, as scanned: 13 meters on the southwest, 8 at its two ends
    S0,S1=np.radians(57),np.radians(303); at=lambda a,r,z:np.array([r*np.cos(a),r*np.sin(a),z]); zt=lambda a:top(r0*np.cos(a))
    M=60; An=np.linspace(S0,S1,M+1); inr=lambda a:r0-4.-9.5*np.sin(np.clip((a-S0)/(S1-S0),0,1)*np.pi)**.45
    for a,b in zip(An,An[1:]):
        p=[at(a,inr(a),zt(a)+.5),at(b,inr(b),zt(b)+.5),at(b,r0-1.6,zt(b)-.1),at(a,r0-1.6,zt(a)-.1)]; s.put(facing([[p[0],p[1],p[2]],[p[0],p[2],p[3]]],'up'),fab); g=[q-[0,0,.35] for q in p]; s.put(facing([[g[0],g[1],g[2]],[g[0],g[2],g[3]]],'down'),fab2); s.put(beam(p[0],p[1],.5),w)
    for a in An[::3]: s.put(beam(at(a,inr(a),zt(a)+.2),at(a,r0-1.4,zt(a)-.5),.35),w); s.spin(*(at(a,39.5,0)[:2]),[(.38,-1.),(.38,zt(a)-.2)],w,6); s.put(beam(at(a,43.,-.5),at(a,r0-1.2,zt(a)*.62),.4),w)
    # the skin: three rows of strips, each leaning and twisting, on steel pipes
    PR=((0.,.965),(.34,.995),(.66,1.),(.86,.915)); lev=lambda a,f:zt(a)*(1-f)+.25; K=150; D=(S1-S0)/K; lean=D*.62
    for a,b in zip(An,An[1:]):
        for f,r in PR: s.put(beam(at(a,r0*r,lev(a,f)),at(b,r0*r,lev(b,f)),.24),steel)
    for (f0,q0),(f1,q1) in zip(PR,PR[1:]):
        for i in range(K):
            a=S0+D*(i+.12); A=[]
            for h in (0,.5,1): f=f0+(f1-f0)*h; m=a-lean*(3*h*h-2*h**3); r=r0*(q0+(q1-q0)*h); tw=.45*np.sin(np.pi*h); A.append((at(m,r+.12-tw,lev(m,f)),at(m+D*.74,r+.12+tw,lev(m+D*.74,f))))
            for (c,g),(c2,g2) in zip(A,A[1:]): s.put(facing([[c,g,g2],[c,g2,c2]],'out'),fab)
    # the foot, and shops and a lower open edge toward the plaza
    P=sh.Polygon(U*(r0*.93)); s.put(op_walls(P,-1.5,2.3),br); s.put(skin([ring(36.,2.3),ring(r0*.93,2.3)],'down'),deck)
    F=np.linspace(S1-2*np.pi,S0,19); arc=sh.Polygon([at(a,r0,0)[:2] for a in F]+[at(a,r0-6.,0)[:2] for a in F[::-1]]); s.mass(arc,2.6,shop,clip=False,cap=deck)
    for a,b in zip(F,F[1:]): s.put(op_walls(sh.Polygon([at(a,r0+.3,0)[:2],at(b,r0+.3,0)[:2],at(b,r0-.2,0)[:2],at(a,r0-.2,0)[:2]]),2.2,3.7),dark)
    for a in (S0-.1,S1-2*np.pi+.1): q=at(a,r0-4.,0); s.box(q[0],q[1],5.5,5.5,2.,8.6,dark); s.box(q[0],q[1],5.7,3.8,5.,8.2,scr)
    q=(48.9,-1.6); s.spin(*q,[(.45,-1.),(.3,28.)],steel,6)      # the scanned light mast, and the three others in photographs
    for a in (np.radians(100),np.radians(180),np.radians(260)): s.spin(*(at(a,r0+1.4,0)[:2]),[(.45,-1.),(.3,28.)],steel,6)
    for x,y in (q,*[tuple(at(np.radians(a),r0+1.4,0)[:2]) for a in (100,180,260)]):
        c=np.array((x,y)); n=-c/np.hypot(*c); t=np.array([-n[1],n[0]])
        for z in (27.6,28.8,30.,31.): s.solid(sh.Polygon([c+t*1.9+n*.2,c+t*1.9+n*.7,c-t*1.9+n*.7,c-t*1.9+n*.2]),z-.35,z+.35,lamp)
S={'brooklyn':(3029667,brooklyn),'nypl':(1034194,nypl),'met':(1083810,met),'grandcentral':(1035381,grandcentral),'cityhall':(1079147,cityhall),'federalhall':(1001020,federalhall),'nyse':(1078981,nyse),'customhouse':(1000042,customhouse),'metopera':(1081022,metopera),'dakota':(1028637,dakota),'plaza':(1035253,plaza),'stjohn':(1082706,stjohn),'riverside':(1081792,riverside),
 'lowlibrary':(1084472,lowlibrary),'farley':(1084820,farley),'cloisters':(1064383,cloisters),'newmuseum':(1005709,newmuseum),'whitney':(1089239,whitney),'carnegie':(1023449,carnegie),'borohall':(3000256,borohall),'library':(3029665,library),'tweed':(1079146,tweed),'surrogate':(1001670,surrogate),'jefferson':(1082668,jefferson),'radiocity':(1083862,radiocity),'naturalhistory':(1083846,naturalhistory),'geffen':(1081023,geffen),'plaza47':(3024627,plaza47),'flatiron':(1016278,flatiron),'macys':(1015219,macys),'bam':(3059185,bam),'nycourt':(1085748,nycourt),'bxcourt':(2002869,bxcourt),'ellis':(1085964,ellis),'ashe':(4467715,ashe),'gracie':(1085796,gracie),'mcny':(1074157,mcny),'cooper':(1046980,carnegiehouse),'armstrong':(4615049,armstrong),'grandstand':(4595628,grandstand)}
import tennis; S.update(tennis.make(tenniscourt,skin,facing))
