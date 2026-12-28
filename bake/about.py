"""Named places, landmark reports and districts, loaded only on a click or a search -> site/about/i-j.bin (one per 500 m square) and site/search/places.bin.
Names come from the author's everything map (docs/data of nyc-everything-map); landmark sites, school zones and evacuation zones come straight from the city (raw/about).
Each point goes to a building: the one it falls in, or else the nearest of the right kind close by. Run after tiles.py, newer.py, address.py and explore.py."""
import sys,os,glob,gzip,json,re,time,collections; sys.path.insert(0,'bake'); os.environ.setdefault('PYTHONWARNINGS','ignore')
import numpy as np, pandas as pd, shapely as sh, warnings; warnings.simplefilter('ignore')
import planim
T0=time.time(); lap=lambda *a:print(f'{time.time()-T0:.0f}s',*a,flush=True)
E=sys.argv[1] if len(sys.argv)>1 else os.path.expanduser('~/Experiments/nyc-everything-map/docs/data/'); rd=lambda f:json.load(open(E+f+'.json'))
# ---- buildings, numbered the way the square files number them
A=pd.read_pickle('work/attrs.pkl').reset_index(drop=True); FP=np.load('work/fp_model.npy',allow_pickle=True); FP=sh.from_wkb(FP) if isinstance(FP[0],bytes) else FP; ti=np.load('work/btile.npy'); assert len(A)==len(FP)==len(ti)
O=np.lexsort((np.arange(len(ti)),ti[:,1],ti[:,0])); u,st,ct=np.unique(ti[O],axis=0,return_index=True,return_counts=True); key=np.empty(len(ti),object); num=np.zeros(len(ti),int)
for (a,b),s,c in zip(u,st,ct): key[O[s:s+c]]=f'{a}-{b}'; num[O[s:s+c]]=np.arange(c)
gone=np.zeros(len(A),bool); D={k:json.loads(gzip.open(f'site/d/{k}.bin').read()) for k in {os.path.basename(f)[:-4] for f in glob.glob('site/d/*.bin')}}
new=json.load(open('work/newer.json')) if os.path.exists('work/newer.json') else {}
for i in new.get('gone',[]): gone[i]=True
fc=pd.to_numeric(A.feature_code,errors='coerce').fillna(0).values; cls=A.cls.fillna('').astype(str).str[:1].values; ok=(fc!=5110)&~gone&sh.is_valid(FP)&~sh.is_empty(FP); idx=np.flatnonzero(ok); tree=sh.STRtree(FP[idx]); lap(len(idx),'buildings')
b=gzip.open('site/a/46-48.bin').read(); n=int(np.frombuffer(b,np.uint32,1)[0]); bb=np.frombuffer(b,np.uint32,n,4); ii=np.frombuffer(b,np.uint16,n,4+4*n); q=np.flatnonzero(key=='46-48'); m=dict(zip(num[q],A.bin.values[q])); assert all(int(m.get(i,b))==b for i,b in zip(ii,bb)),'building numbers do not line up with the square files'
# ---- places
P=[]; add=lambda kind,name,la,lo,det='':name.strip() and P.append(dict(k=kind,n=' '.join(name.split()),la=la,lo=lo,d=det))
def grade(g):
    if not g: return ''
    a,_,b=g.partition('-'); w={'PK':'pre-K','3K':'3-K','K':'kindergarten'}; t=' to '.join(w.get(x,x) for x in (a,b) if x); return ('grades ' if a.isdigit() else '')+(t if a.isdigit() or not b.isdigit() else t.replace(' to ',' to grade '))
