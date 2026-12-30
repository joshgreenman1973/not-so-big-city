"""Pedestrian plazas, open streets, licensed outdoor dining and the hours of part-time bus lanes, all from city records. `--fetch` downloads them again.
The places, names, schedules and hours are the city's. Tables, planters, barriers and platforms are drawn; how many there are and where they stand inside a plaza is a guess. Run after deliver.py. Writes site/streetlife.json."""
import sys; sys.path.insert(0,'bake'); import json,csv,os,re,subprocess,datetime,collections,numpy as np,shapely as sh,planim,osmparts as op
from dem_check import at
SRC=dict(plazas='k5k6-6jex.geojson',open_streets='uiay-nctu.geojson',dining='fpeh-f7ci.csv')
if '--fetch' in sys.argv:
    os.makedirs('raw/places',exist_ok=True)
    for k,f in SRC.items(): subprocess.run(['curl','-fsS','--retry','4','--retry-all-errors','--retry-delay','5','-m','120',f'https://data.cityofnewyork.us/resource/{f}?$limit=20000','-o',f'raw/places/{k}.{f.split(".")[1]}'],check=True)
from doors import *
rng=np.random.default_rng(11); M=lambda c:planim.model(np.array(c,float)[:,:2])[:,:2]; feats=lambda k:json.load(open(f'raw/places/{k}.geojson'))['features']; dm=lambda a:np.round(np.asarray(a)*10).astype(int).ravel().tolist()
def geom(g): return sh.make_valid(sh.transform(sh.geometry.shape(g),lambda p:planim.model(p)[:,:2]))
G=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); G=np.array([g if g is not None else sh.Point() for g in G],object); FT=sh.STRtree(G)
# plazas: the paved surface, cut small enough to follow the ground, and tables, umbrellas and planters
P=[]
for f in feats('plazas'):
    g=geom(f['geometry']); p=f['properties']; g=g.difference(sh.union_all(G[FT.query(g)])) if len(FT.query(g)) else g; g=sh.union_all([q for q in sh.get_parts(g) if q.geom_type=='Polygon'])
    x0,y0,x1,y1=np.floor(np.array(g.bounds)/5)*5; gx,gy=np.meshgrid(np.arange(x0,x1+5,5),np.arange(y0,y1+5,5)); c=sh.intersection(sh.box(gx.ravel(),gy.ravel(),gx.ravel()+5,gy.ravel()+5),g)
    T=[op.tri(sh.simplify(h,.05)) for q in c for h in sh.get_parts(q) if h.geom_type=='Polygon' and h.area>.05]; T=np.concatenate([t for t in T if len(t)]).reshape(-1,2); Z=at(*T.T); T,Z=(T,np.where(np.isfinite(Z),Z,np.nanmedian(Z)))
    inn=sh.buffer(g,-1.9); I=[]; n=min(70,int(inn.area/42)); q=rng.uniform([x0,y0],[x1,y1],(max(60,int((x1-x0)*(y1-y0)/2)),2)); q=q[sh.contains_xy(inn,q)] if not inn.is_empty else q[:0]; kept=[]
    for v in q:
        if len(kept)>=n: break
        if all(np.hypot(*(v-w))>3.6 for w in kept): kept.append(v); I.append((*v,rng.uniform(0,3.1),int(rng.random()<.5)))
    for r in sh.get_parts(sh.buffer(g,-.75).boundary):
        for s in np.arange(4,r.length-2,9.):
            a,b=np.array(r.interpolate(s).coords[0]),np.array(r.interpolate(s+.5).coords[0]); I.append((*a,np.arctan2(*(b-a)[::-1])-np.pi/2,2))
    I=[(x,y,float(at(np.array([x]),np.array([y]))[0]),a,k) for x,y,a,k in I]; c=g.centroid
    P.append(dict(n=p['plazaname'],by=p.get('partner') or '',x=round(c.x),y=round(c.y),r=round(float(np.hypot(x1-x0,y1-y0)/2+8)),ft=round(g.area*10.7639),v=dm(np.c_[T,Z]),i=[v for x,y,z,a,k in I for v in (*dm([x,y,z]),round(a*1000),k)]))
