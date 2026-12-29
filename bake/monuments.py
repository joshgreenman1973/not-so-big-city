"""Landmarks that no footprint with a height can describe, drawn from the 2017 laser scan's readings where it has them and from published dimensions where it doesn't:
the Statue of Liberty, One World Trade Center, the Oculus, the arches at Washington Square and Grand Army Plaza, the Parachute Jump, the Wonder Wheel and the New York State
Pavilion are measured; the Vessel, finished after the scan, is built from its published numbers. Barclays Center is in arena.py. Sculpture, lattice and railings are simplified.
Writes work/shapes/monuments.pkl: building -> pieces, each a set of triangles with a paint number (0 = an ordinary building surface)."""
import sys; sys.path.insert(0,'bake'); import guggenheim,gowanus,recent_towers,tall,os,glob,pickle,numpy as np,shapely as sh,solids as so,liberty,arena,osmparts as op
from dem_check import at
FT=.3048; COPPER,GOLD,WHITE,MARBLE,RED,BRONZED,STONE,STEEL,PLANT,YELLOW,BRONZE,GLASS=range(1,13); Z3=np.array([0,0,1.])
def load(ids):
    D={i:[] for i in ids}
    for f in glob.glob('work/shapes/scan/*.npz')+glob.glob('work/shapes/scan3/*.npz'):
        z=np.load(f); s=np.r_[0,np.cumsum(z['cnt'])]
        for i,a,b in zip(z['ids'],s,s[1:]):
            if int(i) in D: D[int(i)].append(z['p'][a:b]/[100.,100,100,1])
    return {k:np.concatenate(v) for k,v in D.items() if v}
def frame(c,deg): a=np.radians(deg); u=np.array([np.cos(a),np.sin(a)]); return np.asarray(c,float),u,np.array([-u[1],u[0]])
def place(T,c,u,v): X=T.reshape(-1,3); return np.c_[c+X[:,:1]*u+X[:,1:2]*v,X[:,2]].reshape(-1,3,3)
def lib(D,fp):
    # Fort Wood is the city's outline of it at the height the scan gives; the terraces and pedestal are square, 33 degrees off the grid, each level as wide as its readings
    p=D[438863]; top=47.75; T,info=liberty.build(p,top); info['far']=(6,True); a=np.radians(33.); u=np.array([np.cos(a),np.sin(a)]); v=np.array([-u[1],u[0]]); C=liberty.C+.33*u+.2*v
    fort=max(sh.get_parts(fp[438863]),key=lambda q:q.area).simplify(.35); T.append((so.prism(fort,3.6,12.15),STONE)); T.append((so.prism(fort.difference(fort.buffer(-.9,join_style=2)),12.0,12.95),STONE))
    for x,y,L,W,z in ((.07,-.35,40.6,45.1,16.1),(.0,-.15,26.1,30.1,19.15)): c=C+u*x+v*y; T.append((so.box(c,u,L,W,11.5,z),STONE)); q=sh.box(-L/2,-W/2,L/2,W/2); r=so.prism(q-q.buffer(-.7,join_style=2),z-.05,z+1.15); T.append((place(r,c,u,v),STONE))
    sq=lambda h,z:np.c_[C+(np.array([[-1,-1],[1,-1],[1,1],[-1,1]])*h)@np.array([u,v]),np.full(4,z)]
    T.append((so.loft([sq(h,z) for h,z in ((9.85,19),(9.75,23.3),(9.2,23.35),(9.05,27.2),(8.45,27.9),(7.75,29.4),(7.6,31),(7.55,36.1),(6.3,36.15),(6.3,40.2),(8.4,40.25),(8.4,42.45),(6.95,42.5),(6.75,45.2),(6.95,45.25),(6.9,45.9),(6.3,46.),(6.1,top))]),STONE))
    for sx,sy in ((1,0),(-1,0),(0,1),(0,-1)):   # the pillars of the loggia
        for k in (-6.6,-3.3,0,3.3,6.6): x,y=(sx*7.0,k) if sx else (k,sy*7.0); T.append((so.box(C+u*x+v*y,u,1.0,1.0,36.1,40.3),STONE))
    return T,info,[]
