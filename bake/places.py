"""Little Island and the plantings on the High Line, neither of which is in the city's 2022 planimetric map or its tree list.
Little Island: outline, paths, lawns, stage, bridges and trees from OpenStreetMap. The builders' published range, 15 to 62 feet above the water, and OpenStreetMap's height for the tallest hill set its slopes; the rest of the relief is estimated.
The High Line: beds are where the city's 2017 land cover survey saw plants on the deck, plus the gardens on OpenStreetMap; trees and benches are OpenStreetMap's.
Run after bridges.py. `python bake/places.py --fetch` downloads both maps again. Writes site/places.bin."""
import sys; sys.path.insert(0,'bake'); import json,gzip,os,pickle,subprocess,numpy as np,shapely as sh,rasterio,planim,bridges,solids as so,osmparts as op
from rasterio.features import shapes
from dem_check import at
OSM='https://overpass-api.de/api/interpreter'; Q={'little':'(way(40.7412,-74.0125,40.7432,-74.0085);relation(40.7412,-74.0125,40.7432,-74.0085);node(40.7412,-74.0125,40.7432,-74.0085)[~"."~"."];);','high':'(way(40.7390,-74.0095,40.7560,-73.9985)[leisure];way(40.7390,-74.0095,40.7560,-73.9985)[landuse];way(40.7390,-74.0095,40.7560,-73.9985)[natural];way(40.7390,-74.0095,40.7560,-73.9985)[layer][highway];relation(40.7390,-74.0095,40.7560,-73.9985)[leisure];node(40.7390,-74.0095,40.7560,-73.9985)[natural=tree];node(40.7390,-74.0095,40.7560,-73.9985)[amenity=bench];);'}
if '--fetch' in sys.argv:
    os.makedirs('raw/places',exist_ok=True)
    for k,q in Q.items(): subprocess.run(['curl','-fsS','-m','120','-A','city-model/1.0','--data-urlencode','data=[out:json][timeout:90];'+q+'out body geom;',OSM,'-o',f'raw/places/{k}_osm.json'],check=True)
rng=np.random.default_rng(7); M=lambda e:planim.model(np.array([[p['lon'],p['lat']] for p in e['geometry']]))[:,:2]
def read(k):
    E=json.load(open(f'raw/places/{k}_osm.json'))['elements']; A,L,N=[],[],[]
    for e in E:
        t=e.get('tags',{})
        if e['type']=='node' and t: N.append((t,planim.model(np.array([[e['lon'],e['lat']]]))[0,:2]))
        elif e['type']=='way' and t and len(e.get('geometry',()))>1:
            c=M(e); shut=len(c)>3 and (c[0]==c[-1]).all()
            if shut and (t.get('area')=='yes' or not t.get('highway') or t.get('highway')=='pedestrian') and not t.get('barrier'): A.append((t,sh.make_valid(sh.polygons(c)),e['id']))
            else: L.append((t,sh.linestrings(c),e['id']))
        elif e['type']=='relation' and t:
            o=[sh.linestrings(M(m)) for m in e['members'] if m.get('geometry') and len(m['geometry'])>1 and m.get('role')!='inner']; i=[sh.linestrings(M(m)) for m in e['members'] if m.get('geometry') and len(m['geometry'])>1 and m.get('role')=='inner']
            g=sh.union_all(sh.get_parts(sh.polygonize(o))) if o else sh.Polygon()
            if i: g=g.difference(sh.union_all(sh.get_parts(sh.polygonize(i))))
            if g.area>1: A.append((t,g,e['id']))
    return A,L,N
# colors; the fourth number says what the shader does with it: 0 plain, 1 grass, 2 planting
LAWN,BED,PATH,WOOD,STONE,ROCK,POT,STEEL,PLANK=(118,142,84,1),(110,128,78,2),(196,188,172,0),(158,128,98,0),(172,166,154,0),(128,124,116,0),(197,193,184,0),(92,88,84,0),(186,182,174,0)
V,C=[],[]
def put(T,c):
    if len(T): V.append(np.asarray(T,float)); C.append(np.tile(np.array(c,np.uint8),(len(T),1)))
