"""Where birds and rats turn up, and when. Writes site/wild.json, which site/wild.js brings to life.

From records: how often each bird is seen month by month (iNaturalist), where hawks, ospreys, herons and egrets were photographed
in the past year (iNaturalist), how many birds fly over each borough on an average night (BirdCast, through Night Flight) and where
people reported rats (311). Everything else, including which patch of grass or sidewalk has birds on it, is chosen at random."""
import json, glob, gzip, datetime as dt, sys
import numpy as np, shapely as sh, pickle
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
from pathlib import Path
sys.path.insert(0,'bake'); import planim
HOME=Path(__file__).resolve().parents[5] if '.claude' in str(Path(__file__).resolve()) else Path(__file__).resolve().parents[2]; CENSUS=HOME/'nyc-wild-census/data'; NIGHT=HOME/'nyc-night-flight/data'; RATS=HOME/'nyc-rat-map/docs/data/points_recent.json'
rng=np.random.default_rng(20261226)
# how many at once, and how readily each bird uses each kind of place (0 to 1). These are judgments, not data.
FLOCK={'Rock pigeon':(4,13),'House sparrow':(3,8),'European starling':(3,10),'American robin':(1,3),'Canada goose':(4,13),'Mallard':(2,7),'Mourning dove':(1,3),'Northern cardinal':(1,2),'White-throated sparrow':(2,5),'Blue jay':(1,2),'Common grackle':(2,6),'Ring-billed gull':(2,8),'Double-crested cormorant':(1,3),'American herring gull':(1,5),'Brant':(6,16),'Mute swan':(1,2),'Laughing gull':(2,6),'Dark-eyed junco':(3,7),'Bufflehead':(2,6),'Northern shoveler':(3,9),'Ruddy duck':(3,9),'American black duck':(2,5),'Northern mockingbird':(1,1),'Gray catbird':(1,1),'American crow':(1,4)}
PLACE={'pave':{'Rock pigeon':1,'House sparrow':.7,'European starling':.35},
 'lawn':{'American robin':1,'European starling':.8,'Common grackle':.8,'Mourning dove':.6,'Blue jay':.5,'Northern cardinal':.4,'Northern mockingbird':.35,'White-throated sparrow':1,'Dark-eyed junco':1,'Gray catbird':.35,'American crow':1,'Rock pigeon':.2,'House sparrow':.4},
 'field':{'Canada goose':1,'American robin':.6,'European starling':.8,'Ring-billed gull':.5,'Common grackle':.4,'American crow':.8},
 'pond':{'Mallard':1,'Canada goose':.5,'Mute swan':.6,'Northern shoveler':.8,'Ruddy duck':.6,'Bufflehead':.3,'American black duck':.4,'Double-crested cormorant':.2},
 'harbor':{'Ring-billed gull':1,'American herring gull':1,'Laughing gull':1,'Double-crested cormorant':1,'Brant':1,'Bufflehead':.8,'American black duck':.5,'Canada goose':.3,'Mallard':.3,'Mute swan':.3}}
def ground():
    D=np.load('work/dem4.npy',mmap_mode='r')
    def z(x,y): i=np.clip((np.asarray(x)/4).astype(int),0,11999); j=np.clip((np.asarray(y)/4).astype(int),0,11999); return D[j,i].astype(float)/100
    return D,z
def thin(xy,gap,order=None):
    """keep points at least `gap` apart, in the order given"""
    t=cKDTree(xy); off=np.zeros(len(xy),bool); out=[]
    for i in (range(len(xy)) if order is None else order):
        if off[i]: continue
        out.append(i); off[t.query_ball_point(xy[i],gap)]=True
    return np.array(out)
