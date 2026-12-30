"""Fifty invented New Yorkers and the places they go. Step one of two: this picks real places, bake/lives.mjs works out the routes. Writes work/lives.json.

Nobody here is real. First names, ages, jobs and hours are made up. The mix follows the Census Bureau's 2020-24 American Community Survey for the city,
as City Planning publishes it by neighborhood: about 1 in 5 residents is under 18 and 1 in 6 is 65 or older, and of those who work about 44% commute by public
transit, 23% drive alone, 16% work from home and 9% walk. Fields of work follow LODES 8 (2023) jobs by industry.
Each home is an apartment building with at least 20 homes, picked at random within the neighborhood, so that no household is singled out. The page names only the neighborhood."""
import json,sys,re,hashlib
import numpy as np,pandas as pd,shapely as sh,shapely.ops
sys.path.insert(0,'bake'); from planim import model
RK='/Users/joshgreenman/Experiments/nyc-nta-rankings/data/'
A=pd.read_pickle('work/attrs.pkl'); G=np.load('work/fp_model.npy',allow_pickle=True); G=G if isinstance(G[0],sh.Geometry) else sh.from_wkb(G); assert len(A)==len(G)
cen=sh.get_coordinates(sh.centroid(G)); boro=(A.bin//10**6).values; cls=A.cls.astype(str).values; addr=A.addr.astype(str).values; area=sh.area(G)
NTA={f['properties']['ntaname']:sh.make_valid(sh.transform(sh.geometry.shape(f['geometry']),model)) for f in json.load(open(RK+'raw/nta2020.geojson'))['features'] if f['properties']['ntatype']=='0'}
SHOPS=pd.read_pickle('work/shops.pkl'); KIND=['shop','restaurant','cafe','quick','bar','deli','market','pharmacy','bank','salon','laundry']
PK=json.load(open('site/parks.json')); LAB=json.load(open('site/labels.json')); SCH=json.load(open('raw/schools/atlas.json'))
# Children's play areas and park grounds, from the Parks Department's own outlines
poly=lambda q,k:sh.make_valid(sh.transform(sh.geometry.shape(q[k]),lambda c:model(c)[:,:2]))
def grounds(f,name,k):
    o={}
    for q in json.load(open(f)):
        if q.get(name) and q.get(k): o[q[name]]=o[q[name]].union(poly(q,k)) if q[name] in o else poly(q,k)
    return o
import os,pickle
if os.path.exists('work/lives_ground.pkl'): PLAY,PARK=pickle.load(open('work/lives_ground.pkl','rb'))
else:
    PLAY=grounds('raw/play/dca.json','publicname','shape'); PARK={**grounds('raw/play/zones.json','propname','multipolygon'),**grounds('raw/play/props.json','signname','multipolygon')}; pickle.dump((PLAY,PARK),open('work/lives_ground.pkl','wb'))
play={k:sh.get_coordinates(sh.point_on_surface(v))[0] for k,v in PLAY.items()}
def inside(name,h): # the nearest spot to home that is well inside the park
    g=PARK[name]; q=g.buffer(-min(70,float(np.sqrt(g.area))/4)); return sh.get_coordinates(sh.ops.nearest_points(g if q.is_empty else q,sh.Point(*h))[0])[0]
bld=lambda i,label,out=False:dict(label=label,x=round(float(cen[i,0]),1),y=round(float(cen[i,1]),1),bin=int(A.bin.iloc[i]),poly=np.round(sh.get_coordinates(sh.simplify(sh.get_exterior_ring(sh.get_geometry(G[i],0)),.4)),1).tolist())
spot=lambda p,label:dict(label=label,x=round(float(p[0]),1),y=round(float(p[1]),1),out=1)
SALT=dict(guo=3,lucille=2,gloria=1,nina=2)
def rnd(s): s+=str(SALT.get(s,'')); return np.random.default_rng(int(hashlib.md5(s.encode()).hexdigest()[:8],16))
ENT=np.array([r[:2] for r in json.load(open('site/entrances.json'))['rows']],float)*.1
def home(who,nta,need,far):
    P=NTA[nta]; sh.prepare(P); ok=(A.units.values>=need)&np.isin([c[:1] for c in cls],list('CDR'))&(area>150)&(A.main.values==True); i=np.flatnonzero(ok); i=i[sh.contains_xy(P,cen[i,0],cen[i,1])]
    d=np.sqrt(((cen[i][:,None]-ENT[None])**2).sum(2)).min(1); j=i[d<far] if (d<far).sum()>2 else i[np.argsort(d)[:5]]; assert len(j),(who,nta); w=np.minimum(A.units.values[j],200.); return int(rnd(who).choice(j,p=w/w.sum()))
def near(P,h,lo): d=np.hypot(P[:,0]-h[0],P[:,1]-h[1]); return int(np.where(d<lo,1e9,d).argmin())
def place(spec,h,b):
    k,_,v=spec.partition(':'); far=re.search(r'@(\d+)',v); lo=int(far[1]) if far else 0; v=re.sub(r'@\d+','',v); v,_,label=v.rpartition('|') if '|' in v and k!='xy' and k!='s' else (v,'','') if k!='xy' and '|' not in v else v.rpartition('|')
    if k=='a': # an address: borough digit, address
        q=np.flatnonzero((boro==int(v[0]))&(addr==v[2:])); assert len(q),spec; return bld(q[area[q].argmax()],label)
    if k=='k': # nearest storefront of a kind
        S=[s for s in SHOPS if s[7]==KIND.index(v) and s[11]]; i=near(np.array([[s[1],s[2]] for s in S]),h,lo or 90); s=S[i]; bi=np.flatnonzero(sh.dwithin(G,sh.Point(s[1],s[2]),1.5)); return dict(label=label or SAY[v],x=round(float(s[1]),1),y=round(float(s[2]),1))
    if k=='p': n=list(play); c=np.array([play[q] for q in n]); i=near(c,h,60); return spot(c[i],n[i])
    if k in 'PL': return spot(inside(v,h),label or v)
    if k=='xy': x,y=map(float,v.split()); return spot((x,y),label)
    if k=='c': # nearest building of a class
        q=np.flatnonzero([c.startswith(v) for c in cls]); q=q[(boro[q]==b)&(area[q]>120)]; i=q[near(cen[q],h,lo or 120)]; return bld(i,label)
    if k=='s': # nearest public school with these grades, in the same borough
        S=[s for s in SCH if s['sector']=='public' and s['grades'] and s['lat'] and re.match(v,s['grades'])]; P=model(np.array([[s['lon'],s['lat']] for s in S]))[:,:2]; i=near(P,h,lo or 60); j=int(sh.STRtree(G).nearest(sh.Point(*P[i]))); nm=re.sub(r'\b([PIJM]\.S\.)(\s*)0+(?=\d)',r'\1 ',re.sub(r'\s+',' ',S[i]['name'])); return bld(j,label or nm)
    raise KeyError(spec)
SAY=dict(cafe='a cafe',deli='a deli',market='a food market',restaurant='a restaurant',laundry='a laundromat')
U='bus'; W='walk'; T='transit'; B='bike'; C='car'
PKS='s:PK-0?5|'; EL='s:(PK|K|0K)-0?[568]|'; MID='s:(PK|K|0?6)-0?8|'
# id, name, age, who they are, neighborhood, weekday trips, weekend trips. A time with @ is when they have to be there; the rest are when they leave.
# A fourth item lists whose hands they hold on the way.
PEOPLE=[
('rosa','Rosa',52,'Home health aide','Washington Heights (South)',[('@8:30','a:2|3015 RIVERDALE AVENUE|a patient’s apartment in Riverdale',T),('16:35','home',T)],[('10:10','k:market',W),('11:00','home',W),('15:00','P:Highbridge Park',W),('16:20','home',W)]),
('daniel','Daniel',34,'Line cook','East Harlem (South)',[('@12:00','a:1|225 PARK AVENUE SOUTH|a restaurant near Union Square',T),('22:15','home',T)],[('@12:00','a:1|225 PARK AVENUE SOUTH|a restaurant near Union Square',T),('22:30','home',T)]),
('priya','Priya',29,'Software engineer, works from home','Murray Hill-Kips Bay',[('8:20','k:cafe',W),('8:45','home',W),('12:30','k:deli',W),('12:50','home',W),('18:10','L:Madison Square Park',W),('19:00','home',W)],[('10:40','L:Bryant Park',W),('12:15','home',W),('19:00','k:restaurant',W),('21:00','home',W)]),
('walter','Walter',78,'Retired bus driver','Upper West Side (Central)',[('9:30','L:Riverside Park',W),('10:50','home',W),('14:00','k:market',W),('14:40','home',W)],[('10:00','L:Riverside Park',W),('11:30','home',W)]),
('mei','Mei',71,'Retired garment worker','Chinatown-Two Bridges',[('7:15','P:Columbus Park',W),('8:40','home',W),('10:30','k:market',W),('11:10','home',W)],[('7:30','P:Columbus Park',W),('9:00','home',W),('12:00','k:restaurant',W),('13:30','home',W)]),
('marcus','Marcus',41,'Hotel front desk clerk','Harlem (South)',[('@7:00','a:1|1335 AVENUE OF THE AMERICAS|a hotel on Avenue of the Americas',T),('15:15','home',T)],[('11:00','L:Marcus Garvey Park',W),('12:30','home',W),('18:00','k:restaurant',W),('19:40','home',W)]),
('luis','Luis',44,'Apartment building porter','Inwood',[('@7:00','c:D|an apartment building',W),('12:00','k:deli',W),('12:20','c:D|an apartment building',W),('16:00','home',W)],[('9:30','L:Inwood Hill Park',W),('11:30','home',W)]),
('noah','Noah',11,'Sixth grader','Upper East Side-Yorkville',[('@8:15',MID,W),('14:50','k:deli',W),('15:05','home',W)],[('11:00','p:',W),('12:40','home',W)],'school'),
('nina','Nina',61,'Retired early, has a dog','Chelsea-Hudson Yards',[('7:10','P:Chelsea Park',W),('7:50','home',W),('16:30','P:Chelsea Park',W),('17:10','home',W)],[('8:20','P:Chelsea Park',W),('9:10','home',W),('16:30','P:Chelsea Park',W),('17:10','home',W)],'dog'),
('denise','Denise',47,'Hospital billing clerk','Soundview-Bruckner-Bronx River',[('@9:00','a:2|111 EAST 210 STREET|Montefiore Medical Center',U),('17:10','home',U)],[('10:50','c:M1|church',W),('12:45','home',W)]),
('grace','Grace',31,'Elementary school teacher','University Heights (North)-Fordham',[('@7:50',EL,W),('15:20','k:cafe',W),('15:45','home',W)],[('11:00','k:market',W),('11:45','home',W),('14:00','p:',W),('15:00','home',W)],'school'),
('tasha','Tasha',42,'Social worker','Wakefield-Woodlawn',[('@9:00','a:2|2100 BARTOW AVENUE|an office at Bay Plaza',C),('17:15','home',C)],[('13:00','a:2|2100 BARTOW AVENUE|the Bay Plaza stores',C),('14:45','home',C)]),
('malik','Malik',30,'Customer support agent, works from home','Mott Haven-Port Morris',[('7:50','k:deli',W),('8:10','home',W),('17:30','P:St. Mary\'s Park|St. Mary’s Park',W),('18:30','home',W)],[('10:30','P:St. Mary\'s Park|St. Mary’s Park',W),('12:00','home',W)]),
('gloria','Gloria',66,'Retired, looks after her grandson','Soundview-Clason Point',[('@8:05',EL,W,['amir']),('8:12','home',W),('14:15',EL,W),('14:35','p:',W,['amir']),('15:40','home',W,['amir'])],[('11:00','p:',W,['amir']),('12:30','home',W,['amir'])],'school'),
('amir','Amir',8,'Third grader','=gloria',[],[],'school'),
('aaliyah','Aaliyah',14,'Ninth grader','Norwood',[('@8:00','s:0?9-12|',W),('15:00','home',W)],[('13:00','P:Williamsbridge Oval',W),('14:40','home',W)],'school'),
('frank','Frank',75,'Retired electrician','Throgs Neck-Schuylerville',[('8:30','k:cafe',W),('9:40','home',W),('13:00','c:P8|library',W),('14:30','home',W)],[('9:00','k:cafe',W),('10:15','home',W)]),
('victor','Victor',57,'Looking for work','Parkchester',[('10:00','c:P8|library',W),('13:00','k:market',W),('13:30','home',W)],[('12:00','k:market',W),('12:50','home',W)]),
('andre','Andre',45,'Electrician on a construction site','East New York (North)',[('@7:00','a:1|1 LIBERTY PLAZA|a job site in Lower Manhattan',T),('15:35','home',T)],[('9:30','k:market',W),('10:15','home',W),('13:00','p:',W),('14:15','home',W)]),
('carmen','Carmen',49,'Office cleaner, evening shift','Bushwick (West)',[('10:00','k:laundry',W),('11:00','home',W),('@16:00','a:1|1345 AVENUE OF THE AMERICAS|an office building on Avenue of the Americas',T),('22:20','home',T)],[('10:50','c:M1|church',W),('12:30','home',W),('14:00','k:market',W),('14:45','home',W)]),
('olu','Olu',36,'Nurse, night shift','Flatbush',[('7:40','home',T),('16:20','k:market',W),('16:50','home',W),('@19:00','a:1|545 1 AVENUE|a hospital on First Avenue',T)],[('7:40','home',T),('16:20','k:market',W),('16:50','home',W),('@19:00','a:1|545 1 AVENUE|a hospital on First Avenue',T)]),
('yolanda','Yolanda',55,'School cafeteria worker','East Flatbush-Farragut',[('@7:00','s:.*-12@2200|a high school cafeteria',U),('14:30','home',U)],[('10:45','c:M1|church',W),('12:50','home',W)],'school'),
('ben','Ben',28,'Barista','Williamsburg',[('@6:45','k:cafe@600|a cafe',W),('15:00','P:McCarren Park',W),('16:00','home',W)],[('@7:15','k:cafe@600|a cafe',W),('15:30','home',W)]),
('theo','Theo',33,'Architect','Greenpoint',[('@9:15','a:3|45 MAIN STREET|an office in Dumbo',B),('18:05','home',B)],[('10:30','P:McCarren Park',B),('12:30','home',B)]),
('nadia','Nadia',37,'Dental hygienist','Bay Ridge',[('@8:30','c:K@2600|a dental office',C),('17:00','home',C)],[('10:00','P:Owl\'s Head Park|Owl’s Head Park',W),('11:20','home',W)]),
('stan','Stan',58,'Auto mechanic','Sheepshead Bay-Manhattan Beach-Gerritsen Beach',[('@8:00','c:G@2600|an auto shop',C),('17:30','home',C)],[('9:00','k:cafe',W),('9:50','home',W)]),
('sam','Sam',40,'Graphic designer, works from home','Park Slope',[('@8:20',PKS,W,['june']),('8:27','home',W),('14:15',PKS,W),('14:35','p:',W,['june']),('15:45','home',W,['june'])],[('10:00','L:Prospect Park',W,['june']),('12:00','home',W,['june'])],'school'),
('june','June',4,'Pre-K student','=sam',[],[],'school'),
('miriam','Miriam',30,'Home with a baby this year','Midwood',[('9:45','p:',W,['eli']),('11:15','home',W,['eli']),('15:30','k:market',W,['eli']),('16:20','home',W,['eli'])],[('10:30','p:',W,['eli']),('12:00','home',W,['eli'])],'pram'),
('eli','Eli',1,'A baby in a stroller','=miriam',[],[]),
('tyrell','Tyrell',16,'High school junior','Canarsie',[('@8:00','a:3|29 FT GREENE PLACE|Brooklyn Technical High School',T),('15:30','home',T)],[('14:00','P:Canarsie Park',W),('16:00','home',W)],'school'),
('bernice','Bernice',82,'Retired nurse','Bedford-Stuyvesant (East)',[('10:15','c:P8|library',W),('12:00','home',W)],[('10:20','c:M1|church',W),('12:40','home',W)]),
('dmitri','Dmitri',73,'Retired engineer','Brighton Beach',[('9:15','P:Coney Island Beach & Boardwalk|the Brighton Beach boardwalk',W),('10:45','home',W),('15:00','k:market',W),('15:40','home',W)],[('9:30','P:Coney Island Beach & Boardwalk|the Brighton Beach boardwalk',W),('11:30','home',W)]),
('hannah','Hannah',24,'Graduate student','Crown Heights (North)',[('@10:30','a:1|51 WASHINGTON SQUARE S|a New York University building',T),('18:20','home',T)],[('11:30','k:cafe',W),('14:00','home',W)]),
('fatima','Fatima',27,'Accountant','Astoria (Central)',[('@9:00','a:1|1345 AVENUE OF THE AMERICAS|an office on Avenue of the Americas',T),('18:00','home',T)],[('12:00','k:cafe',W),('13:20','home',W)]),
('jin','Jin',32,'Bank analyst','Sunnyside',[('@8:30','a:1|1 LIBERTY PLAZA|an office on Broadway in the Financial District',T),('19:00','home',T)],[('11:00','k:restaurant',W),('12:30','home',W)]),
('ravi','Ravi',39,'Store manager','Glendale',[('@9:30','a:4|90-15 QUEENS BOULEVARD|the Queens Center mall',U),('18:15','home',U)],[('@10:30','a:4|90-15 QUEENS BOULEVARD|the Queens Center mall',U),('18:30','home',U)]),
('kevin','Kevin',48,'Contractor','Bayside',[('@7:30','c:F@2600|a workshop',C),('16:30','home',C)],[('10:00','k:market',W),('10:50','home',W)]),
('raj','Raj',51,'Pharmacist','Queens Village',[('@9:00','a:4|89-11 MERRICK BOULEVARD|a pharmacy near the library in Jamaica',C),('18:30','home',C)],[('11:00','p:',W),('12:15','home',W)]),
('claire','Claire',45,'Book editor, works from home','Forest Hills',[('8:30','k:cafe',W),('9:00','home',W),('17:15','L:Flushing Meadows Corona Park',W),('18:15','home',W)],[('10:00','k:market',W),('10:45','home',W)]),
('ana','Ana',36,'At home with her son','Jackson Heights',[('@8:05',EL,W,['mateo']),('8:12','k:market',W),('8:40','home',W),('14:15',EL,W),('14:35','p:',W,['mateo']),('15:50','home',W,['mateo'])],[('10:30','p:',W,['mateo']),('12:00','home',W,['mateo'])],'school'),
('mateo','Mateo',6,'First grader','=ana',[],[],'school'),
('sofia','Sofia',17,'High school senior','Corona',[('@8:00','a:4|31-10 THOMSON AVENUE|a high school in Long Island City',T),('15:10','home',T)],[('13:00','k:cafe',W),('14:15','home',W)],'school'),
('guo','Guo',69,'Retired, looks after his granddaughter','Flushing-Willets Point',[('@8:10',EL,W,['lily']),('8:17','home',W),('14:15',EL,W),('14:35','p:',W,['lily']),('15:40','home',W,['lily'])],[('10:00','p:',W,['lily']),('11:40','home',W,['lily'])],'school'),
('lily','Lily',5,'Kindergartner','=guo',[],[],'school'),
('lucille','Lucille',68,'Retired, volunteers at the library','Jamaica',[('@10:00','a:4|89-11 MERRICK BOULEVARD|Queens Public Library’s Central Library',W),('13:00','home',W)],[('10:40','c:M1|church',W),('12:40','home',W)]),
('kim','Kim',19,'Community college student','Woodside',[('@9:15','a:4|31-10 THOMSON AVENUE|LaGuardia Community College',T),('15:00','home',T)],[('12:00','k:cafe',W),('15:00','home',W)]),
('patrick','Patrick',50,'City clerk','St. George-New Brighton',[('@9:00','a:1|1 CENTRE STREET|the Municipal Building','ferry'),('17:05','home','ferry')],[('10:00','p:',W),('11:15','home',W)]),
('joe','Joe',44,'Plumber','New Springville-Willowbrook-Bulls Head-Travis',[('@7:45','c:D@2600|a job at an apartment building',C),('16:00','home',C)],[('10:30','P:Willowbrook Park',W,['gia']),('12:00','home',W,['gia'])]),
('gia','Gia',13,'Eighth grader','=joe',[('@8:00',MID,W),('14:40','home',W)],[],'school')]
assert len(PEOPLE)==50 and len({p[0] for p in PEOPLE})==50
SHOW={'Murray Hill-Kips Bay':'Kips Bay','Chinatown-Two Bridges':'Chinatown','Upper East Side-Yorkville':'the Upper East Side','Chelsea-Hudson Yards':'Chelsea','Soundview-Bruckner-Bronx River':'Soundview','Soundview-Clason Point':'Soundview','University Heights (North)-Fordham':'Fordham','Wakefield-Woodlawn':'Wakefield','Mott Haven-Port Morris':'Mott Haven','Throgs Neck-Schuylerville':'Throgs Neck','East Flatbush-Farragut':'East Flatbush','Sheepshead Bay-Manhattan Beach-Gerritsen Beach':'Sheepshead Bay','Bedford-Stuyvesant (East)':'Bedford-Stuyvesant','Flushing-Willets Point':'Flushing','St. George-New Brighton':'St. George','New Springville-Willowbrook-Bulls Head-Travis':'Willowbrook','Upper West Side (Central)':'the Upper West Side'}
out=[]; homes={}
for p in PEOPLE:
    i,nm,age,who,nta,wd,we=p[:7]; flag=p[7] if len(p)>7 else ''
    nta0=nta[1:] if nta[0]=='=' else ''
    if nta[0]=='=': h=homes[nta[1:]]; nta=h[1]
    else: h=(home(i,nta,20 if not nta.startswith('New Spring') else 8,700 if any(t[2] in (T,U,'ferry') for t in wd) else 2500),nta)
    homes[i]=h; H=bld(h[0],'home'); hp=(H['x'],H['y']); b=int(boro[h[0]]); memo={}
    def trips(L):
        o=[]
        for t in L:
            q=H if t[1]=='home' else memo.setdefault(t[1],place(t[1],hp,b)); o.append(dict(at=t[0],to=q,by=t[2],**({'with':t[3]} if len(t)>3 else {})))
        return o
    r=dict(id=i,name=nm,age=age,who=who,area=SHOW.get(nta,re.sub(r' \(.*','',nta)),lead=nta0 if nta0 else None,boro=b,home=H,weekday=trips(wd),weekend=trips(we),flag=flag); out.append(r)
    print(f"{nm:9}{age:3} {who[:34]:35}{nta[:26]:27}", '; '.join(f"{k.split('|')[0][:14]}>{v['label'][:34]} {np.hypot(v['x']-hp[0],v['y']-hp[1]):.0f}m" for k,v in memo.items()))
json.dump(out,open('work/lives.json','w'),ensure_ascii=False)