def drape(P,H,c,step=3.,lift=0.):
    "a flat outline laid over a surface, cut into small pieces so it follows the slope"
    P=sh.set_precision(sh.make_valid(P),.01)
    if P.area<.2: return
    x0,y0,x1,y1=np.floor(np.array(P.bounds)/step)*step; gx,gy=np.meshgrid(np.arange(x0,x1+step,step),np.arange(y0,y1+step,step)); cell=sh.box(gx.ravel(),gy.ravel(),gx.ravel()+step,gy.ravel()+step); sh.prepare(P)
    q=sh.intersection(cell[sh.intersects(P,cell)],P)
    T=[op.tri(g) for g in sh.get_parts(q) if g.geom_type=='Polygon' and g.area>.004]
    T+= [op.tri(h) for g in q if g.geom_type=='GeometryCollection' for h in g.geoms if h.geom_type=='Polygon' and h.area>.004]
    if not T: return
    T=np.concatenate(T); z=H(T.reshape(-1,2)).reshape(len(T),3,1)+lift; T=np.concatenate([T[...,:2],z],2); n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])[:,2]<0; T[n]=T[n][:,::-1]; put(T,c)
def curb(line,H,h,w,c,step=4.):
    "a low wall or railing along a line"
    for l in sh.get_parts(sh.segmentize(line,step)):
        p=sh.get_coordinates(l); z=H(p)
        for a,b,za,zb in zip(p,p[1:],z,z[1:]):
            d=b-a; k=np.hypot(*d)
            if k<.05: continue
            n=np.array([-d[1],d[0]])/k*w/2; f=lambda q,o,z:[*(q+o),z]; A=[f(a,n,za-.1),f(b,n,zb-.1),f(b,n,zb+h),f(a,n,za+h)]; B=[f(a,-n,za-.1),f(b,-n,zb-.1),f(b,-n,zb+h),f(a,-n,za+h)]; put(np.concatenate([so.quad(*A[::-1]),so.quad(*B),so.quad(B[3],B[2],A[2],A[3])]),c)
trees,items,out,info=[],[],[],{}
def close(name):
    "writes what has been drawn so far, in squares small enough for short coordinates"
    T=np.concatenate(V); K=np.concatenate(C); n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); a=np.linalg.norm(n,axis=1); ok=a>1e-5; T,K,n=T[ok],K[ok],(n[ok]/a[ok,None]); sq=np.floor(T.mean(1)[:,:2]/500).astype(int); print(name,'triangles',len(T))
    for u in np.unique(sq,axis=0):
        w=(sq==u).all(1); t,k,m=T[w],K[w],n[w]; c=np.round((t.min((0,1))+t.max((0,1)))[:2]/2); v=np.c_[(t.reshape(-1,3)-[*c,0])*50,np.zeros(len(t)*3)].round().astype('<i2')
        out.append((dict(name=name,x=float(c[0]),y=float(c[1]),n=len(v),r=float(np.abs(t[...,:2]-c).max()),z=[float(t[...,2].min()),float(t[...,2].max())]),v.tobytes(),np.c_[np.repeat((m*127).round().astype(np.int8),3,0),np.zeros(len(v),np.int8)].tobytes(),np.repeat(k,3,0).tobytes()))
    V.clear(); C.clear()
def bushes(P,H,per,h0,h1):
    "low plants scattered over a bed"
    for g in sh.get_parts(P):
        if g.geom_type!='Polygon' or g.area<1.5: continue
        x0,y0,x1,y1=g.bounds; n=int((x1-x0)*(y1-y0)/per)+1; p=rng.uniform([x0,y0],[x1,y1],(n,2)); p=p[sh.contains_xy(sh.buffer(g,-.25),p)]
        for q,z in zip(p,H(p) if len(p) else []): h=rng.uniform(h0,h1); trees.append((*q,z-.05,h,rng.uniform(.45,.62)*max(h,.8),0,int(rng.choice([0,0,7,9,12]))))

