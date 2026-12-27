"""The city's outdoor pools, from the Parks Department's own map (NYC Open Data y5rm-wagw). Run before ground.py.
Decides which outlines are swimming pools and which are fountains, adds the ones the city's base map lacks, and finds buildings mapped on top of a pool.
Writes work/pools.pkl for ground.py, tiles.py and far.py, and site/pools.json for the cards."""
import json, ast, sys, os, pickle, urllib.request, numpy as np, pandas as pd, shapely as sh
sys.path.insert(0,'bake'); import planim
P='raw/parks_pools.json'
def cover(pool,bld): return pool.intersection(bld).area/pool.area
if __name__=='__main__':
    if not os.path.exists(P) or '--fetch' in sys.argv: open(P,'wb').write(urllib.request.urlopen('https://data.cityofnewyork.us/resource/y5rm-wagw.json?$limit=2000',timeout=60).read())
    R=[r for r in json.load(open(P)) if r['location']=='Outdoor']; G=[sh.transform(sh.make_valid(sh.geometry.shape(ast.literal_eval(r['polygon']) if isinstance(r['polygon'],str) else r['polygon'])),planim.model) for r in R]; gt=sh.STRtree(G)
    rd=lambda n:pickle.load(open(f'work/pl_{n}.pkl','rb')); a=rd('pools'); b=rd('park'); A=sh.make_valid(sh.from_wkb(a[1])); s=np.asarray(b[3]).astype(int); B=sh.make_valid(sh.from_wkb(b[1])); isp=np.flatnonzero(s==495000)
    drop={'pools':[],'park':[]}; have=np.zeros(len(R),bool)
    for n,L,ids in (('pools',A,np.arange(len(A))),('park',B,isp)):   # keep the base map's outline where it agrees with Parks' (one outline can hold two pools)
        for j in ids:
            q=gt.query(L[j],predicate='intersects'); q=[i for i in q if G[i].intersection(L[j]).area>.1*G[i].area]
            if not q: continue
            u=sh.union_all([G[i] for i in q])
            if u.intersection(L[j]).area/u.union(L[j]).area>.7: have[q]=True
            else: drop[n].append(int(j))
    add=[i for i in range(len(R)) if not have[i]]; near=sh.union_all(G).buffer(60)
    fount=[int(j) for j in isp if j not in drop['park'] and not B[j].intersects(near)]   # park basins nowhere near a swimming pool: fountains and memorials
    T=pd.read_pickle('work/attrs.pkl'); w=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); wt=sh.STRtree(w); gone=[]; cut={}
    for i,g in enumerate(G):
        for j in wt.query(g,predicate='intersects'):
            if cover(g,w[j])<.6 or T.src.iloc[j]!=1: continue   # surveyed buildings can have a pool on their deck
            left=w[j].difference(g.buffer(6)).buffer(-2.5).buffer(2.5); print('building over a pool:',R[i]['name'],int(j),'left',round(left.area))
            if left.area<150: gone.append(int(j))
            else: cut[int(j)]=max(sh.get_parts(left),key=lambda p:p.area).simplify(.2)
    kept=[L[j] for n,L,ids in (('pools',A,range(len(A))),('park',B,isp)) for j in ids if j not in drop[n]]; kt=sh.STRtree(kept)   # a strip of paving round every pool, drawn, not surveyed
    deck=[sh.simplify(g.buffer(3 if g.area<120 else 5,join_style='mitre').difference(sh.union_all([g,*[kept[j] for j in kt.query(g.buffer(8),predicate='intersects')]])),.05) for i,g in enumerate(G) if R[i]['name']!='Floating Pool']
    pickle.dump(dict(deck=[sh.to_wkb(d) for d in deck],drop=drop,add=[sh.to_wkb(G[i]) for i in add],fount=fount,gone=gone,cut={k:sh.to_wkb(v) for k,v in cut.items()}),open('work/pools.pkl','wb'))
    json.dump(dict(mapped=int(have.sum())),open('work/pools.json','w'))
    ring=lambda g:[[round(v*10) for xy in np.asarray(p.exterior.simplify(.3).coords)[:-1] for v in xy] for p in sh.get_parts(g)]
    json.dump([[r['name'],r['pooltype'],round(g.area),ring(g)] for r,g in zip(R,G)],open('site/pools.json','w'),separators=(',',':'),ensure_ascii=False)
    print(len(R),'outdoor pools;',int(have.sum()),'already mapped; added',[R[i]['name'] for i in add]); print('replaced',len(drop['pools'])+len(drop['park']),'fountains',len(fount),'gone',gone,'cut',list(cut),os.path.getsize('site/pools.json')//1024,'KB')
