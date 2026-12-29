"""The Guggenheim on Fifth Avenue. Local x is across the avenue toward Madison,
y is uptown. Dimensions fitted to the city footprint and 2017 laser returns
for building 895565. Elevations are metres, not heights above the sidewalk.
The overhang, mullions, entry, lettering, pitch and reveal depths are drawn
estimates. See NYC LPC LP-1774, pp. 10-11 for the visible facade elements.
"""
import numpy as np
import solids as so

ID = 895565
WHITE, ALUMINUM, DARK, SKY, GLAZING, IVORY = 3, 8, 11, 12, 16, 19
E = np.array([.875, -.484])
E /= np.linalg.norm(E)
N = np.array([-E[1], E[0]])
C = np.array([25492., 32170.])


def inscription():
    # Small stroke letters on the fascia. In front view, right is downtown.
    paths = dict(S='413010010213334445361605', O='103041453616050110',
                 L='000646', M='0600224046', N='06004640', R='06003041423303 2346',
                 G='41301001051636454323', U='000516364540', E='40000646 0323',
                 H='0006 0343 4046', I='2026', **{'.':'2526'})
    # Coordinates of each stroke, in six units to the cap height.
    triangles = []
    text = 'SOLOMON R. GUGGENHEIM MUSEUM'
    for i, ch in enumerate(text):
        for path in paths.get(ch, '').split():
            q = np.array(list(map(int, path))).reshape(-1, 2)*.073
            q[:, 0] += (i-len(text)/2)*.432
            for a, b in zip(q, q[1:]):
                d = b-a
                side = np.array([-d[1], d[0]]) * (.026/np.linalg.norm(d))
                point = lambda p: [-16.53, 2.1-p[0], 38.62-p[1]]
                triangles.append(so.quad(*map(point,[a+side,b+side,b-side,a-side])))
    return np.concatenate(triangles)


def build():
    parts = {}
    def add(mesh, color=IVORY):
        parts.setdefault(color, []).append(mesh)
    def box(x, y, w, d, a, b, color=IVORY):
        add(so.box([x,y],[1,0],w,d,a,b),color)
    def stack(c, r, z, z1, color=IVORY, steps=64):
        add(so.lathe(c,[(r,z),(r,z1)],steps),color)

    # Footings extend below the sloping ground so the walk collision map sees them.
    center = [-.48,-9.7]
    stack(center,13.9,25.55,40.8)
    box(1, .5, 17, 22, 25.55, 45)
    box(13.5,-8.15,11,19.3,25.55,59.7)
    box(5.75,-23.4,18.8,11,25.55,43.8)
    # The ramp climbs continuously. Its ends meet in the service core at the back.
    t = np.linspace(0, 10*np.pi, 501)
    def helix(t, dr=0., dz=0.):
        r = 14.23+1.015*t/(2*np.pi)+dr
        return np.c_[center[0]+r*np.cos(t),center[1]+r*np.sin(t),37.65+3.45*t/(2*np.pi)+dz]
    def strip(a,b,color):
        add(np.concatenate([so.quad(p,q,r,s) for p,q,r,s in zip(a,a[1:],b[1:],b)]),color)
    strip(helix(t,-1.35),helix(t),IVORY)
    strip(helix(t),helix(t,.14,3.03),IVORY)
    strip(helix(t,.14,3.03),helix(t,-.14,3.08),ALUMINUM)
    strip(helix(t,-.14,3.08),helix(t,-.14,3.46),DARK)
    last = t[-101:]
    top = helix(last,.14,3.03)
    rim = top.copy()
    rim[:,2] = 58.03
    strip(top,rim,IVORY)
    # Level coping and the recessed roof behind it.
    add(so.lathe(center,[(19.41,57.94),(19.46,58.26),(19.17,58.26),(19.17,55.85)],100))
    stack(center,18.65,55.84,56.04,ALUMINUM)
    dome = [-1.15,-9.8]
    add(so.lathe(dome,[(12.7,56),(11.5,58.1),(8.0,60.2),(4,61.8),(.6,62.35)],36),SKY)
    for a in np.arange(12)*np.pi/6:
        add(so.tube([[dome[0]+r*np.cos(a),dome[1]+r*np.sin(a),z] for r,z in
                     [(12.7,56),(11.5,58.2),(8,60.3),(4,61.9),(.6,62.45)]],.115,5),ALUMINUM)

    # Northern monitor and windowed bridge. Recess the glazed band behind the lip.
    monitor = [-7.18,23.25]
    stack(monitor,8.64,25.55,41.55)
    stack(monitor,7.95,41.51,44.45,GLAZING)
    for a in np.arange(40)*np.pi/20:
        stack(monitor+np.array([np.cos(a),np.sin(a)])*7.95,.052,41.46,44.47,ALUMINUM,6)
    stack(monitor,8.56,44.45,46.15)
    stack(monitor,6.1,46.15,46.72,SKY)
    box(-1.9,9,12.6,19.4,39.65,46.8)
    box(-2.5,6.2,7.3,13.8,41.2,61.12)
    # Rear annex. Smooth limestone panels and a narrow glazed vertical slot.
    box(8.94,16.13,11.14,30.28,25.55,72.65)
    box(8.8,19.1,7.9,22.1,72.65,73.18,ALUMINUM)
    for y in (3.25,27.5):
        box(3.35,y,.14,1.82,44.1,71.95,GLAZING)
        for z in np.arange(45,71,3.75):
            box(3.25,y,.18,1.9,z,z+.19)
    for z in np.arange(49,72,4):
        box(3.33,16.1,.09,30.15,z,z+.047,ALUMINUM)

    # Fifth Avenue entrance, a deep canopy above a setback glass lobby.
    box(-10,4.8,5.62,25.6,25.55,37.25,GLAZING)
    for y in np.arange(-7.85,17.1,1.41):
        box(-12.84,y,.16,.085,32.45,37.45,ALUMINUM)
    for z in [33.36,35.9,36.9]:
        box(-12.85,4.8,.16,25.6,z,z+.085,ALUMINUM)
    for y in [1.2,2.6,4,5.4]:
        box(-12.99,y,.085,.057,34,34.85,WHITE)
    box(-10.48,5.27,11.96,27.58,37.15,39.83)
    stack([-10.48,-8.52],5.98,37.15,39.83)
    stack([-11.42,-18.34],7.84,25.55,39.82)
    box(-15.92,14.94,.82,4.7,25.55,37.5)
    add(inscription(),DARK)
    out=[]
    for color, pieces in parts.items():
        a=np.concatenate(pieces)
        a[:,:,:2]=a[:,:,:2]@np.stack([E,N])+C
        out.append((a,color))
    return out,dict(far=(8,True))