# ---- Little Island
A,L,N=read('little'); isl=next(g for t,g,i in A if i==833335529); amph=next(g for t,g,i in A if t.get('name')=='The Amph'); named={t['name']:p for t,p in N if t.get('name')}
LOW=5.2; hills=[(named['Signe Mountain'],18.9,30.,34.),(named['Northwest Overlook'],12.4,22.,27.),(named['Southeast Overlook'],10.4,13.,13.)]
def ground(p):
    p=np.asarray(p,float).reshape(-1,2); h=np.full(len(p),LOW)
    for c,top,s,_ in hills: h=np.maximum(h,LOW+(top-LOW)*np.exp(-(np.hypot(*(p-c).T)/s)**2)) if False else h+(top-LOW)*np.exp(-(np.hypot(*(p-c).T)/s)**2)
    return h
sh.prepare(amph); e=np.array(amph.centroid.coords[0]); river=np.array([np.cos(np.radians(151)),np.sin(np.radians(151))]); s_=(sh.get_coordinates(amph)-e)@river; lo,hi=s_.min(),s_.max()
def bowl(p): # wooden rows stepping down to a stage at the water's edge
    f=np.clip((hi-(np.asarray(p).reshape(-1,2)-e)@river)/(hi-lo),0,1); return 4.7+np.floor(np.clip((f-.36)/.64,0,1)*11)*.42
near_=lambda p:sh.distance(amph,sh.points(p))
def H(p):
    p=np.asarray(p,float).reshape(-1,2); h=ground(p); d=near_(p); q=bowl(p); k=np.clip(d/7,0,1); return np.where(d<=0,q,h*k+np.minimum(np.maximum(h,q),q+.6)*(1-k))
used=amph; layers=[]
for t,g,i in A:
    if i==833335529 or t.get('name')=='The Amph' or g.area>.7*isl.area or t.get('building') or t.get('man_made')=='bridge' or g.intersection(isl).area<.6*g.area: continue
    k=ROCK if t.get('natural')=='bare_rock' else BED if t.get('natural')=='scrub' or t.get('leisure')=='garden' else LAWN if t.get('landuse')=='grass' or t.get('natural')=='grassland' else {'wood':WOOD,'paving_stones':STONE}.get(t.get('surface'),PATH) if t.get('highway') or t.get('leisure')=='outdoor_seating' else None
    if k: layers.append((k,g))
walk=[]
for t,g,i in L:
    if t.get('highway') in('footway','steps','path','corridor') and g.intersection(isl).length>.7*g.length: walk.append(({'wood':WOOD,'stepping_stones':ROCK,'paving_stones':STONE}.get(t.get('surface'),PATH),sh.buffer(g,1.0 if t['highway']=='steps' else 1.45,cap_style='flat')))
for k,g in walk[::-1]+[q for q in layers if q[0] in(PATH,WOOD,STONE)]+[q for q in layers if q[0]==ROCK]+[q for q in layers if q[0]==LAWN]+[q for q in layers if q[0]==BED]:
    g=g.intersection(isl).difference(used); drape(g,H,k,2.5); used=used.union(g)
    if k==BED: bushes(g,H,2.6,.6,1.9)
rest=isl.difference(used); drape(rest,H,LAWN,2.5); drape(amph,bowl,WOOD,.6)
bushes(rest.difference(sh.buffer(used,.3)),H,9.,.5,1.3)
# the concrete pots: 132 of them, in cells as even as the outline allows
B=isl.bounds; best=None
for s,o in ((s,o) for s in np.arange(8.2,10.4,.02) for o in (0,.25,.5,.75)):
    gx,gy=np.meshgrid(np.arange(B[0]-s+o*s,B[2]+s,s),np.arange(B[1]-s,B[3]+s,s*.866)); gx[1::2]+=s/2; p=np.c_[gx.ravel(),gy.ravel()]; p=p[sh.contains_xy(sh.buffer(isl,-1.),p)]
    if best is None or abs(len(p)-132)<abs(len(best)-132): best=p
