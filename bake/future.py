"""What may come next, for the "What the future could bring" button -> site/future.bin
Planned buildings: every unfinished new-building filing at the Department of Buildings that is 75 feet or taller and still active, plus a few towers known from published reports.
A filing gives the height, floors and floor area. The outline is the building's OpenStreetMap construction outline where one fits, and otherwise an estimate: as much of the tax lot as the floor area needs.
Also the Interborough Express route (OpenStreetMap), buildings a facade drone might visit, and shopping centers with houses nearby for delivery drones.
Needs raw/newer (fetch_newer.py; construction.json and ibx.json are OpenStreetMap lookups)."""
import sys; sys.path.insert(0,'bake'); import json,re,gzip,pickle,collections,datetime,numpy as np,pandas as pd,shapely as sh,shapely.ops as so,planim,newer,shapes
from dem_check import at
f=newer.f; FT=.3048; xy=lambda L:planim.model(np.asarray(L,float))[:,:2]
def title(s):
    s=re.sub(r'\s+',' ',str(s)).strip().lower(); s=re.sub(r'\b(\d+)\b(?= (street|avenue|st|ave|road|drive|place|terrace)\b)',lambda m:m[1]+('th' if 10<int(m[1])%100<14 else {1:'st',2:'nd',3:'rd'}.get(int(m[1])%10,'th')),s); return re.sub(r'(^|[ -])([a-z])',lambda m:m[1]+m[2].upper(),s)
