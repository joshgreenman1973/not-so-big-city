"""Street signs inside historic districts are brown, with the district's name along the top. Adds the district to each
corner sign in site/curbs. Run after curbs.py. The city publishes no list of which corners have brown signs, so this uses
the district outlines: a corner counts if it is inside one or within 14 m, because districts often end at the curb or a front wall."""
import sys,json,gzip,re,os; from pathlib import Path; sys.path.insert(0,'bake')
import shapely as sh
from only import model_shape
S=[];N=[]
for f in json.load(open('raw/historic/districts.json'))['features']:
    n=f['properties']['name'].replace("'",'’').replace('Colony- ','Colony–').replace(' - ','–')
    S.append(model_shape(f['geometry'])); N.append(n if 'Historic District' in n else n+' Historic District')
T=sh.STRtree(S); hit=tot=0; seen=set()
for f in sorted(Path('site/curbs').glob('*_*.bin')):
    d=json.load(gzip.open(f)); ch=False
    for r in d.get('s',[]):
        tot+=1; p=sh.Point(r[0]/10,r[1]/10); i=T.query(p.buffer(14),predicate='intersects'); q=r[:7]
        if len(i):
            k=min(i,key=lambda j:(round(p.distance(S[j]),1),S[j].area)); q=q+[re.sub(r' (Extension|Amendment)( [IVX]+)?','',N[k]).strip()]; hit+=1; seen.add(q[7])
        if q!=r: r[:]=q; ch=True
    if ch: f.write_bytes(gzip.compress(json.dumps(d,separators=(',',':'),ensure_ascii=False).encode(),compresslevel=7,mtime=0))
json.dump(dict(signs=hit,of=tot,names=len(seen)),open('work/brownsigns.json','w')); print(hit,'of',tot,'corners brown;',len(seen),'names; longest',sorted(seen,key=len)[-3:])
