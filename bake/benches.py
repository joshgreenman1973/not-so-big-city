"""Park benches and other benches mapped on OpenStreetMap, many of them by volunteers in BetaNYC's Mapping for Equity program. The same records Josh's bench map
(nyc-where-to-sit) uses, and the same rule against doubling up with the city's own benches. Writes site/benches.bin: x,y,z,angle and what's known about each."""
import sys; sys.path.insert(0,'bake'); import json,re,collections,numpy as np,pandas as pd,shapely as sh,planim,cover,rasterio,parks
from scipy.spatial import cKDTree
E=json.load(open('raw/play/benches.json'))['elements']; hi={(e['type'],e['id']) for e in json.load(open('raw/places/high_osm.json'))['elements'] if e.get('tags',{}).get('amenity')=='bench'}; n=collections.Counter(); R=[]
WIND={k:i*22.5 for i,k in enumerate('N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split())}
def way(t):
    t=(t or '').split(';')[0].strip()
    if t.upper() in WIND: return WIND[t.upper()]
    try: return float(t)%360
    except ValueError: return None
for e in E:
    t=e['tags']
    if t.get('access') in('private','no','customers') or t.get('indoor') in('yes','room') or t.get('level','0') not in('0','') or t.get('location') in('indoor','underground','roof'): n['indoors, private or not at ground level']+=1; continue
    if (e['type'],e['id']) in hi: n['on the High Line, drawn already']+=1; continue
    if e['type']=='node': c=[(e['lon'],e['lat'])]
    elif e.get('geometry'): c=[(q['lon'],q['lat']) for q in e['geometry'] if q]
    else: continue
    p=planim.model(np.array(c))[:,:2]; d=way(t.get('direction')); back=t.get('backrest')
    if len(p)>1 and np.hypot(*(p[0]-p[-1]))>.5: # drawn as a line: fill it with 6-foot sections
        L=sh.LineString(p); k=max(1,round(L.length/1.9))
        for j in range(k): s=(j+.5)/k*L.length; a,b=(np.array(L.interpolate(q).coords[0]) for q in(max(0,s-.3),min(L.length,s+.3))); R.append((*np.array(L.interpolate(s).coords[0]),back,d,np.arctan2(*(b-a)[::-1])))
    else: R.append((*(p.mean(0) if len(p)>1 else p[0]),back,d,None))
X=np.array([r[:2] for r in R]); keep=np.ones(len(X),bool)
for i,j in cKDTree(X).query_pairs(1.): keep[j]&=not keep[i]
n['mapped twice']=int((~keep).sum()); q=np.load('work/points.npy'); dot=cKDTree(q[q[:,2]==5,:2]); prop=[sh.make_valid(sh.transform(sh.geometry.shape(a['multipolygon']),planim.model)) for a in json.load(open('raw/play/props.json')) if 'multipolygon' in a]; PT=sh.STRtree(prop); inp=np.zeros(len(X),bool); inp[PT.query(sh.points(X),predicate='intersects')[0]]=1
b=keep&~inp&(dot.query(X)[0]<15); n['already on the city’s list']=int(b.sum()); keep&=~b
fp=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); b=np.zeros(len(X),bool); b[sh.STRtree(fp).query(sh.points(X),predicate='intersects')[0]]=1; n['under a building’s outline']=int((b&keep).sum()); keep&=~b
R=[r for r,k in zip(R,keep) if k]; X,inp=X[keep],inp[keep]
# which way each one faces: as mapped, or toward the pavement beside it and square with its neighbors
D=rasterio.open('raw/cover/cover3ft.tif'); S=D.read(1); T=D.transform
def hard(x,y): a,b=cover.inverse(x,y); r=np.floor((T.f-b)/-T.e).astype(int); c=np.floor((a-T.c)/T.a).astype(int); return np.isin(S[np.clip(r,0,D.height-1),np.clip(c,0,D.width-1)],(6,7))
A=np.arange(24)*np.pi/12; V=np.zeros((len(X),2)); 
for d in (1.1,1.8,2.6): V+=(hard(X[:,None,0]+d*np.cos(A),X[:,None,1]+d*np.sin(A))[...,None]*np.c_[np.cos(A),np.sin(A)]).sum(1)
K=cKDTree(X); ang=np.zeros(len(X)); how=collections.Counter(); import pickle
rw=pickle.load(open('work/pl_roadbed.pkl','rb'))[1]; RB=np.array(list(sh.get_parts(sh.boundary(sh.make_valid(sh.from_wkb(rw))))),object); pt=sh.points(X); i=sh.STRtree(RB).nearest(pt); cp=sh.get_coordinates(sh.line_interpolate_point(RB[i],sh.line_locate_point(RB[i],pt)))
for i,r in enumerate(R):
    v=V[i]; row=r[4]
    if r[3] is not None: ang[i]=np.pi/2-np.radians(r[3]); how['as mapped']+=1; continue
    if row is None:
        k=[j for j in K.query_ball_point(X[i],5.5) if j!=i]
        if k: d=X[k]-X[i]; l=np.hypot(*d.T); j=np.argmin(l); row=np.arctan2(d[j,1],d[j,0]) if 1.1<l[j] else None
    if np.hypot(*v)<2: v=(cp[i]-X[i]); how['toward the street']+=1
    else: how['toward the pavement']+=1
    a=np.arctan2(v[1],v[0])
    if row is not None:
        o=[row+np.pi/2,row-np.pi/2]; c=[np.cos(q-a) for q in o]
        if max(c)>.35: a=o[int(np.argmax(c))]
    ang[i]=a
z=parks.Ground()(X[:,0],X[:,1]); back=np.array([0 if r[2]=='no' else 1 if r[2]=='yes' else 2 for r in R]); o=np.lexsort((X[:,1],X[:,0]//200))
B=np.zeros(len(X),[('x','<f4'),('y','<f4'),('z','<i2'),('a','u1'),('f','u1')]); B['x'],B['y'],B['z'],B['a'],B['f']=X[:,0],X[:,1],np.round(z*100),np.round(ang/(2*np.pi)*256).astype(int)%256,back|(inp<<2)
B[o].tofile('site/benches.bin'); info=dict(all=len(X),parks=int(inp.sum()),backs=np.bincount(back,minlength=3).tolist(),left=dict(n),faces=dict(how)); json.dump(info,open('work/benches.json','w')); print(info)
