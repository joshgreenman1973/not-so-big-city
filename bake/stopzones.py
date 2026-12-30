"""No parked cars at bus stops, where parking isn't allowed. traffic.py sets parked cars along every curb with room; this takes out the ones that stand in the 24 meters before each
stop's pole or 3 meters past it, on the pole's own side, so a bus can pull in. Run after traffic.py, shelters.py and docks.py. Running it again changes nothing.  python bake/stopzones.py [try]"""
import sys, glob, gzip, json
import numpy as np
from scipy.spatial import cKDTree
F = {f: json.loads(gzip.open(f).read()) for f in sorted(glob.glob('site/roads/*_*.bin'))}; g = lambda d, k: np.array(d.get(k, []), float).reshape(-1, 4) * [.1, .1, .1, .001]
P = np.concatenate([g(d, 'stops') for d in F.values()]); T = cKDTree(P[:, :2]); out = 0; left = 0; ch = {}; served = np.zeros(len(P), bool)
for f, d in F.items():
    C = g(d, 'curb')
    if not len(C): continue
    c, s = np.cos(C[:, 3]), np.sin(C[:, 3]); hit = np.zeros(len(C), bool)
    for i, N in enumerate(T.query_ball_point(C[:, :2], 26)):
        if N: v = P[N, :2] - C[i, :2]; a = v[:, 0] * c[i] + v[:, 1] * s[i]; r = v[:, 0] * s[i] - v[:, 1] * c[i]; k = (a > -5.2) & (a < 24) & (r > .3) & (r < 4.6) & (abs(P[N, 2] - C[i, 2]) < 3); hit[i] = k.any(); served[np.array(N)[k]] = True
    out += hit.sum(); left += (~hit).sum()
    if hit.any(): d['curb'] = np.array(d['curb'], int).reshape(-1, 4)[~hit].ravel().tolist(); ch[f] = d
print('parked cars taken out', int(out), 'left', int(left), '| stops that had some', int(served.sum()), 'of', len(P), '| files', len(ch))
if 'try' in sys.argv: sys.exit()
for f, d in ch.items(): open(f, 'wb').write(gzip.compress(json.dumps(d, separators=(',', ':')).encode(), 6, mtime=0))
ix = json.load(open('site/roads/index.json')); ix['curb'] = int(left); json.dump(ix, open('site/roads/index.json', 'w'), separators=(',', ':'))
