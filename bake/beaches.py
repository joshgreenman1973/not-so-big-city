"""Shoreline samples for foam, and clear stretches of sand for the summer scene.
Use the planimetric beach polygons. Keep the scattered props off dunes, streets,
buildings, piers and boardwalks. These are illustrations, not swimming zones.
"""
import json, pickle
from pathlib import Path
import numpy as np
import shapely as sh

def load(key):
    with open('work/'+key+'.pkl','rb') as f:
        return pickle.load(f)

k,g,*_=load('pl_hydro')
sand=sh.from_wkb(g[k==17])
ocean=sh.from_wkb(load('water'))
ocean=sh.union_all(ocean[sh.area(ocean)>100000])
sh.prepare(ocean)
boards=sh.from_wkb(load('pl_boardwalk')[1])
bt=sh.STRtree(boards)
# Windows in model metres around the public beaches. Clip to actual sand
# and to its seaward edge.
areas=[
    ('Coney Island and Brighton',21800,8400,25800,9250),
    ('Manhattan Beach',26500,9010,27000,9290),
    ('Rockaway',33790,7900,43750,11400),
    ('Riis',32100,7350,33550,8400),
    ('Orchard',39300,40800,40200,41950),
    ('South and Midland',13200,6960,16800,11100),
    ('Cedar Grove',13050,6630,13310,7110)]
result=[]
for name,x0,y0,x1,y1 in areas:
    window=sh.box(x0,y0,x1,y1)
    lines=[]
    for p in sand[sh.intersects(sand,window)]:
        if p.area<9000: continue
        area=p.intersection(window)
        promenade=sh.union_all(boards[bt.query(area.buffer(35),'intersects')])
        clear=area.difference(promenade.buffer(2)).buffer(-3)
        sh.prepare(clear)
        ring=sh.orient_polygons(p).exterior
        d=np.arange(0,ring.length,8.)
        xy=sh.get_coordinates(sh.line_interpolate_point(ring,d))
        u=sh.get_coordinates(sh.line_interpolate_point(ring,(d+7)%ring.length))-sh.get_coordinates(sh.line_interpolate_point(ring,(d-7)%ring.length))
        u/=np.maximum(.01,np.linalg.norm(u,axis=1)[:,None])
        v=np.c_[-u[:,1],u[:,0]]
        wet=lambda a:sh.contains_xy(ocean,*(xy-v*a).T)
        good=wet(1.5)&wet(6)&sh.contains_xy(window,*xy.T)&sh.contains_xy(area,*(xy+v*3).T)
        depth=np.full(len(d),4)
        for h in range(6,117,2):
            depth=np.where((depth==h-2)&sh.contains_xy(clear,*(xy+v*h).T),h,depth)
        runs=np.flatnonzero(good)
        for group in np.split(runs,np.flatnonzero(np.diff(runs)>1)+1):
            if len(group)<3: continue
            lines.append(np.c_[np.rint(xy[group]*2),depth[group]].astype(int).ravel().tolist())
    result.append(dict(name=name,box=[x0,y0,x1,y1],lines=lines))
    print(name,len(lines),sum(len(l)//3 for l in lines))
Path('site/beaches.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
