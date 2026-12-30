"""Take storefronts off drawn landmarks whose fronts have no shop windows: the Brooklyn Academy of Music's cinema, cafe and theater are behind its own doors, and two shops recorded there are across Ashland Place. Run after shops.py."""
import gzip,json
for f,B in {'site/shops/47-42.bin':{3059185}}.items():
    o=json.loads(gzip.open(f).read()); n=len(o['b']); k=[j for j,b in enumerate(o['b']) if b not in B]
    o={a:[v[j] for j in k] if isinstance(v,list) and len(v)==n else v for a,v in o.items()}; open(f,'wb').write(gzip.compress(json.dumps(o,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0)); print(f,'taken off',n-len(k))
