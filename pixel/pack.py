"""Build the pixel city. The site loads one neighborhood at a time; the copy in outputs/ carries them all."""
from pathlib import Path
import base64, gzip, hashlib, json, os

src = Path('pixel')
def read(name):
    return (src / name).read_text(encoding='utf-8')

places = {k: v for k, v in json.loads(read('places.json')).items() if 'draft' not in v or os.environ.get('DRAFTS')}
with gzip.open('site/sub.bin') as f:
    stations = json.loads(f.read(int.from_bytes(f.read(4), 'little')))['stations']
data = {}
for key, place in places.items():
    d = json.loads(read(key + '.json'))
    assert d['id'] == key and [d['W'], d['H'], d['ang']] == place['grid'][2:]
    if 'elevated' in place:
        # The model's stop is the centre of the train, not an entrance.
        station = next(s for s in stations if s[7] == place['elevated'])
        place['station'] = station[:5]
        if 'rise' in place:
            # The stop's height in the model is its mezzanine; the platform height is estimated.
            place['station'][3] = place['station'][4] + place['rise']
    data[key] = dict(d, **place)
html = read('index.html')
parts = dict(FONT=base64.b64encode((src/'dots.ttf').read_bytes()).decode(),
             ART=read('art.js'), TOWER=read('tower.js'), GAME=read('game.js'),
             RIDES=Path('site/coney.js').read_text().replace('export function','function')+'const MIDWAY=(()=>{'+Path('site/midway.js').read_text().replace('export ','')+';return {COASTERS,RIDES,KARTS,GOLF,STANDS,FRONTS,smooth,course,motor,rideGuide,visitors}})();\n'+read('midway.js'),
             CONEY=read('coney.js'), TOP=read('top.js'), DETAILS=read('details.js'), LOCAL=read('local.js'), WALK=read('walk.js'), UI=read('ui.js'),
             )
dump = lambda d: json.dumps(d, separators=(',',':'), ensure_ascii=False)
full = dump(data).replace('</','<\\/')
site = Path('site/16-bit'); site.mkdir(parents=True, exist_ok=True)
index = {}
for key, d in data.items():
    body = dump(d); (site/(key+'.json')).write_text(body, encoding='utf-8')
    index[key] = dict(name=d['name'], borough=d['borough'], v=hashlib.sha1(body.encode()).hexdigest()[:8])
for k,v in parts.items():
    assert html.count('@'+k+'@') == 1
    html = html.replace('@'+k+'@', v)
assert html.count('@DATA@') == 1
Path('outputs').mkdir(exist_ok=True)
Path('outputs/not-so-big-city-16-bit.html').write_text(html.replace('@DATA@', full), encoding='utf-8')
page = html.replace('@DATA@', dump(index))
(site/'index.html').write_text(page, encoding='utf-8')
print(len(data), 'neighborhoods, page', len(page.encode())//1024, 'KB, largest map', max(f.stat().st_size for f in site.glob('*.json'))//1024, 'KB')
