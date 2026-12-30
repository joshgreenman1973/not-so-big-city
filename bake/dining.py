"""Outdoor dining in the street, set against the surveyed curb. The city's list gives an address, so streetlife.py used to judge the distance from the curb by the
parked cars nearby, which put some platforms in a bike lane or a driving lane. This finds the curb in front of each address, outside any protected bike lane, and slides along
the block to a spot clear of corners, hydrants, bus stops, bike docks and moving traffic. Writes bake/diningspots.json, which streetlife.py reads; the weekly refresh has no
curb survey, so an address licensed since then keeps the older guess until this runs again.  python bake/dining.py, then python bake/streetlife.py"""
import sys, glob, gzip, json, pickle, csv, collections; sys.path.insert(0, 'bake')
import numpy as np, shapely as sh, planim
from scipy.spatial import cKDTree
from doors import door, C, DX, DY, RT, SIDE
F = [json.loads(gzip.open(f).read()) for f in sorted(glob.glob('site/roads/*_*.bin'))]
def field(*ks): return np.concatenate([np.array(d.get(k, []), float).reshape(-1, 4) for d in F for k in ks]) * [.1, .1, .1, .001]
k, w = pickle.load(open('work/pl_sidewalk.pkl', 'rb'))[:2]; poly = sh.get_parts(sh.from_wkb(w[k == 5])); rim = sh.get_exterior_ring(poly); tree = sh.STRtree(rim)
k, w = pickle.load(open('work/pl_roadbed.pkl', 'rb'))[:2]; bed = sh.from_wkb(w); road = sh.STRtree(bed); cross = sh.STRtree(bed[k == 10])
lanes = []; bikes = []; reach = []; rides = []
for d in F:
    for r in d['paths']:
        if not r[2]: continue
        q = np.array(r[13 + r[12] * 6:], float).reshape(-1, 3)[:, :2] * .1; v = np.gradient(q, axis=0); v /= np.maximum(.01, np.hypot(*v.T))[:, None]; n = np.c_[v[:, 1], -v[:, 0]]
        if r[2] < 3: lanes += [sh.linestrings(q + n * (r[4] + r[5] * j) / 100) for j in range(r[3])]
        kind = r[8] // 10 % 10
        if r[8] % 10 and r[2] < 3: rides.append(sh.linestrings(q + n * r[9] / 100))
        if r[8] % 10 == 2 and kind: bikes.append(sh.linestrings(q + n * r[9] / 100)); reach.append((.8 if kind < 3 else .7) + (.86 if kind < 5 else 0))
lanes = np.array(lanes); rides = np.array(rides); RD = sh.STRtree(rides); bikes = np.array(bikes); LT = sh.STRtree(lanes); BT = sh.STRtree(bikes); hyd = cKDTree(field('hydrants')[:, :2]); bus = cKDTree(field('stops')[:, :2]); dock = cKDTree(field('docks')[:, :2])
D = [d for d in csv.DictReader(open('raw/places/dining.csv')) if d['license_status'] == 'Issued' and d['license_type'] == 'Roadway' and d['latitude'] and d['borough']]
XY = planim.model(np.array([(d['longitude'], d['latitude']) for d in D], float)); I = door(XY, k=30, far=55); out = {}; N = collections.Counter(); placed = np.zeros((0, 2)); gaps = []
def spot(e, L, s, sg):
    g = lambda v: sh.get_coordinates(sh.line_interpolate_point(e, np.mod(v, L))); c = g(np.array([s - 3, s, s + 3])); t = c[2] - c[0]; l = np.hypot(*t); a = np.array([-t[1], t[0]]) / max(l, .1) * sg; return c, a, l
for p, i in zip(XY, I):
    key = f'{round(p[0])},{round(p[1])}'
    if key in out: continue
    out[key] = 0
    if i < 0: N['no street'] += 1; continue
    n = RT[i] * (1 if (p - C[i]) @ RT[i] > 0 else -1); u = np.array([DX[i], DY[i]]); o = C[i] + u * ((p - C[i]) @ u); ray = sh.linestrings([o + n * 1.5, o + n * 16]); J = tree.query(ray, predicate='intersects')
    if not len(J): N['no curb'] += 1; continue
    j = J[np.argmin(sh.distance(sh.points(o), sh.intersection(rim[J], ray)))]; e = rim[j]; L = e.length; pt = sh.get_coordinates(sh.shortest_line(sh.points(o), sh.intersection(e, ray)))[1]; s0 = sh.line_locate_point(e, sh.points(pt)); best = None
    c, a, l = spot(e, L, s0, 1); sg = 1 if a @ n > 0 else -1
    for d in sorted(np.arange(-24, 24.1, 1.), key=abs):
        c, a, l = spot(e, L, s0 + d, sg)
        if l < 5.9 or a @ n < .9: continue
        seg = sh.linestrings([c[1], c[1] - a * 6.5]); off = max([float(sh.distance(sh.points(c[1]), sh.intersection(bikes[b], seg))) + reach[b] for b in BT.query(seg, predicate='intersects')], default=0.)
        # as deep as the city's 8-foot limit where there's room, and shallower where a bike lane runs close to the curb
        for deep in (2.2, 1.6):
            m = c[1] - a * (.15 + deep / 2 + off); t = np.array([-a[1], a[0]]); box = sh.polygons([m + a * x + t * y for x, y in ((-deep / 2, -3), (deep / 2 - .1, -3), (deep / 2 - .1, 3), (-deep / 2, 3))])
            free = not len(RD.query(box, predicate='dwithin', distance=.38))
            if free: break
        if not free: N['tried a spot in a bike’s way'] += 1; continue
        if len(cross.query(sh.buffer(box, 5), predicate='intersects')) or not len(road.query(sh.points(m), predicate='within')) or hyd.query(c[1])[0] < 6 or bus.query(m)[0] < 14 or dock.query(m)[0] < 4.6 or (len(placed) and np.hypot(*(placed - m).T).min() < 6.6): continue
        near = LT.query(box, predicate='dwithin', distance=3); gap = float(sh.distance(lanes[near], box).min()) if len(near) else 3.
        if gap < 1.3: N['tried a spot too near traffic'] += 1; continue
        best = m, a, d, gap, off, deep; break
    if not best: N['no spot'] += 1; continue
    m, a, d, gap, off, deep = best; placed = np.r_[placed, [m]]; out[key] = [round(float(m[0]), 1), round(float(m[1]), 1), round(float(np.arctan2(a[1], a[0])), 3), deep]; N['narrow'] += deep < 2; N['placed'] += 1; N['slid'] += d != 0; N['beyond a bike lane'] += off > 0; gaps.append(gap)
print(len(out), 'addresses', dict(N), 'from a lane’s middle, meters', np.percentile(gaps, [0, 5, 50]).round(2)); json.dump(out, open('bake/diningspots.json', 'w'), separators=(',', ':'))
