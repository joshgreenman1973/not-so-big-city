"""Building pieces mapped by OpenStreetMap contributors (building:part), turned into triangles. Every piece has an outline, a height, sometimes a height it
starts at, and a roof form. raw/osmparts/parts.json comes from fetch_parts.py. Used by shapes.py."""
import sys; sys.path.insert(0,'bake')
import json,re,numpy as np,shapely as sh,shapely.affinity as af,mapbox_earcut as ec,planim
def num(v):
    if v is None: return None
    m=re.match(r"\s*(-?\d+(?:\.\d+)?)\s*(m|ft|feet|')?",str(v).lower()); 
    if not m: return None
    x=float(m[1]); return x*.3048 if m[2] in('ft','feet',"'") else x
CARD={k:i*22.5 for i,k in enumerate('N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split())}
def geom(e):
    if e['type']=='way':
        g=e.get('geometry') or []; return sh.Polygon([(q['lon'],q['lat']) for q in g]) if len(g)>3 else None
    O=[];I=[]
    for m in e.get('members',[]):
        if m.get('geometry') and m['type']=='way' and len(m['geometry'])>1: (I if m.get('role')=='inner' else O).append(sh.LineString([(q['lon'],q['lat']) for q in m['geometry']]))
    if not O: return None
    P=sh.union_all(list(sh.ops.polygonize(O))); H=list(sh.ops.polygonize(I)); return P.difference(sh.union_all(H)) if H else P
SH=dict(gabled='gabled',hipped='hipped',pyramidal='pyramidal',skillion='skillion',round='round',dome='dome',onion='onion',mansard='mansard',cone='cone',conical='cone',round_pyramidal='dome',round_gabled='round',side_hipped='hipped',apse_gabled='gabled',gambrel='gambrel',**{'half-hipped':'hipped'})
def read(path='raw/osmparts/parts.json',outlines=False):
    "building parts, or with outlines=True whole buildings that have no part tag"
    out=[]
    for e in json.load(open(path))['elements']:
        t=e.get('tags') or {}
        if (t.get('building:part') in (None,'no'))!=outlines or outlines and t.get('building') in (None,'no') or t.get('location')=='underground' or t.get('demolished:building'): continue
        try: g=geom(e)
        except Exception: continue
        if g is None or g.is_empty: continue
        g=sh.make_valid(sh.transform(g,planim.model)); lv=num(t.get('building:levels')); h=num(t.get('height')); z0=num(t.get('min_height')); ml=num(t.get('building:min_level')); s=SH.get(t.get('roof:shape'),'flat'); rh=num(t.get('roof:height'))
        if z0 is None: z0=ml*3.4 if ml else 0.
        if h is None: h=lv*3.4+(rh or 0) if lv else None
        if h is None or h-z0<.05: continue
        d=t.get('roof:direction'); d=CARD.get(d,num(d)) if d is not None else None
        for p in sh.get_parts(g):
            if p.geom_type=='Polygon' and p.area>.3: out.append(dict(id=f"{e['type'][0]}{e['id']}",g=sh.normalize(sh.remove_repeated_points(p,.02)),z0=z0,z1=h,s=s,rh=rh,dir=d,across=t.get('roof:orientation')=='across',ang=num(t.get('roof:angle')),bin=t.get('nycdoitt:bin'),kind=t.get('building:part'),t=t))
    return out
def tri(P):
    "polygon with holes -> (n,3,2), counterclockwise"
    v=np.concatenate([np.asarray(r.coords)[:-1] for r in (P.exterior,*P.interiors)]); e=np.cumsum([len(r.coords)-1 for r in (P.exterior,*P.interiors)]).astype(np.uint32); T=v[ec.triangulate_float64(v,e).reshape(-1,3)]
    a=T[:,1]-T[:,0];b=T[:,2]-T[:,0]; c=a[:,0]*b[:,1]-a[:,1]*b[:,0]; T=T[abs(c)>1e-6]; c=c[abs(c)>1e-6]; T[c<0]=T[c<0][:,::-1]; return T
def up(P,z): T=tri(P); return np.concatenate([T,np.full(T.shape[:2]+(1,),z)],2) if np.isscalar(z) else np.concatenate([T,z(T.reshape(-1,2)).reshape(len(T),3,1)],2)
def rings(P): return [np.asarray(r.coords)[:-1] for r in (sh.geometry.polygon.orient(P).exterior,*sh.geometry.polygon.orient(P).interiors)]
def walls(P,z0,z1,brk=()):
    "z1: a number or a height function; brk: lines where the roof's slope changes"
    out=[]
    for R in rings(P):
        A,B=R,np.roll(R,-1,0)
        for a,b in zip(A,B):
            ts=[0.,1.]
            for n,c in brk:
                p,q=a@n-c,b@n-c
                if p*q<0: ts.append(p/(p-q))
            ts=sorted(ts)
            for s,e in zip(ts,ts[1:]):
                if e-s<1e-6: continue
                u,v=a+(b-a)*s,a+(b-a)*e; zu,zv=(z1,z1) if np.isscalar(z1) else z1(np.array([u,v])); lo=z0
                if zu-lo>.01 or zv-lo>.01: out+=[[[*u,lo],[*v,lo],[*v,max(zv,lo)]],[[*u,lo],[*v,max(zv,lo)],[*u,max(zu,lo)]]]
    return np.array(out,float).reshape(-1,3,3)
def box(P):
    "frame along the longer side of the tightest box: axis u (long), v (across), center, half sizes"
    c=np.asarray(sh.minimum_rotated_rectangle(P).exterior.coords)[:4]; a,b=c[1]-c[0],c[2]-c[1]; 
    if np.hypot(*a)<np.hypot(*b): a,b=b,a
    L,W=np.hypot(*a),np.hypot(*b); u=a/L; return u,np.array([-u[1],u[0]]),c.mean(0),L/2,W/2
def cut(P,hp):
    "split the polygon by lines n.x=c"
    Q=[P]
    for n,c in hp:
        o=np.array(n)*c; d=np.array([-n[1],n[0]]); far=4e3; H=sh.Polygon([o+d*far,o-d*far,o-d*far+np.array(n)*far,o+d*far+np.array(n)*far]); N=[]
        for q in Q:
            for r in (q.intersection(H),q.difference(H)): N+=[s for s in sh.get_parts(r) if s.geom_type=='Polygon' and s.area>.01]
        Q=N
    return Q
def shrink(P,prof):
    "rings scaled toward the middle: prof = [(scale, height)]"
    R=np.asarray(sh.geometry.polygon.orient(sh.Polygon(P.exterior)).exterior.coords)[:-1]; c=np.asarray(P.centroid.coords[0]); L=[np.c_[c+(R-c)*s,np.full(len(R),z)] for s,z in prof]; out=[]
    for A,B in zip(L,L[1:]):
        for i in range(len(R)):
            j=(i+1)%len(R); out+=[[A[i],A[j],B[j]],[A[i],B[j],B[i]]]
    T=np.array(out,float); k=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); return T[k>1e-5]
def mesh(q,bottom=True):
    """-> (n,3,3) triangles facing out, heights above the building's ground"""
    P,z0,z1,s=q['g'],q['z0'],q['z1'],q['s']; u,v,c,hu,hv=box(P); rh=q['rh']
    if q['across'] and s in('gabled','hipped','round','gambrel'): u,v,hu,hv=v,-u,hv,hu
    if s=='flat': z=z1; O=[walls(P,z0,z),up(P,z)]
    elif s=='skillion':
        rh=min(rh if rh is not None else 2*hv*np.tan(np.radians(q['ang'] or 15)),z1-z0); d=np.array([np.sin(np.radians(q['dir'])),np.cos(np.radians(q['dir']))]) if q['dir'] is not None else v; R=np.concatenate(rings(P))@d; a,b=R.min(),R.max(); f=lambda X:z1-rh*(np.asarray(X)@d-a)/max(b-a,.01); O=[walls(P,z0,f),up(P,f)]
    elif s in('gabled','hipped','round','gambrel','mansard'):
        d=q['dir']
        if d is not None and s!='mansard':   # the way one slope faces: across the ridge
            w=np.array([np.sin(np.radians(d)),np.cos(np.radians(d))])
            if abs(w@u)>abs(w@v): u,v,hu,hv=v,-u,hv,hu
        rh=min(rh if rh is not None else hv if s=='round' else hv*np.tan(np.radians(q['ang'] or 35)),z1-z0); e=z1-rh; m=c@v; k=c@u; V=lambda X:abs(np.asarray(X)@v-m)/hv; U=lambda X:(hu-abs(np.asarray(X)@u-k))/hv
        if s=='gabled': f=lambda X:e+rh*np.clip(1-V(X),0,1); hp=[(v,m)]
        elif s=='gambrel': f=lambda X:e+rh*np.interp(V(X),[0,.55,1],[1,.62,0]); hp=[(v,m),(v,m-hv*.55),(v,m+hv*.55)]
        elif s=='round': a=np.linspace(-1,1,13)[1:-1]; a=np.sin(a*np.pi/2); xs=np.r_[-1,a,1]; ys=np.sqrt(np.clip(1-xs**2,0,1)); f=lambda X:e+rh*np.interp((np.asarray(X)@v-m)/hv,xs,ys); hp=[(v,m+hv*x) for x in a]
        elif s=='hipped':
            f=lambda X:e+rh*np.clip(np.minimum(1-V(X),U(X)),0,1); hp=[(v,m)]; r=2**-.5
            for a in(1,-1):
                for b in(1,-1): n=(u*a+v*b)*r; corner=c+u*a*hu+v*b*hv; w=(u*a-v*b)*r; hp.append((w,corner@w))
        else: f=None
        if s=='mansard':
            i=P.buffer(-min(hv*.45,rh*.6),join_style=2); 
            if i.is_empty or i.geom_type!='Polygon' or P.interiors: O=[walls(P,z0,z1),up(P,z1)]
            else:
                f=lambda X:e+rh*np.clip(sh.distance(sh.points(X),P.exterior)/max(min(hv*.45,rh*.6),.1),0,1); O=[walls(P,z0,e),up(i,z1)]
                g=P.difference(i); O.append(up(g,f)) if g.geom_type=='Polygon' else None
        else: O=[walls(P,z0,f,hp)]+[up(x,f) for x in cut(P,hp)]
    else:
        rh=min(rh if rh is not None else (hv if s=='dome' else hv*2.2 if s=='onion' else hv*1.2),z1-z0); e=z1-rh
        if s in('pyramidal','cone'): pr=[(1,e),(0,z1)]
        elif s=='dome': a=np.linspace(0,np.pi/2,8); pr=list(zip(np.cos(a),e+rh*np.sin(a)))
        else: pr=[(1,e),(1.1,e+.12*rh),(1.12,e+.25*rh),(1.0,e+.4*rh),(.75,e+.53*rh),(.45,e+.65*rh),(.2,e+.8*rh),(0,z1)]
        O=[walls(P,z0,e),shrink(P,pr)]
    if bottom and z0>.6: T=up(P,z0); O.append(T[:,::-1])
    O=[o for o in O if o is not None and len(o)]; return np.concatenate(O) if O else np.zeros((0,3,3))
