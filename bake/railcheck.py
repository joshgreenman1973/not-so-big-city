# Checks the railroad paths: how many follow the mapped network, and how often two trains are drawn on the same stretch of track.
# The numbers go to work/rail_stats.json, which method.py reads.
import pickle,numpy as np,collections,json
from scipy.spatial import cKDTree
R=pickle.load(open('work/rail.pkl','rb')); PA=R['paths']; RT=R['routes']; LEN=dict(lirr=259,mnr=207,amtrak=208,njt=259,path=125,airtrain=35,tram=5)
W=collections.Counter(); ex={}; n=0; hit=0; T=[t for t in R['trips'] if t['day']=='Weekday']; cum={}
for q in range(6*3600,22*3600,300):
    X=[];I=[]
    for i,t in enumerate(T):
        if t['A'][0]<=q<=t['B'][-1]:
            p=PA[t['key']]; F=p['F']
            if t['key'] not in cum: cum[t['key']]=np.r_[0,np.cumsum(np.hypot(*np.diff(F[:,:2],axis=0).T))]
            c=cum[t['key']]; S=np.interp(q,np.c_[t['A'],t['B']+.01].ravel(),np.repeat(np.interp(t['S'],p['s'],p['at']),2)); L=LEN[RT[t['r']][0]]; s=S+np.arange(-L/2,L/2+1,8); s=s[(s>0)&(s<c[-1])]; k=p['k'][np.clip(np.searchsorted(c,s,'right')-1,0,len(c)-1)]; s=s[(k==1)|(k==2)]
            if len(s): X.append(np.c_[[np.interp(s,c,F[:,j]) for j in range(3)]].T); I+= [i]*len(s)
    if not X: continue
    X=np.concatenate(X); I=np.array(I); n+=len(set(I.tolist())); pr=cKDTree(X*[1,1,.8]).query_pairs(3.0,output_type='ndarray'); pr=pr[I[pr[:,0]]!=I[pr[:,1]]]; s=set()
    for a,b in pr: s.add(tuple(sorted((int(I[a]),int(I[b]))))); 
    for a,b in s:
        j=next(j for j in pr if {int(I[j[0]]),int(I[j[1]])}=={a,b}); c=tuple((X[j[0]][:2]//500*500).astype(int).tolist()); W[c]+=1; ex.setdefault(c,(q//60,T[a]['key'][0],T[a]['first'],T[a]['last'],T[b]['key'][0],T[b]['first'],T[b]['last'],X[j[0]].round().tolist()))
    hit+=len(s)
m=192; print('trains in the open per moment',round(n/m,1),'overlapping pairs per moment',round(hit/m,2)); print([(k,v,ex[k]) for k,v in W.most_common(5)])
RR=('lirr','mnr','amtrak','njt'); C=collections.Counter((t['key'][0].rstrip('2'),t['day']) for t in R['trips']); rr=[bool(PA[t['key']]['net']) for t in R['trips'] if t['key'][0] in RR]
K=pickle.load(open('work/rail_tracks.pkl','rb')); fam=np.array([x.split('|')[0] for x in K['names']])[K['own']]; mi=lambda f: float(K['L'][(fam[K['A']]==f)].sum()/1609.344)
out=dict(trips={f'{a}|{b}':v for (a,b),v in C.items()},net=sum(rr)/len(rr),open=n/m,pairs=hit/m,miles={f:mi(f) for f in np.unique(fam)}); json.dump(out,open('work/rail_stats.json','w')); print(out)