SN=lambda s:re.sub(r'\b(\d+)m\b',r'\1',re.sub(r'\b(P\.?S\.?|I\.?S\.?|J\.?H\.?S\.?|M\.?S\.?|P\.S\./I\.S\.) 0+(\d)',r'\1 \2',s))
SC={r[0]:SN(r[1]) for r in rd('schools')}
# schools: every district, charter and private school in the author's schools atlas; affiliation and grades of the private ones from the federal survey the atlas uses
AT=json.load(open('raw/schools/atlas.json')); AT=AT if isinstance(AT,list) else AT['schools']; PS=pd.read_csv('raw/schools/pss/pss2324_pu_csv.zip',dtype=str,encoding='latin1',usecols=['PPIN','ORIENT','LOGR2024','HIGR2024']); PS=PS.set_index(PS.PPIN.str.zfill(8))
FA={'1':'Catholic','2':'African Methodist Episcopal','4':'Assembly of God','5':'Baptist','8':'Christian','10':'Church of God','14':'Episcopal','15':'Quaker','16':'Greek Orthodox','17':'Islamic','18':'Jewish','20':'Lutheran','21':'Lutheran','23':'Lutheran','25':'Methodist','26':'Pentecostal','27':'Presbyterian','28':'Seventh-day Adventist'}
GR=lambda c:'PK' if c==2 else 'K' if c in(3,4) else str(max(1,c-5))
for r in AT:
    SC[r['dbn']]=SN(r['name']); d=grade(r['grades']); 
    if r['sector']=='charter': d='charter'+(', '+d if d else '')
    if r['sector']=='private':
        q=PS.loc[r['dbn'][5:]]; lo_,hi_=int(q.LOGR2024),int(q.HIGR2024); g='' if lo_==1 else grade(GR(lo_)+('-'+GR(hi_) if GR(hi_)!=GR(lo_) else '')); d=', '.join(x for x in ('private',FA.get(q.ORIENT,'religious' if q.ORIENT!='30' else ''),g) if x)
    add('s',SN(r['name']),r['lat'],r['lon'],d); P[-1].update(ad=r['address'] or '',sec=r['sector'],id=r['dbn'])
def faith(s):
    a,_,b=s.partition(' — '); a={'Evangelical (other)':'Evangelical','Protestant (other)':'Protestant','Unspecified':'','Mue':'','Nondenominational':'Nondenominational Christian'}.get(a,a); return a+(f', {b}' if b and 'nspecified' not in b else '')
for r in rd('worship'): add('w',r[0],r[2],r[3],faith(r[1]))
for r in rd('colleges'): add('c',r[0],r[1],r[2])
for r in rd('hospitals'): add('h',re.sub(r'\s+-\s+',' ',r[0]),r[1],r[2],r[4])
lib=rd('libraries')
for r in lib: 
    if r[2]: add('l',r[0],r[2],r[3],r[1])
