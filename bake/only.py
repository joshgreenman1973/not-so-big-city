"""Build the optional Show only index after tiles, about and far. No changes to the 3D tiles.
One ushort per building in draw order. The low five bits are place and residential
categories, the next eight are recorded stories rounded up for strict integer
cutoffs, and bit 13 marks a house of worship. Cemeteries come from raw/cemeteries/,
the files behind the author's cemetery map (nyc-cemeteries/data). Bit 14 marks a building in
a historic district, from raw/historic/districts.json (nyc-historic-districts).
"""
import gzip, json, pickle, re
from pathlib import Path
import numpy as np
import pandas as pd
import shapely as sh
from rasterio.features import rasterize
from affine import Affine

def read(path):
    with open(path, 'rb') as f:
        return pickle.load(f)

def unpack(data):
    buf = gzip.decompress(data)
    n = int.from_bytes(buf[:4], 'little')
    schema = json.loads(buf[4:n+4])['s']
    def get(key):
        if key not in schema:
            return np.empty(0, int)
        start, length, dtype, stride = schema[key]
        if dtype != 'd':
            return np.frombuffer(buf, dtype, length, n + 4 + start)
        lo, hi = np.frombuffer(buf, 'B', length*2, n + 4 + start).reshape(2, -1)
        z = lo.astype(int) + hi.astype(int)*256
        return np.cumsum(((z >> 1) ^ -(z & 1)).reshape(-1,stride), axis=0).astype('int16').ravel()
    return get

def model_shape(g):
    import sys; sys.path.insert(0,'bake')
    from planim import model
    return sh.transform(sh.make_valid(sh.from_geojson(json.dumps(g))), lambda c: np.asarray(model(np.asarray(c))))

def districts():
    d = json.load(open('raw/historic/districts.json'))
    shapes, rows = [], []
    for f in d['features']:
        p, g = f['properties'], model_shape(f['geometry'])
        name = re.sub(r' Historic District\b','',p['name']).replace("'",'’').replace('Colony- ','Colony–').replace(' - ','–')
        c = g.representative_point()
        shapes.append(g)
        rows.append([round(c.x),round(c.y),name,int(p['date'][:4]),round(g.area/4046.86,1),p['boro']])
    json.dump(dict(n=len(rows),ext=d['meta']['extensions'],retrieved=d['meta']['retrieved'],last=max(f['properties']['date'] for f in d['features']),acres=sh.unary_union(shapes).area/4046.86),open('work/historic.json','w'))
    return shapes, sorted(rows,key=lambda r:-r[4])

