"""About how many people live in each building: the 2020 census count for its block, shared out by the number of homes on city tax records.

Homes: PLUTO's residential units for the lot, split among the lot's buildings by floor area. People: the block's count, leaving out dorms, nursing homes, jails and other
group housing, which the census reports separately. The census blurs each block's count to protect privacy, so a block's people-per-home figure is averaged with its block
group's, giving small blocks more of the average. Writes work/residents.pkl; bake/tiles.py puts it on each building's record."""
import json, sys, numpy as np, pandas as pd, shapely as sh
sys.path.insert(0,'bake'); from planim import model
A=pd.read_pickle('work/attrs.pkl'); n=len(A)
rows=[]
for c in ('005','047','061','081','085'):
    d=json.load(open(f'raw/census/pl_{c}.json')); rows.append(pd.DataFrame(d[1:],columns=d[0]))
C=pd.concat(rows); C['geoid']=C.state+C.county+C.tract+C.block; num=[c for c in C.columns if c[2]=='_']; C[num]=C[num].astype(int); C=C.set_index('geoid')
C['home']=C.P1_001N-C.P5_001N; print('2020 census: people',C.P1_001N.sum(),'in homes',C.home.sum(),'homes',C.H1_001N.sum(),'group housing',C.P5_001N.sum())
F=json.load(open('raw/census/blocks.geojson'))['features']; ids=np.array([f['properties']['geoid'] for f in F]); G=sh.from_geojson([json.dumps(f['geometry']) for f in F]); G=sh.transform(G,model); print('blocks',len(G),'without a count',sum(i not in C.index for i in ids))
PX,PY=np.load('work/shift.npy'); q=np.c_[np.ones(n),A.cx.values-1e6,A.cy.values-2e5]; pt=sh.points(np.c_[(A.cx.values+q@PX-912000)*.3048006096,(A.cy.values+q@PY-119000)*.3048006096]); t=sh.STRtree(G); near=t.nearest(pt); far=sh.distance(G[near],pt); print('buildings outside every block',int((far>0).sum()),'by more than 15 m',int((far>15).sum()))
A['block']=ids[near]; A.loc[far>60,'block']=''
# ---- homes per building
house=A.feature_code.isin([2100,5100])   # leaves out garages and sheds, skybridges, tanks and other structures
fl=A.floors.where(A.floors>0,(A.height_roof.clip(lower=9)/10.5).round().clip(lower=1)); vol=(A.area_ft*fl).where(house,0.)
res=(A.units>0)&(A.bbl>0)&house; small=res&(A.area_ft<350)&(vol<.25*vol.groupby(A.bbl).transform('max')); vol=vol.where(~small,0.); share=vol.where(res,0.)/vol.where(res,0.).groupby(A.bbl).transform('sum').replace(0,np.nan); A['homes']=(share*A.units).fillna(0.)
print('homes on tax records',int(A.drop_duplicates('bbl').units.sum()),'placed in buildings',round(A.homes.sum()))
then=(A.year<=2019)|(A.year==0); A['old']=then
# ---- people per home: the block's own figure, steadied by the block group, tract and borough
u=A[then].groupby('block').homes.sum(); B=C[['home','H1_001N','H1_002N']].copy(); B['u']=u.reindex(B.index).fillna(0.); B['bg']=B.index.str[:12]; B['ct']=B.index.str[:11]; B['bo']=B.index.str[:5]
def up(key,prior,k):
    ok=B[B.u>0]; g=ok.groupby(key)[['home','u']].sum(); return (g.home+k*prior)/(g.u+k)
