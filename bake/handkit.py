"""Kit for drawing one real building by hand: its outline, measured roof levels and height come from the city's files, and walls, gables, towers and trim are added from photographs.
Local coordinates are meters from the middle of the building, x along its long side (outputs of tlist.py), and heights are above its base. Sides are 'n','s','e','w' in that turned frame."""
import sys; sys.path.insert(0,'bake'); import json,os,pickle,re,numpy as np,shapely as sh,solids as so,osmparts as op
from tall import Styles,shade
SRC='work/shapes/hand_src.pkl'; ROOFK=58; FIRST=160      # rows 0-159 of site/walls.js belong to tall.py
TAR,SLATE,COPPER,BRONZE,WHITE,MARBLE,STONE,CREAM,BROWN,DARK,STEEL=58,17,9,11,3,4,7,4,13,31,8
# numbers used in the drawings, and the paint in shaders.js each stands for: brick, buff brick, red tile, copper, brownstone, slate
PAINTS={-1:5,1:28,2:30,5:27,9:1,12:29,16:26,17:26}
def frame(g):
    R=sh.minimum_rotated_rectangle(g); q=np.asarray(R.exterior.coords); e=q[1]-q[0],q[2]-q[1]; u=max(e,key=lambda x:np.hypot(*x)); u=u/np.hypot(*u); u=u if u[0]>0 else -u; return np.asarray(R.centroid.coords[0]),u
def source(I,bt,fp):
    "the building as it was before anything here touched it, read once from the finished map and kept"
    import reshape as rs
    D=pickle.load(open(SRC,'rb')) if os.path.exists(SRC) else {}; by={}
    for i in I:
        if i not in D: by.setdefault(tuple(map(int,bt[i])),[]).append(i)
    for (ti,tj),L in by.items():
        S,_=rs.read(f'site/t/{ti}-{tj}.bin'); here=np.flatnonzero((bt[:,0]==ti)&(bt[:,1]==tj)); nr=S['nr'][0].ravel(); r=np.r_[0,np.cumsum(nr)]; rn=S['rn'][0].ravel()&65535; v=np.r_[0,np.cumsum(rn)]; V=S['v'][0].reshape(-1,2); Z=S['rz'][0].ravel()&65535; K=S['rk'][0].ravel(); o=np.array([(ti+.5)*500,(tj+.5)*500])
        mi=(S['mi'][0].ravel()&65535 if 'mi' in S else S['mi2'][0].astype(int) if 'mi2' in S else np.zeros(0,int)).reshape(-1,2); ms=np.r_[0,np.cumsum(mi[:,1])]; mv=S['mv'][0].reshape(-1,3) if 'mv' in S else None
        for i in L:
            j=int(here.searchsorted(i)); P=[]
            for k in range(r[j],r[j+1]):
                X=V[v[k]:v[k+1]]/50+o
                if len(X)<3: continue
                if K[k]&16 and P: P[-1][2].append(X)
                else: P.append([X,Z[k]/100,[]])
            M=[mv[a:a+c] for (b,c),a in zip(mi,ms) if b==j]; M=np.concatenate(M) if M else np.zeros((0,3)); T=np.c_[M[:,:2]/50+o,(M[:,2].astype(int)&65535)/100].reshape(-1,3,3)
            D[i]=dict(base=float(S['base'][0].ravel()[j]/20),tiers=[(sh.make_valid(sh.Polygon(X,[h for h in H if len(h)>2])),z) for X,z,H in P],mesh=T,mat=int(S['mat'][0][j]))
    if by: pickle.dump(D,open(SRC,'wb'))
    return D