def sidewalks():
    R=[]
    for f in sorted(glob.glob('site/walk/*_*.bin')):
        for r in json.loads(gzip.open(f).read()):
            if r[2]&3: continue
            o=14 if r[2]>3 else 10; n=r[o]; c=np.array(r[o+1:o+1+3*n]).reshape(-1,3).cumsum(0)/10; d=np.r_[0,np.hypot(*np.diff(c[:,:2],axis=0).T).cumsum()]
            if d[-1]<6: continue
            R.append((c,d,r[3]/10,max(r[4:10]),r[5]))
    return R
def on(seg,s,lat):
    c,d,*_=seg; k=min(max(np.searchsorted(d,s)-1,0),len(d)-2); L=max(d[k+1]-d[k],1e-6); t=(c[k+1]-c[k])/L; p=c[k]+t*(s-d[k]); return p[0]-t[1]*lat,p[1]+t[0]*lat,p[2],float(np.arctan2(t[1],t[0]))
def nights():
    """Birds in the air over each borough at the height of an average night, by half month; and how the night's traffic rises and falls"""
    B={'US-NY-061':'Manhattan','US-NY-005':'Bronx','US-NY-047':'Brooklyn','US-NY-081':'Queens','US-NY-085':'Staten Island'}; by={}; years=set(); peak={}; prof={}
    for f in sorted(NIGHT.glob('season/*.json')):
        d=json.loads(f.read_text()); years.add(f.stem[:4])
        for b in B:
            for t,v in zip(d['dates'],d['birdcast'][b]['night']):
                if v is not None: q=dt.date.fromisoformat(t); by.setdefault((b,(q.month-1)*2+(q.day>15)),[]).append(v)
    for s in ('spring','fall'):
        C=json.loads((NIGHT/f'curves/2026-{s}.json').read_text()); r=[]; P={}
        for t,q in C.items():
            for b in B:
                c=q.get(b); 
                if not c or not c['t'] or c['t']<3000: continue
                a=[(x[0],x[1] or 0) for x in c['s']]; r.append((max(v for _,v in a),c['t']))
                for h,v in a: P[h]=P.get(h,0)+v
        peak[s]=float(np.sum([q[0] for q in r])/np.sum([q[1] for q in r])); m=max(P.values()); hrs=[f'{h%24:02d}:00' for h in range(17,32)]; prof[s]=[round(P.get(h,0)/m,3) for h in hrs]
    # square km inside each borough's legal boundary, water included
    A={f['properties']['boroname']:float(f['properties']['shape_area'])*.09290304/1e6 for f in json.load(open('raw/boro_water.geojson'))['features']}
    out={B[b]:[round(float(np.mean(by.get((b,k),[0])))*peak['spring' if k<13 else 'fall']/A[B[b]],1) for k in range(24)] for b in B}
    return dict(perkm2=out,hours=prof,peak={k:round(v,4) for k,v in peak.items()},years=[min(years),max(years)])
