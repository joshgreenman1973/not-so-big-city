"""Everything the 2017 laser scan saw standing in the city's courts and playgrounds, and around home plates and goals. First gathers the courts and fields:
the Parks Department's file, then the city's planimetric courts and OpenStreetMap's pitches where that file has none. Then streams the scan at full detail for just
those places and keeps each point's height above the ground (work/parks/scan). facilities() is also used by parks.py."""
import sys; sys.path.insert(0,'bake'); import json,io,os,time,pickle,collections,numpy as np,shapely as sh,planim
from multiprocessing import Pool
from concurrent.futures import ThreadPoolExecutor
KIND=dict(BKB='basketball',HDB='handball',TNS='tennis',SFB='softball',BSB='baseball',SCR='soccer',VLB='volleyball',FTB='football',TRK='track',MPPA='multi',CRK='cricket',BOC='bocce',HKY='hockey',PKB='pickleball',NTB='netball',RBY='rugby',FFB='football')
OSMK=dict(basketball='basketball',american_handball='handball',handball='handball',tennis='tennis',baseball='baseball',softball='softball',soccer='soccer',volleyball='volleyball',beachvolleyball='volleyball',american_football='football',pickleball='pickleball',boules='bocce',cricket='cricket',roller_hockey='hockey',table_tennis='tabletennis')
PLAN={491010:'basketball',491020:'basketball',491030:'handball',491040:'hockey',491060:'tennis',491070:'volleyball',492000:'football',493000:'soccer'}
def poly(e):
    if e['type']=='way' and len(e.get('geometry',[]))>3: g=[(q['lon'],q['lat']) for q in e['geometry']]; return sh.make_valid(sh.transform(sh.Polygon(g),planim.model)) if g[0]==g[-1] else None
    if e['type']=='relation':
        r=[[(q['lon'],q['lat']) for q in m['geometry']] for m in e.get('members',[]) if m.get('role')=='outer' and m.get('geometry')]; L=sh.ops.polygonize([sh.LineString(x) for x in r if len(x)>1]) if r else []; L=list(L); return sh.make_valid(sh.transform(sh.unary_union(L),planim.model)) if L else None
def osm(): return json.load(open('raw/parks/osm.json'))['elements']
def largest(g): return max(sh.get_parts(g),key=lambda q:q.area) if g.geom_type!='Polygon' else g
def facilities():
    F=[]
    for f in ('0','4000'):
        for a in json.load(open(f'raw/parks/athletic_{f}.json')):
            if a.get('featurestatus') not in ('Active','Closed Temporarily') or 'multipolygon' not in a: continue
            k=KIND.get(a.get('primary_sport')) or ('basketball' if a.get('basketball') else 'handball' if a.get('handball') else 'softball' if a.get('adult_softball') or a.get('ll_softball') else None)
            if not k: continue
            for g in sh.get_parts(sh.make_valid(sh.transform(sh.geometry.shape(a['multipolygon']),planim.model))):
                if g.geom_type=='Polygon' and g.area>12: F.append(dict(k=k,g=g,src=0,dim=a.get('dimensions') or '',surf=a.get('surface_type') or '',lit=bool(a.get('field_lighted')),prop=a.get('gispropnum') or '',also=[q for q in ('basketball','tennis','volleyball','pickleball','netball','hockey','cricket','adult_football','regulation_soccer','nonregulation_soccer') if a.get(q)]))
    def add(L):
        T=sh.STRtree([f['g'] for f in F]); new=[]
        for f in L:
            q=T.query(f['g'],predicate='intersects')
            if sum(F[i]['g'].intersection(f['g']).area for i in q)<.25*min(f['g'].area,max([F[i]['g'].area for i in q],default=1e9)): new.append(f)
        F.extend(new); return len(new)
    p=pickle.load(open('work/pl_park.pkl','rb')); L=[dict(k=PLAN[int(c)],g=largest(sh.make_valid(sh.from_wkb(w))),src=1,dim='Half Court' if c==491020 else '',surf='',lit=False,prop='',also=[]) for w,c in zip(p[1],p[3]) if int(c) in PLAN]; n1=add(L)
    L=[]
    for e in osm():
        t=e.get('tags',{}); 
        if t.get('leisure')!='pitch' or t.get('indoor')=='yes' or t.get('location') in ('roof','rooftop','indoor','underground'): continue
        k=OSMK.get((t.get('sport') or '').split(';')[0]); g=poly(e) if k else None
        if g is not None and g.area>10: L.append(dict(k=k,g=largest(g),src=2,dim='Half Court' if t.get('hoops')=='1' else '',surf=(t.get('surface') or '').replace('artificial_turf','Synthetic').replace('grass','Natural').capitalize(),lit=t.get('lit')=='yes',prop='',also=[],name=t.get('name','')))
    n2=add(L); print('courts and fields: Parks',len(F)-n1-n2,'planimetric',n1,'OpenStreetMap',n2,flush=True); return F
