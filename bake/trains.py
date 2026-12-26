"""Which track each train uses, and when. Routes and times from the MTA timetable; each route is matched to the MTA's own track centerlines: right-hand running,
locals on the outer tracks, expresses (trains that skip stations) on the inner ones. Writes site/sub.bin."""
import numpy as np, pandas as pd, pickle, sys, time, json, shapely, numba as nb, warnings, gzip
warnings.filterwarnings('ignore'); sys.path.insert(0,'bake'); import planim
from scipy.spatial import cKDTree
G='raw/subway/gtfs/'; ST=15.
@nb.njit(cache=True)
def viterbi(n0,cp,off,tgt,hz):
    """n0: candidate ranges per sample; cp piece, off lateral offset, tgt wanted offset"""
    N=len(n0)-1; M=n0[-1]; cost=np.full(M,1e9); prev=np.full(M,-1,np.int64)
    for k in range(N):
        for i in range(n0[k],n0[k+1]):
            e=min(abs(off[i]-tgt[k]),14.)*.35+abs(off[i])*.04+hz[i]*6
            if k==0 or n0[k]==n0[k-1]: cost[i]=e; continue
            b=1e9;w=-1
            for j in range(n0[k-1],n0[k]):
                c=cost[j]
                if cp[j]!=cp[i]: c+=1.2+max(0.,abs(off[j]-off[i])-1.3)*2.2
                if c<b: b=c;w=j
            cost[i]=b+e; prev[i]=w
    out=np.full(N,-1,np.int64); k=N-1
    while k>=0:
        if n0[k+1]>n0[k]:
            i=n0[k]+np.argmin(cost[n0[k]:n0[k+1]])
            while i>=0 and k>=0: out[k]=i; i=prev[i]; k-=1
        else: k-=1
    return out
@nb.njit(cache=True)
def thin(P,tol):
    n=len(P); keep=np.zeros(n,np.bool_); keep[0]=keep[n-1]=True; st=[(0,n-1)]
    while st:
        a,b=st.pop()
        if b-a<2: continue
        m=0.;w=-1; L=0.
        for c in range(3): L+=(P[b,c]-P[a,c])**2
        for i in range(a+1,b):
            t=0.
            for c in range(3): t+=(P[i,c]-P[a,c])*(P[b,c]-P[a,c])
            t=min(1.,max(0.,t/max(L,1e-9))); d=0.
            for c in range(3): d+=(P[i,c]-P[a,c]-t*(P[b,c]-P[a,c]))**2
            if d>m: m=d;w=i
        if m>tol*tol: keep[w]=True; st.append((a,w)); st.append((w,b))
    return keep
