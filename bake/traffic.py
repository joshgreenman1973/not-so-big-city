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
import bridges, bikelanes, curbs, stopsigns, flatbush

OUT=Path('site/roads')
OUT.mkdir(exist_ok=True)
rng=np.random.default_rng(869)
POINTS=['curb','racks','baskets','hydrants','links','links5','links5ad','phones','shelters','benches','meters','alarms','newsstands','fountains','docks','stops','lamps','guess']
blocks=defaultdict(lambda: dict(paths=[],**{k:[] for k in POINTS}))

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
    BT,snap,moved=curbs.roadway(),curbs.curbs(),{}; walk=~racks.racktype.fillna('').str.contains('corral',case=False).to_numpy()          # corrals stand in the street
    a,_,n,_=curbs.ashore(BT,snap,xy[walk]); xy[walk]=a; moved['racks']=n; print('racks',len(xy),'in street corrals',int((~walk).sum()),'moved out of the roadway',n)
    pts=sh.points(xy)
    road=lines[tree.nearest(pts)]
    dist=sh.line_locate_point(road,pts)
    start=sh.get_coordinates(sh.line_interpolate_point(road,np.maximum(0,dist-1)))
    end=sh.get_coordinates(sh.line_interpolate_point(road,dist+1))
    put_points('racks',xy,np.arctan2(*(end-start).T[::-1]))
    baskets=pd.read_csv('raw/baskets.csv.gz').dropna(subset=['longitude','latitude'])
    xy2,_,n,_=curbs.ashore(BT,snap,model(baskets[['longitude','latitude']].to_numpy())); moved['baskets']=n; meta['moved']=moved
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

LANE,TWOWAY,BUFFER=1.6,1.4,.9    # a protected bike lane, each half of a two-way one, and the painted strip beside it, in metres: typical sizes, not surveyed
def bikeways(d,ways,side):
    """Room taken from the street for protected bike lanes, and where each direction rides. Kinds: 1 one direction beside parked cars, 2 beside traffic, 3 and 4 the same for the outer half of a two-way lane, 5 its inner half."""
    W=d.streetwidth.to_numpy()*.3048; W=np.where(W<4,7.,W); half=W/2; tw=(d.trafdir=='TW').to_numpy(); motor=(d.trafdir!='NV').to_numpy(); f=np.where(d.trafdir=='TF',-1,1)
    ways=ways&~d.free.to_numpy()[:,None]&motor[:,None]; both=ways.all(1)&(side[:,0]==side[:,1]); size=np.where(both,2*TWOWAY,LANE)+BUFFER+.15
    has=lambda s:((side==s)&ways).any(1); need=np.where(tw,5.,2.6); fits=W-size*(has(1).astype(int)+has(-1))>=need; lost=ways.any(1)&~fits; ways=ways&fits[:,None]
    d['resR']=np.where(has(1)&(f>0)|has(-1)&(f<0),size,0.)*fits; d['resL']=np.where(has(-1)&(f>0)|has(1)&(f<0),size,0.)*fits
    own=np.array([1,-1]); inner=(side*own)>0; x=side*np.where(both[:,None],np.where(inner,half[:,None]-.15-TWOWAY/2,half[:,None]-.15-TWOWAY*1.5),half[:,None]-.15-LANE/2)
    d['bikeA'],d['bikeB']=(x*own*ways).T; d['bikewayA'],d['bikewayB']=(np.where(both[:,None],np.where(inner,5,3),1)*ways).T; d['bikeSideA'],d['bikeSideB']=(side*f[:,None]*ways).T
    print('protected bike lanes: streets',int(ways.any(1).sum()),'listed but too narrow to draw one',int(lost.sum()),d.full_street_name[lost].value_counts().head(8).to_dict(),flush=True); return ways

def buslanes(d,lines):
    """The city's bus lanes, by street segment. Codes: 1 the right lane, 2 the two right lanes, 3 the left lane (center-running and median lanes)."""
    F=[f for f in json.load(open('raw/traffic/bus_lanes.geojson'))['features'] if f['geometry'] and (f['properties'].get('lane_type1') or '')!='Shared Lane' and f['properties'].get('lane_type') not in ('Contraflow','Enhanced Bus Stop','Bus lane on shoulder')]      # shared lanes have no lane of their own
    geo=[]; P=[]
    for f in F:
        for c in ([f['geometry']['coordinates']] if f['geometry']['type']=='LineString' else f['geometry']['coordinates']): geo.append(sh.linestrings(model(np.array(c,float)[:,:2]))); P.append(f['properties'])
    geo=np.array(geo,object); T=sh.STRtree(geo); street=(d.rw_type.isin([1,3])&(d.trafdir!='NV')).to_numpy(); votes={}
    for t in (.2,.5,.8):
        pt=sh.line_interpolate_point(lines,t,normalized=True); i,j=T.query(pt,predicate='dwithin',distance=6); keep=street[i]; i,j=i[keep],j[keep]
        u=bikelanes.heading(geo[j],pt[i]); v=bikelanes.heading(lines[i],pt[i]); ok=abs((u*v).sum(1))>.93
        for a,b,w in zip(i[ok],j[ok],v[ok]): votes.setdefault((int(a),P[b].get('direction'),P[b].get('lane_type'),P[b].get('lane_width')),[set(),w])[0].add(t)
    bus=np.zeros((len(d),2),int); curb=np.zeros((len(d),2),bool); face={'NB':(.48,.88),'SB':(-.48,-.88),'EB':(.88,-.48),'WB':(-.88,.48)}       # north on the street grid leans 29 degrees east
    for (i,way_,kind_,wide),(seen,v) in votes.items():
        if len(seen)<2: continue
        way=d.trafdir.iat[i]; g=face.get(way_); w=0 if way=='FT' else 1 if way=='TF' else int(np.dot(v,g)<0) if g else 0
        code=3 if kind_ in ('Center Running','Median','Left-side running') else 2 if wide=='Double' else 1
        bus[i,w]=max(bus[i,w],code); curb[i,w]|=kind_=='Curbside'
    print('bus lanes: records',len(P),'km',round(sh.length(geo).sum()/1000,1),'streets',int(bus.any(1).sum()),flush=True); d['busA'],d['busB']=bus.T; d['curbA'],d['curbB']=curb.T; return bus.any(1)

