"""Height of an average day's higher high tide (MHHW) above the land-survey zero (NAVD88) at every NOAA tide station near the city -> raw/flood/tides/datums.json"""
import json, urllib.request, concurrent.futures as cf
B='https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations'
def get(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'city-model/1.0'}),timeout=40))
S=[s for s in get(B+'.json?type=datums')['stations'] if 40.40<s['lat']<41.0 and -74.35<s['lng']<-73.6]
def one(s):
    try: d={q['name']:q['value'] for q in (get(f"{B}/{s['id']}/datums.json?units=metric").get('datums') or [])}
    except Exception as e: return dict(id=s['id'],name=s['name'],error=str(e))
    return dict(id=s['id'],name=s['name'],lat=s['lat'],lon=s['lng'],mhhw=round(d['MHHW']-d['NAVD88'],3) if 'MHHW' in d and 'NAVD88' in d else None)
L=list(cf.ThreadPoolExecutor(4).map(one,S)); json.dump(L,open('raw/flood/tides/datums.json','w'),indent=0)
for l in L: print(l)
