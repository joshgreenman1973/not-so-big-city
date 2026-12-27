"""The city's street signs, except parking signs, which curbs.py handles. Run after traffic.py and signals.py. --fetch refreshes the records.
Each record gives a crossing or block, the way the sign faces and sometimes its distance from the corner. It doesn't say which corner or how far from the curb,
so each kind goes where its rule puts it: a stop sign at the near right corner of the street it stops, a do-not-enter sign at the mouth of the street it closes."""
import csv, gzip, json, re, subprocess, sys
from collections import defaultdict, Counter
from pathlib import Path
import numpy as np, pandas as pd
from scipy.spatial import cKDTree
import planim
from dem_check import at
from curbs import curbs
from stopsigns import WAY, norm, spots, pick as choose
SRC=Path('raw/traffic/street_signs.csv')
URL=('https://data.cityofnewyork.us/resource/qt6m-xctn.csv?%24select=sign_x_coord,sign_y_coord,sign_code,sign_description,sign_size,facing_direction,arrow_direction,support,side_of_street,'
     'distance_from_intersection,on_street,from_street,to_street,order_completed_on_date&%24where=record_type%3D%27Current%27%20AND%20sign_x_coord%20IS%20NOT%20NULL%20AND%20NOT%20starts_with(sign_code%2C%27PS-%27)%20AND%20NOT%20starts_with(sign_code%2C%27SP-%27)&%24limit=2000000')
if '--fetch' in sys.argv or not SRC.exists():
    tmp=SRC.with_suffix('.part'); subprocess.run(['curl','-fLsS','--compressed',URL,'-o',tmp],check=True); tmp.replace(SRC)
# design: width, height in metres, what a tap says, where it goes, stacking order
D={'stop':(.76,.76,'Stop sign','near',0),'allway':(.46,.16,'All-way stop','near',1),'yield':(.86,.76,'Yield sign','near',0),'onewayL':(.91,.31,'One-way sign','oneway',-1),'onewayR':(.91,.31,'One-way sign','oneway',-1),'dne':(.76,.76,'Do not enter sign','mouth',0),
 'stopahead':(1.0,1.0,'Stop ahead sign','near',0),'signalahead':(1.0,1.0,'Traffic light ahead sign','near',0),'bump':(1.0,1.0,'Speed bump sign','block',0),'school':(.8,.8,'School crossing sign','near',0),'schoolword':(.61,.2,'School crossing sign','near',1),'deadend':(1.0,1.0,'Dead end sign','enter',0),'nooutlet':(1.0,1.0,'No outlet sign','enter',0),
 **{f'adv{v}':(.46,.46,f'Advisory speed, {v} miles an hour','block',1) for v in (5,10,15,20,25,30,35)},'sl30':(.61,.76,'Speed limit sign','block',0),'sl20':(.61,.76,'Neighborhood slow zone sign','block',0),'sl25':(.61,.76,'Speed limit sign','block',0),'sl15':(.61,.76,'School speed limit sign','block',0),'slend':(.61,.61,'End of school speed limit','block',0),
 'noleft':(.61,.61,'No left turn sign','far',0),'noright':(.61,.61,'No right turn sign','far',0),'nou':(.61,.61,'No U-turn sign','far',0),'noleftu':(.61,.61,'No left turn or U-turn sign','far',0),'noturns':(.61,.61,'No turns sign','far',0),'leftmust':(.76,.76,'Left lane must turn left','near',0),'rightmust':(.76,.76,'Right lane must turn right','near',0),'goright':(.61,.61,'All traffic must turn right','far',0),'goleft':(.61,.61,'All traffic must turn left','far',0),
 'keepright':(.61,.76,'Keep right sign','near',0),'truckroute':(.61,.46,'Truck route sign','near',0),'notrucks':(.61,.61,'No trucks sign','near',0),'bikefull':(.61,.61,'Bikes may use the full lane','near',0),'bikeshare':(.61,.61,'Shared bike lane sign','near',0),'end':(.61,.61,'End of the street','end',0),'marker':(.46,.46,'End of the street','end',1),'ped':(1.0,1.0,'Pedestrian crossing sign','near',0),'playground':(1.0,1.0,'Playground sign','near',0),
 'twoway':(1.0,1.0,'Two-way traffic sign','enter',0),'cars':(.61,.46,'Passenger cars only','near',0),'buscam':(.46,.61,'Bus lane camera sign','block',0),'dontblock':(.76,.61,'Keep the intersection clear','far',0),'stophere':(.61,.76,'Stop here on red','near',0),'low':(1.0,1.0,'Low clearance sign','near',0),'curveL':(1.0,1.0,'Curve sign','near',0),'curveR':(1.0,1.0,'Curve sign','near',0)}