def section(d):
    """How each street's width is shared. Offsets are metres right of the centerline, facing the way traffic goes (or the way the line was drawn, on two-way streets)."""
    # Use the same 7 m fallback as bikeways wherever it reserved space.
    # Subtracting a two-way track from 4 m left negative motor widths.
    reserved=(d.resR.to_numpy()+d.resL.to_numpy())>0
    W=d.streetwidth.to_numpy()*.3048; W=np.where(W<4,np.where((d.number_travel_lanes>1)|reserved,7.,4.),W); half=W/2
    tw=(d.trafdir=='TW').to_numpy(); n=d.number_travel_lanes.fillna(0).to_numpy(); park=d.number_park_lanes.fillna(0).to_numpy()
    ok=((d.rw_type==1)&(d.from_level_code==13)&(d.to_level_code==13)&(d.streetwidth>=20)).to_numpy()&~d.free.to_numpy()
    resR,resL=d.resR.to_numpy(),d.resL.to_numpy(); need=np.where(tw,4.4,2.5); free=W-resR-resL; tf=(d.trafdir=='TF').to_numpy(); nearR=np.where(tf,d.curbB,d.curbA).astype(bool); nearL=tw&d.curbB.to_numpy(bool)      # nobody parks in a curbside bus lane
    right=ok&(park>0)&~nearR&((free-PARK>=need)|(resR+resL==0)); left=ok&(park>1)&~nearL&(free-PARK*(1+right)>=need)
    lo=-half+resL+np.where(left,PARK,.3); hi=half-resR-np.where(right,PARK,.3)
    lanes=np.clip(np.where(tw,np.maximum(1,n//2),np.maximum(1,n)),1,5).astype(int)
    path=d.bike_trafdir.isin(['FT','TF','TW']).to_numpy(); painted=path&d.bike_lane.isin([1,2,5,8,9]).to_numpy()&(resR+resL==0)
    room=(hi-lo)/np.where(tw,2,1); keep=np.where(painted&(room>=4.),1.45,0.)     # room for a marked bike lane at the right edge
    fit=np.maximum(1,np.floor((room-keep)/2.3)).astype(int); nb=np.where(d[['busA','busB']].max(axis=1)==2,2,np.where(d[['busA','busB']].max(axis=1)>0,1,0)); lanes=np.where(nb>0,np.maximum(lanes,nb+1),lanes); lanes=np.minimum(lanes,fit)
    for k in ('busA','busB'): d[k]=np.where(lanes>nb,d[k],0)          # needs a lane beside it
    d['nb']=np.where(lanes>nb,nb,0); print('bus lanes with no room for one',int(((nb>0)&(lanes<=nb)).sum()),flush=True)
    w=np.minimum(np.where(nearR|nearL,4.3,3.35),(room-keep)/lanes); mid=(lo+hi)/2
    d['parkR'],d['parkL'],d['half'],d['lanes'],d['w']=right,left,half,lanes,w
    # one way: lanes centred in what is left. Two way: measured out from the middle of the street.
    for k in 'AB': # no parked cars beside the lane: it is set off from moving traffic
        c=d['bikeway'+k].to_numpy(); d['bikeway'+k]=c+((c==1)|(c==3))*~np.where(d['bikeSide'+k]>0,right,left)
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
    # Some highway counts land on a ramp beside the highway, and some lane counts are missing. A ramp given more than 700 vehicles a lane in the average hour gets the usual ramp's volume.
    lanes=d.lanes.to_numpy().copy(); rw=d.rw_type.to_numpy(); stray=(rw==9)&(day/24/lanes>700); day=np.where(stray,6000,day)
    blank=(np.isin(rw,[2,3]))&(d.number_travel_lanes.fillna(0)==0).to_numpy()&(day/24/lanes>1100)&(d.trafdir!='TW').to_numpy(); more=np.clip(np.ceil(day/24/1100),1,5).astype(int); lanes=np.where(blank,more,lanes)
    d['lanes']=lanes; d.loc[blank,'w']=3.35; d.loc[blank,'first']=-(lanes[blank]-1)/2*3.35
    most=np.where(np.isin(rw,[2,9])|(d.posted_speed>=40).to_numpy(),1250,700)*24*(lanes-d.nb.to_numpy()); capped=day>most; day=np.minimum(day,most)    # about what a lane can carry, allowing for the busiest hours
    print('ramps with a highway\'s volume',int(stray.sum()),'lanes filled in',int(blank.sum()),'volumes capped',int(capped.sum()),flush=True)
    d['flow']=day/24/d.lanes; d['truckshare']=truck
    print('streets with a state volume',known.sum(),'of',len(d),'| city vs state',check,'| truck share',round(share,3),'| taxi share Manhattan, elsewhere',np.round(cab,3),t.boro.notna().sum(),flush=True)
    return dict(listed=int(known.sum()),rampReset=int(stray.sum()),capped=int(capped.sum()),streets=int(len(d)),fill=round(fill),check=check,truck=round(share,4),taxi=[round(x,4) for x in cab],classStreets=int(len(t)),taxiStreets=int(t.boro.notna().sum()))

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
    ok=(d.rw_type.isin([2,3,9])&(d.trafdir!='NV')).to_numpy(); lo=np.minimum(d.from_level_code,d.to_level_code).to_numpy(); hi=np.maximum(d.from_level_code,d.to_level_code).to_numpy()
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
        half=d.half.values[ix]; res=(d.resR if side>0 else d.resL).values[ix]
        curb=center+right*(half-.2-CAR/2)[:,None]; xy=curb-right*res[:,None]
        valid=(hydrants.query(curb)[0]>6)&(stops.query(curb)[0]>12)&(street.query(xy)[0]>2.7)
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
                x,y=((xy[ids]+right[ids]*np.reshape(offset,(-1,1))+vec[ids]*forward-[ox,oy])*2).astype(int).T
                return mask[y,x].astype(bool)
            # Roadway well beyond the assumed curb means the centerline is off or the street is wider than recorded.
            valid[ids]=inside(.62,2)&inside(.62,-2)&inside(-.85,2)&inside(-.85,-2)&~inside(3.1+res[ids],0)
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
    snap,moved=curbs.curbs(),{}
    def place(key,xy):       # on the sidewalk, facing the curb
        xy,keep,n,_=curbs.ashore(BT,snap,xy); xy=xy[keep]; moved[key]=n; put_points(key,xy,facing(xy)); print(key,len(xy),'moved out of the roadway',n,'dropped',int((~keep).sum()),flush=True); return xy
    def add(key,f,q=None,lon='longitude',lat='latitude'):
        t=pd.read_csv(f'raw/{f}.csv.gz',low_memory=False); t=t if q is None else t[q(t)]; t=t[pd.to_numeric(t[lat],errors='coerce').between(40.4,41)&pd.to_numeric(t[lon],errors='coerce').between(-74.3,-73.6)]
        return place(key,model(t[[lon,lat]].to_numpy(float)))
    old=np.load('work/points.npy')
    for key,k in (('hydrants',1),('shelters',4),('benches',5)):
        place(key,old[old[:,2]==k][:,:2])
    t=pd.DataFrame(json.load(open('raw/signals/s4kf-3yrf.json'))); live=t.link_installation_status.eq('Live'); kind=t.planned_kiosk_type.str.lower(); print('kiosks',t.link_installation_status.value_counts().to_dict())
    for key,k in (('links','link1.0'),('links5ad','link5g_ad'),('links5','link5g_nonad'),('phones','public payphones')):
        q=t[live&(kind==k)]; place(key,model(q[['longitude','latitude']].astype(float).to_numpy()))
    add('meters','meters',lambda t:t.status.str.lower().eq('active')&t.facility.str.lower().eq('on street')); add('alarms','alarms'); add('newsstands','newsstands')
    t=pd.read_csv('raw/fountains.csv.gz'); xy=model(sh.get_coordinates(sh.from_wkt(t.the_geom.values))); put_points('fountains',xy,facing(xy))
    t=pd.DataFrame(json.load(open('raw/traffic/citibike.json'))['data']['stations']); t=t[t.lat.between(40.49,40.93)&(t.capacity>0)]; xy=model(t[['lon','lat']].to_numpy(float))
    keep=np.isfinite(at(*xy.T)); xy=xy[keep]; cap=t.capacity.to_numpy()[keep]; road=lines[sh.STRtree(lines).nearest(sh.points(xy))]; far=sh.line_locate_point(road,sh.points(xy)); a=sh.get_coordinates(sh.line_interpolate_point(road,np.maximum(0,far-2))); b=sh.get_coordinates(sh.line_interpolate_point(road,far+2)); v=b-a
    # one row per dock, along the street, up to the station's published capacity
    n=np.minimum(cap,60); i=np.repeat(np.arange(len(xy)),n); o=(np.arange(len(i))-np.repeat(n.cumsum()-n,n)-(n[i]-1)/2)*.75; u=v/np.maximum(.1,np.linalg.norm(v,axis=1))[:,None]
    put_points('docks',xy[i]+u[i]*o[:,None],np.arctan2(u[i,1],u[i,0])); print('docks',len(i),'at',len(xy),'stations',flush=True)
    t=pd.concat([pd.read_csv(f'raw/bus/gtfs_{b}/stops.txt') for b in ('b','bx','m','q','si','busco')]).drop_duplicates('stop_id'); place('stops',model(t[['stop_lon','stop_lat']].to_numpy(float)))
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
    good&=cKDTree(old[old[:,2]==1][:,:2]).query(xy)[0]>1.2; a=np.arctan2(c[:,1]-xy[:,1],c[:,0]-xy[:,0]); put_points('guess',xy[good],a[good]); print('street lights: known',len(known),'placed by rule',int(good.sum()),'one per',round(float(step),1),'m',flush=True); return moved

CYCLES=(60,90,120); CLEAR=5; WALK=1.07     # seconds; yellow and all-red after each green; 3.5 feet a second, the walking speed the city plans for
WAVE=11.2,6.7                            # 25 mph, and 15 mph where the city has set a green wave for cyclists
def signals(lines):
    e=json.load(open('raw/traffic/osm_signals.json'))['elements']; xy=model(np.array([(q['lon'],q['lat']) for q in e],float))
    return xy

def steady(E,run):
    """Lane counts on highways sometimes flicker over a short piece. A dip of less than 150 metres takes the count on either side, and so does a bump of less than 80."""
    for _ in range(3):
        G=[]
        for i in run:
            if G and G[-1][0]==(E[i]['kind']==3 and E[i]['lanes']): G[-1][1].append(i)
            else: G.append([E[i]['kind']==3 and E[i]['lanes'],[i]])
        for a,b,c in zip(G,G[1:],G[2:]):
            if not(a[0] and b[0] and c[0]):continue
            L=sum(E[i]['L'] for i in b[1]); n=min(a[0],c[0]) if b[0]<min(a[0],c[0]) and L<150 else max(a[0],c[0]) if b[0]>max(a[0],c[0]) and L<80 else None
            if n is None:continue
            o=E[a[1][-1] if a[0]==n else c[1][0]]
            for i in b[1]: E[i].update(lanes=n,first=o['first'],w=o['w'])
            break
        else: return

def chainline(E,run):
    """One chain's line, with the distance along it of every corner. Highway curves are eased, because the city draws them as short straight pieces with corners."""
    P=[E[run[0]]['p'][:1]]; own=[]; at_=[0]
    for i in run:
        q=E[i]['p'][1:]; P.append(q); own+=[i]*len(q); at_.append(at_[-1]+len(q))
    P=np.concatenate(P).astype(float); own=np.array(own); fast=np.array([E[i]['kind']==3 for i in own])
    if fast.any() and len(P)>2:
        s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[:,:2],axis=0),axis=1))]; g=np.arange(0,s[-1]+4,4.); g[-1]=s[-1]; G=np.c_[[np.interp(g,s,P[:,k]) for k in range(3)]].T; pad=6
        X=np.r_[2*G[0]-G[pad:0:-1],G,2*G[-1]-G[-2:-pad-2:-1]] if len(G)>pad+1 else None
        if X is not None:
            k=np.exp(-.5*(np.arange(-pad,pad+1)*4/9.)**2); k/=k.sum(); Y=np.c_[[np.convolve(X[:,q],k,'valid') for q in range(3)]].T; Q=np.c_[[np.interp(s,g,Y[:,q]) for q in range(3)]].T
            ok=np.r_[fast,fast[-1]]&np.r_[fast[0],fast]; P[ok]=Q[ok]
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[:,:2],axis=0),axis=1))]
    return dict(run=run,P=P,s=s,own=own,node=[float(s[k]) for k in at_],at=at_,cut0=0.,head=0.,total=float(s[-1]),headlink=False,taillink=False,parts=[(E[i],P[a:b+1]) for i,a,b in zip(run,at_,at_[1:])])