# public projects: place, what it is and where the facts come from. Dollar amounts are the city's planned spending for fiscal years 2026 to 2035
CI=('https://www.nyc.gov/content/climate/pages/coastal-infrastructure','the city’s coastal projects page, read December 2026'); SW=('https://planning.erdc.dren.mil/toolbox/library/ChiefReports/SouthShoreStatenIsland_2024.pdf','the Army Corps’ 2024 report')
CS=('https://www.nyc.gov/assets/omb/downloads/pdf/exec25/typ5-25.pdf','the city’s Ten-Year Capital Strategy, May 2025')
SAS=('https://www.governor.ny.gov/news/governor-hochul-announces-mta-advances-final-construction-contract-second-avenue-subway-phase','the governor’s office, Sept. 14, 2026')
PSA=('https://www.nyc.gov/assets/bronxcb10/downloads/pdf/presentations/metro-north.pdf','an MTA presentation to Bronx Community Board 10, 2026')
JAIL=('https://www.nyc.gov/site/dcas/news/035-27/mayor-mamdani-releases-city-s-first-comprehensive-plan-close-rikers-island','the mayor’s office, November 2026')
BKJ=('https://www.nyc.gov/site/ddc/about/press-releases/2026/pr-042326-Brooklyn-BBJ-Facility.page','the Department of Design and Construction, April 23, 2026')
q=lambda n:f'A station on the Second Avenue subway’s second phase, which would run the Q from 96th Street to 125th Street. The $6.97 billion project is due by fall 2032.'
m='One of four new Metro-North stations in the east Bronx, with trains to Penn Station. The project is due to be substantially complete in the second quarter of 2030. Temporary service could start in 2027.'
j='One of four jails meant to replace Rikers Island. The city plans to open all four by the end of 2032.'
PA=('https://www.panynj.gov/content/dam/corporate/public-hearings-pdfs/PANYNJ_CapitalPlan2026-2035.pdf','the Port Authority’s 2026–2035 Capital Plan')
ETI=('https://www.etihadpark.com/article/new-york-city-fc-installs-final-steel-beam-at-etihad-park','New York City FC, 2026')
WORKS=[('Kennedy: New Terminal One',-73.7897,40.6434,'A $9.5 billion international terminal of 2.4 million square feet. Kennedy’s roads and AirTrain are being rebuilt too, with new train cars and stations and twice the capacity.',PA),
('LaGuardia: new Terminal A',-73.8862,40.7735,'A new terminal that keeps the landmark Marine Air Terminal and replaces a small 1980s concourse. A walkway would connect Terminals B and C.',PA),
('Newark: new Terminal B and AirTrain',-74.1777,40.6905,'A new Terminal B, a bigger Terminal A, a third major runway and a $3.5 billion AirTrain due to open in 2030.',PA),
('Midtown Bus Terminal',-73.9910,40.7569,'An $11 billion replacement for the bus terminal. The first phase, with ramps and bus storage, is due in 2030. The main terminal and 3.5 acres of green space are due in 2035.',PA),
('Kennedy: Terminal 6, second phase',-73.7795,40.6478,'The $4.2 billion terminal’s first gates opened in December 2026. The second phase is due in 2028.',('https://aviationa2z.com/index.php/2026/12/04/new-york-jfk-terminal-6-opens-as-19-billion-airport-modernization-continues/','news reports, December 2026')),
('Hudson Tunnel',-74.0073,40.7546,'A new rail tunnel to New Jersey, due to open in 2035. The old tunnel’s repairs are due to be finished in 2038.',('https://www.gatewayprogram.org/hudson-tunnel-project.html','the Gateway Development Commission')),
('125th Street station',-73.9378,40.8045,q(0),SAS),('116th Street station',-73.9375,40.7971,q(0),SAS),('106th Street station',-73.9421,40.7904,q(0),SAS),
('Hunts Point station',-73.8897,40.82004,m,PSA),('Parkchester/Van Nest station',-73.8619,40.84203,m,PSA),('Morris Park station',-73.84344,40.85039,m,PSA),('Co-op City station',-73.82779,40.85897,m,PSA),
('Brooklyn jail',-73.99049,40.68917,'It’s due to be completed in spring 2029, the first of four jails meant to replace Rikers Island. The budget is $2.959 billion.',BKJ),('Manhattan jail',-74.00058,40.71673,j,JAIL),('Bronx jail',-73.90999,40.80797,j,JAIL),('Queens jail',-73.82588,40.71324,j,JAIL),
('Newtown Creek sewage tunnel',-73.94466,40.73218,'A $3.3 billion storage tunnel, meant to keep sewage out of the creek when it rains hard. This marks the treatment plant. The document doesn’t give the tunnel’s route.',CS),
('Shore Road Bridge',-73.81608,40.86153,'$531.8 million to reconstruct the bridge over the Hutchinson River.',CS),('Gowanus Canal sewage tanks',-73.9873,40.6815,'$553.4 million for tanks that hold back sewage during storms.',CS),
('East Side Coastal Resiliency',-73.9738,40.7190,'$401.1 million toward flood protection along the East River.',CS),('Etihad Park',-73.84336,40.75834,'A 25,000-seat soccer stadium for New York City FC. The club expects to start playing there in the 2027–28 season.',ETI),
('Willets Point homes and school',-73.8408,40.7568,'2,500 affordable homes, a 650-seat public school, a 250-room hotel and more than 40,000 square feet of public open space. The spot is approximate.',ETI),
('Arthur Ashe Stadium',-73.8470,40.7499,'An $800 million renovation of the tennis stadium and a new players’ center, paid for by the U.S. Tennis Association. Both are due before the U.S. Open in August 2027.',('https://www.enr.com/articles/60770-800m-renovation-and-expansion-underway-at-worlds-largest-tennis-stadium','Engineering News-Record, May 2025')),
('Fifth Avenue redesign',-73.9767,40.7595,'$402 million to widen the sidewalks and cut five traffic lanes to three between Bryant Park and Central Park. Construction was due to start in 2028.',('https://www.nyc.gov/mayors-office/news/2025/05/mayor-adams-new-investments-totaling-400-million-fully-fund-transformation-of','the mayor’s office, May 2025')),
('Hudson Yards, second phase',-74.0043,40.7557,'Up to 4,000 homes on a platform over the western rail yards, under a tentative deal the city and Related Companies announced in June 2025.',('https://www.nyc.gov/mayors-office/news/2025/06/mayor-adams-helps-negotiate-agreement-add-nearly-50-percent-more-affordable-housing-units-to','the mayor’s office, June 2025')),
('Nereid Avenue bridge',-73.8600,40.90057,'$325.5 million to reconstruct the bridge over the Bronx River Parkway.',CS),('Queensway park',-73.8555,40.7108,'$147.2 million to turn part of an abandoned Long Island Rail Road branch into a park. The spot is approximate.',CS),
('Brownsville Recreation Center',-73.90278,40.65611,'$160 million to rehabilitate and build.',CS),('Roy Wilkins Recreation Center',-73.77335,40.68785,'$114.8 million for construction.',CS),('Red Hook Recreation Center',-74.00404,40.67216,'$111.8 million to reconstruct.',CS),
('Passerelle Bridge',-73.84413,40.75275,'$146.2 million to reconstruct the bridge and roof at the entrance to Flushing Meadows Corona Park.',CS),('Coney Island Boardwalk',-73.9800,40.5727,'$114.6 million for improvements.',CS),
('Financial District and Seaport shoreline',-74.0042,40.7046,'A plan to extend the shore up to 200 feet into the East River, with a raised waterfront that blocks floods. It would cost an estimated $5 billion to $7 billion, and the city is preparing to apply for federal money. The shape here is a guess.',CI),('The Battery’s raised wharf',-74.0160,40.7018,'A $200 million project to rebuild and raise the waterfront promenade. The last phase is due to finish in 2027.',CI),('Staten Island seawall',-74.0850,40.5690,'A buried seawall from Fort Wadsworth to Oakwood Beach, planned by the Army Corps of Engineers to stand 21.4 feet above sea level. Its line here is approximate.',SW),('Battery Park City flood barrier',-74.01805,40.71205,'A 1.5-mile barrier of low walls, planters and gates, up to nearly 10 feet high. Work began in late 2025 and is due to finish in late 2030. It’s drawn 6 feet high all along, with gaps where gates would close.',('https://www.bpcresiliency.info/construction-updates','the project’s construction page, read December 2026')),
('Wagner Park, rebuilt',-74.0177,40.705,'Finished in September 2026 as part of Battery Park City’s southern flood defenses, with a wall buried under the lawn. The plan was to raise the park to 19.8 feet. The shape here is a guess.',('https://bpca.ny.gov/sbpcrp/','the Battery Park City Authority, September 2026')),
('Corona cloudburst project',-73.85224,40.74888,'Tanks under the front lawn and parking lot of the New York Hall of Science and the field at Park of the Americas, with porous pavement in parking lanes. A June 2025 schedule had construction running from late 2026 through at least 2028.',('https://www.nyc.gov/assets/dep/downloads/pdf/climate-resiliency/corona-presentation-06-16-25.pdf','the Department of Environmental Protection, June 2025')),
('Kissena cloudburst project',-73.81689,40.74425,'Tanks under the cricket fields in Kissena Park, with porous pavement on nearby streets. A 2024 schedule had construction running from late 2026 to 2028.',('https://www.nyc.gov/assets/dep/downloads/pdf/climate-resiliency/kissena-presentation-06-11-24.pdf','the Department of Environmental Protection, June 2024')),
('Parkchester and Morris Park cloudburst project',-73.8545,40.839,'Tanks under playgrounds, with porous pavement in parking lanes. A 2024 schedule had construction running from late 2026 to early 2028.',('https://www.nyc.gov/assets/dep/downloads/pdf/climate-resiliency/cb-9-11-cloudburst-presentation_04102024.pdf','the Department of Environmental Protection, April 2024')),
('East New York cloudburst project',-73.8879,40.66,'Tanks in and around Linden Park, with porous pavement in parking lanes. Construction is expected from early 2027 to early 2030.',('https://www.nyc.gov/assets/dep/downloads/pdf/climate-resiliency/east-ny-60-design-presentation.pdf','the Department of Environmental Protection, August 2025')),
('Homecrest cloudburst project',-73.9576,40.6042,'Tanks under Kelly Park, Sgt. Joyce Kilmer Square and a school parking lot, for $95 million. Construction is expected from mid-2028 to mid-2031. This marks Kelly Park.',('https://www.nyc.gov/assets/dep/downloads/pdf/climate-resiliency/homecrest-cloudburst-intro-presentation-260520.pdf','the Department of Environmental Protection, May 2026')),
('Brownsville cloudburst project',-73.9041,40.6609,'Water storage at Floyd Patterson Ballfields, Osborn Playground and Newport Playground. Construction is expected from fall 2028 to fall 2031. This marks the ballfields.',('https://www.nyc.gov/assets/dep/downloads/pdf/climate-resiliency/cb16-presentation-brownsville-resiliency-040926.pdf','the city’s presentation, April 2026')),
('Rufus King Park storm tanks',-73.80443,40.70438,'Tanks under the park’s turf field, to take in street runoff. The city lists them as under construction. No finish date is published.',('https://data.cityofnewyork.us/d/df32-vzax','the city’s green infrastructure list, December 2026')),
('Archie Spigner Park storm tanks',-73.77857,40.69376,'Tanks under the park’s lawn. Construction was due to begin in mid-2026. No finish date is published.',('https://www.nyc.gov/site/dep/environment/cloudburst.page','the Department of Environmental Protection, read December 2026')),
('Clinton Houses storm tanks',-73.9465,40.7929,'Tanks under the grounds of the public housing complex. No dates are published.',('https://data.cityofnewyork.us/d/df32-vzax','the city’s green infrastructure list, December 2026')),
('McCarren Park storm storage',-73.95499,40.72137,'Pipes and stone under the park to hold stormwater. No dates are published.',('https://data.cityofnewyork.us/d/df32-vzax','the city’s green infrastructure list, December 2026')),
('Broadway Junction plaza',-73.90386,40.67914,'Money for a new gateway plaza. The document gives no separate amount.',CS),('Jamaica Station plaza',-73.80883,40.69876,'Money for a new plaza. The document gives no separate amount.',CS),
('Brooklyn Bridge–Montgomery flood protection',-73.9925,40.7097,'$46.1 million toward protecting the Lower East Side from coastal floods.',CS),('Fresh Kills South Park',-74.1950,40.5640,'$36.6 million to build a park at the former landfill. The spot is approximate.',CS),('Tottenville shoreline protection',-74.2480,40.4990,'$20.6 million.',CS)]
# the projects where building has begun. The rest are funded, planned or proposed
BUILDING=('Battery Park City flood','Wagner Park','Rufus King Park','The Battery’s raised wharf','Kennedy','Midtown Bus','Hudson Tunnel','125th','116th','106th','Hunts Point','Parkchester','Morris Park','Co-op City','Brooklyn jail','Gowanus Canal','East Side Coastal','Etihad','Willets Point homes','Arthur Ashe','Brooklyn Bridge–Montgomery')
def works():
    X=xy([(w[1],w[2]) for w in WORKS]); g=[e['geometry'] for e in json.load(open('raw/capital/osm.json'))['elements'] if e.get('tags',{}).get('name')=='Second Avenue Subway Phase 2']
    shapes.init(); T=sh.STRtree(shapes.fp); D=pd.read_pickle('work/newer/drawn.pkl').drop_duplicates('bin').set_index('bin').top; top=np.nan_to_num(D.reindex(shapes.A.bin.astype(int)).values)      # a label over a building stands on its roof
    roof=lambda x,y:round(float(max([top[i] for i in T.query(sh.Point(x,y),'intersects')]+[0])),1)
    return [[w[0],round(float(x)),round(float(y)),w[3],*w[4],int(any(w[0].startswith(q) for q in BUILDING)),roof(x,y)] for w,(x,y) in zip(WORKS,X)],[np.round(xy([(p['lon'],p['lat']) for p in q])).astype(int).ravel().tolist() for q in g]
