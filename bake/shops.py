"""Storefronts -> site/shops/<tile>.bin. Which shops exist comes from six public lists: OpenStreetMap, the city's storefront registry, restaurant inspections and
consumer licenses, and the state's food store and liquor licenses. Each shop is matched to a building, repeats are merged, and each is given a stretch of a wall that
faces the street. OpenStreetMap's points say roughly where along the wall a shop is; the other lists give only an address, so those shops fill the space left.
Run after tiles.py. raw/shops/ is filled by fetch_shops.sh."""
import time; T0=time.time(); lap=lambda n:print(f'{time.time()-T0:.0f}s',n,flush=True)
import sys; sys.path.insert(0,'bake'); import json,pickle,gzip,re,os,difflib,collections,datetime as dt,numpy as np,pandas as pd,shapely as sh,planim,hours
D='raw/shops/'; T=500.; J=lambda f:json.load(open(D+f)); num=lambda v,d=0.: float(v) if v not in (None,'') else d
K=['shop','restaurant','cafe','quick','bar','deli','market','pharmacy','bank','salon','laundry','clothes','phones','liquor','home','clinic','office','gym','smoke','auto','produce','theater','vacant','unknown']; KI={k:i for i,k in enumerate(K)}
SHOP={}
for k,v in dict(deli='convenience deli newsagent lottery',market='supermarket grocery butcher seafood cheese frozen_food health_food dairy spices pasta',produce='greengrocer florist garden_centre',salon='hairdresser beauty massage tattoo nails cosmetics perfumery hairdresser_supply piercing wigs',laundry='laundry dry_cleaning tailor shoe_repair',pharmacy='chemist',liquor='alcohol wine beverages',cafe='bakery pastry coffee tea confectionery chocolate bagel doughnut',phones='mobile_phone electronics computer video_games hifi repair camera',clinic='optician hearing_aids medical_supply nutrition_supplements',smoke='tobacco e-cigarette cannabis vape hookah',auto='car_repair tyres car_parts car motorcycle motorcycle_repair truck scooter',home='hardware doityourself paint furniture interior_decoration kitchen bed lighting carpet flooring appliance houseware trade tiles bathroom_furnishing locksmith glaziery curtain window_blind antiques electrical',clothes='clothes shoes jewelry boutique fashion_accessories bag gift books department_store watches second_hand charity leather fabric toys baby_goods stationery art craft music musical_instrument sports',vacant='vacant',office='travel_agency estate_agent funeral_directors copyshop storage_rental pawnbroker money_lender').items():
    for s in v.split(): SHOP[s]=k
SKIP={'kiosk','ticket','mall','bicycle_rental','vending_machine','wholesale','water','outpost','rental'}
AM=dict(restaurant='restaurant',cafe='cafe',ice_cream='cafe',fast_food='quick',bar='bar',pub='bar',nightclub='bar',pharmacy='pharmacy',bank='bank',clinic='clinic',dentist='clinic',doctors='clinic',veterinary='clinic',post_office='office',childcare='office',cinema='theater',theatre='theater',bureau_de_change='bank',money_transfer='bank',laundry='laundry')
def model(lon,lat): return planim.model(np.c_[lon,lat].astype(float))
LOW=2.5; SHED={int(x['bin']) for x in json.load(open('raw/sheds/sheds.json'))} # under a sidewalk shed a front has to fit below the deck
R=[]  # kind, name, lon, lat, bin, source, hours, square feet, stand, exact
today=dt.date(2026,12,26); read=tried=0
for e in J('osm.json')['elements']:
    t=e.get('tags',{}); c=e.get('center',e)
    if 'lat' not in c: continue
    lv=str(t.get('level','0')).replace(' ',''); 
    if lv and not re.search(r'(^|;)(0|1|G|0\.5)($|;|-)',lv): continue
    s,a=t.get('shop'),t.get('amenity'); k=None
    if s in SKIP: continue
    if ('disused:shop' in t or 'disused:amenity' in t) and not s and not a: k='vacant'
    elif a in AM: k=AM[a]
    elif s: k=SHOP.get(s,'shop')
    elif 'craft' in t: k={'shoemaker':'laundry','tailor':'laundry','dressmaker':'laundry','caterer':'restaurant','brewery':'bar','winery':'bar','distillery':'bar','bakery':'cafe','locksmith':'home'}.get(t['craft'],'home')
    elif 'office' in t: k='office'
    elif 'leisure' in t: k='gym'
    if k is None: continue
    if k=='quick' and re.search('coffee|donut|bagel|ice_cream|dessert|juice|bubble_tea',t.get('cuisine','')): k='cafe'
    h=None
    if 'opening_hours' in t and k!='vacant':
        tried+=1
        try: h=hours.parse(t['opening_hours'],today); read+=1
        except Exception: h=None
    R.append((k,'' if k=='vacant' else (t['name'] if re.search('[A-Za-z]',t.get('name','')) or not t.get('name:en') or not t.get('name') else t['name']+' '+t['name:en']) if t.get('name') else t.get('brand') or '',c['lon'],c['lat'],0,'osm',h,0,0,1))
