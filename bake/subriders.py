"""How many people enter each subway station in each hour of an ordinary weekday, Saturday and Sunday: October 2026 averages, from the MTA's hourly counts.
Fetch first: raw/subway/riders/d0.csv (Sunday) to d6.csv, grouped by station complex and hour, leaving out Oct. 12, a holiday. Writes site/subriders.bin."""
import csv, gzip, json, collections
st = json.load(open('raw/subway/stations.json')); N = collections.defaultdict(lambda: [[0.0] * 24 for _ in range(3)]); days = [0, 0, 0]
for d in range(7):
    k = 2 if d == 0 else 1 if d == 6 else 0; rows = list(csv.DictReader(open(f'raw/subway/riders/d{d}.csv'))); assert len(rows) > 9000, (d, len(rows))
    days[k] += max(int(r['days']) for r in rows)
    for r in rows: N[r['c']][k][int(r['h'])] += float(r['n'])
assert days == [21, 5, 4], days  # October 2026: 21 weekdays without the holiday, five Saturdays, four Sundays
out = {c: [[round(v / days[k]) for v in N[c][k]] for k in range(3)] for c in N}
ids = {s['gtfs_stop_id']: s['complex_id'] for s in st}; kind = {s['gtfs_stop_id']: s['structure'] for s in st}
miss = sorted({c for c in ids.values() if c not in out}, key=int); print('stations with no count:', [s['stop_name'] for s in st if s['complex_id'] in miss][:30], len(miss))
city = [[sum(out[c][k][h] for c in out) for h in range(24)] for k in range(3)]
open('site/subriders.bin', 'wb').write(gzip.compress(json.dumps({'when': 'October 2026', 'at': ids, 'kind': kind, 'n': out, 'city': city}, separators=(',', ':')).encode(), 9, mtime=0))
import os; print(len(out), 'complexes', os.path.getsize('site/subriders.bin') // 1024, 'KB; weekday total', sum(city[0]), 'Sat', sum(city[1]), 'Sun', sum(city[2]), '8am', city[0][8])
