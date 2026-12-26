"""Street names for the sign shown while walking, from the city's street centerlines (raw/cscl.csv.gz). One small file per 2-kilometer square, plus the direction streets run, which lines up the sidewalk joints.
Writes site/names/<square>.json: {n: [names], s: [[name number, x, y, x, y, ...]]}, in tenths of a meter from the square's corner."""
import sys; sys.path.insert(0,'bake')
import pandas as pd,numpy as np,shapely as sh,json,os,re,collections
import planim
W=2000.; OUT='site/names'; os.makedirs(OUT,exist_ok=True)
ABB={'ST':'Street','AVE':'Avenue','AV':'Avenue','RD':'Road','BLVD':'Boulevard','DR':'Drive','PL':'Place','CT':'Court','LN':'Lane','PKWY':'Parkway','EXPWY':'Expressway','EXPY':'Expressway','TER':'Terrace','SQ':'Square','BR':'Bridge','BRG':'Bridge','HWY':'Highway','TPKE':'Turnpike','CIR':'Circle','PLZ':'Plaza','CRES':'Crescent','ALY':'Alley','EXT':'Extension','N':'North','S':'South','E':'East','W':'West','NB':'Northbound','SB':'Southbound','EB':'Eastbound','WB':'Westbound','CTR':'Center','HTS':'Heights','PT':'Point','MT':'Mount','FT':'Fort','CONC':'Concourse','GRN':'Green','LOOP':'Loop','WALK':'Walk','ENT':'Entrance','EN':'Entrance','EX':'Exit','ET':'Exit','SVC':'Service','SR':'Service Road','TRL':'Trail','XING':'Crossing','OVPS':'Overpass','UNPS':'Underpass','TUNL':'Tunnel','TUNNL':'Tunnel','BDWALK':'Boardwalk','MCDONALD':'McDonald','MCGUINNESS':'McGuinness','MCCLELLAN':'McClellan','MCKINLEY':'McKinley','MCKIBBIN':'McKibbin','FDR':'FDR','LGA':'LGA','BCH':'Beach','PED':'Pedestrian','BDWK':'Boardwalk','DRV':'Drive','RP':'Ramp','MC':'Mc','II':'II','III':'III','JFK':'JFK','OF':'of','THE':'the','AND':'and'}
def ordinal(n): return f"{n}{'th' if 10<=n%100<=20 else {1:'st',2:'nd',3:'rd'}.get(n%10,'th')}"
def name(s):
    w=str(s).split(); o=[]
    for i,x in enumerate(w):
        nxt=w[i+1] if i+1<len(w) else ''
        if x=='ST' and i==0: o.append('St.')                                   # St. Nicholas Avenue
        elif x=='ST' and i<len(w)-1 and nxt not in('N','S','E','W','EXT','EXIT','ENTRANCE','NB','SB','EB','WB','BRIDGE','PEDESTRIAN','TUNNEL','TRANSVERSE','LOOP','PATH'): o.append('St.')
        elif x in('N','S','E','W') and i>0 and w[i-1]=='AVE' and i==len(w)-1 and len(w)==2: o.append(x)   # Avenue N, Avenue S
        elif re.fullmatch(r'\d+',x) and nxt in('ST','AVE','RD','DR','PL','CT','LN','TER','CRES','TRANSVERSE'): o.append(ordinal(int(x)))
        elif x in ABB: o.append(ABB[x])
        elif re.fullmatch(r'[A-Z]',x): o.append(x)
        else: o.append(re.sub(r"(^|[-'(/])([a-z])",lambda m:m[1]+(m[2] if m[1]=="'" and len(x)-m.start()<=2 else m[2].upper()),x.lower()))
    s=re.sub(r'\bMc ?([a-zA-Z])',lambda m:'Mc'+m[1].upper(),' '.join(o)); return s[:1].upper()+s[1:]
c=pd.read_csv('raw/cscl.csv.gz',usecols=['the_geom','rw_type','status','full_street_name'],low_memory=False)
# streets, highways, bridges, boardwalks, paths, step streets and alleys. Tunnels, ramps, driveways, ferry routes and unnamed pieces are left out
c=c[(c.status==2)&c.rw_type.isin([1,2,3,5,6,7,10])&c.full_street_name.notna()]; c=c[~c.full_street_name.str.contains(r'\b(?:ALLEY|DRIVEWAY|CONNECTOR|RAMP)$|^UNNAMED|\bENT\b|\bRP\b|\bEXIT\b|\bENTRANCE\b| ET \d| EN \d',regex=True)|c.rw_type.eq(1)]
g=sh.line_merge(sh.from_wkt(c.the_geom.values)); nm=[name(x) for x in c.full_street_name]; rank=c.rw_type.map({1:0,3:0,5:0,7:0,2:1,6:2,10:1}).values
T=collections.defaultdict(lambda:[{},[]]); n=0
for q,s,k in zip(g,nm,rank):
    for p in sh.get_parts(q):
        xy=np.asarray(planim.model(sh.get_coordinates(p)))[:,:2]; xy=sh.get_coordinates(sh.simplify(sh.linestrings(xy),.4)); lo,hi=np.floor((xy.min(0)-60)/W).astype(int),np.floor((xy.max(0)+60)/W).astype(int); n+=1
        for i in range(lo[0],hi[0]+1):
            for j in range(lo[1],hi[1]+1):
                N,S=T[(i,j)]; S.append([N.setdefault(s,len(N)),int(k)]+np.round((xy-[i*W,j*W])*10).astype(int).ravel().tolist())
for f in os.listdir(OUT): os.remove(f'{OUT}/{f}')
for (i,j),(N,S) in T.items(): json.dump({'n':list(N),'s':S},open(f'{OUT}/{i}_{j}.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump(sorted(f'{i}_{j}' for i,j in T),open(f'{OUT}/index.json','w'),separators=(',',':'))
z=[os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)]; print(n,'pieces',len(set(nm)),'names',len(T),'squares',round(sum(z)/1e6,1),'MB, largest',max(z)//1000,'KB')
import random; random.seed(4); print(random.sample(sorted(set(nm)),40)); print([x for x in sorted(set(nm)) if re.search(r'^St\.|Avenue [A-Z]$|Mc|\'|F\.D',x)][:46])
