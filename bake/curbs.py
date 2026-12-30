"""Near-view street details. Run after planim, roads, names and walks. --fetch refreshes DOT."""
import csv, gzip, json, pickle, re, subprocess, sys
from collections import defaultdict
from pathlib import Path
import numpy as np
import pandas as pd
import shapely as sh
import planim
from dem_check import at

tiles = defaultdict(lambda: defaultdict(list))
# Lines in the street file that no corner sign would name: ramps, paths, bridges and segments without a name
NOSIGN = re.compile(r'\b(Unnamed|Connector|Entrance|Exit|Ramp|Rdwy|Roadway|Path|Pedestrian|Overpass|Underpass|Driveway|Bike|Footbridge|Tunnel|Viaduct|Walkway)\b|\bBridge$|\bBridge (Upper|Lower|Approach)|bound$')
out = Path('site/curbs')
source = Path('raw/traffic/parking_signs.csv')
url = ('https://data.cityofnewyork.us/resource/nfid-uabd.csv?%24select=sign_x_coord,sign_y_coord,'
       'sign_description,on_street,sign_code&%24where=record_type%3D%27Current%27%20AND%20'
       'sign_x_coord%20IS%20NOT%20NULL&%24limit=1000000')

def put(kind, row):
    tiles[f'{row[0]//10000}_{row[1]//10000}'][kind].append(row)

def ashore(bed_tree, snap, xy, far=20):
    """Published spots are often a few feet off, or at the middle of the crossing. Anything that belongs on a sidewalk but lands in the roadway moves to the nearest curb."""
    xy = np.array(xy,float)
    i = np.unique(bed_tree.query(sh.points(xy),predicate='within')[0])
    q,_,d = snap(xy[i])
    near = d<far
    xy[i[near]] = q[near]
    keep = np.ones(len(xy),bool)
    keep[i[~near]] = False
    return xy, keep, int(near.sum()), d

def roadway():
    return sh.STRtree(sh.from_wkb(pickle.load(open('work/pl_roadbed.pkl','rb'))[1]))

SHORT = {'BKLYN':'Brooklyn','WLMSBRG':'Williamsburg','BRDG':'Bridge','PLZ':'Plaza','HTS':'Heights','HGTS':'Heights','WSHNGTN':'Washington','PT':'Point','BCH':'Beach','CTR':'Center','STA':'Station','HOSP':'Hospital','JCT':'Junction','BWAY':'Broadway','SHRE':'Shore','ELTVLLE':'Eltingville','ELTNGVLLE':'Eltingville','CLOISTRS':'Cloisters','NICH':'Nicholas','ISL':'Island','GTE':'Gate','TWR':'Towers','TWRS':'Towers','CRK':'Creek','WILLAMSBURG':'Williamsburg','WILLAMSBRIDGE':'Williamsbridge','WLIMSBRIDGE':'Williamsbridge','WLIMSBRDGE':'Williamsbridge','KNGSBRIDGE':'Kingsbridge','RCHMND':'Richmond','MANHTTNVILLE':'Manhattanville','WASHNGTN':'Washington','CTY':'City','BENSNHRST':'Bensonhurst','CHLSEA':'Chelsea','WESTCHTR':'Westchester','YRKVLLE':'Yorkville','CROSSTWN':'Crosstown','FRMS':'Farms','SOUTHRN':'Southern','SCHYLR':'Schuyler','VILL':'Village','SEDWICK':'Sedgwick'}
def heading(s):
    """The timetable's destination, without the streets the bus takes to get there."""
    s = re.sub(r'^(?:\+?SELECT BUS(?: SERVICE)?|SBS|LTD|LIMITED|RUSH|EXPRESS)\s+','',re.split(r'\s+via\s+',str(s),flags=re.I)[0].strip(),flags=re.I)
    keep = lambda w: w.upper() in ('JFK','LGA','CUNY','LIRR','MTA','SI','VA','II','III','GW','IKEA','LIJ','FDR','CC')
    return ' '.join(SHORT.get(w.upper(), w.upper() if keep(w) else re.sub(r'[A-Za-z]+',lambda m:m[0].capitalize(),w)) for w in s.split())

