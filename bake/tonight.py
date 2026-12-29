"""What's on tonight, for the venue signs -> site/tonight.json. Runs every day in .github/workflows/tonight.yml; standard library only.
Broadway shows with their opening and closing dates, and home games, come from Wikipedia (CC BY-SA 4.0). Barclays Center's other events come from its public events page.
The Empire State Building's colors come from its own light calendar: only each night's color name and hours are kept.
Madison Square Garden's and the Apollo's own sites don't allow automated collection, so their concerts are missing."""
import json,re,html,time,datetime,urllib.parse,subprocess,sys
OUT='site/tonight.json'; TODAY=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-5))).date(); MO={m:i+1 for i,m in enumerate('January February March April May June July August September October November December'.split())}; DATE=r'('+'|'.join(MO)+r') (\d{1,2})'
def get(u,**q):
    r=subprocess.run(['curl','-sSfL','--compressed','-m','40','--retry','2','-A','city-model/1.0 (not-so-big-city)',u+('?'+urllib.parse.urlencode(q) if q else '')],capture_output=True,timeout=140); r.check_returncode(); time.sleep(.6); return r.stdout.decode('utf8','replace')
PAGES={}
def fetch(names):
    "every page in one request, as Wikipedia asks"
    j=json.loads(get('https://en.wikipedia.org/w/api.php',action='query',format='json',formatversion=2,prop='revisions',rvprop='content',rvslots='main',redirects=1,maxlag=5,titles='|'.join(names)))
    if 'query' not in j: raise RuntimeError(j.get('error',{}).get('info','no answer')[:120])
    q=j['query']; to={x['from']:x['to'] for k in('normalized','redirects') for x in q.get(k,[])}; P={p['title']:p['revisions'][0]['slots']['main']['content'] if 'revisions' in p else None for p in q['pages']}
    for n in names:
        t=n
        while t in to: t=to[t]
        PAGES[n]=P.get(t)     # None where next season's page doesn't exist yet
def wiki(p):
    if p not in PAGES: raise RuntimeError(p+' was not read')
    return PAGES[p]
def plain(s):
    s=re.sub(r'<!--[\s\S]*?-->|<ref[^>]*/>|<ref[\s\S]*?</ref>|<span[^>]*display:none[^>]*>[\s\S]*?</span>|<small>[\s\S]*?</small>|\{\{[^{}]*\}\}','',s); s=re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]',r'\1',s); s=re.sub(r"'''?|<[^>]*>",'',s); return re.sub(r'\s+',' ',re.sub(r'[<>{}\[\]|]','',html.unescape(s))).replace("'",'’').strip()
def day(s):
    m=re.search(DATE+r', (\d{4})',s); return f'{m[3]}-{MO[m[1]]:02d}-{int(m[2]):02d}' if m else None
def broadway():
    t=wiki('Broadway theatre'); t=t[t.index('==Broadway theaters and current productions=='):]; t=t[:t.index('\n|}')]; R={}
    for r in t.split('\n|-')[2:]:
        c=[x for x in re.split(r'\|\||\n[|!]','\n'+re.sub(r'\[\[[^\]]*\]\]',lambda m:m[0].replace('|','\x01'),re.sub(r'<ref[^>]*/>|<ref[\s\S]*?</ref>','',r)).strip())]; c=[plain(x.replace('\x01','|')) for x in c]; c=c[1:] if not c[0] else c
        if len(c)<8 or not c[4]: continue
        if day(c[6]) or c[6]: R[c[0]]=dict(t=c[4][:70],a=day(c[6]),b=day(c[7]))
    if len(R)<30: raise RuntimeError(f'only {len(R)} Broadway theaters read')
    return R