print('OpenStreetMap',len(R),'hours read',read,'of',tried)
CU={'Coffee/Tea':'cafe','Bakery Products/Desserts':'cafe','Donuts':'cafe','Frozen Desserts':'cafe','Juice, Smoothies, Fruit Salads':'cafe','Bagels/Pretzels':'cafe','Pizza':'quick','Chicken':'quick','Hamburgers':'quick','Sandwiches':'quick','Hotdogs':'quick','Hotdogs/Pretzels':'quick','Sandwiches/Salads/Mixed Buffet':'quick','Salads':'quick'}
seen=set()
for x in J('rest.json'):
    if x['camis'] in seen or not x.get('dba') or not num(x.get('latitude')) or re.search(r'\bLLP\b|DINING ROOM|EXECUTIVE DINING|CAFETERIA|CATER|VENTURES|EMPLOYEE|ARAMARK|SODEXO|COMPASS GROUP|FLIK|GHOST KITCHEN|ASSOCIATES|MAGIC MIKE',x['dba'].upper()): continue # company dining rooms and caterers have no storefront
    seen.add(x['camis']); n=x['dba']; k='bar' if re.search(r'\b(BAR|PUB|TAVERN|LOUNGE|SALOON|ALE ?HOUSE)\b',n) and not re.search('JUICE|SALAD|COFFEE|SUSHI|SNACK|OYSTER',n) else 'cafe' if re.search('BAGEL|BAKERY|CAFE|COFFEE|STARBUCKS|DUNKIN',n) else CU.get(x.get('cuisine_description'),'restaurant')
    R.append((k,n,float(x['longitude']),float(x['latitude']),int(num(x.get('bin'))),'rest',None,0,0,0))
for x in J('food.json'):
    if 'georeference' not in x or 'A' not in x.get('estab_type',''): continue
    n=x.get('dba_name') or x.get('entity_name') or ''; q=num(x.get('square_footage')); c=x['georeference']['coordinates']
    k='pharmacy' if re.search(r'PHARMAC|DUANE|WALGREEN|\bCVS\b|RITE AID|DRUG',n) else 'liquor' if re.search('BEER|BEVERAGE',n) else 'cafe' if re.search('BAKERY|COFFEE|CHOCOLAT|CANDY',n) else 'produce' if re.search(r'FRUIT|PRODUCE|VEGETABLE',n) else 'market' if q>=3500 or re.search('SUPERMARKET|MEAT|FISH|FOODTOWN|KEY FOOD|C-?TOWN|TRADER JOE|WHOLE FOODS|ALDI|MARKETPLACE|SEAFOOD',n) else 'shop' if re.search('DOLLAR|99|DISCOUNT|VARIETY',n) else 'deli'; R.append((k,n,c[0],c[1],0,'food',None,q,0,0))
