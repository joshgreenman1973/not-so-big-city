"""Where people walk and how many, for the simulated walkers. Run after traffic.py and bridges.py.

Modeled: people an hour on every sidewalk, crosswalk and footpath in three peak hours, weekday and weekend. From the City Form Lab at MIT
(Sevtsuk et al., Nature Cities, 2026), calibrated on city counts from 2018 and 2019. Source file: https://cityform.mit.edu/projects/nycwalks
Assumed: the other hours. Between peaks the numbers run in a straight line; before the first and after the last they follow how many people enter the subway each hour (MTA, October 2026)."""
import gzip,json,pickle,glob,time,sys
from collections import defaultdict
from pathlib import Path
import numpy as np, shapely as sh, pyproj
from scipy.spatial import cKDTree
import planim, bridges
from dem_check import at
t0=time.time(); say=lambda *a:print(*a,round(time.time()-t0),'s',flush=True)
P,C,G,L=pickle.load(open('work/ped.pkl','rb')); M=np.load('work/ped_xy.npy'); n=np.array([len(g) for g in G]); lines=sh.linestrings(M,indices=np.repeat(np.arange(len(n)),n))
keep=(P.max(1)>=1)&(sh.length(lines)>1); lines=sh.simplify(lines[keep],.3); P=P[keep]; L=sh.length(lines); mid=sh.line_interpolate_point(lines,.5,normalized=True); say('segments with walkers',len(lines),'km',round(L.sum()/1000))
q5=np.array([.12,.3,.5,.7,.88]); smp=sh.line_interpolate_point(np.repeat(lines,5),np.tile(q5,len(lines)),normalized=True)
def inside(name,want=None):
    k,w,f,s=pickle.load(open(f'work/pl_{name}.pkl','rb')); g=sh.from_wkb(w)
    if want is not None: g=g[np.isin(k,want)]
    a,b=sh.STRtree(g).query(smp,predicate='within'); hit=np.full(len(smp),-1); hit[a]=b; return g,hit
road,hr=inside('roadbed',[8,9,10]); onroad=(hr.reshape(-1,5)>=0).mean(1); side,hs=inside('sidewalk'); onside=(hs.reshape(-1,5)>=0).mean(1); say('on roadways',(onroad>.5).sum(),'on sidewalks',(onside>.5).sum())
soft=np.zeros(len(lines),bool)
for nme in ('park','plaza','openspace','boardwalk','median'): soft|=(inside(nme)[1].reshape(-1,5)>=0).mean(1)>.5
# kinds: 0 sidewalk or path, 1 crosswalk, 2 walkway on a bridge
kind=np.where((onroad>.35)&(L<48),1,0); long=(onroad>.5)&(L>=48)
# ---- room to either side, from the surveyed sidewalk edges
hw=np.where(kind==1,1.5,1.); edge=sh.boundary(side); j=np.flatnonzero(hs>=0); dist=np.full(len(smp),np.nan); dist[j]=sh.distance(smp[j],edge[hs[j]]); 
with np.errstate(all='ignore'): m=np.nanpercentile(dist.reshape(-1,5),40,axis=1)
ok=(kind==0)&np.isfinite(m); hw[ok]=np.clip(m[ok]-.3,.25,3.2); say('half width of sidewalks, median',np.median(hw[ok]).round(2))
# ---- indoors: passages through buildings that the survey doesn't show as sidewalk
fp=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); a,b=sh.STRtree(fp).query(smp,predicate='within'); ind=np.zeros(len(smp),bool); ind[a]=True; ind=ind.reshape(-1,5).mean(1)>.3; say('inside buildings, dropped',ind.sum())
# ---- heights: the ground, or the surveyed deck where the ground is water or a road runs below
lines=sh.segmentize(lines,18); xy,ix=sh.get_coordinates(lines,return_index=True); z=at(*xy.T); decks=pickle.load(open('work/decks.pkl','rb')); attrs,geom=bridges.load(); use=[i for i in np.flatnonzero(attrs.feat_code.isin([2300,2350])) if decks[i] and decks[i][2] is not None]
hz=np.full(len(xy),np.nan); pi,di=sh.STRtree(sh.buffer(geom[use],2)).query(sh.points(xy),predicate='within'); s=di.argsort()
for grp in np.split(s,np.flatnonzero(np.diff(di[s]))+1):
    if not len(grp): continue
    i=pi[grp]; ox,oy,step,h=decks[use[di[grp[0]]]][2]; u,v=np.rint((xy[i]-[ox,oy])/step).astype(int).T; hz[i]=np.fmax(hz[i],h[v.clip(0,h.shape[0]-1),u.clip(0,h.shape[1]-1)])
