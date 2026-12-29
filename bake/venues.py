"""Where each theater marquee and arena sign goes -> site/venues.json. A theater's sign hangs on the wall that faces its own street, found from its street number, the building outline and the curb.
Locations are Wikipedia's (raw/venues/coords.json) and the buildings are the city's. Sizes are assumed. What the signs say comes from bake/tonight.py."""
import sys; sys.path.insert(0,'bake'); import json,re,pickle,numpy as np,pandas as pd,shapely as sh,planim
from dem_check import at
A=pd.read_pickle('work/attrs.pkl'); fp=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); T=sh.STRtree(fp); C=json.load(open('raw/venues/coords.json')); H=pd.read_pickle('work/heights.pkl')
_,w_,_,q_=pickle.load(open('work/pl_roadbed.pkl','rb')); RB=sh.make_valid(sh.from_wkb(w_)[np.isin(q_,[350000,350010])]); RT=sh.STRtree(RB)
U=np.array([np.sin(np.radians(29)),np.cos(np.radians(29))]); E=np.array([U[1],-U[0]]); DN=dict(up=U,down=-U,east=E,west=-E)     # uptown and crosstown
# street number, and where a theater's entrance is not on its numbered street
NO={'Al Hirschfeld Theatre':302,'Ambassador Theatre (Broadway)':219,'August Wilson Theatre':245,'Belasco Theatre (Broadway)':111,'Bernard B. Jacobs Theatre':242,'Booth Theatre':222,'Broadhurst Theatre':235,'Circle in the Square Theatre':235,'Ethel Barrymore Theatre':243,"Eugene O'Neill Theatre":230,'Gerald Schoenfeld Theatre':236,'Gershwin Theatre':222,'Hayes Theater':240,'Hudson Theatre':141,'Imperial Theatre':249,'James Earl Jones Theatre':138,'John Golden Theatre':252,'Lena Horne Theatre':256,'Longacre Theatre':220,'Lunt-Fontanne Theatre':205,'Lyceum Theatre (Broadway)':149,'Lyric Theatre':214,'Majestic Theatre':245,'Marquis Theatre':210,'Minskoff Theatre':200,'Music Box Theatre':239,'Nederlander Theatre':208,'Neil Simon Theatre':250,'New Amsterdam Theatre':214,'Palace Theatre':160,'Richard Rodgers Theatre':226,'St. James Theatre':246,'Samuel J. Friedman Theatre':261,'Shubert Theatre':225,'Stephen Sondheim Theatre':124,'Studio 54':254,'Todd Haimes Theatre':227,'Walter Kerr Theatre':219}
NO={k.split(' (')[0]:v for k,v in NO.items()}
ST=dict(zip(NO,(45,49,52,44,45,45,44,50,47,49,45,51,44,44,45,48,45,47,48,46,45,43,44,46,45,45,41,52,42,47,46,44,47,44,43,54,42,48))); assert len(NO)==38
BLD={'Hudson Theatre':424548,'Booth Theatre':1010665,'Shubert Theatre':751086,'Neil Simon Theatre':343040,'Radio City Music Hall':407805,'Apollo Theater':583829}; AT={'Palace Theatre':(-73.98428,40.75872)}
SIDE={'Broadway Theatre':'east','Winter Garden Theatre':'west','Beacon Theatre':'west','Apollo Theater':'down','Radio City Music Hall':'west'}
AR=[('msg','Madison Square Garden',434451,'west',24,8.5,9),('msg','Madison Square Garden',33136,'east',15,6,8),('citi','Citi Field',867976,(-.65,-.75),20,7,13),('yankee','Yankee Stadium',659455,(-.78,-.62),20,7,13)]     # building, the way the sign faces, width, height, height above the ground
def march(p,d,skip=()):
    "walk from a point toward the street: the last building wall passed before the curb"
    L=sh.LineString([p-0*d,p+d*140]); roads=[RB[k].intersection(L) for k in RT.query(L,'intersects')]; c=min((g.distance(sh.Point(p)) for g in roads if not g.is_empty),default=np.nan)
    if not c==c: return None
    S=sh.LineString([p-d*60,p+d*(c-.6)]); far=None
    for k in T.query(S,'intersects'):
        g=fp[k].intersection(S)
        for q in sh.get_coordinates(g):
            t=(q-p)@d
            if far is None or t>far[0]: far=(t,int(k))
    return None if far is None else (far[0],far[1],c)
