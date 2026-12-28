"""Court and field markings, hoops, handball walls, nets, backstops, goals and playground equipment. Reads the lists and the laser points parkscan.py gathered.
Where the 2017 scan shows a backboard, wall, backstop, goal, swing bar or play structure, it goes there. Otherwise courts and fields follow their sport's standard
layout, and playground equipment comes from OpenStreetMap or is left out. Lines are drawn in the viewer from standard dimensions. Writes site/parks.json."""
import sys; sys.path.insert(0,'bake'); import json,glob,pickle,collections,time,numpy as np,shapely as sh,planim,cover,rasterio,parkscan as ps
from scipy.spatial import cKDTree
from scipy import ndimage as nd
F2=.3048; perp=lambda n:np.array([-n[1],n[0]])
SPORT=['basketball','handball','tennis','volleyball','baseball','softball','soccer','football','multi','hockey','bocce','pickleball','cricket','netball','rugby','tabletennis','track','mat']
HOOP,WALL,TNET,VNET,STOP,SGOAL,FGOAL,DECK,ROOF,SLIDE,STEPS,CLIMB,LOW,SWING,TOT,SPRAY,TABLE,WING=range(18)
def points():
    X=[]
    for f in glob.glob('work/parks/scan*/*.npz'):
        z=np.load(f)
        if len(z['x']): X.append(np.c_[z['x'],z['y'],z['h']])
    return np.concatenate(X)
class Ground:
    def __init__(s): s.D=np.load('work/dem4.npy',mmap_mode='r')
    def __call__(s,x,y):
        x,y=np.atleast_1d(x)/4-.5,np.atleast_1d(y)/4-.5; i,j=np.floor(x).astype(int),np.floor(y).astype(int); u,v=x-i,y-j; q=lambda a,b:s.D[np.clip(b,0,11999),np.clip(a,0,11999)].astype(float)/100
        return q(i,j)*(1-u)*(1-v)+q(i+1,j)*u*(1-v)+q(i,j+1)*(1-u)*v+q(i+1,j+1)*u*v
def sides(g):
    c,u,L,W=ps.rect(g); v=perp(u); return [(c+u*L/2*s,-u*s,W) for s in(-1,1)]+[(c+v*W/2*s,-v*s,L) for s in(-1,1)],c,u,L,W
def near(c,r): i=K.query_ball_point(c,r); return X[i]
def wall(p,m,n,w):
    "the best thin upright 16-foot surface along one side: how much of the side it covers, how far in, and where it starts and ends"
    d=p[:,:2]-m; a,b=d@n,d@perp(n); q=(p[:,2]>3.3)&(p[:,2]<5.4)&(abs(a)<1.9)&(abs(b)<w/2+.6); a,b,h=a[q],b[q],p[q,2]; best=(0,)
    if len(a)<8: return best
    for o in np.arange(-1.6,1.61,.2):
        t=abs(a-o)<.32; cells=np.unique(np.floor(b[t]*2)); cover=len(cells)/(w*2); 
        if cover-.06*abs(o)>best[0] and np.percentile(h[t],90)<5.35: best=(cover-.06*abs(o),float(np.median(a[t])),float(np.percentile(b[t],2)),float(np.percentile(b[t],98)),float(np.percentile(h[t],95)),cover)
    return best
def hoop(p,m,n,w):
    d=p[:,:2]-m; a,b=d@n,d@perp(n); q=(p[:,2]>2.8)&(p[:,2]<4.25)&(a>-1.4)&(a<2.9)&(abs(b)<1.5)
    if q.sum()<4: return None
    o=np.median(a[q]); t=q&(abs(a-o)<.5); up=((abs(a-o)<1)&(abs(b)<1.5)&(p[:,2]>4.6)).sum()
    if t.sum()<4 or up>t.sum()*.6: return None
    return int(t.sum()),float(np.median(a[t])),float(np.median(b[t]))