LC={'Tobacco Retail Dealer':'deli','Electronic Cigarette Dealer':'smoke','Electronics':'phones','Pawnbroker':'office','Secondhand Dealer - General':'shop','Stoop Line Stand':'deli','Car Wash':'auto','Dealer In Products For The Disabled':'clinic','Self-Storage Facility':'office'}
for x in J('lic.json'):
    k=LC.get(x.get('business_category')); 
    if not k or not num(x.get('latitude')): continue
    n=x.get('dba_trade_name') or x.get('business_name') or ''; st=x['business_category']=='Stoop Line Stand'
    if k in('deli','smoke') and re.search(r'PHARMAC|DUANE|WALGREEN|\bCVS\b|RITE AID',n): k='pharmacy'
    elif k=='deli' and re.search('SUPERMARKET|FOODTOWN|KEY FOOD|C-?TOWN|MARKETPLACE',n): k='market'
    elif k=='deli' and re.search(r'FRUIT|FARM|PRODUCE|VEGETABLE|FLOWER|FLORIST',n): k='produce'
    elif k=='deli' and re.search(r'SMOKE|VAPE|TOBACCO|CIGAR',n): k='smoke'
    elif k=='shop' and re.search(r'PHONE|WIRELESS|CELL|MOBILE|T-?MOBILE|VERIZON|GAMESTOP|ELECTRON',n): k='phones'
    elif k=='shop' and re.search(r'JEWEL|GOLD|VINTAGE|CLOTH|FASHION|THRIFT|BOUTIQUE|BOOKS|DIAMOND',n): k='clothes'
    R.append((k,n,float(x['longitude']),float(x['latitude']),int(num(x.get('bin'))),'lic',None,0,int(st),0))
for x in J('sla.json'):
    if x.get('description') in('Liquor Store','Wine Store') and 'georeference' in x: c=x['georeference']['coordinates']; R.append(('liquor',x.get('dba') or x.get('legalname') or '',c[0],c[1],0,'sla',None,0,0,0))
print(len(R),'listings',collections.Counter(r[5] for r in R))
A=pd.read_pickle('work/attrs.pkl'); BIN=A['bin'].fillna(0).astype(np.int64).values; raw=np.load('work/fp_model.npy',allow_pickle=True); G=sh.from_wkb(raw) if isinstance(raw[0],(bytes,bytearray)) else raw; BT=sh.STRtree(G); ar=sh.area(G)
first_={}
for i in np.argsort(-ar): first_.setdefault(int(BIN[i]),int(i))
XY=model([r[2] for r in R],[r[3] for r in R]); P=sh.points(XY)
lap('read'); own=np.full(len(R),-1); i,j=BT.query(P,predicate='within'); own[i]=j; left=np.flatnonzero(own<0); ii,dd=BT.query_nearest(P[left],max_distance=14.,return_distance=True,all_matches=False); own[left[ii[0]]]=ii[1]
for q,r in enumerate(R):
    if r[4] and r[4] in first_ and r[4]%1000000: own[q]=first_[r[4]]
garage=(A.feature_code.values==5110); own[(own>=0)&garage[own]&np.array([not r[9] for r in R])]=-1
print('matched to a building',int((own>=0).sum()),'of',len(R),collections.Counter(R[q][5] for q in np.flatnonzero(own<0)))
# the city's storefront registry: how many a building has, and which stood empty on Dec. 31, 2025
REG={}; seen=set(); rows=J('reg0.json')+J('reg50000.json')
for x in rows:
    k=(x['borough_block_lot'],x.get('property_number'),(x.get('property_street') or '').lower(),x.get('unit'))
    if k in seen: continue
    seen.add(k); b=int(num(x.get('bin'))); o=first_.get(b,-1) if b%1000000 else -1
    if o>=0: g=REG.setdefault(o,[0,0,[]]); g[0]+=1; g[1]+=x.get('vacant_on_12_31')=='YES'; g[2]+=[(float(x['longitude']),float(x['latitude']))] if num(x.get('longitude')) and num(x.get('latitude')) else []
