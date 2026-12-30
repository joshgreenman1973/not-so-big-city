"""Checks site/data against itself and against the city's live files:  python bake/opendatacheck.py"""
import csv, gzip, io, json, os, random, subprocess, sys
R = list(csv.DictReader(io.TextIOWrapper(gzip.open('site/data/buildings.csv.gz'), 'utf8'))); info = json.load(open('site/data/info.json')); assert len(R) == info['buildings'] and list(R[0]) == info['fields']
assert len({r['footprint_id'] for r in R}) == len(R); B = {}; n = 0
for f in os.listdir('site/data/block'):
    d = json.load(open(f'site/data/block/{f}')); assert f == f"{d['block']}.json" and d['fields'] == info['fields']; n += len(d['buildings'])
    for r in d['buildings']: assert r[2] // 10000 == d['block']; B[r[1]] = r
assert n == len(R)
def same(a, b): return (a == '' and b is None) or a == str(b) or (a != '' and isinstance(b, (int, float)) and float(a) == b)
for r in R: assert all(same(x, y) for x, y in zip(r.values(), B[int(r['footprint_id'])])), r
X = {}
for f in os.listdir('site/data/bin'): X.update(json.load(open(f'site/data/bin/{f}')))
bad = [r['bin'] for r in R if int(r['bin']) % 1000000 and X[r['bin']] != int(r['bbl']) // 10000]; assert not bad, bad
assert all(40.45 < float(r['latitude']) < 40.95 and -74.3 < float(r['longitude']) < -73.65 for r in R); print(len(R), 'rows match', len(set(X.values())), 'block files')
random.seed(7); s = random.sample(R, 150); q = ','.join(r['footprint_id'] for r in s)
g = lambda u, *a: json.loads(subprocess.run(['curl', '-sG', '-A', 'city-model/1.0', u, *sum((['--data-urlencode', x] for x in a), [])], capture_output=True, text=True).stdout)
C = {c['doitt_id']: c for c in g('https://data.cityofnewyork.us/resource/5zhs-2jue.json', f'$where=doitt_id in({q})', '$select=doitt_id,bin,base_bbl,height_roof,construction_year,the_geom', '$limit=500')}
L = {str(int(float(c['bbl']))): c for c in g('https://data.cityofnewyork.us/resource/64uk-42ks.json', '$where=bbl in(' + ','.join(r['bbl'] for r in s) + ')', '$select=bbl,address,bldgclass,unitsres', '$limit=500')}
D = dict(found=0, bin=0, lot=0, height=0, year=0, inside=0, address=0, cls=0, homes=0, lots=0)
for r in s:
    c = C.get(r['footprint_id'])
    if c:
        D['found'] += 1; D['bin'] += c['bin'] == r['bin']; D['lot'] += c['base_bbl'] == r['base_bbl']; D['height'] += abs(float(c.get('height_roof') or 0) - float(r['roof_ft'] or 0)) < .06; D['year'] += (c.get('construction_year') or '') == r['year_built']
        P = [p for a in c['the_geom']['coordinates'] for b in a for p in b]; D['inside'] += min(p[0] for p in P) <= float(r['longitude']) <= max(p[0] for p in P) and min(p[1] for p in P) <= float(r['latitude']) <= max(p[1] for p in P)
    l = L.get(r['bbl'])
    if l: D['lots'] += 1; D['address'] += l.get('address', '') == r['address']; D['cls'] += l.get('bldgclass', '') == r['building_class']; D['homes'] += float(l.get('unitsres') or 0) == float(r['lot_homes'] or 0)
print('a random 150 against the city’s live files:', D)
