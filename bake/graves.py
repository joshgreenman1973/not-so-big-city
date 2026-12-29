"""What a tap on a cemetery shows: site/graves.json (outlines and facts) and site/buried.json (people).
Reads raw/cemeteries/, the files behind the author's cemetery map (nyc-cemeteries/data): cemeteries.geojson,
meade_webmap.json and notables.json, whose people come from Wikidata's place-of-burial records."""
import json,re,sys
import numpy as np, shapely as sh
sys.path.insert(0,'bake')
from planim import model
to=lambda g: sh.transform(g,lambda c: np.asarray(model(np.asarray(c))))
curl=lambda s: re.sub(r'"([^"]*)"',r'“\1”',s or '').replace("'",'’')
R=20037508.342789244; feet={}
for f in json.load(open('raw/cemeteries/meade_webmap.json'))['operationalLayers'][0]['featureCollection']['layers'][0]['featureSet']['features']:
    q=[sh.Polygon([(x/R*180,np.degrees(2*np.arctan(np.exp(y/R*np.pi))-np.pi/2)) for x,y,*_ in r]) for r in f['geometry']['rings'] if len(r)>3]
    if q: feet[f['attributes']['id']]=sh.unary_union([sh.make_valid(g) for g in q])
people=json.load(open('raw/cemeteries/notables.json'))
def person(p):
    # The years have their own place on the card, so they come out of the descriptions.
    d=re.sub(r'\s*\([^()]*\d{2}[\d_/]*\s*[-–—][^()]*\d{4}\)\s*|\s*\((?:born|died) \d{4}\)|Peerage person ID=\d+,?\s*','',p['d'] or '')
    d=re.sub(rf"[\s,]*\b{p['b'] or 'x'}\s*[-–—]\s*{p['x'] or 'x'}\b[\s,]*",'',d).strip(' ,')
    if re.search(r'\d{4}',d) and not re.search(r'[A-Za-z]{4,}',re.sub(r'\b(?:born|died|date will proven|New Brunswick|New Jersey|Brooklyn|New York)\b','',d,flags=re.I)): d=''
    return [curl(p['n']),curl(d[:1].upper()+d[1:]),p['b'] or '',p['x'] or '',p['w'] or '']
def kind(p):
    t,s=p['cem_type'],p['subtype']; r=(p.get('religion') or '').replace('/ ','/')
    if 'Family' in s: return 'Family burial ground'+(' and burial ground of enslaved people' if 'Enslaved' in s else '')
    if s=="Potter's Field": return 'Public burial ground'
    if t=='Native American': return 'Native American burial ground'
    if t=='Military': return 'Military cemetery'
    if t=='Religious': return (r+' ' if r else 'Religious ')+('churchyard or burial ground' if s=='House of Worship' and r not in('Jewish','Quaker') else 'burial ground' if s=='House of Worship' else 'cemetery')
    if t=='Public': return 'Public burial ground'
    return 'Private cemetery'
def count(p):
    if not p.get('count'): return None
    unit={'interments':'people','graves':'graves','markers':'gravestones and markers'}[p['count_type']]
    a,b=re.match(r'(.*?\d[\d,.]*(?: million)?)(.*)$',p['count_display']).groups()
    a=re.sub('^estimated','an estimated',a)
    return [(a[0].upper()+a[1:]+' '+unit+b),curl(p['count_source_label']),p.get('count_source_archive') or p['count_source'],p['count_confidence'],curl(re.sub(r', which the map draws as .*?\)(?=\. )','',p.get('count_note') or ''))]
rows,who=[],{}
for f in json.load(open('raw/cemeteries/cemeteries.geojson'))['features']:
    p=f['properties']
    if p['status'] not in('Active','Preserved'): continue
    g=sh.make_valid(sh.from_geojson(json.dumps(f['geometry'])))
    if g.geom_type=='Point': g=feet.get(p.get('meade_id'),g)
    g=to(g); c=g.representative_point(); area=g.area; s=sh.simplify(g,1.2) if area else g
    rings=[]
    for q in sh.get_parts(s):
        if q.geom_type=='Polygon': rings+=[[round(v) for v in np.asarray(r.coords)[:-1].ravel()] for r in (q.exterior,*q.interiors)]
    a,b,x,y=g.bounds; n=people.get(p.get('wikidata')) or []
    close=str(p.get('close_yr') or ''); close=re.sub(r'\s*-\s*','–',close) if re.match(r'(c\. ?|ca\. ?|by )?\d{4}',close) else ''
    if n: who[len(rows)]=[person(q) for q in n]
    rows.append(dict(n=curl(re.sub(r'\s*\((?!.*Calvary\)).*|,? Location \d+.*','',p['name']).strip()),b=p['borough'],x=round(c.x),y=round(c.y),d=round(min(6500,max(260,1.15*max(x-a,y-b)))),
        r=rings,a=round(area/4046.86,2),k=kind(p),s=1 if p['status']=='Active' else 0,f=p.get('founded') or 0,ft=str(p.get('founded_display') or p.get('founded') or ''),
        c=close if p['status']!='Active' else '',q=count(p),i=curl(p.get('count_included_in')),p=len(n),t=p['n_notables'],w=p.get('website') or '',wp=p.get('wikipedia') or ''))
rows=[{k:v for k,v in r.items() if v not in('',0,None,[]) or k in('x','y')} for r in rows]
json.dump(rows,open('site/graves.json','w'),ensure_ascii=False,separators=(',',':')); json.dump(who,open('site/buried.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(dict(cems=len(rows),lists=len(who),people=sum(map(len,who.values())),on_file=sum(r.get('t',0) for r in rows),counts=sum('q' in r for r in rows)),open('work/graves.json','w'))
print(open('work/graves.json').read())