def face(k,p,d):
    "the wall of building k nearest the point and facing d: its direction and length"
    X=sh.get_coordinates(sh.get_exterior_ring(sh.get_parts(fp[k])[0] if fp[k].geom_type!='Polygon' else fp[k])); cc=sh.LinearRing(X).is_ccw; best=None
    for a,b in zip(X[:-1],X[1:]):
        e=b-a; n=np.hypot(*e)
        if n<2.5: continue
        o=np.array([e[1],-e[0]])/n*(1 if cc else -1)
        if o@d<.8: continue
        s=sh.LineString([a,b]).distance(sh.Point(p))
        if best is None or s<best[0]-.5: best=(s,o,n,(a+b)/2)
    return best
V=[]; note=[]
for n,c in C.items():
    s=n.split(' (')[0]
    if s in('Vivian Beaumont Theater','Madison Square Garden','Barclays Center','Citi Field','Yankee Stadium'): continue     # the Beaumont stands in Lincoln Center's plaza, with no marquee over a sidewalk
    d=DN[SIDE[s]] if s in SIDE else DN['up' if NO[s]%2==0 else 'down']; p=planim.model(np.array([c]))[0]
    if s in AT: p=planim.model(np.array([AT[s]]))[0]
    own=BLD.get(s)
    if own is None and s in NO:
        L=A.index[A.addr.fillna('')==f'{NO[s]} WEST {ST[s]} STREET']; L=[i for i in L if fp[i].distance(sh.Point(p))<90]; own=min(L,key=lambda i:fp[i].distance(sh.Point(p))) if L else None
    f=None
    if own is not None:     # the longest stretch of its own street wall, with nothing between it and the curb
        X=sh.get_coordinates(sh.get_exterior_ring(max(sh.get_parts(fp[own]),key=sh.area))); cc=sh.LinearRing(X).is_ccw
        for a,b in zip(X[:-1],X[1:]):
            e=b-a; n_=np.hypot(*e)
            if n_<4: continue
            o=np.array([e[1],-e[0]])/n_*(1 if cc else -1); c_=march((a+b)/2-o*.3,o) if o@d>.8 else None
            if c_ and c_[0]<4 and c_[2]<16 and (f is None or n_>f[2]): f=(0,o,n_,(a+b)/2,c_[2]-.3)
    if f: m=(0,own,f[4]); q,o,ln=f[3],f[1],f[2]
    else:
        m=march(p,d)
        if m is None: note.append((n,'no street')); continue
        q=p+d*m[0]; f=face(m[1],q,d); o,ln=(f[1],f[2]) if f and f[0]<4 else (d,14)
        if f and f[0]<4: t=np.array([-o[1],o[0]]); u=np.clip((q-f[3])@t,-max(0,ln/2-7),max(0,ln/2-7)); q=f[3]+t*u     # keep it on its own wall
    w=float(np.clip(ln*.62,7,13.5))
    out=float(np.clip(m[2]-m[0]-1.,1.8,3.4)); z=float(at(np.array([q[0]+o[0]*2]),np.array([q[1]+o[1]*2]))[0]); V.append([s,round(float(q[0]),1),round(float(q[1]),1),round(z+3.7,1),round(float(np.arctan2(o[1],o[0])),3),round(w,1),1.7,round(out,1),'m']); note.append((s,'own' if own==m[1] else 'near',A.addr[m[1]],round(m[0],1),round(m[2]-m[0],1),round(ln,1)))
    if s in('Radio City Music Hall','Apollo Theater'): t=np.array([-o[1],o[0]]); e=q+t*(w/2-1 if s[0]=='R' else 0); V.append([s,round(float(e[0]),1),round(float(e[1]),1),round(z+6.6,1),V[-1][4],2.,19. if s[0]=='R' else 11.,2.4,'b'])
for v,s,k,d,w,h,z0 in AR:
    d=DN[d] if isinstance(d,str) else np.array(d)/np.hypot(*d); t=np.array([-d[1],d[0]]); g=max(sh.get_parts(fp[k]),key=sh.area); X=sh.get_coordinates(sh.segmentize(sh.get_exterior_ring(g),1.)); c=np.array(g.centroid.coords[0]); Y=X[np.abs((X-c)@t)<w/2]; q=c+d*((Y-c)@d).max(); z=float(at(np.array([q[0]+d[0]*3]),np.array([q[1]+d[1]*3]))[0])
    V.append([s,round(float(q[0]),1),round(float(q[1]),1),round(z+z0,1),round(float(np.arctan2(d[1],d[0])),3),w,h,.6,v]); note.append((s,A.addr[k],q.round(),round(float(H.drawn[k]),1)))
V+=json.load(open('work/shapes/arena.json'))     # Barclays Center's two screens, placed by arena.py
json.dump(V,open('site/venues.json','w'),separators=(',',':')); print(*note,sep='\n'); print(len(V),'signs')
