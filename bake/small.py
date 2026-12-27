"""Finished buildings under 46 feet that no map outlines yet, mostly houses.
Each filing's address goes through the city's address finder to its tax lot. Where the lot already holds a building of about the filed height, it's left alone.
Where the lot is empty, or still shows the building that was torn down, a plain box goes up: the width and depth in the city's tax-lot file, or the filed floor area
divided by its floors, set back from the street as far as its neighbors are."""
import json,os,re,subprocess,urllib.parse,numpy as np,shapely as sh,planim
from concurrent.futures import ThreadPoolExecutor
W=dict(ST='STREET',AVE='AVENUE',AV='AVENUE',BLVD='BOULEVARD',PL='PLACE',RD='ROAD',DR='DRIVE',CT='COURT',LN='LANE',E='EAST',W='WEST',N='NORTH',S='SOUTH',PKWY='PARKWAY',TER='TERRACE',CAPODANO='CAPODANNO')
BORO={1:'Manhattan',2:'Bronx',3:'Brooklyn',4:'Queens',5:'Staten Island'}
PL='https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/MAPPLUTO/FeatureServer/0/query'
F='BBL,Address,LotArea,BldgArea,YearBuilt,NumFloors,NumBldgs,BldgClass,BldgFront,BldgDepth,OwnerName,LandUse'
def norm(t): t=re.sub(r'(?<=\d)(ST|ND|RD|TH)\b','',re.sub(r'\s+',' ',str(t).upper().replace('.',' ')).strip()); return ' '.join(W.get(w,w) for w in t.split())
def get(u,q):
    for _ in range(4):
        try: return json.loads(subprocess.run(['curl','-s','-m','40','-A','city-model/1.0',u+'?'+urllib.parse.urlencode(q)],capture_output=True,text=True).stdout)
        except ValueError: pass
    return {}
def fetch(Q):
    "address, lot and neighbors for each filing; kept in raw/newer/small.json"
    p='raw/newer/small.json'; K=json.load(open(p)) if os.path.exists(p) else {}
    J={q['job_filing_number'][:9]:int(q['bin'][0])*10**9+int(q['block'])*10**4+int(q['lot']) for q in json.load(open('raw/newer/now.json')) if str(q.get('block') or '').isdigit() and str(q.get('lot') or '').isdigit() and str(q.get('bin') or '')[:1].isdigit()}
    def one(r):
        o={}; j=get('https://geosearch.planninglabs.nyc/v2/search',dict(text=f'{r.addr}, {BORO[int(r.bin)//10**6]}',size=3))
        for f in j.get('features',[]):
            a=f['properties'].get('addendum',{}).get('pad') or {}
            if norm(f['properties'].get('label','').split(',')[0])==norm(r.addr) and int(a.get('bbl') or 0)//10**9==int(r.bin)//10**6: o=dict(bbl=int(a['bbl']),bin=int(a.get('bin') or 0),at=f['geometry']['coordinates']); break
        if 'bbl' not in o and not r.bbl==r.bbl and J.get(r.job): o['bbl']=J[r.job]
        lo,la=o.get('at') or ((r.hlon,r.hlat) if r.hlat==r.hlat else (r.lon,r.lat))
        o['near']=get(PL,dict(where='1=1',geometry=f'{lo},{la}',geometryType='esriGeometryPoint',inSR=4326,spatialRel='esriSpatialRelIntersects',distance=40,units='esriSRUnit_Meter',outFields=F,outSR=4326,f='json')).get('features') or []
        if o.get('bbl') and not any(f['attributes']['BBL']==o['bbl'] for f in o['near']):
            z=(get(PL,dict(where=f"BBL={o['bbl']}",outFields=F,outSR=4326,f='json')).get('features') or [])[:1]      # the filing's lot isn't under its map point, so ask for it by number, then for what's around it
            if z: c=np.mean(z[0]['geometry']['rings'][0],axis=0); o['near']=z+[f for f in get(PL,dict(where='1=1',geometry=f'{c[0]},{c[1]}',geometryType='esriGeometryPoint',inSR=4326,spatialRel='esriSpatialRelIntersects',distance=40,units='esriSRUnit_Meter',outFields=F,outSR=4326,f='json')).get('features',[]) if f['attributes']['BBL']!=o['bbl']]; o['moved']=1
        return r.job,o
    todo=[r for r in Q.itertuples() if not (K.get(r.job) or {}).get('near') or 'bbl' not in K[r.job] and J.get(r.job) and not r.bbl==r.bbl]
    with ThreadPoolExecutor(8) as e: K.update(dict(e.map(one,todo)))
    json.dump(K,open(p,'w')); return K
