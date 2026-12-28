"""Usage: gone.py, after future.py. Adds to site/future.bin the buildings standing today inside the outline of a planned one, which the 20-year view takes away.
A building counts if at least 40% of its footprint is inside the outline and it is shorter than what is planned. Plain squares, placed only by address, take nothing away."""
import sys; sys.path[:0]=['bake']; import json, gzip, numpy as np, shapely as sh, pandas as pd, shapes, collections
def main():
    d=json.loads(gzip.open('site/future.bin').read()); shapes.init(); fp,A=shapes.fp,shapes.A; T=sh.STRtree(fp); D=pd.read_pickle('work/newer/drawn.pkl').drop_duplicates('bin').set_index('bin').top; top=np.nan_to_num(D.reindex(A.bin.astype(int)).values); G={}; per=collections.Counter()
    for j,b in enumerate(d['b']):
        if b['e']==2: b.pop('r',None); continue
        g=sh.unary_union([sh.make_valid(sh.Polygon(np.array(q,float).reshape(-1,2)/10)) for _,q in b['p']]); b.pop('r',None)
        for i in T.query(g,'intersects'):
            if fp[i].intersection(g).area>=.4*fp[i].area and top[i]<.95*b['h']*.3048: G[int(i)]=j; per[j]+=1
    for j,n in per.items(): d['b'][j]['r']=n
    P=[]; Q=[]
    for i in G:
        for q in sh.get_parts(fp[i]): 
            if q.geom_type=='Polygon': P.append([int(round(v*10)) for v in np.asarray(q.simplify(.3).exterior.coords)[:-1].ravel()]); Q.append(G[i])
    d['gone']=P; d['gone_b']=Q; d['ngone']=len(G); I=list(G); big=sorted(I,key=lambda i:-fp[i].area*max(top[i],1))[:25]
    print(len(G),'buildings,',len(P),'outlines, for',len(per),'of',len(d['b'])); 
    for i in big: print(int(A.bin.iloc[i]),round(fp[i].area),round(float(top[i])),'->',d['b'][G[i]]['n'],d['b'][G[i]]['h'],'ft s',d['b'][G[i]]['s'],'e',d['b'][G[i]]['e'])
    open('site/future.bin','wb').write(gzip.compress(json.dumps(d,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0))
if __name__=='__main__': main()
