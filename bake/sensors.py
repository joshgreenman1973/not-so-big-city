"""FloodNet street sensors (NYC Open Data kb2e-tjy3) and the floods they measured (aq7i-eu5q) -> site/w/sensors.json.
Only counts and highest readings per sensor. No trends: the network has grown and sensors go where flooding is expected."""
import sys; sys.path.insert(0,'bake'); import json, numpy as np, planim, collections, re
S=json.load(open('raw/flood/kb2e-tjy3.json')); E=json.load(open('raw/flood/aq7i-eu5q.json')); by=collections.defaultdict(list); lost=0
for e in E:
    try: by[e['sensor_id']].append((float(e['max_depth_inches']),e['flood_start_time'],float(e.get('duration_above_4_inches_mins') or 0)))
    except (KeyError,ValueError): lost+=1
S=[s for s in S if s.get('latitude') and s.get('longitude')]; xy=planim.model(np.array([[float(s['longitude']),float(s['latitude'])] for s in S])); L=[]; ids={s['sensor_id'] for s in S}
full=lambda t:re.sub(r'\bAve\b','Avenue',re.sub(r'\bSt\b(?! ?[A-Z][a-z]+ (?:St|Ave|Pl|Rd))','Street',re.sub(r'\bBlvd\b','Boulevard',re.sub(r'\bRd\b','Road',re.sub(r'\bPl\b','Place',re.sub(r'\bPkwy\b','Parkway',re.sub(r'\bDr\b','Drive',re.sub(r'\bLn\b','Lane',re.sub(r'\bTer\b','Terrace',re.sub(r'\bCt\b','Court',t))))))))))
for s,(x,y) in zip(S,xy):
    if not (0<x<48000 and -2000<y<48000): continue
    v=by.get(s['sensor_id'],[]); m=max(v,default=(0,'',0)); n=re.sub(r'^\s*(BK|BX|M|MN|Q|QN|SI|NY)\s*-\s*','',s['sensor_name']); n=' and '.join(full(q.strip()) for q in n.split('/',1)); L.append([round(float(x),1),round(float(y),1),n,s['borough'],s['date_installed'][:10],int(s.get('tidally_influenced','')=='Yes'),round(m[0],1),m[1][:16],sum(q[0]>=4 for q in v),len(v)])
last=max(e['flood_start_time'] for e in E); json.dump(dict(latest=last[:10],list=L),open('site/w/sensors.json','w'),separators=(',',':'),ensure_ascii=False)
print(len(L),'sensors;',len(E),'floods, unusable',lost,'with no sensor on the list',sum(e.get('sensor_id') not in ids for e in E),'; latest',last); print('at least 4 in ever',sum(l[6]>=4 for l in L),'a foot',sum(l[6]>=12 for l in L),'two feet',sum(l[6]>=24 for l in L)); print(sorted(L,key=lambda l:-l[6])[:5]); print([l[2] for l in L[:14]])
