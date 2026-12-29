"""Recent towers whose upper outlines are missing from the city footprints.

Use the *same* BIN, ground datum and surveyed plan at the foot of each tower.
Upper floor plates and setbacks are approximate, guided by published photographs
and descriptions (site/towers.js). Dimensions in metres, relative to grade.
Paint 58 is a roof. Paint 60 onward selects a facade in site/towers.js.
"""
from collections import defaultdict
import numpy as np
import shapely as sh
from shapely.affinity import affine_transform
import osmparts as op
import solids as so

# BIN, facade, distant wall palette index. Look up by BIN on every rebuild.
PAINT = {
    1090777: (60, 35), 1090365: (61, 19), 4624423: (62, 32),
    3430437: (63, 35), 3426300: (64, 35), 1090524: (65, 33),
    1089694: (66, 32), 1089698: (67, 32),
}


class Tower:
    def __init__(self, g, grade, bin_):
        self.grade = grade
        self.paint, self.palette = PAINT[bin_]
        # Coordinates along the two main axes of this particular building.
        ring = sh.minimum_rotated_rectangle(g).exterior
        d = np.diff(np.asarray(ring.coords), axis=0)
        d = np.vstack((d, -d))
        d /= np.linalg.norm(d, axis=1)[:, None]
        u = d[np.argmax(d @ [.87, -.49])]
        self.axes = np.array([u, [-u[1], u[0]]])
        self.origin = np.array(g.centroid.coords[0])
        self.plan = affine_transform(g, [*self.axes.ravel(), *(-self.axes @ self.origin)])
        self.pieces = defaultdict(list)

    def add(self, t, color=None):
        t = np.array(t, float)
        t[..., :2] = t[..., :2] @ self.axes + self.origin
        t[..., 2] += self.grade
        self.pieces[self.paint if color is None else color].append(t)

    def rise(self, plan, bottom, top, wall=None):
        for p in sh.get_parts(plan):
            if p.geom_type == 'Polygon' and p.area > 1:
                self.add(op.walls(p, bottom, top), wall)
                self.add(op.up(p, top), 58)

    def loft(self, *sections):
        """A run of corresponding, counterclockwise floor plates."""
        self.add(so.loft(sections, (False, False)))
        ring = sections[-1]
        if np.ptp(ring[:,2]) < .01:
            self.add(op.up(sh.Polygon(ring[:,:2]), ring[0,2]), 58)
        else:
            # A sloped parapet with a shallow mechanical well inside.
            r = ring.copy()
            r[:,:2] *= .95
            r[:,2] = ring[:,2].min() - 1
            self.add(so.loft([ring, r], (False, False)), 58)
            self.add(op.up(sh.Polygon(r[:,:2]), r[0,2]), 58)

    def finish(self):
        pieces = [(np.concatenate(t), k) for k, t in self.pieces.items()]
        assert all(np.isfinite(t).all() for t, k in pieces)
        return dict(T=pieces, info=dict(far=(10, True)), how='drawn',
                    mat=16+self.palette)


def rectangle(x0, x1, y0, y1, h):
    return np.array([[x0,y0,h],[x1,y0,h],[x1,y1,h],[x0,y1,h]],float)


def rounded(w, d, radius, z, slope=0):
    # Four tangent arcs. Consistent point order up the full height.
    a = (np.arange(4)[:,None]+np.linspace(0,1,7)) * np.pi/2
    q = np.column_stack((np.cos(a.ravel()),np.sin(a.ravel())))
    e = np.repeat([[1,1],[-1,1],[-1,-1],[1,-1]],7,axis=0)
    xy = q*radius + e*[w/2-radius,d/2-radius]
    return np.c_[xy,z+slope*xy[:,0]]


