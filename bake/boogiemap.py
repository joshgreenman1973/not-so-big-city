"""Names, water and parks for the painting view -> site/boogiemap.bin. Street names in the order of boogie.bin (run boogie.py first); water from the model's own water grid;
parks from the Parks Department's properties file (d/enfh-gkve); neighborhoods from City Planning (d/9nt8-h7nd). A 16 m grid: 0 land, 1 water, 2 park, 3 outside the city."""
import sys; sys.path.insert(0,'bake'); import json,gzip,re,numpy as np,shapely as sh,planim,tiles
from shapely.geometry import shape
from rasterio.features import rasterize
from affine import Affine
N=3000; C=16.; T=Affine(C,0,0,0,C,0); names=json.load(open('work/boogie_names.json')); U=sorted(set(names)); ix={n:i for i,n in enumerate(U)}
W=np.load('work/wat4.npy',mmap_mode='r')[:12000,:12000].reshape(N,4,N,4).mean((1,3))>.5
mod=lambda g:sh.transform(g,planim.model); P=[]; L=[]
for f in json.load(open('raw/boogie/parks.json'))['features']:
    p=f['properties']; ac=float(p.get('acres') or 0)
    if not f['geometry'] or ac<1 or p.get('typecategory') in ('Parkway','Strip','Lot','Undeveloped','Mall','Operations','Building','Buildings/Institutions','Cemetery'): continue
    g=mod(sh.make_valid(shape(f['geometry']))); P.append(g)
    if ac>38: c=sh.maximum_inscribed_circle(g,tolerance=20); c=c.coords[0]; L.append([p['signname'].strip(),round(c[0]),round(c[1]),'p',round(ac)])
city=tiles.CITYP; m=rasterize([(sh.transform(city,lambda a:a),1)],(N,N),transform=T,fill=0,dtype='u1'); k=rasterize([(g,1) for g in P],(N,N),transform=T,fill=0,dtype='u1'); M=np.where(W,1,np.where(m==0,3,np.where(k>0,2,0))).astype('u1')
for f in json.load(open('raw/boogie/nta.json'))['features']:
    p=f['properties']
    if p.get('ntatype')!='0': continue
    g=mod(sh.make_valid(shape(f['geometry']))); c=sh.maximum_inscribed_circle(g,tolerance=30).coords[0]; n=re.sub(r' \((North|South|East|West|Central)\)',r' \1',p['ntaname']); n=re.sub(r'\(.*?\)','',n).strip(); L.append([n.split('-')[0] if len(n)>24 else n.replace('-','–'),round(c[0]),round(c[1]),'n',round(g.area/1e4)])
def add(k,q): 
    for n,lon,lat in q: x,y=planim.model(np.array([[lon,lat]]))[0]; L.append([n,round(x),round(y),k,0])
add('w',[('Hudson River',-74.0125,40.753),('Hudson River',-73.975,40.808),('East River',-73.968,40.7365),('East River',-73.985,40.7055),('Harlem River',-73.932,40.8155),('Upper Bay',-74.035,40.665),('Lower Bay',-74.07,40.555),('Jamaica Bay',-73.845,40.612),('Long Island Sound',-73.78,40.845),('Flushing Bay',-73.858,40.773),('East River',-73.87,40.803),('Atlantic Ocean',-73.93,40.56),('Newtown Creek',-73.945,40.7365)])
add('b',[('Manhattan',-73.972,40.778),('Brooklyn',-73.95,40.65),('Queens',-73.82,40.71),('The Bronx',-73.875,40.85),('Staten Island',-74.15,40.58)])
add('l',[('Empire State Building',-73.98566,40.74844),('Chrysler Building',-73.97527,40.75162),('Grand Central',-73.97723,40.75273),('Rockefeller Center',-73.97935,40.75896),('World Trade Center',-74.01338,40.71301),('United Nations',-73.96802,40.74895),('Madison Square Garden',-73.99347,40.75050),('Times Square',-73.98645,40.75630),('Port Authority',-73.99105,40.75690),('Hudson Yards',-74.00085,40.75385),('Lincoln Center',-73.98407,40.77285),('The Met',-73.96324,40.77944),('MoMA',-73.97762,40.76146),('Natural History Museum',-73.97415,40.78132),('Guggenheim',-73.95896,40.78298),('Public Library',-73.98225,40.75318),('Flatiron',-73.98969,40.74110),('Woolworth Building',-74.00825,40.71241),('Stock Exchange',-74.01125,40.70690),('City Hall',-74.00594,40.71274),('Apollo Theater',-73.95007,40.81001),('Yankee Stadium',-73.92645,40.82964),('Citi Field',-73.84579,40.75709),('Barclays Center',-73.97542,40.68265),('Brooklyn Museum',-73.96363,40.67120),('Brooklyn Tower',-73.98235,40.69085),('Javits Center',-74.00240,40.75725),('Carnegie Hall',-73.97990,40.76513),('Citigroup Center',-73.97030,40.75850),('Queens Museum',-73.84672,40.74580)])
L.sort(key=lambda l:-l[4]); h=json.dumps(dict(n=N,c=C,names=U,labels=L),ensure_ascii=False,separators=(',',':')).encode(); h=h.replace(b"'",'’'.encode()); raw=len(h).to_bytes(4,'little')+h+np.array([ix[n] for n in names],'<u2').tobytes()+M.tobytes(); z=gzip.compress(raw,9,mtime=0); open('site/boogiemap.bin','wb').write(z); print(len(U),'names',len(names),'lines',len(L),'labels',np.bincount(M.ravel())/M.size,len(z)//1024,'KB'); print([l for l in L if l[3]=='p'][:12],[l[0] for l in L if l[3]=='n'][:20])
