"""Usage: onetile.py 318108 [more]. Puts shapes from monuments.py or calm.py into the finished map without running reshape.py over everything: each building's 500 m tile and its line in
work/far.pkl. Run far.py afterward for the distant view."""
import sys; sys.path.insert(0,'bake'); import os,pickle,numpy as np,pandas as pd,reshape as rs
if __name__=='__main__':
    I=list(map(int,sys.argv[1:])); bt=np.load('work/btile.npy'); A=pd.read_pickle('work/attrs.pkl'); N=pickle.load(open('work/shapes/monuments.pkl','rb')); R=rs.results(); n=len(A)
    for i,m in N.items():
        if i<n: R[i]=dict(i=i,bin=int(A.bin[i]),pick=m.get('how','laser'),S=m.get('S',[])+[dict(g=None,z=None,rings=None,T=t_,k=k) for t_,k in m['T']],keep=m['info'].get('keep',False),mon=m,**({'mat':m['mat']} if 'mat' in m else {}))
    X=rs.extras()['extra']; at=lambda i:tuple(map(int,bt[i])) if i<n else X[i-n]['tile']
    J={t:[] for t in {at(i) for i in I}}
    for i,o in R.items():
        if at(i) in J: J[at(i)].append((i,o))
    with rs.Pool(6,rs.extras) as P: print(*P.imap_unordered(rs.tile,sorted(J.items(),key=lambda a:-len(a[1]))),sep='\n')
    F=pickle.load(open('work/far.pkl','rb')); W={x[0]:j for j,x in enumerate(F)}
    for i in [i for i in I if i not in N]:     # scan-built roofs changed by calm.py
        k=W[i]; _,base,top,ev,e,big=F[k]; L=[q for x in R[i]['S'] for q in rs.rings(x,base)]; ar=[abs(rs.sh.Polygon(q[0]).area) for q in L if not q[3]]; z=[q[1] for q in L if not q[3]]
        if L: g=np.argsort(z); c=np.cumsum(np.array(ar)[g]); F[k]=(i,base,float(np.array(z)[g][np.searchsorted(c,c[-1]*.5)]),ev,e,L if max(z)>28 or sum(ar)>2500 else None)
    for i in [i for i in I if i in N]: k=W[i]; _,base,top,ev,e,big=F[k]; m=N[i]; L=rs.slices(m['T'],base,*m['info'].get('far',(12,True))); F[k]=(i,base,top,5+rs.HOW[m.get('how','laser')] if i<n else ev,127,L); print(i,'distant view pieces',len(L))
    pickle.dump(F,open('work/far.pkl','wb'))
