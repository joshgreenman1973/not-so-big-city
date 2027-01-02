"""Land use applications now in public review or about to be -> raw/review/projects.json
From the service behind City Planning's public project search, https://zap.planning.nyc.gov. The same records on the open data portal run months behind.
One request at a time, with a pause."""
import json,subprocess,time,urllib.parse,sys,os
API='https://zap-api-production.herokuapp.com/projects'
def get(u):
    for k in range(3):
        r=subprocess.run(['curl','-s','-m','40','-A','city-model/1.0',u],capture_output=True,text=True).stdout
        try: return json.loads(r)
        except Exception: time.sleep(2+3*k)
    raise SystemExit('City Planning did not answer: '+u)
def main():
    ids={}
    for st in ('In Public Review','Noticed'):
        page=1
        while True:
            d=get(f"{API}?page={page}&dcp_publicstatus%5B%5D={urllib.parse.quote(st)}"); 
            for p in d['data']: ids[p['id']]=st
            if len(d['data'])<30 or page>20: break
            page+=1; time.sleep(.3)
        print(st,d['meta'].get('total'),len(ids),flush=True)
    assert len(ids)>40,'far fewer projects than usual'
    out=[]
    for i,(k,st) in enumerate(ids.items()):
        out.append(dict(id=k,status=st,**{q:v for q,v in get(f'{API}/{k}').items() if q in('data','included')})); time.sleep(.25)
    os.makedirs('raw/review',exist_ok=True); json.dump(dict(read=time.strftime('%Y-%m-%d'),projects=out),open('raw/review/projects.json','w')); print(len(out),'projects')
if __name__=='__main__': main()