print('registry storefronts',len(seen),'on',len(REG),'buildings')
STOP=set('the inc corp llc ltd co of and a restaurant deli grocery store shop market nyc ny new york cafe bar grill pizza kitchen house food foods mini gourmet pharmacy wine wines liquor liquors spirits supermarket laundromat cleaners no'.split())
def words(n): n=re.sub(r"['’`.]",'',n.lower()); n=re.sub(r'#?\d{3,}','',n); w=re.findall(r'[a-z0-9]+',n); s=[x for x in w if x not in STOP]; return s or w
def same(a,b):
    if not a or not b: return False
    A_,B_=set(a),set(b); 
    if A_<=B_ or B_<=A_: return True
    return difflib.SequenceMatcher(None,''.join(a),''.join(b)).ratio()>.72 or len(A_&B_)/len(A_|B_)>=.5
FAMILY=dict(restaurant='eat',cafe='eat',quick='eat',bar='eat',deli='food',market='food',produce='food',smoke='food',pharmacy='pharmacy',liquor='liquor')
BY=collections.defaultdict(list)
for q in np.flatnonzero(own>=0): BY[int(own[q])].append(int(q))
S={}; ORDER=dict(osm=0,rest=1,food=2,sla=3,lic=4); merged=0
for o,L in BY.items():
    out=[]
    for q in sorted(L,key=lambda q:ORDER[R[q][5]]):
        k,n,_,_,_,src,h,sq,st,ex=R[q]; w=words(n); hit=None
        for s in out:
            if same(w,s['w']) and (src!='osm' or np.hypot(*(s['xy']-XY[q]))<40 or not n): hit=s; break
        if not hit and src in('lic','food','sla') and k!='shop': # the license often carries a company's name, not the sign's: one food store in a building stands for one license
            for s in out:
                if FAMILY.get(s['k'])==FAMILY.get(k) and FAMILY.get(k) and not s.get('used') and s['src']!=src: hit=s; break
            if hit: hit['used']=1
        if hit: 
            merged+=1; hit['st']|=st; hit['sq']=max(hit['sq'],sq); hit['h']=hit['h'] or h; hit['n']=hit['n'] or n
            if hit['k'] in('shop','unknown'): hit['k']=k
            continue
        out.append(dict(k=k,n=n,w=w,xy=XY[q],src=src,h=h,sq=sq,st=st,ex=ex))
    S[o]=out
for o,g in REG.items():
    out=S.setdefault(o,[]); live=[s for s in out if s['k']!='vacant']; mt=[s for s in out if s['k']=='vacant']; c=sh.get_coordinates(sh.centroid(G[o])); xy=model(*np.array(g[2]).T) if g[2] else c
    if len(mt)<g[1] : out+=[dict(k='vacant',n='',w=[],xy=xy[0],src='reg',h=None,sq=0,st=0,ex=0) for _ in range(max(0,min(g[1]-len(mt),g[0]-len(live)-len(mt))))]
    out+=[dict(k='unknown',n='',w=[],xy=xy[-1],src='reg',h=None,sq=0,st=0,ex=0) for _ in range(max(0,g[0]-len(out)))]
print('repeats merged',merged,'; buildings with a storefront',len(S),'; storefronts to place',sum(map(len,S.values())))
# street-facing walls, from the walls the model draws
C=np.load('work/city.npz'); br=C['br']; ro=np.r_[0,np.cumsum(C['rn'].astype(np.int64))]; xyz=C['xy']; lo=C['lo']; gz=C['gz']; rh=C['rh']; M=pickle.load(open('work/city_mesh.pkl','rb')); DEM=np.load('work/dem4b.npy',mmap_mode='r')
def ground(x,y):
    u=np.clip(np.asarray(x)/4-.5,0,11998.9); v=np.clip(np.asarray(y)/4-.5,0,11998.9); i=u.astype(int); j=v.astype(int); a=u-i; c=v-j; Z=lambda r,s:DEM[r,s].astype(float)/100; return Z(j,i)*(1-a)*(1-c)+Z(j,i+1)*a*(1-c)+Z(j+1,i)*(1-a)*c+Z(j+1,i+1)*a*c