def bus():
    # Use the exact pole poses baked into roads, including the direction of the facing.
    routes = defaultdict(lambda: defaultdict(int))
    stops = []
    for b in ('b','bx','m','q','si','busco'):
        base = Path('raw/bus/gtfs_'+b)
        stops.append(pd.read_csv(base/'stops.txt'))
        names = pd.read_csv(base/'routes.txt').set_index('route_id').route_short_name
        trips = pd.read_csv(base/'trips.txt').set_index('trip_id')
        trips = pd.Series(list(zip(trips.route_id.map(names),trips.trip_headsign.map(heading))),index=trips.index)
        for d in pd.read_csv(base/'stop_times.txt', usecols=['stop_id','trip_id'], chunksize=500000):
            d['route'] = d.pop('trip_id').map(trips)
            for (sid,(r,to)),n in d.dropna().groupby(['stop_id','route']).size().items():
                if isinstance(r,str): routes[sid][r,to] += n
    t = pd.concat(stops).drop_duplicates('stop_id')
    xy = ashore(roadway(),curbs(),planim.model(t[['stop_lon','stop_lat']].to_numpy(float)))[0]   # the same move traffic.py makes
    xy = np.rint(xy*10).astype(int)
    lookup = {}
    for p,sid,name in zip(map(tuple,xy),t.stop_id,t.stop_name):
        if routes[sid]:
            w = lookup.setdefault(p,(name,defaultdict(int)))[1]
            for k,n in routes[sid].items(): w[k] += n
    moved = Path('work/stopmoves.json')      # poles that shelters.py stood clear of a shelter
    for p,n in (json.loads(moved.read_text()) if moved.exists() else {}).items():
        p = tuple(map(int,p.split(',')))
        if p in lookup: lookup[n[0],n[1]] = lookup.pop(p)
    for f in sorted(Path('site/roads').glob('*_*.bin')):
        it = iter(json.load(gzip.open(f)).get('stops',[]))
        for x,y,z,a in zip(it,it,it,it):
            if (x,y) in lookup:
                name,lines = lookup.pop((x,y))
                best = {}     # each route's most frequent destination from this stop
                for (r,to),n in sorted(lines.items(),key=lambda q:(q[1],q[0])): best[r] = to
                order = sorted(best,key=lambda r:(len(r),r))
                put('b',[x,y,z,a,name,order,[best[r] for r in order]])
    print('bus poles',sum(len(t['b']) for t in tiles.values()),'unmatched',len(lookup))

def curbs():
    k,w = pickle.load(open('work/pl_sidewalk.pkl','rb'))[:2]
    poly = sh.get_parts(sh.from_wkb(w[k==5]))
    rim = sh.get_exterior_ring(poly)
    tree = sh.STRtree(rim)
    def snap(xy):
        pt = sh.points(xy)
        i = tree.nearest(pt)
        edge = rim[i]
        d = sh.line_locate_point(edge,pt)
        point = lambda v: sh.get_coordinates(sh.line_interpolate_point(edge,v))
        c = point(d)
        delta = point(d+.8)-point(np.maximum(0,d-.8))
        angle = np.arctan2(delta[:,1],delta[:,0])
        # Choose the sidewalk side even when the inventory point is out in the road.
        step = .52*np.c_[-np.sin(angle),np.cos(angle)]
        step[~sh.contains_xy(poly[i],*(c+step).T)] *= -1
        return c+step, angle, np.linalg.norm(c-xy,axis=1)
    return snap

def parking(snap):
    if '--fetch' in sys.argv or not source.exists():
        source.parent.mkdir(exist_ok=True,parents=True)
        tmp = source.with_suffix('.part')
        subprocess.run(['curl','-fLsS','--compressed',url,'-o',tmp],check=True)
        tmp.replace(source)
    poles = defaultdict(set)
    with source.open() as f:
        for x,y,text,street,code in csv.reader(f):
            if not re.match(r'^(NO (PARKING|STANDING|STOPPING)\b|\d+ HMP )',text) or not y: continue
            # The DOT inventory includes bus-stop hardware and fabrication
            # instructions. Use GTFS for bus poles and omit temporary signs.
            if re.search(r'BUS ?STOP|HANDICAP BUS|BUS & HANDICAP|TEMPORARY|HARD ?HAT|ROUTE RIDER',text): continue
            text = re.sub(r'(?:W/ *)?\(?(?:MOON (?:&|AND) STARS|MOON/STARS) \(?SYMBOLS?\)', '', text)
            text = re.sub(r'\((?:SINGLE|DOUBLE) ARROW\)', ' ', text)
            text = re.split(r'\s*\((?:SUPERSED|REPLACE|USE |SEE |REVISE)',text)[0]
            text = re.sub(r'\(SANITA\w* BR\w* SYMBOL\)','STREET CLEANING',text)
            text = re.sub(r'\bW/ *SINGLE ARROW|\bDATED [\d-]+|MOON & STARS|\((?!E?XCEPT)[^)]*\)?',' ',text)
            text = re.sub(r'\s*(?:<[-=]+>|<[-=]+|[-=]+>)','',text)
            text = ' '.join(text.split())
            if len(text)>100 or re.search(r'SUPERSED|REVISED|XYY|TO BE SPECIFIED|IN TUNNEL|SEE R\d',text): continue
            poles[float(x),float(y)].add(text)
    rules = list(poles.values())
    x,y = np.array(list(poles)).T
    B = np.c_[np.ones(len(x)),x-1e6,y-2e5]
    xy = np.c_[x+B@planim.PX-912000,y+B@planim.PY-119000]*planim.FT
    q,a,d = snap(xy)
    z = at(*q.T)
    seen = {}
    for i in np.flatnonzero((d<5)&np.isfinite(z)):
        x,y = np.rint(q[i]*10).astype(int).tolist()
        key = (round(x/8),round(y/8))
        if key in seen:
            seen[key][4] = sorted(set(seen[key][4]) | rules[i])
            continue
        seen[key] = [x,y,round(z[i]*10),round(a[i]*1000),sorted(rules[i])]
        put('p',seen[key])
    print('parking',len(seen),'of',len(poles))

