"""A few blocks of one neighborhood, turned to run square with their own street grid -> pixel/<place>.json. Run pixel/pack.py to include the result in the standalone page.
Usage: bake.py PLACE, where PLACE is a name in places.json"""
import os,sys,json,gzip,pickle,glob; sys.path.insert(0,'bake')
import numpy as np,pandas as pd,shapely as sh
from collections import defaultdict
PL=sys.argv[1]
place=json.load(open('pixel/places.json'))[PL]
cx,cy,W,H,T=place['grid']
C=np.array([cx,cy]); T=np.radians(T); U=np.array([np.cos(T),np.sin(T)]); V=np.array([-U[1],U[0]])
O=C-U*(W/2+place.get('offset',0))-V*H/2
def loc(p): p=np.atleast_2d(np.asarray(p,float))-O; return np.c_[p@U,p@V]
def ang(a): return np.asarray(a)-T
R=lambda v,n=2:[round(float(x),n) for x in np.ravel(v)]
win=sh.Polygon([O,O+U*W,O+U*W+V*H,O+V*H]); box=sh.box(0,0,W,H)
def square(c):
    """make every wall that is nearly square with the grid exactly so"""
    c=np.array(c[:-1]); n=len(c); d=np.roll(c,-1,0)-c; q=c.copy(); L=np.hypot(*d.T)+1e-9
    for ax in (0,1):
        flat=abs(d[:,ax])/L<.12
        if flat.all(): continue
        s=next(i for i in range(n) if not flat[i-1]); i=0
        while i<n:
            k=(s+i)%n; run=[k]
            while flat[k] and len(run)<=n: k=(k+1)%n; run.append(k); i+=1
            if len(run)>1: q[run,ax]=np.round(c[run,ax].mean()*5)/5
            i+=1
    return np.r_[q,q[:1]]
a=pd.read_pickle('work/attrs.pkl'); g=np.load('work/fp_model.npy',allow_pickle=True); fac=np.load('work/facade.npy',mmap_mode='r'); col=json.load(open('work/facade_colors.json'))
G=sh.from_wkb(g); ids=np.sort(sh.STRtree(G).query(win,predicate='intersects')); B=[]
for i in ids:
    r=a.iloc[i]
    if PL=='coney' and int(r.bin) in (3347224,3326898,3426600): continue  # drawn as rides
    for part in sh.get_parts(G[i]):
        c=square(sh.get_coordinates(sh.simplify(sh.Polygon(loc(part.exterior.coords)),.25).exterior)); p=sh.make_valid(sh.Polygon(c)); 
        for p in sh.get_parts(p):
            if p.geom_type!='Polygon' or p.area<6: continue
            p=sh.orient_polygons(sh.Polygon(p.exterior)); B.append(dict(bin=int(r.bin),p=R(np.array(p.exterior.coords)[:-1],1),h=round(float(r.height_roof or 10)*.3048,1),f=int(r.floors or 0),y=int(r.year or 0),c=str(r.cls),a=str(r.addr).title() if r['main'] else '',s='' if pd.isna(r['style']) else r['style'],m=int(r.mat),k=col[(int(fac[i])-16)%60] if fac[i]>=16 else '',u=int(r.units or 0),n='' if pd.isna(r['name']) else r['name'],t=int(r.tanks or 0)))

