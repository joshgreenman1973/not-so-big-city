"""Downloads for wildlife.py and vendors.py. When each common bird is seen in New York City comes from research-grade iNaturalist observations, by month of the year, all years."""
import json, subprocess, time
from pathlib import Path
CITY=674; ALL=3        # iNaturalist's numbers for New York City and for birds
BIRDS={3017:'Rock pigeon',13858:'House sparrow',14850:'European starling',12727:'American robin',7089:'Canada goose',6930:'Mallard',3454:'Mourning dove',5212:'Red-tailed hawk',9083:'Northern cardinal',9184:'White-throated sparrow',8229:'Blue jay',9602:'Common grackle',4364:'Ring-billed gull',1454382:'Double-crested cormorant',1578489:'American herring gull',4956:'Great blue heron',7087:'Brant',144455:'Great egret',6921:'Mute swan',144514:'Laughing gull',10094:'Dark-eyed junco',4981:'Black-crowned night heron',116999:'Osprey',6993:'Bufflehead',558438:'Northern shoveler',850859:'Ruddy duck',6924:'American black duck',6571:'Chimney swift',14886:'Northern mockingbird',14995:'Gray catbird',9346:'Baltimore oriole',145310:'American goldfinch',8021:'American crow'}
def get(t):
    u=f'https://api.inaturalist.org/v1/observations/histogram?place_id={CITY}&taxon_id={t}&date_field=observed&interval=month_of_year&quality_grade=research'
    m=json.loads(subprocess.check_output(['curl','-fsS','-m','40','-A','nyc-model-build/1.0',u]))['results']['month_of_year']; time.sleep(.8); return [m[str(i)] for i in range(1,13)]
def name(t):
    r=json.loads(subprocess.check_output(['curl','-fsS','-m','40','-A','nyc-model-build/1.0',f'https://api.inaturalist.org/v1/taxa/{t}']))['results'][0]; time.sleep(.8); return r.get('preferred_common_name') or r['name']
if __name__=='__main__':
    out=Path('raw/wild/months.json'); out.parent.mkdir(exist_ok=True)
    if not out.exists():
        d={'fetched':time.strftime('%Y-%m-%d'),'all':get(ALL),'birds':{}}
        for t,n in BIRDS.items():
            real=name(t); assert real.lower()==n.lower(),(t,n,real); v=get(t); assert sum(v)>300,(n,v); d['birds'][n]=v
        out.write_text(json.dumps(d)); print(len(d['birds']),'birds')
    # food carts and trucks: Parks Department permits in force, carts and trucks mapped on OpenStreetMap, ZIP code areas
    S='https://data.cityofnewyork.us/resource/'; today=time.strftime('%Y-%m-%d')
    for t in ('Pushcart','Mobile Truck'):
        q=Path(f"raw/wild/parks_{t.replace(' ','_')}.json")
        if not q.exists(): subprocess.run(['curl','-fsS','--compressed','-m','90','-A','nyc-model-build/1.0','-G',S+'53m8-jdtg.json','--data-urlencode','$limit=50000','--data-urlencode',f"$where=unittype='{t}' and permitorlicenseenddate>='{today}'",'-o',str(q)],check=True)
    q=Path('raw/wild/zips.geojson')
    if not q.exists(): subprocess.run(['curl','-fsS','--compressed','-m','90','-A','nyc-model-build/1.0',S+'pri4-ifjk.geojson?$limit=500','-o',str(q)],check=True)
    q=Path('raw/wild/osm_vendors.json')
    if not q.exists():
        box='(40.49,-74.27,40.93,-73.68)'; o=f'[out:json][timeout:50];(nwr["street_vendor"]{box};nwr["amenity"="food_truck"]{box};nwr["amenity"~"fast_food|cafe"]["name"~" cart$| truck$",i]{box};);out tags center;'
        subprocess.run(['curl','-fsS','-m','60','-A','nyc-model-build/1.0','https://overpass-api.de/api/interpreter','--data-urlencode','data='+o,'-o',str(q)],check=True)