def wtc(D,fp):
    p=D[790445]; C=np.array([20908.82,24397.08]); r=np.hypot(*(p[:,:2]-C).T); z=p[:,2]; g=5.2; w=(r>27)&(r<32); roof=float(np.quantile(z[w&(z>400)],.995)); d=(p[:,:2]-C); a=np.radians(60); k=np.maximum(abs(d@[np.cos(a),np.sin(a)]),abs(d@[-np.sin(a),np.cos(a)])); H=np.histogram(z[(k>31)&(z>30)&(z<80)],np.arange(30,80,1)); pod=g+186*FT
    T=[]; sq=lambda R,deg,z:np.c_[C+R*np.c_[np.cos(np.radians(deg+np.arange(4)*90)),np.sin(np.radians(deg+np.arange(4)*90))],np.full(4,z)]
    b=sq(63.5/2**.5,15,g-3); T.append((so.loft([b,sq(63.5/2**.5,15,pod)],(False,False)),0)); b=sq(63.5/2**.5,15,pod); t=sq(44.6/2**.5,60,roof); F=[]
    for i in range(4): F+=[[b[i],b[(i+1)%4],t[i]],[t[i],b[(i+1)%4],t[(i+1)%4]]]
    F=np.array(F); T.append((F,0)); T.append((np.stack([t[[0,0]],t[[1,2]],t[[2,3]]],1)-[0,0,2.5],0))
    T.append((so.lathe(C,[(20.6,roof-3),(20.6,roof+3.2),(19.4,roof+3.2),(19.4,433.2),(20.9,433.2),(20.9,429.8),(19.4,429.8)][:4],32),STEEL)); T.append((so.lathe(C,[(20.9,429.6),(20.9,433.4),(17.5,433.4)],32),WHITE))
    for i in range(8): a=np.radians(15+45*i); e=np.array([np.cos(a),np.sin(a)]); T.append((so.bar([*(C+e*13),433.3],[*(C+e*3.6),459.5],.45),STEEL))
    T.append((so.lathe(C,[(2.0,433),(1.7,457),(4.4,458.2),(4.4,461),(1.6,462),(1.5,486),(2.5,487.5),(2.5,511),(1.1,513),(.9,535),(1.1,540),(.5,543),(.12,g+1776*FT)],12),WHITE)); return T,dict(roof=round(roof,1),podium=[(int(b_),int(a_)) for a_,b_ in zip(*H) if a_>40][-6:],top=float(np.quantile(z,.9999)))
def oculus(D,fp):
    C,U,V=frame((21058.3,24232.87),-38.178); p=np.concatenate([D[i] for i in (163185,775215) if i in D]); q=np.c_[(p[:,:2]-C)@np.c_[U,V],p[:,2]]; q=q[(abs(q[:,0])<60)&(abs(q[:,1])<20)&(q[:,2]>7)]; T=[]; rib=1.67; S=[]
    for k in np.arange(-31,30)*rib:
        w=abs(q[:,0]-k)<1.3; r=q[w]; m=abs(r[:,1])<2
        if m.sum()<12: continue
        H=float(np.quantile(r[m][:,2],.6))
        if H<9.5: continue
        s=(r[:,2]<H-2)&(abs(r[:,1])>1); d=H-r[s][:,2]; a=abs(r[s][:,1]); b=0.21
        top=float(np.clip(np.median(a-b*d) if s.sum()>30 else 4.,1.2,8.2)); o=r[:,2]>H+1.2; tip=float(np.quantile(abs(r[o][:,1]),.985)) if o.sum()>12 else top; S.append((k,H,top,tip))
    S=np.array(S); from scipy.ndimage import gaussian_filter1d as gf; S[:,1:]=gf(S[:,1:],1.2,axis=0); g=5.6
    prof=lambda s:[(s[2]+.21*(s[1]-1.2-g),g-1.5),(s[2]+.21*(s[1]-1.2-g)*.5,(g+s[1]-1.2)/2),(s[2],s[1]-1.2),(3.4,s[1]-.35),(0,s[1]-.1)]
    for s,t in zip(S,S[1:]):   # glass between the ribs, set in a little
        a,b=prof(s),prof(t)
        for sg in (-1,1):
            for (y0,z0),(y1,z1),(Y0,Z0),(Y1,Z1) in zip(a,a[1:],b,b[1:]):
                Q=[[s[0],sg*(y0-.35 if y0>.4 else y0),z0-.2],[t[0],sg*(Y0-.35 if Y0>.4 else Y0),Z0-.2],[t[0],sg*(Y1-.35 if Y1>.4 else Y1),Z1-.2],[s[0],sg*(y1-.35 if y1>.4 else y1),z1-.2]]; Q=Q if sg<0 else Q[::-1]; T.append((place(so.quad(*np.array(Q)),C,U,V),GLASS if z0<s[1]-1.5 or y1<.1 else WHITE))
    for n,s in enumerate(S):   # ribs: up the wall, then out past the roof as a wing
        a=prof(s); h=lambda y:s[1]+.75+.772*(y-3.8)
        for sg in (-1,1):
            P=[(a[0][0],a[0][1],.9),(a[1][0],a[1][1],.95),(a[2][0],a[2][1],1.15)]; O=[(y+.15,z) for y,z,_ in P]; I_=[(y-w_,z) for y,z,w_ in P]
            X=sh.Polygon(O+[(a[2][0]+.2,a[2][1]+.3)]+I_[::-1]); body=[X]; tip=max(s[3],a[2][0]+.6); body.append(sh.Polygon([(3.3,s[1]-.5),(a[2][0]+.1,s[1]-1.9),(tip,h(tip)-.12),(tip,h(tip)),(3.6,h(3.8)-.2)]))
            G=sh.union_all([sh.make_valid(b) for b in body])
            for g_ in sh.get_parts(G):
                if g_.geom_type!='Polygon' or g_.area<.05: continue
                L=so.prism(g_,-.17,.17,True).reshape(-1,3); Y=np.c_[L[:,2]+s[0],sg*L[:,0],L[:,1]].reshape(-1,3,3); Y=Y if sg>0 else Y[:,::-1]; T.append((place(Y,C,U,V),WHITE))
    for s,f in ((S[0],1),(S[-1],-1)):   # glass at the two pointed ends
        a=prof(s); Y=np.array([[y,z] for y,z in a]+[[-y,z] for y,z in a[::-1][1:]]); L=op.up(sh.Polygon(Y),0.).reshape(-1,3); Y=np.c_[np.full(len(L),s[0]),L[:,0],L[:,1]].reshape(-1,3,3); T.append((place(Y[:,::-1] if f>0 else Y,C,U,V),GLASS))
    return T,dict(ribs=len(S),length=round(float(np.ptp(S[:,0])),1),ridge=round(float(S[:,1].max()),1),wing=round(float((S[:,1]+.75+.772*(S[:,3]-3.8)).max()),1))
