"""Citi Bike docks along the real curb, and no parked cars where they stand. Citi Bike publishes one point per station; traffic.py lays its docks out in a straight row
from that point, often down the middle of the parking lane or into a corner. This bends each row to the surveyed curb: in the parking lane where the point is in the road
and cars park on that side, on the sidewalk where they don't. The row slides along the block, as little as possible, to stay off corners, hydrants and bus stops.
Run after traffic.py and shelters.py, once: it reads the cars they leave.  python bake/docks.py [try]"""
import sys, glob, gzip, json, pickle, collections; sys.path.insert(0, 'bake')
import numpy as np, shapely as sh, pandas as pd
from scipy.spatial import cKDTree
from planim import model
from dem_check import at
GAP = .75; OFF = .5       # meters between docks, and from the curb to the middle of a dock
F = {f: json.loads(gzip.open(f).read()) for f in sorted(glob.glob('site/roads/*_*.bin'))}
def field(*ks): return np.concatenate([np.array(d.get(k, []), float).reshape(-1, 4) for d in F.values() for k in ks]) * [.1, .1, .1, .001]
k, w = pickle.load(open('work/pl_sidewalk.pkl', 'rb'))[:2]; poly = sh.get_parts(sh.from_wkb(w[k == 5])); rim = sh.get_exterior_ring(poly); tree = sh.STRtree(rim); walk = sh.STRtree(poly)
k, w = pickle.load(open('work/pl_roadbed.pkl', 'rb'))[:2]; bed = sh.from_wkb(w); road = sh.STRtree(bed); cross = sh.STRtree(bed[k == 10])
t = pd.DataFrame(json.load(open('raw/traffic/citibike.json'))['data']['stations']); t = t[t.lat.between(40.49, 40.93) & (t.capacity > 0)]; xy = model(t[['lon', 'lat']].to_numpy(float)); ok = np.isfinite(at(*xy.T)); xy = xy[ok]; cap = np.minimum(t.capacity.to_numpy()[ok], 60)
cars = field('curb'); CT = cKDTree(cars[:, :2]); hyd = cKDTree(field('hydrants')[:, :2]); bus = cKDTree(field('stops')[:, :2]); things = cKDTree(field('hydrants', 'links', 'links5', 'links5ad', 'phones', 'shelters', 'alarms', 'newsstands', 'fountains', 'stops', 'lamps', 'guess', 'meters')[:, :2])
within = lambda T, p: np.isin(np.arange(len(p)), T.query(sh.points(p), predicate='within')[0])
inroad = within(road, xy); near = tree.nearest(sh.points(xy)); far = sh.distance(rim[near], sh.points(xy)); C = collections.Counter(); out = []
old = field('docks')
# protected bike lanes as the page paints them: the middle of each, and how far its buffer reaches toward traffic
_l = []; _r = []
for d in F.values():
    for r in d['paths']:
        kind = r[8] // 10 % 10
        if r[2] and r[8] % 10 == 2 and kind:
            q = np.array(r[13 + r[12] * 6:], float).reshape(-1, 3)[:, :2] * .1; v = np.gradient(q, axis=0); v /= np.maximum(.01, np.hypot(*v.T))[:, None]; _l.append(sh.linestrings(q + np.c_[v[:, 1], -v[:, 0]] * r[9] / 100)); _r.append((.8 if kind < 3 else .7) + (.86 if kind < 5 else 0))
bikes = np.array(_l); reach_ = np.array(_r); BL = sh.STRtree(bikes)
offlane = lambda p: ~np.isin(np.arange(len(p)), BL.query(sh.points(p), predicate='dwithin', distance=1.)[0])
def beyond(c, a):
    """from the curb to the far side of a protected bike lane that runs along it, or 0"""
    m = len(c) // 2; seg = sh.linestrings([c[m], c[m] - a[m] * 6.5]); hit_ = [(sh.distance(sh.Point(c[m]), sh.intersection(bikes[j], seg)) + reach_[j]) for j in BL.query(seg, predicate='intersects')]; return max(hit_, default=0.)
