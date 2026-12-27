"""Buildings that are too short, missing or already gone. Compares every building the model draws with finished new-building filings and signed-off demolitions at the city's
Department of Buildings and with OpenStreetMap, and fixes a building only when the records support it:
  file    the city's current building file has a height the model had thrown away (no ground elevation on record, or a laser scan that caught the building half built)
  map     OpenStreetMap contributors have mapped it, at a height within a quarter of the filing's
  filed   only the finished filing gives the new height; the outline is the city's or OpenStreetMap's
  lot     no map has the building's outline yet: the filing gives the height, and the outline is its tax lot drawn in until the floors add up to the floor area filed
  gone    torn down since the city last edited the outline, with nothing standing there in OpenStreetMap
  spike   a neighbor's tower leaked into a low building's roof
Writes work/newer/fix.pkl for reshape.py, far.py and explore.py, and work/newer/left.csv, the finished buildings it couldn't place.
Needs raw/newer (fetch_newer.py; 'near' and 'gone' are its OpenStreetMap lookups) and work/newer/drawn.pkl, the heights drawn before this step (python bake/newer.py scan)."""
import sys; sys.path.insert(0,'bake'); import os,json,re,pickle,collections,numpy as np,pandas as pd,shapely as sh,planim
from multiprocessing import Pool
f=lambda s:pd.to_numeric(s,errors='coerce'); fl1=lambda s:(lambda q:float(q[0]) if q else np.nan)(re.findall(r'[\d.]+',str(s or '')))
TOWER=622034; DARK=14
def scan1(k):
    from reshape import read
    S,_=read(k); 
    if 'bin' not in S: return []
    g=lambda n:np.asarray(S[n][0]).astype(np.int64)&65535; n=len(S['bin'][0]); nr=g('nr').ravel(); top=np.zeros(n)
    if 'rz' in S: z=g('rz').ravel()/100; s=np.r_[0,np.cumsum(nr)]; top=np.array([z[a:b].max() if b>a else 0 for a,b in zip(s,s[1:])])
    mi=g('mi').reshape(-1,2) if 'mi' in S else S['mi2'][0].astype(np.int64).reshape(-1,2) if 'mi2' in S else np.zeros((0,2),int); z=g('mv')[:,2]/100 if 'mv' in S else None; a=0
    for i,c in mi: top[i]=max(top[i],z[a:a+c].max() if c else 0); a+=c
    return list(zip(np.asarray(S['bin'][0]).ravel().tolist(),top.tolist()))
# At full height, by a published report, with the final certificate still to come (checked Dec. 27, 2026). Towers still going up stay out.
TOPPED={1090627:'989 Sixth Avenue: Mann Report, Aug. 21, 2025',1091798:'175 East 82nd Street: New York YIMBY forum, Feb. 23, 2026',1091782:'126 Lafayette Street: REBusinessOnline, Aug. 14, 2026',3429697:'450 Union Street: Thornton Tomasetti, Feb. 3, 2026',
        3430019:'372 Livingston Street: New York YIMBY, Aug. 2026',3335904:'370 Livingston Street: New York YIMBY, Aug. 2026',1053500:'35 West 125th Street: Mann Report, Sept. 14, 2026',2086657:'1760 Jerome Avenue: Aufgang Architects',1091835:'500 East 81st Street: CityRealty, March 12, 2026',3338188:'711 Grand Street: CityRealty'}
def filings():
    """New-building and demolition filings, one row for each job. A new building counts as finished when its own job has a certificate of occupancy, was signed off, or is listed as completed in City Planning's
    Housing Database. A sign-off on part of a job (its foundation, its crane) doesn't count, and neither does a certificate that belongs to another job at the same address."""
    n,o,c,d=(pd.DataFrame(json.load(open(f'raw/newer/{k}.json'))) for k in ('now','old','co','hdbdone')); c=c[c.job_type.str.contains('NEW BUILDING',case=False)]; has=set(c.job_filing_name.str.split('-').str[0])|set(d.job_number)
    main=n.job_filing_number.str.endswith('-I1'); n=n[main|n.job_type.eq('Full Demolition')]; job=n.job_filing_number.str.split('-').str[0]; nb=n.job_type.eq('New Building')
    a=pd.DataFrame(dict(kind=n.job_type.map({'New Building':'NB','Full Demolition':'DM'}),job=job,bin=f(n.bin),h=f(n.proposed_height)*.3048,fl=f(n.proposed_no_of_stories),lat=f(n.latitude),lon=f(n.longitude),done=np.where(nb,n.filing_status.eq('CO Issued')|job.isin(has)|f(n.bin).isin(TOPPED),n.filing_status.isin(['LOC Issued','Full Demolition Signed-off'])),date=n.signoff_date.fillna(n.current_status_date),bbl=f(n.bbl),addr=n.house_no+' '+n.street_name,sf=f(n.total_construction_floor_area),du=f(n.proposed_dwelling_units)))
    b=pd.DataFrame(dict(kind=o.job_type,job=o.job__,bin=f(o.bin__),h=f(o.proposed_height)*.3048,fl=f(o.proposed_no_of_stories),lat=f(o.gis_latitude),lon=f(o.gis_longitude),done=o.job_status_descrp.eq('SIGNED OFF')|o.job__.isin(has),date=o.signoff_date.fillna(o.latest_action_date),bbl=np.nan,addr=o.house__+' '+o.street_name,sf=np.nan,du=np.nan))
    J=pd.concat([a,b],ignore_index=True); J['date']=pd.to_datetime(J.date,errors='coerce',format='mixed'); J['co']=J.job.isin(has); d=d.drop_duplicates('job_number').set_index('job_number'); J['hlat'],J['hlon']=f(J.job.map(d.latitude)),f(J.job.map(d.longitude)); J['bbl']=J.bbl.fillna(f(J.job.map(d.bbl))); return J
