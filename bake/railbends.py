# Checks the railroad paths for bends no train could take.
import pickle,numpy as np,collections
R=pickle.load(open('work/rail.pkl','rb')); PA=R['paths']; g=[]
print('not on the network',collections.Counter((t['key'][0]) for t in R['trips'] if not PA[t['key']]['net'] and t['key'][0] in ('lirr','mnr','amtrak','njt')))
for k,v in PA.items():
    F=v['F'][:,:2]; m=v['k']!=3
    if len(F)<5: continue
    a=np.diff(F,axis=0); l=np.hypot(*a.T); q=(l[1:]>1)&(l[:-1]>1)&m[1:-1]; c=(a[1:]*a[:-1]).sum(1)/np.maximum(l[1:]*l[:-1],1e-6)
    if q.any(): i=np.flatnonzero(q)[c[q].argmin()]; g.append((round(float(np.degrees(np.arccos(np.clip(c[i],-1,1)))),0),k[:2],F[i+1].round().tolist(),int(v['k'][i+1])))
g.sort(key=lambda x:-x[0]); print('sharpest bends',g[:6])