def curb(e, L, s):
    """points on the curb at distances s, and the direction across it toward the sidewalk"""
    g = lambda v: sh.get_coordinates(sh.line_interpolate_point(e, np.mod(v, L))); c = g(s); d = g(s + 1) - g(s - 1); d /= np.maximum(.1, np.hypot(*d.T))[:, None]; return c, np.c_[-d[:, 1], d[:, 0]]
FP = np.load('work/fp_model.npy', allow_pickle=True); FP = sh.STRtree(sh.from_wkb(FP) if isinstance(FP[0], bytes) else FP); walls = lambda p: within(FP, p)
def parked(q, e, L, sg):
    """how far from this curb the nearest line of parked cars stands, or None"""
    I = CT.query_ball_point(xy[q], 45)
    if not I: return None
    v = cars[I, :2]; cc, aa = curb(e, L, sh.line_locate_point(e, sh.points(v))); m = v - cc; depth = -(m * aa).sum(1) * sg; depth = depth[(depth > .3) & (depth < 5.2) & (np.hypot(*m.T) - np.abs(depth) < .3)]
    if len(depth) < 2: return None
    out_ = depth[depth > 2.2]          # cars set off from the curb by a bike lane; the rest belong to a neighboring stretch
    return float(np.median(out_ if len(out_) >= .4 * len(depth) else depth[depth <= 2.2]))
def side(q, i):
    e = rim[i]; c, a = curb(e, e.length, np.array([sh.line_locate_point(e, sh.Point(xy[q]))])); return 1 if sh.contains_xy(poly[i], *(c + a * .5).T)[0] else -1
def search(n, s0, L, place, reach=30):
    """slide the row along the curb, a step at a time, until every dock fits, or keep the spot where most do"""
    best = None; base = (np.arange(n) - (n - 1) / 2) * GAP
    for d in sorted(np.arange(-reach, reach + .1, 1.5), key=abs):
        p, a, good = place(s0 + d + base); v = good.sum() - abs(d) * .12
        if best is None or v > best[0]: best = (v, p[good], a[good], d)
        if good.all(): break
    return best