AR={'gallery':'gallery','arts_center':'arts center','theater':'theater','library':'library','museum':'museum','bookstore':'bookstore','maker':'studio or workshop','dance':'dance','music':'music','nightlife':'nightlife','cinema':'movie theater','comedy':'comedy'}
for r in rd('artsvenues'): add('l' if r[1]=='library' else 'a',r[0],r[2],r[3],AR[r[1]] if r[1]!='library' else '')
P=pd.DataFrame(P); P=P[P.la.astype(float).between(40.4,41)&P.lo.astype(float).between(-74.4,-73.6)].reset_index(drop=True); X=planim.model(P[['lo','la']].values.astype(float)); print('usable points',len(P),int(np.isfinite(X).all(1).sum())); P['x'],P['y']=X[:,0],X[:,1]
nz=lambda s:re.sub(r'[^a-z0-9]+',' ',s.lower().replace("’",'').replace("'",'').replace('.','').replace('saint','st').replace('theatre','theater')).strip(); P['m']=P.n.map(nz)
# the same place listed twice close together: keep the first
T=sh.STRtree(sh.points(X)); i,j=T.query(sh.points(X),predicate='dwithin',distance=150); base=lambda s:re.sub(r'\b(library|branch|the|public|new york)\b','',s).strip(); bm=P.m.map(base).values; k=P.k.values; near=(i<j)&(((P.m.values[i]==P.m.values[j])&~((k[i]=='s')&(k[j]!='s')))|((k[i]=='l')&(k[j]=='l')&(bm[i]==bm[j]))); drop=np.zeros(len(P),bool); drop[j[near]]=True; P=P[~drop].reset_index(drop=True); lap(len(P),'places,',int(drop.sum()),'repeats left out',P.k.value_counts().to_dict())
# ---- point to building
want={'s':('W',60),'w':('M',25),'c':('W',60),'h':('I',150),'l':('PWYJ',25),'a':('',0)}; hand=json.load(open('bake/about_hand.json')) if os.path.exists('bake/about_hand.json') else {}
binat={int(b):q for q,b in zip(idx,A.bin.values[idx])}; G=FP[idx]; B=np.full(len(P),-1); how=np.empty(len(P),object); pt=sh.points(P[['x','y']].values)
i,j=tree.query(pt,predicate='dwithin',distance=150); dist=sh.distance(pt[i],G[j]); near=collections.defaultdict(list)
for a,b,d in zip(i,j,dist): near[a].append((d,idx[b]))
ST=dict(ST='STREET',AVE='AVENUE',AV='AVENUE',RD='ROAD',PL='PLACE',BLVD='BOULEVARD',DR='DRIVE',PKWY='PARKWAY',LN='LANE',CT='COURT',TER='TERRACE',E='EAST',W='WEST',N='NORTH',S='SOUTH',HWY='HIGHWAY',SQ='SQUARE',FT='FORT',MT='MOUNT',EXPY='EXPRESSWAY')
def door(s): t=re.sub(r'[^A-Z0-9 -]','',re.sub(r'(\d+)(ST|ND|RD|TH)\b',r'\1',str(s).upper())).split(); return ' '.join([t[0].lstrip('0').replace('-','')]+[x if i==0 and x=='ST' else ST.get(x,x) for i,x in enumerate(t[1:])]) if t else ''
PB=json.load(open('raw/schools/private_bin.json')); DO=np.array([door(a) if isinstance(a,str) else '' for a in A.addr.values],dtype=object); area=sh.area(FP)*A.height_roof.fillna(1).values.astype(float)
for q in range(len(P)):
    c,R=want[P.k[q]]; L=sorted(near[q]); w=hand.get(P.n[q])
    if w is not None: B[q]=binat[w] if w else -1; how[q]='hand'; continue
    if P.k[q]=='s' and P.sec[q]=='private':      # survey points sit on the street, so go by the address first, then by the kind of building
        a=door(P.ad[q]); g=[b for d,b in L if a and DO[b]==a]
        if g: B[q]=max(g,key=lambda b:area[b]); how[q]='address'; continue
        z=PB.get(P.id[q]); b=binat.get(z[0]) if z and z[2]>=.8 and z[0]%1000000 else None      # the city's own address search gives the building number
        if b is not None and sh.distance(FP[b],pt[q])<250: B[q]=b; how[q]='address'; continue
        g=[b for d,b in L if d<=60 and cls[b]=='W'] or [b for d,b in L if d<=40 and cls[b]=='M']
        if g: B[q]=g[0]; how[q]='kind'; continue
    if L and L[0][0]==0: B[q]=L[0][1]; how[q]='in'; continue
    g=[b for d,b in L if d<=R and cls[b] and cls[b] in c]
    if g: B[q]=g[0]; how[q]='kind'
    elif L and L[0][0]<=12: B[q]=L[0][1]; how[q]='near'
    else: how[q]='none'
big=sh.area(FP)*A.height_roof.fillna(1).values.astype(float); lot=collections.defaultdict(list)
for b in idx: lot[A.bbl.values[b]].append(b)
for q in np.flatnonzero((P.k=='h').values&(B>=0)&(how!='hand')):   # a hospital is a campus: use its biggest building on the same lot
    if how[q]=='kind': B[q]=max([b for b in lot[A.bbl.values[B[q]]] if cls[b]==cls[B[q]]],key=lambda b:big[b])
P['b']=B; P['how']=how; print(pd.crosstab(P.k,P.how)); print('of those inside, on a lot of the expected kind:',{c:round(float(np.mean([cls[b] in w[0] for b in P.b[(P.k==c)&(P.how=='in')]])),2) for c,w in want.items() if w[0]})
# test: a building whose city record carries the same name
nm=collections.defaultdict(list)
for q in idx:
    for s in {str(A.name.values[q] or ''),str(A.lname.values[q] or '')}:
        if len(s)>6 and s!='nan': nm[nz(s)].append(q)