def buildings(man, dots, historic):
    import collections
    a = pd.read_pickle('work/attrs.pkl')
    fix = read('work/newer/fix.pkl')
    extra = fix['extra']
    ids = np.r_[a.bin.values, [e['bin'] for e in extra]].astype(int)
    flags = collections.defaultdict(int)
    for _, kind, _, _, _, bin_, *_ in json.load(gzip.open('site/search/places.bin')):
        if bin_ and bin_ % 1000000:
            flags[bin_] |= {'s':1, 'l':2, 'h':4, 'w':8192}.get(kind,0)
    tags = np.fromiter((flags.get(b,0) for b in ids),np.uint16)
    # A lot's dwelling count and class do not make a detached garage a home.
    houses = a.main & (a.feature_code != 5110) & a.cls.fillna('').str.startswith('A')
    residential = a.main & (a.feature_code != 5110) & (a.units.gt(0) | houses)
    tags[:len(a)] |= (residential.to_numpy(dtype='H')*8 | houses.to_numpy(dtype='H')*16)
    tags[len(a):] |= np.array([8 if (e.get('du') or 0)>0 else 0 for e in extra],dtype='H')
    # A building belongs to a district if a point well inside its outline does.
    fp = np.load('work/fp_model.npy',allow_pickle=True)
    pts = np.r_[sh.point_on_surface(sh.make_valid(sh.from_wkb(fp))), sh.point_on_surface([e['g'] for e in extra])]
    inside = np.zeros(len(ids),bool)
    inside[np.unique(sh.STRtree(pts).query(historic,predicate='contains')[1])] = True
    inside[:len(a)] &= (a.feature_code != 5110).to_numpy()
    tags |= inside.astype('H')*16384
    floors = np.r_[a.floors.fillna(0).values, [e.get('fl') or 0 for e in extra]]
    # Reject the 342.87-story value on a 60-foot building (BIN 3428738).
    floors[(floors>150) | (floors<0)] = 0
    tags |= np.ceil(np.round(floors,1)).astype('H') << 5
    # Match the close view by BIN. Check floor counts against the packed tile,
    # which also has buildings from newer permits.
    lookup = {int(i):int(t)&24607 for i,t in zip(ids,tags) if i%1000000 and t&24607}
    for k in man['tiles']:
        g = unpack(Path('site/t/'+k+'.bin').read_bytes())
        bins = g('bin')
        if not bins.size: continue
        fl = (g('fl').astype(int) & 65535)
        fl[fl>1500] = 0
        t = np.fromiter((lookup.get(b,0) for b in bins),np.uint16)
        t[g('fc')==1] = 0
        t |= np.minimum((fl+9)//10,255).astype('H') << 5
        yield k, t

    # The overview has no BINs. Tiered meshes follow far.pkl in block order.
    # Match the size-sorted small boxes by the exact encoded position of their centre.
    tiles = np.load('work/btile.npy')
    tiles = np.r_[tiles, [[int(e['g'].centroid.x//500),int(e['g'].centroid.y//500)] for e in extra]]
    rows = collections.defaultdict(list)
    gone = set(read('work/pools.pkl')['gone'])
    for i,base,top,ev,err,big in read('work/far.pkl'):
        if i in gone: continue
        x,y = tiles[i]
        rows[x//4,y//4].append((i,bool(big),round(base*20)))
    # At borough scale many civic buildings are smaller than one screen
    # pixel. A selectable centre point keeps them visible from that far out.
    want = np.flatnonzero(((tags & 8199)>0) | ((tags >> 5 & 255)>20))
    for i in want:
        if i in gone or not ids[i]: continue
        shape = sh.from_wkb(fp[i]) if i<len(fp) else extra[i-len(fp)]['g']
        if shape.is_empty: continue
        c = shape.representative_point()
        dots.append([round(c.x),round(c.y),int(tags[i]),int(ids[i])])
    city = Path('site/city0.bin').read_bytes()
    for x,y,o,size,small,*_ in man['blocks']:
        g = unpack(city[o:o+size])
        big = [(i,z) for i,b,z in rows[x,y] if b]
        assert np.array_equal(g('base'), [z for _,z in big]), (x,y,'tier order')
        if big: yield f'{x}_{y}', tags[[i for i,z in big]]
        sm = [(i,z) for i,b,z in rows[x,y] if not b]
        if not sm: continue
        polys = [fp[i] if i<len(fp) else extra[i-len(fp)]['g'].wkb for i,_ in sm]
        cent = sh.centroid(sh.oriented_envelope(sh.from_wkb(polys)))
        xy = np.rint((np.c_[sh.get_x(cent), sh.get_y(cent)]-[x*2000+1000,y*2000+1000])*20).astype(int)
        grid = {(u,v,z):i for (u,v),(i,z) in zip(xy,sm)}
        for level in range(2 if small else 1):
            q = g if not level else unpack(Path(f'site/far/{x}_{y}.bin').read_bytes())
            indices = [grid[u,v,z] for (u,v),z in zip(q('bx').reshape(-1,2),q('bb'))]
            if indices: yield f'{x}_{y}:{level}', tags[indices]

def cemeteries():
    # Burial grounds that still exist. OpenStreetMap outlines first, then
    # Elizabeth D. Meade's footprints for the ones it leaves out.
    import sys; sys.path.insert(0,'bake')
    from planim import model
    to = lambda g: sh.transform(g, lambda c: np.asarray(model(np.asarray(c))))
    feet = {}
    for f in json.load(open('raw/cemeteries/meade_webmap.json'))['operationalLayers'][0]['featureCollection']['layers'][0]['featureSet']['features']:
        r = 20037508.342789244
        rings = [sh.Polygon([(x/r*180, np.degrees(2*np.arctan(np.exp(y/r*np.pi))-np.pi/2)) for x,y,*_ in q]) for q in f['geometry']['rings'] if len(q)>3]
        if rings: feet[f['attributes']['id']] = sh.unary_union([sh.make_valid(q) for q in rings])
    shapes, rows, how = [], [], {'osm':0,'meade':0,'point':0}
    for f in json.load(open('raw/cemeteries/cemeteries.geojson'))['features']:
        p = f['properties']
        if p['status'] not in ('Active','Preserved'): continue
        g = sh.make_valid(sh.from_geojson(json.dumps(f['geometry']))); kind = 'osm'
        if g.geom_type=='Point':
            kind = 'meade' if p.get('meade_id') in feet else 'point'
            g = feet.get(p.get('meade_id'),g)
        g = to(g); how[kind] += 1
        if kind!='point': shapes.append(g)
        c = g.representative_point()
        rows.append([round(c.x),round(c.y),re.sub(r'\s*\(.*|,? Location \d+.*','',p['name']).strip(),p.get('founded') or 0,round(g.area/4046.86,2)])
    print('Cemeteries',len(rows),how,'acres',round(sum(r[4] for r in rows)))
    json.dump(dict(n=len(rows),**how),open('work/cemeteries.json','w'))
    return shapes, sorted(rows,key=lambda r:-r[4])

def ground(cems, historic):
    # A single bit per cell for parkland and another to distinguish bridge
    # decks from rail viaducts. Use the actual deck geometry for rendering.
    parks = sh.from_wkb(read('work/pl_park.pkl')[1])
    d = pd.read_pickle('work/ln_transstruct.pkl')
    d = d[d.feat_code.isin([2300,2320,2330,2340,2350])].reset_index(drop=True)
    spans = d.name.fillna('').str.contains('bridge|brg|aqueduct',case=False)
    spans.loc[list(read('work/bridgepts.pkl'))] = True
    bridges = sh.from_wkb(d.wkb[spans].values)
    def mask(shapes):
        return rasterize(shapes, out_shape=(4096,4096),transform=Affine.scale(48000/4096),dtype='uint8',default_value=1)
    return mask(parks) | (mask(sh.buffer(bridges,10))<<1) | (mask(cems)<<2) | (mask(historic)<<3)

if __name__=='__main__':
    meta, arrays, offset = {}, [], 0
    dots = []
    areas, hist = districts()
    for key,t in buildings(json.load(open('site/manifest.json')), dots, areas):
        meta[key] = offset
        arrays.append(t)
        offset += len(t)
    meta['size'] = offset
    print(len(meta),offset,flush=True)
    near_end = next(v for k,v in meta.items() if '_' in k)
    meta['nearEnd'] = near_end
    meta['dots'] = dots
    shapes, meta['cems'] = cemeteries()
    meta['hist'] = hist
    all_tags = np.concatenate(arrays)
    for t in (all_tags[:near_end],all_tags[near_end:]):
        print('Schools, libraries, hospitals, housing, one family, worship, historic, over 30 stories:',
              *[int(((t&b)>0).sum()) for b in (1,2,4,8,16,8192,16384)],int(((t>>5&255)>30).sum()))
    header = json.dumps(meta,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    data = len(header).to_bytes(4,'little')+header+all_tags.astype('<u2').tobytes()+ground(shapes,areas).tobytes()
    print('bytes',Path('site/only.bin').write_bytes(gzip.compress(data,6,mtime=0)))
