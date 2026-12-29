"""Take out the laser points that hang over dry land on bridge approaches and viaducts: signs, fences, trees, traffic and scraps of parapet around roads that are already solid shapes.
Run last of the bridge scripts, after spans.py. Keeps the files it changes in work/br_onland/ and always starts from those; delete that folder first if the points were rebuilt."""
import sys; sys.path.insert(0,'bake'); import json,os,shutil,numpy as np
from reshape import read,write
from dem_check import at
if __name__=='__main__':
    K='work/br_onland/'; m=json.load(open('site/manifest.json'))
    if not os.path.exists(K): os.makedirs(K); json.dump(m['bridges'],open(K+'bridges.json','w')); [shutil.copy(f'site/br/{b[6]}.bin',K) for b in m['bridges']]
    B=json.load(open(K+'bridges.json')); O=[]; a=0
    for b in B:
        S,t=read(f'{K}{b[6]}.bin'); v=S['v'][0].reshape(-1,3); g=at(v[:,0]/20+b[1],v[:,1]/20+b[2]); k=~(g>.6); f=f'site/br/{b[6]}.bin'; a+=len(v)
        if k.sum()<150: os.path.exists(f) and os.remove(f); continue
        S['v']=(v[k],3); S['q']=(S['q'][0].reshape(-1,1)[k],1); write(f,S,t); O.append([*b[:5],int(k.sum()),b[6]])
    m['bridges']=O; json.dump(m,open('site/manifest.json','w'),separators=(',',':')); print('points',a,'->',sum(b[5] for b in O),'files',len(B),'->',len(O))
