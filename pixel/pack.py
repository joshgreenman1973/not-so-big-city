"""Build the pixel city. The site loads one neighborhood at a time; the copy in outputs/ carries them all."""
from pathlib import Path
import math, base64, gzip, hashlib, json, os

src = Path('pixel')
def read(name):
    return (src / name).read_text(encoding='utf-8')

places = {k: v for k, v in json.loads(read('places.json')).items() if 'draft' not in v or os.environ.get('DRAFTS')}
with gzip.open('site/sub.bin') as f:
    stations = json.loads(f.read(int.from_bytes(f.read(4), 'little')))['stations']
data = {}
statues = json.loads(Path('site/statues.json').read_text())
def around(place):
    # The city's statues that stand on these blocks, on the neighborhood's own grid.
    cx, cy, W, H, a = place['grid']; a = math.radians(a); out = []
    for i, r in enumerate(statues['rows']):
        dx, dy = r[0]/10-cx, r[1]/10-cy
        x, y = W/2+place.get('offset', 0)+dx*math.cos(a)+dy*math.sin(a), H/2+dy*math.cos(a)-dx*math.sin(a)
        if 2 < x < W-2 and 2 < y < H-2:
            out.append([round(x, 1), round(y, 1), r[4], r[5]/100, r[14], '. '.join(str(v) for v in (r[16], r[17]) if v and str(v) != '0') or 'Statue or marker', statues['views'][i]])
    return out
def under_bridge(d):
    # The survey counts the Manhattan Bridge's deck as road. Below it are water, plazas and the streets that pass under.
    W, H, S = d['W'], d['H'], d['RES']; g = []
    for v, n in zip(d['ground'][::2], d['ground'][1::2]): g += [v]*n
    L = [(165, 436), (206.5, 350), (302.7, 150.8), (413.7, -78.8)]
    def far(x, y, a, b):
        dx, dy = b[0]-a[0], b[1]-a[1]; t = max(0, min(1, ((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy or 1)))
        return math.hypot(a[0]+dx*t-x, a[1]+dy*t-y)
    roads = [((p['p'][i-2], p['p'][i-1]), (p['p'][i], p['p'][i+1])) for p in d['paths'] for i in range(2, len(p['p']), 2)]
    roads = [r for r in roads if min(far(*q, L[i-1], L[i]) for q in r for i in (1, 2, 3)) < 90]
    new = {}
    for j in range(H):
        for i in range(W):
            x, y = i+.5, j+.5
            if min(far(x, y, L[k-1], L[k]) for k in (1, 2, 3)) < 27 and min(far(x, y, *r) for r in roads) > 6.5:
                for v in range(S):
                    for u in range(S):
                        k = (j*S+v)*W*S+i*S+u
                        if g[k] == 1 or y > 330: g[k] = 7 if y > 326 else 2
    out = []
    for v in g:
        if out and out[-2] == v: out[-1] += 1
        else: out += [v, 1]
    d['ground'] = out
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
    if key == 'dumbo': under_bridge(d)
    data[key] = dict(d, stat=around(place), **place)
html = read('index.html')
parts = dict(FONT=base64.b64encode((src/'dots.ttf').read_bytes()).decode(),
             ART=read('art.js'), TOWER=read('tower.js'), GAME=read('game.js'),
             RIDES=Path('site/coney.js').read_text().replace('export function','function')+'const MIDWAY=(()=>{'+Path('site/midway.js').read_text().replace('export ','')+';return {COASTERS,RIDES,KARTS,GOLF,STANDS,FRONTS,smooth,course,motor,rideGuide,visitors}})();\n'+read('midway.js'),
             CONEY=read('coney.js'), TOP=read('top.js'), DETAILS=read('details.js')+'\n'+read('marks.js'), LOCAL=read('local.js'), WALK=read('walk.js'), UI=read('ui.js'),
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
