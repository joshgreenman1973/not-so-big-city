"""Count the trees only the laser found whose tops are more than 2 m inside a roadway.
site/worker.js applies the same rule up close. One is kept, as branches without a trunk, if it is taller than a truck
and its crown touches a tree of similar height standing beside the road. The rest are left out: trucks and buses, planes on
airport aprons, light poles, signs, and trees cut down since the scan. The method page uses these counts."""
import json, pickle
import numpy as np, shapely as sh
from scipy.spatial import cKDTree
LOW = 4.3   # meters, just over 14 feet. The state's limit for trucks is 13 feet 6 inches
t = np.load('work/trees.npz'); src, h, r = t['src'], t['h'], t['r']; xy = np.c_[t['x'], t['y']]
kind, wkb = pickle.load(open('work/pl_roadbed.pkl', 'rb'))[:2]
road = sh.from_wkb(wkb[np.isin(kind, [8, 10])]); tops = sh.points(xy)
i, j = sh.STRtree(road).query(tops, predicate='within'); i, j = i[src[i] == 2], j[src[i] == 2]
far = np.unique(i[sh.distance(tops[i], sh.boundary(road[j])) > 2])
beside = np.ones(len(xy), bool); beside[far] = False; B = np.flatnonzero(beside); tree = cKDTree(xy[B])
tall = far[h[far] >= LOW]; near = tree.query_ball_point(xy[tall], r[tall] + 9)
def touches(k, n):
    n = B[n]; d = np.hypot(*(xy[n] - xy[k]).T); return bool(((d < r[k] + r[n]) & (h[n] > .6 * h[k])).any())
keep = np.array([len(n) > 0 and touches(k, np.array(n)) for k, n in zip(tall, near)])
json.dump(dict(out=int(len(far) - keep.sum()), kept=int(keep.sum())), open('work/roadtrees.json', 'w'))
print('over 2 m inside', len(far), 'under 14 ft', len(far) - len(tall), 'tall', len(tall), 'touching a tree beside the road', int(keep.sum()))
if __name__ == '__main__':
    print('crown radius', np.percentile(r[tall], [5, 50, 95]).round(1), np.percentile(r[B], [5, 50, 95, 99.9]).round(1))
    for n, (x, y, R) in dict(JFK=(39360, 17330, 1600), LGA=(None,) * 3, KewGardens=(36690, 24930, 200), BQE=(27600, 25710, 150)).items():
        if x: q = np.hypot(xy[tall, 0] - x, xy[tall, 1] - y) < R; print(n, 'tall', int(q.sum()), 'kept', int(keep[q].sum()))
