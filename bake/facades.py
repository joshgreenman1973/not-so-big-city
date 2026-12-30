"""Wall colors for buildings the landmarks file says nothing about. Recorded first: colors and materials mapped by OpenStreetMap contributors, then materials in the city's facade
inspection filings (buildings over six stories). Everything else is an estimate from building type, age, height and borough. One byte a building: 16 + 60 x how it is known + color.
How: 0 estimated, 1 material filed or mapped and shade estimated, 2 color mapped. Run after reshape.py (it follows the tiles' building order), then far.py."""
import sys; sys.path.insert(0,'bake'); import json,re,gzip,glob,os,numpy as np,pandas as pd,shapely as sh,planim
from multiprocessing import Pool
rng=np.random.default_rng(7)
hx=lambda s:np.array([int(s[i:i+2],16) for i in (1,3,5)],float)
# red to brown brick, tan brick, white and gray brick | limestone and other stone, concrete, brownstone | glass | siding | stucco | metal
PAL=dict(red='#9b5d49 #8a4d3e #a96c55 #7c4a3d #b17a63 #94664f #704438 #a35844'.split(),tan='#c0a27e #b5956f #ccb492 #a88c6a #d2c0a0 #bca98c'.split(),white='#dbd7cb #cdc9be'.split(),gray='#8c857b #6b655e #4a4643'.split(),
 stone='#cfc4ac #d9d0ba #c2b69e #b6ac98 #a9a399'.split(),conc='#a7a39a #b8b3a9 #969289 #c5c0b5'.split(),brown='#7d5848 #8b6655 #6d4c40'.split(),
 glass='#5f7d8a #7f99a4 #496370 #6d8b86 #39464e #92a8b1 #2c3136 #5a4a3f'.split(),
 siding='#e5e3da #e0d7bf #cfc2a6 #c3c5c3 #aab7bf #decf9f #a9b19c #8a7662 #9b9d9b #8d5449 #75838c'.split(),stucco='#d7cdb9 #cab99e #e2dbcd #c6aa8d'.split(),metal='#8b9094 #a9adaf #5e5f60'.split())
COL=[]; AT={}
for k,v in PAL.items(): AT[k]=np.arange(len(COL),len(COL)+len(v)); COL+=v
assert len(COL)<=60; 
def extra(b):
    "a stand-in for the few buildings newer than the city's outlines, or whose landmark material was a mistake"
    # The Prison Ship Martyrs’ Monument is outside the footprint file.
    # Preserve the granite designation (the same code as attributes.mat).
    if int(b)==3388338: return 4
    r=np.random.default_rng(int(b)%2**32).random(); g='glass' if r<.3 else 'red' if r<.6 else 'tan' if r<.75 else 'conc' if r<.87 else 'gray'; return 16+int(AT[g][int(r*997)%len(AT[g])])
def lab(c):
    c=np.atleast_2d(c)/255; c=np.where(c>.04045,((c+.055)/1.055)**2.4,c/12.92)@np.array([[.4124,.2126,.0193],[.3576,.7152,.1192],[.1805,.0722,.9505]])/[.9505,1,1.089]; f=np.where(c>.008856,np.cbrt(c),7.787*c+16/116); return np.c_[116*f[:,1]-16,500*(f[:,0]-f[:,1]),200*(f[:,1]-f[:,2])]
LAB=lab(np.array([hx(c) for c in COL]))
FAM={'brick':['red','tan','white','gray'],'stone':['stone','conc','brown'],'glass':['glass'],'concrete':['conc','stone'],'metal':['metal'],'stucco':['stucco'],'siding':['siding']}
IDS={k:np.concatenate([AT[g] for g in v]) for k,v in FAM.items()}; EVERY=np.arange(len(COL))
NAMED=dict(black='#2b2b2b',white='#e6e3da',beige='#d2c4a2',lightgray='#c4c2bc',lightgrey='#c4c2bc',gray='#8f8d88',grey='#8f8d88',brown='#80563f',red='#9b4a3a',blue='#5b7f98',green='#6d8b76',tan='#c3a67e',silver='#aeb2b4',yellow='#d8c07a',cream='#e2d9bf',darkgray='#5d5b58',darkgrey='#5d5b58',orange='#b8754a',maroon='#6b3830',gold='#c0a05e')
def color(s):
    s=s.strip().lower(); s=NAMED.get(s,s); return hx(s) if re.fullmatch('#[0-9a-f]{6}',s) else hx('#'+''.join(c*2 for c in s[1:])) if re.fullmatch('#[0-9a-f]{3}',s) else None
