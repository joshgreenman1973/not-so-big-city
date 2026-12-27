"""Bridge laser points, manifest."""
import sys; sys.path.insert(0,'bake'); import numpy as np, pickle, json, os, re, glob, bridges, tiles, planim, pandas as pd
D,G=bridges.load(); R=pickle.load(open('work/bridgepts.pkl','rb')); os.makedirs('site/br',exist_ok=True); [os.remove(f) for f in glob.glob('site/br/*')]; B=[]; tot=n=0; rng=np.random.default_rng(1)
RR=[]
def halves(k,i,p):
    if len(p)<50: return
    a=int(np.ptp(p[:,1])>np.ptp(p[:,0]))
    if np.ptp(p[:,a])<3100: RR.append((k,i,p)); return
    m=(p[:,a].min()+p[:,a].max())/2; halves(k+'a',i,p[p[:,a]<=m]); halves(k+'b',i,p[p[:,a]>m])
for i,p in R.items():
    halves(f'{i}',i,p)
for key,i,p in RR:
    q=np.floor(p/.62).astype(np.int64); _,f=np.unique(q[:,0]*10**10+q[:,1]*10**5+q[:,2],return_index=True); p=p[f]; c=np.round((p[:,:2].min(0)+p[:,:2].max(0))/2); v=np.round(np.c_[p[:,:2]-c,p[:,2]]*20)
    if abs(v[:,:2]).max()>32700: print('too long',i,D.name[i]); continue
    # shuffled in 8 rounds, sorted inside each, so the first part of the file is an even sample of the whole
    r=rng.integers(0,16,len(v)); v=v[np.lexsort((v[:,2],v[:,1]//40,v[:,0]//40,r))]; P=tiles.Pack(); P.add('v',v,3); s=P.out(f'site/br/{key}.bin'); tot+=s; n+=len(v); nm=str(D.name[i]); B.append([nm if nm not in('NO NAME','nan') else '',int(c[0]),int(c[1]),int(np.hypot(*(p[:,:2].max(0)-p[:,:2].min(0)))/2)+5,int(p[:,2].max())+2,len(v),key])
print('bridge points',n,'files',len(B),round(tot/1e6,2),'MB')
def at(lon,lat): return [int(v) for v in planim.model(np.array([[lon,lat]]))[0]]
PL=[('Lower Manhattan',-74.0115,40.7075,2300,30,30),('Midtown',-73.9812,40.7545,2400,28,34),('Brooklyn Bridge',-73.9969,40.7061,1500,318,22),('Greenwich Village',-74.0020,40.7335,900,20,38),('Brooklyn Heights',-73.9945,40.6960,900,300,35),('Park Slope',-73.9780,40.6710,1000,330,35),('Jackson Heights',-73.8830,40.7510,900,15,38),('Forest Hills Gardens',-73.8435,40.7165,700,30,36),('Grand Concourse',-73.9200,40.8310,1200,25,34),('City Island',-73.7870,40.8470,1700,20,36),('St. George',-74.0775,40.6435,1300,215,28),('Coney Island',-73.9790,40.5750,1500,10,26),('Verrazzano-Narrows Bridge',-74.0447,40.6066,3000,345,16),('Statue of Liberty',-74.0445,40.6893,420,40,18)]
T=json.load(open('work/tileindex.json')); T['stats']['b']=json.load(open('site/years.json'))['all']; idx=json.load(open('work/faridx.json')); acc=json.load(open('work/accuracy_raw.json')); f=acc['flat']
man=dict(tiles=sorted(T['tiles']),blocks=idx,bridges=B,palette=json.load(open('bake/palette.json')),classes=json.load(open('work/classes.json')),places=[dict(n=n,x=at(a,b)[0],y=at(a,b)[1],d=d,az=z,t=t) for n,a,b,d,z,t in PL],
 start=dict(x=21850,y=23880,d=1500,az=305,tilt=11),startTall=dict(x=21700,y=23980,d=2100,tilt=14),stats=T['stats'],acc=dict(line=f"Across {f['n']:,} flat roof tiers the typical gap is {f['abs'][0]*100:.0f} cm."))
json.dump(man,open('site/manifest.json','w'),separators=(',',':')); print('manifest',os.path.getsize('site/manifest.json'))