def timing(d,lines,E,runs,crossing,phase,XY,find,stats):
    """A plan for every light, packed in one number for site/flow.js: offset + 128*(cycle + 4*head start for walkers + 8*all-walk + 16*cross street's green). The city doesn't publish its plans.
    This follows what it does publish: usual cycle lengths, how long people need to cross, the lists of head-start and all-walk crossings, and green waves."""
    name=d.full_street_name.str.replace(r'\s+',' ',regex=True).str.strip().to_numpy(); boro=d.boroughcode.astype(int).to_numpy(); ends=np.stack([sh.get_coordinates(sh.get_point(lines,0)),sh.get_coordinates(sh.get_point(lines,-1))],1)
    def corner_(a,b,k):
        i=np.flatnonzero((name==a)&(boro==k)); j=np.flatnonzero((name==b)&(boro==k)); D,q=cKDTree(ends[j].reshape(-1,2)).query(ends[i].reshape(-1,2)); assert D.min()<4,(a,b,D.min()); return ends[i].reshape(-1,2)[D.argmin()]
    slow=np.zeros(len(d),bool); mid=sh.get_coordinates(sh.line_interpolate_point(lines,.5,normalized=True))
    for street,a,b in (('3 AVE','E 59 ST','E 96 ST'),('1 AVE','E HOUSTON ST','E 19 ST'),('2 AVE','E HOUSTON ST','E 32 ST'),('HUDSON ST','CANAL ST','BLEECKER ST'),('8 AVE','BLEECKER ST','W 23 ST')):
        A,B=corner_(street,a,1),corner_(street,b,1); v=B-A; u=(mid-A)@v/(v@v); slow|=(name==street)&(boro==1)&(u>0)&(u<1)
    slow|=np.isin(name,['HOYT ST','BOND ST'])&(boro==3); stats['wave']=round(float(sh.length(lines[slow]).sum()/1000),1)
    when={}                                    # seconds from the start of each street to each corner, at the speed its lights are set for
    for C in runs:
        t=0.
        for k,i in enumerate(C['run']): t+=(C['node'][k+1]-C['node'][k])/WAVE[int(slow[E[i]['seg']])]; when[i]=t
    listed=lambda f,lon,lat:model(np.array([(float(q[lon]),float(q[lat])) if lon else q['the_geom']['coordinates'] for q in json.load(open(f'raw/signals/{f}.json')) if q.get('the_geom')],float)); near=cKDTree(XY)
    def marked(P):
        D,k=near.query(P); return {find(q) for q in k[D<32]},int((D<32).sum())
    lead,nl=marked(listed('xc4v-ntf4',None,None)); allwalk,na=marked(listed('8kuj-2n3u',None,None))
    arms=defaultdict(list)
    for i,e in enumerate(E):
        if e['kind']:
            for n,h,here in ((e['b'],e['h1'],True),(e['a'],e['h0'],False)):
                if n in crossing: arms[crossing[n]].append((h%np.pi,here,i))
    turn_=lambda a,b:min(abs(a-b),np.pi-abs(a-b)); info={}; street=defaultdict(list)
    for q,A in arms.items():
        G=phase[('x',q)]; wide=[0.]*len(G); lead_=None
        for h,here,i in A:
            e=E[i]; k=int(np.argmin([turn_(h,g[0]) for g in G])); wide[k]=max(wide[k],2*e['half'])
            if k==0 and here and (lead_ is None or e['flow']*e['lanes']>E[lead_]['flow']*E[lead_]['lanes']): lead_=i
        i=lead_ if lead_ is not None else next(i for h,here,i in A); s=E[i]['seg']; key=(boro[s],name[s]); info[q]=(wide,lead_,s,key); street[key].append((wide[0],d.trafdir.iat[s]=='TW',E[i]['lanes']))
    kind={}
    for key,v in street.items():
        w=float(np.median([x[0] for x in v])); two=np.mean([x[1] for x in v])>.5; kind[key]=2 if two and w>=18 else 0 if w<=11 and key[0]!=1 and np.median([x[2] for x in v])<2 else 1
    out={}; tally=defaultdict(int)
    for q,(wide,lead_,s,key) in info.items():
        n=min(3,len(wide)); c=kind[key]; x=int(q in allwalk); c=max(c,1) if x or n>2 else c; hold=max(0,int(np.ceil((7+wide[0]/WALK-16)/5))) if not x else 0
        if n==1: s_=min(7,hold)
        else:
            while True:
                s_=min(7,max(hold,({1:1,2:3} if n>2 or x else {0:1,1:4,2:6})[c])); main=lambda z:CYCLES[c]-30*x-(n-1)*(21+5*z)-5; floor_=max(15,min(40,0 if x else 7+max(wide[1:])/WALK))
                while s_>hold and main(s_)<floor_: s_-=1
                if main(s_)>=floor_ or c==2: break
                c+=1
            while main(s_)<15 and s_: s_-=1
        two=d.trafdir.iat[s]=='TW'; off=0 if two or lead_ is None else round(-when[lead_])%CYCLES[c]
        if two: tally['together']+=1
        out[q]=off+128*(c+4*int(q in lead)+8*x+16*s_); tally[CYCLES[c]]+=1; tally['lead']+=q in lead; tally['allwalk']+=x
    stats.update(plans={str(k):int(v) for k,v in tally.items()},leadListed=nl,allwalkListed=na); print('lights',stats['plans'],'listed head starts placed',nl,'all-walk',na,'km timed for 15 mph',stats['wave'],flush=True); return out

