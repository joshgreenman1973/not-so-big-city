"""Downloads the timetables and permit lists again and rebuilds only what they feed. Runs every week on GitHub (.github/workflows/refresh.yml) and works the same here: python bake/refresh.py [group ...]
A group whose download fails, or whose new count is far from the last one, keeps its old files, and the run ends with an error so that someone looks. Writes site/fresh.json and the table in the methodology."""
import datetime,gzip,hashlib,json,os,pickle,re,shutil,subprocess,sys,collections
PY=[sys.executable,'-W','ignore']; UA=['-A','city-model/1.0']; W=('Weekday','Saturday','Sunday')
MTA='https://rrgtfsfeeds.s3.amazonaws.com/'
def run(*a): print('+',*a,flush=True); subprocess.run([*PY,*a],check=True,timeout=2400)
def get(url,folder,flat=False,need='trips.txt'):
    os.makedirs('work/dl',exist_ok=True); z='work/dl/'+hashlib.md5(url.encode()).hexdigest()+'.zip'
    subprocess.run(['curl','-fsSL','--retry','3','-m','300',*(['-A','Mozilla/5.0'] if 'nyc.gov' in url else UA),'-o',z,url],check=True); subprocess.run(['unzip','-tq',z],check=True,stdout=subprocess.DEVNULL)
    new='work/dl/x'; shutil.rmtree(new,ignore_errors=True); os.makedirs(new); subprocess.run(['unzip','-oq'+('j' if flat else ''),z,'-d',new],check=True)
    if not os.path.exists(f'{new}/{need}'): raise RuntimeError(url+' has no '+need)
    shutil.rmtree(folder,ignore_errors=True); shutil.move(new,folder)
def trips(p,key='svc'):
    o=pickle.load(open(p,'rb'))['out']; c=collections.Counter(); [c.update(map(str,q[key])) for q in o]; return int(c['Weekday'])
def subway(): get(MTA+'gtfs_subway.zip','raw/subway/gtfs'); run('bake/trains.py')
def bus():
    for b in ('b','bx','m','q','si','busco'): get(MTA+f'gtfs_{b}.zip',f'raw/bus/gtfs_{b}')
    run('bake/buses.py')
def ferry():
    get('https://nycferry.connexionz.net/rtt/public/utility/gtfs.aspx','raw/ferry/e7cdaf'); get('https://www.nyc.gov/html/dot/downloads/misc/siferry-gtfs.zip','raw/ferry/si',True); run('bake/ferries.py')
def rail():
    for k,u in dict(lirr=MTA+'gtfslirr.zip',mnr=MTA+'gtfsmnr.zip',amtrak='https://content.amtrak.com/content/gtfs/GTFS.zip',njt='https://www.njtransit.com/rail_data.zip').items(): get(u,f'raw/rail/{k}')
    run('bake/rail.py'); run('bake/railstops.py')
def sheds(): run('bake/fetch_sheds.py'); run('bake/sheds.py')
def street(): run('bake/streetlife.py','--fetch')
def railtrips():
    t=pickle.load(open('work/rail.pkl','rb'))['trips']; return sum(q['day']=='Weekday' for q in t)