WP=[]
def keep(o,c,top):
    if np.hypot(*(c[-1]-c[0]))>=1.6: F.append((o,*c[0],*c[-1],top)); WP.append(c)
F=[]  # frontages: owner, ax, ay, bx, by, wall top (cm above sea level)
for o in S:
    rings=[]
    if o in M or br[o]==br[o+1]: c=sh.get_coordinates(sh.get_exterior_ring(sh.get_parts(G[o])[0])); c=c if sh.is_ccw(sh.linearrings(c)) else c[::-1]; rings.append((c[:-1],np.ones(len(c)-1,bool),1e6))
    else:
        for r in range(br[o],br[o+1]):
            X=xyz[ro[r]:ro[r+1]]/500.; l=lo[ro[r]:ro[r+1]]; n=len(X)
            if n<3: continue
            ccw=((X[:,0]*np.roll(X[:,1],-1)-np.roll(X[:,0],-1)*X[:,1]).sum())>0; low=(l==-888888)|((l!=-999999)&(l<=gz[o]+2)) if l.min()<0 or True else None
            rings.append((X,low,C['rz'][r],ccw!=bool(rh[r])))
    for q in rings:
        X,low,top=q[:3]; out=q[3] if len(q)>3 else True; n=len(X); E=[(v,(v+1)%n) for v in range(n) if low[v]]; run=[]
        def flush():
            if run: keep(o,np.array([X[run[0][0]]]+[X[e[1]] for e in run])[::1 if out else -1],top)
            run.clear()
        for e in E:
            if run:
                a=X[run[0][0]]; d=X[run[-1][1]]-a; g=X[e[1]]-X[e[0]]; ld,lg=np.hypot(*d),np.hypot(*g)
                if run[-1][1]!=e[0] or ld<1e-6 or lg<1e-6 or (d@g)/(ld*lg)<.985 or abs(d[0]*(X[e[1]]-a)[1]-d[1]*(X[e[1]]-a)[0])/ld>.35: flush()
            run.append(e)
        flush()
F=np.array(F,float); lap('walls'); print('candidate walls',len(F))
k_,w_,f_,q_=pickle.load(open('work/pl_roadbed.pkl','rb')); RB=sh.make_valid(sh.from_wkb(w_)[np.isin(q_,[350000,350010])]); RT=sh.STRtree(RB)
def first(tree,geo,a,z,own=None):
    ln=sh.linestrings(np.stack([a,z],1)); i,j=tree.query(ln,predicate='intersects')
    if own is not None: k=own[i]!=j; i,j=i[k],j[k]
    d=sh.distance(sh.points(a[i]),sh.intersection(ln[i],geo[j])); o=np.full(len(a),np.inf); np.minimum.at(o,i,d); return o
import hashlib; KEY=hashlib.md5(F.tobytes()).hexdigest(); SAVE='work/shopwalls.npz'; OLD=np.load(SAVE) if os.path.exists(SAVE) else None; OLD=OLD if OLD is not None and str(OLD['key'])==KEY else None
O=F[:,0].astype(int); a=F[:,1:3]; b=F[:,3:5]; Ln=np.hypot(*(b-a).T); u=(b-a)/Ln[:,None]; no=np.c_[u[:,1],-u[:,0]]; m=np.zeros(len(F)); road=np.full(len(F),np.inf)
if OLD is not None: m,road=OLD['m'],OLD['road']
for t in(.2,.5,.8) if OLD is None else():
    p=a+(b-a)*t+no*.3; r=first(RT,RB,p,p+no*70.); h=first(BT,G,p,p+no*70.,O); own_=sh.contains(G[O],sh.points(p+no*.5)); r=np.where((r<h)&~own_,r,np.inf); m+=np.isfinite(r); road=np.minimum(road,r)
