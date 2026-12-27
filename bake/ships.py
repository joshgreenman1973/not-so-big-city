"""One recorded day in the harbor, from fetch_ships.py: every vessel that reported its position on the model's water, except NYC Ferry and Staten Island Ferry boats, which already follow their timetables.
Times are seconds after 8 p.m., when the record starts. A track keeps enough points to stay within about 5 metres of the reports. Owners' boat names are left out for pleasure craft. A report marks the antenna, so each longer vessel is shifted by one fixed amount, chosen so its hull sits on the water where it docks. Writes site/ships.json."""
import sys; sys.path.insert(0,'bake'); import json,os,collections,zipfile,io,numpy as np,pandas as pd,pyarrow.parquet as pq,planim
from scipy.spatial import cKDTree
from scipy.ndimage import binary_dilation
import shapely as sh
from shapely.geometry import shape
W0=np.load('work/wat4.npy'); W=binary_dilation(W0,iterations=5); d=pq.read_table('raw/ships/day.parquet').to_pandas(); raw=d.mmsi.nunique()
p=planim.model(d[['x','y']].to_numpy(float)); d['X'],d['Y']=p[:,0],p[:,1]; i,j=(p//4).astype(int).T; ok=(i>=0)&(j>=0)&(i<W.shape[1])&(j<W.shape[0]); w=np.zeros(len(d),bool); w[ok]=W[j[ok],i[ok]]; d['wet']=w
d['t']=(d.base_date_time-pd.Timestamp('2024-06-22')).dt.total_seconds(); d=d.sort_values(['mmsi','t'])
s=pd.read_csv(io.BytesIO(zipfile.ZipFile('raw/ferry/e7cdaf.zip').read('stops.txt'))); still=d[(d.sog<.5)&d.wet]; D,k=cKDTree(planim.model(s[['stop_lon','stop_lat']].to_numpy(float))[:,:2]).query(still[['X','Y']].to_numpy(float),distance_upper_bound=70); q=np.isfinite(D); n=still[q].assign(k=k[q]).groupby('mmsi').k.nunique()
g=d.groupby('mmsi'); I=pd.DataFrame(dict(name=g.vessel_name.last(),type=g.vessel_type.max(),L=g['length'].max(),W=g['width'].max(),top=g.sog.max())); I['stops']=n.reindex(I.index).fillna(0)
I['name']=I['name'].fillna('').str.strip(); drop=((I.stops>=3)&I.L.between(20,36)&(I['name']!='ADM RICHARD E BENNIS'))|I['name'].isin(['FLYER','CONNECTOR','SEN JOHN J MARCHI','SPIRIT OF AMERICA','SAMUEL I NEWHOUSE','DOROTHY DAY','JOHN A NOBLE','SSG MICHAEL H OLLIS','SANDY GROUND','ANDREW J BARBERI','GUY V MOLINARI','ALICE AUSTEN','JOHN F KENNEDY']); print('ferries already in the model',int(drop.sum()))
CITY=json.load(open('raw/boro_water.geojson')); BO=sh.unary_union([sh.transform(shape(f['geometry']).buffer(0),lambda a:planim.model(a)[:,:2]) for f in CITY['features']]); sh.prepare(BO)
def at(M,x,y): i,j=(x//4).astype(int),(y//4).astype(int); k=(i>=0)&(j>=0)&(i<M.shape[1])&(j<M.shape[0]); o=np.zeros(x.shape,bool); o[k]=M[j[k],i[k]]; return o
def rim(X,c,L,Wd,a=0,b=0): # points around the hull, moved a metres forward and b to the left
    c=np.radians(90-c); f=np.array([[u*L/2+a,v*Wd/2+b] for u,v in((1,0),(.85,.6),(.85,-.6),(.5,1),(.5,-1),(0,1),(0,-1),(-.5,1),(-.5,-1),(-1,.8),(-1,-.8),(.7,0),(.35,0),(0,0),(-.35,0),(-.7,0))]); C_,S_=np.cos(c)[:,None],np.sin(c)[:,None]; return X[:,:1]+C_*f[:,0]-S_*f[:,1],X[:,1:2]+S_*f[:,0]+C_*f[:,1]
def kind(t,L,W,name):
    if t in(36,): return 'sail'
    if t==37: return 'motor'
    if t in(31,32,52): return 'tow' if L>62 else 'tug'
    if 80<=t<90: return 'tank' if L>62 else 'tow'
    if 70<=t<80: return ('box' if L>140 and (t!=70 or L>215) else 'bulk') if L>62 else 'work'
    if 60<=t<70 or 40<=t<50: return 'cruise' if L>150 else 'tour' if L>32 else 'boat' if L>16 else 'motor'
    if t==30: return 'fish'
    return 'work' if L>16 else 'motor'
WHAT={30:'Fishing boat',31:'Tugboat, towing',32:'Tugboat, towing',33:'Dredger',34:'Dive boat',35:'Military vessel',36:'Sailboat',37:'Pleasure boat',50:'Pilot boat',51:'Search and rescue boat',52:'Tugboat',53:'Port tender',54:'Pollution-control vessel',55:'Law enforcement boat',58:'Medical boat'}
def what(t,k,L): return WHAT.get(t) or (('Cruise ship' if k=='cruise' else 'High-speed ferry' if t//10==4 else 'Passenger boat') if t//10 in(4,6) else 'Container ship' if k=='box' else 'Cargo ship' if t//10==7 else 'Tanker' if t//10==8 else 'Working boat')
def thin(P,tol): # keeps the points needed to follow the track in place and time
    keep=np.zeros(len(P),bool); keep[[0,-1]]=True; st=[(0,len(P)-1)]
    while st:
        a,b=st.pop()
        if b-a<2: continue
        f=((P[a+1:b,0]-P[a,0])/max(1,P[b,0]-P[a,0]))[:,None]; e=np.hypot(*(P[a+1:b,1:3]-(P[a,1:3]+(P[b,1:3]-P[a,1:3])*f)).T); m=int(e.argmax())
        if e[m]>tol: m+=a+1; keep[m]=True; st+=[(a,m),(m,b)]
    return P[keep]
O=[]; pts=0; C=collections.Counter()
for m,v in d.groupby('mmsi'):
    r=I.loc[m]
    if drop[m] or v.wet.sum()<4 or m<200000000 or m>775999999: continue
    L=float(r.L) if pd.notna(r.L) and r.L>=4 else 11.; Wd=float(r.W) if pd.notna(r.W) and r.W>=2 else L*.24; t=int(r.type) if pd.notna(r.type) else 0; k=kind(t,L,Wd,r['name']); Wd=min(max(Wd,L*.1),L*.42)
    X=v[['t','X','Y']].to_numpy(float); sog=v.sog.fillna(0).to_numpy(float); h=v.heading.astype('float').to_numpy(); cog=v.cog.astype('float').to_numpy(); wet=v.wet.to_numpy()
    # a position that would need an impossible speed is a bad reading
    good=np.ones(len(X),bool); last=0
    for a in range(1,len(X)):
        dt=X[a,0]-X[last,0]
        if dt<=0 or np.hypot(*(X[a,1:]-X[last,1:]))>max(60,28*dt+40): good[a]=False
        else: last=a
    if good.sum()<4 or good.mean()<.5: continue
    X,sog,h,cog,wet=X[good],sog[good],h[good],cog[good],wet[good]; H=np.where(np.isfinite(h)&(h<360),h,np.where((sog>1)&np.isfinite(cog)&(cog<360),cog,np.nan)); H=pd.Series(H).ffill().bfill().fillna(30).to_numpy().copy(); dumb=~(np.isfinite(h)&(h<360))&(sog<.6)
    if L>=16: # a docked boat that reports no heading is turned to fit the water around it
        e=np.flatnonzero(np.diff(np.r_[False,dumb,False].astype(int)))
        for a,b in zip(e[::2],e[1::2]):
            m_=np.median(X[a:b,1:],axis=0)[None]; f=[(max(at(W0,*rim(m_,np.array([q]),L,Wd,u*L,v*Wd)).mean()-.02*abs(u) for u in(-.35,0,.35) for v in(-.5,0,.5))-.0002*abs((q-H[a]+180)%360-180),q) for q in np.arange(0,360,10.)]; H[a:b]=max(f)[1]
    if k=='tow' and t in(31,32,52): # docked where the whole tow wouldn't fit, so only the tug is there
        q=np.flatnonzero((sog<.6)&wet); q=q[::max(1,len(q)//60)]
        if len(q)>3 and max(at(W0,*rim(X[q,1:],H[q],L,Wd,a)).mean() for a in np.linspace(-.42,.42,15)*L)<.96: k,L,Wd='tug',35.,11.
    if L>=30:
        q=np.flatnonzero((sog<.6)&wet); q=q[::max(1,len(q)//60)]
        if len(q)>3:
            best=max(((at(W0,*rim(X[q,1:],H[q],L,Wd,a,b)).mean()-.0006*(abs(a)/L+abs(b)/Wd),a,b) for a in np.linspace(-.42,.42,15)*L for b in np.linspace(-.5,.5,5)*Wd)); off=best[1:]; c=np.radians(90-H); X[:,1]+=np.cos(c)*off[0]-np.sin(c)*off[1]; X[:,2]+=np.sin(c)*off[0]+np.cos(c)*off[1]
        x,y=rim(X[:,1:],H,L,Wd); wet=wet&(sh.contains_xy(BO,x,y).all(1)|((X[:,2]>19500)&(X[:,1]<20500)&at(W0,x,y).all(1)))
    if L>=16: wet=wet&(at(W0,*rim(X[:,1:],H,L,Wd)).mean(1)>.7)
    gap=np.r_[False,(np.diff(X[:,0])>900)&(np.hypot(*np.diff(X[:,1:],axis=0).T)>250)]; run=np.cumsum(gap|np.r_[False,wet[1:]!=wet[:-1]]); T=[]
    for u in np.unique(run):
        s_=run==u
        if not wet[s_][0] or s_.sum()<2: continue
        P=thin(np.c_[X[s_],H[s_]],3 if L<60 else 5); T.append([int(round(P[0,0])),*np.round(P[0,1:3]).astype(int).tolist(),*np.c_[np.diff(np.round(P[:,0])),np.diff(np.round(P[:,1:3]),axis=0)].astype(int).ravel().tolist()]); T.append(np.round(P[:,3]/2).astype(int).tolist()); pts+=len(P)
    if not T: continue
    private=t in(36,37) or k in('sail',) or t in(55,35,51); O.append(dict(n='' if private else r['name'].title(),k=k,w=what(t,k,L),L=round(L),W=round(Wd),**(dict(q=1) if L==35. and pd.notna(r.L) and r.L>62 else {}),s=int(r.top>2),g=T)); C[k]+=1
info=dict(vessels=len(O),moving=sum(o['s'] for o in O),kinds=dict(C),seen=int(raw),tow=sum(o['k'] in('tug','tow') for o in O)); json.dump(dict(info=info,ships=O),open('site/ships.json','w'),separators=(',',':')); print(info,'points',pts,os.path.getsize('site/ships.json')//1024,'KB')
