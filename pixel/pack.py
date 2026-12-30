"""Build the self-contained pixel city, including its maps and original font."""
from pathlib import Path
import base64, gzip, json

src = Path('pixel')
def read(name):
    return (src / name).read_text(encoding='utf-8')

places = json.loads(read('places.json'))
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
    data[key] = dict(d, **place)
html = read('index.html')
parts = dict(FONT=base64.b64encode((src/'dots.ttf').read_bytes()).decode(),
             ART=read('art.js'), TOWER=read('tower.js'), GAME=read('game.js'),
             RIDES=Path('site/coney.js').read_text().replace('export function','function')+'const MIDWAY=(()=>{'+Path('site/midway.js').read_text().replace('export ','')+';return {COASTERS,RIDES,KARTS,GOLF,STANDS,FRONTS,smooth,course,motor,rideGuide,visitors}})();\n'+read('midway.js'),
             CONEY=read('coney.js'), TOP=read('top.js'), DETAILS=read('details.js'), WALK=read('walk.js'), UI=read('ui.js'),
             DATA=json.dumps(data, separators=(',',':'), ensure_ascii=False).replace('</','<\\/'))
for k,v in parts.items():
    assert html.count('@'+k+'@') == 1
    html = html.replace('@'+k+'@', v)
for out in ('outputs/not-so-big-city-16-bit.html','site/16-bit/index.html'):
    p=Path(out)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(html,encoding='utf-8')
print(len(data), 'neighborhoods,', len(html.encode())//1024, 'KB')