def draw(t, b):
    p=t.plan
    if b==1090777:
        # 53W53. The street faces lean in. The ends are vertical. Five
        # unequal blades, three high and two lower shoulders at the museum.
        t.rise(p,-4,23)
        for left,right,south,north,peak,tip in [
                (-17.95,-12,-32,-1.4,94,-9),
                (-12,-3.2,-32,29,300,2),
                (-3.2,8.5,-32,29,320,5),
                (8.5,13.15,-1.4,29,266,12),
                (13.15,20.85,10.8,29,107,19)]:
            t.loft(rectangle(left,right,south,north,23),
                   rectangle(left,right,south+1,north-1,min(80,peak*.54)),
                   rectangle(left,right,tip-6,tip+6,peak*.85),
                   rectangle(left,right,tip-.32,tip+.32,peak))
    elif b==1090365:
        # Sutton Tower, limestone piers and recessed metal crown.
        t.rise(p,-4,17)
        t.rise(p.buffer(-.45,join_style=2),17,211)
        t.rise(p.buffer(-1.45,join_style=2),211,225)
        t.rise(sh.box(-10,-7.8,10,7.65),225,243.5)
    elif b==4624423:
        # The Orchard. Retain the filed perimeter and step in the glass
        # shaft, upper residential floors and screened service enclosure.
        t.rise(p,-4,17)
        t.rise(p.buffer(-1.4,join_style=2),17,213)
        t.rise(p.buffer(-1.4,join_style=2)&sh.box(-14,-24,14,26),213,233)
        t.rise(sh.box(-9,-19,10,19),233,243.3)
    elif b==3430437:
        # The Dupont, Greenpoint Landing. Low garage wing and taller bar.
        t.rise(p,-4,13)
        t.rise(p & sh.box(-22,-18,30,13),13,21.8)
        t.rise(p & sh.box(-14,-7.3,29,13),21.8,109)
        t.rise(sh.box(-14,-7.3,23,13),109,117)
        t.rise(sh.box(-10,-4,17,9),117,121.2)
    elif b==3426300:
        # Brooklyn Crossing, facing the plaza at Atlantic and Sixth.
        t.rise(p,-4,19)
        t.rise(p & sh.box(-26,-33,21,26.8),19,34.5)
        t.rise(p & sh.box(-13,-23,20.8,26.8),34.5,123)
        t.rise(p & sh.box(-11,-14,20.8,26.8),123,144)
        t.rise(sh.Polygon([(-8,-8),(17,-8),(17,18),(3,23),(-8,18)]),144,155.3)
    elif b==1090524:
        # The Centrale. Stepped terracotta fins and a pitched crown.
        t.rise(p,-4,26)
        t.rise(p & sh.box(-13.7,-14,15,11.5),26,131)
        t.rise(sh.box(-13.7,-13,11,11.5),131,181)
        t.rise(sh.box(-12,-13,11,10),181,229)
        t.loft(rectangle(-12,11,-13,10,229),rectangle(-12,11,-13,5,243.9))
    elif b==1089694:
        # Two Manhattan West. Its site spans a deep cut over rail tracks.
        t.rise(p,-15,14)
        t.loft(rounded(59,43,3,14),rounded(60,44.3,4,70),
               rounded(58.1,43,4,211),rounded(55,41,4,277.1))
    elif b==1089698:
        # 111 Murray flares *out* into an oblique glass crown.
        t.rise(p,-4,8)
        t.loft(rounded(28.5,28.5,7,8),rounded(28.5,28.5,7,188),
               rounded(29.4,29.4,7.5,214),rounded(32.4,31,8,236.6,.30))
    else:
        raise KeyError(b)
    return t.finish()


def build(fp):
    import pandas as pd
    from reshape import read
    A = pd.read_pickle('work/attrs.pkl')
    bt = np.load('work/btile.npy')
    result = {}
    for b in PAINT:
        i, = np.flatnonzero(A.bin.to_numpy()==b)
        x,y=bt[i]
        d,_=read(f'site/t/{x}-{y}.bin')
        j,=np.flatnonzero(d['bin'][0].ravel()==b)
        grade=(int(d['base'][0].ravel()[j])+int(d['gr'][0].ravel()[j]))/20
        result[int(i)]=draw(Tower(fp[i],grade,b),b)
    return result


# These towers already have profile data. Match their distant wall material
# without changing any of those mapped floor plates.
FAR_TINT = {1091010: 37, 1089972: 32, 4622937: 34, 4005166: 32, 1090825: 32}
