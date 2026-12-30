"""Statues, monuments, flagpoles and markers in parks and squares. Writes site/statues.json for site/statues.js.

raw/art/6rrm-vxj9.json  NYC Parks Monuments: place, description, dimensions, materials, sculptor
raw/art/2pg3-gcaa.json  Public Design Commission Outdoor Public Art Inventory: statues, sculpture and fountains that the first list lacks
Both are from NYC Open Data. Works indoors, on a building or set flat in the pavement are left out, as are the ones already drawn as buildings."""
import sys; sys.path.insert(0,'bake'); import json,re,pickle,numpy as np,pandas as pd,shapely as sh,planim,collections
from scipy.spatial import cKDTree
from dem_check import at
FT=.3048; FR={'¼':.25,'½':.5,'¾':.75,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875}
def size(s):
    """feet and inches to meters: 14'6", 2'1¼", 4½', 48\""""
    for k,v in FR.items(): s=re.sub(r'(\d+)\s*'+k,lambda m:str(int(m[1])+v),s).replace(k,str(v))
    s=re.sub(r'(\d+)\s+(\d)/(\d)',lambda m:str(int(m[1])+int(m[2])/int(m[3])),s); f=re.match(r"\s*([\d.]+)\s*['’]",s); i=re.search(r"(?:['’]\s*|^\s*)([\d.]+)\s*[\"”“]",s)
    try: r=(float(f[1])*12 if f else 0)+(float(i[1]) if i else 0)
    except ValueError: return 0
    return r*.0254
def dims(t):
    out=[]; label=''
    for p in re.split(r'[;\n]',t or ''):
        q=re.split(r'\b(H|W|D|L|Diameter|Height|Width|Depth|Length)\s*:',p); label=(re.sub(r'[^a-z /]','',q[0].lower()).strip() or label); d={k[0] if k!='Diameter' else 'R':size(v) for k,v in zip(q[1::2],q[2::2])}
        if len(q)<2:
            for v,k in re.findall(r"([\d'’\"” .½¼¾/]+?)\s*(?:x\s*)?([HWDL])\b",p): d[k]=size(v)
        d={k:v for k,v in d.items() if .02<v<60}
        if d: out.append((label,d))
    return out
def kind(t):
    for k,w in (('horse',r'equestrian|on horseback'),('bust',r'\bbust\b|portrait head|head of'),('column',r'rostral|column\b|\bshaft'),('obelisk','obelisk'),('group',r'\bgroup|figures|two (?:men|soldiers|boys|girls)|three '),('seated',r'seated|sitting'),('dog',r'canine|\bdog\b|panther|\blion|\bbear|coyote|\bboar|\bgoat|\btiger|\bwolf|bull\b'),
        ('figure',r'figure|statue\b|standing|life.?size|portrait sculpture'),('flag',r'flagstaff|flagpole|flag pole'),('urn',r'\burn\b'),('fountain','fountain|bird ?bath|horse trough'),('cannon','cannon|mortar|artillery|howitzer'),('eagle','eagle'),('gate','gate ?post|gatepost|pillars|2 columns'),('dial','sundial|armillary'),('wall',r'memorial wall|mural|frieze|exedra|honor roll'),('bench',r'bench|seat\b'),('stele',r'stele|stela|headstone|tombstone|slab|celtic cross|\bcross\b'),
        ('boulder','boulder|rock|cairn'),('stele',r'marker|tablet|plaque|medallion|plinth|monolith')):
        if re.search(w,t): return k
    return 'form'
STONE=(('black granite',0x34363a),('pink|milford|rose',0xb99d90),('white marble|marble',0xdedacf),('limestone',0xc9c1ae),('brownstone',0x7b5746),('red granite',0x96675a),('fieldstone|schist|boulder|rock',0x8c867a),('green granite',0x7d8a7f),('granite',0xa5a39e),('concrete|cement|cast stone',0xb7b4ab))
def stone(m):
    for w,c in STONE:
        if re.search(w,m): return c
    return 0xa5a39e
