"""Pack optional simulated traffic and persistent street details. Run after ground, bridges and fetch_traffic."""
from collections import defaultdict
from pathlib import Path
import gzip, json, pickle
import numpy as np
import pandas as pd
import shapely as sh
from affine import Affine
from rasterio.features import rasterize
from scipy.spatial import cKDTree
from planim import model, load
from dem_check import at
import bridges

OUT=Path('site/roads')
OUT.mkdir(exist_ok=True)
rng=np.random.default_rng(869)
blocks=defaultdict(lambda: dict(paths=[],curb=[],racks=[],baskets=[]))

def profiles():
    counts=pd.concat([pd.read_csv(f'raw/atr{y}.csv.gz') for y in range(2022,2026)], ignore_index=True)
    dates=pd.to_datetime(dict(year=counts.yr,month=counts.m,day=counts.d))
    # Use complete directional days so a partial count cannot skew the overnight dip.
    time=counts.hh*60+counts.mm
    samples=counts.assign(date=dates,time=time)
    samples=samples[samples.mm%15==0]
    keys=['segmentid','direction','date']
    samples=samples[samples.groupby(keys).time.transform('size')==96]
    daily=samples.pivot_table(index=keys,columns='time',values='vol').dropna()
    assert daily.shape[1]==96 and len(daily)>500
    days=daily.index.get_level_values('date').day_of_week
    motor=daily.to_numpy().reshape(-1,24,4).sum(axis=2)
    hourly=np.array([motor[mask].mean(axis=0) for mask in [days<5,days==5,days==6]])
    # Socrata date_extract_dow uses Sunday = 0. Combine interval totals before taking means.
    bike=pd.read_csv('raw/bikehours.csv.gz')
    bike.columns=['month','weekday','hour','total','samples']
    bike['day']=np.select([bike.weekday==0,bike.weekday==6],[2,1],0)
    by=bike.groupby(['month','day','hour']).sum()
    pedal=(by.total/by.samples*4).to_numpy().reshape(12,3,24)
    def normalized(arr):return (arr/arr.mean()).round(4).tolist()
    return dict(motor=normalized(hourly),bike=normalized(pedal),intervals=len(counts),completeDays=len(daily),
                segments=daily.index.get_level_values('segmentid').nunique(),bikeIntervals=int(bike.samples.sum()))