def arch(P): return sh.Polygon(P)
def opening(c,w,spring,floor=0.): t=np.linspace(0,np.pi,15); return sh.Polygon([(c+w/2,floor-1),*[(c+w/2*np.cos(a),spring+w/2*np.sin(a)) for a in t],(c-w/2,floor-1)])
def wsq(D,fp):
    C=np.array([22267.08,26421.18]); u=np.array([.841,-.541]); v=np.array([-u[1],u[0]]); g=8.5; T=[]; W=56+10/12; W*=FT; m=-.3; mv=-.25; dep=5.7; spring=47*FT-15*FT
    o=lambda s:(*(C+v*mv+0*u),s); b=lambda L,Wd,z0,z1:so.box(C+u*m+v*mv,u,L,Wd,g+z0,g+z1)
    face=sh.box(m-W/2,-.6,m+W/2,18.3)-opening(m,30*FT,spring); T.append((so.slab(face,(*(C+v*mv),g),u,dep),MARBLE))
    for s in (-1,1):
        x=m+s*(W/2+30*FT/2)/2; w_=(W-30*FT)/2; T.append((so.box(C+u*x+v*mv,u,w_+1.3,dep+1.5,g-.6,g+.9),MARBLE)); T.append((so.box(C+u*x+v*mv,u,w_+.35,dep+.9,g+.9,g+2.9),MARBLE)); T.append((so.box(C+u*x+v*mv,u,w_+.6,dep+.6,g+9.6,g+10.1),MARBLE))
        for sv in (-1,1): T.append((so.lathe(C+u*x+v*(mv+sv*(dep/2+.75)),[(.62,g+2.9),(.7,g+4.4),(.62,g+6.2),(.36,g+6.6),(.38,g+7.2),(.1,g+7.5)],10),MARBLE))   # the two Washingtons, as plain figures
    T+=[(b(W+.5,dep+.5,16.6,17.0),MARBLE),(b(W+2.4,dep+2.4,18.2,18.75),MARBLE),(b(W-.2,dep,18.75,21.7),MARBLE),(b(W+1.2,dep+1.2,21.7,22.1),MARBLE),(b(W+.1,dep+.1,22.1,22.4),MARBLE)]; return T,dict(top=round(float(np.quantile(D[409919][:,2],.999)-g),1))
