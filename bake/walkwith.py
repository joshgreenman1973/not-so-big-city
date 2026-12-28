"""Where strollers and dogs on leashes are likelier, on a 200-meter grid.

Strollers: the share of nearby residents who are under 5. Counts are the Census Bureau's American Community Survey, 2020-24, by census tract, as prepared for the child density map
(https://joshgreenman1973.github.io/nyc-child-density/; its docs folder is the input). Small tracts have wide margins of error, so each
is averaged with its borough's figure as if 400 more people lived there. A tract with few residents or no count (parks, airports, tracts
the survey has since renumbered) takes the average of the three nearest that have one. K, the number of strollers for each child's share, is a judgment.

Dogs: licenses active in the city's 2026 file (https://data.cityofnewyork.us/d/nu7n-tubp) for each resident of a ZIP code area
(https://data.cityofnewyork.us/d/pri4-ifjk). Most dogs aren't licensed, so only the differences between areas are used: the numbers are scaled up to the
roughly 500,000 dogs the city comptroller cites. DK, how many of the people out walking have a dog along per dog living nearby, is a judgment. The
mix of sizes is from the licensed breeds."""
import gzip,json,sys
import numpy as np, shapely as sh
from scipy.spatial import cKDTree
import planim
D=sys.argv[1] if len(sys.argv)>1 else '/Users/joshgreenman/Experiments/nyc-child-density/docs/'; Y='2024'; S,N,K=200,240,.45
B=json.load(open(D+'age_bands.json'))['tracts']; T=json.load(open(D+'totals_timeseries.json')); at=T['years'].index(int(Y)); F=[f for f in json.load(open(D+'tracts_base.geojson'))['features'] if f['properties']['geoid'][:5] in ('36005','36047','36061','36081','36085')]
geo=[]; kid=[]; pop=[]; boro=[]
for f in F:
    p=f['properties']; g=sh.transform(sh.geometry.shape(f['geometry']),planim.model); k=B.get(p['geoid'],{}).get('u5',{}).get(Y); t=(T['tracts'].get(p['gisjoin']) or [None]*(at+1))[at]
    geo.append(g); kid.append(np.nan if k is None else k); pop.append(np.nan if t is None else t); boro.append(p['geoid'][:5])
geo=np.array(geo); kid=np.array(kid,float); pop=np.array(pop,float); boro=np.array(boro); ok=(kid>=0)&(pop>=300)&(kid<pop); share=np.full(len(geo),np.nan)
for b in set(boro):
    m=ok&(boro==b); r=kid[m].sum()/pop[m].sum(); share[m]=(kid[m]+400*r)/(pop[m]+400); print(b,m.sum(),'tracts, under 5:',round(r*100,1),'%')
c=sh.get_coordinates(sh.centroid(geo)); d,i=cKDTree(c[ok]).query(c[~ok],k=3); share[~ok]=share[ok][i].mean(1)
gx,gy=np.meshgrid((np.arange(N)+.5)*S,(np.arange(N)+.5)*S); pt=sh.points(gx.ravel(),gy.ravel()); q=share[sh.STRtree(geo).nearest(pt)]
v=np.clip(np.rint(q*1000),0,220).astype(int); s=''.join(chr(35+x) for x in v) # thousandths
e=np.sort(share[ok]); print('tracts with a count',ok.sum(),'filled',(~ok).sum(),'range %',np.round(e[[0,len(e)//10,len(e)//2,len(e)*9//10,-1]]*100,1)); j=np.argsort(-share)[:4]; print('most',[(F[a]['properties']['geoid'],round(share[a]*100,1)) for a in j])
# ---- dogs
DK,DOGS=.28,500000; Z=json.load(open('raw/dogs/zcta.json')); lic={}; bad=0
for a in json.load(open('raw/dogs/zip.json')): lic[a.get('zipcode','')]=int(a['count'])
total=sum(lic.values()); zg=[]; zr=[]; got=0
for z in Z:
    pop_=float(z.get('pop_est') or 0); n=sum(lic.get(k.strip(),0) for k in {*(z.get('zcta') or '').split(','),z['modzcta']})
    if z['modzcta']=='99999' or pop_<2000: continue
    got+=n; zg.append(sh.transform(sh.geometry.shape(z['the_geom']),planim.model)); zr.append((n,pop_))
zr=np.array(zr); city=zr[:,0].sum()/zr[:,1].sum(); rate=(zr[:,0]+3000*city)/(zr[:,1]+3000)/zr[:,0].sum()*DOGS # dogs per resident
w=np.clip(np.rint(rate[sh.STRtree(np.array(zg)).nearest(pt)]*1000),0,220).astype(int); dq=''.join(chr(35+x) for x in w)
o=np.argsort(-rate); name=[z['modzcta'] for z in Z if z['modzcta']!='99999' and float(z.get('pop_est') or 0)>=2000]; print('licenses',total,'in a mapped ZIP area',got,'areas',len(zg),'most',[(name[k],round(rate[k],3)) for k in o[:5]],'fewest',[(name[k],round(rate[k],3)) for k in o[-4:]])
SMALL='yorkshire shih chihuahua maltese pomeranian havanese toy maltipoo dachshund bichon pug jack miniature morkie cavapoo papillon pekingese boston terrier,'.split(); BIG='labrador golden shepherd pit husky rottweiler doberman boxer goldendoodle bernese mastiff dane labradoodle american staffordshire'.split(); c=[0,0,0]
for b in json.load(open('raw/dogs/breed.json')):
    t=b['breedname'].lower()
    if t=='unknown': continue
    c[2 if any(k in t for k in BIG) else 0 if any(k in t for k in SMALL) or t=='terrier mix' else 1]+=int(b['count'])
mix=[round(x/sum(c),2) for x in c]; print('small, medium, large',mix)
open('site/walkwith.bin','wb').write(gzip.compress(json.dumps(dict(s=S,n=N,kids=dict(k=K,q=s),dogs=dict(k=DK,q=dq,mix=mix)),ensure_ascii=False,separators=(',',':')).encode(),9,mtime=0))
