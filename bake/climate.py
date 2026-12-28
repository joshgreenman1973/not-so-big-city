"""Usage: climate.py. Writes site/climate.bin, the climate changes in the 20-year view.
On record: empty street-tree spaces (NYC Parks), porous concrete strips at final design (Department of Environmental Protection), city plazas. Guessed: which curb a strip runs along, where shade sails stand, the lines of the flood walls between their published end points."""
import sys; sys.path[:0]=['bake']; import json, gzip, pickle, numpy as np, shapely as sh, shapes, planim
from shapes import at
xy=lambda L: planim.model(np.array(L,float))
def poly(n): k,g,f,s=pickle.load(open(f'work/pl_{n}.pkl','rb')); g=sh.make_valid(sh.from_wkb(g)); return np.asarray(k),g
def main():
    shapes.init(); fp=shapes.fp; T=sh.STRtree(fp)
    # ---- trees
    E=xy([q['geometry']['coordinates'] for q in json.load(open('raw/climate/empty.json'))]); P=sh.points(E); hit=np.zeros(len(P),bool); hit[T.query(P,'dwithin',.8)[0]]=True
    k,road=poly('roadbed'); R=sh.STRtree(road); r=np.zeros(len(P),bool); r[R.query(P,'intersects')[0]]=True; ok=~hit&~r; Z=at(E[:,0],E[:,1]); ok&=np.isfinite(Z); E=E[ok]; print(len(P),'empty spaces,',int(hit.sum()),'in a building,',int(r.sum()),'in the roadway, kept',len(E))
    cell={}; I=np.floor(E/500).astype(int); O=np.lexsort((I[:,1],I[:,0]))
    for i in O: cell.setdefault(f'{I[i,0]}-{I[i,1]}',[]).extend(np.round((E[i]-I[i]*500)*2).astype(int).tolist())
    # ---- porous concrete along the curb
    G=[q for q in json.load(open('raw/climate/gi.json')) if q.get('asset_type')=='ROW Porous Concrete']; S={}; n=0; feet=0
    for q in G:
        p=sh.Point(xy([q['the_geom']['coordinates']])[0]); i=R.nearest(p); L=float(q.get('asset_leng') or 0)*.3048
        if L<3: continue
        b=road[i].boundary; b=min(sh.get_parts(b),key=lambda t:t.distance(p)) if b.geom_type!='LineString' else b
        if b.distance(p)>15: continue
        s=b.project(p); a,z=max(0,s-L/2),min(b.length,s+L/2); m=max(1,int((z-a)/3)); n+=1; feet+=float(q['asset_leng'])
        for u in np.arange(m)*3+a+1.5:
            c=np.array(b.interpolate(u).coords[0]); e=np.array(b.interpolate(min(u+.6,b.length)).coords[0])-np.array(b.interpolate(max(u-.6,0)).coords[0]); l=np.hypot(*e)
            if l<.9: continue      # around a corner
            e/=l; w=np.array([-e[1],e[0]])*.85; w=w if road[i].contains(sh.Point(c+w)) else -w; c=c+w; S.setdefault(f'{int(c[0]//500)}-{int(c[1]//500)}',[]).extend([int(round(c[0]*10)),int(round(c[1]*10)),int(round(np.degrees(np.arctan2(e[1],e[0]))))])
    print(len(G),'strips on file,',n,'drawn,',round(feet/5280,1),'miles')
    # ---- shade sails on plazas
    k,g=poly('plaza'); g=np.concatenate([sh.get_parts(q) for q in g]); g=np.array([q for q in g if q.geom_type=='Polygon' and 350<q.area<9000]); H=[]; rng=np.random.default_rng(3)
    for q in g:
        i=q.buffer(-5.5)
        if i.is_empty: continue
        i=max(sh.get_parts(i),key=lambda t:t.area); c=[]; x0,y0,x1,y1=i.bounds
        for _ in range(60):
            p=(rng.uniform(x0,x1),rng.uniform(y0,y1)); s=sh.Point(p)
            if i.contains(s) and all(np.hypot(p[0]-o[0],p[1]-o[1])>13 for o in c) and not len(T.query(s.buffer(4),'intersects')): c.append(p)
            if len(c)==(1 if q.area<900 else 3): break
        r_=np.asarray(q.minimum_rotated_rectangle.exterior.coords); a=int(np.degrees(np.arctan2(*(r_[1]-r_[0])[::-1])))
        for p in c: H.append([int(p[0]*10),int(p[1]*10),a])
    print(len(g),'plazas,',len(H),'sails')
    # ---- flood walls: the shore between two published end points, moved inland
    W=[]; k,hy=poly('hydro'); wat=sh.unary_union(hy[(k==15)&(sh.area(hy)>2e5)])
    for name,ends,inl,top,begun in WALLS:
        a,b=xy(ends); box=sh.box(*(np.minimum(a,b)-900),*(np.maximum(a,b)+900)); land=box.difference(wat.buffer(12).buffer(-12)); land=max(sh.get_parts(land),key=lambda q:q.area); land=land.buffer(-inl).buffer(-60).buffer(60); land=max(sh.get_parts(land),key=lambda q:q.area); ring=land.exterior
        s,e=ring.project(sh.Point(a)),ring.project(sh.Point(b)); lo,hi=min(s,e),max(s,e); one=sh.ops.substring(ring,lo,hi); two=sh.LineString(np.r_[np.array(sh.ops.substring(ring,hi,ring.length).coords),np.array(sh.ops.substring(ring,0,lo).coords)]); l=min((one,two),key=lambda q:q.length).simplify(4).segmentize(12); X=np.array(l.coords); z=np.nan_to_num(at(X[:,0],X[:,1]),nan=1.); W.append([name,top,begun,[int(round(v*10)) for v in np.c_[X,z].ravel()]]); print(name,round(l.length/1609.34,2),'miles, ground',z.min().round(1),z.max().round(1),'off at the ends',round(ring.distance(sh.Point(a))),round(ring.distance(sh.Point(b))))
    # the Financial District and Seaport plan: new land up to 200 feet into the river
    a,b=xy(((-74.0128,40.7008),(-73.9990,40.7072))); land=max(sh.get_parts(sh.box(*(np.minimum(a,b)-900),*(np.maximum(a,b)+900)).difference(wat.buffer(12).buffer(-12))),key=lambda q:q.area); u=(b-a)/np.hypot(*(b-a)); v=np.array([u[1],-u[0]]); zone=sh.Polygon([a-v*400,b-v*400,b+v*500,a+v*500]); D=land.buffer(60).difference(land.buffer(1)).intersection(zone); D=max(sh.get_parts(D),key=lambda q:q.area).simplify(4); deck=[int(round(t*10)) for t in np.array(D.exterior.coords)[:-1].ravel()]; print('new shoreline',round(D.area/4047,1),'acres')
    d=dict(deck=deck,trees=cell,strips=S,shade=H,walls=W,n=dict(trees=len(E),strips=n,shade=len(H))); open('site/climate.bin','wb').write(gzip.compress(json.dumps(d,separators=(',',':')).encode(),9,mtime=0)); import os; print(os.path.getsize('site/climate.bin')//1024,'KB')
import shapely.ops; sh.ops=shapely.ops
# name, ends, meters inland, top in meters above sea level (0: no published height used, drawn low), under construction
WALLS=[('East Side Coastal Resiliency',((-73.9855,40.7103),(-73.9737,40.7368)),14,0,1),('Brooklyn Bridge–Montgomery',((-73.9985,40.7087),(-73.9855,40.7103)),14,0,1),('The Battery',((-74.0178,40.7038),(-74.0137,40.7010)),8,0,1),('Staten Island seawall',((-74.0622,40.5945),(-74.1115,40.5475)),45,6.5,0)]
if __name__=='__main__': main()
