"""Usage: begun.py, before future.py. Which permitted new buildings show signs that work has started: raw/evidence/begun.json, job number -> [reason, month].
A permit only allows work. These are the city's records that suggest a crew is on site: an after-hours work permit for that job (not demolition), or a permit for scaffolding, a hoist or a crane-type device that only a rising building needs."""
import sys; sys.path[:0]=['bake']; import json, subprocess, collections, urllib.parse, future, pandas as pd
def get(ds,**q):
    u=f'https://data.cityofnewyork.us/resource/{ds}.json?'+urllib.parse.urlencode({'$'+k:v for k,v in q.items()}); r=json.loads(subprocess.run(['curl','-s','-m','60','-A','city-model/1.0',u],capture_output=True,text=True,check=True).stdout); assert isinstance(r,list),r; return r
def main():
    n=future.filed(); J=sorted(set(n[n.s==2].job)); print(len(n),len(J),'permitted'); A=[];P=[]
    for i in range(0,len(J),90):
        L=','.join(f"'{j}'" for j in J[i:i+90])
        A+=get('g76y-dcqj',select='substring(workpermitnumber,1,9) as job,demolition,max(variance_start_date_time) as d,min(variance_start_date_time) as a,count(*) as c',where=f"substring(workpermitnumber,1,9) in ({L})",group='job,demolition',limit=50000)
        P+=get('rbx6-tga4',select='substring(job_filing_number,1,9) as job,work_type,min(issued_date) as a,max(issued_date) as d',where=f"substring(job_filing_number,1,9) in ({L})",group='job,work_type',limit=50000)
    json.dump(dict(ahv=A,permits=P),open('raw/evidence/raw.json','w')); print(collections.Counter(p['work_type'] for p in P).most_common(30)); print(len({a['job'] for a in A if not a['demolition']}),'with after-hours work'); 
    now=pd.Timestamp.today().isoformat(); o={}
    for p in P:
        if p['work_type'] in('Suspended Scaffold','Supported Scaffold') and p.get('a'): o.setdefault(p['job'],['scaffold',p['a'][:7]])
    for a in A:      # three separate days or more, already past
        if not a['demolition'] and int(a['c'])>=3 and a['a']<now: o[a['job']]=['crew',a['a'][:7]]
    json.dump(o,open('raw/evidence/begun.json','w')); print('signs of work',len(o),collections.Counter(v[0] for v in o.values()))
if __name__=='__main__': main()
