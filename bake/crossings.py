"""site/crossings.bin: every crosswalk on or beside a bus route, so buses can rest behind one and not on it. The page works out each route's intersections from
these, so the file keeps working when the timetables change. Run after curbs.py and buses.py:  python bake/crossings.py"""
import glob, gzip, json, pickle
import numpy as np, shapely as sh
C = np.array([r for f in sorted(glob.glob('site/curbs/*.bin')) for r in json.loads(gzip.open(f).read()).get('c', [])], float)
out = pickle.load(open('work/buses.pkl', 'rb'))['out']; T = sh.STRtree([sh.LineString(F[:, :2]) for F in {o['sh']: o['F'] for o in out}.values()])
L = sh.linestrings(np.stack([C[:, [0, 1]], C[:, [3, 4]]], 1) * .1); near = np.unique(T.query(L, predicate='dwithin', distance=20)[0])
R = np.rint(C[near][:, [0, 1, 3, 4]]).astype(int); R = np.unique(R, axis=0); R = R[np.lexsort((R[:, 1], R[:, 0] // 2000))]
flat = np.c_[np.diff(R[:, 0], prepend=0), np.diff(R[:, 1], prepend=0), R[:, 2] - R[:, 0], R[:, 3] - R[:, 1]]       # tenths of a meter, as steps from the one before
open('site/crossings.bin', 'wb').write(gzip.compress(json.dumps([c.tolist() for c in flat.T], separators=(',', ':')).encode(), 9, mtime=0)); print('crosswalks', len(C), 'by bus routes', len(R))
