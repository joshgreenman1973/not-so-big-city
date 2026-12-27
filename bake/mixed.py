"""Which buildings have shops at street level under something else, for the color-block view -> site/mixed.bin, one byte a building in the tiles' order: 0 for no change, or 8 + the use of the floors above.
A building counts if its lot's class says so (a store with apartments, for instance) or its lot has retail space on record along with homes, offices or hotel rooms, or a storefront in the model stands in it. Run after reshape.py and shops.py, then blocks.py."""
import sys; sys.path.insert(0,'bake'); import json,re,gzip,glob,os,numpy as np,pandas as pd,pickle
from multiprocessing import Pool; from tiles import use
def main():
    A=pd.read_pickle('work/attrs.pkl'); P=pd.read_csv('raw/pluto.csv.gz',usecols=['bbl','retailarea','unitsres','bldgarea'],low_memory=False).drop_duplicates('bbl'); P=P.set_index(P.bbl.astype('int64')); b=pd.to_numeric(A.bbl,errors='coerce').fillna(0).astype('int64'); J=P.reindex(b.values)
    U=use(A); c=np.array([q if isinstance(q,str) else '' for q in A.cls]); c1=np.array([q[:1] for q in c]); f=lambda k:J[k].fillna(0).to_numpy(float); main_=(A.main==True).values; fl=pd.to_numeric(A.floors,errors='coerce').fillna(0).values; shop=np.zeros(len(A),bool); shop[[int(s[0]) for s in pickle.load(open('work/shops.pkl','rb'))]]=True
    homes=f('unitsres')>0; retail=f('retailarea')>250; garage=(A.feature_code.astype(str).str[:4]=='5110').values; ok=~garage&(fl!=1)
    cls=main_&(np.isin(c,['C7','D6','D7','RM','S1','S2','S3','S4','S5','S9'])|(np.isin(c,['K4','K1','K2','K9'])&homes&(fl>=2))); lot=main_&retail&(np.isin(U,[2,3,5])|homes&(U!=6)); st=shop&np.isin(U,[2,3,5]); m=ok&(cls|lot|st); up=np.where(np.isin(U,[2,3,5]),U,2); v=np.where(m,8+up,0).astype(np.uint8)
    print('by class',int((ok&cls).sum()),'by lot area',int((ok&lot&~cls).sum()),'by storefront',int((ok&st&~cls&~lot).sum()),'all',int(m.sum()),'over them',{k:int((m&(up==k)).sum()) for k in (2,3,5)}); np.save('work/mixed.npy',v); json.dump(dict(cls=int((ok&cls).sum()),lot=int((ok&lot&~cls).sum()),shop=int((ok&st&~cls&~lot).sum()),all=int(m.sum())),open('work/mixed.json','w')); return A.bin.values,v
def one(f):
    from reshape import read
    try: S,_=read(f); return f,S['bin'][0].ravel().astype(np.int64)
    except KeyError: return None
if __name__=='__main__':
    B,code=main(); bt=np.load('work/btile.npy'); by={}
    for i,(a,b) in enumerate(bt): by.setdefault((int(a),int(b)),{}).setdefault(int(B[i]),[]).append(i)
    ts=[f for f in sorted(glob.glob('site/t/*.bin')) if re.search(r'/\d+-\d+\.bin$',f)]; idx={}; out=[]; o=0
    with Pool(8) as p:
        for r in p.imap(one,ts,chunksize=40):
            if r is None: continue
            f,b=r; k=os.path.basename(f)[:-4]; ti,tj=map(int,k.split('-')); L={q:list(v) for q,v in by.get((ti,tj),{}).items()}; c=np.zeros(len(b),np.uint8)
            for j,q in enumerate(b):
                v=L.get(int(q))
                if v: c[j]=code[v.pop(0) if len(v)>1 else v[0]]
            if c.any(): idx[k]=[o,len(c)]; o+=len(c); out.append(c.tobytes())
    head=json.dumps(idx,separators=(',',':')).encode(); open('site/mixed.bin','wb').write(gzip.compress(len(head).to_bytes(4,'little')+head+b''.join(out),9)); print('tiles',len(idx),round(os.path.getsize('site/mixed.bin')/1e3),'KB')