np.savez(SAVE,key=KEY,m=m,road=road)
ok=(m>=2)|((m>=1)&(Ln<4)); near={}
for i in np.flatnonzero(ok): near.setdefault(O[i],[]).append(i)
def fit(L):
    r=np.array([road[i] for i in L]); lim=max(26.,r.min()+7.); return [i for i,x in zip(L,r) if x<=lim]
near={o:fit(L) for o,L in near.items()}; print('buildings with a wall on the street',len(near),'without',len(S)-len(near))
lap('facing'); WIDE=dict(shop=7,restaurant=7.5,cafe=6.5,quick=6.5,bar=7,deli=7,market=16,pharmacy=12,bank=12,salon=5.2,laundry=6,clothes=8,phones=6,liquor=6.5,home=9,clinic=7,office=6,gym=11,smoke=5.2,auto=10,produce=7,theater=13,vacant=6,unknown=6.5)
RANK=dict(osm=0,rest=1,sla=1,food=2,lic=3,reg=4); floors=A.floors.fillna(1).values; V=[]; lost=collections.Counter(); drop=0; hgt=C['rz']; sides=0
top_=pd.Series(np.where(np.isfinite(C['rz'].astype(float)),C['rz'],0)).groupby(np.repeat(np.arange(len(br)-1),np.diff(br))).max().reindex(range(len(br)-1)).fillna(0).values/100.
for o,L in S.items():
    W=near.get(o)
    if not W: 
        for s in L: lost[s['src']]+=1
        continue
    room={i:[] for i in W}
    for s in sorted(L,key=lambda s:(RANK[s['src']],s['k']=='vacant')):
        t=[(np.clip((s['xy']-a[i])@u[i],0,Ln[i])) for i in W]; d=[np.hypot(*(a[i]+u[i]*x-s['xy']))+(0 if Ln[i]>4 else 5) for i,x in zip(W,t)]; w=WIDE[s['k']]
        if s['sq']>0 and s['k'] in('market','pharmacy','shop','deli'): w=float(np.clip(np.sqrt(s['sq'])*.3048*.85,5.,30.))
        used=[sum(x['w'] for x in room[i]) for i in W]; rank=np.argsort([e+(0 if q+min(w,4.)<=Ln[i] else 1000)+(0 if s['ex'] else q*.4) for e,i,q in zip(d,W,used)]); done=False
        for c in rank:
            i=W[c]; lim=Ln[i]-(1.5 if floors[o]>=3 and Ln[i]>6.5 else .3)
            if sum(min(x['w'],3.4) for x in room[i])+min(w,3.4)>lim: continue
            room[i].append(dict(s,w=w,t=t[c] if s['ex'] else None)); done=True; break
        if not done: lost['no room '+s['src']]+=1
    fh=(top_[o]-gz[o]/100.)/max(floors[o],1.)
    for i,Q in room.items():
        if not Q: continue
        lim=Ln[i]-(1.5 if floors[o]>=3 and Ln[i]>6.5 else .3); need=sum(x['w'] for x in Q); f=min(1.45,lim/need); 
        if f<1: # squeeze the wide ones first
            lo_,hi_=3.,40.
            for _ in range(24):
                mid=(lo_+hi_)/2; lo_,hi_=(mid,hi_) if sum(min(x['w'],mid) for x in Q)<=lim else (lo_,mid)
            for x in Q: x['w']=min(x['w'],lo_)
            z=sum(x['w'] for x in Q); f=min(1.,lim/z)
        for x in Q: x['w']*=f
        # left to right: known spots in order, the rest in the widest gaps
        kn=sorted([x for x in Q if x['t'] is not None],key=lambda x:x['t']); un=[x for x in Q if x['t'] is None]
        def settle(Q_):
            e=.15
            for x in Q_: x['s']=max(e,min(x['t']-x['w']/2,Ln[i]-.15-x['w'])); e=x['s']+x['w']
            e=Ln[i]-.15
            for x in Q_[::-1]: x['s']=min(x['s'],e-x['w']); e=x['s']
        settle(kn)
        for x in un:
            g=[.15]+[z for y in kn for z in(y['s'],y['s']+y['w'])]+[Ln[i]-.15]; gaps=[(g[z+1]-g[z],g[z]) for z in range(0,len(g),2)]; w,s0=max(gaps); at=s0+min(w,x['w'])/2 if (i*7)%2 else s0+w-min(w,x['w'])/2
            if len(un)==1 and not kn and w>x['w']+4: at=s0+w/2
            x['t']=at; kn=sorted(kn+[x],key=lambda y:y['t']); settle(kn)
        tp=F[i,5]/100.
        for x in kn:
            if x['w']<2.2: drop+=1; continue
            c=a[i]+u[i]*(x['s']+x['w']/2); e=np.array([x['s']+.3,x['s']+x['w']/2,x['s']+x['w']-.3])[:,None]; pp=a[i]+u[i]*e+no[i]*.8; z=ground(pp[:,0],pp[:,1]); z0=float(np.median(z)); wall=(tp if tp<9e3 else 99.)-z0; h=float(np.clip(fh if 2.9<fh<5.6 else 3.9,3.2,5.)); h=min(h,wall-.15)
            if h<2.5: lost['wall too low']+=1; continue
            q=WP[i]-a[i]; e=np.r_[q@u[i],x['s'],x['s']+x['w']]; f=np.r_[q@no[i],np.interp([x['s'],x['s']+x['w']],q@u[i],q@no[i])]; c=c+no[i]*max(0.,f[(e>=x['s']-.01)&(e<=x['s']+x['w']+.01)].max())
            if BIN[o] in SHED: h=min(h,LOW)
            V.append([o,c[0],c[1],np.arctan2(u[i][1],u[i][0]),x['w'],h,z0,KI[x['k']],x['st'],0,x['src'],x['n'],x['h'],int(x['s']<1.2)|(int(x['s']+x['w']>Ln[i]-1.2)<<1),i])