def gap(D,fp):
    C=np.array([24566.49,19953.93]); u=np.array([.987,.16]); v=np.array([-u[1],u[0]]); g=43.2; T=[]; b=lambda x,y,L,Wd,z0,z1,k=STONE:T.append((so.box(C+u*x+v*y,u,L,Wd,g+z0,g+z1),k))
    face=sh.box(-11.7,-.6,11.7,20.8)-opening(0,10.6,10.4); T.append((so.slab(face,(*C,g),u,5.2),STONE))
    for s in (-1,1): b(s*9.2,0,5.1,7.4,-.6,3.0); b(s*9.2,0,4.5,6.8,3.0,9.0); b(s*9.2,0,5.1,7.6,9.0,9.5); b(s*9.2,0,4.3,6.6,9.5,20.8); b(s*9.2,0,5.6,8.0,20.8,21.4)
    b(0,0,24.4,6.2,18.3,18.8); b(0,0,24.2,6.4,20.8,21.4); b(0,0,10.0,4.8,20.8,23.1)
    for s in (-1,1):
        for y in (-1,1): c=C+u*s*9.2+v*y*4.1; T.append((so.lathe(c,[(1.5,g+3.0),(1.6,g+4.5),(1.35,g+6.2),(.8,g+7.8),(.3,g+9.)],9),BRONZE))
    z=g+23.1; T.append((so.box(C,u,7.6,4.6,z,z+.35),BRONZE))   # the four horses, the chariot and its driver, two winged figures: simplified
    for x in (-2.7,-1.0,1.0,2.7):
        f=C+u*x; T.append((so.tube([[*(f+v*.2),z+2.0],[*(f+v*1.7),z+2.2]],.42,7),BRONZE)); T.append((so.tube([[*(f+v*1.6),z+2.3],[*(f+v*2.15),z+3.2],[*(f+v*2.6),z+3.1]],[.36,.26,.17],6),BRONZE))
        for y in (.35,1.6): T.append((so.bar([*(f+v*y),z+.3],[*(f+v*(y+.12)),z+1.8],.2),BRONZE))
    T.append((so.box(C-v*1.1,u,1.7,1.4,z+.3,z+2.1),BRONZE)); T.append((so.lathe(C-v*1.0,[(.4,z+2.1),(.5,z+3.2),(.42,z+4.2),(.2,z+4.5),(.26,z+4.9),(.05,z+5.2)],8),BRONZE)); T.append((so.bar([*(C-v*1.2+u*.5),z+3.6],[*(C-v*1.0+u*1.0),z+8.3],.1),BRONZE)); T.append((so.box(C-v*1.2-u*.4,u,2.2,.12,z+6.2,z+6.9),BRONZE))
    for s in (-1,1): f=C+u*s*4.2+v*.6; T.append((so.lathe(f,[(.35,z),(.45,z+1.3),(.35,z+2.2),(.2,z+2.5),(.24,z+2.9),(.05,z+3.2)],8),BRONZE)); T.append((so.box(f-v*.5+u*s*.7,u,1.5,.15,z+1.5,z+3.1),BRONZE))
    return T,dict(top=round(float(np.quantile(D[60451][:,2],.999)-g),1))
def jump(D,fp):
    p=D[236931]; C=np.array([23345.3,8849.2]); z=p[:,2]; r=np.hypot(*(p[:,:2]-C).T); g=2.1; T=[]; base=sh.get_parts(fp[236931])[0]; X=np.asarray(base.exterior.coords)[:-1]-C; a0=np.arctan2(X[0,1],X[0,0]); R=[(h,float(np.median(r[(z>h-1.5)&(z<h+1.5)]))/.93) for h in (14,25,40,50,60)]; hh=np.array([12.]+[h for h,_ in R]+[73.]); f=np.polyfit([h for h,_ in R],[x for _,x in R],1); rad=lambda h:max(2.2,float(np.polyval(f,h)))
    T.append((so.prism(base,g-1,g+3.6),WHITE)); T.append((so.prism(sh.buffer(base,1.6),g+3.6,g+4.2,True),RED)); T.append((so.prism(sh.buffer(base,-2.2),g+4.2,g+8.),WHITE))
    A=a0+np.arange(6)*np.pi/3; pt=lambda i,h:np.array([*(C+rad(h)*np.array([np.cos(A[i%6]),np.sin(A[i%6])])),h]); H=np.linspace(g+4,g+72,13)
    for i in range(6): T.append((so.bar(pt(i,H[0]),pt(i,H[-1]),.55),RED))
    for n,(h0,h1) in enumerate(zip(H,H[1:])):
        for i in range(6): T.append((so.bar(pt(i,h1),pt(i+1,h1),.28),RED)); a,b=(i,i+1) if (n+i)%2 else (i+1,i); T.append((so.bar(pt(a,h0),pt(b,h1),.22),RED))
    top=g+262*FT-1.2; Rm=45*FT
    for i in range(12):   # twelve drop points around the top
        a=a0+i*np.pi/6; e=np.array([np.cos(a),np.sin(a)]); T.append((so.bar([*(C+e*2),g+70],[*(C+e*Rm),top],.3),RED)); T.append((so.bar([*C,top],[*(C+e*Rm),top],.4),RED)); b=a+np.pi/6; T.append((so.bar([*(C+e*Rm),top],[*(C+Rm*np.array([np.cos(b),np.sin(b)])),top],.3),RED)); T.append((so.bar([*(C+e*Rm*.55),top],[*(C+.55*Rm*np.array([np.cos(b),np.sin(b)])),top],.3),RED))
    T.append((so.tube([[*C,g+60],[*C,top+1.2]],1.1,8),RED)); T.append((so.tube([[*C,top+1.2],[*C,float(np.quantile(z,.9995))]],[.35,.08],6),WHITE)); return T,dict(radii=[(h,round(x,1)) for h,x in R],top=round(float(np.quantile(z,.98)-g),1))