p=best+rng.uniform(-1.1,1.1,best.shape); cells=[g.intersection(isl) for g in sh.get_parts(sh.voronoi_polygons(sh.multipoints(p),extend_to=sh.buffer(isl,30)))]; cells=[max(sh.get_parts(g),key=lambda q:q.area) for g in cells if g.area>.2]
for g in cells:
    q=sh.buffer(sh.buffer(g,-.9),.75); g=q if not q.is_empty else sh.buffer(g,-.1)
    g=max(sh.get_parts(g),key=lambda q:q.area); c=np.array(g.centroid.coords[0]); a=np.arange(20)*2*np.pi/20; ring=np.array([sh.get_coordinates(sh.LineString([c,c+40*np.array([np.cos(q),np.sin(q)])]).intersection(g))[-1] for q in a]); z=np.maximum(H(ring)+np.where(sh.distance(isl.boundary,sh.points(ring))<1.3,.12,-.45),4.45); m=z.min(); R=[]
    for f,dz in ((.10,-99),(.10,-5.4),(.2,-4.3),(.46,-3.0),(.74,-1.9),(.93,-.8),(1.,0.)): r=c+(ring-c)*f; w=np.clip(f*1.3-.25,0,1); zz=np.where(dz<-90,-6.,m+(z-m)*w+dz); R.append(np.c_[r,np.maximum(zz,-6.)] if dz>-90 else np.c_[r,np.full(20,-6.)])
    put(so.loft(R,(False,False)),POT)
for t,g,i in A:
    if t.get('man_made')!='bridge' or g.distance(isl)>4: continue
    c=sh.get_coordinates(g); far=c[np.argmax(sh.distance(isl,sh.points(c)))]; d0=isl.distance(sh.Point(far)); zf=max(float(at(*far[:,None])[0]),2.2); r=lambda p:zf+(H(p).clip(4.6,6.4)-zf)*(1-np.clip(sh.distance(isl,sh.points(p))/d0,0,1))
    g=g.difference(isl); drape(g,r,PLANK,3,.1); drape(g,r,POT,3,-.45); curb(g.boundary.difference(sh.buffer(isl,1.)),r,1.15,.1,STEEL)
curb(isl.exterior if hasattr(isl,'exterior') else isl.boundary,H,1.0,.06,STEEL,5.)
n=0
for t,p in N:
    if not isl.contains(sh.Point(p)): continue
    if t.get('natural')=='tree': con=t.get('leaf_type')=='needleleaved'; h=rng.uniform(4.5,7.5); trees.append((*p,H(p)[0],h,h*(.2 if con else .3),4 if con else 0,16 if con else int(rng.choice([0,3,5,9])))); n+=1
    elif t.get('amenity')=='bench': items.append(('bench',*p,H(p)[0],float(np.arctan2(*(np.array(isl.centroid.coords[0])-p)[::-1])+np.pi)))
info['little']=dict(acres=isl.area*10.7639/43560,pots=len(cells),trees=n); close('Little Island')

