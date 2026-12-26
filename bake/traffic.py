"""Pack the streets the traffic simulation drives on, plus parked cars, bike racks and litter baskets. Run after ground, bridges and fetch_traffic.

Measured or counted: street centerlines, lane counts and widths, hourly rhythm, daily volumes, truck and taxi shares.
Assumed: how lanes share the width, light timing, which spaces are filled, and volumes on streets nobody has counted."""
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
POINTS=['curb','racks','baskets','hydrants','links','shelters','benches','meters','alarms','newsstands','fountains','docks','stops','lamps','guess']
blocks=defaultdict(lambda: dict(paths=[],heads=[],**{k:[] for k in POINTS}))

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

CAR,GAP=1.82,.32           # a car's width and the space left beside it, in metres
PARK=.2+CAR+GAP            # curb to the outer edge of the driving lanes where cars are parked
# Loop drives closed to cars: Central Park since 2018, Prospect Park since 2018. No private vehicles on Governors Island.
FREE=[(sh.Polygon([(-73.9817,40.7683),(-73.9733,40.7646),(-73.9494,40.7969),(-73.9582,40.8003)]),{'WEST DR','EAST DR','CENTER DR','TERRACE DR'}),
      (sh.Polygon([(-73.9745,40.6712),(-73.9695,40.6735),(-73.9617,40.6617),(-73.9617,40.6545),(-73.9720,40.6510),(-73.9795,40.6610)]),{'WEST DR','EAST DR','CENTER DR','WELLHOUSE DR'}),
      (sh.box(-74.027,40.684,-74.011,40.6945),None)]

def carfree(d,lines):
    out=np.zeros(len(d),bool); mid=sh.line_interpolate_point(lines,.5,normalized=True)
    for poly,names in FREE:
        area=sh.polygons(model(sh.get_coordinates(poly)))
        hit=sh.contains(area,mid)
        if names: hit&=d.full_street_name.isin(names).to_numpy()
        out|=hit
    print('segments closed to cars',out.sum(),flush=True)
    return out

