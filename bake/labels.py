"""Names drawn on the map as you move: site/labels.json. Neighborhoods, landmarks, parks, bridges, islands and water.

Names, places and how well known each one is come from Wikidata (CC0): the more language editions of Wikipedia cover a place, the sooner its name shows.
raw/labels holds the query results. Heights of building labels are the top of the building there."""
import json,re,sys,numpy as np,pandas as pd,shapely as sh
sys.path.insert(0,'bake'); from planim import model
R=lambda n:json.load(open(f'raw/labels/{n}.json'))['results']['bindings']
A=pd.read_pickle('work/attrs.pkl'); G=np.load('work/fp_model.npy',allow_pickle=True); G=G if isinstance(G[0],sh.Geometry) else sh.from_wkb(G); T=sh.STRtree(G); K=pd.read_pickle('work/heights.pkl'); top=(K.grade+K.drawn).astype(float).values # meters, as the model draws it
B={f['properties']['boroname']:sh.make_valid(sh.transform(sh.geometry.shape(f['geometry']),model)) for f in json.load(open('raw/boro_land.geojson'))['features']}; boro=sh.union_all(list(B.values())).buffer(60); sh.prepare(boro)
def rows(n):
    o={}
    for r in R(n):
        i=r['i']['value'].split('/')[-1]; lon,lat=map(float,re.findall(r'-?[\d.]+',r['c']['value'])); o.setdefault(i,(r['l']['value'],lon,lat,int(r['n']['value'])))
    return o
SHORT={'Metropolitan Museum of Art':'Met Museum','Solomon R. Guggenheim Museum':'Guggenheim Museum','Headquarters of the United Nations':'United Nations','Metropolitan Life Insurance Company Tower':'Met Life Tower','National September 11 Memorial & Museum':'9/11 Memorial & Museum','Waldorf-Astoria Hotel (New York, N.Y.)':'Waldorf-Astoria','Madison Square and Madison Square Park':'Madison Square Park','USTA Billie Jean King National Tennis Center':'National Tennis Center','John F. Kennedy International Airport':'Kennedy Airport','Stuyvesant Town—Peter Cooper Village':'Stuyvesant Town','Douglaston–Little Neck':'Douglaston-Little Neck','Midtown Manhattan':'Midtown','Bedford–Stuyvesant':'Bedford-Stuyvesant','Dumbo':'DUMBO','Whitney Museum of American Art':'Whitney Museum','Robert F. Kennedy Bridge':'RFK Bridge','Flushing Meadows–Corona Park':'Flushing Meadows Corona Park','Bronx–Whitestone Bridge':'Bronx-Whitestone Bridge','Little Island @Pier55':'Little Island','Queensboro Bridge':'Queensboro Bridge','Marine Parkway-Gil Hodges Memorial Bridge':'Marine Parkway Bridge','Cooper Hewitt, Smithsonian Design Museum':'Cooper Hewitt','Franklin D. Roosevelt Four Freedoms Park':'Four Freedoms Park','Cross Bay Veterans Memorial Bridge':'Cross Bay Bridge','Randalls Island':'Randall’s Island','Wards Island':'Ward’s Island','4 Times Square':'151 West 42nd Street'}
DROP=re.compile(r'(Avenue|Street|Broadway|Drive|Tunnel|Aqueduct|Statio[n]?)$|station|Stop|Circuit|Foundation|Port of New York|Institute|Factory|Studio 54|Electric Lady|Cotton Club|Ebbets|^2 World Trade|^World Trade Center$|^Upper Manhattan|^(East|West) Side|^Lower Manhattan|Five Points|Peace Bell|Exxon Building|Morgan Stanley Building|One Penn Plaza|Hess triangle|Brooklyn–Battery|Sports Illustrated|Dreamland|Steeplechase|Sea Lion|Palisades|Victorian Gardens|U Thant Island|SIUH|Miller Field|^Manhattan$|^Columbia Island|Rucker|New Jersey Route|PATH Lift|Dock Bridge|Rhinelander|Port Authority|Pulaski Skyway|Park Avenue Viaduct|West Street ped|Alexander Hamilton Bridge|Eastern Parkway|Harlem River Lift|San Juan Hill|Little Germany|Tin Pan Alley|Radio Row|Silicon Alley|Little Syria|Seneca Village|Tenderloin|Barren Island',re.I)
out=[]; seen={}
def add(n,x,y,z,k,r):
    q=re.sub(r'\W','',n.lower())
    for a,b,c in seen.get(q,[]):
        if (a-x)**2+(b-y)**2<4e6: return
    if any((o[1]-x)**2+(o[2]-y)**2<90**2 and o[4]==k for o in out if k in 'hp'): return
    seen.setdefault(q,[]).append((x,y,k)); out.append([n,round(float(x)),round(float(y)),round(float(z)),k,r])