def playgrounds():
    P=[]
    for e in osm():
        t=e.get('tags',{})
        if t.get('leisure')!='playground' or t.get('indoor')=='yes' or t.get('access')=='private' and False: continue
        g=poly(e)
        if g is not None and g.area>15: P.append(dict(g=largest(g),name=t.get('name',''),roof=t.get('location') in ('roof','rooftop') or t.get('level') not in (None,'0')))
    return P+cityplay(P)
def cityplay(P):
    """Children's play areas on the city's own maps that OpenStreetMap doesn't outline: the Parks Department's Dedicated Children's Areas, then whole
    playgrounds and schoolyard playgrounds where its inventory lists swings or play structures and neither map draws a play area."""
    from shapely.geometry import shape
    m=lambda g:sh.make_valid(sh.transform(shape(g),planim.model)); T=sh.STRtree([p['g'] for p in P]); new=[]; D=json.load(open('raw/play/dca.json')); have=set()
    for d in D:
        if not d.get('shape'): continue
        have.add(d['gispropnum']); g=m(d['shape']); q=[P[i]['g'] for i in T.query(g,predicate='intersects')]; c=sum(a.intersection(g).area for a in q)/g.area
        if c>.5: continue
        g=largest(g.difference(sh.unary_union(q).buffer(1.5)) if q else g)
        if g.geom_type=='Polygon' and g.area>40: new.append(dict(g=g,name=d.get('publicname') or '',roof=False,prop=d['omppropid'] or d['gispropnum'],src='city'))
    kit=stock(); T2=sh.STRtree([p['g'] for p in P+new])
    for a in json.load(open('raw/play/props.json')):
        k=a['gispropnum']
        if a.get('typecategory') not in('Playground','Jointly Operated Playground') or 'multipolygon' not in a or not(kit.get(a.get('omppropid') or k,set())&{'swing','structure'}): continue
        g=m(a['multipolygon'])
        if len(T2.query(g.buffer(2),predicate='intersects')): continue
        new.append(dict(g=largest(g),name=a['signname'],roof=False,prop=a.get('omppropid') or k,src='whole'))
    print('from the city: ',collections.Counter(p['src'] for p in new)); return new
MAKERS={'Playground Environments','GameTime','Landscape Structures','New Adventure','Other Adventure','Miracle Adventure','Galaxy Adventure','Playworld Systems','Kompan','PFU','Old Adventure','Timberform','Columbia Cascade','Cable Climber','Obstacle Course','Rock Climbing Wall','Traditional Slides'}
def stock():
    "what the Parks Department's inventory lists at each property: swings, play structures (listed by maker) and so on"
    S=collections.defaultdict(set)
    for i in json.load(open('raw/play/inv.json')):
        if i.get('feature')=='Play Equipment' and i.get('prop_id'): S[i['prop_id']].add('swing' if i.get('type')=='Swings' else 'structure' if i.get('type') in MAKERS else i.get('type'))
    return S