def pluto(B):
    "what the city's tax-lot file says stands on each lot; kept in raw/newer/pluto.json"
    import subprocess,urllib.parse; from concurrent.futures import ThreadPoolExecutor
    p='raw/newer/pluto.json'; K=json.load(open(p)) if os.path.exists(p) else {}; N=sorted({str(int(b)) for b in B if b==b and b>0}-set(K))
    def ask(q): F=json.loads(subprocess.run(['curl','-s','-m','60','https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/MAPPLUTO/FeatureServer/0/query?'+urllib.parse.urlencode(dict(where=f"BBL in({','.join(q)})",outFields='BBL,Address,LotArea,BldgArea,YearBuilt,NumFloors,NumBldgs,BldgClass',returnGeometry='false',f='json'))],capture_output=True,text=True).stdout)['features']; G={str(int(a['attributes']['BBL'])):a['attributes'] for a in F}; return {b:G.get(b,{}) for b in q}
    with ThreadPoolExecutor(5) as e: [K.update(r) for r in e.map(ask,[N[k:k+80] for k in range(0,len(N),80)])]
    json.dump(K,open(p,'w')); return K
def front(g,p,need):
    "the part of a lot nearest its street, as deep as it takes to cover need square meters: buildings here fill the lot's width and leave a yard behind"
    X=np.asarray(g.minimum_rotated_rectangle.exterior.coords)[:4]; k=min(range(4),key=lambda k:sh.LineString([X[k],X[(k+1)%4]]).distance(p)); a,b=X[k],X[(k+1)%4]; u=(b-a)/np.hypot(*(b-a)); c=X.mean(0); n=np.array([-u[1],u[0]]); n=n if (c-a)@n>0 else -n; L=np.hypot(*(b-a)); lo,hi=0.,400.
    def band(d): return g.intersection(sh.Polygon([a-u*L-n,b+u*L-n,b+u*L+n*d,a-u*L+n*d]))
    for _ in range(24): d=(lo+hi)/2; lo,hi=(lo,d) if band(d).area>need else (d,hi)
    q=sh.make_valid(band(hi)); return max(sh.get_parts(q),key=lambda t:t.area)
def outlines(p):
    O=[]
    for e in json.load(open(p)):
        t=e['tags']; h=fl1(t.get('height')); h=h*.3048 if re.search("'|ft",str(t.get('height'))) else h; P=[]
        if e['type']=='way' and len(e.get('geometry',[]))>3: P=[[(q['lon'],q['lat']) for q in e['geometry']]]
        elif e['type']=='relation':
            L=[sh.linestrings([(q['lon'],q['lat']) for q in w['geometry']]) for w in e.get('members',[]) if w.get('role') in('outer','outline') and len(w.get('geometry') or [])>1]; P=[np.asarray(g.exterior.coords) for g in sh.get_parts(sh.polygonize(L))] if L else []
        for q in P:
            g=sh.make_valid(sh.Polygon(planim.model(np.asarray(q,float))[:,:2]))
            if g.geom_type=='Polygon' and g.area>30: O.append(dict(g=g,h=h,fl=fl1(t.get('building:levels')),n=t.get('name'),sd=t.get('start_date'),b=t.get('building'),id=f"{e['type'][0]}{e['id']}",hn=t.get('addr:housenumber'),st=t.get('addr:street')))
    return pd.DataFrame(O)
def lots(W):
    "the tax lot under each place, from the city's MapPLUTO; kept in raw/newer/lots.json"
    import subprocess,urllib.parse; from concurrent.futures import ThreadPoolExecutor
    p='raw/newer/lots.json'; K=json.load(open(p)) if os.path.exists(p) else {}
    def one(w):
        q=dict(where='1=1',geometry=f'{w[1]},{w[2]}',geometryType='esriGeometryPoint',inSR=4326,spatialRel='esriSpatialRelIntersects',distance=30,units='esriSRUnit_Meter',outFields='BBL,Address,LotArea,BldgArea,YearBuilt,NumFloors',outSR=4326,f='json')
        r=subprocess.run(['curl','-s','-m','40','https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/MAPPLUTO/FeatureServer/0/query?'+urllib.parse.urlencode(q)],capture_output=True,text=True).stdout; F=json.loads(r)['features']; street=lambda t:re.sub(r'(?<=\d)(ST|ND|RD|TH)\b','',re.sub(r'\bAVE?\b','AVENUE',re.sub(r'\bST\b','STREET',re.sub(r'\s+',' ',str(t).upper())))).split(' ')
        a=street(w[4]); return w[0],[q for q in F if w[3]==w[3] and q['attributes']['BBL']==w[3]][:1] or [q for q in F if (b:=street(q['attributes']['Address']))[0]==a[0] and b[1:3]==a[1:3]][:1]
    with ThreadPoolExecutor(6) as e: K.update({k:v for k,v in e.map(one,[w for w in W if w[0] not in K])})
    json.dump(K,open(p,'w')); return K
def lotshape(*a): g=lotshape_(*a); return g if g is not None and g.buffer(-2.1).area>.12*g.area else None      # never a strip too thin to be a building
def lotshape_(F,fl,sf,avoid,p):
    "as much of a tax lot, clear of other buildings, as it takes for fl floors to make sf square meters: the street side of an ordinary lot, the middle of a very large one"
    if not F: return None
    a=F[0]['attributes']; g=sh.make_valid(sh.Polygon(planim.model(np.array(F[0]['geometry']['rings'][0]))[:,:2])); sf=sf or (a['BldgArea']/10.764 if a['BldgArea'] and abs((a['NumFloors'] or 0)-fl)<=2 else 0)
    if not sf or fl<1: return None
    g=g.difference(sh.union_all([q.buffer(.1) for q in avoid])) if len(avoid) else g; g=max(sh.get_parts(g),key=lambda q:q.area); need=sf/fl
    if g.area<.75*need or g.area>12*need: return None
    if g.area<2600 and need>.25*g.area: g=front(g.buffer(-.1,join_style=2),p,need).simplify(.2); return g if g.geom_type=='Polygon' and g.area>60 else None
    lo,hi=0.,40.
    for _ in range(24):
        c=(lo+hi)/2; lo,hi=(c,hi) if g.buffer(-c,join_style=2).area>need else (lo,c)
    g=g.buffer(-lo,join_style=2); g=max(sh.get_parts(g),key=lambda q:q.area).simplify(.3); return g if g.geom_type=='Polygon' and g.area>.7*min(need,g.area+1) and g.area>60 else None
