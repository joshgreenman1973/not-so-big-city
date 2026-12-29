"""Usage: onetile.py 318108. Puts one building's shape from monuments.py into the finished map without running reshape.py over everything: its 500 m tile and its line in work/far.pkl.
Run far.py afterward for the distant view."""
import sys; sys.path.insert(0,'bake'); import os,pickle,numpy as np,pandas as pd,reshape as rs
if __name__=='__main__':
    I=int(sys.argv[1]); bt=np.load('work/btile.npy'); t=tuple(map(int,bt[I])); A=pd.read_pickle('work/attrs.pkl'); N=pickle.load(open('work/shapes/monuments.pkl','rb')); R=rs.results()
    for i,m in N.items(): R[i]=dict(i=i,bin=int(A.bin[i]),pick=m.get('how','laser'),S=m.get('S',[])+[dict(g=None,z=None,rings=None,T=t_,k=k) for t_,k in m['T']],keep=m['info'].get('keep',False),mon=m)
    rs.extras(); print(rs.tile((t,[(i,o) for i,o in R.items() if tuple(map(int,bt[i]))==t])))
    F=pickle.load(open('work/far.pkl','rb')); k=[j for j,x in enumerate(F) if x[0]==I][0]; i,base,top,ev,e,big=F[k]; m=N[I]; L=rs.slices(m['T'],base,*m['info'].get('far',(12,True))); F[k]=(i,base,top,5+rs.HOW[m.get('how','laser')],127,L); pickle.dump(F,open('work/far.pkl','wb')); print('distant view pieces',len(L))