def rect(g):
    c=np.asarray(sh.minimum_rotated_rectangle(g).exterior.coords)[:4]; a,b=c[1]-c[0],c[2]-c[1]
    if np.hypot(*a)<np.hypot(*b): a,b=b,a
    L,W=np.hypot(*a),np.hypot(*b); return c.mean(0),a/L,L,W
def home(g):
    "where a diamond's two long straight sides would meet, which way the middle of the outfield lies, how long the sides are, and how wide the corner is cut"
    c=np.asarray(g.simplify(1.).exterior.coords); d=np.diff(c,axis=0); l=np.hypot(*d.T); o=np.argsort(-l)
    for i in o[:3]:
        for j in o[:4]:
            if i==j or l[j]<9: continue
            u,v=d[i]/l[i],d[j]/l[j]; k=u[0]*v[1]-u[1]*v[0]
            if abs(k)<.85: continue
            t=((c[j]-c[i])[0]*v[1]-(c[j]-c[i])[1]*v[0])/k; p=c[i]+u*t; A,B=c[[i,i+1]],c[[j,j+1]]; a=A[np.hypot(*(A-p).T).argsort()]; b=B[np.hypot(*(B-p).T).argsort()]; ga,gb=np.hypot(*(a[0]-p)),np.hypot(*(b[0]-p))
            if max(ga,gb)>14: continue
            w=(a[1]-p)/np.hypot(*(a[1]-p))+(b[1]-p)/np.hypot(*(b[1]-p)); n=w/np.hypot(*w)
            if g.buffer(1).contains(sh.Point(p+n*max(15,ga+2))): return p,n,float(min(np.hypot(*(a[1]-p)),np.hypot(*(b[1]-p)))),float(np.hypot(*(a[0]-b[0])))
    return None
OUT='scan2' if '--diamonds' in sys.argv else 'scan3' if '--city' in sys.argv else 'scan'   # a second pass for just the ballfields
def areas(F,P):
    Z=[p['g'].buffer(1.5) for p in P if not p['roof']]
    for f in F:
        g=f['g']
        if f['k'] in ('basketball','handball','volleyball','tennis','netball'): Z.append(g.buffer(2.2))
        elif f['k'] in ('baseball','softball'):
            h=home(g)
            if h: Z.append(sh.Point(h[0]).buffer(15))
        elif f['k'] in ('football','soccer','multi','hockey','rugby'):
            c,u,L,W=rect(g); Z+=[sh.Point(c+u*L/2*s).buffer(7) for s in (-1,1)]
    return Z
def init():
    global lidar,pyproj,T,B,CO,ex,Z,TR; import lidar,pyproj
    T=pyproj.Transformer.from_crs(6539,6347,always_xy=True); B=pyproj.Transformer.from_crs(6347,6539,always_xy=True); CO=collections.defaultdict(list); ex=ThreadPoolExecutor(12)
    for k in lidar.H: d,x,y,z=map(int,k.split('-')); CO[(d,x,y)].append(k)
    Z=pickle.load(open(f'work/parks/areas_{OUT}.pkl','rb')); TR=sh.STRtree(Z)