def flatS(g,h,grade,z0=0.):
    import shapes; return [shapes.flat(dict(z0=z0,z1=float(h),g=q),grade) for q in sh.get_parts(sh.make_valid(sh.simplify(g,.15))) if q.geom_type=='Polygon' and q.area>8]
def brooklyn(fp,grade):
    """The Brooklyn Tower: OpenStreetMap's hexagon, 1,035 feet tall by the city's file. Each side steps in twice on the way up, at heights read off photographs, and the bronze ribs run past the roof.
    The Dime Savings Bank it grew behind comes back from the 2014 survey, dome included. The low base between them is a guess."""
    import solids as so; FT=.3048; top=1035*FT; W={e['id']:sh.Polygon(planim.model(np.array([(q['lon'],q['lat']) for q in e['geometry']]))[:,:2]) for e in json.load(open('raw/newer/brooklyn_tower.json'))}
    hx=sh.geometry.polygon.orient(W[1039403183]); X=np.asarray(hx.exterior.coords)[:-1]; c=X.mean(0); step=[(295,150),(264,118),(295,185),(242,150),(222,118),(264,185)]; T=[]
    def cut(z,out=0.):
        g=sh.Polygon(X).buffer(6,join_style=2)
        for k in range(6):
            a,b=X[k],X[(k+1)%6]; u=(b-a)/np.hypot(*(b-a)); n=np.array([u[1],-u[0]]); d=(b-c)@n-1.7*sum(z>s*top/315 for s in step[k])+out; m=c+n*d; q=np.array([m-u*90,m+u*90,m+u*90-n*180,m-u*90-n*180]); g=g.intersection(sh.Polygon(q))
        return g
    Z=[0,*sorted({s*top/315 for q in step for s in q}),top-7.]; S=[]
    for a,b in zip(Z,Z[1:]): S+=flatS(cut((a+b)/2),b,grade,a)
    for a,b in zip(Z,[*Z[1:-1],top]):      # ribs: a hand's breadth proud of the glass, the ones at the corners tallest
        g=cut((a+min(b,top-7))/2); P=np.asarray(sh.geometry.polygon.orient(g).exterior.coords)[:-1]
        for k in range(len(P)):
            p,q=P[k],P[(k+1)%len(P)]; L=np.hypot(*(q-p)); u=(q-p)/L; n=max(2,int(round(L/2.9)))
            for j in range(n+1): e=min(j,n-j); t=p+u*(L*j/n); T.append(so.box(t,u,.42,.62,grade+a,grade+(b if b<top else top-(0 if e==0 else 2.2 if e%2 else 3.4))))
    ribs=dict(g=None,z=None,rings=None,T=np.concatenate(T),k=13); z=np.load('work/cmp/19.npz'); g=13317; a,b=z['br'][g],z['br'][g+1]; ro=np.r_[0,np.cumsum(z['rn'])]; f_=.3048006096
    bank=[]; tw=hx.buffer(.2); off=np.array(W[700241894].centroid.coords[0])
    R=[(z['rz'][k]*f_/100,sh.Polygon((z['xy'][ro[k]:ro[k+1]]/100-[912000,119000])*f_)) for k in range(a,b)]; dome=max((r for r in R if len(r[1].exterior.coords)>100),key=lambda r:r[0]); off=off-np.array(dome[1].centroid.coords[0]); print('survey to map',off.round(2)); gz=z['gz'][g]*f_/100
    for h,p in R:
        if len(p.exterior.coords)>100 or p.area<15: continue
        bank+=flatS(sh.affinity.translate(p,*off).difference(tw),h-gz,grade)
    r=np.sqrt(dome[1].area/np.pi); z0=max(h for h,p in R if h<dome[0]-1 and len(p.exterior.coords)>100)-gz+grade; z1=dome[0]-gz+grade; C=np.array(W[700241894].centroid.coords[0]); bank.append(dict(g=None,z=None,rings=None,T=so.lathe(C,[(r,z0-.1),(r,z0+.8)]+[(r*np.cos(t),z0+.8+(z1-z0-.8)*np.sin(t)) for t in np.linspace(.12,np.pi/2,9)],36),k=4))
    base=fp.difference(sh.union_all([s['g'] for s in bank if s['g'] is not None]).buffer(.05)).difference(hx).buffer(-1).buffer(1); return S+[ribs]+flatS(base,20.,grade),bank,fp.intersection(sh.union_all([s['g'] for s in bank if s['g'] is not None]))
FT=.3048
def quad(*P): return sh.make_valid(sh.Polygon(np.array(P,float)+[0,0]))
def at0(x,y,P): return [(x+a,y+b) for a,b in P]
def hand(i,fp):
    """Buildings whose outline or steps had to be read by eye off the city's 2024 aerial photo, with heights from their filings and published reports. -> flat pieces (outline, height above the street in meters)"""
    W={e['id']:sh.Polygon(planim.model(np.array([(q['lon'],q['lat']) for q in e['geometry']]))[:,:2]) for e in json.load(open('raw/newer/hand.json'))}; g=fp[i]
    def vandewater():      # a slab on a low base; the front third of the lot is a plaza
        u=np.array([.859,-.512]); n=np.array([.512,.859]); a=np.array([25402.5,35345.5]); t=sh.Polygon([a,a+u*36.5,a+u*36.5+n*12.5,a+n*12.5]); return [(W[1234233473].difference(t),12.),(t,385*FT)]
    def surf():      # seven floors along West 15th Street, a lower wing on Surf Avenue, the 26-story tower on the corner
        t=quad((23473.5,9177),(23492,9179.5),(23496.3,9151.5),(23477.8,9149)); w=g.intersection(quad((23430,9100),(23476,9100),(23472,9178),(23430,9178))); return [(w,12.),(g.difference(w).difference(t),23.),(t,266*FT)]
    def west23(): t=quad((25400.5,25974),(25446,25979),(25445,25992),(25399.5,25985)); return [(g.difference(t),80*FT),(t,211*FT)]
    def broadway1333():      # four floors to the sidewalk, the tower 25 feet back from the elevated tracks
        L=quad((28527.7,21866),(28549.4,21895.5),(28572.5,21886.3),(28547.4,21851.6)); a,b=np.array([28527.7,21866.]),np.array([28547.4,21851.6]); u=(b-a)/np.hypot(*(b-a)); n=np.array([-u[1],u[0]]); n=n if n[1]>0 else -n; L=L.buffer(-.2,join_style=2); t=L.intersection(sh.Polygon([a+n*7.6-u*9,b+n*7.6+u*9,b+n*31+u*9,a+n*31-u*9])).buffer(-.6,join_style=2); return [(L.difference(t),50*FT),(t,206*FT)]
    def e177(): L=quad((29886.9,39540.7),(29877.5,39503.3),(29854.9,39509.2),(29864.3,39546.6)); return [(front(L.buffer(-.1,join_style=2),sh.Point(29870,39560),69963/10.764/12),124*FT)]
    def ave49(): t=quad((26765.5,27577),(26813,27571),(26817,27602),(26797,27611),(26771,27609)); return [(g.difference(t),46*FT),(t,134*FT)]
    K={1089829:vandewater,3255289:surf,3425624:west23,3076057:broadway1333,2007628:e177,4000746:ave49}; return K