def wheel(D,fp):
    p=D[264833]; g=2.4; w=p[:,2]>26; q=p[w]; m=q[:,:2].mean(0); _,_,vt=np.linalg.svd(q[:,:2]-m); u=vt[0]; v=np.array([-u[1],u[0]]); d=(p[:,:2]-m)@np.c_[u,v]; z=p[:,2]; Rw=135/2*FT; top=float(np.quantile(z,.997)); cz=top-Rw-.3
    hi=z>cz+13; # center across: where the two halves of the rim balance
    from scipy.optimize import least_squares; k=hi&(np.hypot(d[:,0],z-cz)>Rw*.9); s=least_squares(lambda t:np.hypot(d[k,0]-t[0],z[k]-t[1])-Rw,[0,cz],loss='soft_l1',f_scale=.5).x; x0,cz=float(s[0]),float(s[1]); C=m+u*x0; T=[]; P=lambda r,a,y:np.array([*(C+u*r*np.cos(a)+v*y),cz+r*np.sin(a)]); n=24; A=np.arange(n)*2*np.pi/n
    for y in (-1.3,1.3):
        for r,wd in ((Rw,.42),(Rw*.72,.26),(Rw*.36,.26)):
            for i in range(n): T.append((so.bar(P(r,A[i],y),P(r,A[(i+1)%n],y),wd),STEEL))
        for i in range(n): T.append((so.bar(P(.9,A[i],y),P(Rw,A[i],y),.2),STEEL))
    for i in range(n): T.append((so.bar(P(Rw,A[i],-1.3),P(Rw,A[i],1.3),.25),STEEL)); r=Rw-1.7 if i%3==0 else Rw*.8+(1.5 if i%2 else -1.5); c=P(r,A[i],0); T.append((so.box(c[:2],u,1.9,2.0,c[2]-1.1,c[2]+1.1),(WHITE if i%3==0 else RED if i%2 else GLASS)))
    T.append((so.bar(P(0,0,-3.4),P(0,0,3.4),1.1),STEEL))
    for y in (-3.2,3.2):
        for s_ in (-1,1): T.append((so.bar([*(C+u*s_*9.5+v*y*1.25),g+3.9],P(0,0,y),.7),STEEL))
        T.append((so.bar([*(C+u*5.2+v*y*1.1),cz-9.],[*(C-u*5.2+v*y*1.1),cz-9.],.35),STEEL))
    return T,dict(center=round(cz-g,1),top=round(top-g,1),axis=np.round(u,3).tolist(),keep=True)
def vessel(D,fp):
    """2,500 steps on 154 flights between 80 landings, 150 feet high, 50 feet across at the bottom. The width at the top is the city's outline of it. Five landings a level, each level
    turned half a step from the one below, gives 80 landings on 16 levels and ten flights between levels."""
    C=np.array([21839.3,28927.2]); g=11.2; H=150*FT; n=16; dz=H/n; r0=25*FT; r1=22.7; T=[]; rad=lambda l:r0+(r1-r0)*(l/n)**.92-1.7; pt=lambda l,a,r=0:np.array([*(C+(rad(l)+r)*np.array([np.cos(a),np.sin(a)])),g+l*dz]); st=np.pi/5; tot=0
    def deck(a,b,ea,eb,w=1.55,t=.42):   # a flight: steps on top, copper-colored steel underneath and on its sides
        q=np.array([a-ea*w,a+ea*w,b+eb*w,b-eb*w]); lo=q-[0,0,t]; T.append((np.array([[q[0],q[1],q[2]],[q[0],q[2],q[3]]]) if np.cross(q[1]-q[0],q[2]-q[0])[2]>0 else np.array([[q[0],q[2],q[1]],[q[0],q[3],q[2]]]),STEEL))
        for x,y in ((0,3),(1,2)):   # solid sides up to the handrail
            Q=np.array([lo[x],lo[y],q[y]+[0,0,1.05],q[x]+[0,0,1.05]]); m_=(q.mean(0)-(q[x]+q[y])/2); m_=m_/np.linalg.norm(m_)*.05; A_=so.quad(*Q); n_=np.cross(A_[0,1]-A_[0,0],A_[0,2]-A_[0,0]); A_=A_ if n_@m_<0 else A_[:,::-1]; T.append((np.concatenate([A_,A_[:,::-1]+m_]),BRONZED))
        T.append((np.array([[lo[0],lo[2],lo[1]],[lo[0],lo[3],lo[2]]]) if np.cross(q[1]-q[0],q[2]-q[0])[2]>0 else np.array([[lo[0],lo[1],lo[2]],[lo[0],lo[2],lo[3]]]),BRONZED))
    for l in range(1,n+1):
        half=min(.42,.13+.011*l+1.1/rad(l)) if l<n else .30
        for i in range(5):
            a=2*st*i+st*(l%2)+.31; w=(1.0+.055*l)/rad(l); A=np.linspace(-w,w,4)
            for b0,b1 in zip(A,A[1:]):
                e=lambda x:np.array([np.cos(a+x),np.sin(a+x),0]); deck(pt(l,a+b0),pt(l,a+b1),e(b0),e(b1))
            if l<n:
                w2=(1.0+.055*(l+1))/rad(l+1)
                for s in (-1,1): x,y=a+s*w,a+s*(st-w2); deck(pt(l,x),pt(l+1,y),np.array([np.cos(x),np.sin(x),0]),np.array([np.cos(y),np.sin(y),0])); tot+=1
    for i in range(2):   # four flights up from the ground
        a=2*st*i+.31; w=(1.055)/rad(1)
        for s in (-1,1): x=a+st+s*w; y=a+st+s*.5; deck(np.array([*pt(.4,y)[:2],g+.1]),pt(1,x),np.array([np.cos(y),np.sin(y),0]),np.array([np.cos(x),np.sin(x),0])); tot+=1
    return T,dict(flights=tot,landings=5*n)