# ---- the High Line
A,L,N=read('high'); d,G=bridges.load(); D=pickle.load(open('work/decks.pkl','rb')); T=sh.STRtree(G); hl=[g for t,g,i in L if t.get('name') in('High Line','Spur')]; ids=sorted({int(k) for l in hl for k in T.query(l,predicate='intersects')}); U=sh.union_all([sh.make_valid(G[i]) for i in ids]); sh.prepare(U)
W=np.concatenate([t[0][t[1]] for i in ids for v in D[i][0].values() for t in v]); F=sh.STRtree(sh.polygons(W[...,:2]))
def top(p): # the height of the deck as it's drawn
    p=np.asarray(p,float).reshape(-1,2); _,k=F.query_nearest(sh.points(p),all_matches=False); a,b,c=W[k].transpose(1,0,2); u,v,w=(b-a)[:,:2],(c-a)[:,:2],p-a[:,:2]; q=u[:,0]*v[:,1]-u[:,1]*v[:,0]; q=np.where(abs(q)<1e-9,1e-9,q); s=np.clip((w[:,0]*v[:,1]-w[:,1]*v[:,0])/q,0,1); t=np.clip((u[:,0]*w[:,1]-u[:,1]*w[:,0])/q,0,1); return a[:,2]+s*(b-a)[:,2]+t*(c-a)[:,2]
FT=.3048006096; b=np.array(U.bounds)/FT+[912000,119000,912000,119000]
with rasterio.open('raw/cover/cover3ft.tif') as r:
    w=rasterio.windows.from_bounds(*b,r.transform).round_offsets().round_lengths(); k,tr,_=r.read(window=w); aff=r.window_transform(w)
back=lambda X:(X-[912000,119000])*FT; plant=((k==2)|(tr>12)).astype('uint8'); beds=sh.union_all([sh.transform(sh.geometry.shape(g),back) for g,v in shapes(plant,transform=aff) if v]); beds=sh.buffer(sh.buffer(sh.buffer(beds,.5),-.9),.4)
seen=beds.intersection(U).area; beds=beds.union(sh.union_all([g for t,g,i in A if t.get('leisure')=='garden' or t.get('landuse') in('grass','flowerbed')])); paths=sh.union_all([sh.buffer(l,1.35) for l in hl]+[sh.buffer(g,1.) for t,g,i in L if t.get('highway')=='footway' and t.get('layer') in('2','3') and U.contains(sh.Point(g.interpolate(.5,normalized=True)))])
edge=sh.buffer(U,-.35); beds=beds.intersection(edge).difference(paths); beds=sh.union_all([g for g in sh.get_parts(beds) if g.geom_type=='Polygon' and g.area>3]); drape(beds,top,BED,3.,.24); curb(sh.simplify(beds,.3).boundary,top,.22,.1,STEEL,3.); drape(edge.difference(sh.buffer(beds,.02)).intersection(sh.buffer(paths,4.)),top,PLANK,3.,.06)
bushes(beds,lambda p:top(p)+.24,2.8,.5,1.5); curb(sh.simplify(U,.15).boundary,top,1.0,.08,STEEL,5.); n=m=0; J=sh.union_all(hl)
for t,p in N:
    if not U.contains(sh.Point(p)): continue
    if t.get('natural')=='tree': h=rng.uniform(4.,7.5); trees.append((*p,top(p)[0]+.2,h,h*.27,0,int(rng.choice([0,3,5,7,9])))); n+=1
    elif t.get('amenity')=='bench': q=J.interpolate(J.project(sh.Point(p))); items.append(('bench',*p,top(p)[0]+.06,float(np.arctan2(q.y-p[1],q.x-p[0])+np.pi))); m+=1
info['high']=dict(beds=beds.area*10.7639/43560,surveyed=seen*10.7639/43560,trees=n,benches=m,acres=U.area*10.7639/43560); close('High Line')
t=np.array([q[:7] for q in trees]); head=dict(parts=[o[0] for o in out],trees=[[round(float(v),2) for v in q[:5]]+[q[5],q[6]] for q in trees],items=[[q[0],*[round(float(v),2) for v in q[1:]]] for q in items],info=info)
h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); b=np.uint32(len(h)).tobytes()+h+b''.join(o[1]+o[2]+o[3] for o in out); open('site/places.bin','wb').write(gzip.compress(b,9,mtime=0)); print(info,'trees and plants',len(trees),'benches',len(items),'KB',os.path.getsize('site/places.bin')//1024)
