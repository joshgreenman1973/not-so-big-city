"""Draws the city's other big crossings as solid shapes: the truss, arch, cable-stayed, lift and swing bridges.
Joints, chords, arches, towers and cables are read off the 2017 laser scan. A diagonal is drawn where the scan's points line up along it, or by rule where the scan has a gap.
Member thicknesses, cross-bracing between the two sides, piers and colors are approximate.
Called by spans.py, which writes the files and takes out the laser points these replace."""
import numpy as np,json,shapely
from scipy.spatial import cKDTree
from spans import Span,box,Polygon,arch,G,dk,STONE,STONE2,BLUE,GRAY,PALE,CABLE,GREEN
TAN,OXBLOOD,CONC,RUST,SKY=range(11,16); WOOD=6
_src=json.load(open('work/br_bridges.json')); _c={}
def scan(ks):
    from reshape import read
    P=[]
    for b in _src:
        k=b[6]; base=k if k[:2]=='nj' else ''.join(x for x in k if x.isdigit())
        if base in ks or k in ks:
            if k not in _c: S,_=read(f'work/br_points/{k}.bin'); v=np.array(S['v'][0]).reshape(-1,3)/20.; _c[k]=v+[b[1],b[2],0]
            P.append(_c[k])
    return np.concatenate(P)