S_=lambda: json.load(open('site/streetlife.json'))['info']
# name: (label, source, build, files it writes, how to count, unit)
G=dict(
 subway=('Subway timetable','https://www.mta.info/developers',subway,['site/sub.bin','site/bus.bin','work/trains.pkl'],lambda:trips('work/trains.pkl'),'weekday trips'),
 bus=('Bus timetables','https://www.mta.info/developers',bus,['site/sub.bin','site/bus.bin','work/buses.pkl'],lambda:trips('work/buses.pkl'),'weekday trips'),
 ferry=('NYC Ferry and Staten Island Ferry timetables','https://www.ferry.nyc/developer-tools/',ferry,['site/ferry.bin','work/ferrycount.json'],lambda:json.load(open('work/ferrycount.json'))['Weekday'],'weekday trips'),
 rail=('Railroad timetables','https://www.mta.info/developers',rail,['site/rail.bin','site/platforms.json','site/tram.json','site/railstops.json','work/rail.pkl'],railtrips,'weekday trips in the city'),
 sheds=('Sidewalk shed permits','https://data.cityofnewyork.us/d/rbx6-tga4',sheds,['site/sheds.bin','work/sheds.json'],lambda:json.load(open('work/sheds.json'))['drawn'],'buildings with sheds drawn'),
 lights=('Street lights likely out, from 311 reports','https://data.cityofnewyork.us/d/erm2-nwe9',lambda:run('bake/lightsout.py','--fetch'),['site/lightsout.bin','site/lightsout.json'],lambda:json.load(open('site/lightsout.json'))['dark'],'lights left dark'),
 review=('Zoning proposals in public review','https://zap.planning.nyc.gov/projects',lambda:(run('bake/fetch_review.py'),run('bake/review.py')),['site/review.bin'],lambda:len(json.loads(gzip.open('site/review.bin').read())['p']),'proposals'),
 street=('Plazas, open streets and outdoor dining','https://data.cityofnewyork.us/d/fpeh-f7ci',street,['site/streetlife.json'],lambda:S_()['sidewalk']+S_()['roadway'],'cafes drawn'))
F='site/fresh.json'
def say(d): t=datetime.date.fromisoformat(d); return f"{['Jan.','Feb.','March','April','May','June','July','Aug.','Sept.','Oct.','Nov.','Dec.'][t.month-1]} {t.day}, {t.year}"
def rows(J): return [(G[k][0],G[k][1],say(J[k]['checked']),f"{J[k]['n']:,} {G[k][5]}") for k in G if k in J]
def table_md(J): return ['| What | Last updated | Size |','|---|---|---|',*(f'| [{a}]({u}) | {d} | {c} |' for a,u,d,c in rows(J))]
def table_html(J): return '<div class="tw"><table>\n<tr><th>What</th><th>Last updated</th><th>Size</th></tr>\n'+'\n'.join(f'<tr><td><a href="{u}">{a}</a></td><td>{d}</td><td>{c}</td></tr>' for a,u,d,c in rows(J))+'\n</table></div>'
def pages(J):
    for p,new,a,b in (('METHODOLOGY.md','\n'.join(table_md(J)),r'(## How current it is\n(?:(?!\|).*\n)*)',r'(?:\|.*\n?)+'),('site/method.html',table_html(J),r'(<h2 id="how-current-it-is">(?:(?!<div class="tw">)[\s\S])*?)',r'<div class="tw">[\s\S]*?</table></div>')):
        s=open(p).read(); s,n=re.subn(a+b,lambda m:m.group(1)+new+('\n' if p.endswith('.md') else ''),s,count=1); assert n==1,p; open(p,'w').write(s)
def main(want):
    J=json.load(open(F)) if os.path.exists(F) else {}; bad=[]; today=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-5))).date().isoformat(); keep='work/keep'
    changed=[]
    for k in want:
        shutil.rmtree(keep,ignore_errors=True); os.makedirs(keep); files=[f for f in G[k][3] if os.path.exists(f)]; [shutil.copy(f,f"{keep}/{f.replace('/','_')}") for f in files]
        try:
            G[k][2]()
            if k in('subway','bus'): run('bake/pack_service.py')
            n=int(G[k][4]()); old=J.get(k,{}).get('n')
            if n<50 or old and not .65<n/old<1.5: raise RuntimeError(f'{n} {G[k][5]}, was {old}')
            J[k]=dict(checked=today,n=n); print('OK',k,n,'was',old,flush=True); changed.append(k)
        except Exception as e:
            print('FAILED',k,repr(e)[:400],flush=True); bad.append(k); [shutil.copy(f"{keep}/{f.replace('/','_')}",f) for f in files]
    json.dump(J,open(F,'w'),indent=1); pages(J) if changed else None
    if bad: raise SystemExit('Kept the old files for: '+', '.join(bad))
if __name__=='__main__': main(sys.argv[1:] or list(G))