t=[(min(sh.distance(FP[P.b[q]],FP[z]) for z in nm[P.m[q]]) if P.b[q]>=0 else 999,P.b[q] in nm[P.m[q]],P.n[q]) for q in range(len(P)) if P.m[q] in nm and min(sh.distance(pt[q],FP[z]) for z in nm[P.m[q]])<300]
print('same name on the city record:',len(t),'on that building',sum(a[1] for a in t),'within 20 m',sum(a[0]<20 for a in t)); print([(round(a[0]),a[2]) for a in t if a[0]>=20][:25])
if '--hospitals' in sys.argv: print(P[P.k=='h'].assign(cl=lambda d:[cls[b] if b>=0 else '' for b in d.b],nm=lambda d:[A.name.values[b] if b>=0 else '' for b in d.b],ad=lambda d:[A.addr.values[b] if b>=0 else '' for b in d.b],bin=lambda d:[A.bin.values[b] if b>=0 else 0 for b in d.b])[['n','how','cl','bin','nm','ad']].to_string())
# ---- landmark sites
lm=[f for f in json.load(open('raw/about/lm.json'))['features'] if f['geometry'] and f['properties']['lpc_sitest']=='Designated']; LG=sh.make_valid(sh.transform(np.array([sh.geometry.shape(f['geometry']) for f in lm]),planim.model)); cen=sh.point_on_surface(G); PT=sh.STRtree(cen); i,j=PT.query(LG,predicate='contains'); L=collections.defaultdict(list)
for a,b in zip(i,j):
    q=idx[b]; p=lm[a]['properties']
    if fc[q]==5110 or str(A.hd.values[q])=='nan' and sh.area(FP[q])<30: continue
    L[q].append([p['lpc_name'],p['desdate'][:10],(p['url_report'] or '').replace('http://','https://')])
ha=np.array([ 'Individual' in str(v) for v in A.hd.values]); print('landmark sites',len(lm),'with a building',len(set(i)),'buildings',len(L),'| buildings the material file calls individual landmarks',int((ha&ok).sum()),'also here',int(sum(q in L for q in np.flatnonzero(ha&ok))))
arch={}; al=[r for r in rd('landmarks') if r[5]]; X=planim.model(np.array([[r[2],r[1]] for r in al])); i,j=sh.STRtree(LG).query(sh.points(X),predicate='dwithin',distance=5)
for a,b in zip(i,j): arch.setdefault(b,al[a][5])
# ---- districts
def poly(path,f):
    F=[(f(q['properties']),sh.geometry.shape(q['geometry'])) for q in json.load(open(path))['features'] if q['geometry']]; F=[(a,g) for a,g in F if a is not None]; return [a for a,_ in F],sh.make_valid(sh.transform(np.array([g for _,g in F]),planim.model))
def zone(p):
    r=' '.join((p.get('remarks') or '').split()); d=[s.strip() for s in (p.get('dbn') or '').split(',') if s.strip()]; r=re.sub(r'^(For 2024-2025|School year 2024-2025): ','',r); r=re.sub(r' ?Contact 718-935-\d{4} for more information\.?','',r)
    nm=[SC.get(x,'') for x in d]
    if len(d)==1 and nm[0] and not r: return nm[0]
    if r and (d or re.search('hoice|No zoned|riority',r)): return re.sub(r'\b\d\d[MXKQR]\d{3}\b',lambda m:SC.get(m[0],m[0]),r).rstrip('.')
    return ' and '.join(nm) if d and all(nm) else 'School '+(p.get('label') or '') if d else None