class Br(Span):
    def __init__(o,key,name,ks,c,a,decks,A,W,zd=None,vd=(-5,5)):   # A: the stretch rebuilt, W: how far to each side laser points are replaced
        a=np.array(a,float); a/=np.hypot(*a); o.key,o.name,o.ks=key,name,ks; o.c=a; o.n=np.array([-a[1],a[0]]); o.m=np.array(c,float); o.T=[]; o.B=[]; o.miss=[]; o.A=A; o.W=W; o.seen=o.asked=0
        p=scan(ks); o.s=(p[:,:2]-o.m)@o.c; o.v=(p[:,:2]-o.m)@o.n; o.z=p[:,2]; w=(o.s>A[0]-5)&(o.s<A[1]+5)&(abs(o.v)<max(map(abs,W))+3); o.s,o.v,o.z=o.s[w],o.v[w],o.z[w]
        S=np.arange(A[0]-20,A[1]+21,5.); H=[]
        for s in S:
            z=[]
            for v in np.linspace(*vd,5):
                q=o.xy(s,v)
                for i in decks:
                    ox,oy,st,Z=dk[i][2]; x,y=int(round((q[0]-ox)/st)),int(round((q[1]-oy)/st))
                    if 0<=x<Z.shape[1] and 0<=y<Z.shape[0] and np.isfinite(Z[y,x]) and shapely.contains_xy(G[i],*q): z.append(Z[y,x])
            H.append(np.median(z) if z else np.nan)
        H=np.array(H); g=np.isfinite(H)
        if zd is not None: o.deck=lambda s,v=0:np.broadcast_to(np.interp(s,*zd),np.broadcast_shapes(np.shape(s),np.shape(v)))+0.
        else:
            X,Y=S[g],H[g]; Y=np.array([np.median(Y[max(0,i-2):i+3]) for i in range(len(Y))]); o.deck=lambda s,v=0:np.broadcast_to(np.interp(s,X,Y),np.broadcast_shapes(np.shape(s),np.shape(v)))+0.
    # --- parts
    def beam(o,a,b,w,h,mat):                      # a squared member: w across the bridge, h in its own depth
        A,B=o.P(*a),o.P(*b); d=B-A; l=np.linalg.norm(d)
        if l<.05: return
        d/=l; n=np.r_[o.n,0.]; n=np.r_[o.c,0.] if abs(d@n)>.7 else n; x=n-d*(n@d); x/=np.linalg.norm(x); y=np.cross(d,x); x=x*w/2; y=y*h/2; c=[(-x-y),(x-y),(x+y),(-x+y)]
        for i in range(4): j=(i+1)%4; o.quad(A+c[i],A+c[j],B+c[j],B+c[i],mat)
        o.quad(*[A+q for q in c],mat); o.quad(*[B+q for q in c],mat)
    def block(o,s0,s1,v0,v1,z0,z1,mat,t=0):       # an upright block, narrowing by t meters a side toward the top
        L=[o.P(*q,z0) for q in ((s0,v0),(s1,v0),(s1,v1),(s0,v1))]; H=[o.P(*q,z1) for q in ((s0+t,v0+t),(s1-t,v0+t),(s1-t,v1-t),(s0+t,v1-t))]
        for i in range(4): j=(i+1)%4; o.quad(L[i],L[j],H[j],H[i],mat)
        o.quad(*H,mat); o.quad(*L,mat)
    def side(o,poly,v0,v1,mat):                   # a shape in (along, up) carried across the bridge from v0 to v1
        import mapbox_earcut as ec
        for p in shapely.get_parts(poly):
            R=[np.array(r.coords)[:-1] for r in (p.exterior,*p.interiors)]; V=np.concatenate(R)
            for t in ec.triangulate_float64(V,np.cumsum([len(r) for r in R]).astype(np.uint32)).reshape(-1,3):
                for v in (v0,v1): o.T.append((*[o.P(V[i][0],v,V[i][1]) for i in t],mat))
            for r in R:
                for a,b in zip(r,np.roll(r,-1,0)): o.quad(o.P(a[0],v0,a[1]),o.P(b[0],v0,b[1]),o.P(b[0],v1,b[1]),o.P(a[0],v1,a[1]),mat)
    def tops(o,V,S,zmin,off=.4):                  # measured height of the upper chord at each joint
        w=np.min([abs(o.v-v) for v in V],0)<1.7; s,z=o.s[w&(o.z>zmin)],o.z[w&(o.z>zmin)]; T=np.array([np.percentile(z[abs(s-x)<1],96) if (abs(s-x)<1).sum()>5 else np.nan for x in S]); g=np.isfinite(T); T=np.interp(S,S[g],T[g])-off
        for a,b,c in ((0,1,2),(-1,-2,-3)):   # beside a lift tower the end joint would read the tower
            if T[b]>T[c]+5: T[b]=T[c]-1.
            if T[a]>T[b]+5: T[a]=2*T[b]-T[c]
        return T
    def curve(o,V,guess,rng,deg=4,tol=3):         # fits a chord to the points near a first guess
        w=(np.min([abs(o.v-v) for v in V],0)<1.7)&(o.s>rng[0])&(o.s<rng[1]); s,z=o.s[w],o.z[w]; f=guess; m=np.mean(rng)
        for t in (tol,tol*.6,tol*.35,tol*.35): k=abs(z-f(s))<t; q=np.polyfit(s[k]-m,z[k],deg); f=(lambda q:lambda x:np.polyval(q,np.asarray(x)-m))(q)
        r=z-f(s); r=r[abs(r)<1]; o.miss.append(float(np.sqrt(np.median(r**2)))); return f
    def frame(o,V,S,T,B,mat,ch=(.7,.8),post=(.55,.5),dg=(.45,.4),zmin=0,need=.55,fall=1,posts=True,low=True,skip=()):   # one truss drawn on each of the planes V
        w=np.min([abs(o.v-v) for v in V],0)<1.7; K=cKDTree(np.c_[o.s,o.z][w]); T,B=np.asarray(T,float),np.asarray(B,float)
        def score(a,b):
            n=max(2,int(np.hypot(*(np.subtract(b,a)))/.5)); q=np.array(a)+np.linspace(.1,.9,n)[:,None]*np.subtract(b,a); q=q[q[:,1]>zmin]
            return -1 if len(q)<4 else float((K.query(q)[0]<.38).mean())
        L=[]
        for j in range(len(S)-1):
            if j in skip: continue
            a,b=S[j],S[j+1]; o_=[]; L+=[((a,T[j]),(b,T[j+1]),ch)]
            if low: L+=[((a,B[j]),(b,B[j+1]),ch)]
            h=min(T[j]-B[j],T[j+1]-B[j+1])
            if max(T[j]-B[j],T[j+1]-B[j+1])<1.2: continue
            c=[((a,T[j]),(b,B[j+1])),((a,B[j]),(b,T[j+1]))]; x=[score(*q) for q in c]; o.asked+=1
            if max(x)>=need: o.seen+=1; L+=[(*q,dg) for q,y in zip(c,x) if y>=max(need,max(x)-.2)]
            elif fall: L.append((*c[(j+(fall>1))%2],dg))
            if h>17:   # tall panels are divided again
                M=[(B[i]+T[i])/2 for i in (j,j+1)]
                for q in (((a,M[0]),(b,B[j+1])),((a,B[j]),(b,M[1])),((a,M[0]),(b,M[1])),((a,T[j]),(b,M[1])),((a,M[0]),(b,T[j+1]))):
                    if score(*q)>need+.1: L.append((*q,(.35,.3)))
        if posts: L+=[((s,T[j]),(s,B[j]),post) for j,s in enumerate(S) if T[j]-B[j]>1.5]
        for v in V:
            for a,b,(x,y) in L: o.beam((a[0],v,a[1]),(b[0],v,b[1]),x,y,mat)
    def lace(o,v0,v1,S,Z,mat,w=.35,x=True):       # struts and crossed braces lying between the two sides
        for j,s in enumerate(S):
            o.beam((s,v0,Z[j]),(s,v1,Z[j]),w*1.3,w*1.3,mat)
            if x and j<len(S)-1: o.bar((s,v0,Z[j]),(S[j+1],v1,Z[j+1]),w*.45,mat); o.bar((s,v1,Z[j]),(S[j+1],v0,Z[j+1]),w*.45,mat)
    def sway(o,v0,v1,s,z0,z1,mat,n=None,r=.16):   # crossed braces standing between the two sides
        n=n or max(1,int(round((z1-z0)/(1.1*abs(v1-v0)))))
        for k in range(n):
            a,b=z0+(z1-z0)*k/n,z0+(z1-z0)*(k+1)/n; o.bar((s,v0,a),(s,v1,b),r,mat); o.bar((s,v1,a),(s,v0,b),r,mat); o.beam((s,v0,a),(s,v1,a),.4,.4,mat)
    def tower(o,s0,s1,V,z0,z1,zh,mat,n,edge=None,leg=1.,house=None):   # a lift tower: legs, laced faces and a housing on top. edge gives the sloped outer line
        f=edge or (lambda z:s1); Z=np.linspace(z0,zh,n+1); v0,v1=V[0],V[-1]
        for v in V:
            for a,b in zip(Z,Z[1:]):
                o.beam((s0,v,a),(s0,v,b),leg,leg,mat); o.beam((f(a),v,a),(f(b),v,b),leg,leg,mat); o.beam((s0,v,b),(f(b),v,b),.5,.5,mat); o.beam((s0,v,b),(f(a),v,a),.4,.4,mat)
        for a,b in zip(Z,Z[1:]):
            for p,q in ((s0,s0),(f(a),f(b))):
                if a>o.deck(p)+4: o.beam((p,v0,a),(q,(v0+v1)/2,b),.4,.4,mat); o.beam((p,v1,a),(q,(v0+v1)/2,b),.4,.4,mat)
                o.beam((q,v0,b),(q,v1,b),.5,.5,mat)
        H=house or box(min(s0,f(zh)),zh,max(s0,f(zh)),z1); o.side(H,v0-.3,v1+.3,mat)
    def road(o,s0,s1,v0,v1,d0,d1,mat): o.slab(s0,s1,v0,v1,d0,d1,mat,10)
    def pier(o,s,v0,v1,z0,z1,t,mat=STONE,taper=.4): o.block(s-t,s+t,v0,v1,z0,z1,mat,taper)