def season(name,years,arenas,team,college=False):
    "home games of one team: date and opponent"
    O=[]
    for page,y0,y1 in years:
        t=wiki(page)
        if not t: continue
        if college: rows=[(re.search(r'\| *date *= *([^\n]*)',b),re.search(r'\| *opponent *= *([^\n]*)',b),b) for b in t.split('{{CBB schedule entry')[1:]]; G=[(d[1],o[1],b) for d,o,b in rows if d and o]
        elif 'football box' in t.lower() and 'team1' in t: G=[(d[1],o[1],b) for b in re.split(r'\{\{[Ff]ootball ?box',t)[1:] for d,o in [(re.search(r'\| *date *= *([^\n]*)',b),re.search(r'\| *team2 *= *([^\n]*)',b))] if d and o]
        else:
            G=[]
            for r in t.split('\n|-')[1:]:
                c=[plain(x.replace('\x01','|')) for x in re.split(r'\|\||\n\|',re.sub(r'\[\[[^\]]*\]\]',lambda m:m[0].replace('|','\x01'),re.sub(r'<ref[^>]*/>|<ref[\s\S]*?</ref>','',r)))]; k=next((i for i,x in enumerate(c[:5]) if re.fullmatch(DATE,x)),None)
                if k is not None and k+1<len(c): G.append((c[k],c[k+1],r))
        for d,o,b in G:
            v=next((k for k,w in arenas.items() if w in b),None); m=re.search(DATE,plain(d)); o=plain(o)
            if not v or not m or o.startswith('@') or not o: continue
            y=re.search(r'\d{4}',plain(d)); mo=MO[m[1]]; y=int(y[0]) if y else (y0 if mo>=8 or y0==y1 else y1); O.append((v,f'{y}-{mo:02d}-{int(m[2]):02d}',f'{team} vs. {re.sub(r"^(vs[.]?|No[.] ?[0-9]+) ","",o)}'[:60]))
    print(name,len(O)); return O
def barclays():
    s=get('https://www.barclayscenter.com/events'); O=[]
    for b in s.split('data-timestamp="')[1:]:
        a=re.match(r'\d+',b); h=re.search(r'<h3>([\s\S]*?)</h3>',b); D=re.search(r'm-date__month">([^<]*)</span><span class="m-date__day">\s*(\d+)',b)
        if not(a and h and D): continue
        u=datetime.datetime.fromtimestamp(int(a[0]),datetime.timezone.utc); mo=MO.get(D[1].strip())
        if mo: y=u.year+(1 if mo==1 and u.month==12 else -1 if mo==12 and u.month==1 else 0); O.append(('barclays',f'{y}-{mo:02d}-{int(D[2]):02d}',plain(h[1])[:60]))
    if not O: raise RuntimeError('no Barclays events read')
    print('Barclays page',len(O)); return O
def hours(t):
    "when a display runs, on a clock that goes from 12 at noon to 36 at the next noon; None if it belongs to the night before"
    t=t.replace('\u2013','-'); H=lambda h,m,p: int(h)%12+(int(m) if m else 0)/60+(12 if p=='p' else 24)
    if re.search(r'midnight (?:to|-) sunrise',t,re.I): return (24,31,-1)
    if re.search(r'sunset (?:to|-) sunrise',t,re.I): return (12,31,0)
    m=re.search(r'sunset (?:to|-) (\d+)(?::(\d\d))? ([ap])\.m',t,re.I)
    if m: return (12,H(*m.groups()),0)
    m=re.search(r'(\d+)(?::(\d\d))?(?: ([ap])\.m\.)? ?(?:to|-) ?(\d+)(?::(\d\d))? ([ap])\.m',t,re.I)
    if m: return (H(m[1],m[2],m[3] or m[6]),H(m[4],m[5],m[6]),0)
    return (12,26,0)     # sunset to 2 a.m., the building's usual hours