lap('placed')
# a shop on a corner shows a second window round the side
ends=collections.defaultdict(list)
for i in np.flatnonzero(ok): ends[(O[i],round(a[i][0]*2),round(a[i][1]*2))].append((i,0)); ends[(O[i],round(b[i][0]*2),round(b[i][1]*2))].append((i,1))
full=collections.defaultdict(list)
for v in V: full[v[14]].append(((np.array(v[1:3])-a[v[14]])@u[v[14]],v[4]))
for v in list(V):
    i=v[14]; 
    if v[7] in(KI['unknown'],KI['vacant'],KI['auto']): continue
    for bit,pt,far in((1,a[i],1),(2,b[i],0)):
        if not v[13]&bit: continue
        for dx in(0,1,-1):
            c=[e for e in ends.get((v[0],round(pt[0]*2)+dx,round(pt[1]*2)),[]) if e[0]!=i and e[0] in near.get(v[0],[]) and abs(u[e[0]]@u[i])<.6]
            if c: break
        if not c: continue
        e,end=c[0]; w=min(6.,Ln[e]-.4); s0=.2 if end==0 else Ln[e]-.2-w
        for t,ww in full[e]:
            if end==0: w=min(w,t-ww/2-.2-s0)
            else: x=max(s0,t+ww/2+.2); w-=x-s0; s0=x
        if w<2.4: continue
        q=WP[e]-a[e]; z=np.r_[q@u[e],s0,s0+w]; f=np.r_[q@no[e],np.interp([s0,s0+w],q@u[e],q@no[e])]; p=a[e]+u[e]*(s0+w/2)+no[e]*max(0.,f[(z>=s0-.01)&(z<=s0+w+.01)].max()); g=p+no[e]*.8; z0=float(ground(g[0],g[1])); full[e].append((s0+w/2,w)); V.append([v[0],p[0],p[1],np.arctan2(u[e][1],u[e][0]),w,v[5],z0,v[7],0,1,v[10],v[11],v[12],0,e]); sides+=1; break