def steps(a,b,d): return np.linspace(a,b,int(round(abs(b-a)/d))+1)
def queensboro():
    M=TAN; o=Br('queensboro','Ed Koch Queensboro Bridge',['210','216'],(25864.72,29267.91),(-.86859,.49554),[210,216],(-532,588),(-19,19)); V=(-9.4,9.)
    S=np.r_[steps(-536,-476.8,10),-467.7,-458,-448.2,-437.1,-426.2,-414,-401.6,-389.5,-377.4,-366.2,-354.4,-344.2,-334,-323.9,-313.9,-304.9,-296,-288,-280,-272.3,-265.1,-254.7,steps(-245,-225,10),-215.2,-207.3,-198.6,-189.4,-179.7,-170.2,-159.6,-148.6,-137.7,-126.1,-114.1,-100.6,-89.7,-77.5,-66.2,-55.1,steps(-44.9,43.5,9.8),54.8,65.9,77.9,89.6,102.2,114.7,125.8,137,147.5,158.1,167.8,177.8,186.9,steps(195.9,327.1,8.75),335,344.1,353.5,363,372.4,382.4,392.9,403.4,414.7,425.7,438.3,449.4,462.4,474.6,485.6,496.8,507.2,517.4,steps(528,588,10)]
    Tw=[-401.6,-100.6,89.6,449.4]; T=o.tops(V,S,48); T=np.maximum(T,o.deck(S)+1.2)
    for t in Tw: T[np.argmin(abs(S-t))]=np.interp(t,[t-12,t+12],[T[np.argmin(abs(S-t))-1],T[np.argmin(abs(S-t))+1]])+6
    B=o.deck(S)-7.6; o.frame(V,S,T,B,M,ch=(1.,1.1),post=(.8,.7),dg=(.7,.6),zmin=57,need=.6); o.lace(*V,S,T,M)
    for v in V: o.slab(S[0],S[-1],v-.3,v+.3,-1.3,-.2,M,10)
    o.slab(S[0],S[-1],-15.5,15,-8.2,-7.6,M,10)                                      # the lower roadways, inside and outside the trusses
    for j,s in enumerate(S):
        z=T[j]; d=o.deck(s)+6
        if z-d>6 and min(abs(s-t) for t in Tw)>1: o.sway(*V,s,d,z,M)
    for t in Tw:
        z=T[np.argmin(abs(S-t))]; b=o.deck(t)-8
        for sg,v in zip((-1,1),V):
            o.beam((t,v,z+1),(t,v+sg*5.3,b),1.3,1.6,M); o.beam((t,v,b),(t,v,z+2),1.8,1.8,M)
            for a,c,r in ((z+1,z+3.2,1.7),(z+3.2,z+7,.95),(z+7,z+8.2,1.4),(z+8.2,z+12.5,.45)): o.block(t-r,t+r,v-r,v+r,a,c,M,r*.25)
            x=v+sg*5; o.pier(t,x-2.6,x+2.6,-6,b-1.5,5.2,STONE,.7)
        o.beam((t,V[0],z+2.4),(t,V[1],z+2.4),1.5,1.2,M); o.sway(*V,t,o.deck(t)+7,z,M,2,.28); o.beam((t,V[0],o.deck(t)+7),(t,V[1],o.deck(t)+7),1.,1.4,M); p=b-1.5; o.ext(box(-13.5,p-9,13,p).difference(arch(-.2,8.6,p-10,p-9,p-2.2)),-4,4,STONE,cs=t)
    for t in (-540,592): o.block(t-4,t+4,-16,-9,6,o.deck(np.clip(t,-532,588))+4,STONE,.4); o.block(t-4,t+4,8.6,15.6,6,o.deck(np.clip(t,-532,588))+4,STONE,.4)
    return o
def hellgate():
    M=OXBLOOD; o=Br('hellgate','Hell Gate Bridge',['214'],(28605.73,32122.12),(-.71388,.70026),[214],(-181,181),(-17,17)); V=(-9.3,9.2)
    S=np.r_[-155,-146,-(6.48+12.97*np.arange(10)[::-1]),6.48+12.97*np.arange(10),146,155]; T=o.tops(V,S,52,.7); T=(T+T[::-1])/2
    lo=o.curve(V,lambda s:80.5-66*(np.abs(s)/155)**2.05,(-150,150)); B=lo(S); B=(B+B[::-1])/2; B[0]=B[-1]=13.5
    o.frame(V,S,T,B,M,ch=(1.5,1.6),post=(1.,.9),dg=(.9,.8),zmin=52); u=T>o.deck(S)+9; o.lace(*V,S[u],T[u],M,.6); u=B>o.deck(S)+9; o.lace(*V,S[u],B[u],M,.5); u=B<o.deck(S)-4; k=np.flatnonzero(u); [o.lace(*V,S[g],B[g],M,.5) for g in (k[S[k]<0],k[S[k]>0])]
    for s,b in zip(S,B):
        d=float(o.deck(s))
        for v in V:
            if b>d+1: o.beam((s,v,d-1),(s,v,b),.5,.6,M)
    o.slab(-155,155,-10.5,10.5,-2.6,-.4,M,13)
    for sg in (-1,1):
        t=sg*167.5; a=8.3
        o.ext(box(-14.8,-4,14.8,40),-13.5,13.5,STONE,cs=t); o.ext(box(-14.2,40,14.2,68.5).difference(arch(0,a,39,54,62.4)),-10.5,10.5,STONE,cs=t); o.ext(box(-15.2,68.5,15.2,70),-12,12,STONE2,cs=t)
        for v in (-10.6,10.6):
            for x in (-7.6,7.6): o.block(t+x-3.2,t+x+3.2,v-3.4,v+3.4,70,73,STONE,.3)
        o.ext(box(-10,70,10,71.3),-10,10,STONE,cs=t); o.slab(t-13.5,t+13.5,-8.2,8.2,-1,-.3,STONE2,9)
    return o