def lights(old):
    "the Empire State Building's colors by the date each evening began"
    first=TODAY.replace(day=1); months=[]; d=first if old else (first-datetime.timedelta(days=330)).replace(day=1)
    while d<=first+datetime.timedelta(days=62): months.append(d); d=(d+datetime.timedelta(days=32)).replace(day=1)
    O={k:[tuple(e) for e in v] for k,v in old.items()}; n=0
    for mo in months:
        s=get(f'https://www.esbnyc.com/about/tower-lights/calendar/{mo:%Y%m}'); N={}
        for b in s.split('<article class="lse"')[1:]:
            a=re.search(r'data-date=([\d-]{10})',b); c=re.search(r'class="name">([^<]*)',b); w=re.search(r'field_description">([\s\S]*?)</div>',b)
            if not(a and c): continue
            x,y,k=hours(html.unescape(re.sub(r'<[^>]+>',' ',w[1])) if w else ''); t=str(datetime.date.fromisoformat(a[1])+datetime.timedelta(days=k)); N.setdefault(t,[]).append((plain(c[1])[:90],round(x,3),round(y,3))); n+=1
        for t,v in N.items(): O[t]=sorted(set(v if t[:7]==f'{mo:%Y-%m}' else O.get(t,[])+v))
        if N:
            for t in [t for t in O if t[:7]==f'{mo:%Y-%m}' and t not in N and int(t[8:])<28]: del O[t]
    if not n: raise RuntimeError('no tower lights read')
    lo=str(TODAY.replace(month=1,day=1)-datetime.timedelta(days=40)); O={k:O[k] for k in sorted(O) if k>=lo}; print('tower lights',n,len(O)); return O
def main():
    Y=TODAY.year; s=Y if TODAY.month>=8 else Y-1; W=lambda n:[(f'{s}–{(s+1)%100:02d} {n}',s,s+1)]; S=lambda n:[(f'{Y} {n}',Y,Y),(f'{Y+1} {n}',Y+1,Y+1)] if TODAY.month>9 else [(f'{Y} {n}',Y,Y)]; old={}; bad=[]
    try: old=json.load(open(OUT))
    except FileNotFoundError: pass
    G=[]; T=[('Knicks',W('New York Knicks season'),{'msg':'Madison Square Garden'}),('Rangers',W('New York Rangers season'),{'msg':'Madison Square Garden'}),('Nets',W('Brooklyn Nets season'),{'barclays':'Barclays Center'}),('Liberty',S('New York Liberty season'),{'barclays':'Barclays Center'}),('Mets',S('New York Mets season'),{'citi':'Citi Field'}),('Yankees',S('New York Yankees season'),{'yankee':'Yankee Stadium'}),('New York City FC',S('New York City FC season'),{'yankee':'Yankee Stadium','citi':'Citi Field'}),("St. John’s",W("St. John's Red Storm men's basketball team"),{'msg':'Madison Square Garden'})]
    for w in range(4):
        try: fetch(['Broadway theatre']+[q[0] for _,p,_ in T for q in p]); break
        except Exception as e: print('Wikipedia:',e); time.sleep(5+w*10)
    for n,p,a in T:
        try: G+=season(n,p,a,n,n.startswith('St.'))
        except Exception as e: bad.append(f'{n}: {e}'); G+=[(v,d,t) for v,L in old.get('games',{}).items() for d,t in L if t.startswith(n+' vs.')]
    try: B=barclays()
    except Exception as e: bad.append(f'Barclays: {e}'); B=[('barclays',d,t) for d,t in old.get('games',{}).get('barclays',[]) if ' vs. ' not in t]
    g={(v,d) for v,d,_ in G}; G+=[b for b in B if (b[0],b[1]) not in g]
    try: shows=broadway(); asof=str(TODAY)
    except Exception as e: bad.append(f'Broadway: {e}'); shows=old.get('shows',{}); asof=old.get('asof')
    try: esb=lights(old.get('lights',{}))
    except Exception as e: bad.append(f'Empire State: {e}'); esb=old.get('lights',{})
    lo=str(TODAY-datetime.timedelta(days=2)); games={}
    for v,d,t in sorted(set(G)):
        if d>=lo: games.setdefault(v,[]).append([d,t])
    if not shows or sum(map(len,games.values()))<10: raise SystemExit('too little read; keeping the old file. '+'; '.join(bad))
    json.dump(dict(asof=asof,shows=shows,games=games,lights=esb),open(OUT,'w'),ensure_ascii=False,separators=(',',':')); print(len(shows),'shows',{k:len(v) for k,v in games.items()}); print(*[(k,v[:2]) for k,v in games.items()],sep='\n')
    if bad: print('NOT REFRESHED:',*bad,sep='\n  '); sys.exit(1)
if __name__=='__main__': main()