def put_points(key,xy,angle):
    z=at(*xy.T)
    valid=np.isfinite(z)
    points=np.rint(np.c_[xy*10,z*10,angle*1000][valid]).astype(int)
    for x,y,h,a in points.tolist():
        blocks[x//20000,y//20000][key].extend((x,y,h,a))

def fixtures(lines):
    tree=sh.STRtree(lines)
    racks=pd.read_csv('raw/racks.csv.gz')
    xy=model(sh.get_coordinates(sh.from_wkt(racks.the_geom.values)))
    pts=sh.points(xy)
    road=lines[tree.nearest(pts)]
    dist=sh.line_locate_point(road,pts)
    start=sh.get_coordinates(sh.line_interpolate_point(road,np.maximum(0,dist-1)))
    end=sh.get_coordinates(sh.line_interpolate_point(road,dist+1))
    put_points('racks',xy,np.arctan2(*(end-start).T[::-1]))
    baskets=pd.read_csv('raw/baskets.csv.gz').dropna(subset=['longitude','latitude'])
    xy2=model(baskets[['longitude','latitude']].to_numpy())
    put_points('baskets',xy2,np.zeros(len(xy2)))
    return np.concatenate([xy,xy2])

def parking(d,lines,extra):
    # Test candidate parking positions against a 0.5 m raster of surveyed
    # roadway excluding intersections, medians and driveways. Work in 2 km cells.
    k,w,_,_=pickle.load(open('work/pl_roadbed.pkl','rb'))
    bed=sh.from_wkb(w)[k==8]
    rt=sh.STRtree(bed)
    fixtures=np.load('work/points.npy')
    hydrants=cKDTree(fixtures[fixtures[:,2]==1,:2])
    stops=cKDTree(fixtures[fixtures[:,2]==4,:2])
    street=cKDTree(extra)
    lengths=sh.length(lines)
    qty=np.maximum(0,np.floor((lengths-17)/6.5).astype(int))
    ok=(d.rw_type==1)&(d.number_park_lanes>0)&(d.from_level_code==13)&(d.to_level_code==13)&(d.streetwidth>=24)
    # Keep one side clear on a one-parking-lane street. Side is not in CSCL.
    for side in [1,-1]:
        n=qty*(ok&((side==1)|(d.number_park_lanes>=2))).to_numpy()
        ix=np.repeat(np.arange(len(d)),n)
        order=np.arange(len(ix))-np.repeat(n.cumsum()-n,n)
        keep=rng.random(len(ix))<.71
        ix=ix[keep]; order=order[keep]
        s=(lengths[ix]-(n[ix]-1)*6.5)*.5+order*6.5+rng.uniform(-.32,.32,len(ix))
        def loc(ds):return sh.get_coordinates(sh.line_interpolate_point(lines[ix],s+ds))
        center=loc(0); vec=loc(2)-loc(-2)
        vec/=np.maximum(.1,np.linalg.norm(vec,axis=1)[:,None])
        sign=side*np.where(d.trafdir.values[ix]=='TF',-1,1)
        right=np.c_[vec[:,1],-vec[:,0]]*sign[:,None]
        half=d.streetwidth.values[ix]*.1524
        xy=center+right*(half-1.32)[:,None]
        # Exclude geometries that cross obstacles, including curb-side shelters.
        valid=(hydrants.query(xy)[0]>6)&(stops.query(xy)[0]>12)&(street.query(xy)[0]>2.7)
        key=(xy[:,0]//2000)*100+xy[:,1]//2000
        sort=key.argsort()
        cuts=np.flatnonzero(np.diff(key[sort]))+1
        for ids in np.split(sort,cuts):
            ox,oy=np.floor(xy[ids[0]]/2000)*2000-10
            ids=ids[valid[ids]]
            if not len(ids):continue
            candidates=rt.query(sh.box(ox,oy,ox+2020,oy+2020))
            if not len(candidates):valid[ids]=False;continue
            mask=rasterize([(g,1) for g in bed[candidates]],(4040,4040),transform=Affine(.5,0,ox,0,.5,oy),dtype='uint8')
            def inside(offset,forward):
                x,y=((xy[ids]+right[ids]*offset+vec[ids]*forward-[ox,oy])*2).astype(int).T
                return mask[y,x].astype(bool)
            # A roadway on both sides well beyond the assumed curb suggests
            # the centreline is off or the street is much wider than recorded.
            valid[ids]=inside(.78,2)&inside(.78,-2)&inside(-.85,2)&inside(-.85,-2)&~inside(3.1,0)
        forward=np.where(d.trafdir.values[ix]=='TW',sign,np.where(d.trafdir.values[ix]=='TF',-1,1))
        angle=np.arctan2(vec[:,1]*forward,vec[:,0]*forward)
        put_points('curb',xy[valid],angle[valid])
        print('parked side',side,valid.sum(),flush=True)

def paths(d,lines):
    # Sample in model metres. Get elevations from the ground, preferring
    # surveyed deck samples for bridges and upper levels.
    lines=sh.segmentize(sh.simplify(lines,.34),12)
    xy,ix=sh.get_coordinates(lines,return_index=True)
    z=at(*xy.T)
    elev=((d.rw_type==3)|(d.from_level_code>13)|(d.to_level_code>13)).to_numpy()[ix]
    ids=np.flatnonzero(elev)
    decks=pickle.load(open('work/decks.pkl','rb'))
    attrs,geom=bridges.load()
    use=[i for i in np.flatnonzero(attrs.feat_code.isin([2300,2350])) if decks[i] and decks[i][2] is not None]
    pi,di=sh.STRtree(sh.buffer(geom[use],3)).query(sh.points(xy[ids]),predicate='within')
    sort=di.argsort()
    for group in np.split(sort,np.flatnonzero(np.diff(di[sort]))+1):
        if not len(group):continue
        i=ids[pi[group]]
        ox,oy,step,h=decks[use[di[group[0]]]][2]
        u,v=np.rint((xy[i]-[ox,oy])/step).astype(int).T
        heights=h[v.clip(0,h.shape[0]-1),u.clip(0,h.shape[1]-1)]
        z[i]=np.fmax(z[i],heights)
    edges=[]; before=defaultdict(list); after=defaultdict(list)
    cuts=np.r_[0,np.flatnonzero(np.diff(ix))+1,len(ix)]
    for i,row in enumerate(d.itertuples()):
        a,b=cuts[i:i+2]
        if not np.isfinite(z[a:b]).all() or z[a:b].min() < -1 or b-a<2:continue
        coords=np.c_[xy[a:b],z[a:b]]
        dist=np.linalg.norm(np.diff(coords[:,:2],axis=0),axis=1).sum()
        if dist<3:continue
        for direction in ['FT','TF']:
            motor=row.trafdir in (direction,'TW') and row.rw_type!=6
            bikes=row.bike_trafdir in (direction,'TW')
            if not motor and not bikes:continue
            pts=coords if direction=='FT' else coords[::-1]
            tw=row.trafdir=='TW'
            lanes=max(1,min(4,int((row.number_travel_lanes or 1)/(2 if tw else 1))))
            width=max(4,round(row.streetwidth*.3048,1))
            kind=0 if not motor else 3 if row.rw_type in (2,9) or row.posted_speed>=40 else 2 if lanes>1 or row.truck_route_type else 1
            bike=2 if bikes else int(row.rw_type==1 and not row.nonped and not row.bike_trafdir)
            if not motor:lanes=1
            # Join consecutive segments on the same street with comparable flow.
            def node(p):return (row.full_street_name,kind,lanes,tuple(np.rint(p[:2]*10)))
            before[node(pts[0])].append(len(edges));after[node(pts[-1])].append(len(edges))
            edges.append((pts,dist,[kind,lanes,int(tw),round(width*10),int(bool(row.truck_route_type)),bike,row.boroughcode]))
    links={};prev=set()
    for node,ins in after.items():
        outs=before.get(node,[])
        if not outs:continue
        for i in ins:
            p=edges[i][0]; v=p[-1,:2]-p[-2,:2]
            best=.62;target=None
            for j in outs:
                if j in prev:continue
                q=edges[j][0]; w=q[1,:2]-q[0,:2]
                cos=v@w/max(1e-5,np.linalg.norm(v)*np.linalg.norm(w))
                if cos>best:best=cos;target=j
            if target is not None:links[i]=target;prev.add(target)
    seen=set()
    for start in [i for i in range(len(edges)) if i not in prev]+list(range(len(edges))):
        i=start;offset=0
        while i is not None and i not in seen:
            seen.add(i); pts,dist,info=edges[i]
            # Long segments are split so only roads near the camera are streamed.
            for first in range(0,len(pts)-1,32):
                part=pts[first:first+33]
                key=tuple((part.mean(axis=0)[:2]//2000).astype(int))
                values=np.rint(part*10).astype(int).ravel().tolist()
                blocks[key]['paths'].append([start,round(offset*10),*info,*values])
                offset+=np.linalg.norm(np.diff(part[:,:2],axis=0),axis=1).sum()
            i=links.get(i)
    print('directed segments',len(seen),'joined',len(links),flush=True)

if __name__=='__main__':
    meta=profiles()
    d,geo=load('cscl')
    ok=(d.status==2)&d.rw_type.isin([1,2,3,6,9])&((d.trafdir!='NV')|d.bike_trafdir.notna())
    d=d[ok].reset_index(drop=True).fillna({k:0 for k in ['streetwidth','posted_speed','number_travel_lanes','truck_route_type']})
    for k in ['bike_trafdir','nonped','full_street_name']:d[k]=d[k].fillna('')
    lines,parts=sh.get_parts(geo[ok],return_index=True)
    d=d.iloc[parts].reset_index(drop=True)
    extra=fixtures(lines)
    paths(d,lines)
    parking(d,lines,extra)
    meta['blocks']=[]
    for (x,y),data in sorted(blocks.items()):
        name=f'{x}_{y}'
        (OUT/(name+'.bin')).write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),6,mtime=0))
        meta['blocks'].append(name)
    for k in ['racks','baskets','curb']:meta[k]=sum(len(b[k])//4 for b in blocks.values())
    (OUT/'index.json').write_text(json.dumps(meta,separators=(',',':')))
    print({k:v for k,v in meta.items() if isinstance(v,int)})