def junctions(E,runs,crossing,turn):
    """Where ramps meet highways, and streets without a traffic light. The city's ramp lines run to the middle of the road they join. Here each one eases into the outside lane, or into a lane of its own where the highway gains or loses one, and the two are tied together so that traffic merges and exits."""
    spot={}; first={}; last={}
    for c,C in enumerate(runs):
        first[C['run'][0]]=c; last[C['run'][-1]]=c
        for t in range(1,len(C['run'])): spot.setdefault(E[C['run'][t]]['a'],[]).append((c,t))
    links=defaultdict(list); tally=dict(merges=0,exits=0,ownlane=0); ident=1000000; jobs=[]
    def lat(e,k): return e['first']+e['w']*min(max(k,0),e['lanes']-1)
    def solve(R,tail,M,t,ramp):
        up,dn=E[M['run'][t-1]],E[M['run'][t]]; xN=M['node'][t]; o=-1 if tail else 1; wide,slim=(dn,up) if tail else (up,dn); own=int(np.clip(wide['lanes']-slim['lanes'],0,ramp['lanes'])); keep=own or 1
        P=R['P'][::-1] if tail else R['P']; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[:,:2],axis=0),axis=1))]; far=min(320.,s[-1]*(.55 if R['headlink'] or R['taillink'] or R['double'] else .94))
        if far<14: return None
        g=np.arange(0,far+.1,2.); q=np.c_[[np.interp(g,s,P[:,k]) for k in range(3)]].T
        a,b=max(0,xN-400),min(M['s'][-1],xN+400); ms=np.unique(np.r_[a,M['s'][(M['s']>a)&(M['s']<b)],b]); mp=np.c_[[np.interp(ms,M['s'],M['P'][:,k]) for k in range(3)]].T; line=sh.linestrings(mp[:,:2])
        base=lambda x:np.c_[[np.interp(x,M['s'],M['P'][:,k]) for k in range(3)]].T
        def normal(x):
            v=base(np.minimum(x+7,M['s'][-1]))-base(np.maximum(x-7,0)); v=v[:,:2]/np.maximum(1e-6,np.linalg.norm(v[:,:2],axis=1))[:,None]; return np.c_[v[:,1],-v[:,0]]
        x=a+sh.line_locate_point(line,sh.points(q[:,:2])); y=((q-base(x))[:,:2]*normal(x)).sum(1); out=o*(x-xN)
        near=(g>6)&(g<70); side=1 if np.median(y[near if near.any() else slice(None)])>=0 else -1
        lane=(slim['lanes'] if side>0 else 0) if own else None
        if own: tau=max(lat(wide,wide['lanes']-own),lat(slim,99)+3.2) if side>0 else min(lat(wide,0),lat(slim,0)-3.2-(keep-1)*ramp['w'])
        else: e_=slim if not own else wide; tau=lat(e_,99 if side>0 else 0)
        tau-=ramp['first']; ex=(y-tau)*side; m=np.clip(np.gradient(ex,2.)/np.maximum(.25,np.abs(np.gradient(out,2.))),.03,1.1); m=np.convolve(np.pad(m,3,'edge'),np.ones(7)/7,'valid') if len(m)>7 else m
        good=np.flatnonzero((ex>=m*np.clip(45*m,9,24))&(out>4)); k=int(good[0]) if len(good) else len(g)-1
        if out[k]<4: return None
        e0,m0=float(ex[k]),float(m[k]); L=float(np.clip(2*max(e0,.3)/m0,24,170)); end=out[k]-L
        if own: end=min(end,-12.)
        end=max(end,-90.); x1=xN+o*end
        if not 8<x1<M['s'][-1]-8:
            end=0.; x1=xN
        L=out[k]-end; m0=min(m0,3*max(e0,0)/L) if e0>0 else 0.
        n=max(3,int(np.ceil(L/5))); u=np.linspace(0,1,n+1); e=e0*(2*u**3-3*u**2+1)-m0*L*(u**3-2*u**2+u); X=xN+o*(out[k]-L*u); B=base(X); N=normal(X); z=B[:,2]+(q[k,2]-base(np.array([x[k]]))[0,2])*(1-u*u*(3-2*u)); pts=np.c_[B[:,:2]+N*(tau+side*e)[:,None],z]; pts[0]=q[k]
        return dict(cut=float(g[k]),pts=pts if tail else pts[::-1],x1=float(x1),xN=float(xN),side=side,own=own,keep=keep)
    for c,C in enumerate(runs):
        i,j=C['run'][0],C['run'][-1]; h=lambda k,n:E[k]['kind']==3 and n in spot and n not in crossing
        C['double']=h(i,E[i]['a']) and h(j,E[j]['b'])
        if h(j,E[j]['b']): jobs.append((c,True,E[j]['b'],j))
        if h(i,E[i]['a']): jobs.append((c,False,E[i]['a'],i))
    done=[]
    for c,tail,n,i in jobs:
        R=runs[c]; best=None
        for q,t in spot[n]:
            M=runs[q]; a,b=E[M['run'][t-1]],E[M['run'][t]]
            if q==c or not a['kind'] or not b['kind'] or 4 in (a['kind'],b['kind']):continue
            v=turn(E[i]['h1'],b['h0']) if tail else turn(E[i]['h0'],a['h1'])
            if v<(1.3 if a['kind']==b['kind']==3 else .9) and (best is None or v<best[0]): best=(v,q,t)
        if not best:continue
        q,t=best[1:]; J=solve(R,tail,runs[q],t,E[i])
        if not J:continue
        ident+=1; M=runs[q]; a,b=E[M['run'][t-1]],E[M['run'][t]]; fr=E[i]['flow']*E[i]['lanes']; fd=b['flow']*b['lanes']; p=float(np.clip(fr/max(1,fr+fd),.02,.7)); R['taillink' if tail else 'headlink']=True; done.append((c,tail,J,E[i]))
        links[c].append((0,ident,int(J['side']>0),J['own'],0,3 if tail else 4)); links[q].append((J['x1'],ident,int(J['side']>0),J['own'],0 if tail else round(p*1000),5 if tail else 6))
        if J['own'] and J['side']<0: links[q].append((J['xN'],ident,0,J['own'],1 if tail else -1,7))
        tally['merges' if tail else 'exits']+=1; tally['ownlane']+=bool(J['own'])
    for c in {q[0] for q in done}:
        C=runs[c]; T=[q for q in done if q[0]==c and q[1]]; H=[q for q in done if q[0]==c and not q[1]]; a=H[0][2]['cut'] if H else 0.; b=C['s'][-1]-(T[0][2]['cut'] if T else 0.); parts=[]
        slim=lambda e,J:{**e,'lanes':J['keep'],'bike':0}
        size=lambda p:float(np.linalg.norm(np.diff(p[:,:2],axis=0),axis=1).sum())
        if H: parts.append((slim(H[0][3],H[0][2]),H[0][2]['pts'])); C['head']=size(H[0][2]['pts'])
        for i,u,v in zip(C['run'],C['node'],C['node'][1:]):
            u,v=max(u,a),min(v,b)
            if v-u<.05:continue
            x=np.unique(np.r_[u,C['s'][(C['s']>u+.05)&(C['s']<v-.05)],v]); parts.append((E[i],np.c_[[np.interp(x,C['s'],C['P'][:,k]) for k in range(3)]].T))
        if T: parts.append((slim(T[0][3],T[0][2]),T[0][2]['pts']))
        C['parts']=parts; C['cut0']=a; C['total']=sum(size(p) for _,p in parts)
    return links,tally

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
            motor=r.trafdir in (way,'TW') and r.rw_type!=6 and not r.free; bikes=r.bike_trafdir in (way,'TW') or r.free or bool(r.bikewayA if way=='FT' else r.bikewayB)
            if not motor and not bikes:continue
            kind=0 if not motor else 4 if r.under else 3 if r.rw_type in (2,9) or r.posted_speed>=40 else 2 if r.lanes>1 or r.truck_route_type else 1
            back=way=='TF'; edge=(r.edgeL if back and tw else r.edgeR)
            shift=(-r.mid if back else r.mid) if tw else 0.
            first=shift+r.first; bike=2 if bikes else int(kind==1 and r.rw_type==1 and not r.nonped and r.room>=2.9)
            side=shift+edge-(.72 if r.keep else .38) if motor else .7
            lane=int(r.bikewayA if way=='FT' else r.bikewayB)
            if lane: bike,side=2+10*lane,r.bikeA if way=='FT' else r.bikeB
            speed=max(6,(r.posted_speed or 25)*.447*(.94 if kind==3 else .8 if kind==2 else .68)) if motor else 4.5
            E.append(dict(p=pts[::-1] if back else pts,L=size,a=n1 if back else n0,b=n0 if back else n1,kind=kind,lanes=int(r.lanes) if motor else 1,first=first,w=r.w,flow=r.flow if motor else 0,truck=r.truckshare if r.w>=2.6 else 0,bike=bike,bus=(int(r.busA if way=='FT' else r.busB) if motor else 0),side=side,boro=int(r.boroughcode)+10*round((r.dp if motor else 0)*100),v=speed,name=r.full_street_name,half=r.half,seg=i))
    for e in E:
        p=e['p'][:,:2]; v=p[min(len(p)-1,2)]-p[0]; e['h0']=np.arctan2(v[1],v[0]); v=p[-1]-p[max(0,len(p)-3)]; e['h1']=np.arctan2(v[1],v[0])
    turn=lambda a,b:abs((a-b+np.pi)%(2*np.pi)-np.pi)
    # Two highway pieces can fail to connect because the file changes the level code where they meet, or because their ends miss by a few metres. Pieces that end and start at about the same spot, height and direction are one road.
    fast=[i for i,e in enumerate(E) if e['kind']==3]; byA=cKDTree(np.array([E[i]['p'][0,:2] for i in fast])); byB=cKDTree(np.array([E[i]['p'][-1,:2] for i in fast])); move=[]
    def match(e,end):
        k0,k1=(-1,0) if end else (0,-1); own=e['p'][k0]; best=None
        for k in (byA if end else byB).query_ball_point(own[:2],7):
            f=E[fast[k]]; q=f['p'][k1]; gap=float(np.linalg.norm(q[:2]-own[:2])); bend=turn(e['h1'],f['h0']) if end else turn(e['h0'],f['h1'])
            if f['seg']==e['seg'] or abs(q[2]-own[2])>4 or bend>(1. if gap<1.5 else .5): continue
            v=bend+gap/12-(.3 if f['name']==e['name'] else 0)
            if best is None or v<best[0]: best=(v,f['a'] if end else f['b'])
        return best and best[1]
    for end,key,other in((True,'b','a'),(False,'a','b')): # ends first, then any start still left hanging
        has={e[other] for e in E}; found=[(i,match(E[i],end)) for i in fast if E[i][key] not in has]
        for i,n in found:
            if n is not None: E[i][key]=n; move.append(i)
    # A few one-way highway pieces are listed as two-way. The stray direction starts or ends nowhere, while the real one connects.
    into=defaultdict(list); out=defaultdict(list)
    for e in E: into[e['b']].append(e); out[e['a']].append(e)
    twin=defaultdict(list)
    for i in fast: twin[E[i]['seg']].append(i)
    loose=lambda e:(not any(f['seg']!=e['seg'] and turn(f['h1'],e['h0'])<1.2 for f in into[e['a']]))+(not any(f['seg']!=e['seg'] and turn(e['h1'],f['h0'])<1.2 for f in out[e['b']])); stray=set()
    for q in twin.values():
        if len(q)==2:
            u,v=(loose(E[k]) for k in q)
            if u!=v and (max(u,v)==2 or min(u,v)==0): stray.add(q[0] if u>v else q[1])
    E=[e for i,e in enumerate(E) if i not in stray]
    # And a few highways have a real hole in them, up to 90 metres, mostly at rebuilt bridges. A straight piece fills it when the far side is directly ahead and heads the same way.
    begins={e['a'] for e in E}; ends_={e['b'] for e in E}; stop=[e for e in E if e['kind']==3 and e['b'] not in begins]; go=[e for e in E if e['kind']==3 and e['a'] not in ends_]; offers=[]
    heads_=cKDTree(np.array([e['p'][0,:2] for e in go]))
    for u,e in enumerate(stop):
        for v in heads_.query_ball_point(e['p'][-1,:2],90):
            f=go[v]; q=f['p'][0]-e['p'][-1]; gap=float(np.hypot(q[0],q[1])); bend=turn(e['h1'],f['h0'])
            if gap<2 or f['seg']==e['seg'] or abs(q[2])>.08*gap+1 or bend>.4 or turn(np.arctan2(q[1],q[0]),e['h1'])>.25+3/gap or abs(f['lanes']-e['lanes'])>1: continue
            offers.append((gap+60*bend-(20 if e['name']==f['name'] else 0),u,v,gap))
    filled=0; usedU=set(); usedV=set()
    for _,u,v,gap in sorted(offers):
        if u in usedU or v in usedV: continue
        usedU.add(u); usedV.add(v); e,f=stop[u],go[v]; q=np.array([e['p'][-1],f['p'][0]]); h=float(np.arctan2(*(q[1]-q[0])[1::-1])); E.append(dict(e,p=q,L=gap,a=e['b'],b=f['a'],lanes=min(e['lanes'],f['lanes']),first=(e if e['lanes']<=f['lanes'] else f)['first'],bike=0,h0=h,h1=h)); filled+=1
    print('highway holes filled',filled,flush=True)
    print('highway pieces rejoined',len(move),'stray directions dropped',len(stray),flush=True)
    outs=defaultdict(list); ins=defaultdict(list)
    for i,e in enumerate(E): outs[e['a']].append(i); ins[e['b']].append(i)
    # A street carries on through a corner along its straightest continuation, by name where the name carries on.
    nxt={}; prev={}
    for n,arr in ins.items():
        c=[]
        for i in arr:
            for j in outs.get(n,[]):
                if E[i]['seg']==E[j]['seg'] or (E[i]['kind']==0)!=(E[j]['kind']==0):continue
                t=turn(E[i]['h1'],E[j]['h0']); same=E[i]['name']==E[j]['name']; fast=E[i]['kind']==E[j]['kind']==3; only=fast and len(arr)==1 and len(outs[n])==1
                if t<(2.2 if only else .9 if same or fast else .5):c.append((t-(.7 if same else 0)-(.12*min(E[i]['lanes'],E[j]['lanes']) if fast else 0),i,j))
        kept=[]
        for _,i,j in sorted(c):
            if i in nxt or j in prev:continue
            # On a highway one road carries on each way. Any other leg is a ramp that joins it or leaves it, which junctions() handles.
            if E[i]['kind']==E[j]['kind']==3:
                if any(turn(E[i]['h1'],h)<1.6 for h in kept):continue
                kept.append(E[i]['h1'])
            nxt[i]=j;prev[j]=i
    # ---- lights: join each mapped light to the nearest corner where streets meet, then treat corners under 35 m apart as one crossing
    motor=[i for i,e in enumerate(E) if e['kind']]; meet=defaultdict(set)
    for i in motor: meet[E[i]['a']].add(E[i]['seg']); meet[E[i]['b']].add(E[i]['seg'])
    place={}
    for i in motor: place[E[i]['a']]=E[i]['p'][0,:2]; place[E[i]['b']]=E[i]['p'][-1,:2]
    street={n for i in motor if E[i]['kind']<3 for n in (E[i]['a'],E[i]['b'])}; busy=[n for n in place if len(meet[n])>=3 and n in street]; tree=cKDTree(np.array([place[n] for n in busy])); dist,k=tree.query(lights); lit=sorted({busy[q] for q,x in zip(k,dist) if x<32})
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
    PLAN={}
    def where(n,h):
        q=('x',crossing[n]) if n in crossing else ('n',n); g=phase.get(q)
        if not g:return None
        h%=np.pi; k=int(np.argmin([min(abs(h-x[0]),np.pi-abs(h-x[0])) for x in g])); off=-1
        if n in crossing:
            off=PLAN[crossing[n]]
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
    # ---- chains: each street or highway from end to end
    seen=set(); runs=[]; joined=len(nxt); total=0
    for start in [i for i in range(len(E)) if i not in prev]+list(range(len(E))):
        if start in seen:continue
        run=[]; i=start
        while i is not None and i not in seen: seen.add(i); run.append(i); i=nxt.get(i)
        steady(E,run); runs.append(chainline(E,run))
    links,tally=junctions(E,runs,crossing,turn); stats.update(tally)
    PLAN.update(timing(d,lines,E,runs,crossing,phase,XY,find,stats))
    # ---- where a light for each approach would stand: the far right corner, facing the traffic it controls. signals.py turns these into poles.
    P=[];M=[];HW=[]
    for i in motor:
        e=E[i]; n=e['b']
        if n not in crossing or e['kind']>2:continue
        q,g,ng,o=where(n,e['h1']); c=place[n]; h=e['h1']; wide=max([x['half'] for _,hh,_,x in arms[q] if min(abs(h%np.pi-hh),np.pi-abs(h%np.pi-hh))>.42 and (x['a']==n or x['b']==n)] or [2.])
        P.append(c+np.array([np.cos(h),np.sin(h)])*(wide+1.1)+np.array([np.sin(h),-np.cos(h)])*(e['half']+.7)); M.append((h+np.pi,crossId.setdefault(q,len(crossId)),g*10+min(3,ng),round(o))); HW.append(e['half'])
    P=np.array(P); np.savez('work/heads.npz',P=P,M=np.array(M,float),half=np.array(HW,float),place=XY,root=np.array([crossId.get(('x',find(q)),-1) for q in range(len(lit))])); stats['heads']=len(P)
    # every way a street is driven, for signs.py: where it starts and ends, which way it heads there, its half width and its name
    G=[e for e in E if e['kind']]; ends_=lambda e,k:e['p'][k,:2]
    W=dict(a=np.array([ends_(e,0) for e in G]),b=np.array([ends_(e,-1) for e in G]),h0=[e['h0'] for e in G],h1=[e['h1'] for e in G],half=[e['half'] for e in G],kind=[e['kind'] for e in G],seg=[e['seg'] for e in G],na=[e['a'] for e in G],nb=[e['b'] for e in G],one=[d.trafdir.iat[e['seg']]!='TW' for e in G],name=[str(d.full_street_name.iat[e['seg']]) for e in G],lit=[e['b'] in crossing for e in G]); W={k:np.asarray(v) for k,v in W.items()}; np.savez('work/edges.npz',**W)
    stopped=stopsigns.stopped(W); sign={(e['seg'],e['a'],e['b']):bool(x) for e,x in zip(G,stopped)}; print('ways in with a stop sign',int(stopped.sum()),'of them at lights',int((stopped&W['lit']).sum()),flush=True)
    # where a ramp or street leaves or joins one that carries on, traffic can turn off or on without a crossing
    branch={E[C['run'][0]]['a'] for C in runs if not C['headlink'] and E[C['run'][0]]['kind']}|{E[C['run'][-1]]['b'] for C in runs if not C['taillink'] and E[C['run'][-1]]['kind']}
    # Where two roads cross at different levels but the ground gives them the same height, the lower one is out of sight for the width of the upper one.
    spotkey={v:k for k,v in corner.items()}; at_=defaultdict(dict)
    for i in motor:
        for n,h,z in ((E[i]['a'],E[i]['h0'],E[i]['p'][0,2]),(E[i]['b'],E[i]['h1'],E[i]['p'][-1,2])):
            k=spotkey[n]; at_[k[:2]].setdefault(k[2],[]).append((h,float(z),E[i]['half']))
    def beneath(n,h):
        k=spotkey[n]; z=[q[1] for q in at_[k[:2]].get(k[2],[])]; best=0.
        for level,arr in at_[k[:2]].items():
            if level<=k[2] or not z: continue
            for hh,zz,half in arr:
                a=abs(np.sin(h-hh))
                if a>.3 and abs(zz-z[0])<3.8: best=max(best,min(28.,half/a+3.))
        return best
    veiled=0
    # ---- cut into tiles
    for chain,C in enumerate(runs,1):
        run=C['run']; marks=[]; last=(None,-99); place_=lambda x:min(max(x-C['cut0'],0.)+C['head'],C['total'])
        for t,i in enumerate(run+[None]):
            e=E[i] if i is not None else E[run[-1]]; n=e['a'] if i is not None else e['b']; h=e['h0'] if i is not None else e['h1']; off=C['node'][t]
            if (t==0 and C['headlink']) or (t==len(run) and C['taillink']):continue
            under=beneath(n,h) if e['kind'] and 0<t<len(run) else 0
            if under: marks.append((max(0.,place_(off)-under),0,0.,0,round(under*20),8)); veiled+=1
            w=where(n,h)
            if w and not (w[0]==last[0] and off-last[1]<45 and 0<t<len(run)):
                q,g,ng,o=w
                if ng>1 or n in crossing or n in branch or t in (0,len(run)):
                    others=[x['half'] for _,hh,_,x in arms[q] if min(abs(h%np.pi-hh),np.pi-abs(h%np.pi-hh))>.42 and (x['a']==n or x['b']==n)]
                    back=min(24.,(max(others) if others else 2.)+3.6)
                    if t and n in crossing: back=stopline(E[run[t-1]],True,back)
                    if o<0 and t and sign.get((E[run[t-1]]['seg'],E[run[t-1]]['a'],E[run[t-1]]['b'])): o=-2       # a stop sign
                    marks.append((place_(off),crossId.setdefault(q,len(crossId)),back,g*10+min(3,ng),o,1 if t==0 else 2 if t==len(run) else 0)); last=(q,off)
        for x,id_,side,own,extra,role in links.get(chain-1,[]):
            marks.append((0. if role==4 else C['total'] if role==3 else place_(x),id_,0.,side*10+own,extra,role))
        marks.sort(key=lambda q:q[0]); m=0; off=0.
        for t,(e,pts) in enumerate(C['parts']):
            D=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts[:,:2],axis=0),axis=1))]
            for first in range(0,len(pts)-1,32):
                part=pts[first:first+33]; s0,s1=off+D[first],off+D[min(len(pts)-1,first+32)]; final=t==len(C['parts'])-1 and first+33>=len(pts); mine=[]
                while m<len(marks) and (marks[m][0]<s1-.01 or final): mine.append(marks[m]); m+=1
                key=tuple((part.mean(axis=0)[:2]//2000).astype(int)); total+=1
                head=[chain,round(s0*10),e['kind'],e['lanes'],round(e['first']*100),round(e['w']*100),round(e['flow']),round(e['truck']*1000),e['bike']+100*e.get('bus',0),round(e['side']*100),e['boro'],round(e['v']*10),len(mine)]
                for x,q,b,g,o,f in mine: head+=[round((x-s0)*10),q,round(b*10),g,round(o),f]
                blocks[key]['paths'].append(head+np.rint(part*10).astype(int).ravel().tolist())
            off+=D[-1]
    chain=len(runs); print('hidden beneath another road',veiled,flush=True)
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
    ways,side,mapped=bikelanes.protected(d,lines); ways=bikeways(d,ways,side); buslanes(d,lines); flatbush.lanes(d); d=section(d); flatbush.widths(d); L_=sh.length(lines)/1000; b_=(d.busA>0)|(d.busB>0); meta['buslanes']=dict(km=round(float(L_[b_].sum()),1),streets=int(b_.sum())); print(meta['buslanes']); on=ways.any(1); meta['bikelanes']=dict(km=round(float(L_[on].sum()),1),mapped=round(float(L_[on&mapped].sum()/L_[on].sum()),3),streets=int(on.sum()))
    meta['volumes']=flows(d,lines)
    meta['mix']=mix(); meta['stopped']=stopped(d,lines); d['under']=lowdecks(d,lines)
    extra=fixtures(lines)
    meta['lights']=paths(d,lines,signals(lines))
    parking(d,lines,extra)
    meta['moved'].update(objects(d,lines))
    meta['blocks']=[]
    for (x,y),data in sorted(blocks.items()):
        name=f'{x}_{y}'
        (OUT/(name+'.bin')).write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),6,mtime=0))
        meta['blocks'].append(name)
    for k in POINTS:meta[k]=sum(len(b[k])//4 for b in blocks.values())
    (OUT/'index.json').write_text(json.dumps(meta,separators=(',',':')))
    print({k:v for k,v in meta.items() if isinstance(v,int)})
