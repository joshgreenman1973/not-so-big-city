"""Where and when app-hailed cars and taxis stop for riders: site/hail.json.

Counts: Taxi and Limousine Commission, pickups and drop-offs by taxi zone and industry, one month (data.cityofnewyork.us c5iv-bn4s).
Hours: trips in one October week by hour and day (nt46-nv3c app cars, irx2-vgm4 yellow cabs). raw/hail holds the downloads.
Each zone's stops are spread evenly over its streets, highways left out."""
import json,gzip,glob,collections,numpy as np,shapely as sh
from shapely.geometry import shape
from planim import model
S,N,MONTH,DAYS=200,240,'2026-10',31
Z=json.load(open('raw/hail/zones.geojson'))['features']; geo=[sh.make_valid(sh.transform(shape(f['geometry']),model)) for f in Z]; at={int(f['properties']['locationid']):i for i,f in enumerate(Z)}; tree=sh.STRtree(geo)
T=np.zeros((len(Z),2)); lost=0
for r in json.load(open('raw/hail/month.json')):
    i=at.get(int(r['locationid'])); k=0 if r['industry'].startswith('FHV') else 1
    if i is None: lost+=int(r['trip_count'])
    else: T[i,k]+=int(r['trip_count'])/DAYS/24
g=(np.stack(np.meshgrid(np.arange(N),np.arange(N)),-1).reshape(-1,2)+.5)*S; a,b=tree.query(sh.points(g),predicate='within'); zone=np.full(N*N,-1); zone[a]=b
a,b=tree.query_nearest(sh.points(g),max_distance=S,all_matches=False); m=zone[a]<0; zone[a[m]]=b[m]
km=np.zeros(len(Z))
for f in glob.glob('site/roads/*.bin'):
    for r in json.loads(gzip.open(f).read())['paths']:
        if r[2] not in(1,2): continue
        p=np.array(r[13+r[12]*6:]).reshape(-1,3)*.1; i,j=(p[len(p)//2,:2]//S).astype(int)
        if 0<=i<N and 0<=j<N and zone[j*N+i]>=0: km[zone[j*N+i]]+=np.hypot(*np.diff(p[:,:2],axis=0).T).sum()/1000
rate=np.minimum(T/np.maximum(km,.5)[:,None],260)
def hours(files):
    H=np.zeros((2,24))
    for f in files:
        for r in json.load(open(f)): H[int(int(r['w']) in(0,6)),int(r['h'])]+=int(r['n'])
    H/=[[5],[2]]; return (H/((H[0]*5+H[1]*2).sum()/168)).round(2).tolist()
json.dump({'s':S,'n':N,'month':MONTH,'zone':''.join(chr(35+z+1) for z in zone),'app':rate[:,0].round(1).tolist(),'cab':rate[:,1].round(2).tolist(),'hours':[hours(['raw/hail/hours_pickup_datetime.json','raw/hail/hours_dropoff_datetime.json']),hours(['raw/hail/yhours.json'])]},open('site/hail.json','w'),separators=(',',':'),ensure_ascii=False)
print('stops a day',(T.sum(0)*24).round(),'outside the zones',lost,'street km',km.sum().round(),'capped',int((T/np.maximum(km,.5)[:,None]>260).sum()))
for n in('Midtown Center','Park Slope','JFK Airport','LaGuardia Airport','Jackson Heights'):
    i=next(i for i,f in enumerate(Z) if f['properties']['zone'].startswith(n)); print(n,T[i].round(1),'an hour;',round(km[i],1),'km;',rate[i].round(1))