cut=np.r_[0,np.flatnonzero(np.diff(ix))+1,len(ix)]; k,w,f,_=pickle.load(open('work/pl_hydro.pkl','rb')); water=sh.from_wkb(w)[k==15]; a,b=sh.STRtree(water).query(mid,predicate='within'); wet=np.zeros(len(lines),bool); wet[a]=True
nd=np.add.reduceat(np.isfinite(hz).astype(int),cut[:-1]); np_=np.diff(cut); ondeck=nd>=.6*np_; up=(wet|(long&~soft))&ondeck; bad=(wet&~ondeck)|(long&~ondeck&~soft)|ind; z=np.where(np.repeat(up,np_)&np.isfinite(hz),np.fmax(z,hz),z); kind[up]=2; hw[up]=.8
fin=np.minimum.reduceat(np.where(np.isfinite(z),1,0),cut[:-1])>0; bad|=~fin; say('on bridges',up.sum(),'over water or roads without a deck, dropped',(bad&~ind).sum())
# ---- which light each crosswalk waits for
H=[]
for p in glob.glob('site/roads/*_*.bin'):
    d=json.loads(gzip.decompress(open(p,'rb').read())).get('heads',[]); H+=[d[i:i+7] for i in range(0,len(d),7)]
H=np.array(H,float); hx=H[:,:2]*.1; ha=H[:,3]*.001-np.pi; T=cKDTree(hx); cw=np.flatnonzero((kind==1)&~bad); first=xy[cut[cw]]; last=xy[cut[cw+1]-1]; th=np.arctan2(*(last-first).T[::-1]); sig={}
for c,m,a,near in zip(cw,sh.get_coordinates(mid[cw]),th,T.query_ball_point(sh.get_coordinates(mid[cw]),34)):
    if not near: continue
    near=np.array(near); par=np.abs(np.sin(ha[near]-a)); d=np.hypot(*(hx[near]-m).T); same=near[par<.5]
    if len(same): i=same[np.argmin(np.hypot(*(hx[same]-m).T))]; sig[c]=(int(H[i,4]),int(H[i,5]),int(H[i,6]),0)
    else: i=near[np.argmin(d)]; sig[c]=(int(H[i,4]),int(H[i,5]),int(H[i,6]),1)   # nothing drives alongside: walk while the street being crossed has a red light
say('crosswalks',len(cw),'with lights',len(sig))
# ---- join ends, pack into 1 km tiles
ok=np.flatnonzero(~bad); ends=np.r_[xy[cut[ok]],xy[cut[ok+1]-1]]; tr=cKDTree(ends); root=np.arange(len(ends))
def find(q):
    while root[q]!=q: root[q]=root[root[q]]; q=root[q]
    return q
for a,b in tr.query_pairs(.35): root[find(a)]=find(b)
ids=np.unique([find(q) for q in range(len(ends))],return_inverse=True)[1]; A,B=ids[:len(ok)],ids[len(ok):]; deg=np.bincount(ids); say('corners',len(deg),'dead ends',(deg==1).sum())
out=Path('site/walk'); out.mkdir(exist_ok=True); [p.unlink() for p in out.glob('*.bin')]; blocks=defaultdict(list); MX=sh.get_coordinates(mid)
for q,i in enumerate(ok):
    pts=np.rint(np.c_[xy[cut[i]:cut[i+1]],z[cut[i]:cut[i+1]]]*10).astype(int); rec=[int(A[q]),int(B[q]),int(kind[i])+(4 if i in sig else 0),int(round(hw[i]*10)),*np.rint(P[i]).astype(int).tolist()]
    if i in sig: rec+=sig[i]
    blocks[tuple((MX[i]//1000).astype(int))].append(rec+[len(pts)]+pts[0].tolist()+np.diff(pts,axis=0).ravel().tolist())
size=0
for (x,y),r in blocks.items(): b=gzip.compress(json.dumps(r,separators=(',',':')).encode(),9,mtime=0); size+=len(b); (out/f'{x}_{y}.bin').write_bytes(b)
# ---- the shape of the day
S=np.zeros((2,24)); ND=[20,8]
for r in json.load(open('raw/ped/subway_hours.json')): S[int(int(r['d']) in (0,6)),int(r['h'])]+=float(r['n'])
W=[]
for d in (0,1):
    s=np.r_[S[d],S[d,0]]; f=lambda h:np.interp(h%24,np.arange(25)+.5,np.r_[s[:24],s[0]]) if h%24>=.5 else np.interp(h%24+24,[23.5,24.5],[s[23],s[0]]); rows=[]
    for h in range(24):
        h=h+.5
        if h<3: rows.append([0,0,f(h)/f(17.5)])
        elif h<=8.5: rows.append([f(h)/f(8.5),0,0])
        elif h<13: u=(h-8.5)/4.5; rows.append([1-u,u,0])
        elif h<17.5: u=(h-13)/4.5; rows.append([0,1-u,u])
        else: rows.append([0,0,f(h)/f(17.5)])
    W.append(np.round(rows,3).tolist())
base=[(P[ok]*L[ok,None]).sum(0)/3600/1.3]; json.dump(dict(blocks=sorted(f'{x}_{y}' for x,y in blocks),hours=W,segments=len(ok),atonce=np.rint(base[0]).astype(int).tolist()),open(out/'index.json','w'),separators=(',',':')); say('tiles',len(blocks),'MB',round(size/1e6,1),'at once',np.rint(base[0]).astype(int).tolist()); print([[round(sum(r),2) for r in w] for w in W])