CODE={'R1-1':'stop','R1-1A':'stop','SR-731':'allway','R1-2':'yield','R5-1':'dne','W3-1':'stopahead','W3-3A':'signalahead','SW-780':'bump','W9-1':'school','SW-753':'schoolword','W14-4':'deadend','SW-243':'nooutlet','SR-2148':'sl30','SI-1327G':'sl20','SR-2191':'sl25','SR-2288':'sl15','SR-2081':'slend',
 'R3-2':'noleft','SR-652':'noleft','R3-1':'noright','R3-4':'nou','SR-1711':'noleftu','R3-3':'noturns','R3-7L':'leftmust','R3-7R':'rightmust','R3-9R':'goright','R3-9L':'goleft','R4-6R':'keepright','SI-184G':'truckroute','SR-511':'notrucks','SR-2775':'bikefull','SR-1756':'bikeshare','SW-834':'end','SW-931':'marker','SW-121':'ped','W9-4':'playground','W6-3':'twoway','W6-4':'twoway','R5-2A':'cars','SR-2714':'buscam','R3-14':'dontblock','R10-6A':'stophere','R3-12':'stophere','W12-2':'low','W1-2L':'curveL','W1-2R':'curveR','R6-1':'oneway'}
KEYS=list(D); say=lambda *a:print(*a,flush=True)
t=pd.read_csv(SRC,low_memory=False); total=len(t); newest=t.order_completed_on_date.max()[:10]
def design(c):
    m=re.match(r'W13-1-(\d+)$',c); return CODE.get(c) or (f'adv{m[1]}' if m and f'adv{m[1]}' in D else None)
t['k']=t.sign_code.astype(str).map(design); say('current signs',total,'newest',newest,'of a kind drawn',int(t.k.notna().sum())); t=t[t.k.notna()].reset_index(drop=True)
P=spots(t)
face=t.facing_direction.map(WAY).to_numpy(float); arrow=t.arrow_direction.map(WAY).to_numpy(float); dist=pd.to_numeric(t.distance_from_intersection,errors='coerce').fillna(0).to_numpy()*.3048
on=t.on_street.map(norm).to_numpy()
E=dict(np.load('work/edges.npz')); EN=np.array([norm(s) for s in E['name']]); a,b,h0,h1,half=(E[k] for k in ('a','b','h0','h1','half')); TA,TB=cKDTree(a),cKDTree(b)
# half the width of whatever crosses at each end
node=defaultdict(list)
for i in range(len(a)): node[int(E['na'][i])].append((h0[i],half[i])); node[int(E['nb'][i])].append((h1[i],half[i]))
cross=lambda n,h:max([w for g,w in node[n] if abs(np.sin(g-h))>.4] or [2.5]); near=lambda p,q:np.cos(p-q)>.76
pick=lambda tree,H,p,h,name:choose(tree,H,b if tree is TB else a,EN,p,h,name)
vec=lambda h:np.array([np.cos(h),np.sin(h)]); right=lambda h:np.array([np.sin(h),-np.cos(h)])
out=[]; again=0; lit=0; lost=Counter(); turn=Counter()          # spot, angle the sign faces, design, does it belong at a corner
for i,k in enumerate(t.k):
    p=P[i]
    if k=='oneway':
        A=arrow[i]
        if np.isnan(A): lost[k]+=1; continue
        c=[j for j in TB.query_ball_point(p,16) if abs(np.sin(h1[j]-A))>.5]; way=[j for j in TA.query_ball_point(p,16) if near(h0[j],A)]; at_=[int(E['na'][j]) for j in way]
        if not way: way=[j for j in TB.query_ball_point(p,16) if near(h1[j],A)]; at_=[int(E['nb'][j]) for j in way]
        c=[j for j in c if int(E['nb'][j]) in at_] or c          # on a divided road, the side that runs this way
        if not c or not way: lost[k]+=1; continue
        A=h0[way[0]]; w=half[way[0]]; seen=turn[(round(p[0]),round(p[1]),round(A*2))]; turn[(round(p[0]),round(p[1]),round(A*2))]+=1
        opts=[(j,s) for s in (0,1) for j in c]; j,s=opts[seen%len(opts)]; h=h1[j]; q=b[j]+(vec(h)*(w+1.3)+right(h)*(half[j]+.7))*(1 if s==0 else -1)     # far right corner first, then near left
        out.append((q,h+np.pi,'onewayR' if np.sin(A-h)<0 else 'onewayL',1)); continue
    F=face[i]
    if np.isnan(F): lost[k]+=1; continue
    h=F+np.pi; h=np.arctan2(np.sin(h),np.cos(h)); rule=D[k][3]
    if rule=='mouth':
        j=pick(TB,h1,p,F,on[i])
        if j is None: lost[k]+=1; continue
        n=turn[(k,j)]; turn[(k,j)]+=1; g=h1[j]; q=b[j]-vec(g)*(cross(int(E['nb'][j]),g)+1.6)+right(g)*(half[j]+.6)*(-1 if n%2==0 else 1); out.append((q,g,k,1)); continue
    if rule in('enter','block'):
        j=pick(TA,h0,p,h,on[i])
        if j is not None:
            n=turn[(k,'a',j,round(dist[i]/8))]; turn[(k,'a',j,round(dist[i]/8))]+=1
            if n>int(E['one'][j]): again+=1; continue
            g=h0[j]; q=a[j]+vec(g)*(max(dist[i],cross(int(E['na'][j]),g)+(4 if rule=='enter' else 12)))+right(g)*(half[j]+.6)*(-1 if n else 1); out.append((q,g+np.pi,k,0)); continue
    j=pick(TB,h1,p,h,on[i])
    if j is None: lost[k]+=1; continue
    g=h1[j]; w=cross(int(E['nb'][j]),g); L=np.hypot(*(b[j]-a[j]))
    if k in('stop','allway') and E['lit'][j]: lit+=1; continue            # the crossing has lights now
    n=turn[(k,'b',j,round(dist[i]/8))]; turn[(k,'b',j,round(dist[i]/8))]+=1
    if n>int(E['one'][j]) or n and rule=='end': again+=1; continue
    if rule=='end': out.append((b[j]+vec(g)*1.2,g+np.pi,k,2)); continue
    q=b[j]+vec(g)*(w+1.3) if rule=='far' and dist[i]<4 else b[j]-vec(g)*max(min(dist[i],max(L*.9,w+1.7)) if dist[i]>4 else 0,w+1.7); out.append((q+right(g)*(half[j]+.6)*(-1 if n else 1),g+np.pi,k,int(dist[i]<4)))