boro=(B[B.u>0].groupby('bo').home.sum()/B[B.u>0].groupby('bo').u.sum()); ct=up('ct',boro.reindex(up('ct',0,1).index.str[:5]).values,60); bg=up('bg',ct.reindex(up('bg',0,1).index.str[:11]).values,40)
prior=B.bg.map(bg).fillna(B.ct.map(ct)).fillna(B.bo.map(boro)); K=12; B['rate']=((B.home+K*prior)/(B.u+K)); print('people per home on tax records, blocks',B[B.u>0].rate.describe(percentiles=[.01,.05,.5,.95,.99]).round(2).to_dict()); print('by borough',boro.round(2).to_dict())
# people per home by the census's own count of homes, for the same places
D=B[B.H1_001N>0]; g=D.groupby('bg')[['home','H1_001N']].sum(); city=C.home.sum()/C.H1_001N.sum(); pb=((g.home+30*city)/(g.H1_001N+30)); q=B.bg.map(pb).fillna(city); B['census']=(B.home+K*q)/(B.H1_001N+K)
A['rate']=A.block.map(B.rate); A['est']=(A.homes*A.rate).where(A.homes>0)
# Where the tax file is missing homes on a block, a big building would get its neighbors' people too. It can't hold more than its homes, or its floor space at 1,000 square feet a home, allow.
P=pd.read_csv('raw/pluto.csv.gz',low_memory=False).drop_duplicates('bbl'); P=P.set_index(P.bbl.astype('int64')); lot=(P.bldgarea.fillna(0)-P.comarea.fillna(0)).clip(lower=0).reindex(A.bbl.values).fillna(0).values
room=np.maximum(A.homes,share.fillna(0)*lot/1000); most=1.15*A.block.map(B.census)*room; large=A.homes>10; over=large&(A.est>most); print('large buildings held to their size',int(over.sum()),'people taken off',round((A.est-most)[over].sum())); A.loc[over,'est']=most[over]
new=A.homes.gt(0)&~A.old; A.loc[new,'est']=A.homes[new]*np.minimum(A.block.map(q)[new],np.where(A.homes[new]>10,2.4,3.4))
# ---- jails, nursing homes and dorms, where the building's class says that's what it is
cls=A.cls.astype(str); kinds=dict(jail=('P5_003N',cls.str.startswith('Y3')|(A.bbl==2026050040)),nurse=('P5_005N',cls.isin(['I6','I7'])|cls.str.startswith('N')),dorm=('P5_008N',cls.isin(['H8','W5','W6','W8','R9'])|cls.eq('H8')))
A['group']=''; 
for k,(col,m) in kinds.items():
    m=m&house&A.old&(A.area_ft>1500); w=(A.area_ft*fl).where(m,0.); s=w/w.groupby(A.block).transform('sum').replace(0,np.nan); q=(s*A.block.map(C[col])).fillna(0.); hit=(q>=10)&m; A.loc[hit,'est']=A.est[hit].fillna(0)+q[hit]; A.loc[hit,'group']=k; print(k,'counted',C[col].sum(),'placed',round(q[hit].sum()),'buildings',int(hit.sum()))
# ---- check against the census
old=A[A.old&(A.group=='')]; tot=A[A.old].est.sum(); print('people placed in buildings standing in 2020',round(tot),f'= {tot/C.P1_001N.sum():.3f} of the census total; in homes {old.est.sum()/C.home.sum():.3f}')
e=A[A.old&A.block.ne('')]; e=e.assign(ct=e.block.str[:11],bo=e.block.str[:5]); g=pd.DataFrame(dict(est=e[e.group==''].groupby('ct').est.sum(),true=C.groupby(C.index.str[:11]).home.sum())).fillna(0.); big=g[g.true>500]; r=big.est/big.true; print('tracts',len(big),'within 5%',round((abs(r-1)<.05).mean(),3),'within 10%',round((abs(r-1)<.1).mean(),3),'worst',r.nsmallest(5).round(2).to_dict(),r.nlargest(3).round(2).to_dict())
print((e.groupby('bo').est.sum()/C.groupby(C.index.str[:5]).P1_001N.sum()).round(3).to_dict())
lone=B[(B.u==0)&(B.home>0)]; print('people in homes on blocks with no homes on tax records',int(lone.home.sum()),'blocks',len(lone))
print('new since the census',int(new.sum()),'buildings',round(A.est[new].sum()),'people'); A[['bin','block','homes','est','group','old']].to_pickle('work/residents.pkl')
print(A.est[A.est>0].describe(percentiles=[.1,.5,.9,.99,.999]).round(1).to_dict()); print(A.sort_values('est',ascending=False)[['addr','name','lname','cls','homes','est','rate','group','year']].head(12).to_string())