def poly(f): return sh.make_valid(sh.union_all([sh.make_valid(sh.Polygon(planim.model(np.array(q)[:,:2])[:,:2])) for q in f['geometry']['rings'][:1]]))
def box(z,lots,p,w0,d0,need,others):
    "a house on lot z: which side is the street, how far back the neighbors stand, whether they touch the lot line"
    z=max(sh.get_parts(z),key=lambda q:q.area); X=np.asarray(z.minimum_rotated_rectangle.exterior.coords)[:4]; c=X.mean(0); S=[]
    for k in range(4):
        a,b=X[k],X[(k+1)%4]; L=np.hypot(*(b-a)); u=(b-a)/L; n=np.array([-u[1],u[0]])
        if (c-a)@n<0: n=-n
        q=[sh.Point(a+u*L*f-n*2.5) for f in (.15,.35,.5,.65,.85)]; S.append((sum(any(g.contains(t) for g in lots) for t in q)>2,sh.LineString([a,b]).distance(p),k,a,u,n,L))
    s=min(S,key=lambda t:(t[0],t[1])); a,u,n,L=s[3:]; D=z.minimum_rotated_rectangle.area/L; loc=lambda g:((sh.get_coordinates(g)-a)@u,(sh.get_coordinates(g)-a)@n)
    N=[(q,*loc(q)) for q in others if q.area>35]; R=sorted((min(abs(x.min()-L),abs(x.max())),y.min()) for q,x,y in N if x.max()>-22 and x.min()<L+22 and -1.5<y.min()<13 and y.max()<40)[:4]; back=float(np.clip(np.median([r[1] for r in R]),0,12)) if R else 4.5
    w=min(w0,L) if w0 and 3<w0<=L+.8 else L if L<7.4 else max(5.5,L-(2.5 if L<13 else 4.6)); w=min(w,max(12.,1.5*need**.5)) if need else min(w,15.); d=d0 if d0 and 4<d0<D+1 else need/w if need else 0
    if not d: return None
    if need>.7*z.area: g=z.buffer(-.1,join_style=2); g=g.difference(sh.union_all([q.buffer(.05) for q in others])) if others else g; g=max(sh.get_parts(g),key=lambda q:q.area); return g if g.area>.6*need else None
    if need and not (w0 and d0) and d>.72*D: w=min(L,need/(.72*D)); d=need/w
    d=min(d,D-.2); back=min(back,max(0,D-d-min(6,.35*(D-d)))); t=lambda side:any((abs(x.max())<.7 if side==0 else abs(x.min()-L)<.7) and y.min()<back+d and y.max()>back for q,x,y in N); l,r=t(0),t(1)
    x0=0 if l and not r else L-w if r and not l else (L-w)/2; best=None; off=sh.union_all([q.buffer(.05) for q in others]) if others else None
    for x_,b_ in [(x0,back)]+[(x,b) for b in (back,0,max(0,D-d-.2)) for x in (x0,0,L-w,(L-w)/2)]:      # the usual place first, then wherever on the lot it fits
        P=a+u*x_+n*b_; g=sh.Polygon([P,P+u*w,P+u*w+n*d,P+n*d]).intersection(z.buffer(.05)); g=g.difference(off) if off is not None else g
        if g.is_empty: continue
        g=max(sh.get_parts(g),key=lambda q:q.area)
        if g.geom_type=='Polygon' and g.area>max(28,.62*w*d) and g.buffer(-1.8).area>0: return g
        if g.geom_type=='Polygon' and g.area>max(28,.5*w*d) and g.buffer(-1.8).area>0 and (best is None or g.area>best.area): best=g
    return best