for q in range(len(xy)):
    n = int(cap[q]); i = near[q]; lane = None
    if inroad[q] and far[q] <= 12:      # the nearest curb with cars parked along it
        N = tree.query(sh.Point(xy[q]), predicate='dwithin', distance=far[q] + 6); N = N[np.argsort(sh.distance(rim[N], sh.Point(xy[q])))]
        for c_ in N[:3]:
            if rim[c_].length < 30: continue
            lane = parked(q, rim[c_], rim[c_].length, side(q, c_))
            if lane is not None: i = c_; break
    e = rim[i]; L = e.length; s0 = sh.line_locate_point(e, sh.Point(xy[q])); sg = side(q, i); street = lane is not None; lane = max(0., lane - 1.1) if street else 0.; lane = 0. if not street else beyond(*(lambda c, a: (c, a * sg))(*curb(e, L, s0 + np.array([-4., 0, 4])))) 
    if (inroad[q] and far[q] > 12) or (not inroad[q] and far[q] > 3.5) or L < 30:   # in a plaza, a park or a median: parallel to the nearest curb, at the published distance from it
        c0, a0 = curb(e, L, np.array([s0])); a0 = a0[0] * sg; u = np.array([-a0[1], a0[0]]); was = inroad[q]
        def place(s):
            p = xy[q] + u * (s - s0)[:, None]; return p, np.tile(a0, (len(s), 1)), (within(road, p) == was) & offlane(p) & ~within(cross, p) & ~walls(p) & ~walls(p + a0 * .3) & ~walls(p - a0 * 1.2) & (things.query(p)[0] > .8)
        name = 'away from a curb'
    else:
        def place(s):
            c, a = curb(e, L, s); a = a * sg; p = c - a * (OFF + lane) if street else c + a * 1.6
            good = ((a * a[len(a) // 2]).sum(1) > .94) & ~within(cross, c - a * (1.2 + lane)) & (hyd.query(p)[0] > (4 if street else 1.2)) & (bus.query(p)[0] > (12 if street else 1.2))
            return p, a, good & ~walls(p) & offlane(p) & (within(road, p - a * .9) if street else within(walk, p + a * .5) & within(walk, p - a * 1.2) & ~walls(p + a * .5) & (things.query(p)[0] > .8))
        name = 'in the parking lane' if street else 'on the sidewalk'
    _, p, a, d = search(n, s0, L, place); C[name] += 1; C['stations with no room'] += len(p) == 0; C['docks that didn’t fit'] += n - len(p); C['slid'] += int(d != 0); out.append(np.c_[p, np.arctan2(a[:, 1], a[:, 0])])
    if street and lane: C['beyond a bike lane'] += 1
D = np.concatenate(out); z = at(D[:, 0], D[:, 1]); D = np.c_[D[:, :2], z, D[:, 2]][np.isfinite(z)]
# parked cars whose space the docks or their bikes take: the row reaches from the curb about 1.5 m behind the dock
T = cKDTree(np.concatenate([D[:, :2] + np.c_[np.cos(D[:, 3]), np.sin(D[:, 3])] * o for o in (.3, -.6, -1.4)])); c, s = np.cos(cars[:, 3]), np.sin(cars[:, 3]); hit = np.zeros(len(cars), bool); pts = T.data
for i, N in enumerate(T.query_ball_point(cars[:, :2], 4.2)):
    if N: v = pts[N] - cars[i, :2]; hit[i] = ((np.abs(v[:, 0] * c[i] + v[:, 1] * s[i]) < 3.2) & (np.abs(v[:, 1] * c[i] - v[:, 0] * s[i]) < 1.15)).any()
print(dict(C), 'docks', len(D), 'of', int(cap.sum()), 'cars taken out', int(hit.sum()))
np.save('work/docks.npy', D)
# every row keeps to one side: no dock in an intersection or a building, and each street row beside the curb
r_ = within(road, D[:, :2]); i_ = BL.nearest(sh.points(D[:, :2])); print('on a protected bike lane', int((sh.distance(bikes[i_], sh.points(D[:, :2])) < .9).sum()), 'in an intersection', int(within(cross, D[:, :2]).sum()), 'in a building', int(walls(D[:, :2]).sum()), 'in the roadway', int(r_.sum()), 'of those over 1 m from the curb', int((sh.distance(rim[tree.nearest(sh.points(D[r_, :2]))], sh.points(D[r_, :2])) > 1).sum()))
if 'try' in sys.argv: sys.exit()
B = collections.defaultdict(list); R = np.rint(D * [10, 10, 10, 1000]).astype(int)
for x, y, h, a in R.tolist(): B[f'site/roads/{x // 20000}_{y // 20000}.bin'].append((x, y, h, a - 1571))     # the page turns docks a quarter circle
assert not set(B) - set(F); i = 0; ix = json.load(open('site/roads/index.json')); ix['docks'] = len(D); ix['curb'] = int((~hit).sum()); json.dump(ix, open('site/roads/index.json', 'w'), separators=(',', ':')); json.dump(dict(stations=len(xy), lane=C['in the parking lane'], walk=C['on the sidewalk']), open('work/docks.json', 'w'))
for f, d in F.items():
    n = len(d.get('curb', [])) // 4; keep = ~hit[i:i + n]; i += n; new = np.array(d.get('curb', []), int).reshape(-1, 4)[keep].ravel().tolist(); dk = [v for r in B.get(f, []) for v in r]
    if new != d.get('curb', []) or dk != d.get('docks', []): d['curb'] = new; d['docks'] = dk; open(f, 'wb').write(gzip.compress(json.dumps(d, separators=(',', ':')).encode(), 6, mtime=0))