def tent(D,fp):
    "the Tent of Tomorrow: 16 concrete columns, an oval steel crown and the roof cables, which outlived the roof itself. All placed from the scan"
    from scipy.cluster.vq import kmeans2; from scipy.optimize import least_squares
    p=D[885414]; c=np.array([35168.2,27797.3]); q=p[:,:2]-c; z=p[:,2]; g=6.5; T=[]
    R=lambda f:np.array([[np.cos(f),-np.sin(f)],[np.sin(f),np.cos(f)]])
    m=(z>31)&(np.hypot(*q.T)>15); a=np.arctan2(q[m][:,1],q[m][:,0]); r=np.hypot(*q[m].T); B=np.linspace(-np.pi,np.pi,181); o=[]
    for x,y in zip(B,B[1:]):
        k=(a>x)&(a<y)
        if k.sum()>20: o.append(((x+y)/2,np.quantile(r[k],.9),np.quantile(r[k&(r>24)],.06)))
    o=np.array(o); el=lambda t,a:t[1]*t[2]/np.sqrt((t[2]*np.cos(a-t[0]))**2+(t[1]*np.sin(a-t[0]))**2); fit=lambda y,s0:least_squares(lambda t:el(t,o[:,0])-y,s0,loss='soft_l1',f_scale=.6).x
    E0=fit(o[:,1],[np.radians(114.7),45,36]); E1=fit(o[:,2],[E0[0],37,28]); X=lambda E,t,h,k=0:np.c_[c+(np.c_[(E[1]+k)*np.cos(t),(E[2]+k)*np.sin(t)])@R(E[0]).T,np.full(len(t),h)]
    w=(z>14)&(z<29); e=q[w]@R(E0[0]); k=np.hypot(e[:,0]/E0[1],e[:,1]/E0[2])>.97; Q=q[w][k]; t0=np.arctan2(Q[:,1],Q[:,0]); guess=np.array([(-11.5,47.8),(4.7,45),(18.5,36),(29.2,22),(36,6.7),(38,-9.5),(34.5,-26),(25,-40),(10,-46),(-7,-43.3),(-21,-34),(-31,-20.5),(-38,-5),(-39.5,11.3),(-37,28),(-27.5,41.5)]); P,l=kmeans2(Q,guess,minit='matrix')
    rad=float(np.median([np.quantile(np.hypot(*(Q[l==i]-P[i]).T),.8) for i in range(16)])); top=float(np.quantile(z[m&(z<38.2)] if 0 else z[(z>33)&(z<38.2)],.93))
    for x in P: T.append((so.lathe(c+x,[(rad,g-1),(rad,top)],16),STONE))
    n=96; t=np.arange(n)*2*np.pi/n
    def band(E,h0,h1,th,col,lean=0.): Y=so.loft([X(E,t,h0,0),X(E,t,h1,lean),X(E,t,h1,lean-th),X(E,t,h0,-th),X(E,t,h0,0)],(False,False)); T.append((Y if th>0 else Y[:,::-1],col))
    band(E0,33.0,33.9,.7,WHITE); band(E0,36.7,37.6,.7,WHITE); band(E1,35.4,36.1,-.6,WHITE); band(E1,38.7,39.3,-.6,WHITE,1.2)
    for i in range(48):   # the crown's framing and the 48 pairs of cables
        a0,a1=np.array([i*2*np.pi/48]),np.array([(i+.5)*2*np.pi/48]); A,Bp=X(E0,a0,33.4,-.4)[0],X(E0,a0,37.2,-.4)[0]; C_,D_=X(E1,a1,35.8,.3)[0],X(E1,a1,39,.9)[0]; C2=X(E1,-a1+2*a0,35.8,.3)[0]
        for u,v,w_ in ((A,Bp,.3),(A,C_,.28),(A,C2,.28),(Bp,D_,.24),(C_,D_,.24)): T.append((so.bar(u,v,w_),WHITE))
        h=X([E1[0],5.2,3.6],a0,33.5)[0]; T.append((so.bar(X(E1,a0,35.8,.2)[0],h,.12),STEEL)); T.append((so.bar(X(E1,a0,29.6,1.5)[0],h-[0,0,.5],.1),STEEL))
    th=np.arange(24)*np.pi/12; e2=[E1[0],5.4,3.8]; T.append((so.loft([X(e2,th,33.0),X(e2,th,33.9),X(e2,th,33.9,-1.4),X(e2,th,33.0,-1.4),X(e2,th,33.0)],(False,False)),STEEL))
    band([E0[0],E0[1]-.6,E0[2]-.6],11.4,13.0,.4,STONE); T.append((so.loft([X(E0,t,12.0,-1),X(E0,t,12.3,-1),X(E1,t,12.3,-1.5),X(E1,t,12.0,-1.5),X(E0,t,12.0,-1)],(False,False)),STONE))   # the mezzanine
    for i in range(32): T.append((so.lathe(X(E1,np.array([i*np.pi/16]),0)[0,:2],[(.35,g-1),(.35,12.1)],6),STONE))
    return T,dict(crown=np.round([2*E0[1]/FT,2*E0[2]/FT]).tolist(),inner=np.round([2*E1[1]/FT,2*E1[2]/FT]).tolist(),column=round(2*rad,1),turn=round(np.degrees(E0[0]),1))