def bayonne():
    M=PALE; o=Br('bayonne','Bayonne Bridge',['913','nj2'],(10003.88,16545.86),(.30286,.95303),[913],(-300,250),(-21,21)); V=(-11.,11.4)
    c=-29.; up=o.curve(V,lambda s:100.6-26.5*((s-c)/165)**2,(-185,-20),2); lo=o.curve(V,lambda s:86-(s-c)**2*.0012,(-150,-60),2)
    from scipy.optimize import minimize_scalar; c=float(np.clip(minimize_scalar(lambda x:-float(up(x)),bounds=(-60,0),method='bounded').x,-36,-24)); print('  bayonne crown at',round(c,1))
    h=252.; f=lambda s:up(c-abs(s-c)); foot=8.; q=lambda s:np.interp(abs(s-c),[0,130,h],[float(lo(c-.1)),float(lo(c-130)),foot])
    n=40; S=c+np.linspace(-h,h,n+1); x=np.abs(S-c); zt=float(up(c)); T=np.where(x<160,f(S),np.interp(x,[160,h],[float(up(c-160)),44.])); g=np.polyfit([0,60,130,h],[float(lo(c)) if abs(c+60)>90 else float(lo(c-30)),float(lo(c-60)),float(lo(c-130)),foot],3); B=np.polyval(g,x)
    o.frame(V,S,T,B,M,ch=(1.2,1.3),post=(.7,.7),dg=(.65,.6),zmin=75,need=.6)
    d=o.deck(S); u=T>d+8; o.lace(*V,S[u],T[u],M,.45); u=B>d+8; o.lace(*V,S[u],B[u],M,.4); k=np.flatnonzero(B<d-5); [o.lace(*V,S[g_],B[g_],M,.45) for g_ in (k[S[k]<c],k[S[k]>c])]
    for s,t,b,z in zip(S,T,B,d):
        for v in V:
            if b>z+1: o.bar((s,v,z),(s,v,b),.09,CABLE)
            elif t<z-2: o.beam((s,v,t),(s,v,z-1.5),.8,.8,M)
        if t<z-2: o.sway(*V,s,t,z-2,M,1)
    o.slab(c-h-12,c+h+12,-13.5,14,-2.6,-.3,M,12.6)
    for sg in (-1,1):
        t=c+sg*(h+1); z=float(o.deck(t))
        for v in V:
            o.pier(t,v-5,v+5,-4,9,8,STONE,.8)
            for a in (4,14): o.beam((t+sg*a,v,8),(t+sg*a,v,z-2.5),1.1,1.1,M)
            Z=np.linspace(9,z-3,5)
            for p,r in zip(Z,Z[1:]): o.beam((t+sg*4,v,p),(t+sg*14,v,r),.4,.4,M); o.beam((t+sg*14,v,p),(t+sg*4,v,r),.4,.4,M); o.beam((t+sg*4,v,r),(t+sg*14,v,r),.4,.4,M)
        for a in (4,14): o.sway(*V,t+sg*a,10,z-3,M,2,.2)
    o.keep=lambda s,v,z:(s<c-h-20)|(s>c+h+20); return o
def outerbridge():
    M=GRAY; o=Br('outerbridge','Outerbridge Crossing',['955','nj3'],(1011.94,3522.1),(-.99813,-.0612),[955],(-318,322),(-14,14),zd=([-318,-200,-104,2,107,204,322],[42,45,46.8,47.4,46.8,45,42])); V=(-6.8,6.8)
    c=1.9; h=np.r_[2.5,14,24,34.6,46.6,58,69.6,81.1,92.5,103.7,115.4,126.7,138.1,149.6,161.1,172.6,184,195.4,206.8,218.2,229.6,241.1,252.6,264,275.3,286.7,298.4,309]; S=np.r_[c-h[::-1],c+h]; T=o.tops(V,S,48,.5); T=(T+T[::-1])/2; T[0]=T[-1]=float(o.deck(S[0]))-.5
    d=o.deck(S); B=d-1.8; o.frame(V,S,T,B,M,ch=(.8,.9),post=(.6,.55),dg=(.6,.5),zmin=49); u=T>d+5; o.lace(*V,S[u],T[u],M,.35)
    for s,t,z in zip(S,T,d):
        if t-z>12: o.sway(*V,s,z+6.5,t,M)
    o.slab(S[0],S[-1],-7.6,7.6,-2.2,-.3,M,12)
    for x in (103.7,218.2,309):
        for sg in (-1,1):
            z=float(o.deck(c+sg*x))-2.4
            for v in (-6.8,6.8): o.pier(c+sg*x,v-2.4,v+2.4,-4,z-1,3.4,CONC,.7)
            o.ext(box(-7.5,z-7,7.5,z-1).difference(arch(0,4.4,z-8,z-7,z-2.6)),-2.4,2.4,CONC,cs=c+sg*x)
    o.keep=lambda s,v,z:(s<-315)|(s>319); return o
def gilhodges():
    M=PALE; o=Br('gilhodges','Marine Parkway–Gil Hodges Memorial Bridge',['108'],(31762.88,8917.72),(-.42013,.90747),[108],(-286,268),(-14,14)); V=(-8.5,8.6)
    for a,b,n in ((-281.,-107.,15),(-92.,71.,14),(88.,262.,15)):
        S=np.linspace(a,b,n+1); T=o.tops(V,S,24,.5); d=o.deck(S); T[0]=d[0] if a<-200 else T[1]-1.2; T[-1]=d[-1] if b>200 else T[-2]-1.2; o.frame(V,S,T,d-1.4,M,zmin=26,dg=(.4,.4)); u=T>d+6; o.lace(*V,S[u],T[u],M,.35); o.slab(a,b,-8.6,8.7,-1.9,-.3,M,12)
    for s0,s1 in ((-92.5,-107.),(71.5,87.)):
        sg=np.sign(s1-s0); f=lambda z,s1=s1,sg=sg:s1-sg*max(0,(z-20))**1.6*.0022*3; w=abs(s1-s0); zh=56.; a=np.linspace(0,np.pi/2,9); W=abs(f(zh)-s0); H=Polygon([(s0,zh),(s0,69),*[(s0+sg*W*(.35+.65*np.sin(t)),62+7*np.cos(t)) for t in a],(s0+sg*W,zh)]).buffer(0)
        o.tower(s0,s1,V,18,69,zh,M,4,f,1.3,H); o.block(min(s0,s1)-1.5,max(s0,s1)+1.5,-11,11,-4,6,STONE,.5)
        for v in V: o.block(min(s0,s1),max(s0,s1),v-1.8,v+1.8,6,18,STONE2,.4)
    for s in (-284,265): o.block(s-2,s+2,-9.5,9.5,-3,float(o.deck(s))-2,STONE,.3)
    return o
