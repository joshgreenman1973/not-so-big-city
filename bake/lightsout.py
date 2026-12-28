"""Estimate which street lights are out, for the night view. Writes site/lightsout.bin. python bake/lightsout.py [--fetch]
Starts from 311 reports of the last four months that a light is out or missing and that the city hasn't closed. The nearest light in the model goes dark, or the nearest three when the report says several are out.
A report doesn't prove a light is out, some lights are out with no report, and most of the model's lights stand at estimated spots, so this gives a likely pattern. Reports filed under a whole park or highway sit at one point in the middle and are skipped."""
import csv,datetime,gzip,json,os,subprocess,sys,collections; sys.path.insert(0,'bake')
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from planim import model
P='raw/lights/c.csv'; ONE={'Street Light Out','Street Light Lamp Missing','Lamppost Missing','Lamppost Knocked Down'}; MANY='Multiple Street Lights Out'; DAYS=120; REACH=45      # meters
def fetch():
    os.makedirs('raw/lights',exist_ok=True); d=(datetime.date.today()-datetime.timedelta(days=365)).isoformat(); u='https://data.cityofnewyork.us/resource/erm2-nwe9.csv'; w=f"complaint_type='Street Light Condition' AND created_date>='{d}T00:00:00'"
    n=int(json.loads(subprocess.run(['curl','-fsS','--retry','3','-m','200','-A','city-model/1.0','--get',u.replace('.csv','.json'),'--data-urlencode','$select=count(*) as n','--data-urlencode','$where='+w],check=True,capture_output=True).stdout)[0]['n'])
    subprocess.run(['curl','-fsS','--retry','3','-m','300','-A','city-model/1.0','--get',u,'--data-urlencode','$select=unique_key,created_date,status,closed_date,descriptor,address_type,incident_address,intersection_street_1,intersection_street_2,latitude,longitude','--data-urlencode','$where='+w,'--data-urlencode','$order=unique_key','--data-urlencode','$limit=200000','-o',P+'.new'],check=True)
    got=sum(1 for _ in csv.reader(open(P+'.new')))-1; assert got>=n*.995,(got,n); os.replace(P+'.new',P)
def main():
    R=list(csv.DictReader(open(P))); assert len(R)>15000,len(R); last=max(r['created_date'] for r in R)[:10]; end=datetime.date.fromisoformat(last); C=collections.Counter(); G={}
    for r in R:
        if r['descriptor'] not in ONE|{MANY} or r['status']=='Closed' or (end-datetime.date.fromisoformat(r['created_date'][:10])).days>DAYS: continue
        C['open reports']+=1
        if not r['latitude'] or r['address_type']=='PLACENAME': C['no exact place']+=1; continue
        k=round(float(r['latitude']),4),round(float(r['longitude']),4); G[k]=max(G.get(k,0),3 if r['descriptor']==MANY else 1)      # several reports of one spot count once
    L=np.concatenate([np.array(d[k],int).reshape(-1,4)[:,:2] for f in sorted(Path('site/roads').glob('*_*.bin')) for d in [json.loads(gzip.open(f).read())] for k in('lamps','guess')]); T=cKDTree(L/10); out=set()
    for (la,lo),n in G.items():
        p=model(np.array([[lo,la]]))[0]; d,i=T.query(p[:2],k=3); C['places']+=1
        for a,b in list(zip(d,i))[:n]:
            if a<REACH: out.add(tuple(L[b].tolist()))
    O=sorted(out); open('site/lightsout.bin','wb').write(gzip.compress(json.dumps(dict(asof=last,out=[v for p in O for v in p]),separators=(',',':')).encode(),9,mtime=0)); info=dict(asof=last,dark=len(O),lights=len(L),places=C['places'],reports=C['open reports'],skipped=C['no exact place']); json.dump(info,open('site/lightsout.json','w')); print(info)
if __name__=='__main__':
    if '--fetch' in sys.argv: fetch()
    main()