say('stop signs where there are lights',lit,'repeats dropped',again,'placed',len(out),'no matching street',dict(lost)); Q=np.array([o[0] for o in out]); G=np.array([o[1] for o in out]); K=[o[2] for o in out]; C=np.array([o[3] for o in out])
s,_,d=curbs()(Q); on_=(d<5)&(C<2); Q=np.where(on_[:,None],s,Q); say('on a sidewalk\'s edge',on_.mean().round(3))
# ---- share the poles of traffic lights, then poles with each other
S=[]
for f in Path('site/signals').glob('*_*.bin'):
    r=json.load(gzip.open(f)); S+=[(*r['arms'][n:n+3],1) for n in range(0,len(r.get('arms',[])),5)]+[(*r['posts'][n:n+3],0) for n in range(0,len(r.get('posts',[])),4)]
S=np.array(S,float); S[:,:3]/=10; ds,ks=cKDTree(S[:,:2]).query(Q); shared=(ds<4.5)&(C==1); Q[shared]=S[ks[shared],:2]; say('hung on a traffic light\'s pole',int(shared.sum()))
group=np.full(len(Q),-1); T=cKDTree(Q); g=0
for i in range(len(Q)):
    if group[i]>=0: continue
    m=[j for j in T.query_ball_point(Q[i],.05 if shared[i] else 1.5) if group[j]<0 and shared[j]==shared[i]]; group[m]=g; Q[m]=Q[i]; g+=1
z=at(*Q.T); order=np.argsort(group,kind='stable'); tiles=defaultdict(list); n=0; tally=Counter()
for m in np.split(order,np.flatnonzero(np.diff(group[order]))+1):
    i=m[0]
    if not np.isfinite(z[i]): continue
    mast=shared[i] and S[ks[i],3]; base=4.25 if mast else 2.05; plates=[]; faces=[]
    for j in sorted(m,key=lambda j:(D[K[j]][4]<0,-D[K[j]][4])):         # riders lowest, then the sign itself, one-way plates on top
        w,h,_,_,_=D[K[j]]; ang=np.arctan2(np.sin(G[j]),np.cos(G[j]))
        if any(q[0]==KEYS.index(K[j]) and np.cos(q[1]/1000-ang)>.9 for q in plates): continue
        top=max([f[1] for f in faces if K[j].startswith('oneway')!=f[2] or np.cos(f[0]-ang)>-.5 and abs(np.sin(f[0]-ang))<.6 and np.cos(f[0]-ang)>0] or [base]); plates.append([KEYS.index(K[j]),int(round(ang*1000)),int(round((top+h/2)*100))]); faces.append((ang,top+h+.02,K[j].startswith('oneway'))); tally[K[j]]+=1; n+=1
    if plates: tiles[f'{int(Q[i,0]//1000)}_{int(Q[i,1]//1000)}'].append([int(round(Q[i,0]*10)),int(round(Q[i,1]*10)),int(round(z[i]*10)),0 if shared[i] else int(round((max(f[1] for f in faces)+.04)*10)),*sum(plates,[])])
out_=Path('site/signs'); out_.mkdir(exist_ok=True); [p.unlink() for p in out_.glob('*.bin')]; size=0
for k,v in tiles.items(): q=gzip.compress(json.dumps(v,separators=(',',':')).encode(),9,mtime=0); size+=len(q); (out_/f'{k}.bin').write_bytes(q)
kinds=Counter(); [kinds.update({D[k][2]:v}) for k,v in tally.items()]
(out_/'index.json').write_text(json.dumps(dict(tiles=sorted(tiles),designs=[[k,*D[k][:3]] for k in KEYS],counts=dict(total=total,drawn=n,newest=newest,kinds=dict(kinds.most_common()))),separators=(',',':'))); say('signs',n,'poles',sum(map(len,tiles.values())),'MB',round(size/1e6,2)); say(dict(kinds.most_common(14)))