print('plazas',len(P),'acres',round(sum(p['ft'] for p in P)/43560,1),'items',sum(len(p['i'])//5 for p in P))
# open streets: when each is closed to cars, by weekday from Sunday, and between which days of the year
O=[]; mins=lambda t:int(t[:2])*60+int(t[3:5]); doy=lambda t:datetime.date.fromisoformat(t[:10]).timetuple().tm_yday
for f in feats('open_streets'):
    p=f['properties']; d=[[mins(p[f'appr{k}ope']),mins(p[f'appr{k}clo'])] if p.get(f'appr{k}ope') and p.get(f'appr{k}clo') else 0 for k in ('sun','mon','tue','wed','thu','fri','sat')]
    if not any(d) or not f['geometry']: continue
    a,b=p.get('apprstartd'),p.get('apprenddat'); long=not a or not b or (datetime.date.fromisoformat(b[:10])-datetime.date.fromisoformat(a[:10])).days>=330; c=f['geometry']['coordinates']
    for l in (c if f['geometry']['type']=='MultiLineString' else [c]): O.append(dict(p=dm(M(l)),d=d,s=0 if long else [doy(a),doy(b)],k={'approvedFull':0,'approvedLimited':1,'approvedFullSchools':2}[p['reviewstat']],n=p['appronstre'].title(),by=p.get('orgname') or ''))
print('open streets',len(O),'km',round(sum(np.hypot(*np.diff(np.array(o['p']).reshape(-1,2)/10,axis=0).T).sum() for o in O)/1000,1))
# licensed cafes: roadway ones in the parking lane, sidewalk ones against the building
D=[d for d in csv.DictReader(open('raw/places/dining.csv')) if d['license_status']=='Issued' and d['latitude'] and d['license_expiration_date'][:10]>=datetime.date.today().isoformat() and d['borough']]
XY=M([(d['longitude'],d['latitude']) for d in D]); i_=door(XY,k=30,far=55); C_=[]; lost=collections.Counter(); seen=set(); W=sh.STRtree(G)
SPOT=json.load(open('bake/diningspots.json')) # bake/dining.py: places against the surveyed curb
for d,p,i in zip(D,XY,i_):
    deep=2.2; road=d['license_type']=='Roadway'; name=(d['assumed_name_s'] or '').split(',')[0].strip()
    if i<0: lost['no street']+=1; continue
    sg=1 if (p-C[i])@RT[i]>0 else -1; q=stop(CH[i],S[i],i,sg); u=D_=np.array([DX[i],DY[i]]); n=RT[i]*sg
    if road and (sp:=SPOT.get(f'{round(p[0])},{round(p[1])}')) is not None:
        if not sp: lost['no room at the curb']+=1; continue
        v=np.array(sp[:2]); k=1; deep=sp[3]; n=np.array([np.cos(sp[2]),np.sin(sp[2])])
    elif road:
        if not q: lost['corner']+=1; continue
        o=C[i]+u*(q[0]-S[i]); c=curb[park.query_ball_point(o+n*(abs(SIDE[i])+1.5),14)]; la=(c-o)@n if len(c) else np.zeros(0); la=la[la>1]
        m=np.median(la) if len(la) else abs(q[1])-1.6 if sg>0 else abs(q[1])-1.3
        if m<1.8: lost['no room']+=1; continue
        v=o+n*m; k=1
    else:
        o=C[i]+u*((p-C[i])@u); ray=sh.LineString([o,o+n*45]); h=[ray.intersection(G[j]) for j in W.query(ray,predicate='intersects')]; dist=min((sh.Point(o).distance(g) for g in h),default=0)
        if dist<4: lost['no wall']+=1; continue
        v=o+n*(dist-.95); k=0
    key=(k,round(v[0]/4),round(v[1]/4))
    if key in seen: lost['same spot']+=1; continue
    seen.add(key); C_.append((name.title() if name.isupper() else name,k,*v,float(at(v[:1],v[1:])[0]),float(np.arctan2(n[1],n[0])),deep))
print('cafes',len(C_),'roadway',sum(c[1] for c in C_),'left out',dict(lost))
# bus lanes that keep hours
def hours(h,days):
    h=(h or '').upper().replace('MIDNIGHT','12AM'); r=[]
    for a in re.findall(r'(\d+)(?::(\d+))?\s*(AM|PM)\s*-\s*(\d+)(?::(\d+))?\s*(AM|PM)',h): f=lambda x,m,z:(int(x)%12+12*(z=='PM'))*60+int(m or 0); s,e=f(*a[:3]),f(*a[3:]); r.append([s,e if e>s else 1440])
    w=[1,2,3,4,5] if re.search('MON *- *FRI',(days or '').upper()) else [1,2,3,4,5,6] if re.search('MON *- *SAT',(days or '').upper()) else list(range(7))
    if '24' in h: r=[[0,1440]]
    return r,w
FACE=dict(NB=(.48,.88),SB=(-.48,-.88),EB=(.88,-.48),WB=(-.88,.48)); B=[]; km=0; odd=collections.Counter()
for f in json.load(open('raw/traffic/bus_lanes.geojson'))['features']:
    if not f['geometry']: continue
    p=f['properties']; r,w=hours(p.get('hours'),p.get('days'))
    if not r: odd[(p.get('hours'),p.get('days'))]+=1; continue
    if r==[[0,1440]] and len(w)==7: continue
    for l in ([f['geometry']['coordinates']] if f['geometry']['type']=='LineString' else f['geometry']['coordinates']): m=M(l); km+=np.hypot(*np.diff(m,axis=0).T).sum()/1000; g=FACE.get(p.get('direction')); B.append(dict(p=dm(m),r=r,w=w,**({'f':g} if g else {})))
print('part-time bus lanes',len(B),'km',round(km,1),'hours not given or unreadable',dict(odd))
info=dict(plazas=len(P),acres=round(sum(p['ft'] for p in P)/43560,1),open=len(O),roadway=sum(c[1] for c in C_),sidewalk=sum(1-c[1] for c in C_),licensed=len(D),bus=round(km,1))
json.dump(dict(info=info,plazas=P,open=O,cafes=[[c[0],c[1],*dm(c[2:5]),round(c[5]*1000)]+([16] if c[1] and c[6]<2 else []) for c in C_],bus=B),open('site/streetlife.json','w'),separators=(',',':'),ensure_ascii=False); print(info,os.path.getsize('site/streetlife.json')//1024,'KB')