def arthurkill():
    M=GRAY; o=Br('arthurkill','Arthur Kill Vertical Lift Bridge',['819','nj1'],(5457.83,16043.35),(-.9212,.3891),[819],(-128,112),(-18,18),zd=([-120,100],[8,8])); V=(-4.4,4.2)
    S=np.linspace(-98.5,74.5,15); T=o.tops(V,S,46,.5); T=(T+T[::-1])/2; o.frame(V,S,T,np.full(15,43.),M,ch=(.8,.9),dg=(.55,.5),zmin=49); o.lace(*V,S,T,M); o.lace(*V,S,np.full(15,43.),M); o.slab(-98,74,-3.6,3.6,34.2,34.8,M,20)   # the lift span is parked in the raised position, as it was when the laser flew
    for s0,s1 in ((-98.7,-108.5),(75.,85.5)): o.tower(s0,s1,V,9,66,58,M,5,None,1.); a,b=sorted((s0,s1)); o.block(a-2,b+2,-8.4,8.4,-4,9,STONE,.4)
    o.keep=lambda s,v,z:((s<-113)|(s>91))&(z<9.5); return o
def henryhudson():
    M=BLUE; o=Br('henryhudson','Henry Hudson Bridge',['313','329'],(28588.5,42702.12),(-.75402,-.65686),[313,329],(-172,140),(-17,17)); V=(-8.,7.8); c=-17.5
    up=o.curve(V,lambda s:49-37*((s-c)/122)**2,(-138,104),4,2.); lo=o.curve(V,lambda s:44.6-37*((s-c)/122)**2,(-138,104),4,2.); S=np.linspace(-140,105,41); a,b=up(S),lo(S)
    for v in V: o.side(Polygon([*zip(S,a),*zip(S[::-1],b[::-1])]).buffer(0),v-.9,v+.9,M)
    Zc=(a+b)/2; o.lace(*V,S[::2],Zc[::2],M,.5); d=lambda s:float(o.deck(s)); L=46.2
    X=np.r_[np.arange(0,7),-np.arange(1,14)]*0
    for s in c+4.6+9.2*np.arange(-13,13):
        z=float(up(s)) if -140<s<105 else 12.
        if z<44:
            for v in V: o.beam((s,v,z-.4),(s,v,L),.8,.9,M)
            if L-z>9: o.sway(*V,s,z+1,L-1,M,None,.14)
    o.slab(-168,136,-9.3,9.3,-7.4,-6.2,M,9); o.slab(-168,136,-9.3,9.3,-1.5,-.3,M,9); S2=np.arange(-168,137,9.2)
    for v in V:
        for s,t in zip(S2,S2[1:]): o.beam((s,v,d(s)-6.4),(s,v,d(s)-1),.4,.4,M)
    for g in ((-159,-149),(112,122)):
        for v in V:
            for s in g: o.beam((s,v,11),(s,v,46),1.3,1.3,M)
            Z=np.linspace(12,45,5)
            for p,q in zip(Z,Z[1:]): o.beam((g[0],v,p),(g[1],v,q),.35,.35,M); o.beam((g[1],v,p),(g[0],v,q),.35,.35,M); o.beam((g[0],v,q),(g[1],v,q),.4,.4,M)
        for s in g: o.sway(*V,s,13,45,M,2)
        o.block(min(g)-3,max(g)+(12 if g[0]<0 else 3),-12,12,2,11.5,STONE,.4) if g[0]<0 else o.block(min(g)-9,max(g)+3,-12,12,2,11.5,STONE,.4)
    return o
def kosciuszko():
    c=np.array([28010.4,25966.9]); u=np.array([.6631,.7486]); o=Br('kosciuszko','Kosciuszko Bridge',['1910'],c-7.6*u,u,[1910],(-135,185),(-3,66),vd=(4,26)); M=PALE
    for v0,v1 in ((-.2,29.9),(35.3,62.7)):   # the second span opened in 2019, after the scan, so it repeats the first
        for v in (v0,v1):
            for z0,z1,w,l in ((-3,8,3.,4.5),(8,30,1.6,2.9),(30,93,1.35,2.6)): o.block(-l,l,v-w,v+w,z0,z1,CONC,.1)
            for k in range(14):
                z=61+2.05*k
                for s in (19+10.5*k,-(19+8*k)): o.bar((np.sign(s)*2.4,v,z),(s,v,float(o.deck(s))-.6),.11,CABLE)
        for z,h in ((24,3.2),): o.beam((0,v0,z),(0,v1,z),3.6,h,CONC)
        for v in (v0,v1): o.slab(-133,183,v-.7,v+.7,-2.2,.9,M,10)
        o.slab(-133,183,v0+.7,v1-.7,-1.6,-.3,M,10); S=np.arange(-130,181,10.)
        for s in S: o.beam((s,v0,float(o.deck(s))-1.6),(s,v1,float(o.deck(s))-1.6),1.6,.5,M)
        for s in (-60,-128,95,180):
            for v in (v0+3,v1-3): o.block(s-1.4,s+1.4,v-1.6,v+1.6,2,float(o.deck(s))-2.2,CONC,0)
            o.beam((s,v0+1,float(o.deck(s))-3),(s,v1-1,float(o.deck(s))-3),2.6,1.8,CONC)
    o.keep=lambda s,v,z:((s<-140)|(s>190))&(z<o.deck(s)+1)&(v>-6)&(v<32); return o    # the old bridge beside it came down in October 2017, after the scan
