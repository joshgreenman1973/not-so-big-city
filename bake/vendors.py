"""Food carts and trucks. Writes site/vendors.json, drawn by site/vendors.js.

Real spots: Parks Department permits in force that carry a location, and carts and trucks mapped on OpenStreetMap.
The rest are placed at random: most where most people walk, with the share in six ZIP codes set by the Street Vendor Project's survey
(Auerbach and others, arXiv 2406.00527) and each cart set out by the Health Department's rules for sidewalks."""
import json, glob, gzip, ast, struct, sys, pickle
import numpy as np, shapely as sh, pyproj
from scipy.spatial import cKDTree
from pathlib import Path
sys.path.insert(0,'bake'); import planim, curbs
from wildlife import ground, sidewalks, on
rng=np.random.default_rng(5800)
CARTS,TRUCKS,ICE=2200,170,130                                   # how many to place. A guess: the city has issued more than 5,800 permits (March 2026), and not every cart is out at once
SHARE={'11368':.16,'11372':.03,'11354':.03,'10036':.05,'10019':.04,'10001':.03}
WIDE,CROSS,STOP,DOOR=3.66,3.05,3.05,3.05                         # 12-foot sidewalk; 10 feet from crosswalks, bus stops and subway entrances
HALF_L,HALF_W=1.3,.75                                            # half a cart's length and width
KINDS=['halal','coffee','hotdog','fruit','taco','ices','truck','icecream']
if __name__=='__main__':
    D,z=ground(); W=sidewalks(); bed_g=sh.from_wkb(pickle.load(open('work/pl_roadbed.pkl','rb'))[1]); bed=sh.STRtree(bed_g); edge=[sh.boundary(g) for g in bed_g]; walls=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); wt=sh.STRtree(walls)
    F={}; cross=[]
    for f in glob.glob('site/roads/*_*.bin'):
        for k,v in json.loads(gzip.open(f).read()).items():
            if k!='paths' and len(v): F.setdefault(k,[]).append(np.array(v).reshape(-1,4))
    F={k:np.concatenate(v)*[.1,.1,.1,.001] for k,v in F.items() if v and v[0].shape[1]==4}
    for f in glob.glob('site/signals/*_*.bin'): j=json.loads(gzip.open(f).read()); F.setdefault('post_',[]).append(np.array(j.get('posts') or [],float).reshape(-1,4)*[.1,.1,.1,.001]); F.setdefault('arm_',[]).append(np.array(j.get('arms') or [],float).reshape(-1,5)[:,:4]*[.1,.1,.1,.001])
    F['post_']=np.concatenate(F['post_']); F['arm_']=np.concatenate(F['arm_']); tz=np.load('work/trees.npz'); t=np.c_[tz['x'],tz['y']]
    things=np.concatenate([v[:,:2] for k,v in F.items() if k not in('curb','stops')]+[t]); TH=cKDTree(things); ST=cKDTree(F['stops'][:,:2]); E=np.array([r[:2] for r in json.load(open('site/entrances.json'))['rows']])/10; EN=cKDTree(E)
    for f in glob.glob('site/walk/*_*.bin'):
        for r in json.loads(gzip.open(f).read()):
            if r[2]&3==1: o=14 if r[2]>3 else 10; cross.append(np.array(r[o+1:o+1+3*r[o]]).reshape(-1,3).cumsum(0)[:,:2]/10)
    XS=sh.STRtree([sh.LineString(c) for c in cross]); print('things',len(things),'crosswalks',len(cross),flush=True)
    def curb(xy,far=9):
        """nearest curb: the point, the way toward the sidewalk, and how wide the sidewalk is there"""
        p=sh.points(xy); i,j=bed.query(p,predicate='dwithin',distance=far); best={}
        for a,b in zip(i,j):
            d=p[a].distance(edge[b])
            if d<best.get(a,(1e9,))[0]: best[a]=(d,b)
        out=np.full((len(xy),4),np.nan)
        for a,(d,b) in best.items():
            e=edge[b]; s=e.project(p[a]) if e.geom_type=='LineString' else None
            if s is None: e=min(e.geoms,key=p[a].distance); s=e.project(p[a])
            c=e.interpolate(s); q=e.interpolate(min(s+1.5,e.length)); r=e.interpolate(max(s-1.5,0)); n=np.array([-(q.y-r.y),q.x-r.x]); L=np.hypot(*n)
            if L<2.9: continue                                      # not a straight stretch of curb
            n/=L; v=np.array([p[a].x-c.x,p[a].y-c.y]); n*=np.sign(v@n) or 1; out[a]=[c.x,c.y,*n]
        return out
    def fits(c,n,half=HALF_L):
        """can a cart stand at this curb by the rules?"""
        a=np.array([-n[1],n[0]]); m=c+n*(.23+HALF_W); q=sh.LineString([c+n*.3,c+n*WIDE]); lane=sh.LineString([c+n*1.2-a*half,c+n*1.2+a*half])
        if len(wt.query(q,predicate='intersects')) or len(wt.query(lane,predicate='intersects')) or len(bed.query(sh.LineString([c+n*.5-a*half,c+n*.5+a*half]),predicate='intersects')) or len(bed.query(sh.Point(*(c+n*2.6)),predicate='intersects')): return None
        for i in TH.query_ball_point(m,2.6): u=things[i]-m
        near=things[TH.query_ball_point(m,2.6)]-m
        if len(near) and ((abs(near@a)<half+.35)&(abs(near@n)<HALF_W+.3)).any(): return None
        if ST.query(m)[0]<STOP+half+6 or EN.query(m)[0]<DOOR+half+1.5 or len(XS.query(sh.Point(*m),predicate='dwithin',distance=CROSS+half+1.5)): return None
        return m
    Z=json.load(open('raw/wild/zips.geojson'))['features']; to=lambda g:sh.transform(sh.make_valid(g),planim.model); zips=[(f['properties']['modzcta'],to(sh.geometry.shape(f['geometry']))) for f in Z]; zt=sh.STRtree([g for _,g in zips])
    flow=np.array([s[3] for s in W],float); L=np.array([s[1][-1] for s in W]); mid=np.array([on(s,s[1][-1]/2,0)[:2] for s in W]); zi=np.full(len(W),-1); a,b=zt.query(sh.points(mid),predicate='within'); zi[a]=b; code=np.array([zips[i][0] if i>=0 else '' for i in zi]); six=np.isin(code,list(SHARE))
    rows=[]; used=[]; count={}
    def place(want,mask,gap=16):
        w=np.where(mask,flow**1.15*L,0); 
        if not w.sum() or want<1: return
        n=0
        for rd in range(14):
            i=rng.choice(len(W),min(want*3,4000),p=w/w.sum()); xy=np.array([on(W[k],rng.uniform(3,L[k]-3),0)[:2] for k in i]); C=curb(xy)
            for c in C:
                if n>=want: return n
                if not np.isfinite(c[0]): continue
                m=fits(c[:2],c[2:])
                if m is None or (used and min(np.hypot(*(np.array(used[-6000:])-m).T))<gap): continue
                used.append(m); rows.append([*m,float(np.arctan2(-c[3],-c[2])),0,0,'']); n+=1
        return n
    # mapped by volunteers
    KIND=lambda n,c:'truck' if ('truck' in n.lower() or c=='food_truck') else 'coffee' if 'coffee' in (n+str(c)).lower() else 'hotdog' if 'dog' in n.lower() else 'taco' if 'mexican' in str(c) or 'taco' in str(c) or 'pupusa' in n.lower() or 'quesad' in n.lower() else 'fruit' if c=='greengrocer' else 'halal'
    nm=lambda s:''.join(ch for ch in (s or '') if ord(ch)<0x250).strip().replace(' l','') if s and s.endswith(' l') else (s or '').strip()
    real=[]
    for e in json.load(open('raw/wild/osm_vendors.json'))['elements']:
        t=e['tags']; p=e if 'lat' in e else e['center']; k=KIND(t.get('name',''),t['street_vendor'] if t.get('street_vendor')=='food_truck' else t.get('shop')=='greengrocer' and 'greengrocer' or t.get('cuisine')); real.append((p['lon'],p['lat'],k,2,nm(t.get('name'))))
    T=pyproj.Transformer.from_crs(2263,4326,always_xy=True)
    for f,k in (('Pushcart','hotdog'),('Mobile_Truck','icecream')):
        seen=set()
        for r in json.load(open(f'raw/wild/parks_{f}.json')):
            if r.get('geometrytype')!='POINT': continue
            x,y=struct.unpack('<dd',ast.literal_eval(r['shape'])[6:22]); key=(round(x),round(y))
            if key not in seen: seen.add(key); real.append((*T.transform(x,y),k,1,''))
    xy=planim.model(np.array([r[:2] for r in real])); slots=F['curb']; right=np.array([bool(len(bed.query(sh.Point(x+np.sin(a)*2.6,y-np.cos(a)*2.6),predicate='intersects'))) for x,y,_,a in slots]); SL=slots[~right]; SK=cKDTree(SL[:,:2]); print('curb slots with the sidewalk on the right',len(SL),'of',len(slots),flush=True)
    def bay(p,far):                                                # two parking spaces in a row, so a truck fits
        for i in SK.query_ball_point(p,far) if far<60 else sorted(SK.query_ball_point(p,far),key=lambda i:np.hypot(*(SL[i,:2]-p))):
            d=np.array([np.cos(SL[i,3]),np.sin(SL[i,3])]); q=SL[i,:2]+d*6.4; k,j=SK.query(q)
            if k<1.1 and abs(np.angle(np.exp(1j*(SL[j,3]-SL[i,3]))))<.1: return (SL[i,:2]+SL[j,:2])/2,SL[i,3]
        return None
    C=curb(xy,14)
    for (lo,la,k,src,name),p,c in zip(real,xy,C):
        if k in('truck','icecream'):
            b=bay(p,70)
            if b is None: rows.append([*p,0. if not np.isfinite(c[0]) else float(np.arctan2(c[2],-c[3])),KINDS.index(k),src,name]); count['no curb']=count.get('no curb',0)+1
            else: rows.append([*b[0],b[1],KINDS.index(k),src,name])
        else:
            m=None
            if np.isfinite(c[0]): m=c[:2]+c[2:]*(.23+HALF_W); rows.append([*m,float(np.arctan2(-c[3],-c[2])),KINDS.index(k),src,name])
            else: rows.append([*p,float(rng.uniform(-3,3)),KINDS.index(k),src,name])
        used.append(np.array(rows[-1][:2]))
    nreal=len(rows); print('real spots',nreal,count,flush=True)
    for q,s in SHARE.items(): print(q,place(round(CARTS*s),code==q,11),'of',round(CARTS*s),flush=True)
    print('elsewhere',place(CARTS-(len(rows)-nreal),(zi>=0)&~six,22),flush=True); inz={q:int(sum(1 for r in rows[nreal:] if zips[zt.query(sh.Point(r[0],r[1]),predicate='within')[0]][0]==q)) for q in SHARE}; print(inz)
    # what each one sells. Green Carts, which sell fruit and vegetables, hold 1,000 of the permits; the rest of the mix is a guess
    for r in rows[nreal:]:
        zc=zips[zt.query(sh.Point(r[0],r[1]),predicate='within')[0]][0]; mid_=zc[:3]=='100' and zc not in('10026','10027','10029','10030','10031','10032','10033','10034','10035','10037','10039','10040'); p=[.36,.30,.17,.13,.01,.03] if mid_ else [.22,.10,.05,.25,.26,.12]; r[3]=int(rng.choice(6,p=p))
    # trucks by the curb on busy blocks; ice cream trucks beside parks from April to October
    n=0; w=np.where(zi>=0,flow**1.2*L,0); i=rng.choice(len(W),6000,p=w/w.sum()); 
    for k in i:
        if n>=TRUCKS: break
        b=bay(np.array(on(W[k],L[k]/2,0)[:2]),14)
        if b is None or min(np.hypot(*(np.array(used)-b[0]).T))<45 or ST.query(b[0])[0]<14: continue
        used.append(b[0]); rows.append([*b[0],b[1],6,0,'']); n+=1
    park=sh.from_wkb(pickle.load(open('work/pl_park.pkl','rb'))[1]); pt=sh.STRtree(park[sh.area(park)>3000]); m=0; o=rng.permutation(len(SL))
    for k in o:
        if m>=ICE: break
        if not len(pt.query(sh.Point(*SL[k,:2]),predicate='dwithin',distance=14)): continue
        b=bay(SL[k,:2]+.01,2)
        if b is None or min(np.hypot(*(np.array(used)-b[0]).T))<260: continue
        used.append(b[0]); rows.append([*b[0],b[1],7,0,'']); m+=1
    print('trucks',n,'ice cream',m)
    names=['']; out=[]
    for x,y,a,k,src,name in rows:
        if name not in names: names.append(name)
        zz=z([x],[y])[0]; i=np.argmin(np.hypot(*(slots[:,:2]-[x,y]).T)) if k>5 else None; zz=slots[i,2] if i is not None and np.hypot(*(slots[i,:2]-[x,y]))<9 else zz
        out+=[round(x*10),round(y*10),round((zz if np.isfinite(zz) else 1)*10),round(a*1000),k,src,names.index(name)]
    n=np.array(out).reshape(-1,7); info=dict(total=len(n),parks=int((n[:,5]==1).sum()),osm=int((n[:,5]==2).sum()),kinds={k:int((n[:,4]==i).sum()) for i,k in enumerate(KINDS)},zips=inz,carts=CARTS)
    Path('site/vendors.json').write_text(json.dumps(dict(kinds=KINDS,names=names,info=info,rows=out),separators=(',',':'),ensure_ascii=False)); print(info,'KB',round(Path('site/vendors.json').stat().st_size/1024))
