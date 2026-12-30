"""Nothing parked in a crosswalk. Citi Bike rows that reach into one slide along their own curb, as little as possible, or lose the docks that don't fit; parked cars that stand on
one are taken out. Works from the crosswalks the page paints (site/curbs). Run after docks.py, stopzones.py and dining.py. Running it again changes nothing.  python bake/clearwalks.py [try]"""
import sys, glob, gzip, json, pickle, collections
import numpy as np, shapely as sh
from scipy.spatial import cKDTree
HALF = 1.75                # meters from the middle of a painted crosswalk to its edge
STEP = .75; REACH = 40     # between docks, and how far a row may slide
F = {f: json.loads(gzip.open(f).read()) for f in sorted(glob.glob('site/roads/*_*.bin'))}
field = lambda *ks: np.concatenate([np.array(d.get(k, []), float).reshape(-1, 4) for d in F.values() for k in ks]) * [.1, .1, .1, .001]
C = np.array([r for f in sorted(glob.glob('site/curbs/*.bin')) for r in json.loads(gzip.open(f).read()).get('c', [])], float) * .1
A, B = C[:, :2], C[:, 3:5]; u = (B - A) / np.maximum(.1, np.hypot(*(B - A).T))[:, None]
paint = sh.linestrings(np.stack([A, B], 1)); W = sh.STRtree(paint)
full = sh.linestrings(np.stack([A - u * 1.6, B + u * 1.6], 1)); T = sh.STRtree(full)      # on to the curb at both ends
def clear(p, a, room=.45):           # a dock, and the bike that sticks out of it toward the street
    bad = np.zeros(len(p), bool)
    for o in (0, -1.1): bad[T.query(sh.points(p + a * o), predicate='dwithin', distance=HALF + room)[0]] = True
    return ~bad
D = field('docks'); ang = D[:, 3] + 1.571; a = np.c_[np.cos(ang), np.sin(ang)]; P = D[:, :2]
# rows: docks within a step or two of each other that face much the same way
i, j = np.array(sorted(cKDTree(P).query_pairs(1.7))).T; same = (a[i] * a[j]).sum(1) > .8; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
row = connected_components(coo_matrix((np.ones(same.sum()), (i[same], j[same])), (len(P), len(P))), False)[1]
bad = ~clear(P, a, .35); todo = np.unique(row[bad]); print('docks', len(P), 'rows', row.max() + 1, 'docks in a crosswalk', int(bad.sum()), 'rows', len(todo))
k, w = pickle.load(open('work/pl_sidewalk.pkl', 'rb'))[:2]; poly = sh.get_parts(sh.from_wkb(w[k == 5])); rim = sh.get_exterior_ring(poly); tree = sh.STRtree(rim); walk = sh.STRtree(poly)
k, w = pickle.load(open('work/pl_roadbed.pkl', 'rb'))[:2]; bed = sh.from_wkb(w); road = sh.STRtree(bed); cross = sh.STRtree(bed[k == 10])
FP = np.load('work/fp_model.npy', allow_pickle=True); FP = sh.STRtree(sh.from_wkb(FP) if isinstance(FP[0], bytes) else FP)
within = lambda t, p: np.isin(np.arange(len(p)), t.query(sh.points(p), predicate='within')[0])
hyd = cKDTree(field('hydrants')[:, :2]); bus = cKDTree(field('stops')[:, :2]); things = cKDTree(field('hydrants', 'links', 'links5', 'links5ad', 'phones', 'shelters', 'alarms', 'newsstands', 'fountains', 'stops', 'lamps', 'guess', 'meters')[:, :2])
dine = np.array([q for q in json.load(open('bake/diningspots.json')).values() if q], float); eat = cKDTree(dine[:, :2]); lane = []
for d in F.values():
    for r in d['paths']:
        if r[2] and r[8] % 10 == 2 and r[8] // 10 % 10: q = np.array(r[13 + r[12] * 6:], float).reshape(-1, 3)[:, :2] * .1; v = np.gradient(q, axis=0); v /= np.maximum(.01, np.hypot(*v.T))[:, None]; lane.append(sh.linestrings(q + np.c_[v[:, 1], -v[:, 0]] * r[9] / 100))