def corners(snap):
    nodes = defaultdict(dict)
    for f in sorted(Path('site/names').glob('*_*.json')):
        i,j = map(int,f.stem.split('_'))
        data = json.loads(f.read_text())
        for idx,rank,*s in data['s']:
            if rank or len(s)<4: continue
            name = data['n'][idx]
            if NOSIGN.search(name): continue
            for x,y,u,v in (s[:4],s[-2:]+s[-4:-2]):
                if (x,y)!=(u,v):
                    nodes[i*20000+x,j*20000+y][name] = np.arctan2(v-y,u-x)
    pairs = []
    for p,lines in nodes.items():
        if len(lines)<2: continue
        sine,n,m = max((abs(np.sin(a-b)),n,m) for n,a in lines.items() for m,b in lines.items() if n<m)
        if sine>.58: pairs.append((p,n,lines[n],m,lines[m]))
    q,_,d = snap(np.array([p[0] for p in pairs])*.1)
    z = at(*q.T)
    seen = set()
    for i in np.flatnonzero((d>2)&(d<24)&np.isfinite(z)):
        x,y = np.rint(q[i]*10).astype(int).tolist()
        key = (round(x/40),round(y/40))
        if key in seen: continue
        seen.add(key)
        _,n,a,m,b = pairs[i]
        put('s',[x,y,round(z[i]*10),round(a*1000),n,round(b*1000),m])
    print('corners',len(seen))

def crossings():
    segments = {}
    for f in sorted(Path('site/walk').glob('*_*.bin')):
        for r in json.load(gzip.open(f)):
            if r[2]&3 != 1: continue
            sig = int(r[2]>3)
            o = 14 if sig else 10
            p = r[o+1:o+1+3*r[o]]
            start = tuple(p[:3])
            end = tuple(sum(p[i::3]) for i in range(3))
            segments[tuple(sorted((start,end)))] = sig
    # Intersect straight walks with the roadbed. A crossing can span several
    # road polygons, so test the whole run in half-metre steps.
    k,w = pickle.load(open('work/pl_roadbed.pkl','rb'))[:2]
    road = sh.from_wkb(w[np.isin(k,[8,9,10])])
    tree = sh.STRtree(road)
    lines = np.array(list(segments))*.1
    delta = lines[:,1]-lines[:,0]
    length = np.linalg.norm(delta[:,:2],axis=1)
    good = np.flatnonzero((length>=5)&(length<=44)&(abs(delta[:,2])<length*.14))
    sig = list(segments.values())
    count = 0
    for ids in np.array_split(good,50):
        n = np.ceil(length[ids]*2).astype(int)
        i,j = np.nonzero(np.arange(n.max()+1)[None,:]<=n[:,None])
        p = lines[ids[i],0]+delta[ids[i]]*(j/n[i])[:,None]
        on = np.zeros(len(p),bool)
        on[tree.query(sh.points(p[:,:2]),predicate='within')[0]] = True
        for h,l in zip(ids,np.r_[0,np.cumsum(n+1)[:-1]]):
            v = on[l:l+int(np.ceil(length[h]*2))+1]
            edges = np.flatnonzero(np.diff(np.r_[False,v,False])).reshape(-1,2)
            for a,b in edges:
                if b-a<10: continue
                row = np.rint(p[[l+a+1,l+b-2]]*10).astype(int).ravel().tolist()
                put('c',row+[sig[h]])
                count += 1
    print('crossings',count)

if __name__=='__main__':
    if sys.argv[1:]==['bus']:     # redo only the bus stop signs, leaving the other rows as they are
        bus()
        for f in out.glob('*_*.bin'):
            t = json.load(gzip.open(f)); rows = tiles[f.stem]['b']
            assert len(rows)==len(t.get('b',[])),f
            if rows:
                t['b'] = rows
                f.write_bytes(gzip.compress(json.dumps(t,separators=(',',':'),ensure_ascii=False).encode(),compresslevel=7,mtime=0))
        sys.exit()
    bus()
    snap = curbs()
    parking(snap)
    corners(snap)
    crossings()
    out.mkdir(exist_ok=True)
    for key,t in tiles.items():
        blob = json.dumps(t,separators=(',',':'),ensure_ascii=False).encode()
        (out/(key+'.bin')).write_bytes(gzip.compress(blob,compresslevel=7,mtime=0))
    meta = dict(tiles=sorted(tiles),counts={k:sum(len(t[k]) for t in tiles.values()) for k in 'bpsc'})
    (out/'index.json').write_text(json.dumps(meta,separators=(',',':')))
    for f in out.glob('*_*.bin'):
        if f.stem not in tiles: f.unlink()
    print(meta['counts'])