def w46(r,i,fp):      # the west side of a lot the maps still show whole
    a=np.array([22370.4,29953.7]); b=np.array([22403.8,29935.3]); u=(b-a)/np.hypot(*(b-a)); n=np.array([u[1],-u[0]]); L=sh.Polygon([a,a+u*25.6,a+u*25.6+n*31.6,a+n*31.6]); return [dict(bin=int(r.bin),g=front(L,sh.Point(a+u*12-n*9),57750/10.764/14),h=float(r.h),how='lot',year=int(r.date.year),fl=float(r.fl),addr=r.addr,name='The Westline',kind='yes',du=r.du,bbl=1010740060)]
def b79(r,i,fp):
    L=sh.Polygon([(38497.3,10824.6),(38512.3,10937.1),(38553.3,10915.3),(38542.3,10818.1),(38534.1,10817.9),(38519.2,10820.0),(38508.7,10823.5)]); lo,hi=0.,30.; need=168630/10.764/7
    for _ in range(20): c=(lo+hi)/2; lo,hi=(c,hi) if L.buffer(-c,join_style=2).area>need else (lo,c)
    return [dict(bin=int(r.bin),g=L.buffer(-lo,join_style=2),h=float(r.h),how='lot',year=int(r.date.year),fl=float(r.fl),addr=r.addr,name=None,kind='warehouse',du=np.nan,bbl=4161000018)]
ELSE={3073436:'17 Dodworth Street: signed off in June 2024, but a bare lot in that spring’s aerial photo',2131299:'1010 Washington Avenue: its filing went from 11 floors to 16 with the same floor area; the city measured 110 feet, which fits 11 and the 2024 photo',2007838:'1527 Morris Avenue: signed off in 2013, but an empty lot in the 2024 photo',1811192:'300 West 135th Street stands under another number, 1087286',3141640:'6202 14th Avenue stands under another number, 3430512',4594899:'41-45 21st Street: signed off in 2017, but a storage yard in the 2024 photo'}
HAND={1091828:w46,4623707:b79}
def direct(B,FIX,put,low,pieces,fp,top,H,ar,ed,bbl,BL,k_):
    "finished buildings the city already has an outline for: its own later measurement if there is one, otherwise the height filed"
    import shapes; byown=dict(zip(B.own,B.h)); K=hand(k_['TOWER'],fp); hb=set(K); PL=pluto([bbl[i] for i in B.own if i>=0]); log=[]
    for r in B.sort_values('date',ascending=False).drop_duplicates('own').itertuples():
        i=int(r.own); 
        if i<0 or i in FIX or i==k_['TOWER']: continue
        if int(r.bin) in hb: S=hand(i,fp)[int(r.bin)](); gr=shapes_grade(fp[i]); put(i,'hand',sum([flatS(g,h,gr) for g,h in S],[]),max(h for g,h in S),filed=r.h,newyear=int(r.date.year),est=1); log.append(('hand',r.addr,r.h,top[i])); continue
        if top[i]>=.78*r.h or r.h-top[i]<4: continue
        if any(k!=i and top[k]>=.8*r.h and k not in byown for k in BL.get(bbl[i],[]) if bbl[i]): continue      # its tower is a separate outline on the same lot
        since=pd.Timestamp(ed[i])>=r.date-pd.Timedelta(days=900)
        if H[i]>1.2*top[i]+2.5 and since and H[i]>.55*r.h: low(i,H[i]); FIX[i]['filed']=r.h; log.append(('file',r.addr,r.h,H[i])); continue
        if H[i]>4.6 or not (r.date.year>=2014): continue
        a=PL.get(str(int(bbl[i])) if bbl[i] else '',{}); fa=r.sf/10.764 if r.sf==r.sf and r.sf>0 else a['BldgArea']/10.764 if a.get('BldgArea') and (a.get('NumBldgs') or 1)<=2 and abs((a.get('NumFloors') or 0)-r.fl)<=2 else 0; fit=ar[i]*r.fl/fa if fa else 1.; gr=shapes_grade(fp[i]); q=pieces(i,r.h) if ar[i]>60 else None
        if q: put(i,'map',q[1],q[4],est=q[3],filed=r.h,newyear=int(r.date.year)); log.append(('map',r.addr,r.h,q[4]))
        elif fit<.45: log.append(('sliver',r.addr,r.h,fit))      # a leftover scrap of an outline: the lot decides, below
        elif fit<1.45: put(i,'filed',flatS(fp[i],r.h,gr),r.h,filed=r.h,newyear=int(r.date.year)); log.append(('filed',r.addr,r.h,fit))
        elif fit<6 and r.fl>2 and fa>ar[i]*1.2:       # wider than its floors add up to: one floor over the whole outline, the rest at the street
            t=front(fp[i],sh.Point(r.x,r.y),(fa-ar[i])/(r.fl-1)); put(i,'filed',flatS(fp[i].difference(t),max(4.5,r.h/r.fl*1.2),gr)+flatS(t,r.h,gr),r.h,filed=r.h,newyear=int(r.date.year),est=1); log.append(('stepped',r.addr,r.h,fit))
        else: log.append(('SKIP',r.addr,r.h,fit))
    pd.DataFrame(log,columns=['how','addr','h','v']).to_csv('work/newer/direct.csv',index=False)
