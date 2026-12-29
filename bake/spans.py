"""Draws the city's eight big suspension bridges as solid shapes: towers, main cables, hangers, stays and trusses.
Positions come from the 2017 laser scan (work/bridgepts.pkl): tower outlines are read off the points, and each cable is a parabola fitted to them.
Member thicknesses and the pattern of the bracing are approximate. Laser points that the solid parts replace are taken out of site/br/*.bin.
Run after bridge_skin.py and nj.py. Writes site/br/span-*.bin, the "spans" list in site/manifest.json and work/spans.json (how well the cables fit).
--fit only prints the fits. The untouched point files are kept in work/br_points/, so this can be run again."""
import warnings; warnings.simplefilter('ignore')
import sys; sys.path.insert(0,'bake'); import numpy as np,pickle,json,os,glob,gzip,shutil,struct,shapely,bridges,tiles,mapbox_earcut as ec
from shapely.geometry import Polygon,box
STONE,STONE2,BLUE,GRAY,PALE,CABLE,WOOD,RED,WHITE,NAVY,GREEN=range(11)
D,G=bridges.load(); R=pickle.load(open('work/bridgepts.pkl','rb')); dk=pickle.load(open('work/decks.pkl','rb'))
class Span:
    def __init__(o,key,name,i,m,c,L,A,cables,side=2,straight=False):
        c=np.array(c,float); c/=np.hypot(*c); o.key,o.name,o.i,o.L,o.A=key,name,i,L,A; o.c=c; o.n=np.array([-c[1],c[0]]); o.m=np.array(m,float); o.T=[];o.B=[]; o.miss=[]
        p=np.asarray(R[i],float); o.s=(p[:,:2]-o.m)@o.c; o.v=(p[:,:2]-o.m)@o.n; o.z=p[:,2]; o.cab=[o.fit(v,side,straight) for v in cables]
    def xy(o,s,v): return o.m+np.multiply.outer(np.asarray(s,float),o.c)+np.multiply.outer(np.asarray(v,float),o.n)
    def deck(o,s,v=0):
        s,v=np.broadcast_arrays(np.asarray(s,float),v); ox,oy,st,Z=dk[o.i][2]; q=o.xy(np.abs(s) if o.i==409 else s,0)+np.multiply.outer(v,o.n)
        a=np.clip((q[...,0]-ox)/st,0,Z.shape[1]-1.001); b=np.clip((q[...,1]-oy)/st,0,Z.shape[0]-1.001); i,j=a.astype(int),b.astype(int); a-=i;b-=j; return Z[j,i]*(1-a)*(1-b)+Z[j,i+1]*a*(1-b)+Z[j+1,i]*(1-a)*b+Z[j+1,i+1]*a*b
    def top(o,w,X):   # highest reading in each 4 m
        b=np.floor(X[w]/4).astype(int); u=np.unique(b); z,v=o.z[w],o.v[w]; H=np.array([z[b==k].max() for k in u]); V=np.array([np.median(v[b==k][z[b==k]>h-1.2]) for k,h in zip(u,H)]); return u*4+2.,H,V
    def robust(o,X,Z,deg):
        ok=np.ones(len(X),bool)
        for it in range(16):
            f=np.polyfit(X[ok],Z[ok],deg); r=Z-np.polyval(f,X); ok=abs(r)<max(4-.3*it,.8)
        return f,ok,float(np.sqrt(np.mean(r[ok]**2)))
    def fit(o,v0,side,straight):
        far=o.i==409; L=o.L; near=np.minimum(abs(o.s-L),abs(o.s+L)); lean=np.sign(v0)*0
        w=(abs(o.v-v0)<1.7)&(o.z>o.deck(o.s)+6)
        X,Z,V=o.top(w&(abs(o.s)<L-8),abs(o.s)); f,ok,e=o.robust(X**2,Z,1); g=np.polyfit(Z[ok],V[ok],1) if np.ptp(Z[ok])>12 else [0,np.median(V[ok])]; out=dict(low=f[1],k=f[0],gv=g,side=[]); o.miss.append(e)
        for t in (-1,1):
            w2=w&(o.s*(1 if far else t)>L+9)&(abs(o.s)<L+(110 if straight else o.A-L)); X,Z,V=o.top(w2,abs(o.s)); h,ok,e=o.robust(X-L,Z,1 if straight else 2); h=np.r_[np.zeros(3-len(h)),h]; gs=np.polyfit(Z[ok],V[ok],1) if np.ptp(Z[ok])>12 else [0,np.median(V[ok])]; out['side'].append((h,gs)); o.miss.append(e)
        return out
    def main(o,C,s): z=C['low']+C['k']*np.asarray(s,float)**2; return z,np.polyval(C['gv'],z)
    def sidez(o,C,t,x): h,g=C['side'][t]; z=np.polyval(h,x); return z,np.polyval(g,z)
    # --- shapes
    def P(o,s,v,z): return np.r_[o.xy(s,v),z]
    def bar(o,a,b,r,mat,flag=0): o.B.append((*o.P(*a),*o.P(*b),r,mat,flag))      # flag 1: a main cable, 2: thin, may drop out far away
    def quad(o,a,b,c,d,mat): o.T+=[(a,b,c,mat),(a,c,d,mat)]
    def ext(o,poly,s0,s1,mat,ws=lambda z:1.,wv=lambda z:1.,cs=0,mat2=None):      # a shape in (across, up) carried along the bridge from s0 to s1; ws and wv taper it with height
        for p in shapely.get_parts(poly):
            p=shapely.geometry.polygon.orient(p); rings=[np.array(r.coords)[:-1] for r in (p.exterior,*p.interiors)]; V=np.concatenate(rings); I=ec.triangulate_float64(V,np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1,3)
            f=lambda q,s:o.P(cs+s*ws(q[1]),q[0]*wv(q[1]),q[1]); m2=mat if mat2 is None else mat2
            for a,b,c in I:
                a,b,c=V[a],V[b],V[c]
                if (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0: b,c=c,b
                o.T.append((f(a,s1),f(b,s1),f(c,s1),mat)); o.T.append((f(a,s0),f(c,s0),f(b,s0),mat))
            for r in rings:
                for a,b in zip(r,np.roll(r,-1,0)): o.quad(f(a,s0),f(b,s0),f(b,s1),f(a,s1),m2)
    def slab(o,s0,s1,v0,v1,dz0,dz1,mat,step=12,zf=None):                          # a strip that follows the deck
        S=np.linspace(s0,s1,max(2,int(abs(s1-s0)/step)+2)); f=zf or (lambda s:o.deck(s,(v0+v1)/2)); z=f(S)
        for a,b,p,q in zip(S,S[1:],z,z[1:]):
            c=[[o.P(s,v,h+d) for v in (v0,v1) for d in (dz0,dz1)] for s,h in ((a,p),(b,q))]; A,B=c   # 0:v0 low 1:v0 high 2:v1 low 3:v1 high
            o.quad(A[1],B[1],B[3],A[3],mat); o.quad(A[0],A[2],B[2],B[0],mat); o.quad(A[0],B[0],B[1],A[1],mat); o.quad(A[2],A[3],B[3],B[2],mat)
            if a==S[0]: o.quad(A[0],A[1],A[3],A[2],mat)
            if b==S[-1]: o.quad(B[0],B[2],B[3],B[1],mat)
    def cables(o,r,hang,hr=.04,sides=True,foot=.4,ends=None,mat=CABLE):
        L=o.L
        for C in o.cab:
            S=np.linspace(-L,L,2*int(L/9)+1); z,v=o.main(C,S)
            for j in range(len(S)-1): o.bar((S[j],v[j],z[j]),(S[j+1],v[j+1],z[j+1]),r,mat,1)
            for s in np.arange(hang/2,L-6,hang):
                for q in (-s,s):
                    z,v=o.main(C,q); b=float(o.deck(q,v))+foot
                    if z-b>1: o.bar((q,v,b),(q,v,z),hr,mat,2)
            for t,sg in ((0,-1),(1,1)):
                X=np.arange(0,o.A-L,6.); z,v=o.sidez(C,t,X); b=o.deck(sg*(L+X),v); z=z+(o.main(C,L)[0]-z[0])*np.exp(-X/25); v=v+(o.main(C,L)[1]-v[0])*np.exp(-X/25); go=np.flatnonzero(z<b+(ends or -.5)); n=go[0]+1 if len(go) else len(X)
                for j in range(n-1): o.bar((sg*(L+X[j]),v[j],z[j]),(sg*(L+X[j+1]),v[j+1],z[j+1]),r,mat,1)
                if sides:
                    for x in np.arange(hang,X[n-1],hang):
                        z_,v_=np.interp(x,X,z),np.interp(x,X,v); d=float(o.deck(sg*(L+x),v_))+foot
                        if z_-d>1: o.bar((sg*(L+x),v_,d),(sg*(L+x),v_,z_),hr,mat,2)
    def truss(o,V,d0,d1,pan,mat,r=.3,r2=.17,A=None,cross=False,skip=7):
        A=A or o.A; S=np.arange(-int(A/pan),int(A/pan)+1)*pan
        for v in V:
            z=o.deck(S,v)
            for j in range(len(S)-1):
                a,b=S[j],S[j+1]; o.bar((a,v,z[j]+d0),(b,v,z[j+1]+d0),r,mat); o.bar((a,v,z[j]+d1),(b,v,z[j+1]+d1),r,mat); o.bar((a,v,z[j]+d0),(a,v,z[j]+d1),r2,mat,2)
                o.bar((a,v,z[j]+(d0 if j%2 else d1)),(b,v,z[j+1]+(d1 if j%2 else d0)),r2,mat,2)
        if cross:
            for j,s in enumerate(S): z=float(o.deck(s)); o.bar((s,min(V),z+cross),(s,max(V),z+cross),r2*1.2,mat,2)
    def both(o,f):
        for sg in (-1,1): f(sg*o.L,sg)
def arch(c,w,z0,spring,crown,point=False,n=14):   # an opening: straight sides, then a round, flat or pointed head
    if point:   # two arcs, each swung from a point on the spring line beyond the middle
        h=crown-spring; r=(w*w+h*h)/(2*w); a=np.linspace(0,np.arcsin(min(1,h/r)),n); x=w-r+r*np.cos(a); y=spring+r*np.sin(a); R_=np.c_[x,y]; Q=np.r_[[[w,z0]],R_,(R_[:-1]*[-1,1])[::-1],[[-w,z0]]]
    else: a=np.linspace(0,np.pi,2*n); Q=np.r_[[[w,z0]],np.c_[w*np.cos(a),spring+(crown-spring)*np.sin(a)],[[-w,z0]]]
    return Polygon(Q+[c,0])
lin=lambda z0,a,z1,b:(lambda z:a+(b-a)*(z-z0)/(z1-z0))
def brooklyn():
    o=Span('brooklyn','Brooklyn Bridge',1906,(22329.6+.6898*1.25,23585.6-.724*1.25),(.6898,-.724),243.75,527,(-15.2,-2.2,2.0,13.9))
    a,b,q,_=o.cab; mid=[(np.array(b['gv'])+q['gv']),*[np.array(b['side'][t][1])+q['side'][t][1] for t in (0,1)]]   # the fourth cable was barely measured. The four are symmetrical, so it mirrors the first
    o.cab[3]=dict(low=a['low'],k=a['k'],gv=mid[0]-a['gv'],side=[(a['side'][t][0],mid[t+1]-a['side'][t][1]) for t in (0,1)]); o.miss=o.miss[:9]
    def tower(t,sg):
        E=lambda p,h,m=STONE,**k:o.ext(p,-h,h,m,cs=t,**k); c=-.2
        for z0,z1,w,h in ((-6,3,23,9.4),(3,19.5,21.2,8.3),(19.5,37,20.4,7.8)):       # below the road: solid, with three broad buttresses
            E(box(c-w,z0,c+w,z1),h-1.3)
            for x,b in ((-w+4.1,4.1),(0,2.9),(w-4.1,4.1)): E(box(c+x-b,z0,c+x+b,z1),h)
        wall=box(c-18.6,37,c+18.6,77).difference(shapely.union_all([arch(c+x,5.15,30,62.3,72.4,True) for x in (-7.75,7.75)])); E(wall,4.3)
        for z0,z1,w,h,b in ((37,60.3,19.7,6.7,1),(60.3,77,18.9,6.1,.6)):              # the three shafts above the road
            for x,q in ((-w+(w-12.95)/2,(w-12.95)/2),(0,2.35),(w-(w-12.95)/2,(w-12.95)/2)):
                E(box(c+x-q,z0,c+x+q,z1),h-1.1)
                for e in ((-q+b,q-b),): E(box(c+x+e[0],z0,c+x+e[1],z1),h)
        E(box(c-19.4,59.7,c-12.6,60.6),7); E(box(c+12.6,59.7,c+19.4,60.6),7); E(box(c-2.8,59.7,c+2.8,60.6),7)
        E(box(c-19.1,77,c+19.1,79.6),6.3,STONE2); E(box(c-20,79.6,c+20,81.2),7.3); E(box(c-20.8,81.2,c+20.8,82.9),8,STONE2)
        o.bar((t,0,82.9),(t,0,93.5),.12,WHITE,0)
        for k in range(7): z=93-.5*k; o.quad(o.P(t,.1,z),o.P(t+3.6,3.4,z),o.P(t+3.6,3.4,z-.5),o.P(t,.1,z-.5),RED if k%2==0 else WHITE)
        a,b=(.1,.45); o.quad(o.P(t-.06,.1,93.04),o.P(t+3.6*b,.1+3.3*b,93.04),o.P(t+3.6*b,.1+3.3*b,91.2),o.P(t-.06,.1,91.2),NAVY)
    o.both(tower); o.cables(.2,2.286,.022,foot=0)
    for C in o.cab:                                                                    # 400 diagonal stays, 25 from each side of each tower on each cable
        for t in (-1,1):
            for d in (-1,1):
                for k in range(25):
                    x=11+k*4.57; s=t*(o.L+d*x); v1=o.main(C,o.L)[1]; v0=np.polyval(C['gv'],41) if d<0 else np.polyval(C['side'][(t+1)//2][1],41); o.bar((t*(o.L+d*6.5),v1,80.6-k*.05),(s,v0,float(o.deck(s,v0))+.6),.03,CABLE,2)
    vv=[float(np.polyval(C['gv'],41)) for C in o.cab]; print('  truss planes',np.round(vv,1)); o.truss(vv,-.6,4.4,4.572,GRAY,.2,.11)
    # the raised walkway: its height above the road is measured, and carried across the unmeasured middle
    dz=o.z-o.deck(o.s); w=(abs(o.v+.3)<1.6)&(dz>.9)&(dz<5.2); S=np.arange(-520,521,10.); H=np.array([np.median(dz[w&(abs(o.s-s)<5)]) if (w&(abs(o.s-s)<5)).sum()>12 else np.nan for s in S]); print('  walkway above road',list(zip(S[::4].astype(int),H[::4].round(1)))); g=np.isfinite(H); up=lambda s:o.deck(s)+np.interp(s,S[g],H[g]); o.up=(S,np.interp(S,S[g],H[g]))
    T=o.L; W=(-2.75,2.2)
    for a,b in ((-505,-T-13),(-T+13,T-13),(T+13,480)): o.slab(a,b,*W,-.35,0,WOOD,8,up)
    for t in (-T,T):
        for x in (-10.2,10.2): o.slab(t+x-2.8,t+x+2.8,-7.6,7.2,-.35,0,WOOD,3,up)
        for a,b in ((-7.2,-2.5),(2.1,6.8)): o.slab(t-7.5,t+7.5,a,b,-.35,0,WOOD,3,up)
    o.walk=up; return o
def manhattan():
    o=Span('manhattan','Manhattan Bridge',1886,(22828.6,23724.9),(.3914,-.9202),223.8,445,(-14.8,-6.1,6.0,14.8)); V=(-14.8,-6.1,6.1,14.8)
    def tower(t,sg):
        E=lambda p,h,**k:o.ext(p,-h,h,k.pop('m',BLUE),cs=t,**k)
        for v in V:
            E(box(v-1.25,44,v+1.25,97),1,ws=lin(56,2.75,95,1.75)); E(box(v-1.5,9,v+1.5,44),1,ws=lin(9,4.9,44,3)); E(box(v-1.7,97.6,v+1.7,99.4),1.9); 
            for z0,z1,q in ((99.4,100.4,.7),(100.4,102.4,1.25),(102.4,103,.6)): E(box(v-q,z0,v+q,z1),q)
            for x in (-3.1,3.1): E(box(v-1.7,9,v+1.7,11),1)
        for a in (-1,1):
            x0,x1=sorted((a*7.35,a*13.55)); zz=(57,63.5,70,76.5,83,89)
            for p,q in zip(zz,zz[1:]):
                for h in (-1.7,1.7): o.bar((t+h,x0,p),(t+h,x1,q),.2,BLUE); o.bar((t+h,x0,q),(t+h,x1,p),.2,BLUE); o.bar((t+h,x0,q),(t+h,x1,q),.25,BLUE)
            zz=(12,20,28,36)
            for p,q in zip(zz,zz[1:]):
                for h in (-3,3): o.bar((t+h,x0,p),(t+h,x1,q),.22,BLUE); o.bar((t+h,x0,q),(t+h,x1,p),.22,BLUE); o.bar((t+h,x0,q),(t+h,x1,q),.3,BLUE)
        E(box(-15.5,87.5,15.5,95).difference(shapely.union_all([arch(0,4.7,80,88,92.6),arch(-10.4,3,80,88.6,91),arch(10.4,3,80,88.6,91)])),1.6)
        E(box(-17.2,94.6,17.2,96),2.9); E(box(-18.2,96,18.2,97.6),3.6); E(box(-17,54.6,17,56),3.8); E(box(-15.5,49,15.5,54.6).difference(shapely.union_all([arch(0,4.6,40,50,53.6),arch(-10.4,2.8,40,51,53.6),arch(10.4,2.8,40,51,53.6)])),1.6)
        for z0,z1,w,h in ((-6,6,21,10.5),(6,8,20.2,9),(8,9.6,19.6,7.6)): E(box(-w,z0,w,z1),h,m=STONE)
    o.both(tower); o.cables(.27,5.47,.045,foot=5.6); o.truss(V,-2.1,5.5,5.47,BLUE,.32,.2); return o
def williamsburg():
    o=Span('williamsburg','Williamsburg Bridge',217,(24376+.929*.6,24460.9-.3701*.6),(.929,-.3701),244.2,426,(-13.1,-7.5,7.5,13.1),straight=True); M=GRAY
    f=lambda z:np.interp(z,(7,45,93,100),(18.9,18.2,14.4,14)); g=lambda z:np.interp(z,(7,45,93,100),(6.6,5.6,2.1,1.9)); h=lambda z:np.interp(z,(7,45,93,100),(10.6,9.2,8.2,8))
    def tower(t,sg):
        Z=(7,20,33,45,52,59,66,73,80,87,93,100)
        for a in (-1,1):
            for z,y in zip(Z,Z[1:]):
                q=lambda z:[(t-g(z),a*h(z),z),(t+g(z),a*h(z),z),(t+g(z),a*f(z),z),(t-g(z),a*f(z),z)]; A,B=q(z),q(y)
                for j in range(4): k=(j+1)%4; o.bar(A[j],B[j],.75,M); o.bar(B[j],B[k],.3,M); o.bar(A[j],B[k],.24,M); o.bar(A[k],B[j],.24,M)
        for z,y in ((52,73),(73,93)):
            for d in (-1,1):
                o.bar((t+d*g(z),-h(z),z),(t+d*g(y),h(y),y),.45,M); o.bar((t+d*g(z),h(z),z),(t+d*g(y),-h(y),y),.45,M); o.bar((t+d*g(y),h(y),y),(t+d*g(y),-h(y),y),.45,M)
        for d in (-1,1): o.bar((t+d*g(33),h(33),33),(t+d*g(33),-h(33),33),.5,M)
        E=lambda p,w,m=M:o.ext(p,-w,w,m,cs=t); E(box(-17,99.4,17,100.6),5.2); E(box(-16.2,100.6,16.2,102.4),4.6)
        for v in (-13.6,-7,7,13.6): E(box(v-1.9,102.4,v+1.9,104),6); E(box(v-1.5,104,v+1.5,105),3.8)
        for a in (-1,1):
            for z0,z1,b,w in ((-6,6,1.2,9.8),(6,7.6,0,8.4)): x=sorted((a*(9-b),a*(20+b))); E(box(x[0],z0,x[1],z1),w,STONE)
    o.both(tower); o.cables(.24,6,.045,sides=False,foot=5); o.truss((-10.2,10.2),-1.5,11.2,6,M,.4,.22,cross=10.6); return o
def verrazzano():
    c=np.array((.9207,.3904)); n=np.array((-c[1],c[0])); o=Span('verrazzano','Verrazzano-Narrows Bridge',909,np.array((18178.5,12551.))+1.8*n,c,650.5,1020,(-17.4,-14.9,14.3,17.1)); 
    for q,(a,b) in enumerate(((0,3),(1,2))):   # the outermost cable on one side lies past the edge of the surveyed deck, so it mirrors its opposite
        C,E=o.cab[a],o.cab[b]; o.cab[b]=dict(low=C['low'],k=C['k'],gv=np.array(C['gv'])*-1,side=[(h,np.array(g)*-1) for h,g in C['side']])
    def tower(t,sg):
        x=t+(0 if sg<0 else -2.9+0); E=lambda p,h,m=GRAY,**k:o.ext(p,-h,h,m,cs=x,**k); w=lin(211,4.3,9,8.4)
        E(box(-19.3,9,19.3,211).difference(arch(0,13.7,0,163,175.5)),1,ws=w); E(box(-14,66,14,74),3.4); E(box(-19.9,210.4,19.9,211.6),4.8)
        for a in (-1,1): u=sorted((a*10.5,a*23)); E(box(u[0],-6,u[1],9),12,STONE2); 
        E(box(-11,-6,11,5),6,STONE2)
    o.both(tower); o.cables(.46,15.1,.055,foot=0); o.truss((-15.9,15.9),-9.4,-1.2,7.55,GRAY,.45,.28); o.slab(-o.A,o.A,-14.5,14.5,-8.6,-7.9,GRAY,20); return o
def whitestone():
    c=np.array((.4403,-.8978)); o=Span('whitestone','Bronx-Whitestone Bridge',177,np.array((36389.5,34297.8))-1*c,c,350.5,575,(-11.4,11.2))
    def tower(t,sg):
        E=lambda p,h,m=PALE,**k:o.ext(p,-h,h,m,cs=t,**k); w=lin(115.6,1.6,8,2.9); E(box(-14.4,8,14.4,115.6).difference(shapely.union_all([arch(0,9.9,44,93.5,103.6),arch(0,9.9,12,28,36)])),1,ws=w)
        E(box(-14.8,115.6,14.8,116.4),2.1); E(box(-15.4,4.4,15.4,8.6),4.2,STONE2); E(box(-17,-6,17,4.4),5.6,STONE2)
        for C in o.cab:
            for d in (-1,1): v=o.main(C,o.L)[1]; q=t+d*88; o.bar((t+d*1.8,v,110),(q,v,float(o.deck(q,v))),.09,CABLE,0)
    o.both(tower); o.cables(.28,12.06,.045,foot=0)
    for a in (-1,1): v=sorted((a*11.2,a*13.2)); o.slab(-o.A,o.A,*v,-3.3,-.4,PALE,15)
    return o
def throgs():
    c=np.array((.008,-1.)); o=Span('throgs','Throgs Neck Bridge',178,np.array((39437.5,34108.6))+.25*c,c,274,443,(-14.2,14.2))
    def tower(t,sg):
        E=lambda p,h,m=GRAY,**k:o.ext(p,-h,h,m,cs=t,**k); E(box(-16.4,6,16.4,109.2).difference(arch(0,13.1,0,93.5,98.4)),1,ws=lin(109,2.6,6,3.4)); E(box(-16.8,108.8,16.8,109.8),3.1); E(box(-13.5,42,13.5,46.4),2.2)
        for a in (-1,1): u=sorted((a*9.5,a*17.8)); E(box(u[0],3,u[1],6.8),6.4,STONE2)
        E(box(-17,-6,17,3),13.5,STONE2)
    o.both(tower); o.cables(.29,12.1,.045,foot=0); o.truss((-14.3,14.3),-5,-.9,6.05,GRAY,.36,.22); return o
def rfk():
    o=Span('rfk','Robert F. Kennedy Bridge',215,(28209.9,31802.2),(.5013,-.8652),210.4,425,(-15,15))
    def tower(t,sg):
        E=lambda p,h,m=PALE,**k:o.ext(p,-h,h,m,cs=t,**k)
        for a in (-1,1):
            B=lambda x,y,z0,z1:box(*[k for k in (min(a*x,a*y),z0,max(a*x,a*y),z1)])
            E(B(13.6,16.9,48,92),1,ws=lin(48,2.5,92,2.05)); E(B(14.3,16.3,48,97),1,ws=lin(48,2.9,92,2.4)); E(B(13.2,17.6,14,48),1,ws=lin(14,4.8,48,2.7)); E(B(13.9,16.7,96.4,99.6),1.7); E(B(14.4,16.2,99.6,102.4),1.2); E(B(14.8,15.8,102.4,106),.6)
            for z0,z1,x,y,h in ((-6,8.6,10.2,21,9.7),(8.6,11.4,10.8,20.2,8),(11.4,14.4,11.8,19,6.2)): E(B(x,y,z0,z1),h,STONE2)
        E(box(-14,95,14,96.6),1.9); E(box(-14,89.6,14,90.6),1.7); E(box(-14,59.8,14,61),1.9); E(box(-14,55,14,59.8).difference(arch(0,12.8,40,53,56.5)),1.3)
        for k in range(9):
            v0,v1=-13.8+k*27.6/9,-13.8+(k+1)*27.6/9
            for d in (-1.3,1.3): o.bar((t+d,v0,90.6),(t+d,v1,95),.2,PALE); o.bar((t+d,v1,90.6),(t+d,v0,95),.2,PALE)
        for v in (-8.2,-2.9,2.9,8.2): o.bar((t,v,61),(t,v,89.8),.22,PALE)
        o.bar((t,-8.2,75.5),(t,8.2,75.5),.22,PALE)
    o.both(tower); o.cables(.27,8.8,.045,foot=7.4); o.truss((-15.1,15.1),-2.7,7.4,8.8/2,PALE,.35,.2); return o
def gwb():
    c=np.array((.96822,-.25009)); n=np.array((-c[1],c[0])); o=Span('gwb','George Washington Bridge',409,np.array((26023.,39793))+.25*n,c,524.5,707,(-17.6,-14.7,14.8,17.7),straight=True); M=PALE
    q=lambda z:np.interp(z,(5,183),(9.3,6.8)); w1=lambda z:np.interp(z,(5,140,183),(24.5,21,21)); w0=lambda z:np.interp(z,(5,140,183),(15.2,13.9,13.9))
    def tower(t,sg):
        Z=(6,17,28,39,50,61,72,83,94,105,116,127,138,151,163,175,183)
        for a in (-1,1):
            for z,y in zip(Z,Z[1:]):
                f=lambda z:[(t+x*q(z),a*(w0(z)+(w1(z)-w0(z))*u),z) for x,u in ((-1,0),(-1,.5),(-1,1),(0,1),(1,1),(1,.5),(1,0),(0,0))]; A,B=f(z),f(y)
                for j in range(8): k=(j+1)%8; o.bar(A[j],B[j],.75 if j%2==0 else .55,M); o.bar(B[j],B[k],.36,M); o.bar(A[j],B[k],.25,M); o.bar(A[k],B[j],.25,M)
        for d in (-1,1):
            for z in (145,151,163,175,182): o.bar((t+d*q(z),-14,z),(t+d*q(z),14,z),.45,M)
            for z,y in ((151,163),(163,175)):
                for k in range(5): v0,v1=-14+k*5.6,-14+(k+1)*5.6; o.bar((t+d*q(z),v0,z),(t+d*q(y),v1,y),.28,M); o.bar((t+d*q(z),v1,z),(t+d*q(y),v0,y),.28,M); o.bar((t+d*q(z),v1,z),(t+d*q(y),v1,y),.28,M)
            X=np.linspace(-14,14,11); Y=143-12*(abs(X)/14)**2.4
            for j in range(10): o.bar((t+d*q(140),X[j],Y[j]),(t+d*q(140),X[j+1],Y[j+1]),.45,M); o.bar((t+d*q(140),X[j],Y[j]),(t+d*q(145),X[j],145),.22,M)
            Y=62-22*(abs(X)/14)**2.4
            for j in range(10): o.bar((t+d*q(50),X[j],Y[j]),(t+d*q(50),X[j+1],Y[j+1]),.45,M); 
            o.bar((t+d*q(62),-15,63.5),(t+d*q(62),15,63.5),.6,M)
        E=lambda p,h,m=M:o.ext(p,-h,h,m,cs=t); E(box(-21.8,182.4,21.8,184),7.6)
        for v in (-17.6,-14.7,14.8,17.7): E(box(v-1.1,175.5,v+1.1,181),6.9)
        for a in (-1,1): u=sorted((a*13,a*27)); E(box(u[0],-6,u[1],6.5),12,STONE2)
    o.both(tower); o.cables(.46,18.3,.06,foot=0); o.truss((-16.2,16.2),-9,-.9,9.15,M,.42,.26,A=o.A); o.slab(-o.A,o.A,-15,15,-8.4,-7.8,M,20); o.slab(-130,130,-16,16,-.8,-.3,M,20); return o   # the last piece closes a hole where the two states' surveys meet
ALL=[brooklyn,manhattan,williamsburg,verrazzano,whitestone,throgs,rfk,gwb]
def clean(O,O2,drop):   # take out laser points that solid parts replace
    from reshape import read
    if not os.path.isdir('work/br_points'): shutil.copytree('site/br','work/br_points')
    m=json.load(open('site/manifest.json')); new=[]; cut=0
    if not os.path.exists('work/br_bridges.json'): json.dump(m['bridges'],open('work/br_bridges.json','w'))
    for b in json.load(open('work/br_bridges.json')):
        S,_=read(f'work/br_points/{b[6]}.bin'); v=np.array(S['v'][0]).reshape(-1,3); q=np.array(S['q'][0]).ravel()&65535; p=v[:,:2]/20+[b[1],b[2]]; z=v[:,2]/20; keep=np.ones(len(p),bool)
        for o in O:
            s=(p-o.m)@o.c; y=(p-o.m)@o.n; near=(abs(s)<o.A+4)&(abs(y)<(26 if o.key!='gwb' else 30))
            if not near.any(): continue
            h=np.full(len(p),1e9); h[near]=z[near]-o.deck(s[near]); tower=abs(abs(s)-o.L)<(15 if o.key!='verrazzano' else 17); keep&=~(near&((h>-11)|(tower&(z>-5))|(abs(s)<o.L-30)))
        k_=b[6] if b[6][:2]=='nj' else ''.join(x for x in b[6] if x.isdigit())
        for o in O2:
            if k_ in o.ks: keep&=~drop(o,np.c_[p,z])
        cut+=(~keep).sum()
        if b[6].endswith('c') and b[6][:-1].isdigit(): keep[:]=False
        f=f'site/br/{b[6]}.bin'
        if keep.all(): shutil.copy(f'work/br_points/{b[6]}.bin',f); new.append(b); continue
        if keep.sum()<50:
            if os.path.exists(f): os.remove(f)
            continue
        K=tiles.Pack(); K.add('v',v[keep],3); K.add('q',q[keep],1); K.out(f); b=list(b); b[5]=int(keep.sum()); b[4]=int(z[keep].max())+2; new.append(b)
    print('laser points replaced',int(cut),'files left',len(new)); return new
if __name__=='__main__':
    from trusses import ALL2,drop   # the truss, arch, cable-stayed, lift and swing bridges
    O=[]; J={}; L=[]
    for f in ALL+ALL2:
        o=f(); O.append(o)
        if f in ALL: tops=[round(float(o.main(C,o.L)[0]),1) for C in o.cab]; print(o.name,'typical miss',np.round(o.miss,2),'low',[round(float(C['low']),1) for C in o.cab],'tower',tops,'triangles',len(o.T),'bars',len(o.B))
        P=np.array([[*a,*b,*c] for a,b,c,_ in o.T]); m=np.array([t[3] for t in o.T],np.uint8); B=np.array(o.B); ctr=np.round(o.m); P=P.reshape(-1,3)-[*ctr,0]; B[:,:2]-=ctr; B[:,3:5]-=ctr
        r=np.random.default_rng(3); h=np.where(B[:,8]==2,r.random(len(B)),0); d=struct.pack('<4I',len(m),len(B),0,0)+P.astype('<f4').tobytes()+B[:,:7].astype('<f4').tobytes()+np.c_[B[:,7],B[:,8],np.round(h*255)].astype(np.uint8).tobytes()+m.tobytes()
        z=gzip.compress(d,9,mtime=0); rad=int(max(np.hypot(*P[:,:2].T).max(),np.hypot(B[:,0],B[:,1]).max()))+3; J[o.key]=dict(name=o.name,miss=[round(x,2) for x in o.miss],bars=len(B),triangles=len(m),seen=getattr(o,'seen',0),asked=getattr(o,'asked',0)); o.z_=z; L.append([o.name,int(ctr[0]),int(ctr[1]),rad,int(max(P[:,2].max(),B[:,5].max()))+2,o.key,len(z)])
    print(L)
    if '--fit' in sys.argv: sys.exit()
    new=clean(O[:len(ALL)],O[len(ALL):],drop)
    for o in O: open(f'site/br/span-{o.key}.bin','wb').write(o.z_)
    m=json.load(open('site/manifest.json')); m['bridges']=new; m['spans']=[l[:6] for l in L]; json.dump(m,open('site/manifest.json','w'),separators=(',',':')); json.dump(J,open('work/spans.json','w'),indent=1)
