"""Download what traffic.py needs: the street centerline, city motor and truck counts, bicycle counters, state daily volumes and mapped traffic lights."""
import subprocess
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode
from pathlib import Path
import csv
import gzip
import json

def fetch(key, name, select, where='1=1', group='', order=':id'):
    out=Path('raw/'+name+'.csv.gz')
    if out.exists(): return
    tmp=out.with_suffix('.part')
    rows=0
    with gzip.open(tmp,'wt') as sink:
        while True:
            fields={'$select':select,'$where':where,'$limit':50000,'$offset':rows,'$order':order}
            if group: fields['$group']=group
            url='https://data.cityofnewyork.us/resource/'+key+'.csv?'+urlencode(fields)
            text=subprocess.check_output(['curl','--compressed','-fsSL','--retry','3',url]).decode()
            lines=text.splitlines(keepends=True)
            assert lines and len(lines[0].split(','))>1, text[:200]
            sink.writelines(lines[1:] if rows else lines)
            count=len(list(csv.reader(lines)))-1
            rows+=count
            print(name,rows,flush=True)
            if count<50000: break
    tmp.replace(out)

def volumes():
    """State DOT average daily traffic for 2019, by road segment. The state's own map service needs a login, so this is a public copy of its Traffic Data Viewer extract."""
    out=Path('raw/traffic/aadt2019.json')
    if out.exists(): return
    base='https://services3.arcgis.com/9qXdejD95RJW2c9F/arcgis/rest/services/NYSDOT_TDV_AADT_2019/FeatureServer/56/query?'
    rows=[]; last=0
    while True:
        q=dict(where=f'OBJECTID>{last}',geometry='-74.27,40.49,-73.69,40.93',geometryType='esriGeometryEnvelope',inSR=4326,outSR=4326,f='json',geometryPrecision=6,
            orderByFields='OBJECTID',resultRecordCount=2000,outFields='OBJECTID,CO,RoadwayName,Oneway,FederalDirection,FunctionalClass,AADT_DOT19,AE_Flag,AvgTruckPercent,AvgBusPercent,Ramp')
        got=json.loads(subprocess.check_output(['curl','-fsS','--compressed','--retry','3','-m','90',base+urlencode(q)]))
        assert 'features' in got, str(got)[:200]
        if not got['features']: break
        rows+=[dict(f['attributes'],paths=f['geometry']['paths']) for f in got['features'] if f.get('geometry')]
        last=got['features'][-1]['attributes']['OBJECTID']; print('volumes',len(rows),flush=True)
    assert len(rows)>15000; out.write_text(json.dumps(rows))

def lights():
    """Traffic lights as mapped by OpenStreetMap contributors (ODbL). The city publishes no complete list."""
    out=Path('raw/traffic/osm_signals.json')
    if out.exists(): return
    q='[out:json][timeout:90];node["highway"="traffic_signals"](40.49,-74.27,40.93,-73.69);out skel;'
    text=subprocess.check_output(['curl','-fsS','-m','120','-A','nyc-model-build/1.0','--data-urlencode','data='+q,'https://overpass-api.de/api/interpreter']).decode()
    assert len(json.loads(text)['elements'])>10000; out.write_text(text)

def classes():
    """City counts of cars, taxis, trucks and buses on sampled streets, 2022 on."""
    out=Path('raw/traffic/classes.csv')
    if out.exists(): return
    q=urlencode({'$limit':50000,'$where':"date >= '2022-01-01'"})
    subprocess.check_call(['curl','-fsS','--compressed','-o',str(out),'https://data.cityofnewyork.us/resource/96ay-ea4r.csv?'+q])

def furniture():
    """Street objects with published coordinates."""
    lamps=Path('raw/traffic/osm_lamps.json')
    if not lamps.exists():
        q='[out:json][timeout:90];node["highway"="street_lamp"](40.49,-74.27,40.93,-73.69);out skel;'
        text=subprocess.check_output(['curl','-fsS','-m','120','-A','nyc-model-build/1.0','--data-urlencode','data='+q,'https://overpass-api.de/api/interpreter']).decode()
        assert len(json.loads(text)['elements'])>5000; lamps.write_text(text)
    docks=Path('raw/traffic/citibike.json')
    if not docks.exists(): subprocess.check_call(['curl','-fsS','-o',str(docks),'https://gbfs.citibikenyc.com/gbfs/en/station_information.json'])

if __name__=='__main__':
    Path('raw/traffic').mkdir(exist_ok=True)
    bike="date_extract_m(timestamp),date_extract_dow(timestamp),date_extract_hh(timestamp)"
    tasks=[
        ('8znf-7b2c','baskets','latitude,longitude,baskettype'),
        ('592z-n7dk','racks','the_geom,racktype'),
        ('inkn-q76z','cscl','the_geom,physicalid,trafdir,rw_type,status,bike_lane,bike_trafdir,posted_speed,streetwidth,truck_route_type,number_park_lanes,number_travel_lanes,full_street_name,from_level_code,to_level_code,boroughcode,nonped','1=1','','physicalid,:id'),
        ('ct66-47at','bikehours',bike+',sum(counts),count(counts)',"travelmode='bike' and granularity='PT15M' and timestamp >= '2025-01-01' and timestamp < '2026-01-01'",bike,bike),
        ('tbgj-tdd6','poles','latitude,longitude,pole_type,status'),
        ('693u-uax6','meters','lat as latitude,long as longitude,status,facility'),
        ('v57i-gtxb','alarms','latitude,longitude,box_type'),
        ('w9zq-xm8b','newsstands','latitude,longitude'),
        ('qnv7-p7a2','fountains','the_geom,featuresta'),
        *[('7ym2-wayt',f'atr{year}','yr,m,d,hh,mm,vol,wktgeom,direction,street,segmentid,boro',f'yr={year}') for year in range(2022,2026)]
    ]
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(lambda args:fetch(*args),tasks))
        for job in [pool.submit(f) for f in (volumes,lights,classes,furniture)]: job.result()
