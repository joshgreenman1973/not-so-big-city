"""Every scheduled bus trip on a typical weekday, Saturday and Sunday, from the MTA's six bus timetables. Paths are the MTA's route shapes moved to the right of the
street's center line, kept inside the surveyed roadway."""
import numpy as np, pandas as pd, pickle, sys, time, shapely, warnings
warnings.filterwarnings('ignore'); sys.path.insert(0,'bake'); import planim,flatbush
from trains import thin
from multiprocessing import Pool
import numba as nb; from dem_check import at
@nb.njit(cache=True)
def level(o,z,e,ds):
    """street or deck? the cheapest way through each point's candidate heights, where a jump steeper than a 9 percent grade costs its height"""
    n=len(o)-1; c=np.full(len(z),1e9); b=np.full(len(z),-1,np.int64)
    for k in range(n):
        for i in range(o[k],o[k+1]):
            if k==0: c[i]=e[i]; continue
            for j in range(o[k-1],o[k]):
                d=abs(z[i]-z[j]); q=c[j]+e[i]+max(0.,d-.09*ds)+.03*d
                if q<c[i]: c[i]=q;b[i]=j
    r=np.zeros(n,np.int64); i=o[n-1]+np.argmin(c[o[n-1]:o[n]])
    for k in range(n-1,-1,-1): r[k]=i; i=b[i]
    return r
class Road:
    def __init__(s):
        from bridges import load
        d,G=load(); D=pickle.load(open('work/decks.pkl','rb')); s.k=[i for i in np.flatnonzero(d.feat_code.isin([2300,2350])) if D[i] is not None and D[i][2] is not None]; s.D=D; s.T=shapely.STRtree(shapely.buffer(G[s.k],4.))
        k,w,f,q=pickle.load(open('work/pl_roadbed.pkl','rb')); s.R=shapely.STRtree(shapely.from_wkb(w)[np.isin(q,[350000,350010])]); s.C=shapely.from_wkb(open('work/city.wkb','rb').read()); shapely.prepare(s.C)
    def z(s,X,ds,road):
        n=len(X); p=shapely.points(X); g=at(X[:,0].copy(),X[:,1].copy()); g=np.where(np.isfinite(g),g,-9.); q=s.T.query(p,predicate='within'); zz=np.full(q.shape[1],np.nan)
        for j in np.unique(q[1]):
            m=q[1]==j; ox,oy,st,Z=s.D[s.k[j]][2]; u=np.clip(np.round((X[q[0][m],0]-ox)/st),0,Z.shape[1]-1).astype(int); v=np.clip(np.round((X[q[0][m],1]-oy)/st),0,Z.shape[0]-1).astype(int); zz[m]=Z[v,u]
        ok=np.isfinite(zz); I=np.r_[np.arange(n),q[0][ok]]; H=np.r_[g,zz[ok]]; on=np.zeros(n,bool); on[q[0][ok]]=True; under=np.bincount(s.R.query(p,predicate='within')[0],minlength=n)
        # a short break in a deck's outline is bridged
        E=np.r_[np.where(on&(under<2),.35,0)+np.where(g<.3,2.,0),np.zeros(ok.sum())]; w=np.flatnonzero(on); hi=np.full(n,-99.); np.maximum.at(hi,q[0][ok],zz[ok])
        for a,b in zip(w[:-1],w[1:]):
            if 1<b-a<160/ds: k=np.arange(a+1,b); I=np.r_[I,k]; H=np.r_[H,hi[a]+(hi[b]-hi[a])*(k-a)/(b-a)]; E=np.r_[E,np.full(len(k),.12)]
        o=np.argsort(I,kind='stable'); r=level(np.r_[0,np.cumsum(np.bincount(I,minlength=n))],H[o],E[o],ds); d_=o[r]>=n; h=H[o][r]; kd=np.where(d_,1,0)
        # a long stretch off every mapped roadway that passes under the harbor is a tunnel
        off=~road&~d_; b=np.flatnonzero(np.diff(np.r_[0,off,0])); 
        for i,j in zip(b[::2],b[1::2]):
            if (j-i)*ds>500 and (g[i:j]<-1).any(): i0,j1=max(i-1,0),min(j,n-1); t=np.linspace(h[i0],h[j1],j-i); m=np.minimum(np.arange(j-i),np.arange(j-i)[::-1])*ds*.045; h[i:j]=np.minimum(t-np.minimum(m,8),np.minimum(g[i:j]-7+np.maximum(0,7-m),t)); kd[i:j]=2
        kd[~shapely.contains_xy(s.C,X[:,0],X[:,1])&(kd!=1)]=3; h=np.where(kd==3,np.maximum(h,5),h)
        # ramps no steeper than 10 percent: halfway between the envelopes from above and below
        lo=h.copy();up=h.copy(); q_=.1*ds
        for k in range(1,n): lo[k]=min(lo[k],lo[k-1]+q_);up[k]=max(up[k],up[k-1]-q_)
        for k in range(n-2,-1,-1): lo[k]=min(lo[k],lo[k+1]+q_);up[k]=max(up[k],up[k+1]-q_)
        return np.where(kd==0,np.where(np.abs(up-lo)>.8,(lo+up)/2,h),(lo+up)/2),d_,kd
