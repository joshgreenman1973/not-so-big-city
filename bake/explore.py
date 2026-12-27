"""Build the viewer's local search index and overview map after tiles.py."""
from collections import defaultdict
import gzip
import json
from pathlib import Path
import pickle
import re

import numpy as np
import pandas as pd
import shapely
from rasterio.features import rasterize, shapes
from affine import Affine

def locator():
    # Same 48 km grid as the viewer. Vectorize at 80 m to keep the inset light.
    city = shapely.from_wkb(Path('work/city.wkb').read_bytes())
    tr = Affine(80, 0, -40, 0, 80, -40)
    land = rasterize([(city, 1)], (601, 601), transform=tr, dtype="uint8")
    land[np.load('work/wat4.npy', mmap_mode='r')[::20, ::20]] = 0
    paths = []
    for obj, value in shapes(land, mask=land, transform=tr):
        poly = shapely.from_geojson(json.dumps(obj))
        if poly.area < 85000:
            continue
        for ring in shapely.get_rings(poly.simplify(82)):
            paths.append('M' + ' '.join(f'{x:.0f},{48000-y:.0f}' for x,y in ring.coords) + 'Z')
    Path('site/city.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48000 48000">'
        '<path fill="#89949b" fill-rule="evenodd" d="' + ''.join(paths) + '"/></svg>\n')

def index():
    a = pd.read_pickle('work/attrs.pkl')
    # Centre on the same footprint centroid used to assign the building to a tile.
    centers = shapely.centroid(shapely.from_wkb(np.load('work/fp_model.npy', allow_pickle=True)))
    xy = np.rint(shapely.get_coordinates(centers)).astype(int)
    assert len(xy) == len(a)
    # buildings newer.py renamed, added or took out
    fix = Path('work/newer/fix.pkl')
    new = pickle.loads(fix.read_bytes()) if fix.exists() else dict(names={}, extra=[], gone=[], fix={}, attr={})
    a['height_roof'] = a.height_roof.astype(float)
    for i, name in new['names'].items():
        if name != a.lname[i] and name != a.name[i]:
            a.at[i, 'name' if pd.isna(a.name[i]) else 'lname'] = name
    for i, o in new['fix'].items():
        a.at[i, 'height_roof'] = o['h'] / .3048
    for i, o in new['attr'].items():
        if 1 in o['det']:
            a.at[i, 'lname'] = o['det'][1]
    a['main'] = a.main.astype(bool)
    gone = np.zeros(len(a), bool)
    gone[new['gone']] = True
    more = pd.DataFrame([dict(addr=' '.join(str(e['addr']).split()), lname='', name=e['name'] or '', main=e['bin'] < 6e6, bin=e['bin'], height_roof=e['h'] / .3048) for e in new['extra']])
    xy = np.r_[xy[~gone], np.rint([[e['g'].centroid.x, e['g'].centroid.y] for e in new['extra']]).astype(int).reshape(-1, 2)]
    a = pd.concat([a[~gone][['addr', 'lname', 'name', 'main', 'bin', 'height_roof']], more], ignore_index=True)
    output = Path('site/search')
    output.mkdir(exist_ok=True)
    shards = defaultdict(list)
    for (x, y), (addr, landmark, name, main, number, height) in zip(xy,
            a[['addr','lname','name','main','bin','height_roof']].fillna(
                {'addr':'', 'lname':'','name':'','height_roof':0}).itertuples(index=False, name=None)):
        coords = [int(x), int(y), int(number), round(height)]
        for label in sorted({landmark, name} - {''}):
            shards['names'].append([label, *coords, addr])
        if main and addr:
            match = re.match(r'^(\d+)', addr)
            if match:
                shards[str(int(match[1]) % 100)].append([addr, *coords])
    for key, rows in shards.items():
        data = json.dumps(sorted(rows), separators=(',',':')).encode()
        (output / (key + '.bin')).write_bytes(gzip.compress(data, compresslevel=9, mtime=0))
    print(len(shards['names']), 'names,', sum(map(len,shards.values()))-len(shards['names']), 'lot addresses')

if __name__ == '__main__':
    locator()
    index()