def section(d):
    """How each street's width is shared. Offsets are metres right of the centerline, facing the way traffic goes (or the way the line was drawn, on two-way streets)."""
    W=d.streetwidth.to_numpy()*.3048; W=np.where(W<4,np.where(d.number_travel_lanes>1,7.,4.),W); half=W/2
    tw=(d.trafdir=='TW').to_numpy(); n=d.number_travel_lanes.fillna(0).to_numpy(); park=d.number_park_lanes.fillna(0).to_numpy()
    ok=((d.rw_type==1)&(d.from_level_code==13)&(d.to_level_code==13)&(d.streetwidth>=20)).to_numpy()&~d.free.to_numpy()
    right=ok&(park>0); need=np.where(tw,4.4,2.5); left=ok&(park>1)&(W-2*PARK>=need)
    lo=-half+np.where(left,PARK,.3); hi=half-np.where(right,PARK,.3)
    lanes=np.clip(np.where(tw,np.maximum(1,n//2),np.maximum(1,n)),1,5).astype(int)
    path=d.bike_trafdir.isin(['FT','TF','TW']).to_numpy(); painted=path&d.bike_lane.isin([1,2,5,8,9]).to_numpy()
    room=(hi-lo)/np.where(tw,2,1); keep=np.where(painted&(room>=4.),1.45,0.)     # room for a marked bike lane at the right edge
    fit=np.maximum(1,np.floor((room-keep)/2.3)).astype(int); lanes=np.minimum(lanes,fit)
    w=np.minimum(3.35,(room-keep)/lanes); mid=(lo+hi)/2
    d['parkR'],d['parkL'],d['half'],d['lanes'],d['w']=right,left,half,lanes,w
    # one way: lanes centred in what is left. Two way: measured out from the middle of the street.
    d['first']=np.where(tw,np.maximum(w/2,1.03),(lo+hi-keep)/2-(lanes-1)/2*w)
    d['mid']=np.where(tw,mid,0.); d['edgeR']=np.where(tw,hi-mid,hi); d['edgeL']=np.where(tw,mid-lo,hi); d['keep']=keep; d['room']=room
    return d

def flows(d,lines):
    """Average vehicles per lane per hour, with the share that are trucks: the state's 2019 volume where it lists the street, else the middle value of the city's own counts on such streets."""
    a=pd.DataFrame(json.load(open('raw/traffic/aadt2019.json'))); a=a[a.AADT_DOT19>0].reset_index(drop=True)
    geo=[]; own=[]
    for i,paths in enumerate(a.paths):
        for q in paths: geo.append(sh.linestrings(model(np.array(q,float)[:,:2]))); own.append(i)
    geo=np.array(geo,object); own=np.array(own); tree=sh.STRtree(geo)
    mid=sh.line_interpolate_point(lines,.5,normalized=True); def_=lambda g,t:sh.get_coordinates(sh.line_interpolate_point(g,t))
    L=sh.length(lines); v=def_(lines,np.minimum(L,L/2+4))-def_(lines,np.maximum(0,L/2-4)); v/=np.maximum(1e-6,np.linalg.norm(v,axis=1))[:,None]
    i,j=tree.query(mid,predicate='dwithin',distance=22); at_=sh.line_locate_point(geo[j],mid[i]); GL=sh.length(geo[j])
    u=def_(geo[j],np.minimum(GL,at_+4))-def_(geo[j],np.maximum(0,at_-4)); u/=np.maximum(1e-6,np.linalg.norm(u,axis=1))[:,None]
    cos=(v[i]*u).sum(axis=1); dist=sh.distance(geo[j],mid[i]); r=a.iloc[own[j]]; tw=(d.trafdir=='TW').to_numpy()[i]
    way=np.where((d.trafdir=='TF').to_numpy()[i],-1,1)[:,None]*v[i]; compass={1:(0,1),3:(1,0),5:(0,-1),7:(-1,0)}
    fd=r.FederalDirection.fillna(0).to_numpy(); face=np.array([compass.get(k,(0,0)) for k in fd]); agree=(way*face).sum(axis=1)
    clean=lambda s:s.fillna('').str.upper().str.replace(r'[^A-Z0-9]','',regex=True).str.replace('AVENUE','AVE').str.replace(r'(\d)(ST|ND|RD|TH)',r'\1',regex=True)
    same=clean(d.full_street_name).to_numpy()[i]==clean(r.RoadwayName).to_numpy()
    good=(abs(cos)>.94)&(tw|(fd==0)|(agree>.3)); score=dist-9*same+np.where(fd==0,0,2)
    order=np.lexsort((score[good],i[good])); gi=i[good][order]; k=np.flatnonzero(np.diff(gi,prepend=-1)); pick=np.flatnonzero(good)[order][k]; seg=i[pick]
    row=a.iloc[own[j[pick]]]; whole=(row.Oneway.fillna('').str.strip()=='Y').to_numpy()|(row.FederalDirection.fillna(0)>0).to_numpy()
    day=np.full(len(d),np.nan); day[seg]=row.AADT_DOT19.to_numpy()*np.where(~(d.trafdir=='TW').to_numpy()[seg]&whole,1,.5)
    day=np.where((d.trafdir=='TW').to_numpy()&(np.isin(np.arange(len(d)),seg[(row.FederalDirection.fillna(0)>0).to_numpy()])),day*2,day)
    truck=np.full(len(d),np.nan); truck[seg]=np.clip(row.AvgTruckPercent.fillna(np.nan).to_numpy()-row.AvgBusPercent.fillna(0).to_numpy(),0,35)
    known=np.isfinite(day)
    # Streets the state doesn't list: the city's own automated counts, 2022 to 2025, on the same kind of street
    c=pd.concat([pd.read_csv(f'raw/atr{y}.csv.gz') for y in range(2022,2026)]); c['date']=pd.to_datetime(dict(year=c.yr,month=c.m,day=c.d))
    c=c[c.mm%15==0]; g=c.groupby(['segmentid','direction','date']); s=g.agg(n=('vol','size'),v=('vol','sum'),w=('wktgeom','first')).reset_index(); s=s[s.n==96].groupby(['segmentid','direction']).agg(v=('v','mean'),w=('w','first')).reset_index()
    B=sh.get_coordinates(sh.from_wkt(s.w.values)); PX,PY=np.load('work/shift.npy'); q=np.c_[np.ones(len(B)),B[:,0]-1e6,B[:,1]-2e5]; FT=.3048006096
    pt=sh.points(np.c_[(B[:,0]+q@PX-912000)*FT,(B[:,1]+q@PY-119000)*FT]); near=sh.STRtree(lines).nearest(pt); s['seg']=near; s['far']=sh.distance(lines[near],pt); s=s[s.far<25]
    minor=((d.rw_type==1)&(d.lanes==1)).to_numpy(); s['minor']=minor[s.seg]; s['known']=known[s.seg]; s['boro']=d.boroughcode.to_numpy()[s.seg]
    # the state's figure against the city's, where both counted the same street
    b=s[s.known]; ratio=b.v.to_numpy()/np.maximum(1,day[b.seg]); check=dict(streets=int(len(b)),ratio=[round(float(x),2) for x in np.quantile(ratio,[.25,.5,.75])])
    base=float(s[s.minor&~s.known].v.median()); listed=day[known&minor]; print('uncounted small streets: city median',round(base),'per direction from',int((s.minor&~s.known).sum()),'counts; state median on small listed streets',round(float(np.median(listed))),flush=True)
    quiet=float(np.quantile(listed,.25)); fill=min(base,quiet)       # the city counts busier streets than average, so take the lower figure
    day=np.where(known,day,np.where(minor,fill,np.where(d.rw_type.isin([2,9]),6000,2.2*fill)*1.))
    k=pd.read_csv('raw/traffic/classes.csv'); hrs=[x for x in k.columns if x.endswith(('am','pm'))]; k['n']=k[hrs].apply(pd.to_numeric,errors='coerce').sum(axis=1); k['c']=k.veh_class_type.str.replace(r'\s+',' ',regex=True)
    t=k.pivot_table(index='segmentid',columns='c',values='n',aggfunc='sum').fillna(0); where=pd.concat([pd.read_csv(f'raw/atr{y}.csv.gz',usecols=['segmentid','boro']) for y in range(2022,2026)]).drop_duplicates('segmentid').set_index('segmentid').boro
    t['boro']=where.reindex(t.index); tot=t.drop(columns='boro').sum(axis=1); lorry=(t['Heavy Truck']+t['Medium Truck']); share=float(lorry.sum()/tot.sum())
    m=t.boro=='Manhattan'; cab=[float(t.Taxi[x].sum()/tot[x].sum()) for x in (m,t.boro.notna()&~m)]
    truck=np.where(np.isfinite(truck),truck/100,share)
    d['flow']=day/24/d.lanes; d['truckshare']=truck
    print('streets with a state volume',known.sum(),'of',len(d),'| city vs state',check,'| truck share',round(share,3),'| taxi share Manhattan, elsewhere',np.round(cab,3),t.boro.notna().sum(),flush=True)
    return dict(listed=int(known.sum()),streets=int(len(d)),fill=round(fill),check=check,truck=round(share,4),taxi=[round(x,4) for x in cab],classStreets=int(len(t)),taxiStreets=int(t.boro.notna().sum()))

def mix():
    """Shares of each vehicle type: the city's classification counts for trucks, vans and school buses, state registrations for the rest."""
    k=pd.read_csv('raw/traffic/classes.csv'); hrs=[x for x in k.columns if x.endswith(('am','pm'))]; n=k[hrs].apply(pd.to_numeric,errors='coerce').sum(axis=1).groupby(k.veh_class_type.str.replace(r'\s+',' ',regex=True)).sum(); n/=n.sum()
    r=pd.DataFrame(json.load(open('raw/traffic/registrations.json'))); r=r.assign(n=r.n.astype(int)).groupby('body_type').n.sum()
    own=dict(suv=r['SUBN'],sedan=r[['4DSD','2DSD','SEDN','CONV']].sum(),pickup=r['PICK'],van=r['VAN'],motorcycle=r[['MCY','MOPD']].sum()); t=sum(own.values()); own={a:round(float(b/t),4) for a,b in own.items()}
    b=pd.DataFrame(json.load(open('raw/traffic/dp_body.json'))); b=b.assign(n=b.n.astype(int)).groupby('vehicle_body_type').n.sum(); g=lambda *q:float(b.reindex(q).fillna(0).sum())
    dp=dict(suv=g('SUBN'),sedan=g('4DSD','SDN','2DSD','TAXI','SEDN'),pickup=g('PICK'),van=g('VAN','UTIL'),truck=g('DELV','REFG','TRAC','BOX','STAK')); t=sum(dp.values()); dp={a:round(b/t,4) for a,b in dp.items()}
    out=dict(own=own,stopped=dp,van=round(float(n['Commercial Vehicle']),4),school=round(float(n['School Bus']),4),heavy=round(float(n['Heavy Truck']/(n['Heavy Truck']+n['Medium Truck'])),4),registered=int(r.sum())); print('mix',out,flush=True); return out

STAY=10.      # vehicle-hours of double parking behind each ticket: an assumption, 50 stops of 12 minutes
def stopped(d,lines):
    """Where and when vehicles double-park, from a year of tickets by street and hour. How many there are for each ticket is assumed."""
    code=dict(NY=1,MN=1,BX=2,Bronx=2,K=3,BK=3,Kings=3,Q=4,QN=4,Qns=4,R=5,ST=5,Rich=5)
    clean=lambda s:s.fillna('').str.upper().str.replace(r'[^A-Z0-9]','',regex=True).str.replace(r'(\d)(ST|ND|RD|TH)(?=[A-Z])',r'\1',regex=True).str.replace('AVENUE','AVE').str.replace('STREET','ST').str.replace('BOULEVARD','BLVD').str.replace('ROAD$','RD',regex=True).str.replace('PLACE$','PL',regex=True).str.replace('PARKWAY','PKWY').str.replace(r'^WEST(?=\d)','W',regex=True).str.replace(r'^EAST(?=\d)','E',regex=True)
    t=pd.DataFrame(json.load(open('raw/traffic/dp_street.json'))); t=t.assign(n=t.n.astype(int),b=t.violation_county.map(code)); total=int(t.n.sum()); t=t.dropna(subset=['b']); t['key']=t.b.astype(int).astype(str)+clean(t.street_name); n=t.groupby('key').n.sum()
    use=((d.rw_type==1)&~d.free&(d.posted_speed<40)).to_numpy(); tw=(d.trafdir=='TW').to_numpy(); L=sh.length(lines)
    # a lane must be left for others to get by: a second lane, the far side of a two-way street or a wide single lane
    room=(d.lanes>1).to_numpy()|tw|(d.room>=4.6).to_numpy(); key=d.boroughcode.astype(int).astype(str)+clean(d.full_street_name); w=pd.Series(np.where(use&room,L,0.)).groupby(key.values).sum(); w=w[w>150]
    per=(n/w).dropna()*STAY/8760*1000; rate=key.map(per).fillna(0).to_numpy()*(use&room); d['dp']=np.minimum(rate/np.where(tw,2,1),6.)
    h=pd.DataFrame(json.load(open('raw/traffic/dp_hour.json'))).dropna(); q=np.zeros((3,24))
    for a,p,w_,c in zip(h.h,h.p,h.dow,h.n):
        if a.isdigit() and int(a)<=12 and p in 'AP': q[2 if w_=='0' else 1 if w_=='6' else 0,int(a)%12+12*(p=='P')]+=int(c)
    q/=np.array([[261],[52],[52]]); q=q/(q.sum(axis=1)@np.array([261,52,52])/365/24); hit=int(n[n.index.isin(w.index)].sum())
    now=float((d.dp*np.where(tw,2,1)*L/1000).sum()); print('double parking: tickets',total,'placed on a street',hit,'| standing on average',round(now),'at the weekday peak',round(now*q[0].max()),'| peak hour',int(q[0].argmax()),flush=True)
    return dict(tickets=total,placed=hit,peak=round(now*q[0].max()),hours=q.round(3).tolist())

def lowdecks(d,lines):
    """Roadways on a lower level that the model has no deck for. Their traffic is kept in the simulation but not drawn."""
    ok=(d.rw_type.isin([2,3,9])).to_numpy(); lo=np.minimum(d.from_level_code,d.to_level_code).to_numpy(); hi=np.maximum(d.from_level_code,d.to_level_code).to_numpy()
    mid=sh.line_interpolate_point(lines,.5,normalized=True); v=sh.get_coordinates(sh.line_interpolate_point(lines,.55,normalized=True))-sh.get_coordinates(sh.line_interpolate_point(lines,.45,normalized=True)); v/=np.maximum(1e-6,np.linalg.norm(v,axis=1))[:,None]
    i,j=sh.STRtree(lines).query(mid,predicate='dwithin',distance=9); m=(i!=j)&(np.abs((v[i]*v[j]).sum(1))>.95)&(hi[i]<lo[j])&(lo[i]>13)&ok[i]&ok[j]; out=np.zeros(len(d),bool); out[i[m]]=True
    out&=~d.full_street_name.str.contains('MANHATTAN BR').to_numpy(); print('segments under another deck',int(out.sum()),sorted(set(d.full_street_name[out]))[:14],flush=True); return out

def parking(d,lines,extra):
    # Test each space against a 0.5 m raster of surveyed roadway, leaving out intersections, medians and driveways.
    k,w,_,_=pickle.load(open('work/pl_roadbed.pkl','rb'))
    bed=sh.from_wkb(w)[k==8]
    rt=sh.STRtree(bed)
    points=np.load('work/points.npy')
    hydrants=cKDTree(points[points[:,2]==1,:2])
    stops=cKDTree(points[points[:,2]==4,:2])
    street=cKDTree(extra)
    lengths=sh.length(lines)
    qty=np.maximum(0,np.floor((lengths-17)/6.5).astype(int))
    tf=(d.trafdir=='TF').to_numpy()
    for side,has in ((1,d.parkR.to_numpy()),(-1,d.parkL.to_numpy())):
        n=qty*has
        ix=np.repeat(np.arange(len(d)),n)
        order=np.arange(len(ix))-np.repeat(n.cumsum()-n,n)
        keep=rng.random(len(ix))<.71          # share of spaces filled: an assumption
        ix=ix[keep]; order=order[keep]
        s=(lengths[ix]-(n[ix]-1)*6.5)*.5+order*6.5+rng.uniform(-.32,.32,len(ix))
        def loc(ds):return sh.get_coordinates(sh.line_interpolate_point(lines[ix],s+ds))
        center=loc(0); vec=loc(2)-loc(-2)
        vec/=np.maximum(.1,np.linalg.norm(vec,axis=1)[:,None])
        travel=vec*np.where(tf[ix],-1,1)[:,None]          # the way traffic goes, or the way the line was drawn
        right=np.c_[travel[:,1],-travel[:,0]]*side
        half=d.half.values[ix]
        xy=center+right*(half-.2-CAR/2)[:,None]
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
            # Roadway well beyond the assumed curb means the centerline is off or the street is wider than recorded.
            valid[ids]=inside(.62,2)&inside(.62,-2)&inside(-.85,2)&inside(-.85,-2)&~inside(3.1,0)
        # Drivers park facing the traffic beside them.
        face=np.where((d.trafdir.values[ix]=='TW')&(side<0),-1,1)[:,None]*travel
        put_points('curb',xy[valid],np.arctan2(face[:,1],face[:,0])[valid])
        print('parked side',side,valid.sum(),flush=True)

def objects(d,lines):
    """Things with published coordinates, plus street lights. Each faces the nearest curb."""
    bed=sh.from_wkb(pickle.load(open('work/pl_roadbed.pkl','rb'))[1]); rim=np.array(list(sh.get_parts(sh.boundary(sh.make_valid(bed)))),object); RT=sh.STRtree(rim); BT=sh.STRtree(bed)
    def facing(xy):          # angle pointing from the object to the nearest piece of curb
        pt=sh.points(xy); i=RT.nearest(pt); c=sh.get_coordinates(sh.line_interpolate_point(rim[i],sh.line_locate_point(rim[i],pt))); v=c-xy
        inside=np.zeros(len(xy),bool); q,_=BT.query(pt,predicate='within'); inside[q]=True; v[inside]*=-1
        return np.arctan2(v[:,1],v[:,0])
    def add(key,f,q=None,lon='longitude',lat='latitude'):
        t=pd.read_csv(f'raw/{f}.csv.gz',low_memory=False); t=t if q is None else t[q(t)]; t=t[pd.to_numeric(t[lat],errors='coerce').between(40.4,41)&pd.to_numeric(t[lon],errors='coerce').between(-74.3,-73.6)]
        xy=model(t[[lon,lat]].to_numpy(float)); put_points(key,xy,facing(xy)); print(key,len(xy),flush=True); return xy
    old=np.load('work/points.npy')
    for key,k in (('hydrants',1),('links',3),('shelters',4),('benches',5)):
        xy=old[old[:,2]==k][:,:2]; put_points(key,xy,facing(xy)); print(key,len(xy),flush=True)
    add('meters','meters',lambda t:t.status.str.lower().eq('active')&t.facility.str.lower().eq('on street')); add('alarms','alarms'); add('newsstands','newsstands')
    t=pd.read_csv('raw/fountains.csv.gz'); xy=model(sh.get_coordinates(sh.from_wkt(t.the_geom.values))); put_points('fountains',xy,facing(xy))
    t=pd.DataFrame(json.load(open('raw/traffic/citibike.json'))['data']['stations']); t=t[t.lat.between(40.49,40.93)&(t.capacity>0)]; xy=model(t[['lon','lat']].to_numpy(float))
    keep=np.isfinite(at(*xy.T)); xy=xy[keep]; cap=t.capacity.to_numpy()[keep]; road=lines[sh.STRtree(lines).nearest(sh.points(xy))]; far=sh.line_locate_point(road,sh.points(xy)); a=sh.get_coordinates(sh.line_interpolate_point(road,np.maximum(0,far-2))); b=sh.get_coordinates(sh.line_interpolate_point(road,far+2)); v=b-a
    # one row per dock, along the street, up to the station's published capacity
    n=np.minimum(cap,60); i=np.repeat(np.arange(len(xy)),n); o=(np.arange(len(i))-np.repeat(n.cumsum()-n,n)-(n[i]-1)/2)*.75; u=v/np.maximum(.1,np.linalg.norm(v,axis=1))[:,None]
    put_points('docks',xy[i]+u[i]*o[:,None],np.arctan2(u[i,1],u[i,0])); print('docks',len(i),'at',len(xy),'stations',flush=True)
    t=pd.concat([pd.read_csv(f'raw/bus/gtfs_{b}/stops.txt') for b in ('b','bx','m','q','si','busco')]).drop_duplicates('stop_id'); xy=model(t[['stop_lon','stop_lat']].to_numpy(float)); put_points('stops',xy,facing(xy)); print('stops',len(xy),flush=True)
    # Street lights. The city says it has nearly 400,000 and doesn't publish the list, so most of these are placed by rule.
    e=json.load(open('raw/traffic/osm_lamps.json'))['elements']; t=pd.read_csv('raw/poles.csv.gz'); t=t[(t.pole_type=='CITY')&t.latitude.between(40.4,41)]
    known=np.concatenate([model(np.array([(q['lon'],q['lat']) for q in e],float)),model(t[['longitude','latitude']].to_numpy(float))]); known=known[np.isfinite(at(*known.T))]
    near=cKDTree(known).query_pairs(3,output_type='ndarray'); known=np.delete(known,np.unique(near[:,1]),axis=0) if len(near) else known
    put_points('lamps',known,facing(known))
    ok=(d.rw_type==1)|(d.rw_type.isin([2,3,9])&(d.from_level_code==13)&(d.to_level_code==13)); L=sh.length(lines)*ok.to_numpy(); target=400000-len(known)
    wide=np.where(d.half*2>=12.5,1.45,1.); step=(L*wide).sum()/target; step=step*.86          # the last figure allows for spots the checks reject
    n=np.maximum(0,np.round(L*wide/step)).astype(int); i=np.repeat(np.arange(len(d)),n); o=np.arange(len(i))-np.repeat(n.cumsum()-n,n); far=(o+.5)*(L[i]/n[i]); side=np.where((o+i)%2,1,-1)
    loc=lambda g:sh.get_coordinates(sh.line_interpolate_point(lines[i],g)); c=loc(far); v=loc(np.minimum(L[i],far+1.5))-loc(np.maximum(0,far-1.5)); v/=np.maximum(.1,np.linalg.norm(v,axis=1))[:,None]
    xy=c+np.c_[v[:,1],-v[:,0]]*(side*(d.half.to_numpy()[i]+.65))[:,None]; good=np.isfinite(at(*xy.T))&(cKDTree(known).query(xy)[0]>22); q,_=BT.query(sh.points(xy),predicate='within'); good[q]=False
    good&=cKDTree(old[old[:,2]==1][:,:2]).query(xy)[0]>1.2; a=np.arctan2(c[:,1]-xy[:,1],c[:,0]-xy[:,0]); put_points('guess',xy[good],a[good]); print('street lights: known',len(known),'placed by rule',int(good.sum()),'one per',round(float(step),1),'m',flush=True)

CYCLE,CLEAR=90,5
def signals(lines):
    e=json.load(open('raw/traffic/osm_signals.json'))['elements']; xy=model(np.array([(q['lon'],q['lat']) for q in e],float))
    return xy

def paths(d,lines,lights):
    # Heights come from the ground, or from surveyed decks on bridges and upper levels.
    lines=sh.segmentize(sh.simplify(lines,.34),12)
    xy,ix=sh.get_coordinates(lines,return_index=True)
    z=at(*xy.T)
    elev=((d.rw_type==3)|(d.from_level_code>13)|(d.to_level_code>13)).to_numpy()[ix]
    ids=np.flatnonzero(elev)
    decks=pickle.load(open('work/decks.pkl','rb'))
    attrs,geom=bridges.load()
    use=[i for i in np.flatnonzero(attrs.feat_code.isin([2300,2350])) if decks[i] and decks[i][2] is not None]
    # The Manhattan Bridge's upper roadways run above its tracks, on their own outlines in the survey.
    span=geom[np.flatnonzero(attrs.name.fillna('').str.contains('Manhatten Bridge'))[0]]; top=[i for i in np.flatnonzero(attrs.feat_code==2320) if decks[i] and decks[i][2] is not None and sh.area(sh.intersection(geom[i],span))>.6*sh.area(geom[i])]
    upper=(d.full_street_name.str.contains('MANHATTAN BR')&(np.maximum(d.from_level_code,d.to_level_code)>=20)).to_numpy()[ix]; print('upper roadway outlines',len(top),'points',int(upper.sum()),flush=True); use+=top
    pi,di=sh.STRtree(sh.buffer(geom[use],3)).query(sh.points(xy[ids]),predicate='within')
    sort=di.argsort()
    for group in np.split(sort,np.flatnonzero(np.diff(di[sort]))+1):
        if not len(group):continue
        i=ids[pi[group]]
        if use[di[group[0]]] in top: i=i[upper[i]]
        if not len(i):continue
        ox,oy,step,h=decks[use[di[group[0]]]][2]
        u,v=np.rint((xy[i]-[ox,oy])/step).astype(int).T
        heights=h[v.clip(0,h.shape[0]-1),u.clip(0,h.shape[1]-1)]
        z[i]=np.fmax(z[i],heights)
    # ---- directed edges between corners. A corner is a place and a level, so an overpass never meets the street below.
    corner={}
    def node(p,level):return corner.setdefault((round(p[0]*5),round(p[1]*5),int(level)),len(corner))
    E=[]; cuts=np.r_[0,np.flatnonzero(np.diff(ix))+1,len(ix)]
    for i,r in enumerate(d.itertuples()):
        a,b=cuts[i:i+2]
        if b-a<2 or not np.isfinite(z[a:b]).all() or z[a:b].min()<-1:continue
        pts=np.c_[xy[a:b],z[a:b]]; size=np.linalg.norm(np.diff(pts[:,:2],axis=0),axis=1).sum()
        if size<3:continue
        n0,n1=node(xy[a],r.from_level_code),node(xy[b-1],r.to_level_code); tw=r.trafdir=='TW'
        for way in ('FT','TF'):
            motor=r.trafdir in (way,'TW') and r.rw_type!=6 and not r.free; bikes=r.bike_trafdir in (way,'TW') or r.free
            if not motor and not bikes:continue
            kind=0 if not motor else 4 if r.under else 3 if r.rw_type in (2,9) or r.posted_speed>=40 else 2 if r.lanes>1 or r.truck_route_type else 1
            back=way=='TF'; edge=(r.edgeL if back and tw else r.edgeR)
            shift=(-r.mid if back else r.mid) if tw else 0.
            first=shift+r.first; bike=2 if bikes else int(kind==1 and r.rw_type==1 and not r.nonped and r.room>=2.9)
            side=shift+edge-(.72 if r.keep else .38) if motor else .7
            speed=max(6,(r.posted_speed or 25)*.447*(.94 if kind==3 else .8 if kind==2 else .68)) if motor else 4.5
            E.append(dict(p=pts[::-1] if back else pts,L=size,a=n1 if back else n0,b=n0 if back else n1,kind=kind,lanes=int(r.lanes) if motor else 1,first=first,w=r.w,flow=r.flow if motor else 0,truck=r.truckshare if r.w>=2.6 else 0,bike=bike,side=side,boro=int(r.boroughcode)+10*round((r.dp if motor else 0)*100),v=speed,name=r.full_street_name,half=r.half,seg=i))
    for e in E:
        p=e['p'][:,:2]; v=p[min(len(p)-1,2)]-p[0]; e['h0']=np.arctan2(v[1],v[0]); v=p[-1]-p[max(0,len(p)-3)]; e['h1']=np.arctan2(v[1],v[0])
    turn=lambda a,b:abs((a-b+np.pi)%(2*np.pi)-np.pi)
    outs=defaultdict(list); ins=defaultdict(list)
    for i,e in enumerate(E): outs[e['a']].append(i); ins[e['b']].append(i)
    # A street carries on through a corner along its straightest continuation, by name where the name carries on.
    nxt={}; prev={}
    for n,arr in ins.items():
        c=[]
        for i in arr:
            for j in outs.get(n,[]):
                if E[i]['seg']==E[j]['seg'] or (E[i]['kind']==0)!=(E[j]['kind']==0):continue
                t=turn(E[i]['h1'],E[j]['h0']); same=E[i]['name']==E[j]['name']
                if t<(.9 if same else .5):c.append((t-(.7 if same else 0),i,j))
        for _,i,j in sorted(c):
            if i not in nxt and j not in prev:nxt[i]=j;prev[j]=i
    # ---- lights: join each mapped light to the nearest corner where streets meet, then treat corners under 35 m apart as one crossing
    motor=[i for i,e in enumerate(E) if e['kind']]; meet=defaultdict(set)
    for i in motor: meet[E[i]['a']].add(E[i]['seg']); meet[E[i]['b']].add(E[i]['seg'])
    place={}
    for i in motor: place[E[i]['a']]=E[i]['p'][0,:2]; place[E[i]['b']]=E[i]['p'][-1,:2]
    busy=[n for n in place if len(meet[n])>=3]; tree=cKDTree(np.array([place[n] for n in busy])); dist,k=tree.query(lights); lit=sorted({busy[q] for q,x in zip(k,dist) if x<32})
    XY=np.array([place[n] for n in lit]); root=list(range(len(lit)))
    def find(q):
        while root[q]!=q: root[q]=root[root[q]]; q=root[q]
        return q
    for q,r in cKDTree(XY).query_pairs(35): root[find(q)]=find(r)
    crossing={n:find(q) for q,n in enumerate(lit)}
    # headings through each crossing, in up to three phases. The busiest street sets the first.
    arms=defaultdict(list)
    for i in motor:
        e=E[i]
        for n,h in ((e['b'],e['h1']),(e['a'],e['h0'])):
            if e['kind']>2 and n not in crossing:continue
            arms[('x',crossing[n]) if n in crossing else ('n',n)].append((e['flow']*e['lanes'],h%np.pi,h,e))
    phase={}
    for q,arr in arms.items():
        groups=[]
        for f,h,full,e in sorted(arr,key=lambda t:-t[0]):
            gap=lambda g:min(abs(h-g[0]),np.pi-abs(h-g[0])); best=min(groups,key=gap,default=None)
            if best is None or gap(best)>(.42 if len(groups)<3 else 9):groups.append([h,f,full,e]);
        phase[q]=groups
    def where(n,h):
        q=('x',crossing[n]) if n in crossing else ('n',n); g=phase.get(q)
        if not g:return None
        h%=np.pi; k=int(np.argmin([min(abs(h-x[0]),np.pi-abs(h-x[0])) for x in g])); off=-1
        if n in crossing:
            # One-way main streets get a green wave at 25 mph. Two-way main streets turn green together.
            _,_,full,e=g[0]; one=d.trafdir.iat[e['seg']]!='TW'; c=XY[crossing[n]]; off=((c[0]*np.cos(full)+c[1]*np.sin(full))/11.2)%CYCLE if one else 0
        return q,k,len(g),off
    # crosswalks as MIT mapped them (work/ped.pkl), so cars stop behind the real ones
    zebra=None
    if Path('work/ped.pkl').exists():
        P0,_,G0,L0=pickle.load(open('work/ped.pkl','rb')); XY0=np.load('work/ped_xy.npy'); n0=np.array([len(g) for g in G0]); Z=sh.linestrings(XY0,indices=np.repeat(np.arange(len(n0)),n0))[L0<48]; zebra=(sh.STRtree(Z),Z)
    def stopline(e,at_end,least):
        # the farthest crosswalk this street runs over within 26 m of the corner, plus room for the walkers
        if zebra is None: return least
        p=sh.linestrings(e['p'][:,:2]); p=p if not at_end else sh.reverse(p); d=min(26.,sh.length(p)-1)
        if d<3: return least
        piece=sh.segmentize(p,2.); c=sh.get_coordinates(piece); s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; piece=sh.linestrings(c[s<=d+.1]) if (s<=d+.1).sum()>1 else piece
        q=zebra[0].query(piece,predicate='intersects'); best=0.
        if len(q):
            for g in np.atleast_1d(sh.intersection(zebra[1][q],piece)):
                for t in sh.get_parts(g):
                    if sh.get_type_id(t)==0: best=max(best,float(sh.line_locate_point(p,t)))
        return min(28.,max(least,best+2.6)) if best else least
    crossId={}; reach=defaultdict(float)
    for i in motor:
        for n in (E[i]['a'],E[i]['b']): reach[n]=max(reach[n],E[i]['half'])
    stats=dict(crossings=len(set(crossing.values())),mapped=int(len(lights)),used=int((dist<32).sum()))
    # ---- a signal head on the far side of each crossing, facing the traffic it controls. The crossing is mapped; the pole's exact spot is a guess.
    P=[];M=[]
    for i in motor:
        e=E[i]; n=e['b']
        if n not in crossing or e['kind']>2:continue
        q,g,ng,o=where(n,e['h1']); c=place[n]; h=e['h1']; wide=max([x['half'] for _,hh,_,x in arms[q] if min(abs(h%np.pi-hh),np.pi-abs(h%np.pi-hh))>.42 and (x['a']==n or x['b']==n)] or [2.])
        P.append(c+np.array([np.cos(h),np.sin(h)])*(wide+1.1)+np.array([np.sin(h),-np.cos(h)])*(e['half']+.7)); M.append((h+np.pi,crossId.setdefault(q,len(crossId)),g*10+min(3,ng),round(o)))
    P=np.array(P); hz=at(*P.T)
    for (x,y),zz,(a,q,g,o) in zip(P,hz,M):
        if np.isfinite(zz): blocks[int(x//2000),int(y//2000)]['heads'].extend((round(x*10),round(y*10),round(zz*10),round(a*1000),q,g,o))
    stats['heads']=len(P)
    # ---- chains, cut into tiles
    seen=set(); chain=0; joined=len(nxt); total=0
    for start in [i for i in range(len(E)) if i not in prev]+list(range(len(E))):
        if start in seen:continue
        run=[]; i=start
        while i is not None and i not in seen: seen.add(i); run.append(i); i=nxt.get(i)
        chain+=1; off=0.; marks=[]; last=(None,-99)
        for t,i in enumerate(run+[None]):
            e=E[i] if i is not None else E[run[-1]]; n=e['a'] if i is not None else e['b']; h=e['h0'] if i is not None else e['h1']
            w=where(n,h)
            if w and not (w[0]==last[0] and off-last[1]<45 and 0<t<len(run)):
                q,g,ng,o=w
                if ng>1 or n in crossing or t in (0,len(run)):
                    others=[x['half'] for _,hh,_,x in arms[q] if min(abs(h%np.pi-hh),np.pi-abs(h%np.pi-hh))>.42 and (x['a']==n or x['b']==n)]
                    back=min(24.,(max(others) if others else 2.)+3.6)
                    if t and n in crossing: back=stopline(E[run[t-1]],True,back)
                    marks.append((off,crossId.setdefault(q,len(crossId)),back,g*10+min(3,ng),o,1 if t==0 else 2 if t==len(run) else 0)); last=(q,off)
            if i is not None: off+=e['L']
        off=0.; m=0
        for t,i in enumerate(run):
            e=E[i]; pts=e['p']; D=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts[:,:2],axis=0),axis=1))]
            for first in range(0,len(pts)-1,32):
                part=pts[first:first+33]; s0,s1=off+D[first],off+D[min(len(pts)-1,first+32)]; final=t==len(run)-1 and first+33>=len(pts); mine=[]
                while m<len(marks) and (marks[m][0]<s1-.01 or final): mine.append(marks[m]); m+=1
                key=tuple((part.mean(axis=0)[:2]//2000).astype(int)); total+=1
                head=[chain,round(s0*10),e['kind'],e['lanes'],round(e['first']*100),round(e['w']*100),round(e['flow']),round(e['truck']*1000),e['bike'],round(e['side']*100),e['boro'],round(e['v']*10),len(mine)]
                for s,q,b,g,o,f in mine: head+=[round((s-s0)*10),q,round(b*10),g,round(o),f]
                blocks[key]['paths'].append(head+np.rint(part*10).astype(int).ravel().tolist())
            off+=e['L']
    print('directed segments',len(E),'joined',joined,'chains',chain,'records',total,stats,flush=True)
    return stats

if __name__=='__main__':
    meta=profiles()
    d,geo=load('cscl')
    ok=(d.status==2)&d.rw_type.isin([1,2,3,6,9])&((d.trafdir!='NV')|d.bike_trafdir.notna())
    d=d[ok].reset_index(drop=True).fillna({k:0 for k in ['streetwidth','posted_speed','number_travel_lanes','truck_route_type']})
    for k in ['bike_trafdir','nonped','full_street_name']:d[k]=d[k].fillna('')
    lines,parts=sh.get_parts(geo[ok],return_index=True)
    d=d.iloc[parts].reset_index(drop=True)
    d['free']=carfree(d,lines)
    d=section(d)
    meta['volumes']=flows(d,lines)
    meta['mix']=mix(); meta['stopped']=stopped(d,lines); d['under']=lowdecks(d,lines)
    extra=fixtures(lines)
    meta['lights']=paths(d,lines,signals(lines))
    parking(d,lines,extra)
    objects(d,lines)
    meta['blocks']=[]
    for (x,y),data in sorted(blocks.items()):
        name=f'{x}_{y}'
        (OUT/(name+'.bin')).write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),6,mtime=0))
        meta['blocks'].append(name)
    for k in POINTS:meta[k]=sum(len(b[k])//4 for b in blocks.values())
    (OUT/'index.json').write_text(json.dumps(meta,separators=(',',':')))
    print({k:v for k,v in meta.items() if isinstance(v,int)})