import days; FE=['b','bx','m','q','si','busco']
def feed(z):
    G=f'raw/bus/gtfs_{z}/'; C=pd.read_csv(G+'calendar.txt',dtype=str); X=pd.read_csv(G+'calendar_dates.txt',dtype=str); tr=pd.read_csv(G+'trips.txt',dtype=str); R=pd.read_csv(G+'routes.txt',dtype=str); out=[]
    k,w,f,s=pickle.load(open('work/pl_roadbed.pkl','rb')); rd=shapely.from_wkb(w); RT=shapely.STRtree(rd)
    RD=Road(); on={}; js=[]
    for n,d in days.pick(G).items():
        dow=pd.Timestamp(d).day_name().lower(); a=set(C.service_id[(C[dow]=='1')&(C.start_date<=d)&(C.end_date>=d)]); a|=set(X.service_id[(X.date==d)&(X.exception_type=='1')]); a-=set(X.service_id[(X.date==d)&(X.exception_type=='2')])
        for i in a: on.setdefault(i,[]).append(n)
    tr=tr[tr.service_id.isin(on)].set_index('trip_id'); st=pd.read_csv(G+'stop_times.txt',usecols=['trip_id','arrival_time','departure_time','stop_id','stop_sequence'],dtype={'trip_id':str,'stop_id':str}); st=st[st.trip_id.isin(tr.index)]
    sec=lambda c:c.str.slice(0,-6).astype(int)*3600+c.str.slice(-5,-3).astype(int)*60+c.str.slice(-2).astype(int)
    st['a']=sec(st.arrival_time.str.strip()); st['d']=sec(st.departure_time.str.strip()); st=st.sort_values(['trip_id','stop_sequence']); g=st.groupby('trip_id',sort=False); tr=tr.loc[g.size().index]; tr['seq']=g.stop_id.agg(','.join); tr['a']=g.a.agg(np.array); tr['dd']=g.d.agg(np.array)
    sp=pd.read_csv(G+'stops.txt',dtype=str).set_index('stop_id'); sxy=dict(zip(sp.index,planim.model(sp[['stop_lon','stop_lat']].astype(float).values))); sh=pd.read_csv(G+'shapes.txt').sort_values(['shape_id','shape_pt_sequence']); SH={k:planim.model(v[['shape_pt_lon','shape_pt_lat']].values) for k,v in sh.groupby('shape_id') if k in set(tr.shape_id)}; P={}
    for k,C_ in SH.items():
        C_=C_[np.r_[True,np.hypot(*np.diff(C_,axis=0).T)>.3]]
        if len(C_)<2: continue
        L=shapely.LineString(C_); n=max(3,int(L.length/9)); Q=shapely.get_coordinates(shapely.line_interpolate_point(L,np.linspace(0,L.length,n))); h=np.gradient(Q,axis=0); h/=np.maximum(np.hypot(*h.T),1e-6)[:,None]; r=np.c_[h[:,1],-h[:,0]]; best=np.zeros(n); done=np.zeros(n,bool)
        for o in (3.4,2.4,1.4,0.,-1.5,5.,-3.):
            q=np.flatnonzero(~done)
            if not len(q): break
            i=np.unique(RT.query(shapely.points(Q[q]+r[q]*(o+(1.2 if o>0 else 0))),predicate='within')[0]); best[q[i]]=o; done[q[i]]=True
        best[~done]=2.
        from scipy.ndimage import median_filter,uniform_filter1d
        best=uniform_filter1d(median_filter(best,7),5); W=Q+r*best[:,None]; W,_=flatbush.drive(Q,W); hz,dk,kd=RD.z(W,L.length/n,done); js.append(np.abs(np.diff(hz)).max()); hz=uniform_filter1d(hz,3,mode='nearest'); F=np.c_[W,hz*2]; t_=thin(F,.7); t_|=np.r_[False,kd[1:]!=kd[:-1]]|np.r_[kd[1:]!=kd[:-1],False]; F=F[t_]; F[:,2]/=2; P[k]=(F,done.mean(),dk.mean(),kd[t_])
    miss=0
    for (r,s,q),v in tr.groupby(['route_id','shape_id','seq'],sort=False):
        if s not in P: miss+=len(v); continue
        F=P[s][0]; stops=q.split(','); sd=np.zeros(len(stops)); cur=0.
        # stops in order along the path, so a loop or an out-and-back doesn't jump
        F2=F[:,:2]; cl=np.r_[0,np.cumsum(np.hypot(*np.diff(F2,axis=0).T))]
        for i,x in enumerate(stops):
            c=sxy[x]; a,b=F2[:-1],F2[1:]; ab=b-a; l=np.maximum((ab**2).sum(1),1e-9); t=np.clip(((c-a)*ab).sum(1)/l,0,1); m=a+ab*t[:,None]; dd=np.hypot(*(c-m).T); al=cl[:-1]+t*np.sqrt(l); ok=al>=cur-1; dd=np.where(ok,dd,1e9); j=np.flatnonzero(dd<=dd.min()+12)[0]; j2=j+np.argmin(dd[j:j+6]); cur=max(cur,al[j2]); sd[i]=cur
        sd,kp=flatbush.stops(F2,cl,sd,stops)     # the center lanes' islands replaced the curb stops
        du=np.array([y[-1]-x[0] for x,y in zip(v.a,v.dd)]); A=np.stack([(x-x[0])/max(y[-1]-x[0],1) for x,y in zip(v.a,v.dd)]).mean(0); B=np.stack([(y-x[0])/max(y[-1]-x[0],1) for x,y in zip(v.a,v.dd)]).mean(0); er=np.concatenate([np.abs(x-x[0]-A*d) for x,d in zip(v.a,du)]); S_=[];D_=[];K_=[]
        for sv,x,d in zip(v.service_id,v.a,du):
            for n in on[sv]: S_.append(x[0]);D_.append(d);K_.append(n)
        out.append(dict(r=r,dir=int(v.direction_id.iloc[0]),head=v.trip_headsign.mode().iloc[0],F=F,k=P[s][3],sh=s,sd=sd[kp],stops=[sp.stop_name[x] for x,k_ in zip(stops,kp) if k_],prof=np.array([A,B])[:,kp],start=np.array(S_),dur=np.array(D_),svc=np.array(K_),err=er))
    return z,out,R[['route_id','route_short_name','route_long_name','route_color']],miss,np.mean([p[1] for p in P.values()]),len(P),np.percentile(js,[50,95,100]).round(1),np.mean([p[2] for p in P.values()])