def towers(D,fp):
    "three round platforms, their size, place and height from the city's 2014 survey; the shafts under them are drawn"
    T=[]; g=8.2
    for x,y,r,h in ((-46.3,58.1,8.4,49.0),(-39.7,44.5,9.0,19.8),(-52.1,48.0,9.7,63.2)):
        c=np.array([35168.2+x,27797.3+y]); z=g+h; T.append((so.lathe(c,[(2.1,g-1.5),(2.1,z-4.6)],14),STONE)); T.append((so.lathe(c,[(2.4,z-4.8),(r*.72,z-4.2),(r,z-3.4),(r,z-2.9),(r*.93,z-2.9),(r*.93,z-1.1),(r,z-1.),(r,z-.5),(r*.5,z)],28),STONE))
    return T,dict(n=3)
def rose(D,fp):
    "the Rose Center and the Gilder Center share one outline in the city's file. The scan shows the first; the second opened in 2023 on what the scan saw as trees, and rises to the roofs beside it"
    import relief,shapes
    p=D[883043]; g=fp[883043]; o=np.array(g.bounds[:2]); a=np.radians(-26.94); u=np.array([np.cos(a),np.sin(a)]); v=np.array([-u[1],u[0]]); e=o+[44,32]
    west=g&sh.Polygon([e-v*60,e+v*62,e+v*62-u*90,e-v*60-u*90]); cube=sh.Polygon(o+np.array([[93.2,111.7],[69.4,68.5],[46.2,81.2],[70.1,124.5]])).buffer(.6,join_style=2)&g; west=max(sh.get_parts(west-cube),key=lambda q:q.area).buffer(-.05); rest=sh.make_valid(g-west)
    q=p[(p[:,2]<44)|sh.contains_xy(cube.buffer(1),p[:,0],p[:,1])|((p[:,:2]-o)[:,0]>120)]; t=(p[:,:2]-o)@u; ter=sh.contains_xy(sh.Polygon(o+np.array([[72.5,69],[141.2,45.1],[159.2,78.5],[96,111]])),q[:,0],q[:,1]); q=q[~(ter&(q[:,2]>33.5))]   # the terrace's trees come out
    S=[]; T=[]
    for r in sh.get_parts(rest):
        if r.geom_type!='Polygon' or r.area<20: continue
        w=sh.contains_xy(r,q[:,0],q[:,1]); b=relief.build(q[w],r,20.4)
        if b: S+=b[1]
    inn=lambda s:s['g'] is not None and sh.intersection(s['g'],cube).area>.5*s['g'].area; ends=[s for s in S if inn(s) and s['z']>53 and s['g'].area>8]; S=[s for s in S if not inn(s)]+ends     # the cube is one sheet of glass between two cores
    k=(p[:,3]>0)&sh.contains_xy(cube.buffer(-3),p[:,0],p[:,1]); top=float(np.median(p[k,2])); roof=float(np.median([x['z'] for x in near_roofs(west)])); T.append((so.prism(max(sh.get_parts(sh.simplify(cube.difference(sh.union_all([s['g'] for s in ends]).buffer(.3,join_style=2)),.4)),key=lambda q:q.area),20.4,top),GLASS)); S.append(shapes.flat(dict(z0=0.,z1=roof-20.4,g=west),20.4))
    return T,dict(cube=round((top-21.3)/FT),gilder=round((roof-23.3)/FT),area=round(west.area),far=None),S