xy=lambda D:model(np.array([[v[1],v[2]] for v in D])); land=lambda P:sh.contains_xy(boro,P[:,0],P[:,1])
def take(name,kind,least,need=True):
    D=[v for i,v in sorted(rows(name).items(),key=lambda q:-q[1][3]) if v[3]>=least and not DROP.search(v[0])]; P=xy(D); ok=land(P)
    for v,p,o in zip(D,P,ok):
        if need and not o: continue
        n=SHORT.get(v[0],v[0]).replace("'",'’').split(',')[0]; yield n,p,v[3]
for n,p,r in take('bridge','b',5,False):
    if n!='Bow Bridge': add(n,*p,40,'b',r)
for n,p,r in take('island','i',8,False): add(n,*p,0,'i',r)
for n,p,r in take('park','p',5): add(n,*p,0,'p',r)
hood=[q for q in take('hood','h',2)]
for n,p,r in hood:
    if not B['Manhattan'].contains(sh.Point(p)): r=round(r*1.6) # Manhattan's neighborhoods are the most written about; this keeps the other boroughs' names from waiting too long
    if not re.search(r'Historic District|Avenue|Houses|Projects|Park$|Square$|Circle$|Row$|Place$',n) or n in('Gramercy Park','Rego Park','Borough Park','Ozone Park','South Ozone Park','Sunset Park','Morris Park','Cobble Hill','Queens Park','Howard Beach','Times Square','Union Square','Columbus Circle','Herald Square','Fordham','Pelham Bay Park','Floral Park','Bensonhurst'): add(n,*p,0,'h',r)
for n,p,r in take('struct','l',15):
    if any(o[0]==n and o[4]!='h' for o in out): continue
    i=T.query(sh.Point(p).buffer(30),predicate='intersects')
    if len(i): d=sh.distance(G[i],sh.Point(p)); i=i[d<=d.min()+.01]; z=np.nanmax(np.r_[top[i],0])
    elif n in('Statue of Liberty','Unisphere','Vessel'): z=45
    else: continue
    add(n,*p,z,'l',r)
for n,lon,lat,r in(('Hudson River',-74.016,40.745,94),('Hudson River',-73.972,40.815,60),('East River',-73.9715,40.7345,60),('East River',-73.9995,40.7045,50),('Upper New York Bay',-74.048,40.666,60),('Lower New York Bay',-74.07,40.54,55),('Jamaica Bay',-73.845,40.612,50),('Long Island Sound',-73.765,40.845,45),('Harlem River',-73.9295,40.822,40),('Newtown Creek',-73.9375,40.7355,12),('Gowanus Canal',-73.991,40.6745,12),('Flushing Bay',-73.852,40.774,20),('Atlantic Ocean',-73.93,40.553,60),('The Narrows',-74.0445,40.6065,30),('Arthur Kill',-74.211,40.565,15),('Kill Van Kull',-74.11,40.6455,15)):
    p=model(np.array([[lon,lat]]))[0]; out.append([n,round(float(p[0])),round(float(p[1])),0,'w',r])
for n,lon,lat in(('Manhattan',-73.9685,40.7795),('Brooklyn',-73.951,40.650),('Queens',-73.817,40.7185),('The Bronx',-73.868,40.848),('Staten Island',-74.151,40.580)):
    p=model(np.array([[lon,lat]]))[0]; out.append([n,round(float(p[0])),round(float(p[1])),0,'B',200])
# Let search distinguish places that share a name. Link a landmark to a
# building only when its name and location agree with the building index.
import gzip
def simple(s):
    return re.sub(r'[^a-z0-9]','',s.lower().removeprefix('the '))
titles={}
for name,x,y,bin_,h,_ in json.load(gzip.open('site/search/names.bin')):
    if bin_ and bin_%1000000: titles.setdefault(simple(name),[]).append((x,y,bin_,h))
for geom in B.values(): sh.prepare(geom)
for o in out:
    n,x,y,z,k,r=o
    if k in 'Bwb': continue
    district=next((b for b,geom in B.items() if sh.contains_xy(geom,x,y)), '')
    o.append(district)
    if k=='l':
        nearby=[q for q in titles.get(simple(n),[]) if (q[0]-x)**2+(q[1]-y)**2<150**2]
        if len(nearby)==1: o.append(nearby[0])
out.sort(key=lambda o:-o[5]); json.dump(out,open('site/labels.json','w'),separators=(',',':'),ensure_ascii=False)
import collections; print(collections.Counter(o[4] for o in out))
for k in 'hlpbi': print(k,'; '.join(f'{o[0]} {o[3] if k=="l" else ""}' for o in out if o[4]==k)[:2300])