if __name__=='__main__':
    t=time.time(); O=[];RR=[]
    with Pool(6) as p:
        for z,o,R,m,f,n,jp,dk in p.imap_unordered(feed,sorted(FE,key=lambda z:z!='b')): O+=o; RR.append(R); print(z,'patterns',len(o),'shapes',n,'trips lost',m,'inside roadway %.3f'%f,'biggest jump m',jp,'on a deck %.3f'%dk,round(time.time()-t),flush=True)
    R=pd.concat(RR).drop_duplicates('route_id').reset_index(drop=True); s=np.concatenate([o['svc'] for o in O]); print('trips',{k:int((s==k).sum()) for k in ('Weekday','Saturday','Sunday')},'timetable rounding s',np.percentile(np.concatenate([o['err'] for o in O]),[50,90,99]).round(),'vertices',sum(len(o['F']) for o in {o['sh']:o for o in O}.values())); 
    a=np.concatenate([o['start'][o['svc']=='Weekday'] for o in O]); b=a+np.concatenate([o['dur'][o['svc']=='Weekday'] for o in O]); print('weekday buses running at',{h:int(((a<=h*3600)&(b>h*3600)).sum()) for h in(3,5,8,12,15,17,20,23)}); pickle.dump(dict(out=O,routes=R),open('work/buses.pkl','wb'))