SEEN={3430114,4005063}      # the tax-lot file still gives the old building's floor area; the 2024 aerial photo shows the new one
def stale(A,FIX,put,low,fp,T,top,H,ar,ed,bbl,yr):
    "outlines the city has measured again since 2019 and found much taller than the 2017 survey, where the tax-lot file's floor count agrees and no neighbor's tower explains it"
    I=np.flatnonzero((H>12.2)&(H-top>6.1)&(top<.78*H)&(ed>=np.datetime64('2019-01-01'))&(ar>55)); I=I[[i not in FIX for i in I]]; q=T.query(fp[I],'dwithin',30); k=(q[1]!=I[q[0]])&(abs(top[q[1]]-H[I][q[0]])<np.maximum(3.7,.12*H[I][q[0]])); nb=set(I[np.unique(q[0][k])].tolist()); I=[i for i in I if i not in nb or yr[i]>=2019]; P=pluto([bbl[i] for i in I]); log=[]
    for i in I:
        a=P.get(str(int(bbl[i])),{}); n=a.get('NumFloors') or 0; b=int(A.bin[i]); ok=b in SEEN or b==4000746 or yr[i]>=2019 or n and (a.get('NumBldgs') or 9)<=2 and 2.5<H[i]/n<5.2 and top[i]/n<2.55 and a['BldgArea']/10.764>.5*ar[i]*n
        log.append((ok,A.addr[i],round(H[i]/FT),round(top[i]/FT),n,yr[i],str(ed[i])[:10]))
        if b==4000746: gr=shapes_grade(fp[i]); put(int(i),'hand',sum([flatS(g,h,gr) for g,h in hand(i,fp)[b]()],[]),H[i],est=1)
        elif ok: low(int(i),H[i])
    pd.DataFrame(log,columns=['ok','addr','city','drawn','floors','year','edited']).to_csv('work/newer/stale.csv',index=False)
def shapes_grade(g):
    from dem_check import at
    X=sh.get_coordinates(g); return float(np.nanmedian(at(X[:,0],X[:,1])))
