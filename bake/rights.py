"""Floor area the zoning allows and nobody has built -> site/rights.bin
From the city's tax-lot file (PLUTO), which gives each lot's area, the floor area standing on it and the most its zoning allows: the larger of the residential, commercial and manufacturing limits, times the lot's area.
Each lot is drawn as a block holding the unused floor area, in 3.2 m floors over three fifths of the lot, standing on the tallest roof there. It is a quantity, not a design: PLUTO doesn't record
rights already sold to a neighbor, and height limits, yards, landmark rules or a split zone may leave less room. Needs raw/review/far.csv (fetch_far below), raw/lots and work/lots_wkb.npy."""
import sys; sys.path.insert(0,'bake'); import os,json,gzip,struct,subprocess,collections,numpy as np,pandas as pd,shapely as sh,planim
from dem_check import at
FT=.3048; LEAST=10000; MOST=5*43560; FLOOR=3.2; COVER=.6
COLS='bbl,address,zonedist1,splitzone,lotarea,bldgarea,residfar,commfar,affresfar,mnffar,histdist,landmark,landuse,bldgclass,ownertype,version'
def fetch():
    os.makedirs('raw/review',exist_ok=True); subprocess.run(['curl','-sf','-m','900','-G','-A','city-model/1.0','https://data.cityofnewyork.us/resource/64uk-42ks.csv','--data-urlencode','$select='+COLS,'--data-urlencode','$limit=900000','--data-urlencode','$order=bbl','-o','raw/review/far.csv'],check=True)
def table():
    P=pd.read_csv('raw/review/far.csv',low_memory=False).drop_duplicates('bbl'); P['bbl']=P.bbl.astype('int64'); C=collections.Counter()
    far=P[['residfar','commfar','mnffar']].apply(pd.to_numeric,errors='coerce').fillna(0).max(axis=1); P['far']=far; P['allow']=far*P.lotarea; P['free']=P.allow-P.bldgarea.fillna(0)
    def drop(why,m):
        nonlocal P; m=m.reindex(P.index).fillna(False); C[why]=int((m&(P.free>=LEAST)).sum()); P=P[~m]
    drop('no limit on file',~(P.far>0)); drop('parks and open space',P.landuse.eq(9)|P.bldgclass.str[0].isin(['Q','Z'])); drop('public land',P.ownertype.isin(['C','M','O','P']))
    drop('rail, airports, utilities, streets and water',P.landuse.eq(7)|P.bldgclass.str[0].isin(['T','U'])|P.bldgclass.isin(['V1'])&P.zonedist1.isna()|P.bldgclass.eq('Y'))
    drop('individual landmarks',P.landmark.notna()); drop('over five acres',P.lotarea>MOST); P=P[P.free>=LEAST]; print(len(P),dict(C)); return P
def main():
    P=table(); import future; B=pd.read_pickle('work/attrs.pkl'); W=np.load('work/lots_wkb.npy',allow_pickle=True); K={int(b):i for i,b in enumerate(np.load('work/lots.npz')['b'])}
    n=future.filed(); busy=set(pd.to_numeric(n.bbl,errors='coerce').dropna().astype('int64')); m=P.bbl.isin(busy); print('already being built on',m.sum()); P=P[~m]
    D=pd.read_pickle('work/newer/drawn.pkl').drop_duplicates('bin').set_index('bin').top; B['top']=np.nan_to_num(D.reindex(B.bin.astype(int)).values); T=B.groupby('bbl').top.max(); bins=B.sort_values('top',ascending=False).drop_duplicates('bbl').set_index('bbl').bin
    O=[];miss=odd=gap=0; adr=[]; zone=sorted(P.zonedist1.dropna().unique()); Z={z:i for i,z in enumerate(zone)}
    for r in P.itertuples():
        i=K.get(r.bbl)
        if i is None: miss+=1; continue
        g=sh.from_wkb(W[i]); X=sh.get_coordinates(g)
        if abs(X[:,0]).max()<200: g=sh.transform(g,lambda q:planim.model(q)[:,:2])
        g=max(sh.get_parts(sh.make_valid(g)),key=lambda q:q.area); hb=T.get(r.bbl,0.) or 0
        if not .8<g.area*10.7639/r.lotarea<1.25: odd+=1; continue      # the outline and the lot area on file disagree
        if hb>4 and not r.bldgarea>0: gap+=1; continue      # a building stands there, but the file has no floor area for it
        lo,hi=0.,40.
        for _ in range(18):
            c=(lo+hi)/2; lo,hi=(c,hi) if g.buffer(-c,join_style=2).area>COVER*g.area else (lo,c)
        q=g.buffer(-lo,join_style=2).simplify(.5); q=max(sh.get_parts(q),key=lambda t:t.area) if not q.is_empty else None
        if q is None or q.geom_type!='Polygon' or q.area<20: miss+=1; continue
        h=r.free/10.7639/q.area*FLOOR; c=q.representative_point(); z=at(np.array([c.x]),np.array([c.y]))[0]; z=0. if z!=z else float(z); b=z+max(0.,float(T.get(r.bbl,0.) or 0)); E=np.asarray(sh.geometry.polygon.orient(q).exterior.coords)[:-1]
        fl=(1 if str(r.splitzone).lower()=='true' else 0)|(2 if isinstance(r.histdist,str) else 0)
        O.append((int(bins.get(r.bbl,0) or 0),r.free,r.allow,r.bldgarea if r.bldgarea==r.bldgarea else 0,b,h,Z.get(r.zonedist1,0),fl,E,r.bbl,str(r.address) if isinstance(r.address,str) else ''))
    print(len(O),'lots drawn',miss,'without an outline',odd,'whose outline and area disagree',gap,'with a building but no floor area'); O.sort(key=lambda o:(int(o[8][0][0]//2000),int(o[8][0][1]//2000)))
    from future import title
    H=dict(n=len(O),zones=zone,version=str(P.version.iloc[0]),total=int(sum(o[1] for o in O)),least=LEAST,bin=[o[0] for o in O],bbl=[o[9] for o in O],free=[int(round(o[1],-2)) for o in O],allow=[int(round(o[2],-2)) for o in O],built=[int(round(o[3],-2)) for o in O],b=[round(o[4]*10) for o in O],h=[round(o[5]*10) for o in O],z=[o[6] for o in O],f=[o[7] for o in O],c=[len(o[8]) for o in O],a=[title(o[10]) for o in O])
    xy=[];
    for o in O: V=np.round(o[8]*10).astype(int); xy+=V[0].tolist()+np.diff(V,axis=0).ravel().tolist()
    H['xy']=xy; open('site/rights.bin','wb').write(gzip.compress(json.dumps(H,separators=(',',':')).encode(),9,mtime=0)); print(os.path.getsize('site/rights.bin')//1024,'KB',H['total']/1e6,'million sq ft'); h=np.array(H['h'])/10; print('block heights',np.percentile(h,[5,50,90,99,100]).round(1))
    for k in np.argsort(h)[-8:]: print(H['a'][k],zone[H['z'][k]],H['free'][k],h[k])
if __name__=='__main__': fetch() if 'fetch' in sys.argv else main()