# how tall buildings step back: heights on a half-metre grid from the model's own shapes, cut into levels
tl=lambda s:[(i,j) for i in range(int(win.bounds[0]//s),int(win.bounds[2]//s)+1) for j in range(int(win.bounds[1]//s),int(win.bounds[3]//s)+1)]
def opened(f):
    b=gzip.open(f).read(); n=int.from_bytes(b[:4],'little'); h=json.loads(b[4:4+n])['s']; b=b[4+n:]
    def get(k):
        if k not in h: return None
        o,c,t,st=h[k]
        if t in 'Bb': return np.frombuffer(b[o:o+c],'u1' if t=='B' else 'i1')
        if t=='I': return np.frombuffer(b[o:o+c*4],'<u4')
        z=np.frombuffer(b[o:o+c],'u1').astype(int)|np.frombuffer(b[o+c:o+2*c],'u1').astype(int)<<8; d=(z>>1)^-(z&1); d=d.reshape(-1,st).cumsum(0).ravel(); return ((d+32768)&65535)-32768
    return get
from PIL import Image,ImageDraw
Q=2; hg={}; tall={b['bin'] for b in B if b['h']>24}
def grid(b):
    if b not in hg: hg[b]=np.zeros((H*Q,W*Q),np.float32)
    return hg[b]
def tri(g,p,z):
    x0,y0=np.floor(p.min(0)*Q).astype(int); x1,y1=np.ceil(p.max(0)*Q).astype(int); x0,y0=max(0,x0),max(0,y0); x1,y1=min(W*Q,x1),min(H*Q,y1)
    if x1<=x0 or y1<=y0: return
    X,Y=np.meshgrid((np.arange(x0,x1)+.5)/Q,(np.arange(y0,y1)+.5)/Q); a,b,c=p; d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
    if abs(d)<1e-6: return
    u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; m=(u>-.01)&(v>-.01)&(u+v<1.01); q=g[y0:y1,x0:x1]; q[m]=np.maximum(q[m],(u*z[0]+v*z[1]+(1-u-v)*z[2])[m])
for i,j in tl(500):
    g_=opened(f'site/t/{i}-{j}.bin'); bn=g_('bin'); nr=g_('nr'); ce=np.array([i*500+250,j*500+250]); mi=g_('mi') if g_('mi') is not None else g_('mi2'); rn,rk,rz,v=g_('rn'),g_('rk'),g_('rz'),g_('v')
    if mi is not None:
        mv=g_('mv').reshape(-1,3); o=0
        for n,c in np.asarray(mi).astype(int).reshape(-1,2)&65535:
            if int(bn[n]) in tall:
                p=loc(mv[o:o+c,:2]/50+ce); z=(mv[o:o+c,2]&65535)/100; g=grid(int(bn[n]))
                for k in range(0,c,3): tri(g,p[k:k+3],z[k:k+3])
            o+=c
    if v is None: continue
    v=v.reshape(-1,2); o=k=0
    for n in range(len(bn)):
        for _ in range(int(nr[n])&65535):
            c=int(rn[k])&65535
            if int(bn[n]) in tall and not rk[k]&16:
                p=loc(v[o:o+c]/50+ce); im=Image.new('1',(W*Q,H*Q)); ImageDraw.Draw(im).polygon([(a*Q,b*Q) for a,b in p],fill=1); m=np.asarray(im); g=grid(int(bn[n])); g[m]=np.maximum(g[m],(int(rz[k])&65535)/100)
            o+=c; k+=1
def shapes(m):
    R_=[]
    for y in np.flatnonzero(m.any(1)):
        d=np.flatnonzero(np.diff(np.r_[0,m[y].astype(int),0])); R_+=[sh.box(a/Q,y/Q,b/Q,(y+1)/Q) for a,b in zip(d[::2],d[1::2])]
    out=[]
    for p in sh.get_parts(sh.union_all(R_).buffer(.3,join_style='mitre').buffer(-.3,join_style='mitre')):
        if p.area<12: continue
        q=sh.make_valid(sh.Polygon(square(sh.get_coordinates(sh.simplify(sh.Polygon(p.exterior),.75).exterior))))
        out+=[sh.orient_polygons(sh.Polygon(x.exterior)) for x in sh.get_parts(q) if x.geom_type=='Polygon' and x.area>8]
    return out
nt=0
for b in B:
    g=hg.get(b['bin']); 
    if g is None or not g.any(): continue
    pm=Image.new('1',(W*Q,H*Q)); ImageDraw.Draw(pm).polygon([(b['p'][k]*Q,b['p'][k+1]*Q) for k in range(0,len(b['p']),2)],fill=1); g=np.where(np.asarray(pm),g,0); top=float(g.max()); A0=(g>1).sum()
    if not A0: continue
    zs=np.arange(2,top,1.); ar=np.array([(g>=z).sum() for z in zs]); step=max(4,top/13); L=[(0,ar[0])]
    for z,a_ in zip(zs,ar):
        if a_<Q*Q*14: break
        if a_<L[-1][1]*.93 and (z-L[-1][0]>=step or a_<L[-1][1]*.6 and z-L[-1][0]>=3): L.append((float(z)-1,a_))
    te=max([float(z) for z,a_ in zip(zs,ar) if a_>=Q*Q*14] or [b['h']]); b['h']=round(L[1][0] if len(L)>1 else te,1); T_=[]
    for k in range(1,len(L)):
        z1=L[k+1][0] if k+1<len(L) else te
        for p in shapes(g>=L[k][0]+1): T_.append(dict(p=R(np.array(p.exterior.coords)[:-1],1),z=round(L[k][0],1),t=round(z1,1)))
    if T_: b['L']=T_; nt+=1
    b['H']=round(te,1)
print('stepped',nt,'levels',sum(len(b.get('L',[])) for b in B))
bi={b['bin']:1 for b in B}; print('buildings',len(B))
tiles=lambda s:[(i,j) for i in range(int(win.bounds[0]//s),int(win.bounds[2]//s)+1) for j in range(int(win.bounds[1]//s),int(win.bounds[3]//s)+1)]
rd=lambda f:json.load(gzip.open(f))
inside=lambda q,m=0:(q[:,0]>-m)&(q[:,0]<W+m)&(q[:,1]>-m)&(q[:,1]<H+m)
D=[]
for i,j in tiles(500):
    if not os.path.exists(f'site/fronts/{i}-{j}.bin'): continue
    b=gzip.open(f'site/fronts/{i}-{j}.bin').read(); n,m=np.frombuffer(b[:8],'<u4'); q=np.frombuffer(b[8:8+n*8],'<i2').reshape(-1,4); o=8+n*8+m*8; s=np.frombuffer(b[o:o+n*4],'u1').reshape(-1,4); X=b[o+n*4+m*4:]; X=np.frombuffer(X,'u1').reshape(-1,8) if len(X) else np.zeros((n,8),'u1')
    p=loc(q[:,:2]/100+[i*500+250,j*500+250]); k=inside(p)
    for z in np.flatnonzero(k): D.append(R(p[z],1)+[int(round(ang(q[z,3]/1e4)/(np.pi/2)))%4,s[z,0]/100,s[z,1]/100,int(s[z,2]),int(s[z,3]),X[z,0]/20,int(X[z,4])])
print('doors',len(D),'stoops',sum(d[8]>0 for d in D))
S=[]
for i,j in tiles(500):
    if not os.path.exists(f'site/shops/{i}-{j}.bin'): continue
    d=rd(f'site/shops/{i}-{j}.bin'); p=loc(np.c_[np.array(d['x'])/50+i*500,np.array(d['y'])/50+j*500]); k=inside(p)
    for z in np.flatnonzero(k): S.append(R(p[z],1)+[int(round(ang(d['a'][z]/1000)/(np.pi/2)))%4,d['w'][z]/20,d['h'][z]/20,d['k'][z]&31,d['n'][z],int(d['k'][z]&64>0)])
print('shops',len(S),[s[6] for s in S][:80])
F=defaultdict(list); 
for i,j in tiles(2000):
    d=rd(f'site/roads/{i}_{j}.bin')
    for k in ('hydrants','baskets','shelters','racks','links','links5','meters','benches','docks','stops','newsstands','alarms','lamps','guess','fill'):
        q=d.get(k,[]); q=np.array(q if isinstance(q,list) and len(q)%4==0 else [],float).reshape(-1,4)
        if len(q): p=loc(q[:,:2]/10); m=inside(p); F['lamps' if k in('guess','fill') else k]+=[R(x,1)+[int(round(ang(y/1000)/(np.pi/2)))%4] for x,y in zip(p[m],q[m,3])]
print({k:len(v) for k,v in F.items()})
st=[];cw=[]
for i,j in tiles(1000):
    if not os.path.exists(f'site/curbs/{i}_{j}.bin'): continue
    d=rd(f'site/curbs/{i}_{j}.bin')
    for r in d.get('s',[]):
        p=loc([[r[0]/10,r[1]/10]])
        if inside(p)[0]: st.append(R(p,1)+[r[4],r[6],len(r)>7])
    for r in d.get('b',[]):
        p=loc([[r[0]/10,r[1]/10]])
        if inside(p)[0]: F['bus'].append(R(p,1)+[int(round(ang(r[3]/1000)/(np.pi/2)))%4,r[4],r[5]])
    for r in d.get('c',[]):
        p=loc([[r[0]/10,r[1]/10],[r[3]/10,r[4]/10]])
        if inside(p).any(): cw.append(R(p,1)+[r[6]])
print('corners',st,'crosswalks',len(cw))
wk=[]
for i,j in tiles(1000):
    if not os.path.exists(f'site/walk/{i}_{j}.bin'): continue
    for r in rd(f'site/walk/{i}_{j}.bin'):
        o=14 if r[2]>3 else 10; n=r[o]; x=y=0; P=[]
        for z in range(n): x+=r[o+1+z*3]; y+=r[o+2+z*3]; P.append((x/10,y/10))
        p=loc(P)
        if inside(p,4).all(): wk.append([r[0],r[1],r[2]&3,r[5],r[9]]+R(p,1))
print('walks',len(wk))
t=np.load('work/trees.npz',allow_pickle=True); p=loc(np.c_[t['x'],t['y']]); m=inside(p); TR=[R(p[z],1)+[round(float(t['h'][z]),1),round(float(t['r'][z]),1),int(t['sp'][z])] for z in np.flatnonzero(m)]; print('trees',len(TR))
pk=json.load(open('site/parks.json')); g_=np.array(pk['gear']).reshape(-1,7); p=loc(g_[:,1:3]/10); m=inside(p); gear=[R(p[z],1)+[int(g_[z,0]),round(float(ang(g_[z,4]/1000)),2),*map(int,g_[z,5:])] for z in np.flatnonzero(m)]; c_=np.array(pk['courts'][:len(pk['courts'])//18*18]).reshape(-1,18); p=loc(c_[:,1:3]/10); m=inside(p); court=[R(p[z],1)+[int(c_[z,0]),round(float(ang(c_[z,3]/1000)),2),c_[z,4]/4,c_[z,5]/4] for z in np.flatnonzero(m)]; print('gear',gear,'courts',court)
from PIL import Image,ImageDraw
RES=5; im=Image.new('L',(W*RES,H*RES),0); dr=ImageDraw.Draw(im)
if place.get('water'):
    for poly in sh.get_parts(sh.intersection(sh.make_valid(sh.from_wkb(pickle.load(open('work/water.pkl','rb')))),win)):
        if poly.geom_type=='Polygon' and not poly.is_empty: dr.polygon([(x*RES,y*RES) for x,y in loc(poly.exterior.coords)],fill=7)
for name,code in (('openspace',3),('park',4),('parking',5),('plaza',6),('sidewalk',2),('roadbed',1),('median',6)):
    ks,wb,fc,sc=pickle.load(open(f'work/pl_{name}.pkl','rb')); q=sh.make_valid(sh.from_wkb(wb)); q=q[sh.STRtree(q).query(win,predicate='intersects')]; n=0
    for poly in sh.get_parts(q):
        if poly.geom_type!='Polygon': continue
        P=sh.simplify(sh.Polygon(loc(poly.exterior.coords),[loc(h.coords) for h in poly.interiors]),.3); P=sh.make_valid(sh.Polygon(square(sh.get_coordinates(P.exterior)),[square(sh.get_coordinates(h)) for h in P.interiors if h.length>8]))
        for P in sh.get_parts(sh.intersection(P,box)):
            if P.geom_type!='Polygon' or P.is_empty: continue
            mask=Image.new('1',im.size,0); dm=ImageDraw.Draw(mask); dm.polygon([(x*RES,y*RES) for x,y in P.exterior.coords],fill=1)
            for h in P.interiors: dm.polygon([(x*RES,y*RES) for x,y in h.coords],fill=0)
            im.paste(code,(0,0),mask); n+=1
    print(name,n)
if PL=='dumbo':
    # The survey maps the Manhattan Bridge's deck as road. Put the streets and sidewalks that run beneath it on the ground instead.
    o=np.array([22828.6,23724.9]); d=np.array([.3914,-.9202]); n=np.array([.9202,.3914]); mask=Image.new('1',im.size,0); dm=ImageDraw.Draw(mask)
    dm.polygon([(x*RES,y*RES) for x,y in loc([o+d*230-n*20,o+d*230+n*20,o+d*760+n*20,o+d*760-n*20])],fill=1)
    A=np.asarray(im).copy(); M=np.asarray(mask); left=np.zeros_like(M)
    for y in range(A.shape[0]):
        x=np.flatnonzero(M[y])
        if not len(x) : continue
        a,b=max(0,x[0]-15),min(A.shape[1]-1,x[-1]+15); road=A[y,a]==1 or A[y,b]==1; water=A[y,a]==7 and A[y,b]==7
        A[y,x]=7 if water else 1 if road else 2
    im=Image.fromarray(A)
from pathlib import Path
Path('outputs/tools/shots').mkdir(parents=True,exist_ok=True)
im.point(lambda v:v*40).save(f'outputs/tools/shots/ground-{PL}.png')
A=np.asarray(im); rows=[]; f=A.ravel(); cut=np.r_[0,np.flatnonzero(np.diff(f))+1,len(f)]; rle=[int(x) for k in range(len(cut)-1) for x in (f[cut[k]],cut[k+1]-cut[k])]
A=np.asarray(im); bt=sh.STRtree([sh.Polygon(np.array(b['p']+b['p'][:2]).reshape(-1,2)) for b in B]); bg=bt.geometries
def look(p,n,me):
    for t in np.arange(.4,16,.4):
        q=p+n*t
        if not(0<=q[0]<W and 0<=q[1]<H): return 3
        k=[x for x in bt.query(sh.Point(q),predicate='within') if x!=me]
        if k: return 0 if t<1.3 else 1
        if A[int(q[1]*RES),int(q[0]*RES)] in (1,2): return 2
    return 1
for z,b in enumerate(B):
    q=np.array(b['p']).reshape(-1,2); e=[]
    for k in range(len(q)):
        d=q[(k+1)%len(q)]-q[k]; L=np.hypot(*d)+1e-9; n=np.array([d[1],-d[0]])/L; e.append(look((q[k]+q[(k+1)%len(q)])/2,n,z) if L>1 else 0)
    b['e']=e
from dem_check import at
P=[]
for i,j in tiles(2000):
    for a_ in rd(f'site/roads/{i}_{j}.bin')['paths']:
        n=a_[12]; z=np.array(a_[13+n*6:],float).reshape(-1,3)*.1; q=loc(z[:,:2]); up=z[:,2]-at(z[:,0],z[:,1])>2.4
        if up.mean()>.5: continue
        q=q[~up]; m=inside(q,12)
        if m.sum()<2: continue
        k=np.flatnonzero(m); q=q[max(0,k[0]-1):k[-1]+2]; P.append(dict(p=R(q,1),kind=a_[2],lanes=a_[3],first=a_[4]/100,w=a_[5]/100,flow=a_[6],v=a_[11]/10,bus=a_[8]//100))
print('paths',len(P),[(x['kind'],x['lanes'],x['first'],x['w'],x['flow'],len(x['p'])//2) for x in P][:14])
nm=[]; LT=[]
import os
for i,j in tiles(2000):
    f=f'site/signals/{i}_{j}.bin'
    if os.path.exists(f):
        q=np.array(rd(f)['heads'],float).reshape(-1,7); p=loc(q[:,:2]/10); m=inside(p); LT+=[R(x,1)+[round(float(ang(y/1000)),2)] for x,y in zip(p[m],q[m,3])]
seen=[]; LT=[x for x in LT if not any(np.hypot(x[0]-y[0],x[1]-y[1])<1.2 for y in seen) and not seen.append(x)]
e=json.load(open('site/entrances.json'))['rows']; p=loc([[x[0]/10,x[1]/10] for x in e]); m=inside(p); EN=[R(p[z],1)+[round(float(ang(e[z][3]/1000)),2),e[z][4],e[z][5],e[z][6]] for z in np.flatnonzero(m)]
q=json.load(open('site/vendors.json')); vr=np.array(q['rows'],float).reshape(-1,7); p=loc(vr[:,:2]/10); m=inside(p); VE=[R(p[z],1)+[int(round(ang(vr[z,3]/1000)/(np.pi/2)))%4,q['kinds'][int(vr[z,4])]] for z in np.flatnonzero(m)]
print('lights',len(LT),'entrances',EN,'vendors',VE[:6],len(VE),'bus',F['bus'])
extra={}
if PL=='coney':
    # Sample the mapped high water edge every two metres along the boardwalk.
    water=sh.from_wkb(pickle.load(open('work/water.pkl','rb')))
    water=sh.union_all(water[sh.STRtree(water).query(win,predicate='intersects')])
    coast=[]
    for x in range(0,W+1,2):
        cut=water.intersection(sh.LineString([O+x*U,O+x*U+V*200]))
        coast.append(float(loc(sh.get_coordinates(cut))[:,1].max()) if not cut.is_empty else np.nan)
    # Bridge the narrow rock groynes where the water polygon splits.
    from scipy.ndimage import median_filter
    valid=np.flatnonzero(np.isfinite(coast))
    extra['coast']=R(median_filter(np.interp(np.arange(len(coast)),valid,np.array(coast)[valid]),size=9),1)
json.dump(dict(**extra,id=PL,ang=round(float(np.degrees(T)),2),lights=LT,entr=EN,vend=VE,paths=P,W=W,H=H,RES=RES,ground=rle,b=B,doors=D,shops=S,fix=dict(F),corners=st,cross=cw,walks=wk,trees=TR,species=[str(x) for x in t['names']],gear=gear,courts=court),open(f'pixel/{PL}.json','w'),separators=(',',':'),ensure_ascii=False)
import os; print('KB',os.path.getsize(f'pixel/{PL}.json')//1024)