nta=lambda p:p['ntaname']; Z=[]; PT=sh.STRtree(cen)
BO=['','Manhattan','Bronx','Brooklyn','Queens','Staten Island']
for path,f in ((E+'nta.json',nta),(E+'cd.json',lambda p:int(p['boro_cd'])),(E+'council.json',lambda p:int(p['coundist'])),(E+'precinct.json',lambda p:int(p['precinct'])),('raw/about/sd.json',lambda p:int(float(p.get('schooldist') or p.get('school_dist')))),('raw/about/es.json',zone),('raw/about/ms.json',zone),('raw/about/evac.json',lambda p:p['hurricane_'])):
    v,g=poly(path,f); j,i=PT.query(g,predicate='intersects'); o=np.full(len(idx),-1); o[i[::-1]]=j[::-1]; Z.append((v,o)); lap(os.path.basename(path),len(v),'found',round(float((o>=0).mean()),4))
v,o=Z[7]; _,g=poly('raw/about/evac.json',lambda p:p['hurricane_']); j,i=tree.query(g,predicate='intersects'); n=np.bincount(i,minlength=len(idx)); lap('buildings across two evacuation zones',int((n>1).sum())); low=np.full(len(idx),9); np.minimum.at(low,i,[int(v[q]) if v[q] in '123456' else 9 for q in j]); own=np.array([int(v[q]) if q>=0 and v[q] in '123456' else 9 for q in o]); np.save('work/evac_low.npy',np.c_[own,low])
# ---- write, one small file per square
S=collections.defaultdict(lambda:dict(p={},l={},z=[],i={})); seen=collections.defaultdict(dict)
for q in range(len(P)):
    b=P.b[q]
    if b>=0: S[key[b]]['p'].setdefault(int(num[b]),[]).append([P.k[q],P.n[q],P.d[q]])
b2={q:n for n,q in enumerate(idx)}; sites=collections.defaultdict(list)
for q,r in L.items(): S[key[q]]['l'][int(num[q])]=r[:3]
i,j=PT.query(LG,predicate='contains')
for a,b in zip(i,j):
    q=idx[b]
    if a in arch and q in L and str(A.arch.values[q]) in ('nan','None','') : S[key[q]]['l'][int(num[q])]=[r+[arch[a]] if r[0]==lm[a]['properties']['lpc_name'] and len(r)==3 else r for r in S[key[q]]['l'][int(num[q])]]
for n,q in enumerate(idx):
    t=[Z[c][0][Z[c][1][n]] if Z[c][1][n]>=0 else None for c in range(8)]; t.append(int(low[n]) if low[n]<own[n] else 0); s=json.dumps(t); k=key[q]
    if s not in seen[k]: seen[k][s]=len(S[k]['z']); S[k]['z'].append(t)
    S[k]['i'][int(num[q])]=seen[k][s]
os.makedirs('site/about',exist_ok=True); [os.remove(p) for p in glob.glob('site/about/*.bin')]; tot=[]
for k,s in S.items():
    if k not in D: continue
    n=len(D[k]); a=[s['i'].get(q,-1) for q in range(n)]; most=collections.Counter(x for x in a if x>=0).most_common(1); a=[x if x>=0 or q<len(s['i']) else (most[0][0] if len(s['z'])==1 else -1) for q,x in enumerate(a)]
    z=gzip.compress(json.dumps(dict(p=s['p'],l=s['l'],z=s['z'],i=a),separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0); open(f'site/about/{k}.bin','wb').write(z); tot.append(len(z))
lap(len(tot),'files',round(sum(tot)/1e6,2),'MB, median',int(np.median(tot)),'largest',max(tot))
ad=lambda b:str(A.addr.values[b]) if b>=0 and str(A.addr.values[b])!='nan' else ''
R=[[r.n,r.k,r.d,int(round(FP[r.b].centroid.x if r.b>=0 else r.x)),int(round(FP[r.b].centroid.y if r.b>=0 else r.y)),int(A.bin.values[r.b]) if r.b>=0 else 0,int(round(float(A.height_roof.values[r.b] or 0))) if r.b>=0 else 0,ad(r.b)] for r in P.itertuples()]
z=gzip.compress(json.dumps(sorted(R),separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0); open('site/search/places.bin','wb').write(z); lap('search',len(R),len(z)//1024,'KB')
json.dump(dict(n=P.k.value_counts().to_dict(),how=pd.crosstab(P.k,P.how).to_dict(),lm=len(L),sites=len(lm)),open('work/about.json','w'))