def goethals():
    A=np.array([.834,-.551]); o=Br('goethals','Goethals Bridge',['911','915','nj1','nj4'],(5457.6,15747.5),A,[911],(-390,112),(-68,14),zd=([-390,-287,-240,-143,-60,0,108],[40.6,43.7,45.2,46.6,45.2,43.7,40.4])); D_=[]
    for i in (911,915):
        ox,oy,st,Z=dk[i][2]; X=np.arange(-140,112,10.); vv=-9 if i==911 else -45; q=o.xy(X,vv); a=np.clip(np.rint((q[:,0]-ox)/st).astype(int),0,Z.shape[1]-1); b=np.clip(np.rint((q[:,1]-oy)/st).astype(int),0,Z.shape[0]-1); D_.append((X,Z[b,a]))
    X,Y=D_[1]; k=np.isfinite(Y); X,Y=X[k],Y[k]; mid=-143.5; print('  goethals road',list(zip(X.astype(int)[::4],Y.round(1)[::4]))); o.deck=lambda s,v=0:np.broadcast_to(np.interp(np.where(np.asarray(s)<mid,2*mid-np.asarray(s,float),s),X,Y),np.broadcast_shapes(np.shape(s),np.shape(v)))+0.
    for va,vb in ((-22.8,-.9),(-56.2,-36.4)):
        for t,main in ((-3,-1),(-284,1)):
            for v,sg in ((va,-1),(vb,1)):
                for z0,z1 in ((5,38),(38,83)): o.beam((t,v+sg*(-1.3+2.6*(z0-5)/78),z0),(t,v+sg*(-1.3+2.6*(z1-5)/78),z1),2.6,6.2 if z0<30 else 5.4,CONC)
                for k in range(9):
                    z=63+2.1*k; x=v+sg*(-1.3+2.6*(z-5)/78)
                    for s in (t+main*(13+12.1*k),t-main*(13+10.4*k)): o.bar((t,x,z),(s,v+sg*.2,float(o.deck(s))-.4),.12,CABLE)
            o.beam((t,va,float(o.deck(t))-4.4),(t,vb,float(o.deck(t))-4.4),4.4,2.6,CONC); o.block(t-9,t+9,va-3,vb+3,-3,5.5,STONE2,.4)
        for v in (va+1.3,vb-1.3): o.slab(-385,108,v-.35,v+.35,-2.3,-.3,GRAY,12)
        o.slab(-385,108,va+1.3,vb-1.3,-.9,-.3,CONC,12)
        for s in np.arange(-384,109,12.): o.beam((s,va,float(o.deck(s))-1.7),(s,vb,float(o.deck(s))-1.7),.6,1.4,GRAY)
        for s in (108,-395):
            for v in (va+3,vb-3): o.block(s-1.6,s+1.6,v-1.7,v+1.7,3,float(o.deck(s))-2.4,CONC,0)
            o.beam((s,va+1,float(o.deck(s))-3.2),(s,vb-1,float(o.deck(s))-3.2),3,2,CONC)
    o.keep=lambda s,v,z:((s<-400)|(s>112))&(z<33); return o
# ---- drawbridges and arches on the Harlem River and nearby
def broadway():
    M=TAN; o=Br('broadway','Broadway Bridge',['354','440'],(29510.69,42233.21),(.69722,.71686),[440,354],(-74,74),(-16,16)); V=(-12.4,12.6); d=float(o.deck(0))
    for sg in (-1,1):
        s0=sg*40.3; f=lambda z,sg=sg:sg*np.interp(z,[8,23,36,47,57],[62,58.6,54.6,52.3,51.4]); a=np.linspace(0,np.pi/2,9); H=Polygon([(s0,57),(s0,68.4),*[(sg*(43+8.4*np.sin(t)),58.4+10*np.cos(t)) for t in a],(sg*51.4,57)]).buffer(0)
        o.tower(s0,s0,V,9,68.4,57,M,4,f,1.4,H)
        for v in V: o.block(min(s0-1,s0+1)-3*(sg<0)-1,max(s0-1,s0+1)+1,v-2.6,v+2.6,-4,8,STONE,.4)
    S=np.linspace(-40,40,11)
    o.frame((-8.4,8.6),S,np.full(11,22.6),np.full(11,d-1),M,ch=(.8,1.),dg=(.5,.5),need=2); o.lace(-8.4,8.6,S,np.full(11,22.6),M,.4)
    o.keep=lambda s,v,z:((z<d+3)&(z>d-3))|(abs(s)>66); return o
def rfklift():
    M=GRAY; o=Br('rfklift','Robert F. Kennedy Bridge, Harlem River lift span',['457'],(28081.2,34114.43),(-.87471,.48464),[457],(-131,100),(-19,20)); V=(-11.2,11.8)
    for a,b,n in ((-128.,-58.,5),(-49.,45.5,6),(54.,94.,3)):
        S=np.linspace(a,b,2*n+1); T=o.tops(V,S,22,.4); d=o.deck(S); o.frame(V,S,np.maximum(T,d+1),d-1.2,M,zmin=24,dg=(.45,.45)); o.slab(a,b,*V,-1.8,-.3,M,12); u=T>d+7; o.lace(*V,S[u],T[u],M,.35)
    for a,b in ((-57.5,-49.3),(45.7,53.7)):
        m=(a+b)/2; h=(b-a)/2
        for lo,hi in ((-14.8,-9.),(9.6,15.7)):
            for s in (a,b):
                for v in (lo,hi): o.beam((s,v,18),(s,v,58),.9,.9,M)
                Z=np.linspace(19,49,6)
                for p,q in zip(Z,Z[1:]): o.bar((s,lo,p),(s,hi,q),.17,M); o.bar((s,hi,p),(s,lo,q),.17,M); o.beam((s,lo,q),(s,hi,q),.4,.4,M)
            for v in (lo,hi):
                for p,q in zip(Z,Z[1:]): o.bar((a,v,p),(b,v,q),.17,M); o.bar((b,v,p),(a,v,q),.17,M)
            o.block(m-h,m+h,lo+1.4,hi-.6,62.5,67.5,M,.3); o.pier(m,lo-1,hi+1,-4,18,h+2.4,STONE,2.2)
        o.ext(box(-14.8,49,15.7,62.5),-h,h,M,cs=m); o.ext(box(-9.4,40,9.9,49).difference(arch(.3,8.6,39,40.4,48.4)),-h+.3,h-.3,M,cs=m)
    return o
