"""What has gone up or come down lately, to check the model against: new-building and demolition filings from the city's Department of Buildings (DOB NOW and the older system),
certificates of occupancy, City Planning's list of finished housing, and every OpenStreetMap building tagged 40 meters or taller. -> raw/newer/*.json"""
import sys; sys.path.insert(0,'bake'); import json,os,subprocess,time,urllib.request,urllib.parse
def soda(d,q):
    O=[]; 
    while 1:
        for k in range(5):
            try: r=json.loads(subprocess.run(['curl','-sf','-m','100','-A','city-model/1.0',f'https://data.cityofnewyork.us/resource/{d}.json?'+urllib.parse.urlencode({**q,'$limit':50000,'$offset':len(O)})],capture_output=True,check=True).stdout); break
            except Exception as e: print(d,'retry',k,str(e)[:90],flush=True); time.sleep(3+3*k)
        else: raise SystemExit(d+' gave nothing')
        O+=r
        if len(r)<50000: return O
def save(n,r,least): assert len(r)>=least,(n,len(r)); json.dump(r,open(f'raw/newer/{n}.json','w')); print(n,len(r),flush=True)
def now(): save('now',soda('w9ak-ipjd',{'$where':"job_type in('New Building','Full Demolition')",'$order':':id'}),5000)
def old(): save('old',soda('ic3t-wcy2',{'$where':"job_type in('NB','DM') and latest_action_date is not null and doc__='01' and (job_type='DM' or proposed_height>='0')",'$select':'job__,job_type,bin__,job_status,job_status_descrp,proposed_height,proposed_no_of_stories,signoff_date,latest_action_date,fully_permitted,gis_latitude,gis_longitude,house__,street_name,withdrawal_flag','$order':':id'}),50000)
def co(): save('co',soda('pkdm-hqz6',{'$order':':id'}),10000)
def hdbdone(): save('hdbdone',soda('br6q-ssj3',{'$where':"job_type='New Building' and job_status like '5%' and compltyear>='2010'",'$select':'job_number,bin,bbl,addressnum,addressst,compltyear,datecomplt,floorsprop,classaprop,latitude,longitude,version','$order':':id'}),20000)      # City Planning's Housing Database: homes finished, job by job
def tall():
    from fetch_parts import ask,BB
    j=ask(f'[out:json][timeout:170][bbox:{BB}];(way["building"]["height"](if:number(t["height"])>=40);relation["building"]["height"](if:number(t["height"])>=40);way["building"]["building:levels"](if:number(t["building:levels"])>=12);relation["building"]["building:levels"](if:number(t["building:levels"])>=12););out geom;'); save('tall',j['elements'],2000)
if __name__=='__main__': os.makedirs('raw/newer',exist_ok=True); [globals()[k]() for k in (sys.argv[1:] or ['now','old','co','hdbdone','tall'])]