class Hand:
    def __init__(s,i,fp,src,st):
        s.i=i; s.c,s.u=frame(fp[i]); s.v=np.array([-s.u[1],s.u[0]]); s.base=src['base']; s.src=src; s.st=st; s.T={}; s.g=s.loc(max(sh.get_parts(fp[i]),key=lambda p:p.area)); s.color=(.6,.5,.4); s.trim=STONE; s.roofk=TAR
        s.tiers=[(s.loc(g),z) for g,z in src['tiers']]
    def loc(s,g): return sh.transform(g,lambda X:(X-s.c)@np.c_[s.u,s.v])
    def at(s,x,y): return s.c+s.u*x+s.v*y
    def add(s,t,k):
        t=np.asarray(t,float).reshape(-1,3,3)
        k=PAINTS.get(k,k)
        if len(t): s.T.setdefault(k,[]).append(t)
    def put(s,t,k):
        "triangles given in local coordinates and heights"
        X=np.asarray(t,float).reshape(-1,3); s.add(np.c_[s.c+X[:,:1]*s.u+X[:,1:2]*s.v,X[:,2]+s.base],k)
    def wall(s,color,between=None,bay=3.6,win=(.6,.6),panes=2,fh=4.3,gr=1.5,shape=None,band=None,every=1,brick=True,glass=0,scatter=0):
        mute=lambda c:None if c is None else [round(.84*x+.16*(.35*c[0]+.45*c[1]+.2*c[2]),3) for x in c]     # photographs overstate the reds
        color,between,band=mute(color),mute(between),mute(band); w=dict(color=color,between=between or color,bay_m=bay,win_w=win[0],win_h=win[1],panes=panes,material='brick' if brick else 'stone',arched=shape=='arch',rounded=shape=='round');
        if band: w.update(band=band,band_every=every)
        return s.st.add(w,fh,gr)
    def poly(s,P): return P if hasattr(P,'geom_type') else sh.box(*P)
    def mass(s,P,z1,k,z0=None,cap=None,clip=True):
        "walls of one piece, each wall two triangles as wide and high as the wall itself: the page measures them to space the windows"
        g=s.poly(P); g=g&s.g if clip else g
        for p in sh.get_parts(g):
            if p.geom_type!='Polygon' or p.area<2: continue
            p=sh.geometry.polygon.orient(sh.simplify(p,.35)); lo=-1.5 if z0 is None else z0
            for r in (p.exterior,*p.interiors):
                X=np.asarray(r.coords)
                for a,b in zip(X,X[1:]):
                    d=b-a; l=np.hypot(*d)
                    if l<.05: continue
                    q=k(np.array([d[1],-d[0]])/l) if callable(k) else k; s.put([[[*a,lo],[*b,lo],[*b,z1]],[[*a,lo],[*b,z1],[*a,z1]]],q)
            s.put(op.up(p,z1),TAR if cap is None else cap)
    def tall(s,color,bay=5.,lo=1.5,point=True):
        "a wall with one row of tall windows from 'lo' up, the way the page draws houses of worship"
        c=[round(.84*x+.16*(.35*color[0]+.45*color[1]+.2*color[2]),3) for x in color]; r=[c+[round(bay,1)],c+[4.3],[.4,.6,round(lo,1),9 if point else 8],[0,0,0,0],[1,0,0,0]]
        if r not in s.st.rows: s.st.rows.append(r)
        return 96+FIRST+s.st.rows.index(r)
    def plain(s,color): return s.wall(color,bay=60.,win=(.001,.001),fh=60.,gr=140.,brick=False)
    def rose(s,side,t,p,z,r,spokes=8):
        "a round window with stone tracery"
        C=sh.Point(t,z).buffer(r); s.plate(side,sh.Point(t,z).buffer(r*1.17),p,s.trim,.2); s.plate(side,C,p,DARK,.1,.24)
        for i in range(spokes): a=np.pi*i/spokes; d=np.array([np.cos(a),np.sin(a)])*r; s.plate(side,sh.LineString([(t-d[0],z-d[1]),(t+d[0],z+d[1])]).buffer(.07),p,s.trim,.12,.3)
        s.plate(side,sh.Point(t,z).buffer(r*.55)-sh.Point(t,z).buffer(r*.47),p,s.trim,.12,.3); s.plate(side,sh.Point(t,z).buffer(r*.2),p,s.trim,.12,.3)
    def spire(s,x,y,r,z0,z1,k,n=8): s.spin(x,y,[(r,z0),(r*.5,z0+(z1-z0)*.5),(.06,z1)],k,n,np.pi/n)
    def pinnacles(s,x0,y0,x1,y1,z,h,r,k):
        for x in (x0,x1):
            for y in (y0,y1): s.spin(x,y,[(r,z-h*.5),(r,z+h*.35),(r*1.25,z+h*.38),(.05,z+h)],k,4,0)
    def solid(s,P,z0,z1,k):
        for p in sh.get_parts(s.poly(P)):
            if p.geom_type=='Polygon' and p.area>.02: s.put(so.prism(p,z0,z1,True),k)
    def box(s,x,y,L,W,z0,z1,k): s.solid((x-L/2,y-W/2,x+L/2,y+W/2),z0,z1,k)
    def measured(s,k,eave,stone=None,above=.6):
        "the outline to the eaves with windows, and every measured level and slope above it"
        s.mass(s.g,eave,k); stone=s.wall(s.color,win=(.01,.01)) if stone is None else stone
        for g,z in s.tiers:
            if z>eave+above:
                for p in sh.get_parts(g.buffer(-.02)):
                    if p.geom_type=='Polygon' and p.area>25: s.put(op.walls(sh.geometry.polygon.orient(sh.simplify(p,.3)),eave-.1,z),stone); s.put(op.up(sh.geometry.polygon.orient(sh.simplify(p,.3)),z),TAR)
        M=s.src['mesh']
        if len(M):
            X=M.reshape(-1,3).copy(); L=np.c_[(X[:,:2]-s.c)@np.c_[s.u,s.v],X[:,2]].reshape(-1,3,3); n=np.cross(L[:,1]-L[:,0],L[:,2]-L[:,0]); nz=abs(n[:,2])/np.maximum(np.linalg.norm(n,axis=1),1e-9); up=L[...,2].max(1)>eave+.3
            from reshape import clipz
            def above_(Q):
                O=[]
                for t in Q:
                    q=clipz(t,eave,1)
                    for j in range(1,len(q)-1): O.append([q[0],q[j],q[j+1]])
                return np.array(O).reshape(-1,3,3)
            s.put(above_(L[up&(nz>.28)]),s.roofk); s.put(above_(L[up&(nz<=.28)]),stone)
    def levels(s,k,small=None,least=12):
        "measured roof levels, each with the same wall"
        for g,z in s.tiers:
            for p in sh.get_parts(g):
                if p.geom_type=='Polygon' and p.area>least: s.mass(p,z,k if small is None or p.area>120 else small,clip=False)
    def cornice(s,P,z,out=.5,h=.6,k=None):
        for p in sh.get_parts(s.poly(P)):
            if p.geom_type=='Polygon' and p.area>4: p=sh.simplify(p,.35); r=p.buffer(out,join_style=2,mitre_limit=2)-p.buffer(-.15,join_style=2); s.solid(r,z-h,z,s.trim if k is None else k)
    def parapet(s,P,z,h=1.,w=.35,k=None):
        for p in sh.get_parts(s.poly(P)):
            if p.geom_type=='Polygon' and p.area>4: p=sh.simplify(p,.35); s.solid(p-p.buffer(-w,join_style=2),z-.1,z+h,s.trim if k is None else k)
    def crenel(s,P,z,k=None,h=1.1,step=2.,w=.4):
        P=s.poly(P); s.parapet(P,z,h*.45,w,k); X=np.asarray(sh.geometry.polygon.orient(sh.simplify(P,.3)).exterior.coords)
        for a,b in zip(X,X[1:]):
            l=np.hypot(*(b-a)); n=max(1,int(round(l/step))); d=(b-a)/l; m=np.array([-d[1],d[0]])
            for i in range(n):
                c=a+d*(i+.5)*l/n+m*w/2; q=so.box((c[0],c[1]),d,l/n*.55,w,z+h*.4,z+h); s.put(q,s.trim if k is None else k)
    def ring(s,x0,y0,x1,y1,z): return np.array([[x,y,z] for x,y in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))])
    def roof(s,x0,y0,x1,y1,z0,z1,k=None,along='x',hip=0.,over=0.):
        if along=='x' or hip: y0-=over; y1+=over
        if along=='y' or hip: x0-=over; x1+=over
        if along=='x': m=(y0+y1)/2; top=[(x0+hip,m-.05),(x1-hip,m-.05),(x1-hip,m+.05),(x0+hip,m+.05)]
        else: m=(x0+x1)/2; top=[(m-.05,y0+hip),(m+.05,y0+hip),(m+.05,y1-hip),(m-.05,y1-hip)]
        s.put(so.loft([s.ring(x0,y0,x1,y1,z0),np.array([[x,y,z1] for x,y in top])]),s.roofk if k is None else k)
    def mansard(s,x0,y0,x1,y1,z0,z1,inn=1.6,k=None): s.put(so.loft([s.ring(x0,y0,x1,y1,z0),s.ring(x0+inn,y0+inn,x1-inn,y1-inn,z1)]),s.roofk if k is None else k)
    def spin(s,x,y,prof,k,n=12,a0=0.): s.put(so.lathe((x,y),prof,n,a0),k)
    def turret(s,x,y,r,z0,z1,k=None,n=8,cone=None,ck=None):
        k=s.trim if k is None else k; s.spin(x,y,[(r,z0),(r,z1-1.2),(r*1.18,z1-.8),(r*1.18,z1)],k,n,np.pi/n)
        if cone: s.spin(x,y,[(r*1.3,z1),(r*.65,z1+cone*.45),(.05,z1+cone)],s.roofk if ck is None else ck,n if n>8 else 8,np.pi/n)
        else:
            for a in range(4): t=np.pi/4+a*np.pi/2; s.put(so.box((x+r*np.cos(t),y+r*np.sin(t)),(-np.sin(t),np.cos(t)),r*.7,.35,z1-.1,z1+.8),k)
    # things that lie on a wall: 'side' is the way the wall faces, t the place along it, p the line it stands on
    def on(s,side,t,p,o=0.): return {'s':(t,p-o),'n':(t,p+o),'w':(p-o,t),'e':(p+o,t)}[side]
    def plate(s,side,P,p,k,thick=.2,out=None):
        "an upright shape (across, up) lying on a wall"
        o=thick/2 if out is None else out; T=so.prism(sh.geometry.polygon.orient(P),-thick/2,thick/2,True).reshape(-1,3); a,z,d=T[:,0],T[:,1],T[:,2]
        if side in 'sn': Y=np.c_[a,(p-o-d) if side=='s' else (p+o+d),z]; flip=side=='n'
        else: Y=np.c_[(p-o-d) if side=='w' else (p+o+d),a,z]; flip=side=='w'
        Y=Y.reshape(-1,3,3); s.put(Y[:,::-1] if flip else Y,k)
    def slab(s,a,b,P,k,thick=.2,out=0.):
        "an upright shape (meters along the line from a to b, height) on a wall that runs any way; the wall faces right of the line"
        a,b=np.asarray(a,float),np.asarray(b,float); d=(b-a)/np.hypot(*(b-a)); m=np.array([d[1],-d[0]])
        for g in sh.get_parts(P):
            if g.geom_type!='Polygon' or g.area<.004: continue
            T=so.prism(sh.geometry.polygon.orient(g),0,thick,True).reshape(-1,3); s.put(np.c_[a+T[:,:1]*d+(out+T[:,2:])*m,T[:,1]],k)
    def arch(s,t,w,z0,z1,point=False):
        if point: h=min(w*.95,(z1-z0)*.5); a=np.linspace(0,np.pi/2,6); R=[(t+w/2*np.cos(b),z1-h+h*np.sin(b)**.8) for b in a]; L=[(t-w/2*np.sin(b),z1-h+h*np.cos(b)**.8) for b in a[1:]]; return sh.Polygon([(t-w/2,z0),(t+w/2,z0),*R,*L])
        a=np.linspace(0,np.pi,11); return sh.Polygon([(t-w/2,z0),(t+w/2,z0),*[(t+w/2*np.cos(b),z1-w/2+w/2*np.sin(b)) for b in a]])
    def window(s,side,t,p,w,z0,z1,k=DARK,point=False,flat=False,frame=None,mull=0,trim=.3):
        "one large window or door with a surround, and stone bars if it is divided"
        f=s.trim if frame is None else frame; P=sh.box(t-w/2,z0,t+w/2,z1) if flat else s.arch(t,w,z0,z1,point); s.plate(side,P.buffer(trim,join_style=2),p,f,.16); s.plate(side,P,p,k,.1,.2)
        for j in range(mull): x=t-w/2+w*(j+1)/(mull+1); s.plate(side,P&sh.box(x-.09,z0,x+.09,z1),p,f,.14,.24) if (P&sh.box(x-.09,z0,x+.09,z1)).area>.01 else None
    def door(s,side,t,p,w=2.6,h=3.6,z=0.,k=13,point=False,deep=1.,frame=None): s.plate(side,s.arch(t,w+1.8,z-1.5,z+h+1.2,point),p,s.trim if frame is None else frame,deep); s.plate(side,s.arch(t,w,z,z+h,point),p,-1 if k==9 else k,.1,deep+.03)
    def gable(s,side,t,p,w,z0,z1,k,step=0,cap=None,back=3.,thick=.5,win=None,rk=None,shoulder=0.):
        "a gable standing on the wall top, stepped or straight, with a roof running back from it"
        h=z1-z0; b=z0+shoulder
        if step:
            P=[(t-w/2,z0)];
            for j in range(step+1): x=w/2*(1-j/(step+1)); y=b+(z1-b)*(j+1)/(step+1); P=P+[(t-x,P[-1][1]),(t-x,y)]
            G=sh.Polygon(P+[(2*t-x,y) for x,y in P[::-1]])
        else: G=sh.Polygon([(t-w/2,z0),(t+w/2,z0),(t+w/2,b),(t,z1),(t-w/2,b)])
        s.plate(side,G,p,k,thick,0.)
        if cap is not None: O=G.buffer(.02)-G.buffer(-.38,join_style=2); O=O&sh.box(t-w,z0+.05,t+w,z1+1); s.plate(side,sh.union_all([g for g in sh.get_parts(O) if g.area>.05]) if O.geom_type=='Polygon' else max(sh.get_parts(O),key=lambda g:g.area),p,cap,.2,thick/2+.08)
        if win: s.window(side,t,p+(-thick/2 if side in 'sw' else thick/2),win[0],z0+win[1],z0+win[2],mull=win[3] if len(win)>3 else 0,point=len(win)>4 and win[4]=='p',flat=len(win)>4 and win[4]=='f')
        if back:
            o=(-1 if side in 'sw' else 1); q0,q1=sorted((p,p-o*back)); f=.93
            if side in 'sn': s.roof(t-w/2*f,q0,t+w/2*f,q1,b-.1,z0+h*.94,rk,along='y')
            else: s.roof(q0,t-w/2*f,q1,t+w/2*f,b-.1,z0+h*.94,rk,along='x')
    def portico(s,side,t,p,w,deep,n,z0,z1,k=None,r=.55,ped=2.6,steps=5):
        k=s.trim if k is None else k; o=-1 if side in 'sw' else 1; B=lambda a0,a1,d0,d1,za,zb,kk=k:s.solid(((a0,min(p+o*d0,p+o*d1),a1,max(p+o*d0,p+o*d1)) if side in 'sn' else (min(p+o*d0,p+o*d1),a0,max(p+o*d0,p+o*d1),a1)),za,zb,kk)
        B(t-w/2-.4,t+w/2+.4,0,deep+.4,-1.5,z0); h=z1-z0
        for j in range(n):
            a=t-w/2+r+.1+(w-2*r-.2)*j/(n-1); x,y=s.on(side,a,p,deep-r); s.spin(x,y,[(r*1.25,z0),(r*1.25,z0+.35),(r,z0+.5),(r*.97,z0+h*.4),(r*.83,z1-.7),(r*1.25,z1-.2),(r*1.25,z1)],k,12)
        B(t-w/2,t+w/2,0,deep,z1,z1+1.5); B(t-w/2-.35,t+w/2+.35,0,deep+.35,z1+1.3,z1+1.7)
        if ped: G=sh.Polygon([(t-w/2-.3,z1+1.7),(t+w/2+.3,z1+1.7),(t,z1+1.7+ped)]); s.plate(side,G,p,k,deep+.3,(deep+.3)/2)
        for j in range(steps): B(t-w/2-.2,t+w/2+.2,deep+.4+j*.35,deep+.4+(j+1)*.35,-1.5,z0*(1-(j+1)/(steps+1)))
    def pole(s,x,y,z,h=9): s.spin(x,y,[(.09,z),(.05,z+h)],STEEL,5)
    def done(s,far=(6,True),mat=None): return dict(T=[(np.concatenate(t),k) for k,t in s.T.items()],info=dict(far=far),how='drawn',mat=76+(shade(np.array(s.color,float),False) if mat is None else mat))
class Rows(Styles):
    "adds rows to site/walls.js after the towers' own"
    def __init__(s): super().__init__(.7); s.all=json.loads(re.search(r'WALLSET = (\[.*\]);',open('site/walls.js').read(),re.S)[1]); s.head=s.all[:FIRST]; assert len(s.head)==FIRST
    def add(s,w,fh,gr): return super().add(w,fh,gr)+FIRST
    def save(s):
        t=open('site/walls.js').read(); t=re.sub(r'// Written by[^\n]*','// Written by bake/tall.py (rows 0 to 159) and bake/schools3d.py (the rest). One row a wall style: color and window spacing, color between floors and floor height, window shape, bands, panes and glass.',t,count=1)
        open('site/walls.js','w').write(re.sub(r'WALLSET = \[.*\];',lambda m:'WALLSET = '+json.dumps(s.head+s.rows,separators=(',',':'))+';',t,flags=re.S))