def save(d):
    d['work'],d['q']=works(); open('site/future.bin','wb').write(gzip.compress(json.dumps(d,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0))
AMC='https://raw.githubusercontent.com/NYCDOB/ActiveNB_A1enlargements/gh-pages/data/Active%20NB_Alt%201%20Enlargement%20Permits%20BIS%20and%20DOB%20NOW.csv'      # behind nyc.gov's Active Major Construction map
def active(n):      # mark what the city lists as active construction, and add what the filings lack
    a=pd.read_csv('raw/amc/a.csv',encoding='utf-8-sig',dtype=str); a=a[a['Permit Status'].isin(['Permit Issued','Issued','Reissued'])]; a['job']=a['Job Number'].str.split('-').str[0]; m=n.job.isin(a.job); print('in the active list',int(m.sum()),'raised to under way',int((m&(n.s<2)).sum())); n.loc[m,'s']=2
    g=lambda c:f(a[c]); o=pd.DataFrame(dict(job=a.job,h=g('Proposed Height'),fl=g('Proposed Stories'),sf=g('Total Construction Floor Area'),du=g('Proposed Dwelling Units'),latitude=a['Latitude Point'],longitude=a['Longitude Point'],borough=a['Borough Name'],bin=a['BIN Number'],type=a['Job Type'],date=pd.to_datetime(a['Permit Issuance Date'],errors='coerce'),street=a['Job Location Street Name']))
    o=o[o.type.isin(['New Building','NB'])&~o.job.isin(n.job)&f(o.latitude).notna()].sort_values('date',ascending=False).drop_duplicates('job'); r=o.h/o.fl.clip(lower=1); o=o[(o.h>=75)&(o.fl>=5)&(r>=8.5)&(r<=32)].copy()
    b=a.drop_duplicates('job').set_index('job'); code=dict(Manhattan=1,Bronx=2,Brooklyn=3,Queens=4); o['bbl']=[str(code.get(w,5)*10**9+int(b.Block[j])*10**4+int(b.Lot[j])%10000) for j,w in zip(o.job,o.borough)]
    o['addr']=[title(re.sub(r'\s+',' ',re.sub(r'\s+'+w+r'\s*$','',s))) for s,w in zip(o.street,o.borough)]; o['s']=2; o['key']=o.bbl+o.bin.astype(str); print('added from the active list',len(o)); return pd.concat([n,o[[c for c in o if c in n or c in('key','addr')]]],ignore_index=True)
def filed():
    n=pd.DataFrame(json.load(open('raw/newer/now.json'))); n=n[(n.job_type=='New Building')&n.job_filing_number.str.endswith('-I1')].copy(); n['job']=n.job_filing_number.str.split('-').str[0]; J=newer.filings(); done=dict(zip(J.job,J.done)); n=n[[not done.get(j,False) for j in n.job]]
    n['h'],n['fl'],n['sf'],n['du']=f(n.proposed_height),f(n.proposed_no_of_stories),f(n.total_construction_floor_area),f(n.proposed_dwelling_units); S=n.filing_status
    n['s']=np.where(S.isin(['Permit Entire','Permit Issued'])|n.first_permit_date.notna(),2,np.where(S.eq('Approved'),1,0)); n['date']=pd.to_datetime(n.current_status_date,errors='coerce')
    bad=S.str.contains('Withdrawn|Incomplete|QA Failed|Revoke'); r=n.h/n.fl.clip(lower=1); n=n[~bad&(n.h>=75)&(n.fl>=5)&(r>=8.5)&(r<=32)&f(n.latitude).notna()]
    n=n[(n.s==2)&(n.date>='2023-01-01')|(n.date>='2025-07-01')]      # paperwork nobody has touched in a year and a half isn't news; an issued permit gets three years
    n=n.sort_values(['s','date'],ascending=False); n['addr']=n.house_no.str.strip()+' '+n.street_name.map(title); n.loc[(n.h>1400)&n.addr.eq('340 Park Avenue'),'addr']='350 Park Avenue'; n['key']=n.bbl.fillna(n.addr)+n.bin.astype(str); return active(n).drop_duplicates('key').drop_duplicates('addr')
# Towers without a height on file, from published reports: name, address line, lot, height in feet, floors, stage, source, link
TI='https://thetowerinfo.com/nyc-skyscrapers-under-construction-proposed/'; YB='https://newyorkyimby.com/2026/12/'
LOTS={'77 West 66th Street':1011190008,'655 Madison Avenue':1013750021,'350 Park Avenue':1012870033,'175 Park Avenue':1012800030}      # looked up in the city's tax-lot file
REPORT=[('77 West 66th Street',(-73.98050,40.77353),1198,86,2,'New York YIMBY, Dec. 28, 2026',YB+'excavation-progresses-for-ramsas-86-story-supertall-at-77-west-66th-street-on-manhattans-upper-west-side.html'),
 ('655 Madison Avenue',(-73.97047,40.76462),1162,74,2,'New York YIMBY, Dec. 27, 2026',YB+'excavation-continues-for-74-story-residential-supertall-at-655-madison-avenue-on-manhattans-upper-east-side.html'),
 ('2 World Trade Center',(-74.01115,40.71226),374/FT,None,2,'The Tower Info, Dec. 10, 2026',TI),('740 8th Avenue',(-73.98760,40.75905),325/FT,None,2,'The Tower Info, Dec. 10, 2026',TI),
 ('175 Park Avenue',(-73.97620,40.75205),482/FT,None,0,'The Tower Info, Dec. 10, 2026',TI),
 ('41 West 57th Street',(-73.97585,40.76415),335/FT,63,0,'The Tower Info, Dec. 10, 2026',TI),('100 Gold Street',(-74.00350,40.71080),393/FT,None,0,'The Tower Info, Dec. 10, 2026',TI)]
def step(g,h,floor=.36):      # a tall building with no plans to go by: a base over the lot and a slimmer tower
    lo,hi=0.,60.
    for _ in range(24):
        c=(lo+hi)/2; lo,hi=(c,hi) if g.buffer(-c,join_style=2).area>max(700,min(2600,floor*g.area)) else (lo,c)
    t=g.buffer(-lo,join_style=2); t=max(sh.get_parts(t),key=lambda q:q.area) if not t.is_empty else g; return [(g,min(30.,h*.12)),(t,h)]
def main():
    shapes.init(); fp,A=shapes.fp,shapes.A; T=sh.STRtree(fp); D=pd.read_pickle('work/newer/drawn.pkl').drop_duplicates('bin').set_index('bin').top; top=np.nan_to_num(D.reindex(A.bin.astype(int)).values); fx=pickle.load(open('work/newer/fix.pkl','rb'))
    for i,o in fx['fix'].items(): top[i]=o['h']
    EXT=sh.STRtree([e['g'] for e in fx['extra']]); eh=np.array([e['h'] for e in fx['extra']]); n=filed(); P=xy(f(n.longitude).to_frame().assign(y=f(n.latitude)).values); n['x'],n['y']=P.T; print(len(n),'active filings',n.s.value_counts().to_dict())
    O=newer.outlines('raw/newer/construction.json'); O=O[O.b.notna()] if 'b' in O else O; OTR=sh.STRtree(O.g.values); W=[(r.job,f(pd.Series([r.longitude]))[0],f(pd.Series([r.latitude]))[0],int(float(r.bbl)) if r.bbl==r.bbl else np.nan,r.addr) for r in n.itertuples()]; L=newer.lots(W); out=[]; C=collections.Counter(); BEG=json.load(open('raw/evidence/begun.json'))      # from begun.py
    def built(g,h):      # is it already standing in the model?
        k=[i for i in T.query(g,'intersects') if fp[i].intersection(g).area>.35*min(g.area,fp[i].area)]; e=EXT.query(g,'intersects'); return max([top[i] for i in k]+[eh[i] for i in e]+[0])>=.72*h
    def put(name,parts,h,fl,du,s,src,url,est,date='',sign=None):
        g=parts[0][0]; X=sh.get_coordinates(g); z=float(np.nanmedian(at(X[:,0],X[:,1]))); b=float(np.nanmin(at(X[:,0],X[:,1])))
        P=[]
        for q,t in parts:
            for r in sh.get_parts(q):
                if r.geom_type!='Polygon' or r.area<20: continue
                r=sh.geometry.polygon.orient(r.simplify(.4)); P.append([round(t,1),[int(round(v*10)) for v in np.asarray(r.exterior.coords)[:-1].ravel()]])
        if P: out.append(dict(n=name,p=P,z=round(z,1),b=round(b-1,1),h=round(h/FT),f=int(fl) if fl==fl and fl else 0,u=int(du) if du==du and du else 0,s=int(s),e=est,**({'src':src,'l':url} if src else {'d':date}),**({'k':sign} if sign else {})))
    done=[]
    for name,ll,h,fl,s,src,url in REPORT:
        p=xy([ll])[0]; k=newer.lots([('S'+name,ll[0],ll[1],LOTS.get(name,np.nan),name)])['S'+name]; g=None
        if k: g=max(sh.get_parts(sh.make_valid(sh.Polygon(xy(k[0]['geometry']['rings'][0])))),key=lambda q:q.area)
        if g is None or g.area>9000: q=np.array([[-32,-30],[32,-30],[32,30],[-32,30]])*(.8 if g is not None else .55); a=np.radians(-29); g=sh.Polygon(q@np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]])+p); C['report, no lot']+=1; print('  placed by hand',name,p.round())
        H=h*FT; print('  report',name,round(g.area),'built' if built(g,H) else ''); 
        if built(g,H): continue
        put(name,step(g.buffer(-.5,join_style=2),H),H,fl or 0,0,3 if s==2 else s,src,url,1); done.append((g.buffer(12),H))
    for r in n.itertuples():
        p=sh.Point(r.x,r.y); h=r.h*FT; sf=r.sf/10.764 if r.sf==r.sf else 0; g=None; est=1
        if any(q.contains(p) for q,_ in done): C['in a report already']+=1; continue
        k=[i for i in OTR.query(p.buffer(22),'intersects')]; k=[i for i in k if O.g.values[i].area*r.fl>.45*sf and O.g.values[i].area*r.fl<3.2*max(sf,1)]
        if k: i=min(k,key=lambda i:O.g.values[i].distance(p)); g=O.g.values[i]; est=0
        elif sf and L.get(r.job): 
            try: g=newer.lotshape_(L[r.job],r.fl,sf,[],p)
            except Exception as e: C[type(e).__name__]+=1
            if g is None: a=L[r.job][0]; q=sh.make_valid(sh.Polygon(xy(a['geometry']['rings'][0]))); q=max(sh.get_parts(q),key=lambda t:t.area); g=q.buffer(-.3) if q.area<.4*sf else None
        if g is None or g.is_empty: 
            if not sf or r.fl<1: C['no outline']+=1; continue
            w=np.sqrt(max(150,min(3600,1.15*sf/r.fl)))/2; g=sh.affinity.rotate(sh.box(r.x-w,r.y-w,r.x+w,r.y+w),29 if r.borough=='Manhattan' else 0); C['square']+=1; est=2
        if built(g,h): C['already standing']+=1; continue
        C['drawn']+=1; sign=(BEG.get(r.job) or (['map',''] if est==0 else None)) if r.s==2 else None; tall=h>90 and sf and sf/r.fl<.62*g.area; put(r.addr,step(g,h,min(.7,sf/r.fl/g.area)) if tall else [(g,h)],h,r.fl,r.du,3 if sign else r.s,'','',est,r.date.strftime('%Y-%m'),sign)
    print(dict(C),len(out)); assert len(out)>250
    # ---- the Interborough Express: the longest chain of mapped track
    E=json.load(open('raw/newer/ibx.json')); R=[e for e in E if e['type']=='relation' and 'Interborough' in e['tags'].get('name','')]; print([ (e['tags'],len(e.get('members',[])),collections.Counter(m['role'] for m in e['members'])) for e in R])
    # the mapped tracks are doubled in places, so take the shortest way through them, end to end
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra; from scipy.spatial import cKDTree
    N=[];S=[]
    for m in R[0]['members']:
        if len(m.get('geometry') or [])<2: continue
        g=sh.LineString(xy([(q['lon'],q['lat']) for q in m['geometry']])).segmentize(20); c=np.asarray(g.coords); k=len(N); N+=c.tolist(); S+=[(k+i,k+i+1,1) for i in range(len(c)-1)]
    N=np.array(N); S+=[(i,j,6) for i,j in cKDTree(N).query_pairs(60)]; S=np.array(S); w=np.hypot(*(N[S[:,0]]-N[S[:,1]]).T)*S[:,2]+.01; M=coo_matrix((w,(S[:,0],S[:,1])),shape=(len(N),)*2).tocsr(); e0,e1=(int(np.argmin(np.hypot(*(N-q).T))) for q in xy([(-73.8915,40.7465),(-74.0255,40.6440)]))
    d,pr=dijkstra(M,False,e0,return_predecessors=True); assert np.isfinite(d[e1]),('the line breaks',np.isfinite(d).sum(),len(N)); L=[]; k=e1
    while k>=0: L.append(N[k]); k=pr[k]
    L=L[::-1]
    ib=sh.LineString(L); ib=ib.simplify(3.); print('Interborough',round(ib.length/1609.34,1),'miles',L[0],L[-1]); U=np.linspace(0,ib.length,int(ib.length/25)); X=np.array([ib.interpolate(u).coords[0] for u in U]); Z=at(X[:,0],X[:,1]); Z=np.nan_to_num(Z,nan=np.nanmedian(Z)); Z=pd.Series(Z).rolling(9,center=True,min_periods=1).median().rolling(9,center=True,min_periods=1).mean().values
    IB=np.round(np.c_[X,Z]*10).astype(int).ravel().tolist()
    # ---- buildings a facade drone might look over: seven floors or more, spread around the city
    H=np.maximum(top,0); ar=sh.area(fp); I=np.flatnonzero((H>30)&(H<150)&(ar>350)&(ar<4500)); rng=np.random.default_rng(7); rng.shuffle(I); got=[]; F=[]
    for i in I:
        r=fp[i].minimum_rotated_rectangle
        if fp[i].area<.8*r.area: continue
        X=np.asarray(r.exterior.coords)[:4]; c=X.mean(0)
        if any(abs(c[0]-q[0])+abs(c[1]-q[1])<650 for q in got): continue
        got.append(c); F.append([int(v*10) for v in X.ravel()]+[int(H[i]*10)]); 
        if len(F)>=170: break
    # ---- delivery drones: from big shopping centers to houses with yards within about two miles
    HUB=[('Staten Island Mall',-74.1650,40.5815),('Bricktown Centre',-74.2325,40.5270),('Gateway Center',-73.8710,40.6530),('Kings Plaza',-73.9195,40.6105),('Green Acres, Valley Stream',-73.7215,40.6625),('Rego Center',-73.8625,40.7335),('Bay Terrace',-73.7775,40.7800),('Bay Plaza',-73.8290,40.8655),('Throggs Neck Shopping Center',-73.8335,40.8255),('Fresh Meadows',-73.7820,40.7345)]
    small=np.flatnonzero((H>4)&(H<10.5)&(ar>60)&(ar<170)); cx=np.array([sh.get_coordinates(sh.centroid(fp[small]))])[0]; V=[]
    for nme,lo,la in HUB:
        p=xy([(lo,la)])[0]; d=np.hypot(*(cx-p).T); k=np.flatnonzero((d>700)&(d<3000)&(cx[:,0]<48000)); 
        if len(k)<50: print('few homes',nme); continue
        k=rng.choice(k,14,replace=False); V.append([nme,int(p[0]),int(p[1]),[[int(round(v)) for v in cx[j]] for j in k]])
    PJ=lambda L:np.round(xy(L)).astype(int).ravel().tolist(); SKY=(-74.0090,40.7012); BMT=(-74.0125,40.6845); JFK=(-73.7885,40.6440); BAY=[JFK,(-73.835,40.612),(-73.885,40.588),(-73.945,40.568),(-74.005,40.563),(-74.040,40.590),(-74.045,40.625),(-74.030,40.665),(-74.018,40.690)]
    AIR=[['the Downtown Skyport',PJ(BAY+[SKY])],['the West 30th Street heliport',PJ(BAY+[(-74.0215,40.705),(-74.0185,40.730),(-74.0085,40.7535)])],['the East 34th Street heliport',PJ(BAY+[(-74.004,40.7015),(-73.985,40.7075),(-73.9685,40.722),(-73.9705,40.7435)])]]      # the paths follow the water and are guesses
    EV=[[n,*PJ([(a,b)])] for n,a,b in (('Soundview',-73.868,40.823),('Unionport',-73.850,40.828),('Rego Park',-73.861,40.727),('Forest Hills',-73.845,40.719),('Far Rockaway',-73.755,40.604),('Red Hook',-74.009,40.676),('Carroll Gardens',-73.996,40.680),('Bedford-Stuyvesant',-73.942,40.687),('Upper West Side',-73.975,40.787),('Washington Heights',-73.939,40.842),('Stapleton',-74.077,40.627))]
    out.sort(key=lambda o:-o['h']); save(dict(license='Outlines and the Interborough route include data © OpenStreetMap contributors, Open Database License (ODbL) 1.0',asof='2026-12-25',b=out,ibx=IB,cargo=PJ([SKY,(-74.0115,40.6950),BMT]),air=AIR,ev=EV,face=F,hub=V))
    import os; print(os.path.getsize('site/future.bin')//1024,'KB'); print(len(F),'facades',len(V),'hubs')
if __name__=='__main__' and 'works' in sys.argv: save(json.loads(gzip.open('site/future.bin').read())); sys.exit()
if __name__=='__main__': main()