SUM=dict(people=int(C.P1_001N.sum()),home=int(C.home.sum()),group=int(C.P5_001N.sum()),taxhomes=int(A.homes.sum()),censushomes=int(C.H1_001N.sum()),placed=float(old.est.sum()/C.home.sum()),held=int(over.sum()),new=int(new.sum()),tracts=float((abs(r-1)<.05).mean()),unplaced=int(lone.home.sum()))
B['placed']=A[A.old&(A.group=='')].groupby('block').est.sum().reindex(B.index).fillna(0); B['short']=B.home-B.placed; w=B.sort_values('short',ascending=False).head(14)
for g,x in w.iterrows(): z=A[A.block==g].sort_values('area_ft',ascending=False).head(2); print(g,'people',x.home,'census homes',x.H1_001N,'tax homes',round(x.u),'placed',round(x.placed),'|',[(a,c,int(k),int(y)) for a,c,k,y in zip(z.addr,z.cls,z.homes,z.year)])
print('rikers',C.loc[A[A.bbl==2026050040].block.unique(),['P1_001N','P5_003N']].sum().to_dict())

# ---- onto the building records the page reads: a rounded figure and what kind of figure it is
import gzip, glob, os
KIND=dict(jail=4,nurse=3,dorm=2); num=A.est.fillna(0).values; code=np.where(A.group!='',A.group.map(KIND).fillna(0),np.where(~A.old&(A.homes>0),1,np.where((A.homes>0)&(A.homes<2.5),6,0))).astype(int); rik=(A.bbl==2026050040).values
def tidy(v): return int(max(1,round(v)) if v<20 else round(v/5)*5 if v<100 else round(v/10)*10 if v<1000 else round(v/50)*50)
EXTRA={}
if os.path.exists('work/newer/fix.pkl'):
    import pickle; per=B.census.to_dict()
    for e in pickle.load(open('work/newer/fix.pkl','rb'))['extra']:
        c=e['g'].centroid; b=ids[t.nearest(c)]; u=e.get('du') or 0; u=0 if u!=u else u; EXTRA.setdefault((int(c.x//500),int(c.y//500)),[]).append(u*min(per.get(b,2.4),2.4 if u>10 else 3.4))
ti=np.load('work/btile.npy'); J={}
for i,(a,b) in enumerate(ti): J.setdefault((int(a),int(b)),[]).append(i)
bbl=A.bbl.values.astype('int64'); wrote=people=0; before=after=0
for f in glob.glob('site/d/*.bin'):
    k=tuple(map(int,os.path.basename(f)[:-4].split('-'))); ids_=J[k]; before+=os.path.getsize(f); D=json.loads(gzip.open(f).read()); assert len(D)>=len(ids_) and all(int(r[7])==bbl[i] for r,i in zip(D,ids_)),f
    for r,h in zip(D[len(ids_):],EXTRA.get(k,[])):     # towers newer.py added, all finished since the census
        del r[9:]
        if h>0: r+=[tidy(h),1]; wrote+=1
    for r,i in zip(D,ids_):
        del r[9:]
        if rik[i]: r+=[0,5]
        elif num[i]>=.5: r+=[tidy(num[i]),int(code[i])]; wrote+=1; people+=r[9]
    open(f,'wb').write(gzip.compress(json.dumps(D,separators=(',',':')).encode(),9,mtime=0)); after+=os.path.getsize(f)
SUM['buildings']=wrote; json.dump(SUM,open('work/residents.json','w')); print('records with residents',wrote,'people',people,'files',round(before/1e6,1),'->',round(after/1e6,1),'MB')