def metal(m,t):
    if re.search('gilt|gild|gold leaf',m+t): return 0xc79a35
    if 'cor-ten' in m or 'corten' in m: return 0x74432f
    if 'stainless' in m: return 0x9aa1a5
    if 'painted' in m and 'red' in m+t: return 0xb0352b
    if re.search('bronze|copper',m): return 0x55604f
    if re.search('steel|aluminum',m): return 0x7d8488
    if 'iron' in m: return 0x3c4043
    if m: return stone(m)
    return 0x55604f
num=lambda s:float(re.sub(r'[^0-9.\-]','',str(s)) or 0); norm=lambda s:re.sub(r'[^a-z0-9]','',s.lower()); clean=lambda s:re.sub(r'\s+',' ',s or '').strip().replace("'",'’')
R=[]
for p in json.load(open('raw/art/6rrm-vxj9.json')):
    if p.get('featurestatus')!='Active' or p.get('extant')!='Y' or not p.get('shape'): continue
    R.append(dict(name=clean(p['name']),t=(p.get('descrip') or '').strip(),dim=p.get('dimen') or '',mat=(p.get('materials') or '').strip(),who=clean(p.get('sculptor') if p.get('sculptor')!='NULL' else ''),year=(p.get('dedicated') or p.get('cast') or '')[:4],loc=p.get('location') or '',ll=p['shape']['coordinates'],src=0))
have={norm(r['name']) for r in R}; more=[]
for d in json.load(open('raw/art/2pg3-gcaa.json')):
    t=d.get('artwork_type1') or ''
    if not re.search(r'^(Statue|Sculpture$|Sculpture, clock|Bust|Obelisk|Column|Fountain|Ornamental fountain|Kinetic)',t) or norm(d['title']) in have or not d.get('latitude') or not d.get('longitude'): continue
    lo,la=-abs(num(d['longitude'])),num(d['latitude'])
    if not(-74.3<lo<-73.6 and 40.4<la<41): continue
    who=' '.join(d.get(k,'') for k in('primary_artist_first','primary_artist_last') if d.get(k,'NULL')!='NULL')
    more.append(dict(name=clean(d['title']),t=t.lower(),dim='',mat='' if d.get('material')=='NULL' else d.get('material') or '',who=clean(who),year=re.sub(r'\D','',d.get('date_dedicated','') if d.get('date_dedicated')!='NULL' else d.get('date_created',''))[:4],loc='',ll=[lo,la],src=1))