def main():
    import shapes,osmparts as op; from dem_check import at
    shapes.init(); fp,A,SRC,P,Jx=shapes.fp,shapes.A,shapes.SRC,shapes.P,shapes.J; T=sh.STRtree(fp); N=len(A); m=pd.read_pickle('work/master2.pkl'); D=pd.read_pickle('work/newer/drawn.pkl'); D=D.drop_duplicates('bin').set_index('bin').top; top=np.nan_to_num(D.reindex(A.bin.astype(int)).values)
    H=A.height_roof.fillna(0).values*.3048; yr=A.construction_year.fillna(0).values; ar=sh.area(fp); gz=np.load('work/city.npz')['gz']; bbl=A.bbl.fillna(0).astype(np.int64).values; new=pickle.load(open('work/shapes/new.pkl','rb')); FIX={}; C=collections.Counter()
    def grade(g): X=sh.get_coordinates(g); z=at(X[:,0],X[:,1]); return float(np.nanmedian(z)),float(np.nanmin(z))-.25
    def pieces(i,h,tol=.25):
        try: q=shapes.frommap(i,*grade(fp[i])[::-1])
        except Exception: return None
        return q if q and q[2]>.35 and abs(q[4]/h-1)<tol else None
    def put(i,how,S,h,**k): gr,ba=grade(fp[i]); FIX[i]=dict(i=int(i),bin=int(A.bin[i]),how=how,pick={'map':'mapnew','filed':'filed','hand':'filed'}.get(how,'file') if how!='lot' else 'filed',S=S,h=float(h),was=float(top[i]),base=ba,grade=gr,**k); C[how]+=1
    def low(i,h,h2=None):    # the city's own height, or OpenStreetMap's pieces where they agree with it
        q=pieces(i,h,.15)
        if q: put(i,'map',q[1],q[4],est=q[3])
        else: put(i,'file',flatS(fp[i],h,grade(fp[i])[0]),h)
    for i in np.flatnonzero((SRC==1)&~np.isfinite(gz)&(H>2.5)&(top<.75*H)): low(i,H[i])
    blank=len(FIX); I=np.flatnonzero((SRC==1)&(yr>=2013)&(H>8)&(top<.72*H)); I=I[[i not in FIX for i in I]]; q=T.query(fp[I],'dwithin',45); k=(q[1]!=I[q[0]])&(abs(top[q[1]]-H[I][q[0]])<np.maximum(3,.12*H[I][q[0]])); nb=set(I[np.unique(q[0][k])].tolist())
    for i in I:
        if i not in nb: low(i,H[i])
    half=len(FIX)-blank; J=filings(); B=J[(J.kind=='NB')&(J.h>0)&J.lat.notna()&J.done].copy(); r=B.h/B.fl.clip(lower=1); B=B[(r>2.4)&(r<7.2)|(B.h<12)&(r<9)]; B=B[~(~B.co&(B.date<'2005-01-01'))]; nB=len(B)
    B=B.sort_values('date',ascending=False).drop_duplicates(['bin','addr']).sort_values('h',ascending=False); xy=planim.model(B[['lon','lat']].values)[:,:2]; B['x'],B['y']=xy.T; BI={int(b):i for i,b in enumerate(A.bin)}; BL=collections.defaultdict(list); [BL[b].append(i) for i,b in enumerate(bbl)]; near=collections.defaultdict(list); [near[u].append(v) for u,v in T.query(sh.buffer(sh.points(xy),8),'intersects').T]
    now=top.copy(); ed=pd.to_datetime(m.last_edited_date.str[:10],errors='coerce').values; hx=planim.model(np.nan_to_num(B[['hlon','hlat']].values,nan=0.))[:,:2]; own=np.full(len(B),-1)     # own: the outline each finished building stands on, by its number or by City Planning's point
    for u,v in T.query(sh.points(hx),'within').T: own[u]=v
    own=np.array([BI.get(int(b),o) if b==b else o for b,o in zip(B.bin,own)]); B['own']=own; direct(B,FIX,put,low,pieces,fp,top,H,ar,ed,bbl,BL,dict(TOWER=TOWER)); C2=len(FIX); stale(A,FIX,put,low,fp,T,top,H,ar,ed,bbl,yr); C3=len(FIX); print('own outline',C2-blank-half,'measured since the survey',C3-C2)
    for i,o in FIX.items(): now[i]=o['h']
    K=[]
    for u,(bi,bb) in enumerate(zip(B.bin,B.bbl)):
        s=set(near[u])
        if bi in BI: s.add(BI[bi]); s|=set(BL.get(bbl[BI[bi]],[])) if bbl[BI[bi]] else set()
        if bb==bb: s|=set(BL.get(int(bb),[]))
        K.append(max(s,key=lambda k:now[k],default=-1))
    B['k']=K; B['got']=[now[k] if k>=0 else 0. for k in K]; G=B[B.h-B.got>np.maximum(5,.22*B.h)].sort_values('h',ascending=False).drop_duplicates('bin'); hit=np.zeros(len(G),bool); h=G.h.values; gy=G.date.dt.year.values
    for u,v in T.query(sh.buffer(sh.points(G[['x','y']].values),30),'intersects').T: hit[u]|=abs(now[v]-h[u])<max(3.5,.2*h[u]) and (yr[v]==0 or yr[v]>=gy[u]-7)      # a neighbor of its height and age is probably the same building under another number
    G=G[~hit]; LT=lots([(str(int(r.bin)),r.lon,r.lat,r.bbl,r.addr) for r in G[G.h>=14].itertuples()]); O=outlines('raw/newer/near.json'); OT=sh.STRtree(O.g.values); left=[]; small=[]; occ=[]; EX=[]; used=set(); GONE=set(json.load(open('raw/newer/gone.json')))
    G=G[~G.own.isin(FIX)&~G.bin.isin(ELSE)]
    for r in G.itertuples():
        i=r.own; p=sh.Point(r.x,r.y); best=None; done=False
        if i>=0 and now[i]>=.78*r.h: continue
        if int(r.bin) in HAND: EX+=HAND[int(r.bin)](r,None,fp); C['added']+=1; continue
        if i>=0 and i not in FIX and i!=TOWER:
            new_=r.date.year if r.date==r.date else 2020; q=pieces(i,r.h)
            if q: put(i,'map',q[1],q[4],est=q[3],filed=r.h); done=True
            elif H[i] and abs(H[i]/r.h-1)<.15 and ar[i]<3500: put(i,'file',flatS(fp[i],H[i],grade(fp[i])[0]),H[i],filed=r.h); done=True
        if not done:
            for j in OT.query(p.buffer(14),'intersects'):
                o=O.iloc[j]; v=T.query(o.g,'intersects'); a=sh.area(sh.intersection(fp[v],o.g)); v=v[a>.25*np.minimum(ar[v],o.g.area)]; cov=a.sum()/o.g.area; hh=o.h if o.h==o.h else np.nan; s=(abs(hh/r.h-1) if hh==hh else .6)+(0 if o.g.contains(p) else .15)
                if best is None or s<best[0]: best=(s,j,cov,v,hh)
            if best and best[1] not in used:
                s,j,cov,v,hh=best; o=O.iloc[j]; ok=hh==hh and abs(hh/r.h-1)<.25
                if cov<.25 and (ok or hh!=hh and o.g.contains(p) and o.g.area*r.fl/max(1,(r.sf or 0)/10.764 if r.sf==r.sf else o.g.area*r.fl)<1.8) and o.g.area>60:     # nothing in the city's file: a new entry at the end of its square
                    EX.append(dict(bin=int(r.bin),g=o.g,h=float(hh if ok else r.h),how='map' if ok else 'filed',year=int(r.date.year),fl=float(r.fl),addr=r.addr,name=o.n,kind=o.b,du=r.du,bbl=r.bbl)); used.add(j); done=True; C['added']+=1
                elif ok and len(v)==1 and v[0] not in FIX and v[0]!=TOWER and .3<o.g.area/ar[v[0]]<1.6: put(v[0],'map',flatS(o.g,hh,grade(fp[v[0]])[0]),hh,filed=r.h,newyear=int(r.date.year)); used.add(j); done=True
        if not done and r.h>=14:      # does the lot already hold a building the city lists under another number? Then it's that one, or nothing
            Z=LT.get(str(int(r.bin))); z=sh.union_all([sh.make_valid(sh.Polygon(planim.model(np.array(q)[:,:2])[:,:2])) for f_ in Z or [] for q in f_['geometry']['rings'][:1]]) if Z else None
            if z is not None and z.area>30:
                v=[k for k in T.query(z,'intersects') if k!=i and k not in GONE and sh.intersection(fp[k],z).area>.6*ar[k]]
                if sum(ar[k] for k in v)>.3*z.area:
                    k=max(v,key=lambda k:ar[k]); fa=r.sf/10.764 if r.sf==r.sf and r.sf>0 else (Z[0]['attributes'].get('BldgArea') or 0)/10.764; ok=not H[k] or yr[k]>=r.date.year-6
                    if ok and k not in FIX and k!=TOWER and now[k]<.72*r.h and .5<(ar[k]*r.fl/fa if fa else 1)<1.7: put(k,'filed',flatS(fp[k],r.h,grade(fp[k])[0]),r.h,filed=r.h,newyear=int(r.date.year)); C['other number']+=1
                    else: C['occupied']+=1; occ.append((r.addr,round(r.h/.3048),r.fl,str(r.date)[:10],A.addr[k],round(now[k]/.3048),round(H[k]/.3048),yr[k]))
                    continue
        old=i>=0 and H[i]>0 and yr[i]<r.date.year-6 and pd.Timestamp(ed[i])<r.date; settled=i>=0 and not old and H[i]>0 and abs(top[i]/H[i]-1)<.15 and H[i]/max(1,r.fl)>2.4     # settled: the city measured it after the filing and disagrees with it, at a height that many floors could fit in
        if not done and i>=0 and i not in FIX and i!=TOWER and not old and (yr[i]>=r.date.year-6 or not H[i]) and not settled:      # only the filing: trust it where the floor area it states fits the outline
            fa=(r.sf/10.764 if r.sf==r.sf and r.sf>0 else shapes.LOT.get(i) or 0); ra=ar[i]*r.fl/fa if fa else 9
            g=lotshape(LT.get(str(int(r.bin))),r.fl,r.sf/10.764 if r.sf==r.sf else 0,[fp[k] for k in T.query(p.buffer(70),'intersects') if k!=i and k not in GONE and now[k]>0],p) if ra<.8 and r.h>=14 else None     # the city has only part of the outline so far
            if g is not None and g.area>2*ar[i]: put(i,'lot',flatS(g,r.h,grade(fp[i])[0]),r.h,filed=r.h); done=True
            elif (.5 if g is None else .4)<ra<1.7: put(i,'filed',flatS(fp[i],r.h,grade(fp[i])[0]),r.h,filed=r.h); done=True
        if not done and r.h>=14 and not settled and (i<0 or old or not H[i]) and (i<0 or i not in FIX and i!=TOWER) and 2.6<r.h/max(1,r.fl)<6.2:
            z_=LT.get(str(int(r.bin))); inn=T.query(p.buffer(70),'intersects'); inn=[k for k in inn if k!=i and k not in GONE and now[k]>0]; g=lotshape(z_,r.fl,r.sf/10.764 if r.sf==r.sf and r.sf>0 else 0,[fp[k] for k in inn],p)
            if g is not None:
                if i<0: EX.append(dict(bin=int(r.bin),g=g,h=float(r.h),how='lot',year=int(r.date.year),fl=float(r.fl),addr=r.addr,name=None,kind='yes',du=r.du,bbl=r.bbl)); C['lot, new entry']+=1
                elif ar[i]>=.5*g.area: put(i,'filed',flatS(fp[i],r.h,grade(fp[i])[0]),r.h,filed=r.h,newyear=int(r.date.year))
                else: put(i,'lot',flatS(g,r.h,grade(fp[i])[0]),r.h,filed=r.h,newyear=int(r.date.year))
                done=True
        if not done and not settled and r.h<14: C['small, not drawn']+=1; small.append(dict(job=r.job,bin=r.bin,addr=r.addr,ft=round(r.h/.3048),fl=r.fl,date=str(r.date)[:10],sf=r.sf,bbl=r.bbl,x=r.x,y=r.y,lon=r.lon,lat=r.lat,hlat=r.hlat,hlon=r.hlon,own=int(i),got=r.got,k=int(r.k),du=r.du))
        if not done and r.h>=25 and not settled and not any(abs(now[k]/r.h-1)<.15 for k in T.query(p.buffer(130),'intersects')): left.append(dict(addr=r.addr,feet=round(r.h/.3048),floors=int(r.fl),drawn=round(r.got/.3048),x=round(r.x),y=round(r.y),date=str(r.date)[:10],bin=int(r.bin)))
    pd.DataFrame(occ,columns=['addr','ft','fl','date','holds','drawn','city','year']).to_csv('work/newer/occupied.csv',index=False)
    pd.DataFrame(small).to_pickle('work/newer/small.pkl')
    import small as sm; SK=collections.Counter(); cleared=0; Q=pd.DataFrame(small).drop_duplicates('job'); f_=1/.3048
    for kind,r,ks,g,lot in sm.place(Q,sm.fetch(Q),fp,ar,np.nan_to_num(now)*f_,H*f_,yr,ed,GONE,EX,FIX,{int(b):i for i,b in enumerate(A.bin) if int(b)%1000000}):
        h=r.ft*.3048; y=int(r.date[:4]); SK[kind]+=1; cleared+=len(ks)-1 if kind=='replace' else 0
        if kind=='new': EX.append(dict(bin=int(r.bin),g=g,h=h,how='lot',year=y,fl=float(r.fl or 0),addr=r.addr,name=None,kind='yes',du=r.du,bbl=float(lot),small=True))
        if kind in('raise','replace'): put(ks[0],'filed' if kind=='raise' else 'lot',flatS(g,h,grade(fp[ks[0]])[0]),h,filed=h,newyear=y); FIX[ks[0]]['small']=True; GONE.update(ks[1:])
    print('under 46 feet',dict(SK))
    gone=[i for i in sorted(GONE) if i not in FIX]     # torn down
    big=np.flatnonzero((SRC!=1)&(top>1.45*H+6)&(top>25)&(H>3)); q=T.query(fp[big],'dwithin',4.); k=(q[1]!=big[q[0]])&(top[q[1]]>.8*top[big][q[0]])&(H[q[1]]>.6*top[big][q[0]]); cand=set(big[np.unique(q[0][k])].tolist()); SP=[]
    for i in sorted(cand):
        if i in FIX or i in shapes.tiles.M or i in GONE: continue
        try: q_=shapes.frommap(i,*grade(fp[i])[::-1])
        except Exception: q_=None
        if q_ and q_[4]>.85*top[i]: continue     # OpenStreetMap has the height too: a mast or a real tower
        gr,ba=grade(fp[i]); o=new.get(i)
        if o and o.get('pick') and o.get('S'): S=o['S']
        else:
            R,ba,gr,_=shapes.tiles.building(i); S=[]; n=0
            while n<len(R):
                e=n+1
                while e<len(R) and R[e]['hole']: e+=1
                g=sh.make_valid(sh.Polygon(R[n]['X'],[q_['X'] for q_ in R[n+1:e]]))
                if g.geom_type=='Polygon': lo=R[n]['L']; S.append(dict(g=g,z=float(R[n]['zz'].mean()),low=None,rings=[(q_['X'],np.where(q_['L']<0,-1e6,q_['L']+ba)) for q_ in R[n:e]],T=None))
                n=e
        lim=gr+1.25*H[i]+5; hi=[s for s in S if s.get('z') is not None and s['z']>lim or s.get('T') is not None and len(s['T']) and np.max(s['T'][...,2])>lim]; a=sum(s['g'].area for s in hi if s['g'] is not None); share=a/ar[i]; ks=[s for s in S if not any(s is q_ for q_ in hi)]
        SP.append((i,share,len(hi),len(ks)))
        if share<.22 and ks and hi:
            z=np.array([s['z'] for s in ks if s.get('z') is not None and s['g'] is not None]); w=np.array([s['g'].area for s in ks if s.get('z') is not None and s['g'] is not None])
            if not len(z): continue
            o_=np.argsort(z); zz=float(z[o_][np.searchsorted(np.cumsum(w[o_]),w.sum()/2)]); S2=ks+[q_ for s in hi if s['g'] is not None for q_ in flatS(s['g'],zz-gr,gr)]; put(i,'spike',S2,zz-gr,keepsrc=True,laser=o.get('laser') if o else None); FIX[i]['pick']='laser' if o and o.get('pick')=='laser' else 'file'
    print('low roofs beside a tower looked at',len(SP),'share',np.histogram([s[1] for s in SP],[0,.05,.1,.22,.5,2])[0])
    gr,ba=grade(fp[TOWER]); S,bank,bg=brooklyn(fp[TOWER],gr); FIX[TOWER]=dict(i=TOWER,bin=int(A.bin[TOWER]),how='drawn',pick='drawn',S=S,h=315.47,was=float(top[TOWER]),base=ba,grade=gr,est=1)
    AT={TOWER:dict(mat=DARK,det={1:'The Brooklyn Tower',2:None,3:'SHoP Architects',4:None,5:None,6:None})}; a=A.loc[TOWER]
    EX.append(dict(bin=9000001,g=max(sh.get_parts(sh.make_valid(bg)),key=lambda q_:q_.area),h=max(s['z'] for s in bank if s.get('z') is not None)-gr,S=bank,how='survey',year=1908,fl=0.,addr=a.addr,name='Dime Savings Bank',kind='commercial',mat=int(a.mat),det={2:a.matname,3:a.arch,4:a['style'],5:a.ldate,6:a.hd,7:int(a.bbl)}))
    for e in EX: gr,ba=grade(e['g']); e.update(base=ba,grade=gr); e['S']=e.get('S') or flatS(e['g'],e['h'],gr); e['i']=None
    EX.sort(key=lambda e:(e['how']=='lot',-e['h'])); keep=[]      # one building filed twice, or a new outline over one the city already has
    for e in EX:
        if all(sh.intersection(e['g'],k['g']).area<.2*min(e['g'].area,k['g'].area) for k in keep): keep.append(e)
    print('filed twice',[(e['addr'],round(e['h']/.3048)) for e in EX if not any(e is k for k in keep)]); EX=keep
    # Towers built over or behind a landmark carry that landmark's record, because the landmarks file goes by lot. And its "steel frame" is what holds an old building up, not what it looks like.
    none={k:None for k in range(2,7)}; OVER={185593:('Central Park Tower',9),730004:('Bank of America Tower',9),656024:('712 Fifth Avenue',3),732559:('Lotte New York Palace',9),1060654:(None,0),649680:('Hearst Tower',9),115841:('111 West 57th Street',3)}
    for i,(n_,m_) in OVER.items(): AT[i]=dict(mat=m_,det={1:n_,**none})
    AT[649680]['det']={1:'Hearst Tower'}; AT[1044074]=dict(mat=3,det={2:None}); AT[131999]=dict(mat=3,det={})
    for i in np.flatnonzero((A.matname.isin(['Steel Frame','Steel'])&(A.year<1945)).values): AT.setdefault(int(i),dict(mat=0,det={}))
    names=towers(A,fp,T,top,ar); pickle.dump(dict(fix=FIX,extra=EX,gone=gone,attr=AT,names=names,counts=dict(C)),open('work/newer/fix.pkl','wb')); L=pd.DataFrame(left,columns=['addr','feet','floors','drawn','x','y','date','bin']); L.to_csv('work/newer/left.csv',index=False)
    h_=[o['h'] for o in FIX.values() if o['how']!='spike']; st=dict(filings=nB,blank=blank,half=half,how=dict(C),taller25=int(sum(x>=25 for x in h_)),gone=len(gone),left=len(L),left60=int((L.feet>=197).sum()),names=len(names),direct=C2-blank-half,stale=C3-C2,hand=C['hand']+len(HAND),topped=len(TOPPED),small=dict(SK),torn=len(gone)-cleared,smalln=len(Q),newlots=sum(e['how']=='lot' for e in EX),newmap=sum(e['how']=='map' for e in EX)); json.dump(st,open('work/newer/stats.json','w')); print(st)
    pd.set_option('display.width',200); print(pd.DataFrame([dict(addr=A.addr[i],how=o['how'],was=round(o['was']),now=round(o['h']),city=round(H[i]),filed=round(o.get('filed') or 0),area=round(ar[i])) for i,o in FIX.items() if max(o['h'],o['was'])>45]).sort_values('now',ascending=False).to_string(index=False)); print(pd.DataFrame([{k:v for k,v in e.items() if k in('addr','bin','h','how','year','fl','name','kind')} for e in EX]).to_string(index=False)); print(L.head(40).to_string(index=False))
def towers(A,fp,T,top,ar):
    "names people use for towers the city's file leaves unnamed: Wikidata's, then OpenStreetMap's for buildings 60 m or taller"
    out={}; W=json.load(open('raw/newer/names.json')); have=A.lname.notna().values
    for n,x,y,h in W:
        for i in T.query(sh.Point(x,y).buffer(12),'intersects'):
            if top[i]>45 and (not h or abs(top[i]/h-1)<.2) and i not in out: out[int(i)]=n
    return out
if __name__=='__main__':
    if 'scan' in sys.argv:
        with Pool(8) as p: R=[q for r in p.imap_unordered(scan1,[f'site/t/{k}' for k in os.listdir('site/t') if k.endswith('.bin')],chunksize=20) for q in r]
        pd.DataFrame(R,columns=['bin','top']).to_pickle('work/newer/drawn.pkl'); print(len(R),'buildings')
    else: main()