def near_roofs(g):
    R=pickle.load(open('work/shapes/new.pkl','rb')) if os.path.exists('work/shapes/new.pkl') else pickle.load(open('work/shapes/prev.pkl','rb')); return [s for s in R[223063]['S'] if s['g'] is not None and s['g'].area>150 and sh.distance(s['g'],g)<3 and s['z']>50]
def towers_(O,fp):
    "the new Gowanus towers: bake/gowanus.py. 'monuments.py towers' redoes only these"
    F={x[0]:x[1] for x in pickle.load(open('work/far.pkl','rb'))}; X=pickle.load(open('work/newer/fix.pkl','rb'))['extra']; G=gowanus.build(fp,X,F.__getitem__); O.update(G); print('Gowanus',len(G),'triangles',sum(len(t) for g in G.values() for t,_ in g['T'])); return list(G)
FAR={790445:(36,True),163185:(6,True),409919:(8,False),60451:(8,False),236931:(12,False),264833:(7,False),551961:(6,False),885414:(9,False),680886:(8,False)}   # height of the slices in the distant view, and whether they are solid
HOW={551961:'drawn'}
def tall_(O,fp): F={x[0]:x[1] for x in pickle.load(open('work/far.pkl','rb'))}; G=tall.build(fp,pickle.load(open('work/newer/fix.pkl','rb'))['extra'],F.__getitem__); O.update(G); return list(G)
if __name__=='__main__' and sys.argv[1:]==['tall']:
    O=pickle.load(open('work/shapes/monuments.pkl','rb')); print(*tall_(O,sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)))); pickle.dump(O,open('work/shapes/monuments.pkl','wb')); sys.exit()
if __name__=='__main__' and sys.argv[1:]==['recent']:
    O=pickle.load(open('work/shapes/monuments.pkl','rb'))
    G=recent_towers.build(sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)))
    O.update(G)
    pickle.dump(O,open('work/shapes/monuments.pkl','wb'))
    print(*G)
    sys.exit()
if __name__=='__main__' and sys.argv[1:]==['towers']:
    O=pickle.load(open('work/shapes/monuments.pkl','rb')); print(*towers_(O,sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)))); pickle.dump(O,open('work/shapes/monuments.pkl','wb')); sys.exit()
if __name__=='__main__':
    fp=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); ids=(438863,790445,163185,775215,409919,60451,236931,264833,551961,885414,883043); D=load(ids); O={}
    for i,f in ((790445,wtc),(163185,oculus),(409919,wsq),(60451,gap),(236931,jump),(264833,wheel),(551961,vessel),(885414,tent),(680886,towers)):
        T,info=f(D,fp); info['far']=FAR[i]; O[i]=dict(T=T,info=info,how=HOW.get(i,'laser')); print(i,f.__name__,info,'triangles',sum(len(t) for t,_ in T))
    O[613571]=dict(T=[(so.bar([21839.3,28923,11],[21839.3,28904.5,55.8],2.3,1.2),STEEL),(so.box((21839.3,28909.5),(1,0),2.2,2.2,41.5,44.2),GLASS)],info=dict(far=None),how='drawn')   # the Vessel's elevator climbs a slanted track, whose plan the city outlines
    T,info,S=lib(D,fp); print(438863,info,len(S)); O[438863]=dict(T=T,info=info,S=S)
    T,info,S=rose(D,fp); print(883043,info,len(S)); O[883043]=dict(T=T,info=info,S=S,how='laser')
    T,info=guggenheim.build(); O[guggenheim.ID]=dict(T=T,info=info,how="drawn")
    T,info=arena.build(fp); print(318108,info); O[318108]=dict(T=T,info=info,how='laser')
    towers_(O,fp); O.update(recent_towers.build(fp)); tall_(O,fp); pickle.dump(O,open('work/shapes/monuments.pkl','wb'))
