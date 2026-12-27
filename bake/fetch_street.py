"""Downloads what the street-level layers need beyond fetch_traffic.py: light timing lists, LinkNYC, bike and bus lanes, and subway entrances. Files already here are kept."""
import json, subprocess
from pathlib import Path
CITY='https://data.cityofnewyork.us/resource/'; STATE='https://data.ny.gov/resource/'
WANT=[('raw/signals/xc4v-ntf4.json',CITY+'xc4v-ntf4.json',5000),('raw/signals/8kuj-2n3u.json',CITY+'8kuj-2n3u.json',500),('raw/signals/s4kf-3yrf.json',CITY+'s4kf-3yrf.json',2000),
      ('raw/traffic/bike_routes.geojson',CITY+'mzxg-pwib.geojson',15000),('raw/traffic/bus_lanes.geojson',CITY+'ycrg-ses3.geojson',3000),
      ('raw/traffic/subway_entrances.json',STATE+'i9wp-a4ja.json',1500),('raw/traffic/subway_stations.json',STATE+'39hk-dx4f.json',450)]
LANES='[out:json][timeout:240][bbox:40.49,-74.27,40.93,-73.68];(way["highway"="cycleway"];way["cycleway:left"];way["cycleway:right"];way["cycleway:both"];way["highway"]["cycleway"];);out tags geom;'
def get(out,args,least):
    out=Path(out)
    if out.exists(): return
    out.parent.mkdir(parents=True,exist_ok=True); text=subprocess.check_output(['curl','-fsS','--compressed','-m','280','-A','nyc-model-build/1.0',*args]).decode(); d=json.loads(text); n=len(d if isinstance(d,list) else d.get('features') or d.get('elements') or [])
    assert n>=least,(str(out),n); out.write_text(text); print(out,n,flush=True)
if __name__=='__main__':
    for out,url,least in WANT: get(out,[url+'?$limit=60000'],least)
    get('raw/traffic/osm_cycle.json',['--data-urlencode','data='+LANES,'https://overpass-api.de/api/interpreter'],10000)
