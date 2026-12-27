"""Stop and branch numbers used in the railroads' live feeds, matched to the names in site/rail.bin -> site/railstops.json"""
import sys, json, pandas as pd; sys.path.insert(0,'bake'); from rail import cap
o={}
for k in('lirr','mnr'):
    s=pd.read_csv(f'raw/rail/{k}/stops.txt',dtype=str); r=pd.read_csv(f'raw/rail/{k}/routes.txt',dtype=str); f=lambda n:'Grand Central Madison' if k=='lirr' and n=='Grand Central' else n
    o[k]=dict(s={a:f(cap(b)) for a,b in zip(s.stop_id,s.stop_name)},r=dict(zip(r.route_id,r.route_long_name)))
json.dump(o,open('site/railstops.json','w'),separators=(',',':'),ensure_ascii=False); print({k:(len(v['s']),v['r']) for k,v in o.items()})
