"""site/tanks.bin: rooftop water tanks found in the laser scan as a cone-topped round object standing clear of its roof. Buildings searched: those with a tank on file, and
similar ones without. The rule was set on 56 finds compared with aerial photos, then checked on 56 others: 53 are plainly tanks."""
import sys; sys.path.insert(0,'bake'); import numpy as np, pickle, glob, tiles, json
R={}
for f in sorted(glob.glob('work/tanks_[0-9].pkl')): r,T,N,low=pickle.load(open(f,'rb')); [R.setdefault(k,[]).extend(v) for k,v in r.items()]
G=[w for v in R.values() for w in v if 5.5<=w[2]-w[5]<=27 and .42<=w[4]<=.72 and w[6]<=.092 and w[7]>=17 and w[3]>=1.7]; G=np.array(G); o=np.lexsort((G[:,1],G[:,0]//500)); G=G[o]
k=np.ones(len(G),bool)
for i in range(1,len(G)): k[i]=np.hypot(*(G[:i][k[:i]][:,:2]-G[i,:2]).T).min(initial=9)>1.5
G=G[k]; P=tiles.Pack(); from pack_service import vi
P.add('v',vi(np.c_[G[:,0]*10,G[:,1]*10,G[:,2]*10,G[:,3]*10,G[:,4]*100,np.maximum(G[:,5]*10,0)],6)); print(len(G),'tanks',P.out('site/tanks.bin')//1000,'KB'); json.dump(dict(n=len(G)),open('work/tankcount.json','w'))