def roosevelt():
    M=RUST; o=Br('roosevelt','Roosevelt Island Bridge',['445'],(26596.52,30001.35),(-.82744,.56156),[445],(-76,84),(-11,11)); V=(-6.2,6.)
    S=np.linspace(-61,68.5,11); T=o.tops(V,S,20,.4); d=o.deck(S); o.frame(V,S,T,d-1.2,M,zmin=20); o.lace(*V,S,T,M,.35); o.slab(-61,68.5,-6.4,6.2,-1.8,-.3,M,12)
    for s0,s1 in ((-61.6,-71.8),(69.,80.)):
        sg=np.sign(s1-s0); w=abs(s1-s0); a=np.linspace(0,np.pi/2,9); H=Polygon([(s0,42),(s0,51.5),*[(s0+sg*w*(.35+.65*np.sin(t)),43+8.5*np.cos(t)) for t in a],(s1,42)]).buffer(0); o.tower(s0,s1,V,12,51.5,42,M,3,None,1.1,H); p,q=sorted((s0,s1)); o.block(p-1,q+1,-7.6,7.4,-4,11.5,STONE,.4)
    return o
def swing(key,name,ks,c,a,dks,A,V,S,mat,zmin,cab=None,pier=8.):
    o=Br(key,name,ks,c,a,dks,A,(V[0]-5,V[1]+5)); S=np.array(S,float); T=o.tops(V,S,zmin,.35); d=o.deck(S); T=np.maximum(T,d+.6); o.frame(V,S,T,d-1.1,mat,ch=(.7,.75),post=(.5,.45),dg=(.4,.4),zmin=zmin+.5); u=T>d+5.5; o.lace(*V,S[u],T[u],mat,.32); o.slab(S[0],S[-1],*V,-1.7,-.3,mat,12)
    th=np.linspace(0,2*np.pi,25); X=Polygon(np.c_[pier*np.cos(th),pier*np.sin(th)]); r=np.array(X.exterior.coords); m=(S[0]+S[-1])/2; z1=float(o.deck(m))-1.9
    if pier:
        for p,q in zip(r,r[1:]): o.quad(o.P(m+p[0],p[1],-4),o.P(m+q[0],q[1],-4),o.P(m+q[0],q[1],z1),o.P(m+p[0],p[1],z1),STONE); o.T.append((o.P(m,0,z1),o.P(m+p[0],p[1],z1),o.P(m+q[0],q[1],z1),STONE))
        o.block(m-pier-3.5,m+pier+3.5,V[0]-4,V[1]+4,-4,2.8,WOOD,0); o.low=(m,abs(S[-1]-S[0])/2+26)   # the timber fender around the pivot pier, and a pier at each end
        for s in (S[0]-2.2,S[-1]+2.2): o.block(s-1.8,s+1.8,V[0]-1.5,V[1]+1.5,-4,float(o.deck(s))-1.6,STONE,.3)
    return o
def macombs(): 
    o=swing('macombs','Macombs Dam Bridge',['441'],(27615.29,37181.35),(-.99463,-.10349),[441],(-44,69),(-6.5,6.7),12.3+np.array([-51.5,-44.5,-37.5,-30.6,-23.3,-17.2,-10.9,-4.3,4.3,10.9,17.2,23.3,30.6,37.5,44.5,51.5]),TAN,17,None,8.5); return o
def macombswest(): return swing('macombswest','Macombs Dam Bridge, west span',['441'],(27759.85,37196.01),(-.99563,-.09343),[441],(-31,31),(-6.8,6.9),steps(-27,27,7.7),TAN,14.5,None,0)
def willis(): return swing('willis','Willis Avenue Bridge',['447'],(28012.3,34442.86),(-.83437,-.55121),[447],(-54,53),(-11.4,11.4),[-49,-43,-36,-29,-22.5,-15.8,-9.3,-3.7,3.2,8.5,15,21.7,28.4,35,42,48.5],PALE,14,None,8)
def h145(): return swing('h145','145th Street Bridge',['316'],(27665,36225.47),(-.99949,-.03195),[316],(-46,46),(-8.6,8.4),[-41,-32,-25,-18,-11,-3.6,3.6,10.5,17.5,24.5,32,41],PALE,14,None,7)
def third(): return swing('third','Third Avenue Bridge',['350'],(27715.06,34899.02),(-.86773,-.49703),[350],(-52,51),(-9.9,9.9),[-47.5,-38,-29,-20,-12.5,-5.5,5.5,12.5,20,29,38,47.5],GREEN,14,None,7)
def university(): return swing('university','University Heights Bridge',['323'],(29199.95,41030.54),(-.87631,.48175),[323],(-39,38),(-7.8,7.8),[-34,-27.5,-21.3,-15.5,-9.5,-3.6,3.6,9.5,15.5,21.5,27.5,34],GREEN,13.5,None,6.5)
def parkave():
    M=GRAY; o=Br('parkave','Park Avenue Bridge',['383'],(27641.53,35299.96),(-.89092,-.45417),[383],(-72,72),(-16,16)); 
    for V in ((-12.2,-1.8),(1.8,12.2)):
        S=np.linspace(-52.4,52,11); T=o.tops(V,S,19,.5); d=o.deck(S); o.frame(V,S,T,np.maximum(d-1,12.5),M,zmin=16.5); o.lace(*V,S,T,M,.35); o.slab(-52,52,*V,-1.9,-.3,M,12)
    for s0,s1 in ((-52.6,-65.9),(52.2,65.4)):
        o.tower(s0,s1,(-12.2,0,12.2),10,67,59.5,M,7,None,1.)
        for v in (-12.2,0,12.2): p,q=sorted((s0,s1)); o.block(p-1.5,q+1.5,v-2.4,v+2.4,-4,8.6,STONE,.4)
    return o
