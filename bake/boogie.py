"""Street lines for the painting view -> site/boogie.bin. Centerlines from the city (data.cityofnewyork.us/d/inkn-q76z), joined by street name, in three ranks: main, middle and side streets."""
import sys; sys.path.insert(0,'bake'); import numpy as np,shapely as sh,pandas as pd,planim,gzip,json
d=pd.read_csv('raw/cscl.csv.gz',low_memory=False); num=lambda c:pd.to_numeric(d[c],errors='coerce'); d['rw']=num('rw_type'); d['w']=num('streetwidth').fillna(30); d['l']=num('number_travel_lanes').fillna(1); d=d[d.rw.isin([1,2,3])&(d.nonped.astype(str).str.strip()!='D')|d.rw.isin([2,3])]; g=sh.from_wkt(d.the_geom.values); g=sh.transform(g,planim.model); d=d.assign(g=g); R=[]
for (n,b),q in d.groupby([d.full_street_name.fillna('?'),'boroughcode']):
    m=sh.line_merge(sh.union_all(q.g.values)); w=np.average(q.w,weights=sh.length(q.g.values)+.1); hw=(q.rw>=2).mean()>.5; L=sh.length(m)
    for p in sh.get_parts(m):
        k=0 if hw and L>800 or w>=58 and L>1200 else 1 if (w>=42 or q.l.mean()>=2) and L>900 or L>5000 else 2; p=sh.simplify(p,4); c=np.round(sh.get_coordinates(p)).astype(int)
        if p.length>25 and c.min()>0 and c.max()<48000: R.append((k,-L,c))
R.sort(key=lambda r:(r[0],r[1])); n=np.array([len(r[2]) for r in R],'<u2'); k=np.array([r[0] for r in R],'u1'); xy=np.concatenate([r[2] for r in R]).astype('<u2'); raw=np.array([len(n),len(xy)],'<u4').tobytes()+n.tobytes()+(b'\0\0' if len(n)%2 else b'')+xy.tobytes()+k.tobytes(); z=gzip.compress(raw,9,mtime=0); open('site/boogie.bin','wb').write(z); print(len(n),'lines',np.bincount(k),len(xy),'points',len(z)//1024,'KB')
