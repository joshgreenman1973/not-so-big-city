"""A year of urgent calls by police precinct, hour of the day and weekday or weekend, with travel times, from three NYC Open Data sets.
Ambulance: FDNY EMS dispatches first coded severity 1-3. Fire: every fire dispatch, with engines and ladders sent. Police: jobs marked critical or serious."""
import json,subprocess,sys,concurrent.futures as cf
A,B="2025-07-01T00:00:00","2026-07-01T00:00:00"
def q(i,**k):
    a=['curl','-s','-m','170','-G','-A','city-model/1.0',f'https://data.cityofnewyork.us/resource/{i}.json']
    for x,y in k.items(): a+=['--data-urlencode',f'${x}={y}']
    r=json.loads(subprocess.run(a,capture_output=True,text=True).stdout)
    if isinstance(r,dict): raise SystemExit(f'{i}: {r}')
    return r
W=lambda c:f"{c}>='{A}' and {c}<'{B}'"
J={
 'ems':('76xm-jjuj',dict(select="policeprecinct as p,date_extract_hh(incident_datetime) as h,date_extract_dow(incident_datetime) as d,count(*) as n,avg(incident_travel_tm_seconds_qy) as s",where=W('incident_datetime')+" and initial_severity_level_code in('1','2','3')",group='p,h,d',limit=50000)),
 'emsall':('76xm-jjuj',dict(select="initial_severity_level_code as sev,count(*) as n,avg(incident_travel_tm_seconds_qy) as s",where=W('incident_datetime'),group='sev',limit=50)),
 'fire':('8m42-w767',dict(select="policeprecinct as p,date_extract_hh(incident_datetime) as h,date_extract_dow(incident_datetime) as d,count(*) as n,avg(incident_travel_tm_seconds_qy) as s,sum(engines_assigned_quantity) as e,sum(ladders_assigned_quantity) as l",where=W('incident_datetime'),group='p,h,d',limit=50000)),
 'nypd':('n2zq-pubd',dict(select="nypd_pct_cd as p,date_extract_hh(add_ts) as h,date_extract_dow(add_ts) as d,count(*) as n",where=W('add_ts')+" and cip_jobs in('Critical','Serious')",group='p,h,d',limit=50000)),
 'nypdall':('n2zq-pubd',dict(select="cip_jobs as c,count(*) as n,max(add_ts) as last",where=W('add_ts'),group='c',limit=50)),
}
def one(k):
    try: r=q(J[k][0],**J[k][1]); json.dump(r,open(f'raw/911/{k}.json','w')); return k,len(r),r[:2] if 'all' not in k else r
    except BaseException as e: return k,'FAILED',str(e)[:300]
with cf.ThreadPoolExecutor(5) as x:
    for r in x.map(one,J): print(*r,flush=True)
