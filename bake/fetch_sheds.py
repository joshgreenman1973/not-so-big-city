"""Current sidewalk shed permits, from the public file behind the sidewalk shed map, into raw/sheds/.
That map builds its list from the Department of Buildings' DOB NOW approved permits (NYC Open Data rbx6-tga4)."""
import json,os,urllib.request
U='https://joshgreenman1973.github.io/nyc-sidewalk-sheds/data/sheds.json'
os.makedirs('raw/sheds',exist_ok=True)
b=urllib.request.urlopen(urllib.request.Request(U,headers={'User-Agent':'city-model/1.0'}),timeout=60).read()
d=json.loads(b); n=len(d if isinstance(d,list) else d.get('sheds') or d.get('buildings') or d.get('rows') or [])
if n<3000: raise SystemExit(f'only {n} buildings with sheds in the file; expected about 6,000. Nothing saved.')
open('raw/sheds/sheds.json','wb').write(b); print(n,'buildings with an active shed permit')