def court(f,G):
    "gear for one court or field, and its row for the viewer"
    k=f['k']; g=f['g']; out=[]; flag=0
    if k in('baseball','softball'):
        h=ps.home(g)
        if not h: return None
        p0,n,L,cut=h; ft=90 if '90ft' in f['dim'] or (not f['dim'] and L>84) else 60; r=near(p0,15); d=r[:,:2]-p0; a,b=d@n,d@perp(n); q=(abs(b)<6)&(r[:,2]>2.4)&(r[:,2]<11); seen=0
        back=5.5
        if q.sum()>25:
            e=np.arange(-13,5.1,.25); c=[len(np.unique(np.floor(b[q&(abs(a-x)<.3)]))) for x in e]; i=int(np.argmax(c))
            if c[i]>=5:
                back=float(-e[i]); seen=1
                if back<3: p0=p0+n*(5.5-back); L-=5.5-back; back=5.5   # the outline takes in the ground behind the plate
        out.append((STOP,*(p0-n*back),n,1-seen)); return dict(k=k,c=p0+n*L*.3536,u=n,L=L*.7071,W=L*1.4142,x=ft,gear=out)
    S,c,u,L,W=sides(g); half='Half' in f['dim'] or (k=='basketball' and L<17); p=near(c,np.hypot(L,W)/2+3) if k in('basketball','handball') else None
    if k=='handball':
        T=sorted([(wall(p,*s),i) for i,s in enumerate(S)],key=lambda t:-t[0][0]) if len(p) else []; walls=[]; use=None
        for (q,i) in T:
            if q[0]>.5 and (use is None or q[0]>.62) and not(i//2!=(use if use is not None else i)//2 and q[0]<.7): walls.append((q,i)); use=i if use is None else use
        if walls:
            i=walls[0][1]; m,n,w=S[i]; q=walls[0][0]; seen=0; ln=max(4.5,min(q[3]-q[2],w+.4)); mid=(q[2]+q[3])/2; o=q[1]
        else: # no clear view: put it where another court backs onto this one, if any
            z=[sum(H.query_ball_point(s[0]-s[1]*6,5)!=[] for _ in(0,)) for s in S[:2]]; i=int(z[1]>z[0]); m,n,w=S[i]; seen=1; ln=6.1; mid=0; o=.15
        W0=m+n*o+perp(n)*mid; k2=max(1,int(np.ceil((ln-.3)/2))); 
        for j in range(k2): out.append((WALL,*(W0+perp(n)*((j+.5)/k2*ln-ln/2 if k2>1 else 0) if ln>2 else W0),n,seen))
        return dict(k=k,c=W0+n*(34*F2/2),u=-n,L=34*F2,W=min(20*F2,w-.6),x=1-seen,gear=out)
    if k=='basketball':
        T=[(hoop(p,*s),i) for i,s in enumerate(S)] if len(p) else []; T=sorted([t for t in T if t[0]],key=lambda t:-t[0][0]); ends=[0,1] if not half else None
        if half:
            i=T[0][1] if T else 2+0; use=[(i,T[0][0] if T else None)]
        else: 
            D={i:q for q,i in T}; use=[(i,D.get(i)) for i in ends]
            if not any(D.get(i) for i in ends) and D.get(2) and D.get(3): use=[(2,D[2]),(3,D[3])]
        for i,q in use:
            m,n,w=S[i]; o,b=(min(q[1],2.2),q[2]) if q else (1.2 if L>24 else .5,0.); out.append((HOOP,*(m+n*o+perp(n)*b),n,0 if q else 1))
        m,n,w=S[use[0][0]]; swap=use[0][0]>1; d=(W if swap else L); return dict(k=k,c=c,u=-n,L=d,W=(L if swap else W),x=(1 if half else 2)|(int(round(min(3.1,max(0,(np.array(out[0][1:3])-m)@n))*10))<<2),gear=out)
    if k=='tennis': n=max(1,round(W/(36*F2*1.45))) if W>20 else 1; flag=n; out=[(TNET,*(c+perp(u)*((j+.5)/n-.5)*W),u,1) for j in range(n)]
    if k=='volleyball': out=[(VNET,*c,u,1)]
    if k=='tabletennis': out=[(TABLE,*c,u,1)]
    if k in('soccer','football','rugby','multi','hockey') and L>35 or k=='soccer' and L>22:
        for s in(-1,1):
            m=c+u*L/2*s; r=near(m,7); d=r[:,:2]-m; a,b=d@u*s,d@perp(u); post=(r[:,2]>3.4)&(r[:,2]<12)&(abs(a)<4.5)&(abs(b)<4.2); tall=len(np.unique(np.round(r[post,2]*2)))>7 and post.sum()>12 and np.std(b[post])>1.1 and post.sum()<260; low=(r[:,2]>1.7)&(r[:,2]<2.75)&(abs(a)<3.2)&(abs(b)<4.1); goal=low.sum()>12 and len(np.unique(np.floor(b[low])))>=5 and ((r[:,2]>3)&(abs(b)<4)&(abs(a)<3.2)).sum()<low.sum()*.4
            if tall and k!='soccer' or tall and 'adult_football' in f['also']: out.append((FGOAL,*(m+u*s*float(np.clip(np.median(a[post]),0,4))),-u*s,0))
            elif goal and k!='football': out.append((SGOAL,*(m+u*s*float(np.clip(np.median(a[low])-.4,-2,2))),-u*s,0))
            elif k=='football' and L>70: out.append((FGOAL,*m,-u*s,1))
            elif k=='soccer' and f['surf'].startswith('Synth') and L>35: out.append((SGOAL,*m,-u*s,1))
    return dict(k=k,c=c,u=u,L=L,W=W,x=flag,gear=out)
# --- playgrounds
def comps(P,g):
    "what stands in one playground: a height map from the scan, split into separate things"
    b=g.bounds; s=.4; w,h=int((b[2]-b[0]+4)/s)+1,int((b[3]-b[1]+4)/s)+1; o=np.array(b[:2])-2; q=P[(P[:,0]>o[0])&(P[:,1]>o[1])&(P[:,0]<o[0]+w*s)&(P[:,1]<o[1]+h*s)]
    if len(q)<20: return [],1.,None
    i,j=((q[:,0]-o[0])/s).astype(int),((q[:,1]-o[1])/s).astype(int); top=np.zeros((h,w)); np.maximum.at(top,(j,i),q[:,2]); eq=q[:,2]<4.9; low=np.zeros((h,w)); np.maximum.at(low,(j[eq],i[eq]),q[eq,2]); yy,xx=np.mgrid[0:h,0:w]; cx,cy=o[0]+(xx+.5)*s,o[1]+(yy+.5)*s
    ins=sh.contains_xy(g.buffer(.4),cx,cy); can=nd.binary_dilation(top>4.9,iterations=1); 
    for t in TR.query_ball_point(np.array(g.centroid.coords[0]),np.hypot(b[2]-b[0],b[3]-b[1])/2+6): can|=(cx-TX[t,0])**2+(cy-TX[t,1])**2<(TX[t,2]*.95)**2
    for t in BT.query(g,predicate='intersects'): can|=sh.contains_xy(BG[t].buffer(.6),cx,cy)
    vg=veg(cx.ravel(),cy.ravel()).reshape(h,w); m=(low>.95)&~can&ins; lab,n=nd.label(nd.binary_closing(np.pad(m,1),np.ones((3,3)))[1:-1,1:-1]&~can,np.ones((3,3))); out=[]; free=float((ins&~can).sum()/max(ins.sum(),1))
    P2=np.c_[q[eq,:3]]; li=lab[j[eq],i[eq]]
    for t in range(1,n+1):
        r=P2[li==t]; r=r[r[:,2]>.8]; w1=(lab==t)&m; cells=int(w1.sum())
        if len(r)<10 or cells<5: continue
        green=float(vg[w1].mean())
        mr=sh.minimum_rotated_rectangle(sh.MultiPoint(r[:,:2]))
        if mr.geom_type!='Polygon': continue
        c,u,L,W=ps.rect(mr); hm=float(np.percentile(r[:,2],96)); edge=g.exterior.distance(sh.Point(c)); lab2='other'; med=float(np.median(r[:,2])); a=cells*s*s; core=float(np.percentile(abs((r[:,:2]-c)@perp(u)),80))*2
        if core<1.05 and L>2.2: lab2='swing' if 1.85<hm<3.5 and L<19 and (r[:,2]>hm-.5).mean()>.5 else 'fence'
        elif a<230 and a>=3.2 and hm>1.5 and W>1.15 and core>(2.2 if hm>4.5 else 1.25) and nd.distance_transform_edt(np.pad(lab==t,1)).max()*s>.75 and not(hm<2.15 and 3.6<L<5.6 and 1.4<W<2.4 and edge<3): lab2='structure'
        if green>.4 or (edge<1.5 and lab2!='fence'): lab2='plants' if green>.4 else 'edge' # the survey sees leaves here, or it straddles the edge
        # a small tree's crown is a dome: heights fall off smoothly and evenly from the middle
        if lab2=='structure' and a>5:
            rr=np.hypot(*(r[:,:2]-c).T); z=np.corrcoef(rr,r[:,2])[0,1]; fill=a/(L*W); 
            if L/W<1.45 and fill>.6 and hm>3.2 and z<-.45: lab2='tree'
        out.append(dict(t=lab2,c=c,u=u,L=L,W=W,h=hm,a=a,r=r,edge=edge,green=green))
    return out,free,(o,s,low,lab)
def structure(q):
    "fit platforms, roofs, slides and steps to a measured clump on a 1.4 m grid"
    c,u=q['c'],q['u']; v=perp(u); r=q['r']; d=r[:,:2]-c; a,b=d@u,d@v; s=1.4; nx,ny=max(1,round(q['L']/s)),max(1,round(q['W']/s)); i=np.clip(np.floor(a/s+nx/2),0,nx-1).astype(int); j=np.clip(np.floor(b/s+ny/2),0,ny-1).astype(int); H={}
    for x in range(nx):
        for y in range(ny):
            m=(i==x)&(j==y)
            if m.sum()<4: continue
            sub=len(np.unique(np.floor((a[m]+50)/.47)*1000+np.floor((b[m]+50)/.47)))
            if sub<4: continue
            H[(x,y)]=float(np.percentile(r[m,2],88))
    out=[]; at=lambda x,y:c+u*((x+.5-nx/2)*s)+v*((y+.5-ny/2)*s); deck={k for k,h in H.items() if h>=1.9}; D4=[(1,0),(0,1),(-1,0),(0,-1)]; dirs=[u,v,-u,-v]; used=set()
    if not deck: # low all over: one climber if it's small, and a fence or wall if it isn't
        return [(LOW,*c,u,0)] if q['L']<4.5 else []
    for k in deck: out.append((ROOF if H[k]>=2.95 else DECK,*at(*k),u,0))
    n=0
    for k in sorted(deck):
        for e,(dx,dy) in enumerate(D4):
            q1,q2=(k[0]+dx,k[1]+dy),(k[0]+2*dx,k[1]+2*dy)
            if q1 in H and q1 not in deck and q1 not in used:
                used|={q1,q2}; t=SLIDE if n%2==0 else STEPS if n%4==1 else CLIMB; n+=1; out.append((t,*(at(*k)+dirs[e]*s/2),dirs[e],0))
    if n==0 and deck: # nothing low was seen beside it, but there has to be a way up and down
        k=min(deck); e=next((e for e,(dx,dy) in enumerate(D4) if (k[0]+dx,k[1]+dy) not in deck),0); out.append((STEPS,*(at(*k)+dirs[e]*s/2),dirs[e],1)); k=max(deck); e=next((e for e,(dx,dy) in enumerate(D4) if (k[0]+dx,k[1]+dy) not in deck and (dx,dy)!=(-D4[e][0],-D4[e][1])),2); out.append((SLIDE,*(at(*k)+dirs[e]*s/2),dirs[e],1))
    for k in H:
        if k not in deck and k not in used and H[k]>1.1 and len(out)<60 and any((k[0]+dx,k[1]+dy) in deck for dx,dy in D4): out.append((LOW,*at(*k),u,0)); 
    return out
def real(q):
    "a play structure, and not a fence line, a canopy or part of a building"
    L,W,a=q['L'],q['W'],q['a']; fill=a/(L*W); e=structure(q); hi=sum(x[0]==ROOF for x in e); lo=sum(x[0]==DECK for x in e)
    if not e or L>34 or L>9 and L>5*W or L>12 and fill<.12: return False
    r=sh.points(q['r'][::max(1,len(q['r'])//80),:2]); B=BG[BT.query(sh.Point(*q['c']).buffer(np.hypot(L,W)/2+4),predicate='intersects')]; d=np.min([sh.distance(b,r) for b in B],0) if len(B) else np.array([99.])
    if d.min()<1.3 or np.mean(d<2)>.5 or L>12 and fill<.3 and d.min()<3: return False   # it touches a building, or wraps around one
    return not(hi>=.8*(hi+lo) and (hi>=20 or hi>=5 and d.min()<2.5))   # nearly all roof: a canopy or tent
def playground(P,p,eq):
    g=p['g']; C,free,_=comps(P,g); out=[]; n=collections.Counter()
    for q in C:
        if q['t']=='swing':
            k=max(1,round(q['L']/3.1)); w=3.1; n['swing']+=1
            for j in range(k): out.append((SWING if q['h']>2.25 else TOT,*(q['c']+q['u']*(j+.5-k/2)*w),q['u'],0))
        elif q['t']=='structure' and real(q): e=structure(q); out+=e; n['structure']+=bool(e)
    done=[np.array(o[1:3]) for o in out]; far=lambda c,r:all(np.hypot(*(c-d))>r for d in done)
    S=[np.array(e[2:]) for e in eq if e[1] in('swing','swings','basketswing')]; S=[c for c in S if far(c,3.4)]
    for c in list(S): # a set someone outlined, or counted the seats of
        w=SW.get((round(c[0],2),round(c[1],2)))
        if not w: continue
        u,k,tot,src=w; S=[x for x in S if x is not c]; u=LONG(g) if u is None else u; n['swing_osm']+=1
        for j in range(k): out.append((TOT if tot else SWING,*(c+u*(j+.5-k/2)*3.1),u,src))
    while S: # mapped seats stand about 1.5 m apart in a row
        row=[S.pop()]; grew=True
        while grew:
            grew=False
            for c in list(S):
                if min(np.hypot(*(c-r)) for r in row)<3.3: row.append(c); S=[x for x in S if x is not c]; grew=True
        R=np.array(row); c=R.mean(0); d=R-c; u=np.linalg.svd(d)[2][0] if len(R)>1 else LONG(g); ext=(d@u).max()-(d@u).min() if len(R)>1 else 0; k=max(1,round((ext+1.5)/3.1)); n['swing_osm']+=1
        for j in range(k): out.append((SWING,*(c+u*(j+.5-k/2)*3.1),u,2))
    done=[np.array(o[1:3]) for o in out]
    for want,r in((('structure','structure;slide','playhouse','bridge','multi_play'),6.5),(('climbingframe','climbingwall','climbing_pole','monkey_bars'),5),(('slide',),5.5)):
        for e in eq:
            c=np.array(e[2:]); 
            if e[1] not in want or not far(c,r): continue
            u=LONG(g); v=perp(u); done.append(c); n['other_osm']+=1
            if e[1]=='playhouse': out.append((ROOF,*c,u,2)); continue
            if want[0]=='structure': out+=[(ROOF,*c,u,2),(DECK,*(c+u*1.4),u,2),(SLIDE,*(c+u*2.1),u,2),(STEPS,*(c-u*.7),-u,2),(CLIMB,*(c+v*.7),v,2)]
            elif want[0]=='slide': out+=[(DECK,*(c-u*1.4),u,2),(SLIDE,*(c-u*.7),u,2),(STEPS,*(c-u*2.1),-u,2)]
            else: out.append((LOW,*c,u,2))
    return out,n,free
def free_spot(g,L,W,stay,done):
    "an open place in a play area for something L by W metres: inside the edge, off courts and paths into buildings, and clear of trunks and other equipment"
    best=None; u0=LONG(g); inner=g.buffer(-.9); b=g.bounds; st=max(1.2,((b[2]-b[0])*(b[3]-b[1]))**.5/22)
    if inner.is_empty: return None
    bl=sh.unary_union([BG[t] for t in BT.query(g.buffer(6),predicate='intersects')]+stay); tr=np.array([TX[t,:2] for t in TR.query_ball_point(np.array(g.centroid.coords[0]),np.hypot(b[2]-b[0],b[3]-b[1])/2+6)]).reshape(-1,2); D=np.array(done).reshape(-1,2)
    for u in (u0,perp(u0)):
        v=perp(u)
        for x in np.arange(b[0]+st/2,b[2],st):
            for y in np.arange(b[1]+st/2,b[3],st):
                c=np.array([x,y]); r=sh.Polygon([c+u*L/2*i+v*W/2*j for i,j in((-1,-1),(1,-1),(1,1),(-1,1))])
                if not inner.contains(r) or bl.distance(r)<1.5: continue
                q=lambda P:min([9.]+[float(np.hypot(max(abs((p-c)@u)-L/2,0),max(abs((p-c)@v)-W/2,0))) for p in P if np.hypot(*(p-c))<L+9]); t,d=q(tr),q(D)
                if t<.7 or d<2.4: continue
                s=min(t,3)*.6+min(d,5)-.12*max(0,d-5)+min(inner.exterior.distance(r) if inner.geom_type=='Polygon' else 0,2)*.3
                if best is None or s>best[0]: best=(s,c,u)
    return best and best[1:]
def standin(kind,c,u,src,big=True):
    v=perp(u)
    if kind=='swing': return [(SWING,*(c-u*1.55),u,src),(TOT,*(c+u*1.55),u,src)]
    s=1.4; at=lambda a,b:c+u*a*s+v*b*s; o=[(ROOF,*at(-1,0),u,src),(DECK,*at(0,0),u,src),(SLIDE,*at(-1.5,0),-u,src),(STEPS,*at(0,-.5),-v,src),(CLIMB,*at(-1,.5),v,src)]
    return o+([(ROOF,*at(1,0),u,src),(SLIDE,*at(1.5,0),u,src),(LOW,*at(0,1.6),u,src)] if big else [(SLIDE,*at(.5,0),u,src)])
def LONG(g): return ps.rect(g)[1]
def veg(x,y):
    "share of each spot the city's 2017 land cover survey saw as tree canopy"
    a,b=cover.inverse(x,y); r=np.floor((CV.transform.f-b)/-CV.transform.e).astype(int); c=np.floor((a-CV.transform.c)/CV.transform.a).astype(int); return CB[np.clip(r,0,CV.height-1),np.clip(c,0,CV.width-1)]/36.
def init():
    global X,K,F,P,TX,TR,BG,BT,H,EQ,CV,CB,SW
    CV=rasterio.open('raw/cover/cover3ft.tif'); CB=CV.read(2)
    X=points(); K=cKDTree(X[:,:2]); F,P=pickle.load(open('work/parks/list.pkl','rb')); t=np.load('work/trees.npz'); q=t['h']>0; TX=np.c_[t['x'],t['y'],t['r']][q]; TR=cKDTree(TX[:,:2]); BG=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); BT=sh.STRtree(BG); H=cKDTree(np.array([f['g'].centroid.coords[0] for f in F if f['k']=='handball']))
    E=[]; SW={}
    for e in ps.osm():
        t=e.get('tags',{})
        if 'playground' not in t or t.get('leisure')=='playground' or t.get('indoor')=='yes': continue
        if e['type']=='node': c=[e['lon'],e['lat']]
        elif e.get('geometry'): c=[np.mean([q['lon'] for q in e['geometry']]),np.mean([q['lat'] for q in e['geometry']])]
        else: continue
        xy=planim.model(np.array([c]))[0]; E.append(('',t['playground'],*xy)); w=swingset(e,t); w and SW.__setitem__((round(xy[0],2),round(xy[1],2)),w)
    EQ=E
# what someone who knows the playground says about a set on OpenStreetMap: way id -> tags to add
KNOWN={1479481375:dict(baby='yes',capacity='6')}   # P.S. 282, Park Slope: six toddler seats
def swingset(e,t):
    "direction of the bar (None if unknown), number of two-seat frames, toddler seats or not, and source, from an outline or a seat count"
    if 'swing' not in t['playground'] or t['playground']=='basketswing': return None
    k=KNOWN.get(e['id']); t={**t,**(k or {})}; cap=int(t['capacity']) if str(t.get('capacity','')).isdigit() else 0; u=None; fit=0
    if e.get('geometry') and len(e['geometry'])>3:
        q=sh.Polygon(planim.model(np.array([[p['lon'],p['lat']] for p in e['geometry']]))); _,a,L,W=ps.rect(q)
        if L>1.2*W and L>8: u=a; fit=int(np.clip((L-3)//3.1,1,4))   # the bar runs along the long side, with 1.5 m clear at each end
    if u is None and cap<3 and t.get('baby')!='yes': return None
    return u,(min(6,-(-cap//2)) if cap>1 else fit or 1),t.get('baby')=='yes',6 if k else 2
def rows(gear,G,extra=0):
    if not gear: return []
    A=np.array([[g[0],g[1],g[2],np.arctan2(g[3][1],g[3][0]),g[4]] for g in gear]); z=G(A[:,1],A[:,2]); return [v for a,h in zip(A,z) for v in (int(a[0]),round(a[1]*10),round(a[2]*10),round(h*10),round(a[3]*1000),int(a[4]),extra)]
if __name__=='__main__':
    t0=time.time(); init(); G=Ground(); print(len(X),'points',round(time.time()-t0),'s',flush=True); names={a['gispropnum']:a['signname'] for a in json.load(open('raw/parks/props.json')) if a.get('signname')}; NM=['']; ni={'':0}; name=lambda t:ni.setdefault(t,len(NM)) if t in ni else (NM.append(t),ni.setdefault(t,len(NM)-1))[1]
    pk=pickle.load(open('work/pl_park.pkl','rb')); flat=[int(c) in ps.PLAN or int(c) in (491000,491050) for c in pk[3]]; PC=sh.make_valid(sh.from_wkb(pk[1][np.array(flat)])); PT=sh.STRtree(PC); C=[]; gear=[]; st=collections.Counter(); walls=[]; surf=['','Asphalt','Concrete','Natural','Synthetic','Clay','Sand','Rubber']
    fp=sh.STRtree(BG)
    for f in F:
        g=f['g']; q=fp.query(g,predicate='intersects')
        if sum(BG[i].intersection(g).area for i in q)>.3*g.area: st['on a roof or indoors']+=1; continue
        if f['k']=='track': continue
        o=court(f,G)
        if not o: st['no layout '+f['k']]+=1; continue
        st['drawn']+=1; st['n '+f['k']]+=1; st['src %d'%f['src']]+=1
        for e in o['gear']:
            if e[0]==WALL:
                c=np.array(e[1:3]); 
                if any(np.hypot(*(c-w))<.9 for w in walls[-400:]): continue
                walls.append(c)
            gear.append((e,name(names.get(f['prop'],'') or f.get('name','')))); st[f"gear {e[0]} {'seen' if e[4]==0 else 'rule'}"]+=1
        c,u,L,W=o['c'],o['u'],o['L'],o['W']; v=perp(u); P9=np.array([c+u*L/2*i+v*W/2*j for i in(-1,0,1) for j in(-1,0,1)]); q=PT.query(g,predicate='intersects'); cov=sum(PC[i].intersection(g).area for i in q)/g.area; s=next((i for i,t in enumerate(surf) if t and f['surf'].startswith(t)),0); C+=[SPORT.index(f['k']),round(c[0]*10),round(c[1]*10),round(np.arctan2(u[1],u[0])*1000),round(L*10),round(W*10),int(o['x']),(s if cov<=.4 else 8 if cov<.93 else s)|(0 if cov>=.93 else 16)|(32 if f['lit'] else 0)|f['src']<<6,name(names.get(f['prop'],'') or f.get('name','')),*[round(z*10) for z in G(P9[:,0],P9[:,1])]]; st['bare' if cov<=.4 else 'colored']+=1; st['bare '+f['k']]+=cov<=.4
    print(round(time.time()-t0),'s',dict(st),flush=True)
    ET=sh.STRtree(sh.points([e[2:] for e in EQ])); pn=collections.Counter(); pads=[]; pc=0; have={}
    for i,p in enumerate(P):
        g=p['g']
        if p['roof']: pn['roof']+=1; continue
        q=fp.query(g,predicate='intersects')
        if sum(BG[k].intersection(g).area for k in q)>.5*g.area: pn['roof']+=1; continue
        b=g.bounds; r=near(g.centroid.coords[0],np.hypot(b[2]-b[0],b[3]-b[1])/2+3); o,n,free=playground(r,p,[EQ[k] for k in ET.query(g,predicate='intersects')]); pn['all']+=1; pn.update(n); pn['with']+=bool(o); pn['scan']+=any(e[4]==0 for e in o); pn['mostly under trees']+=free<.35; pn['nothing, under trees']+=(not o and free<.35)
        have[i]=(o,free); pn['city']+=bool(p.get('src')); pn['city with']+=bool(p.get('src') and o); k=name(p['name']); gear+=[(e,k|(i%7)<<14) for e in o]; pn.update(('g%d'%e[0]) for e in o)
    # what the city's inventory lists but nothing above has shown
    kit=ps.stock(); m_=lambda a:sh.make_valid(sh.transform(sh.geometry.shape(a),planim.model)); A_=[a for a in json.load(open('raw/play/props.json')) if 'multipolygon' in a]; AG=[m_(a['multipolygon']) for a in A_]; AT=sh.STRtree(AG); CF=[f['g'] for f in F if f['k'] not in('multi',)]; CT=sh.STRtree(CF); area=collections.defaultdict(list)
    sprays=[tuple(q) for q in planim.model(np.array([a['point']['coordinates'] for a in json.load(open('raw/parks/spray.json')) if a.get('point')]))[:,:2]]; SPT=cKDTree(np.array(sprays))
    for i,h in have.items():
        g=P[i]['g']; k=P[i].get('prop')
        if not k:
            q=AT.query(sh.Point(g.representative_point()),predicate='intersects'); k=(A_[q[0]].get('omppropid') or A_[q[0]]['gispropnum']) if len(q) else None
        area[k].append(i)
    def put(i,kind,src):
        o,free=have[i]; g=P[i]['g']; stay=[CF[j] for j in CT.query(g,predicate='intersects') if CF[j].intersection(g).area<.6*g.area]; done=[np.array(e[1:3]) for e in o]+[np.array(sprays[j]) for j in SPT.query_ball_point(np.array(g.centroid.coords[0]),60)]
        for L,W,big in ([(6.6,3.6,1)] if kind=='swing' else [(7.4,6.4,1),(6.,4.4,0)]):
            s=free_spot(g,L,W,stay,done)
            if s: e=standin(kind,*s,src,big); have[i]=(o+e,free); gear.extend((q,name(P[i]['name'])|(i%7)<<14) for q in e); pn[f'stand-in {kind} {src}']+=1; return True
        pn['no room for '+kind]+=1; return False
    for k,I_ in area.items():
        if k and k in kit:
            if 'structure' in kit[k]:
                for i in I_:
                    if not have[i][0] and P[i]['g'].area>90: put(i,'structure',4)
            if 'swing' in kit[k]:
                pn['parks that list swings']+=1
                if not any(e[0] in(SWING,TOT) for i in I_ for e in have[i][0]): any(put(i,'swing',4) for i in sorted(I_,key=lambda i:-P[i]['g'].area*have[i][1])[:4])
                else: pn['of those, swings seen or mapped']+=1
        for i in I_:
            if not have[i][0] and have[i][1]<.35 and 60<P[i]['g'].area<3000: put(i,'structure',5)
    # the dark safety surface under the equipment, fitted around each group of it
    for i,(o,_) in have.items():
        Q=np.array([e[1:3] for e in o if e[0] in(DECK,ROOF,SLIDE,STEPS,CLIMB,LOW,SWING,TOT)]); g=P[i]['g']
        if not len(Q): continue
        for q in sh.get_parts(sh.unary_union(sh.points(Q).tolist() and [sh.Point(p).buffer(3.) for p in Q])):
            for grow in (0,-1.1):
                z=q.buffer(grow); lu=LONG(g); lv=perp(lu); e=np.asarray(z.exterior.coords) if z.geom_type=='Polygon' and not z.is_empty else np.zeros((4,2)); m0,m1=e@lu,e@lv; r=sh.Polygon([lu*x+lv*y for x,y in((m0.min(),m1.min()),(m0.max(),m1.min()),(m0.max(),m1.max()),(m0.min(),m1.max()))]); 
                if r.geom_type=='Polygon' and r.difference(g.buffer(.5)).area<.12*r.area and not BT.query(r,predicate='intersects').size: break
            else: continue
            c,u,L,W=ps.rect(r); v=perp(u); P9=np.array([c+u*L/2*a+v*W/2*b for a in(-1,0,1) for b in(-1,0,1)]); pn['mats']+=1; C+=[SPORT.index('mat'),round(c[0]*10),round(c[1]*10),round(np.arctan2(u[1],u[0])*1000),round(L*10),round(W*10),0,0,0,*[round(z*10) for z in G(P9[:,0],P9[:,1])]]
    pn['with, in the end']=sum(bool(o) for o,_ in have.values()); pn['with swings, in the end']=sum(any(e[0] in(SWING,TOT) for e in o) for o,_ in have.values())
    sp=json.load(open('raw/parks/spray.json')); xy=planim.model(np.array([a['point']['coordinates'] for a in sp if a.get('point')])); 
    for a,c in zip([a for a in sp if a.get('point')],xy): gear.append(((SPRAY,*c,np.array([1.,0.]),3),name(a.get('sitename') or a.get('propname') or ''))); pn['spray']+=1
    print(dict(pn)); R=[v for e,k in gear for v in rows([e],G,k)]
    # running tracks: the inside edge, and how many lanes fit
    TR_=[]
    for f in F:
        g=f['g']
        if f['k']!='track' or len(g.interiors)!=1 or sum(BG[i].intersection(g).area for i in fp.query(g,predicate='intersects'))>.3*g.area: continue
        a,b=sh.Polygon(g.interiors[0]),sh.Polygon(g.exterior); w=(b.area-a.area)/((a.length+b.length)/2); n=int(round((w-.2)/1.07))
        if 2<=n<=10 and a.length>90: q=sh.LineString(a.exterior.coords).segmentize(6).simplify(.12); xy=np.asarray(q.coords); z=G(xy[:,0],xy[:,1]); TR_.append([n,round(w*100),1 if sh.is_ccw(a.exterior) else 0,*[round(v*10) for t in zip(xy[:,0],xy[:,1],z) for v in t]])
    print('tracks with lanes',len(TR_)); D=dict(info=dict(courts={k[2:]:v for k,v in st.items() if k.startswith('n ')},gear={k[5:]:v for k,v in st.items() if k.startswith('gear')},src={k[4:]:v for k,v in st.items() if k.startswith('src')},play=dict(pn)),sports=SPORT,names=NM,courts=C,gear=R,tracks=TR_); json.dump(D,open('site/parks.json','w'),separators=(',',':'),ensure_ascii=False); import gzip; b=open('site/parks.json','rb').read(); print(len(C)//18,'courts',len(R)//7,'pieces',len(b)//1000,'KB,',len(gzip.compress(b))//1000,'KB sent',round(time.time()-t0),'s')