def place(Q,K,fp,ar,top,H,yr,ed,gone,extra,fix,bins):
    """what to do about each filing: (kind, row, building index or indexes, outline, tax lot).
    stands: a building of about that height, or taller, is on the lot. new: nothing is there. replace: the map still has the building that came down. cleared: finished before the 2017 survey, and nothing stood there by then"""
    T=sh.STRtree(fp); ex=[e['g'] for e in extra]; ET=sh.STRtree(ex); R=[]; new=[]
    rows=[]
    for r in Q.itertuples():
        o=K.get(r.job) or {}; nr=o.get('near') or []; at=o.get('at') or ((r.hlon,r.hlat) if r.hlat==r.hlat else (r.lon,r.lat)); p=sh.Point(planim.model(np.array([at]))[0][:2])
        G=[(f['attributes'],poly(f)) for f in nr]; by=lambda t:next(((a,g) for a,g in G if t(a,g)),None)
        z=(by(lambda a,g:a['BBL']==o['bbl']) if 'bbl' in o else None) or (by(lambda a,g:a['BBL']==r.bbl) if r.bbl==r.bbl else None) or by(lambda a,g:norm(a['Address'])==norm(r.addr)); how='lot' if z else 'point'; z=z or by(lambda a,g:g.contains(p)); rows.append((r,o,p,G,z,how))
    rows.sort(key=lambda t:-pd_(t[0].date))      # the newest filing at an address wins
    seen=set()
    for r,o,p,G,z,how in rows:
        i=bins.get(int(o.get('bin') or 0),-1); i=i if i>=0 else bins.get(int(r.bin),-1); y=int(r.date[:4])
        if not z: R.append(('no lot',r,None,None,None)); continue
        a,g=z; key=(a['BBL'],norm(r.addr)); 
        if key in seen: R.append(('twice',r,None,None,None)); continue
        seen.add(key); v=[k for k in T.query(g,'intersects') if k not in gone]; f=[sh.area(sh.intersection(fp[k],g)) for k in v]; inn=[k for k,q in zip(v,f) if q>.45*ar[k] or q>.45*g.area or q>.25*g.area and 0<yr[k]<y-6]
        if [k for k in ET.query(g,'intersects') if sh.intersection(ex[k],g).area>.3*ex[k].area]: R.append(('stands',r,None,None,None)); continue
        m=i if i>=0 and i not in gone else max(inn,key=lambda k:ar[k],default=-1); ft=r.ft
        if m>=0 and (abs(top[m]-ft)<8 or top[m]>.72*ft): R.append(('stands',r,m,None,None)); continue
        big=[k for k in inn if top[k]>.72*ft or abs(top[k]-ft)<8]
        if big and ar[big].sum()>60: R.append(('stands',r,big[0],None,None)); continue
        if y<2014: R.append(('cleared' if m<0 else 'stands',r,m if m>=0 else None,None,None)); continue
        if m in fix: R.append(('stands',r,m,None,None)); continue
        old=[k for k in inn if ar[k]>=60 or k==m and (ar[k]>=45 or not H[k] or yr[k]>=y-6)]; old+=[m] if m>=0 and not H[m] and m not in old else []; keep=[fp[k] for k in T.query(g.buffer(28),'intersects') if k not in gone and k not in old]+[e for e in [ex[k] for k in ET.query(g.buffer(28),'intersects')]]+[q for q in new if q.distance(g)<28]
        sf=r.sf/10.764 if r.sf==r.sf and r.sf>0 else 0; b_=(a['BldgArea'] or 0)/10.764; ok=(a['YearBuilt'] or y)>=y-10 or sf and b_ and .7<b_/sf<1.4; fl=max(1.,r.fl or 0); w0,d0=((a['BldgFront'] or 0)*.3048,(a['BldgDepth'] or 0)*.3048) if ok else (0,0); s_=sf if sf/fl>45 else b_ if ok else sf; need=s_/fl if s_ else 0
        if w0*d0 and s_ and not .45<w0*d0*fl/s_<2.2: w0=d0=0
        if how=='point' and not (g.area<900): R.append(('no lot',r,None,None,None)); continue
        if not need and not w0*d0: R.append(('no size',r,None,None,None)); continue
        o_=bins.get(int(r.bin),-1); old=sorted(set(old+([o_] if o_>=0 and o_ not in gone else [])),key=lambda k:(k!=o_,-ar[k])); k=old[0] if old else None      # the filing's own number first: it can't be used twice
        if len(old)==1 and H[k] and .75<ar[k]/(need or w0*d0)<1.35: R.append(('raise',r,old,fp[k],a['BBL'])); continue      # same size as the outline on file, so the outline stays and only the height changes
        q=box(g,[t for _,t in G],p,w0,d0,need,keep)
        if q is None: R.append(('no room',r,None,None,None)); continue
        new.append(q); R.append(('replace' if old else 'new',r,old or None,q,a['BBL']))
    return R
def pd_(d): return int(d.replace('-',''))
