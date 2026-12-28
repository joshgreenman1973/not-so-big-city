"""Fill gaps in the estimated street lights. Run after traffic.py, which places lights only along streets at ground level and skips spots that don't fit.
Walks every road for motor traffic and, wherever the nearest light at the same height is too far off, adds one at the edge of the roadway. Highways, ramps and bridges get them here for the first time.
Paths without cars are left alone: many run through woods, and nothing says which are lit. Safe to run again: it removes what it added before."""
from pathlib import Path
import gzip, json, sys
import numpy as np, shapely as sh
from scipy.spatial import cKDTree
from dem_check import at
import curbs
R=Path('site/roads'); GAP={1:27.,2:27.,3:46.}; TALL=9.      # meters between lights; height counts nine times over, so a light under a bridge doesn't count for the bridge
def main():
    D={f:json.loads(gzip.open(f).read()) for f in sorted(R.glob('*_*.bin'))}
    for d in D.values():
        k=d.pop('fill',0)*4
        if k: d['guess']=d['guess'][:-k]
    L=[np.array(d[k],float).reshape(-1,4)[:,:3]/10 for d in D.values() for k in('lamps','guess')]; L=np.concatenate(L); roads=[]
    for d in D.values():
        for p in d['paths']:
            if p[2] not in GAP: continue
            n=p[12]; m=np.array(p[13:13+6*n]).reshape(-1,6); q=np.array(p[13+6*n:],float).reshape(-1,3)/10; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q[:,:2],axis=0),axis=1))]
            if s[-1]>3: roads.append((p[2],p[4]/100,p[5]/100,q,s,[(v[0]/10,(v[0]+v[4])/10) for v in m if v[5]==8],p[3]))
    # every road's surface, as points down its middle with their half widths, to keep poles out of traffic
    S=[];W=[]
    for k,first,w,q,s,_,lanes in roads:
        g=np.arange(0,s[-1]+4,4.); S.append(np.c_[[np.interp(g,s,q[:,j]) for j in range(3)]].T); W.append(np.full(len(g),max(1.6,abs(w)/2 if k!=3 else 1.7)))
    S=np.concatenate(S); W=np.concatenate(W); near=cKDTree(S*[1,1,TALL]); lit=cKDTree(L*[1,1,TALL])
    BT=curbs.roadway(); new=[]; grid={}; stat={}
    def close(p,r):
        a,b,c=p[0]//50,p[1]//50,p[2]; return any((p[0]-u[0])**2+(p[1]-u[1])**2<r*r and abs(c-u[2])<4 for i in(-1,0,1) for j in(-1,0,1) for u in grid.get((a+i,b+j),()))
    for k,first,w,q,s,veil,lanes in roads:
        gap=GAP[k]; g=np.arange(min(gap/2,s[-1]/2),s[-1],gap/2.5); X=np.c_[[np.interp(g,s,q[:,j]) for j in range(3)]].T; d,_=lit.query(X*[1,1,TALL]); need=d>gap+abs(first)+3; gz=at(X[:,0],X[:,1])
        for f,x,ok,z0 in zip(g,X,need,gz):
            if not ok or close(x,gap*.95): continue
            if any(a<f<b for a,b in veil) or (np.isfinite(z0) and x[2]<z0-3): stat['covered']=stat.get('covered',0)+1; continue
            i=min(len(s)-2,max(0,np.searchsorted(s,f)-1)); v=(q[i+1]-q[i])[:2]; n=np.linalg.norm(v)
            if n<.05: continue
            v/=n; right=np.array([v[1],-v[0]]); done=False
            for off in (2.2,3.,4.,5.5,7.5,10.,13.,16.5):
                for side in (1,-1):
                    p=x[:2]+right*side*off; h=near.query_ball_point(np.r_[p,x[2]*TALL],16)
                    if any(np.linalg.norm(S[j,:2]-p)<max(1.9,W[j]*.5+1.) and abs(S[j,2]-x[2])<3 for j in h): continue
                    ground=np.isfinite(z0) and abs(x[2]-z0)<1.6
                    if ground and k<3 and len(BT.query(sh.points(p),predicate='within')): continue
                    z=at(np.array([p[0]]),np.array([p[1]]))[0] if ground else x[2]
                    if not np.isfinite(z) or abs(z-x[2])>2.5: continue
                    done=True; new.append((p[0],p[1],z,np.arctan2(*(x[:2]-p)[::-1]))); grid.setdefault((x[0]//50,x[1]//50),[]).append(x); break
                if done: break
            stat[(k,done)]=stat.get((k,done),0)+1
    N=np.rint(np.array(new)*[10,10,10,1000]).astype(int); names={f.stem:f for f in D}; left=0
    for r in N.tolist():
        f=names.get(f'{r[0]//20000}_{r[1]//20000}')
        if f is None: left+=1; continue
        D[f]['guess'].extend(r); D[f]['fill']=D[f].get('fill',0)+1
    I=json.loads((R/'index.json').read_text()); I['guess']=sum(len(d['guess'])//4 for d in D.values()); I['lampfill']=sum(d.get('fill',0) for d in D.values()); print(stat,'added',I['lampfill'],'total',I['guess']+I['lamps'],'off the map',left)
    if 'dry' in sys.argv: np.save('work/lampfill.npy',N); return
    for f,d in D.items(): f.write_bytes(gzip.compress(json.dumps(d,separators=(',',':')).encode(),6,mtime=0))
    (R/'index.json').write_text(json.dumps(I,separators=(',',':')))
if __name__=='__main__': main()