if __name__=='__main__':
    D,z=ground(); M=json.load(open('raw/wild/months.json')); A=np.array(M['all'],float); names=list(M['birds']); share={k:np.array(v)/A for k,v in M['birds'].items()}
    place={}
    for h,P in PLACE.items():
        w=np.array([share[k]*a for k,a in P.items()]); t=w.sum(0); place[h]=dict(birds=[names.index(k) for k in P],w=(w/t.max()).round(4).tolist())
    rows={}; W=sidewalks(); print('sidewalk blocks',len(W),flush=True)
    # sidewalks and plazas: likelier where more people walk, so more crumbs
    flow=np.array([s[3] for s in W],float); L=np.array([s[1][-1] for s in W]); pr=np.sqrt(flow)*L; pick=rng.choice(len(W),26000,p=pr/pr.sum()); P=[]
    for i in pick: s=W[i]; P.append((*on(s,rng.uniform(2,L[i]-2),rng.uniform(-.7,.7)*s[2]),s[2]))
    P=np.array(P); k=thin(P[:,:2],70)[:5200]; rows['pave']=[[round(a*10) for a in (x,y,zz,min(4,1.2+h))] for x,y,zz,_,h in P[k]]
    # parks: 8-metre grid of grass, away from buildings and water
    from rasterio.features import rasterize; from affine import Affine
    g=sh.from_wkb(pickle.load(open('work/pl_park.pkl','rb'))[1]); N=6000; T=Affine(8,0,0,0,8,0); park=rasterize([(p,1) for p in g if p.area>1500],out_shape=(N,N),transform=T,fill=0,dtype='uint8').astype(bool); wat=np.load('work/wat4.npy')[:12000,:12000]; wat8=wat[::2,::2]|wat[1::2,1::2]; wall=np.load('work/wall4.npy'); wall8=wall[::2,::2]|wall[1::2,1::2]|wall[::2,1::2]|wall[1::2,::2]
    j,i=np.nonzero(park&~wat8&~wall8); q=rng.permutation(len(i))[:60000]; xy=np.c_[i[q],j[q]]*8.+rng.uniform(1,7,(len(q),2)); tz=np.load('work/trees.npz'); tr=cKDTree(np.c_[tz['x'],tz['y']]); dt_=tr.query(xy)[0]; k=thin(xy,75); xy,dt_=xy[k],dt_[k]; ok=np.isfinite(z(*xy.T))&(z(*xy.T)>.4); xy,dt_=xy[ok],dt_[ok]; print('park spots',len(xy),'open',int((dt_>14).sum()),flush=True)
    keep=rng.random(len(xy))<.62; xy,dt_=xy[keep],dt_[keep]
    for name,sel,r in (('field',dt_>14,9),('lawn',(dt_<=14)&(dt_>1.6),5)): p=xy[sel]; rows[name]=[[round(a*10) for a in (x,y,zz,r)] for (x,y),zz in zip(p,z(*p.T))]
    # water: distance to shore sets how far a bird may paddle
    dist=distance_transform_edt(wat8)*8; h8=D[::2,::2].astype(float)/100; tidal=~np.isfinite(h8)|(h8<.6); lab_p=wat8&~tidal&(dist>=12); lab_h=wat8&tidal&(dist>=24)&(dist<=170)
    j,i=np.nonzero(lab_p); q=rng.permutation(len(i)); xy=np.c_[i[q],j[q]]*8.+4; k=thin(xy,75); p=xy[k]; rows['pond']=[[round(a*10) for a in (x,y,zz,min(22,d-6))] for (x,y),zz,d in zip(p,z(*p.T),dist[(p[:,1]//8).astype(int),(p[:,0]//8).astype(int)])]
    j,i=np.nonzero(lab_h); q=rng.permutation(len(i))[:200000]; xy=np.c_[i[q],j[q]]*8.+4; k=thin(xy,260); p=xy[k]; p=p[sh.contains_xy(sh.buffer(sh.from_wkb(open('work/city.wkb','rb').read()),400),*p.T)] if Path('work/city.wkb').exists() else p; rows['harbor']=[[round(a*10) for a in (x,y,0,min(40,d-12))] for (x,y),d in zip(p,dist[(p[:,1]//8).astype(int),(p[:,0]//8).astype(int)])]
    # birds people photographed in the past year, at the spot and in the month
    S=json.load(open(CENSUS/'sightings.json')); WADE={'Great Egret':'Great egret','Great Blue Heron':'Great blue heron','Black-crowned Night Heron':'Black-crowned night heron','Snowy Egret':'Snowy egret'}; SOAR={'Red-tailed Hawk':'Red-tailed hawk','Eastern Red-tailed Hawk':'Red-tailed hawk','Osprey':'Osprey','American Osprey':'Osprey','Bald Eagle':'Bald eagle','Peregrine Falcon':'Peregrine falcon'}
    wt=distance_transform_edt(~wat8,return_distances=True,return_indices=True); extra=[]; 
    for kind,K,gap in (('wade',WADE,60),('soar',SOAR,350)):
        R=[s for s in S if s['common'] in K]; xy=planim.model(np.array([[s['lon'],s['lat']] for s in R])); out=[]
        for n in sorted(set(K.values())):
            ix=np.array([a for a,s in enumerate(R) if K[s['common']]==n]); mo=np.array([int(R[a]['date'][5:7]) for a in ix])
            for m in range(1,13):
                q=ix[mo==m]
                if not len(q): continue
                for a in q[thin(xy[q],gap)]:
                    x,y=xy[a]
                    if not(0<x<47900 and 0<y<47900): continue
                    if kind=='wade':
                        jj,ii=int(y//8),int(x//8); d=wt[0][jj,ii]*8; 
                        if d>50: continue
                        wj,wi=wt[1][:,jj,ii]
                        if wat8[jj,ii]:                      # out on the water: bring it in to the edge
                            c=dist[max(0,wj-20):wj+21,max(0,wi-20):wi+21]; e=np.argwhere((c>0)&(c<=9)); 
                            if not len(e): continue
                            e=e+[max(0,wj-20),max(0,wi-20)]; wj,wi=e[np.argmin(((e-[wj,wi])**2).sum(1))]
                        x,y=wi*8+4,wj*8+4; h=z([x],[y])[0]; h=0 if not np.isfinite(h) or h<.6 else h
                        out.append([round(x*10),round(y*10),round(h*10),n,m])
                    else: h=z([x],[y])[0]; out.append([round(x*10),round(y*10),round((h if np.isfinite(h) and h>0 else 0)*10),n,m])
        rows[kind]=out; print(kind,len(out),{n:sum(r[3]==n for r in out) for n in sorted(set(K.values()))},flush=True)
    # rats: 311 sightings, moved to the nearest sidewalk
    r=json.load(open(RATS)); xy=planim.model(np.array([[a[1],a[0]] for a in r],float)); mid=[];own=[]
    for a,s in enumerate(W):
        for t in np.arange(4,s[1][-1]-3,8): mid.append(on(s,t,0)[:2]); own.append((a,t))
    d,i=cKDTree(mid).query(xy); ok=d<45; k=np.flatnonzero(ok)[thin(xy[ok],45)]; R=[]
    for a in k: s,t=own[i[a]]; s=W[s]; x,y,zz,h=on(s,t,rng.choice([-1,1])*max(.2,s[2]-.1)); R.append([round(x*10),round(y*10),round(zz*10),round(h*1000)])
    rows['rats']=R; mon=np.bincount([int(a[2][5:7]) for a in r],minlength=13)[1:]; print('rat reports',len(r),'near a sidewalk',int(ok.sum()),'spots',len(R),'by month',mon.tolist())
    seen=sorted({n for k in('wade','soar') for n in (q[3] for q in rows[k])}); 
    for k in ('wade','soar'): rows[k]=[[*q[:3],seen.index(q[3]),q[4]] for q in rows[k]]
    n=nights(); out=dict(names=names,season={k:(v/v.max()).round(3).tolist() for k,v in share.items()},flock=[FLOCK.get(k,(1,1)) for k in names],place=place,seen=seen,rows={k:[c for q in v for c in q] for k,v in rows.items()},rat=(mon/mon.max()).round(3).tolist(),night=n,
      about=dict(photos=int(A.sum()),fetched=M['fetched'],sightings=[min(s['date'] for s in S),max(s['date'] for s in S)],rats=len(r),ratspots=len(R),ratmonths=[min(a[2] for a in r),max(a[2] for a in r)]))
    Path('site/wild.json').write_text(json.dumps(out,separators=(',',':'))); print({k:len(v) for k,v in rows.items()}); print('night per km2 Manhattan',n['perkm2']['Manhattan'],n['hours'],n['peak'],n['years']); print('KB',round(Path('site/wild.json').stat().st_size/1024))