def wards():
    M=SKY; o=Br('wards','Wards Island Bridge',['310'],(27314.85,32520.7),(-.85792,.51378),[],(-128,120),(-6,6),zd=([-125,-100,-75,-50,-25,0,25,50,75,100,118],[15.8,17.6,19.3,20.6,21.6,22.1,22.1,21.4,20.4,18.8,17.4]))
    w=(abs(o.v)<2.5)&(o.z<25)&(o.z>12); X=np.arange(-125,119,8.); Y=np.array([np.percentile(o.z[w&(abs(o.s-x)<4)],60) if (w&(abs(o.s-x)<4)).sum()>8 else np.nan for x in X]); g=np.isfinite(Y); q=np.polyfit(X[g],Y[g],4)
    for _ in range(4): r=Y-np.polyval(q,X); k=g&(abs(r)<.8); q=np.polyfit(X[k],Y[k],4)
    o.deck=lambda s,v=0:np.broadcast_to(np.polyval(q,s),np.broadcast_shapes(np.shape(s),np.shape(v)))+0.
    o.slab(-125,118,-2.6,2.6,-.6,0,CONC,6)
    for v in (-2.6,2.6): o.slab(-125,118,v-.2,v+.2,-1.7,-.1,GREEN,6); o.slab(-125,118,v-.05,v+.05,1.1,1.2,GREEN,6); [o.bar((s,v,float(o.deck(s))),(s,v,float(o.deck(s))+1.2),.05,GREEN,2) for s in np.arange(-124,118,2.)]
    for a,b in ((-53,-47.7),(46.5,51.6)):
        for v in (-3.3,3.3): o.block(a,b,v-.9,v+.9,17,52,M,0)
        o.block(a,b,-4.2,4.2,50,57,M,0); o.block(a-1.4,b+1.4,-4.6,4.6,-4,4.6,STONE,.4); o.ext(box(-3.8,4.6,3.8,17.4).difference(box(-1.9,4.5,1.9,15)),a+.4,b-.4,CONC,ws=lambda z:1)
    for s in (-83,84): o.block(s-1,s+1,-2.4,2.4,1,float(o.deck(s))-1.6,CONC,.1)
    return o
def highbridge():
    M=GRAY; a=np.array([-.9939,.1102]); n=np.array([-a[1],a[0]]); o=Br('highbridge','High Bridge',['393'],np.array([28011,38747.])+.6*n,a-.0075*n,[393],(-150,200),(-8,8))
    lo=o.curve((-2.5,2.5,0),lambda s:32-22*((s-127.5)/66)**2,(62,192),4,2.5); S=np.linspace(63,192,31); a=lo(S)
    for v in (-3.,-1.,1.,3.): o.side(Polygon([*zip(S,a+.9),*zip(S[::-1],(a-.9)[::-1])]).buffer(0),v-.3,v+.3,M)
    d=o.deck(S); o.slab(60,195,-3.6,3.6,-4.4,-.3,M,10)
    for s,z,t in zip(S[::2],a[::2],d[::2]):
        if t-z>5.5: [o.beam((s,v,z),(s,v,t-4.2),.35,.35,M) for v in (-3.,-1.,1.,3.)]
    o.lace(-3.,3.,S[::2],a[::2],M,.3); P=[-155,-137.6,-120.4,-103.4,-86,-68.4,-50.6,-31.6,-2,26.6,57]; H=[1.7,1.7,1.7,1.7,1.7,1.8,1.9,3.3,2.5,2.5,4.2]; f=box(P[0],2,61.2,36.9)   # the stone arches the bridge opened with in 1848
    for i in range(len(P)-1):
        l,r=P[i]+H[i],P[i+1]-H[i+1]; w=(r-l)/2; f=f.difference(arch((l+r)/2,w,0,30.6-w,30.6))
    o.side(f,-3.8,3.8,STONE); o.side(box(P[0],32.1,61.2,32.7),-4.4,4.4,STONE2)
    for p,h in zip(P[-4:],H[-4:]): o.block(p-h-.8,p+h+.8,-5,5,0,20,STONE,.6)
    return o
def washington():
    M=GRAY; o=Br('washington','Washington Bridge',['387'],(28336,39114),(-.8548,.5189),[387],(20,360),(-24,24),vd=(-8,8)); V=np.linspace(-11.5,11.5,6)
    for a,b in ((34,181),(194,341)):
        m=(a+b)/2; h=(b-a)/2; S=np.linspace(a,b,31); d=o.deck(S); top=float(o.deck(m))-3.4; t=np.abs(S-m)/h; up=top-(top-23)*t**2; lo=up-4
        for v in V: o.side(Polygon([*zip(S,up),*zip(S[::-1],lo[::-1])]).buffer(0),v-.35,v+.35,M)
        o.lace(V[0],V[-1],S[::3],(up+lo)[::3]/2,M,.4)
        for s,z,q in zip(S[1::2],up[1::2],d[1::2]):
            if q-z>4: [o.beam((s,v,z-.2),(s,v,q-1.4),.4,.4,M) for v in V]; o.beam((s,V[0],q-1.8),(s,V[-1],q-1.8),.5,.7,M)
        o.slab(a-3,b+3,-12.4,12.4,-1.5,-.3,M,10)
    for s,w in ((27,7),(187.5,6.4),(348,7)): o.block(s-w,s+w,-14.5,14.5,1,float(o.deck(s))-1.6,STONE,1.3)
    return o
ALL2=[queensboro,hellgate,bayonne,outerbridge,gilhodges,arthurkill,henryhudson,kosciuszko,goethals,broadway,rfklift,roosevelt,macombs,macombswest,willis,h145,third,university,parkave,wards,highbridge,washington]
def drop(o,p):   # which laser points this bridge replaces
    s=(p[:,:2]-o.m)@o.c; v=(p[:,:2]-o.m)@o.n; z=p[:,2]; k=getattr(o,'keep',None)
    if o.key=='kosciuszko': return ~k(s,v,z)&(abs(s)<700)&(v>-60)&(v<110)
    if o.key=='goethals': return ~k(s,v,z)&(abs(v+28)<75)&(abs(s)<900)
    r=(s>o.A[0])&(s<o.A[1])&(v>o.W[0])&(v<o.W[1])
    if hasattr(o,'low'): r|=(abs(s-o.low[0])<o.low[1])&(abs(v)<60)&(z<8)
    return r&~k(s,v,z) if k else r