X=np.asarray(planim.model(np.array([r['ll'] for r in R],float)))[:,:2]; Y=np.asarray(planim.model(np.array([r['ll'] for r in more],float)))[:,:2]
far=cKDTree(X).query(Y)[0]>14; R+=[r for r,k in zip(more,far) if k]; X=np.vstack([X,Y[far]]); print('Parks list',len(X)-far.sum(),'added',far.sum())
G=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); T=sh.STRtree(G); inside=np.zeros(len(X),bool); inside[T.query(sh.points(X),predicate='within')[0]]=True
M=pickle.load(open('work/shapes/monuments.pkl','rb')); solid=[k for k in M if k<len(G)]; ST=sh.STRtree(sh.buffer(G[solid],3)); inside[ST.query(sh.points(X),predicate='within')[0]]=True
IN=re.compile(r'indoor|\bfloor\b|visitor center|recreation center|lobby|arsenal,|frame\)|cabinet|interior|inside|on paper|oil on|gallery',re.I); FLAT=re.compile(r'embedded|set in(?:to)? (?:the )?(?:walk|pavement|ground|landing)|in (?:walk|pavement)s?\b|paving|pavement|inlaid|tree marker|map of|bas-relief in|letters? set|incised letter|on wall|applied to|affixed|attached to (?:wall|building|fence)|mounted on (?:wall|building|fence|gate)|relief$',re.I)
k,w,f,q=pickle.load(open('work/pl_roadbed.pkl','rb')); road=sh.from_wkb(w); RT=sh.STRtree(road); inroad=np.zeros(len(X),bool); inroad[RT.query(sh.points(X),predicate='within')[0]]=True
# which way a few well-known figures look, in degrees clockwise from north; everything else is turned to the nearest street
LOOK={'William Tecumseh Sherman':209,'George Washington':209,'Columbus Monument':209,'Abraham Lincoln':29,'Henry Ward Beecher Monument':165}
rows=[]; drop=collections.Counter()
for r,(x,y),ins,rd in zip(R,X,inside,inroad):
    t=(r['t']+' '+r['name']).lower(); m=r['mat'].lower(); D=dims(r['dim'])
    if ins: drop['at a building']+=1; continue
    if IN.search(r['loc']+' '+r['dim']+' '+r['t']+' '+m): drop['indoors']+=1; continue
    k=kind(r['t'].lower()) if r['t'] else kind(t)
    if FLAT.search(r['t']) and k not in('horse','figure','group','seated','bust','column','obelisk') or 'arch,' in r['loc'].lower(): drop['flat or on a wall']+=1; continue
    if k=='form' and kind(t)!='form': k=kind(t)
    if 'soldiers and sailors monument' in t: drop['drawn']+=1; continue
    big=re.search
    get=lambda w,c,no=None:max([d[c] for l,d in D if c in d and re.search(w,l) and not(no and re.search(no,l))] or [0])
    ph=sum({l:d['H'] for l,d in D if 'H' in d and re.search('pedestal|base|plinth',l) and not re.search('integral|includ',l)}.values()); pw=get('pedestal|base|plinth','W') or get('pedestal|base|plinth','R'); pd_=get('pedestal|base|plinth','D') or get('pedestal|base|plinth','L')
    fh=get('figure|statue|bust|sculpture|group|form|horse|boar|eagle|urn|animal|stele|slab|marker|tablet|shaft|obelisk|column|sphere|wall|cross|flagpole|flagstaff|pole|boulder|monument$','H','overall|total'); al=get('overall|total|monument|^$|^h$','H') or (D[0][1].get('H',0) if len(D)==1 else 0)
    wide=max([d.get('W',0) for l,d in D if not re.search('pedestal|base|plinth|plaque|tablet|terrace|esplanade',l)] or [0]) or max([d.get('L',0) for l,d in D if not re.search('pedestal|base|plinth|plaque|tablet|terrace',l)] or [0]) or get('.','W'); deep=max([d.get('D',0) for l,d in D if not re.search('pedestal|base|plinth|plaque|tablet|terrace|esplanade',l)] or [0])
    if al and not fh: fh=al-ph if al>ph+.3 else al
    F=dict(horse=4.1,bust=.85,seated=2.1,figure=2.5,group=2.3,column=6,obelisk=6,flag=12,dog=1.4,eagle=1.4,urn=.8,fountain=1.3,cannon=1.1,gate=1.8,dial=.6,wall=2.2,bench=.85,stele=1.0,boulder=.9,form=3)[k]
    if k in('figure','seated','group') and not fh: F=3.0 if 'colossal' in t else 2.7 if 'heroic' in t else 2.3 if 'over life' in t or 'over-life' in t else 1.8 if 'life' in t else F
    if fh: F=fh
    if k in('figure','seated','group') and F>4.2 and not re.search('colossal',t): F=F-ph if ph and F-ph>1.4 else F*.6 if not ph else F; ph=ph or fh*.4
    top=dict(horse=8,bust=2,seated=4,figure=6,group=7,column=40,obelisk=30,flag=36,dog=3,eagle=3,urn=2,fountain=12,cannon=2,gate=7,dial=2,wall=7,bench=2,stele=5,boulder=4,form=22)[k]; F=min(max(F,.25),top)
    if k in('stele','boulder') and D and not re.search('stele|slab|cross|boulder|monolith',t): F=min(F,1.6)
    if k=='horse': pw=pw or 2; pd_=pd_ or 4.2; ph=ph or 2.6
    if k in('figure','seated','group'): ph=ph or (0 if re.search('no pedestal|bench|life-size sculpture',t) else 1.7); pw=pw or (1.5 if k!='group' else 3); pd_=pd_ or pw
    if k=='bust': ph=ph or 1.7; pw=pw or .75; pd_=pd_ or .75
    pick=lambda w:next((s for s in re.split(r'[;,]',m) if re.search(w,s)),'')
    part=m.split(';'); fm=next((s for s in part if re.search('figure|statue|bust|group|sculpture|form',s)),''); pm=next((s for s in part if re.search('pedestal|base|plinth',s)),'')
    c1=metal(fm or m,t); c2=stone(pm or ' '.join(s for s in re.split('[,;]',m) if not re.search('bronze|steel|iron',s)))
    if k in('stele','wall','bench','gate','obelisk','column','fountain','urn','dial'): c1=c2 if not re.search('^(bronze|steel)',m) or k in('column','obelisk') else c1
    if 'Sherman' in r['name']: c1=0xc79a35
    if k=='form' and not re.search('steel|bronze|iron|stainless|alumin|granite|marble|concrete|fiberglass',m): drop['unknown form']+=1; continue
    n=RT.nearest(sh.Point(x,y)); a=sh.get_coordinates(sh.shortest_line(sh.Point(x,y),road[n])); v=a[-1]-a[0]; h=np.arctan2(v[1],v[0]) if np.hypot(*v)>.4 else 0.
    for q_,b in LOOK.items():
        if r['name']==q_: h=np.radians(90-b)
    extra=1 if re.search('fallen|doughboy|soldier|flag',t) and k=='figure' else 0
    if k=='column' and re.search('figure|statue',t): extra=2
    if k=='horse' and re.search('riderless|without rider',t): extra=3
    if 'balto' in t: k,F,ph,pw,pd_='dog',1.35,1.4,2.6,2.2; extra=4
    if 'alice in wonderland' in t: extra=5
    if r['name']=='Columbus Monument': F,ph,pw,pd_=14.6,8.5,7,7
    rows.append([round(x*10),round(y*10),0,round(float(h)*1000)%6283,k,round(F*100),round(min(ph,14)*100),round(min(pw,12)*100),round(min(pd_,14)*100),round(min(wide,24)*100),round(min(deep,24)*100),c1,c2,extra,r['name'],r['t'] if not r['src'] else '',r['who'] if r['who'].lower()!='null' else '',r['year'] if re.match(r'1[6-9]|20',r['year']) else '',r['mat'].replace("'",'’') if r['mat']!='NULL' else '',r['src'],int(rd)])