print('placed',len(V)-sides,'and',sides,'corner windows; not placed',dict(lost),'too narrow',drop); print({K[k]:n for k,n in sorted(collections.Counter(v[7] for v in V if not v[9]).items())})
def nice(n):
    n=re.sub(r'\s+',' ',n).strip(); n=re.sub(r'(,?\s*\b(INC|CORP|LLC|LTD|CORPORATION|L\.L\.C|INC)\b\.?)+$','',n,flags=re.I); n=re.sub(r'\s*#\s*\d+.*$','',n); n=re.sub(r'\s*\((?:store|unit|#).*?\)','',n,flags=re.I).strip(' ,-')
    if n.upper()==n and len(n)>4: n=re.sub(r"[A-Za-z][A-Za-z'’]*",lambda m:m[0] if m[0] in('BBQ','NYC','NY','USA','CVS','UPS','BP','TD','AT','T','II','III','DJ','JFK','LIC','UES','UWS','IHOP','KFC') else m[0][0].upper()+m[0][1:].lower(),n); n=re.sub(r'(\d)(St|Nd|Rd|Th)\b',lambda m:m[1]+m[2].lower(),n)
    return n if len(n)<=36 else n[:37].rsplit(' ',1)[0].strip(' ,-&/|')
def span(h): # first opening and last closing on a Wednesday, Saturday and Sunday, in quarter hours; a night past midnight runs over 96
    if h is None: return None
    out=[]
    for d in(2,5,6):
        q=sorted(h[d]); 
        if not q: out+=[-1,-1]; continue
        s,e=q[0][0],q[-1][1]
        if s==0 and e<1440 and len(q)>1: s=q[1][0]
        if e>=1440:
            nx=[z for z in h[(d+1)%7] if z[0]==0]; e=1440+(nx[0][1] if nx and nx[0][1]<720 else 0) if e==1440 else e
        out+=[round(s/15),round(e/15)]
    return out
os.makedirs('site/shops',exist_ok=True); [os.remove('site/shops/'+f) for f in os.listdir('site/shops')]; TT=collections.defaultdict(list); tot=0
for v in V: TT[(int(v[1]//T),int(v[2]//T))].append(v)
for (i,j),L in TT.items():
    L.sort(key=lambda v:(v[0],v[9])); o=dict(b=[int(BIN[v[0]]) for v in L],x=[round((v[1]-i*T)*50) for v in L],y=[round((v[2]-j*T)*50) for v in L],a=[round(v[3]*1000) for v in L],w=[round(v[4]*20) for v in L],h=[round(v[5]*20) for v in L],z=[round(v[6]*50) for v in L],k=[v[7]|(32 if v[8] else 0)|(64 if v[9] else 0)|(128 if BIN[v[0]] in SHED else 0) for v in L],s=[RANK[v[10]] if v[10]!='sla' else 5 for v in L],n=[nice(v[11]) for v in L],t=[span(v[12]) for v in L])
    q=gzip.compress(json.dumps(o,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0); open(f'site/shops/{i}-{j}.bin','wb').write(q); tot+=len(q)
one=[v for v in V if not v[9]]; json.dump(dict(tiles=sorted(f'{i}-{j}' for i,j in TT)),open('site/shops/index.json','w'),separators=(',',':'))
json.dump(dict(shops=len(one),corner=sides,buildings=len({v[0] for v in one}),named=sum(bool(v[11]) for v in one),osm=sum(v[10]=='osm' for v in one),official=sum(v[10] in('rest','food','lic','sla') for v in one),registry=sum(v[10]=='reg' for v in one),vacant=sum(v[7]==KI['vacant'] for v in one),hours=sum(v[12] is not None for v in one),lost=sum(lost.values()),listings=len(R),merged=merged,mb=round(tot/1e6,2)),open('work/shops.json','w')); print(open('work/shops.json').read())
pickle.dump(V,open('work/shops.pkl','wb'))
