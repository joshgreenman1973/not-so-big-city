"""Download Centerline, DOT motor counts and hourly bicycle aggregates for traffic.py."""
import subprocess
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode
from pathlib import Path
import csv
import gzip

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

if __name__=='__main__':
    bike="date_extract_m(timestamp),date_extract_dow(timestamp),date_extract_hh(timestamp)"
    tasks=[
        ('8znf-7b2c','baskets','latitude,longitude,baskettype'),
        ('592z-n7dk','racks','the_geom,racktype'),
        ('inkn-q76z','cscl','the_geom,physicalid,trafdir,rw_type,status,bike_lane,bike_trafdir,posted_speed,streetwidth,truck_route_type,number_park_lanes,number_travel_lanes,full_street_name,from_level_code,to_level_code,boroughcode,nonped','1=1','','physicalid,:id'),
        ('ct66-47at','bikehours',bike+',sum(counts),count(counts)',"travelmode='bike' and granularity='PT15M' and timestamp >= '2025-01-01' and timestamp < '2026-01-01'",bike,bike),
        *[('7ym2-wayt',f'atr{year}','yr,m,d,hh,mm,vol,wktgeom,direction,street,segmentid,boro',f'yr={year}') for year in range(2022,2026)]
    ]
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(lambda args:fetch(*args),tasks))