def near(c,ids): d=((LAB[ids]-lab(c))**2).sum(1); return int(ids[d.argmin()]),float(d.min()**.5)
MATS=dict(brick='brick',masonry='brick',glass='glass',mirror='glass',concrete='concrete',cement_block='concrete',stone='stone',marble='stone',limestone='stone',sandstone='stone',granite='stone',metal='metal',steel='metal',stainless_steel='metal',copper='metal',plaster='stucco',stucco='stucco',wood='siding',vinyl='siding')
def filed(t):
    has=lambda *w:any(x in t for x in w); brick=has('brick'); g=has('glass','curtain wall')
    if g and not brick: return 'glass'
    if brick: return 'brick'
    if has('limestone','granite','marble','natural stone','stone') and not has('masonry load','cavity'): return 'stone'
    if has('masonry'): return 'brick'
    if has('concrete','precast'): return 'concrete'
    if has('stucco','eifs'): return 'stucco'
    if has('metal','aluminum','steel panel'): return 'metal'
def main():
    A=pd.read_pickle('work/attrs.pkl'); n=len(A); fp=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); yr=A.year.fillna(0).values.astype(int); h=np.nan_to_num(A.height_roof.values.astype(float)); bo=(A.bin//1000000).values; cls=A.cls.astype(str).values; main_=A['main'].values.astype(bool)
    fam=np.full(n,'',object); how=np.zeros(n,int); col=np.full(n,-1)
    f=pd.read_csv('raw/facade/fisp.csv').sort_values(['cycle','submitted_on']); f['t']=f.iloc[:,3:].fillna('').astype(str).agg(' '.join,axis=1).str.lower(); f['m']=f.t.map(filed); m=f.dropna(subset='m').drop_duplicates('bin',keep='last').set_index('bin').m; q=A.bin.map(m).values
    ok=pd.notna(q)&(A.bin.values%1000000>0); fam[ok]=q[ok]; how[ok]=1
    E=[e for e in json.load(open('raw/facade/osm.json'))['elements'] if 'center' in e]; xy=planim.model(np.array([[e['center']['lon'],e['center']['lat']] for e in E])); a,b=sh.STRtree(fp).query(sh.points(xy),predicate='within'); best={}
    for i,j in zip(a,b):
        t=E[i]['tags']; mt=MATS.get(t.get('building:facade:material',t.get('building:material','')).lower().split(';')[0]); c=color(t['building:colour']) if 'building:colour' in t else None
        if mt is None and c is None: continue
        s=(t.get('building:part') is None,float(sh.area(fp[j]))); z=best.get(j,{}); z.setdefault('n',[]).append((mt,c)); best[j]=z
    for j,z in best.items():
        ms=[x for x,_ in z['n'] if x]; cs=[c for _,c in z['n'] if c is not None]
        if ms: fam[j]=max(set(ms),key=ms.count); how[j]=max(how[j],1)
        if cs: L=lab(np.array(cs)); mid=cs[int(((L-np.median(L,0))**2).sum(1).argmin())]; k,d=near(mid,IDS[fam[j]] if fam[j] else EVERY); k2,d2=near(mid,EVERY); col[j]=k if d<16 else k2; how[j]=2
    done=how==2; print('filed or mapped material',(how==1).sum(),'mapped color',done.sum())
    # a tall building takes the color of a mapped building like it: same kind of wall where known, nearest in age and height
    don=np.flatnonzero(done&(h>60)); era=lambda y:np.where(y<1700,1930,y); D=np.c_[era(yr[don])/14.,np.log(np.maximum(h[don],20))*3.]; res=np.isin(np.array([c[:1] for c in cls]),list('CDRSAB'))
    isin={k:np.isin(col[don],v) for k,v in IDS.items()}
    for i in np.flatnonzero(~done&(h>75)):
        w=isin[fam[i]].copy() if fam[i] else np.ones(len(don),bool); s=w&(res[don]==res[i]); w=s if s.sum()>25 else w
        if w.sum()<8: continue
        d=((D[w]-[era(yr[i])/14.,np.log(max(h[i],20))*3.])**2).sum(1); o=np.argpartition(d,min(24,len(d)-1))[:24]; col[i]=col[don[w][rng.choice(o)]]
    # attached houses: a neighbor within half a meter
    ma=np.flatnonzero(main_); T=sh.STRtree(fp[ma]); p,q=T.query(fp[ma],predicate='dwithin',distance=.5); att=np.zeros(n,bool); att[ma[p[p!=q]]]=True; print('attached',att.sum())
    def share(i):
        c=cls[i]; k=c[:1]; y=yr[i] if yr[i]>1700 else 1930; B=bo[i]; tw=att[i]
        if A.feature_code.values[i]==5110: return dict(brick=.42,siding=.36,stucco=.14,concrete=.08)
        if B==5 and (k in 'AB' or k=='R' and h[i]<45): return dict(siding=.74,brick=.18,stucco=.08)   # street photos of the island show far more siding than elsewhere
        if B==5 and k in 'CS' and h[i]<45: return dict(siding=.50,brick=.42,stucco=.08)
        if k=='A' and not tw: return dict(siding=.62,stucco=.13,brick=.25) if y<1940 else dict(siding=.42,brick=.47,stucco=.11)
        if k=='A': return dict(brick=.62,brown=.28,stone=.10) if B==1 or c=='A4' else dict(brick=.74,siding=.18,stucco=.08)
        if k=='B' and not tw: return dict(siding=.55,brick=.33,stucco=.12) if y<1940 else dict(brick=.62,siding=.28,stucco=.10)
        if k=='B': return dict(brick=.64,siding=.20,brown=.10,stucco=.06) if y<1940 else dict(brick=.86,siding=.09,stucco=.05)
        if k in 'CS': return dict(brick=.86,brown=.06,stone=.05,stucco=.03) if B<3 else dict(brick=.66,siding=.20,stucco=.08,brown=.06) if y<1915 else dict(brick=.86,stucco=.08,siding=.06)
        if k=='D' or k=='R' and y<2000: return dict(brick=.94,stone=.03,concrete=.03)
        if k=='R': return dict(brick=.55,glass=.12,metal=.10,stucco=.13,concrete=.10)
        if k in 'EFGLTUVYZ': return dict(brick=.55,concrete=.20,metal=.13,stucco=.12)
        if k=='K': return dict(brick=.50,stucco=.24,stone=.12,concrete=.08,metal=.06)
        if k=='O': return dict(brick=.52,stone=.17,glass=.14,concrete=.10,stucco=.07)
        if k=='M': return dict(brick=.60,stone=.36,stucco=.04)
        return dict(brick=.72,stone=.18,concrete=.10)
    def shade(i,fm,r):
        y=yr[i] if yr[i]>1700 else 1930
        if fm=='brick':
            g=('red','tan','white','gray')[np.searchsorted(np.cumsum((.86,.09,.02) if y<1900 else (.62,.32,.02) if y<1920 else (.55,.39,.02) if y<1946 else (.62,.20,.13) if y<1970 else (.62,.22,.05) if y<2000 else (.42,.24,.08)),r[1])]
        else: g={'concrete':'conc'}.get(fm,fm)
        v=AT[g]; w=np.array((5,3,4,2,3,2,1,1,1,1,1)[:len(v)] if g=='siding' else [1]*len(v),float); return int(v[min(np.searchsorted(np.cumsum(w/w.sum()),r[2]),len(v)-1)])
    # a row house near landmarked rows of its own age leans toward what the landmarks file records for them. Held-out rows came out right 53% of the time this way, 41% without
    from scipy.spatial import cKDTree
    mt=A.mat.values; REC={1:'brick',2:'brown',3:'stone',4:'stone',5:'siding',6:'stucco',8:'brick',10:'brick',11:'brick',12:'stone',13:'stone'}; G5=['brick','brown','stone','siding','stucco']; k1=np.array([c[:1] for c in cls]); row=att&main_&np.isin(k1,list('ABCS'))&(h<75); xy=np.c_[A.cx,A.cy]/3.28084
    dn=np.flatnonzero(row&np.isin(mt,list(REC))); DT=cKDTree(xy[dn]); DI=np.array([G5.index(REC[m]) for m in mt[dn]]); ne=np.flatnonzero(row&(mt==0)&(how==0)); near_=DT.query_ball_point(xy[ne],600,workers=-1); LEAN={}
    for i,d in zip(ne,near_):
        if len(d)<8: continue
        d=np.array(d); d=d[(np.abs(yr[dn[d]]-yr[i])<=12)&((k1[dn[d]]=='C')==(k1[i]=='C'))]
        if len(d)<8: continue
        w=np.exp(-np.hypot(*(xy[dn[d]]-xy[i]).T)/250); s=share(i); t=sum(s.values()); m=np.bincount(DI[d],w,5)/w.sum(); q={g:.25*v/t for g,v in s.items()}
        for g,v in zip(G5,m): q[g]=q.get(g,0)+.75*v
        LEAN[i]=q
    print('row houses leaning on landmarked neighbors',len(LEAN)); odds=lambda i:LEAN.get(i) or share(i)
    # houses built together match: same tax block, year, type and height
    bb=(A.bbl.fillna(0).values.astype(np.int64)//10000); fl=A.floors.fillna(0).values; G={}; R=rng.random((n,4))
    for i in np.flatnonzero(col<0):
        r=R[i]
        if att[i] and yr[i]>1700 and not fam[i]: r=np.r_[G.setdefault((bb[i],yr[i],cls[i],fl[i]),R[i]),0][:4] if R[i,3]<.8 else r
        fm=fam[i]
        if not fm: s=odds(i); fm=list(s)[min(np.searchsorted(np.cumsum(list(s.values())),r[0]),len(s)-1)]
        fam[i]=fm; col[i]=shade(i,fm,r)
    code=16+60*how+col; code[A.mat.values>0]=0; assert code.max()<256; np.save('work/facade.npy',code.astype(np.uint8))
    un=A.mat.values==0; print('no landmark material',un.sum(),{k:int((un&(how==k)).sum()) for k in (0,1,2)}); print(pd.Series(fam[un&(how==0)]).value_counts(normalize=True).round(3).to_dict())
    N=dict(total=int(n),landmark=int((~un).sum()),est=int((un&(how==0)).sum()),filed=int((un&(how==1)).sum()),mapped=int((un&(how==2)).sum())); json.dump(N,open('work/facade.json','w')); return A.bin.values,code
def one(f):
    from reshape import read
    S,_=read(f); return f,S['bin'][0].ravel().astype(np.int64),S['mat'][0].ravel(),S['year'][0].ravel(),S['us'][0].ravel() if 'us' in S else None
def tryone(f):
    try: return one(f)
    except KeyError: return None     # open water, no buildings
if __name__=='__main__':
    B,code=main(); bt=np.load('work/btile.npy'); by={}
    for i,(a,b) in enumerate(bt): by.setdefault((int(a),int(b)),{}).setdefault(int(B[i]),[]).append(i)
    ts=[f for f in sorted(glob.glob('site/t/*.bin')) if re.search(r'/\d+-\d+\.bin$',f)]; idx={}; out=[]; o=0; more=0
    with Pool(8) as p:
        for r in p.imap(tryone,ts,chunksize=16):
            if r is None: continue
            f,b,m,y,u=r; k=os.path.basename(f)[:-4]; ti,tj=map(int,k.split('-')); L={q:list(v) for q,v in by.get((ti,tj),{}).items()}; c=np.zeros(len(b),np.uint8)
            for j,q in enumerate(b):
                if m[j]>0: continue
                v=L.get(int(q)); 
                if v: c[j]=code[v.pop(0) if len(v)>1 else v[0]]
                if not c[j]: c[j]=extra(q); more+=1
            idx[k]=[o,len(c)]; o+=len(c); out.append(c.tobytes())
    head=json.dumps(idx,separators=(',',':')).encode(); open('site/facade.bin','wb').write(gzip.compress(len(head).to_bytes(4,'little')+head+b''.join(out),9)); print('tiles',len(idx),'buildings',o,'stand-ins',more,round(os.path.getsize('site/facade.bin')/1e3),'KB'); json.dump(COL,open('work/facade_colors.json','w')); print(COL); print({k:(int(v[0]),int(v[-1])) for k,v in AT.items()})