def utm(x,y): return T.transform(np.asarray(x)/lidar.FT+lidar.X0,np.asarray(y)/lidar.FT+lidar.Y0)
def cell(a):
    import laspy; from scipy.spatial import cKDTree
    (cx,cy),ids=a; out=f'work/parks/{OUT}/{cx}_{cy}.npz'
    if os.path.exists(out): return 0,0
    s=lidar.SIZE/256; lo=np.array([lidar.CX+cx*s,lidar.CY+cy*s]); K=[k for d in range(9) for k in CO.get((d,cx>>(8-d),cy>>(8-d)),[])]; want=set()
    for i in ids:
        b=Z[i].bounds; x,y=utm([b[0],b[2],b[2],b[0]],[b[1],b[1],b[3],b[3]]); 
        for d in (9,10):
            q=lidar.SIZE/2**d; n=2**(d-8)
            for u in range(max(cx*n,int((min(x)-lidar.CX)//q)),min(cx*n+n-1,int((max(x)-lidar.CX)//q))+1):
                for v in range(max(cy*n,int((min(y)-lidar.CY)//q)),min(cy*n+n-1,int((max(y)-lidar.CY)//q))+1): want.update(CO.get((d,u,v),[]))
    P=[]; nb=0
    for d in ex.map(lidar.get,K+sorted(want)):
        nb+=len(d); l=laspy.read(io.BytesIO(d)); x,y=np.asarray(l.x),np.asarray(l.y); c=np.asarray(l.classification); m=(x>=lo[0])&(x<lo[0]+s)&(y>=lo[1])&(y<lo[1]+s)&(c!=7)&(c!=18)
        if m.any(): P.append(np.c_[x[m],y[m],np.asarray(l.z)[m],c[m]])
    if not P: np.savez_compressed(out,x=[],y=[],h=[],z=[]); return 0,nb
    P=np.concatenate(P); x,y=B.transform(P[:,0],P[:,1]); x=(np.asarray(x)-lidar.X0)*lidar.FT; y=(np.asarray(y)-lidar.Y0)*lidar.FT; U=sh.unary_union([Z[i] for i in ids]); sh.prepare(U); m=sh.contains_xy(U,x,y); x,y,z,c=x[m],y[m],P[m,2],P[m,3]; g=c==2
    if g.sum()<4: np.savez_compressed(out,x=[],y=[],h=[],z=[]); return 0,nb
    d,k=cKDTree(np.c_[x[g],y[g]]).query(np.c_[x,y],k=4); gz=np.median(z[g][k],axis=1); h=z-gz; w=(h>.25)&(h<40); np.savez_compressed(out,x=x[w].astype(np.float32),y=y[w].astype(np.float32),h=h[w].astype(np.float32),z=gz[w].astype(np.float32)); return int(w.sum()),nb
if __name__=='__main__':
    os.makedirs('work/parks/'+OUT,exist_ok=True); t=time.time(); F=facilities(); P=playgrounds(); print('playgrounds',len(P),'by sport',collections.Counter(f['k'] for f in F).most_common()); pickle.dump((F,P),open('work/parks/list.pkl','wb')); A=areas([f for f in F if f['k'] in('baseball','softball')],[]) if OUT=='scan2' else areas([],[p for p in P if p.get('src')]) if OUT=='scan3' else areas(F,P); pickle.dump(A,open(f'work/parks/areas_{OUT}.pkl','wb')); init(); J=collections.defaultdict(list); s=lidar.SIZE/256
    if OUT=='scan3': A=[z.difference(sh.unary_union([p['g'].buffer(1.5) for p in P if not p.get('src') and p['g'].distance(z)<9] or [sh.Point()])) for z in A]; pickle.dump(A,open(f'work/parks/areas_{OUT}.pkl','wb'))
    for i,z in enumerate(A):
        b=z.bounds; x,y=utm([b[0],b[2],b[2],b[0]],[b[1],b[1],b[3],b[3]])
        for u in range(int((min(x)-lidar.CX)//s),int((max(x)-lidar.CX)//s)+1):
            for v in range(int((min(y)-lidar.CY)//s),int((max(y)-lidar.CY)//s)+1): J[(u,v)].append(i)
    J=sorted(J.items(),key=lambda a:-len(a[1])); print(len(A),'places in',len(J),'cells',round(time.time()-t),'s',flush=True)
    if '--dry' in sys.argv: sys.exit()
    n=b=0
    with Pool(5,init) as p:
        for i,(k,q) in enumerate(p.imap_unordered(cell,J)):
            n+=k; b+=q
            if i%150==0 or i==len(J)-1: print(i+1,f'{n/1e6:.1f}M points kept, {b/1e9:.1f} GB read, {time.time()-t:.0f}s',flush=True)
    print('DONE',flush=True)
