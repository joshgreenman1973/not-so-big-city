"""Ambulances, fire trucks and police cars on their way to urgent calls: how many are under way at once, by police precinct, hour and weekday or weekend.
Vehicles under way = calls an hour x vehicles sent x travel time. Calls, travel times and fire units sent come from the city's dispatch records (bake/fetch_911.py).
Assumptions: every run counted here uses its siren, one ambulance goes to each call and two cars go to each police job."""
import json,subprocess,datetime as dt,numpy as np,shapely as sh,statistics as S,os
from collections import defaultdict
import planim
CARS=2; days=[(dt.date(2025,7,1)+dt.timedelta(i)) for i in range(365)]; ND=[sum(d.weekday()<5 for d in days),sum(d.weekday()>4 for d in days)]
p='raw/911/nypd_times.json'
if not os.path.exists(p):   # travel time for police jobs, from every tenth day of the year
    R=[]
    for i in range(3,365,10):
        d=days[i]; r=subprocess.run(['curl','-s','-m','60','-G','-A','city-model/1.0','https://data.cityofnewyork.us/resource/n2zq-pubd.json','--data-urlencode','$select=cip_jobs,disp_ts,arrivd_ts','--data-urlencode',f"$where=add_ts>='{d}T00:00:00' and add_ts<'{d+dt.timedelta(1)}T00:00:00' and cip_jobs in('Critical','Serious') and arrivd_ts is not null",'--data-urlencode','$limit=5000'],capture_output=True,text=True); R+=json.loads(r.stdout)
    json.dump(R,open(p,'w'))
R=json.load(open(p)); T=[(dt.datetime.fromisoformat(r['arrivd_ts'])-dt.datetime.fromisoformat(r['disp_ts'])).total_seconds() for r in R if r.get('disp_ts')]; moving=[t for t in T if 12<t<3600]; share=len(moving)/len(T); pol=S.mean(moving); print('police jobs sampled',len(T),'needing travel',round(share,3),'mean travel s',round(pol),'median',S.median(moving))
SV={}
for k in ('ems','fire','nypd'):
    A=defaultdict(lambda:np.zeros((2,24)))
    for r in json.load(open(f'raw/911/{k}.json')):
        if not r.get('p'): continue
        we=int(int(r['d']) in (0,6)); n=int(r['n']); units=1 if k=='ems' else float(r.get('e') or 0)+float(r.get('l') or 0) if k=='fire' else n*CARS*share
        sec=float(r.get('s') or 0) if k!='nypd' else pol; A[int(r['p'])][we,int(r['h'])]+=(n if k=='ems' else units)*sec/3600/ND[we]
    SV[k]=A
g=json.load(open('raw/911/precincts.geojson'))['features']; geo=[sh.make_valid(sh.transform(sh.from_geojson(json.dumps(f['geometry'])),planim.model)) for f in g]; ids=[int(f['properties']['precinct']) for f in g]; area=[sh.area(x)/1e6 for x in geo]
N=48000//400; c=(np.arange(N)+.5)*400; X,Y=np.meshgrid(c,c); pt=sh.points(np.c_[X.ravel(),Y.ravel()]); d=sh.STRtree(geo); a,b=d.query_nearest(pt,max_distance=600,all_matches=False); grid=np.zeros(N*N,int); grid[a]=np.array(b)+1
runs=[]; q=0
for v,n in zip(*[(lambda s:(grid[s],np.diff(np.r_[s,len(grid)])))(np.r_[0,np.flatnonzero(np.diff(grid))+1])][0]): runs+=[int(v),int(n)]
out=dict(cell=400,n=N,grid=runs,pct=ids,km2=[round(v,2) for v in area],hours={},mean={})
for k,A in SV.items():
    tot=sum(A.values()); m=np.average(tot.mean(1),weights=ND); out['hours'][k]=(tot/m).round(3).tolist(); out['mean'][k]=[round(float(np.average(A[i].mean(1),weights=ND)) if i in A else 0,4) for i in ids]; print(k,'under way at once, citywide mean',round(float(m),1),'busiest hour',(tot[0].argmax()),tot[0].max().round(1),'quietest',tot[0].min().round(1),'top precincts per sq km',sorted([(round(v/s,3),i) for v,s,i in zip(out['mean'][k],area,ids)])[-4:])
out['calls']={'ems':593027,'fire':688649,'nypd':110211}; out['travel']={'nypd':round(pol)}; json.dump(out,open('site/sirens.json','w'),separators=(',',':')); print(os.path.getsize('site/sirens.json'))