rank=['horse','column','obelisk','group','figure','seated','form','bust','dog','fountain','flag','eagle','wall','stele','urn','gate','cannon','dial','bench','boulder']; rows.sort(key=lambda r:(rank.index(r[4]),-r[5]))
keep=[]; P=[]
for r in rows:
    d=[i for i,p in enumerate(P) if (p[0]-r[0])**2+(p[1]-r[1])**2<(18 if r[4] not in('flag','stele','boulder') else 30)**2]
    if d: drop['part of another']+=1; continue
    P.append(r); keep.append(r)
# what's already standing in the model as a building, or isn't freestanding
import shapely
G=shapely.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); inside=shapely.STRtree(G).query(shapely.points([[r[0]/10,r[1]/10] for r in keep]),predicate='within')[0]; inside=set(inside.tolist())
print('inside a building',[keep[i][14] for i in sorted(inside)][:60])
import re
keep=[r for i,r in enumerate(keep) if i not in inside and not re.search('Etched Granite Pavement|Allerton Avenue Bridge|World’s Fair Flagstaffs|Prison Ship Martyrs',r[14]) and not (r[4]=='stele' and re.search('exterior wall|on wall|in wall|set in pavement$|on building',r[15],re.I))]
for r in keep:
    if r[14]=='Bethesda Fountain': r[13],r[9],r[10]=8,1400,1400
    if r[14]=='Alamo': r[5],r[13],r[11],r[9],r[10]=457,7,0x26282a,244,244
z=at(np.array([r[0]/10 for r in keep]),np.array([r[1]/10 for r in keep]))
for r,g in zip(keep,z): r[2]=round(float(g if np.isfinite(g) else 0)*100)
print('drawn',len(keep),dict(collections.Counter(r[4] for r in keep)),dict(drop),'in a roadbed',[r[14] for r in keep if r[-1]][:20])
from statue_views import views
json.dump(dict(rows=[r[:-1] for r in keep],views=views(keep,G,at),parks='2026-10-13',design='2026-09-09'),open('site/statues.json','w'),ensure_ascii=False,separators=(',',':'))
import os; print(os.path.getsize('site/statues.json')//1024,'KB')
for n in('Balto','Alice in','Sherman','Columbus Mon','George Washington','Beecher','Greeley','Angel','Lafayette','Hans Christian','Cube','Garibaldi','Gandhi','Bull','Tubman','Shakespeare','Maine'):
    for r in keep:
        if n in r[14]: print(r[:14],r[14])
