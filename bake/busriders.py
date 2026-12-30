"""site/busriders/: about how many people get on and off each bus, by stop and hour. Boardings are the MTA's estimates for June 2026, as gathered for the
companion page The People on the Bus (nyc-bus-tracker/data/ridership/stops.json), divided by the buses the current timetables send there that hour. The file has
alightings only as a month's total, so their hours are an estimate: the city's boardings by hour, 20 minutes later. Run after traffic.py, shelters.py and fetch of the timetables:
python bake/busriders.py PATH/stops.json"""
import sys, glob, gzip, json; sys.path.insert(0, 'bake')
import numpy as np, pandas as pd, days
from pathlib import Path; from scipy.spatial import cKDTree
from planim import model
d = json.load(open(sys.argv[1])); S = d['stops']; ids = [s[0] for s in S]; assert len(S) > 13000 and d['month'] == '2026-06'
N = {'wd': d['days']['wd'], 'we': d['days']['we']}
on = np.array([[s[5], s[6]] for s in S], float) / np.array([N['wd'], N['we']])[None, :, None]; city = on.sum(0); shift = city * 2 / 3 + np.roll(city, 1, 1) / 3; days_ = np.array([N['wd'], N['we']])[:, None]
off = np.array([s[8] for s in S], float)[:, None, None] * (shift / (shift * days_).sum())[None]
runs = {k: np.zeros((len(S), 24)) for k in ('Weekday', 'Saturday', 'Sunday')}; at_ = {k: i for i, k in enumerate(ids)}
for z in ('b', 'bx', 'm', 'q', 'si', 'busco'):
    G = f'raw/bus/gtfs_{z}/'; C = pd.read_csv(G + 'calendar.txt', dtype=str); X = pd.read_csv(G + 'calendar_dates.txt', dtype=str); T = pd.read_csv(G + 'trips.txt', dtype=str, usecols=['trip_id', 'service_id']); st = pd.read_csv(G + 'stop_times.txt', usecols=['trip_id', 'arrival_time', 'stop_id'], dtype=str)
    st = st[st.stop_id.isin(at_)]; st['i'] = st.stop_id.map(at_); st['h'] = st.arrival_time.str.strip().str.slice(0, -6).astype(int) % 24; st = st.merge(T, on='trip_id')
    for n, day in days.pick(G).items():
        dow = pd.Timestamp(day).day_name().lower(); a = set(C.service_id[(C[dow] == '1') & (C.start_date <= day) & (C.end_date >= day)]); a |= set(X.service_id[(X.date == day) & (X.exception_type == '1')]); a -= set(X.service_id[(X.date == day) & (X.exception_type == '2')])
        q = st[st.service_id.isin(a)]; np.add.at(runs[n], (q.i.to_numpy(), q.h.to_numpy()), 1)
bus = np.stack([runs['Weekday'], (runs['Saturday'] + runs['Sunday']) / 2], 1); per = lambda v: np.where(bus > .4, v / np.maximum(bus, .5), 0)
A, B = per(on), per(off); lam = A + B; print('stops', len(S), 'with buses', int((bus.sum((1, 2)) > 0).sum()), 'on per weekday bus: median', np.median(A[:, 0][bus[:, 0] > .4]).round(2), '90%', np.percentile(A[:, 0][bus[:, 0] > .4], 90).round(2), '| off', np.median(B[:, 0][bus[:, 0] > .4]).round(2), '| chance someone gets on or off', (1 - np.exp(-lam[:, 0][bus[:, 0] > .4])).mean().round(2))
# each stop's drawn pole, which has been moved to the real curb
P = np.concatenate([np.array(json.loads(gzip.open(f).read()).get('stops', []), float).reshape(-1, 4) for f in sorted(glob.glob('site/roads/*_*.bin'))]) * [.1, .1, .1, .001]
xy = model(np.array([[s[2], s[3]] for s in S])); D, j = cKDTree(P[:, :2]).query(xy); ok = (D < 30) & (bus.sum((1, 2)) > 0); print('matched to a pole', int(ok.sum()), 'distance', np.percentile(D[ok], [50, 90, 99]).round(1))
code = lambda v: ''.join(chr(c + 35 + (c + 35 >= 92)) for c in np.minimum(np.rint(np.sqrt(v) * 8), 40).astype(int))      # square-root steps: fine for small numbers, up to 25 a bus
B_ = {}
for i in np.flatnonzero(ok): x, y = P[j[i], :2]; B_.setdefault(f'{int(x // 4000)}_{int(y // 4000)}', []).append([*np.rint(P[j[i]] * [10, 10, 10, 1000]).astype(int).tolist(), ' '.join(S[i][4]), code(A[i].ravel()) + code(B[i].ravel())])
Path('site/busriders').mkdir(exist_ok=True); [f.unlink() for f in Path('site/busriders').glob('*_*.bin')]; size = 0
for k, rows in B_.items(): b = gzip.compress(json.dumps(rows, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0); size += len(b); Path(f'site/busriders/{k}.bin').write_bytes(b)
json.dump(dict(month=d['month'], stops=int(ok.sum()), chance=round(float((1 - np.exp(-lam[:, 0][bus[:, 0] > .4])).mean()), 2), blocks=sorted(B_)), open('site/busriders/index.json', 'w'), separators=(',', ':')); print(int(ok.sum()), 'stops in', len(B_), 'files,', size // 1024, 'KB')