def main():
    t0=time.time(); T=pickle.load(open('work/tracks.pkl','rb')); P,own,z,kind=T['P'],T['own'],T['z'],T['kind']; d=np.gradient(P,axis=0); e=np.flatnonzero(own[1:]!=own[:-1]); d[e]=P[e]-P[e-1]; d[e+1]=P[np.minimum(e+2,len(P)-1)]-P[e+1]; d/=np.maximum(np.hypot(*d.T),1e-6)[:,None]; K=cKDTree(P)
    R=pd.read_csv(G+'routes.txt',dtype=str); tr=pd.read_csv(G+'trips.txt',dtype=str); st=pd.read_csv(G+'stop_times.txt',dtype={'trip_id':str,'stop_id':str}); sp=pd.read_csv(G+'stops.txt',dtype=str); sh=pd.read_csv(G+'shapes.txt'); sh=sh.sort_values(['shape_id','shape_pt_sequence'])
    sec=lambda s:s.str.split(':',expand=True).astype(int)@[3600,60,1]; st['a']=sec(st.arrival_time); st['d']=sec(st.departure_time); st=st.sort_values(['trip_id','stop_sequence']); sp=sp.set_index('stop_id'); sxy=planim.model(sp[['stop_lon','stop_lat']].astype(float).values); sxy=dict(zip(sp.index,sxy)); nm=sp.stop_name.to_dict()
    g=st.groupby('trip_id',sort=False); seq=g.stop_id.agg(','.join); a=g.a.agg(np.array); dd=g.d.agg(np.array); tr=tr.set_index('trip_id').loc[seq.index]; tr['seq']=seq; tr['a']=a; tr['dd']=dd; tr=tr[tr.shape_id.notna()]
    SH={k:planim.model(v[['shape_pt_lon','shape_pt_lat']].values) for k,v in sh.groupby('shape_id')}; pats=tr.groupby(['route_id','shape_id','seq'],sort=False); print('trips',len(tr),'patterns',pats.ngroups,'shapes',tr.shape_id.nunique(),round(time.time()-t0))
    lines={}   # stations each route family passes, to tell expresses from locals
    par=lambda s:s[:-1]; allst=np.array([k for k in sp.index if sp.location_type.get(k)=='1']); axy=np.array([sxy[k] for k in allst]); KS=cKDTree(axy)
    SJ={x['gtfs_stop_id']:x for x in json.load(open('raw/subway/stations.json'))}; line_of={k:(v['division'],v['line']) for k,v in SJ.items()}
    out=[]; use=np.zeros((len(P),len(R)),np.float32); res=[]; ri={r:i for i,r in enumerate(R.route_id)}
    for (r,s,q),v in pats:
        C=SH[s]; keep=np.r_[True,np.hypot(*np.diff(C,axis=0).T)>.5]; C=C[keep]; stops=q.split(','); L=shapely.LineString(C); n=max(3,int(L.length/ST)); ss=np.linspace(0,L.length,n); Q=shapely.get_coordinates(shapely.line_interpolate_point(L,ss)); h=np.gradient(Q,axis=0); h/=np.maximum(np.hypot(*h.T),1e-6)[:,None]
        # express where stations of the same line are passed without stopping
        myl={line_of.get(par(x)) for x in stops}; near=np.unique(np.concatenate(KS.query_ball_point(Q[::4],55)).astype(int)) if n else []; pos=[];skip=[]
        stopset={par(x) for x in stops}
        for k in near:
            c=allst[k]
            if line_of.get(c) in myl: pos.append(L.project(shapely.Point(axy[k]))); skip.append(c not in stopset)
        o=np.argsort(pos); pos=np.array(pos)[o] if len(o) else np.array([0.]); skip=np.array(skip)[o] if len(o) else np.array([False]); ex=skip.copy(); ex[1:]|=skip[:-1]; ex[:-1]|=skip[1:]; xp=ex[np.abs(ss[:,None]-pos[None]).argmin(1)] if len(pos) else np.zeros(n,bool)
        nbh=K.query_ball_point(Q,34); n0=[0];cp=[];of=[];hz=[];sm=[];tg=[]
        for k in range(n):
            i=np.array(nbh[k],int)
            if len(i):
                al=np.abs(d[i]@h[k]); i=i[al>.82]
            if len(i):
                D=P[i]-Q[k]; u=D@h[k]; w=D[:,0]*h[k,1]-D[:,1]*h[k,0]; oo=np.lexsort((np.abs(u),own[i])); f=np.r_[True,own[i][oo][1:]!=own[i][oo][:-1]]; j=oo[f]; j=j[np.abs(u[j])<9]
            else: j=[]
            if len(j):
                w_=w[j]; al_=np.abs(d[i[j]]@h[k]); s_=np.sort(w_); c0=np.abs(s_).argmin(); lo=hi=c0
                while lo>0 and s_[lo]-s_[lo-1]<7.5: lo-=1
                while hi<len(s_)-1 and s_[hi+1]-s_[hi]<7.5: hi+=1
                grp=s_[lo:hi+1]; mid=(grp[0]+grp[-1])/2; tg.append(grp[-1] if not xp[k] else (grp[grp>mid-1][0])); cp+=list(own[i[j]]);of+=list(w_);hz+=list(1-al_);sm+=list(i[j])
            else: tg.append(0.)
            n0.append(len(cp))
        n0=np.array(n0); cp=np.array(cp,np.int64); of=np.array(of,float); hz=np.array(hz,float); sm=np.array(sm,int); b=viterbi(n0,cp,of,np.array(tg),hz); ok=b>=0
        if not ok.any():
            print('no track near',r,s,len(v),'trips, nearest m',K.query(Q[::20])[0].round()[:8],n); continue
        X=Q.copy(); Z=np.full(n,np.nan); kd=np.zeros(n,int); X[ok]=Q[ok]+np.c_[h[ok,1],-h[ok,0]]*of[b[ok],None]; Z[ok]=z[sm[b[ok]]]; kd[ok]=kind[sm[b[ok]]]; res.append((np.abs(of[b[ok]]),(~ok).mean()))
        if (~ok).any(): I=np.arange(n); Z[~ok]=np.interp(I[~ok],I[ok],Z[ok]); fo=np.interp(I[~ok],I[ok],of[b[ok]]); X[~ok]=Q[~ok]+np.c_[h[~ok,1],-h[~ok,0]]*fo[:,None]; kd[~ok]=kd[ok][np.abs(I[~ok][:,None]-I[ok][None]).argmin(1)]
        np.add.at(use,(sm[b[ok]],ri[r]),len(v))
        # ease the steps between tracks
        W=X.copy(); Zz=Z.copy()
        for _ in range(3): W[1:-1]=.25*W[:-2]+.5*W[1:-1]+.25*W[2:]; Zz[1:-1]=.25*Zz[:-2]+.5*Zz[1:-1]+.25*Zz[2:]
        # run on past both terminals so a whole train fits
        ea=(W[0]-W[2]); ea/=max(np.hypot(*ea),1e-6); eb=(W[-1]-W[-3]); eb/=max(np.hypot(*eb),1e-6); F=np.vstack([np.r_[W[0]+ea*110,Zz[0]],np.c_[W,Zz],np.r_[W[-1]+eb*110,Zz[-1]]]); kd=np.r_[kd[0],kd,kd[-1]]
        k=thin(F,.22); k|=np.r_[False,kd[1:]!=kd[:-1]]|np.r_[kd[1:]!=kd[:-1],False]; F=F[k]; kd=kd[k]; LL=shapely.LineString(F[:,:2]); sd=np.array([LL.project(shapely.Point(sxy[x])) for x in stops]); sd=np.maximum.accumulate(sd)
        prof=np.array([np.stack([(x-x[0])/max(y[-1]-x[0],1) for x,y in zip(v.a,v.dd)]).mean(0),np.stack([(y-x[0])/max(y[-1]-x[0],1) for x,y in zip(v.a,v.dd)]).mean(0)]); err=np.concatenate([np.abs((x-x[0])-prof[0]*(y[-1]-x[0])) for x,y in zip(v.a,v.dd)])
        out.append(dict(r=ri[r],dir=int(v.direction_id.iloc[0]),head=v.trip_headsign.mode().iloc[0],F=F,k=kd,sd=sd,stops=stops,prof=prof,start=np.array([x[0] for x in v.a]),dur=np.array([y[-1]-x[0] for x,y in zip(v.a,v.dd)]),svc=v.service_id.values,err=err))
    e=np.concatenate([o['err'] for o in out]); off=np.concatenate([x[0] for x in res]); print('unmatched share %.4f'%np.mean([x[1] for x in res]),'track to route line, m',np.percentile(off,[50,90,99]).round(1),'timetable rounding s',np.percentile(e,[50,90,99]).round(),'vertices',sum(len(o['F']) for o in out),round(time.time()-t0))
    pickle.dump(dict(out=out,use=use,routes=R,names=nm,sxy=sxy),open('work/trains.pkl','wb'))
if __name__=='__main__': main()