BL = sh.STRtree(lane); gone = np.zeros(len(P), bool); Q = P.copy(); G = ang.copy(); N = collections.Counter(); far = []
for r in todo:
    I = np.flatnonzero(row == r); p = P[I]; m = p.mean(0); e = rim[tree.nearest(sh.Point(m))]; L = e.length; s = sh.line_locate_point(e, sh.points(p)); c = sh.get_coordinates(sh.line_interpolate_point(e, s)); street = within(road, p).mean() > .5
    s0 = float(np.median((s - s[0] + L / 2) % L - L / 2 + s[0])); g = lambda v: sh.get_coordinates(sh.line_interpolate_point(e, np.mod(v, L))); others = cKDTree(np.delete(Q, I, 0)[~np.delete(gone, I)])
    def frame(v): q = g(v); t = g(v + 1) - g(v - 1); t /= np.maximum(.1, np.hypot(*t.T))[:, None]; return q, np.c_[-t[:, 1], t[:, 0]]
    q, n = frame(s); sg = np.sign(np.median((n * a[I]).sum(1))) or 1; depth = float(np.median(((p - q) * n * sg).sum(1))); best = None
    if abs(depth) < 7 and L > 30:
        base = (np.arange(len(I)) - (len(I) - 1) / 2) * STEP
        for d in sorted(np.arange(-REACH, REACH + .1, .75), key=abs):
            q, n = frame(s0 + d + base); n = n * sg; t = q + n * depth
            ok = clear(t, n) & ((n * n[len(n) // 2]).sum(1) > .94) & ~within(cross, t - n * .7) & ~within(FP, t) & (hyd.query(t)[0] > (4 if street else 1.2)) & (bus.query(t)[0] > (12 if street else 1.2)) & (eat.query(t)[0] > 4.6) & (others.query(t)[0] > .7)
            ok &= ~np.isin(np.arange(len(t)), BL.query(sh.points(t), predicate='dwithin', distance=1.)[0]); ok &= within(road, t - n * .9) if street else within(walk, t) & (things.query(t)[0] > .8)
            v = ok.sum() - abs(d) * .12
            if best is None or v > best[0]: best = (v, t, n, ok, d)
            if ok.all(): break
    stay = ~bad[I]
    if best is not None and best[3].sum() > stay.sum(): Q[I] = best[1]; G[I] = np.arctan2(best[2][:, 1], best[2][:, 0]); gone[I] = ~best[3]; far.append(abs(best[4])); N['rows moved'] += 1
    else: gone[I] = ~stay; N['rows trimmed'] += 1
    N['docks dropped'] += int(gone[I].sum())
ok = ~gone; left = int((~clear(Q[ok], np.c_[np.cos(G[ok]), np.sin(G[ok])], .35)).sum()); moved = np.hypot(*(Q - P).T) > .05
print(dict(N), 'moved by', np.percentile(far, [50, 90, 100]).round(1) if far else '', 'left in a crosswalk', left, 'docks', int(ok.sum()))
# parked cars: on a crosswalk, or where a moved row now stands
sys.path.insert(0, 'bake'); from dem_check import at
z = D[:, 2].copy(); z[moved] = at(*Q[moved].T); z = np.where(np.isfinite(z), z, D[:, 2])
now = np.c_[Q, z, G - 1.571]; hot = cKDTree(np.concatenate([Q[moved & ok] + np.c_[np.cos(G[moved & ok]), np.sin(G[moved & ok])] * o for o in (.3, -.6, -1.4)]) if (moved & ok).any() else np.full((1, 2), -1e6)); out = [0, 0]; total = 0; ch = set()
for f, d in F.items():
    c = np.array(d.get('curb', []), float).reshape(-1, 4) * [.1, .1, .1, .001]
    if not len(c): continue
    x, y = np.cos(c[:, 3]), np.sin(c[:, 3]); X = np.c_[x, y]; Y = np.c_[-y, x]; box = sh.polygons(np.stack([c[:, :2] + X * i * 2.25 + Y * j * .8 for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1))], 1))
    hit = np.zeros(len(c), bool); hit[W.query(box, predicate='dwithin', distance=HALF - .1)[0]] = True; out[0] += int(hit.sum()); two = np.zeros(len(c), bool)
    for i, K in enumerate(hot.query_ball_point(c[:, :2], 4.2)):
        if K: v = hot.data[K] - c[i, :2]; two[i] = ((np.abs(v[:, 0] * x[i] + v[:, 1] * y[i]) < 3.2) & (np.abs(v[:, 1] * x[i] - v[:, 0] * y[i]) < 1.15)).any()
    out[1] += int((two & ~hit).sum()); hit |= two; total += int((~hit).sum())
    if hit.any(): d['curb'] = np.array(d['curb'], int).reshape(-1, 4)[~hit].ravel().tolist(); ch.add(f)
print('parked cars taken off crosswalks', out[0], 'and from moved docks', out[1], 'left', total)
if 'try' in sys.argv: sys.exit()
if moved.any() or gone.any():
    R = np.rint(now[ok] * [10, 10, 10, 1000]).astype(int); S = collections.defaultdict(list)
    for v in R.tolist(): S[f'site/roads/{v[0] // 20000}_{v[1] // 20000}.bin'] += v
    for f, d in F.items():
        if S.get(f, []) != d.get('docks', []): d['docks'] = S.get(f, []); ch.add(f)
for f in ch: open(f, 'wb').write(gzip.compress(json.dumps(F[f], separators=(',', ':')).encode(), 6, mtime=0))
ix = json.load(open('site/roads/index.json')); ix['curb'] = total; ix['docks'] = int(ok.sum()); json.dump(ix, open('site/roads/index.json', 'w'), separators=(',', ':'))
