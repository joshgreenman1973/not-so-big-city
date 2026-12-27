"""Long Island Rail Road, Metro-North, Amtrak, NJ Transit, PATH and AirTrain JFK trains: which track each uses, and when. Published timetables, matched to the tracks from tracks.py rail.
Only the part of a trip inside the city is kept. Writes work/rail.pkl, then site/rail.bin in the same form as site/sub.bin. AirTrain publishes how often it runs, not a timetable, so its departure times are made up."""
import numpy as np, pandas as pd, pickle, sys, time, json, shapely, warnings, os
warnings.filterwarnings('ignore'); sys.path.insert(0,'bake'); import planim, tiles
from trains import viterbi, thin
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from multiprocessing import Pool
DAY={'Weekday':'20270113','Saturday':'20270109','Sunday':'20270110'}; ST=15.
CITY=shapely.buffer(tiles.CITY,150); shapely.prepare(CITY)
sec=lambda s:s.str.split(':',expand=True).astype(int)@[3600,60,1]
class Line:
    """a route line with quick lookups along it"""
    def __init__(s,c): s.c=c; s.l=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; s.length=float(s.l[-1])
    def at(s,q): return np.c_[np.interp(q,s.l,s.c[:,0]),np.interp(q,s.l,s.c[:,1])]
def cap(s):
    s=str(s).strip(); s=s.title() if s.isupper() else s
    return s.replace('Ny Moynihan Train Hall At Penn Station','Penn Station').replace('New York Penn Station','Penn Station').replace('Moynihan Train Hall at Penn Station','Penn Station')
def feed(k):
    G=f'raw/rail/{k}/'; rd=lambda f:pd.read_csv(G+f+'.txt',dtype=str); tr=rd('trips'); R=rd('routes').set_index('route_id'); sv=[]
    if k=='airtrain': tr['day']='Weekday'; sv.append(tr)
    elif k=='path2':
        for d in DAY: x=tr[tr.service_id.str.contains(f'AllLines-{d}')].copy(); x['day']=d; sv.append(x)
    else:
        cal=rd('calendar') if os.path.exists(G+'calendar.txt') else None; cd=rd('calendar_dates') if os.path.exists(G+'calendar_dates.txt') else None
        for d,q in DAY.items():
            on=set()
            if cal is not None: w=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'][pd.Timestamp(q).weekday()]; on|=set(cal.service_id[(cal[w]=='1')&(cal.start_date<=q)&(cal.end_date>=q)])
            if cd is not None: c=cd[cd.date==q]; on|=set(c.service_id[c.exception_type=='1']); on-=set(c.service_id[c.exception_type=='2'])
            x=tr[tr.service_id.isin(on)].copy(); x['day']=d; sv.append(x)
    tr=pd.concat(sv); sh=pd.read_csv(G+'shapes.txt',dtype={'shape_id':str}).sort_values(['shape_id','shape_pt_sequence']); SH={a:planim.model(b[['shape_pt_lon','shape_pt_lat']].values) for a,b in sh.groupby('shape_id') if a in set(tr.shape_id.dropna())}
    SH={a:Line(c[np.r_[True,np.hypot(*np.diff(c,axis=0).T)>.5]]) for a,c in SH.items() if len(c)>1}; SH={a:l for a,l in SH.items() if CITY.contains(shapely.points(l.at(np.arange(0,l.length,50)))).sum()>8}; tr=tr[tr.shape_id.isin(SH)]
    st=rd('stop_times'); st=st[st.trip_id.isin(set(tr.trip_id))]; st=st[st.arrival_time.notna()]; st['a']=sec(st.arrival_time); st['d']=sec(st.departure_time); st['q']=st.stop_sequence.astype(int); st=st.sort_values(['trip_id','q']); g=st.groupby('trip_id',sort=False)
    s=rd('stops').set_index('stop_id'); xy=dict(zip(s.index,planim.model(s[['stop_lon','stop_lat']].astype(float).values))); T={t:(tuple(v.stop_id),v.a.values,v.d.values) for t,v in g}
    return tr,R,SH,T,xy,{i:cap(n) for i,n in s.stop_name.items()}
def order(L,X):
    """where along the line each stop is, never going backward"""
    s=np.linspace(0,L.length,max(3,int(L.length/(12 if L.length<2e5 else 60)))); Q=L.at(s); C=[]
    for x in X:
        d=np.hypot(*(Q-x).T); i=np.flatnonzero((d<=np.r_[1e9,d[:-1]])&(d<=np.r_[d[1:],1e9])&(d<d.min()+150)); C.append((s[i],d[i]))
    best=[C[0][1]]; back=[]
    for (a,_),(b,db) in zip(C,C[1:]):
        m=np.where(b[:,None]>=a[None]-1,best[-1][None],1e6); j=m.argmin(1); back.append(j); best.append(m[np.arange(len(b)),j]+db)
    k=int(best[-1].argmin()); out=[C[-1][0][k]]
    for j,(a,_) in zip(back[::-1],C[:-1][::-1]): k=j[k]; out.append(a[k])
    return np.maximum.accumulate(np.array(out[::-1]))
def init():
    global P,own,z,kind,d,K,FAM,NODE,EA,EB,EL
    T=pickle.load(open('work/rail_tracks.pkl','rb')); P,own,z,kind=T['P'],T['own'],T['z'],T['kind']; d=np.gradient(P,axis=0); e=np.flatnonzero(own[1:]!=own[:-1]); d[e]=P[e]-P[e-1]; d[e+1]=P[np.minimum(e+2,len(P)-1)]-P[e+1]; d/=np.maximum(np.hypot(*d.T),1e-6)[:,None]
    fam=np.array([n.split('|')[0] for n in T['names']])[own]; K={}; NODE=dict(rail=fam=='rail',any=(fam=='rail')|(fam=='yard')); EA,EB,EL=T['A'],T['B'],T['L']
    # where a track simply stops, carry it across to one that starts straight ahead within 100 m (the map has a hole in the Empire Connection). Past the city line, remember where the tracks run out
    global EDGE; g=np.bincount(np.r_[EA,EB],minlength=len(P)); e=np.flatnonzero((g==1)&(fam=='rail')); o=np.zeros(len(P),int); o[EA]=EB; o[EB]=np.where(g[EB]==1,EA,o[EB]); h=P[e]-P[o[e]]; h/=np.maximum(np.hypot(*h.T),1e-6)[:,None]; out=~shapely.contains(shapely.buffer(tiles.CITY,170),shapely.points(P[e])); EDGE=np.zeros(len(P),bool); EDGE[e[out]]=True
    pr=cKDTree(P[e]).query_pairs(100.,output_type='ndarray'); v=P[e[pr[:,1]]]-P[e[pr[:,0]]]; l=np.hypot(*v.T); v/=np.maximum(l,1e-6)[:,None]; m=((v*h[pr[:,0]]).sum(1)>.96)&((v*h[pr[:,1]]).sum(1)<-.96); EA,EB,EL=np.r_[EA,e[pr[m,0]]],np.r_[EB,e[pr[m,1]]],np.r_[EL,l[m]]; print('holes in the tracks bridged',int(m.sum())) if __name__=='__main__' else None
    for f in('rail','path','air'): i=np.flatnonzero(fam==f); K[f]=(cKDTree(P[i]),i)
    i=np.flatnonzero((fam=='rail')|(fam=='yard')); K['any']=(cKDTree(P[i]),i)   # the platforms at Long Island City are on yard tracks
def gpath(job):
    return gpath_(job) or gpath_(job,True)
def gpath_(job,loose=False):   # loose: the timetable's line strays or a switch isn't mapped, so allow a gentle crossing to another track, 50 to 130 m long, at a price
    """The railroads' tracks as a network: a train can only change tracks where two of them join. Finds the way through that stays near the timetable's line and on the wanted side."""
    key,L,a,b,fam,lane,R,top=job; R*=2; n=max(3,int((b-a)/ST)); ss=np.linspace(a,b,n); Q=L.at(ss)
    for _ in range(16): Q[1:-1]=.25*Q[:-2]+.5*Q[1:-1]+.25*Q[2:]   # the timetables' lines have small doglegs in them
    h=np.gradient(Q,axis=0); h/=np.maximum(np.hypot(*h.T),1e-6)[:,None]; q=cKDTree(Q); lo,hi=Q.min(0)-R,Q.max(0)+R
    c=np.flatnonzero(((P>lo)&(P<hi)).all(1)&NODE['any' if top else fam]); dd,k=q.query(P[c],distance_upper_bound=R); m=np.isfinite(dd); c,k=c[m],k[m]
    if len(c)<3: return None
    D=P[c]-Q[k]; u=(D*h[k]).sum(1); w=D[:,0]*h[k,1]-D[:,1]*h[k,0]; s=ss[k]+u; ok=np.abs((d[c]*h[k]).sum(1))>.75
    # the wanted track at each step along the line
    tg=np.zeros(n); o=np.lexsort((w,k)); kk,ww,oo=k[o],w[o],ok[o]; i0=np.searchsorted(kk,np.arange(n)); i1=np.searchsorted(kk,np.arange(n),'right')
    for j in range(n):
        v=np.concatenate([ww[i0[t]:i1[t]][oo[i0[t]:i1[t]]] for t in range(max(0,j-1),min(n,j+2))])
        if not len(v): continue
        v=np.sort(v); e=int(np.abs(v).argmin()); l=r=e
        while l>0 and v[l]-v[l-1]<GAP[fam]: l-=1
        while r<len(v)-1 and v[r+1]-v[r]<GAP[fam]: r+=1
        g=v[l:r+1]; mid=(g[0]+g[-1])/2; x=np.sort(g[g>mid-.8]); x=x[np.r_[True,np.diff(x)>1.5]]; tg[j]=x[int(round(lane*(len(x)-1)))]
    ix=np.full(len(P),-1); ix[c]=np.arange(len(c)); x,y=ix[EA],ix[EB]; m=(x>=0)&(y>=0); x,y,l=x[m],y[m],EL[m]; x,y,l=np.r_[x,y],np.r_[y,x],np.r_[l,l]; ds=s[y]-s[x]; m=(ds>.35*l)|((l<3.4)&(ds>-2.)&(own[c[x]]!=own[c[y]])); x,y,l=x[m],y[m],l[m]
    dw=np.abs(w[y]-tg[k[y]]); cost=l*(1+.012*np.abs(w[y])+.025*np.minimum(dw,20)+(.6*(kind[c[y]]==0) if top else 0))+3*np.abs(w[y]-w[x])+.01
    if loose:
        i,j=cKDTree(np.c_[s,w*4]).query_pairs(150.,output_type='ndarray').T; i,j=np.where(s[i]<s[j],i,j),np.where(s[i]<s[j],j,i); dw_=np.abs(w[j]-w[i]); f=(dw_>2.6)&(dw_<16)&(np.abs(s[j]-s[i]-np.maximum(50,8*dw_))<5)&(np.abs(z[c[i]]-z[c[j]])<1.2)&(np.abs((d[c[i]]*d[c[j]]).sum(1))>.985); i,j=i[f],j[f]
        x,y,cost=np.r_[x,i],np.r_[y,j],np.r_[cost,700.+40*dw_[f]+2*np.abs(w[j]-tg[k[j]])]
    e=np.flatnonzero(EDGE[c])   # a line that leaves the city and comes back: across the part with no tracks, straight from the last to the next
    if len(e):
        far=np.r_[0,np.cumsum(CITY.contains(shapely.points(Q)))]; i,j=np.meshgrid(e,e); i,j=i.ravel(),j.ravel(); q_=(s[j]>s[i]+150)&(far[k[j]]-far[np.minimum(k[i]+1,n)]<=2); i,j=i[q_],j[q_]; x,y,cost=np.r_[x,i],np.r_[y,j],np.r_[cost,1.3*(s[j]-s[i])+2*np.abs(w[j]-tg[k[j]])]
    N=len(c); s0,s1=s.min(),s.max(); st=np.flatnonzero((s<s0+500)&ok); en=np.flatnonzero((s>s1-500)&ok)
    if not len(st) or not len(en): return None
    G=csr_matrix((np.r_[cost,1+2*np.abs(w[st]-tg[k[st]])+1.5*(s[st]-s0),1+2*np.abs(w[en]-tg[k[en]])+1.5*(s1-s[en])],(np.r_[x,np.full(len(st),N),en],np.r_[y,st,np.full(len(en),N+1)])),shape=(N+2,N+2)); dist,pre=dijkstra(G,indices=N,return_predecessors=True)
    if not np.isfinite(dist[N+1]): return None
    r=[]; j=pre[N+1]
    while j!=N: r.append(j); j=pre[j]
    r=np.array(r[::-1]); ch=np.r_[True,np.diff(np.maximum.accumulate(s[r]))>.5]; r=r[ch]; return c[r],s[r],w[r],Q,ss,h
def path(job):
    got=gpath(job) if job[4]=='rail' else None
    if got is None: k_,v=vpath(job); return k_,v and dict(v,net=False)
    key,L,a,b,fam,lane,R,top=job; c,s,w,Q,ss,h=got; pre=ss<s[0]-ST; post=ss>s[-1]+ST; X=np.vstack([Q[pre]+np.c_[h[pre,1],-h[pre,0]]*w[0],P[c],Q[post]+np.c_[h[post,1],-h[post,0]]*w[-1]]); Z=np.r_[np.full(pre.sum(),z[c[0]]),z[c],np.full(post.sum(),z[c[-1]])]; kd=np.r_[np.full(pre.sum(),kind[c[0]]),kind[c],np.full(post.sum(),kind[c[-1]])]; s=np.r_[ss[pre],s,ss[post]]; inside=CITY.contains(shapely.points(X)); miss=float((inside.sum()-CITY.contains(shapely.points(P[c])).sum())/max(1,inside.sum())); kd=np.where(inside,kd,3)
    for _ in range(2): X[1:-1]=.25*X[:-2]+.5*X[1:-1]+.25*X[2:]
    l=np.r_[0,np.cumsum(np.hypot(*np.diff(X,axis=0).T))]; g=np.arange(0,l[-1],4.); zz=np.interp(g,l,Z); lo=zz.copy(); hi=zz.copy()
    for k in range(1,len(g)): lo[k]=min(lo[k],lo[k-1]+.16); hi[k]=max(hi[k],hi[k-1]-.16)
    for k in range(len(g)-2,-1,-1): lo[k]=min(lo[k],lo[k+1]+.16); hi[k]=max(hi[k],hi[k+1]-.16)
    Z=np.interp(l,g,(lo+hi)/2); ea=X[0]-X[min(2,len(X)-1)]; ea/=max(np.hypot(*ea),1e-6); eb=X[-1]-X[-min(3,len(X))]; eb/=max(np.hypot(*eb),1e-6)
    F=np.vstack([np.r_[X[0]+ea*140,Z[0]],np.c_[X,Z],np.r_[X[-1]+eb*140,Z[-1]]]); kk=np.r_[kd[0],kd,kd[-1]]; k=thin(F,.15); k|=np.r_[False,kk[1:]!=kk[:-1]]|np.r_[kk[1:]!=kk[:-1],False]; F_=F[k]; cl=np.r_[0,np.cumsum(np.hypot(*np.diff(F_[:,:2],axis=0).T))]; fix=np.interp(np.arange(len(F)),np.flatnonzero(k),cl); s=np.maximum.accumulate(s)
    return key,dict(F=F_,k=kk[k],s=s,at=fix[1:-1],miss=miss,off=np.abs(w),use=np.unique(c),net=True)
def vpath(job):
    """the clipped line, on real tracks. lane: 0 innermost to 1 outermost of the tracks on the right-hand side"""
    key,L,a,b,fam,lane,R,top=job; n=max(3,int((b-a)/ST)); ss=np.linspace(a,b,n); Q=L.at(ss); h=np.gradient(Q,axis=0); h/=np.maximum(np.hypot(*h.T),1e-6)[:,None]; T_,ix=K['any' if top else fam]; nbh=T_.query_ball_point(Q,R); n0=[0];cp=[];of=[];hz=[];sm=[];tg=[]; inside=CITY.contains(shapely.points(Q))
    for k in range(n):
        i=ix[np.array(nbh[k],int)] if len(nbh[k]) else np.array([],int)
        if len(i): i=i[np.abs(d[i]@h[k])>.82]
        if len(i):
            D=P[i]-Q[k]; u=D@h[k]; w=D[:,0]*h[k,1]-D[:,1]*h[k,0]; oo=np.lexsort((np.abs(u),own[i])); f=np.r_[True,own[i][oo][1:]!=own[i][oo][:-1]]; j=oo[f]; j=j[np.abs(u[j])<9]
        else: j=[]
        if len(j):
            w_=w[j]; s_=np.sort(w_); c0=np.abs(s_).argmin(); lo=hi=c0
            while lo>0 and s_[lo]-s_[lo-1]<GAP[fam]: lo-=1
            while hi<len(s_)-1 and s_[hi+1]-s_[hi]<GAP[fam]: hi+=1
            grp=s_[lo:hi+1]; mid=(grp[0]+grp[-1])/2; r=grp[grp>mid-.8]; tg.append(r[int(round(lane*(len(r)-1)))]); cp+=list(own[i[j]]);of+=list(w_);hz+=list(1-np.abs(d[i[j]]@h[k]));sm+=list(i[j])
        else: tg.append(0.)
        n0.append(len(cp))
    n0=np.array(n0); cp=np.array(cp,np.int64); of=np.array(of,float); hz=np.array(hz,float); sm=np.array(sm,int); hz+=.6*((kind[sm]==0) if top else 0); c=viterbi(n0,cp,of,np.array(tg),hz); ok=c>=0
    if ok.sum()<3: return key,None
    X=Q.copy(); Z=np.full(n,np.nan); kd=np.zeros(n,int); X[ok]=Q[ok]+np.c_[h[ok,1],-h[ok,0]]*of[c[ok],None]; Z[ok]=z[sm[c[ok]]]; kd[ok]=kind[sm[c[ok]]]; miss=float((~ok&inside).sum()/max(1,inside.sum()))
    if (~ok).any(): I=np.arange(n); Z[~ok]=np.interp(I[~ok],I[ok],Z[ok]); fo=np.interp(I[~ok],I[ok],of[c[ok]]); X[~ok]=Q[~ok]+np.c_[h[~ok,1],-h[~ok,0]]*fo[:,None]; kd[~ok]=kd[ok][np.abs(I[~ok][:,None]-I[ok][None]).argmin(1)]
    # ease the steps between tracks
    W=X.copy(); Zz=Z.copy()
    for _ in range(4): W[1:-1]=.25*W[:-2]+.5*W[1:-1]+.25*W[2:]
    for _ in range(12): Zz[1:-1]=.25*Zz[:-2]+.5*Zz[1:-1]+.25*Zz[2:]
    G=(.065 if fam=='air' else .04)*ST; lo=Zz.copy(); hi=Zz.copy()   # where a train changes to a track at another level, spread the climb out
    for k in range(1,n): lo[k]=min(lo[k],lo[k-1]+G); hi[k]=max(hi[k],hi[k-1]-G)
    for k in range(n-2,-1,-1): lo[k]=min(lo[k],lo[k+1]+G); hi[k]=max(hi[k],hi[k+1]-G)
    Zz=(lo+hi)/2; kd[~inside]=3; ea=W[0]-W[2]; ea/=max(np.hypot(*ea),1e-6); eb=W[-1]-W[-3]; eb/=max(np.hypot(*eb),1e-6); F=np.vstack([np.r_[W[0]+ea*140,Zz[0]],np.c_[W,Zz],np.r_[W[-1]+eb*140,Zz[-1]]]); kk=np.r_[kd[0],kd,kd[-1]]; k=thin(F,.22); k|=np.r_[False,kk[1:]!=kk[:-1]]|np.r_[kk[1:]!=kk[:-1],False]
    sl=np.r_[0,np.cumsum(np.hypot(*np.diff(np.vstack([W[0]+ea*140,W,W[-1]+eb*140]),axis=0).T))]   # length along the finished path at each sample
    F_=F[k]; cl=np.r_[0,np.cumsum(np.hypot(*np.diff(F_[:,:2],axis=0).T))]; fix=np.interp(np.flatnonzero(np.ones(len(F))),np.flatnonzero(k),cl)
    return key,dict(F=F_,k=kk[k],s=ss,at=fix[1:-1],miss=miss,off=np.abs(of[c[ok]]),use=np.unique(sm[c[ok]]))
AGENCY=dict(lirr=('Long Island Rail Road','rail',40),mnr=('Metro-North Railroad','rail',40),amtrak=('Amtrak','rail',70),njt=('NJ Transit','rail',60),path2=('PATH','path',60))
AIR={'160566':'Lefferts Boulevard','160567':'Howard Beach','160564':'Federal Circle','160565':'Jamaica','160558':'Terminal 5','160559':'Terminal 4','160562':'Terminal 8','160563':'Terminal 1','160560':'Terminal 7'}
LANES=(1.,.8,.6,.4,.2,0.); GAP=dict(rail=13.,path=7.5,air=15.)
def main():
    t0=time.time(); jobs={}; TR=[]; ROUTES=[]; ri={}; col=dict(amtrak='1A6CA8',path2=None)
    for k,(name,fam,R_) in AGENCY.items():
        tr,R,SH,T,xy,nm=feed(k); on={}; tn=0; clip={}
        for a,L in SH.items():
            s=np.linspace(0,L.length,max(3,int(L.length/25))); w=np.flatnonzero(CITY.contains(shapely.points(L.at(s)))); clip[a]=(s[max(w[0]-1,0)],s[min(w[-1]+1,len(s)-1)])
        memo={}
        for t in tr.itertuples():
            if t.trip_id not in T: continue
            q,a,b=T[t.trip_id]
            if len(q)<2: continue
            ck=(t.shape_id,q)
            if ck not in memo:   # PATH draws one line for both directions, so turn it around when the stops run the other way
                L=SH[t.shape_id]; X=np.array([xy[x] for x in (q[0],q[-1])]); e=[int(np.hypot(*(L.c-x).T).argmin()) for x in X]; back=e[0]>e[1]+3; L=Line(L.c[::-1]) if back else L; memo[ck]=(L,back,order(L,np.array([xy[x] for x in q])))
            L,back,s=memo[ck]; c0,c1=clip[t.shape_id]; c0,c1=(L.length-c1,L.length-c0) if back else (c0,c1); i=np.flatnonzero((s>=c0-60)&(s<=c1+60))
            # only the part in the city: the train comes in and goes out between two stops, at the average speed it keeps between them
            S=[];A=[];B=[];N=[]; tm=lambda x:float(np.interp(x,np.r_[np.c_[s,s+.01].ravel()],np.c_[a,b].ravel()))
            if c0>s[0]+60: S.append(c0);u=tm(c0);A.append(u);B.append(u);N.append(None)
            for j in i: S.append(s[j]);A.append(a[j]);B.append(b[j]);N.append(nm[q[j]])
            if c1<s[-1]-60: S.append(c1);u=tm(c1);A.append(u);B.append(u);N.append(None)
            if len(S)<2 or A[-1]-A[0]<30: continue
            S=np.array(S);A=np.array(A,float);B=np.array(B,float); r=R.loc[t.route_id]; col_=str(r.get('route_color')); long=str(r.get('route_long_name')); rk=(k,t.route_id)
            if rk not in ri: ri[rk]=len(ROUTES); ROUTES.append([k.replace('2',''),long,col.get(k) or (col_ if col_!='nan' else '7C858C'),name])
            top=bool({'Long Island City','Hunterspoint Avenue'}&set(N))   # these end at the surface, beside the mouths of the East River tunnels
            key=(k,t.shape_id+('<' if back else ''),round(S[0]),round(S[-1]))
            for lane in ((1.,) if fam=='path' else LANES): jobs.setdefault(key+(lane,),(key+(lane,),L,max(0,S[0]-.1),min(L.length,S[-1]+.1),fam,lane,R_,top))
            hs=t.trip_headsign if isinstance(getattr(t,'trip_headsign',None),str) else nm[q[-1]]
            TR.append(dict(key=key,r=ri[rk],S=S,A=A,B=B,N=N,head=cap(hs),day=t.day,first=nm[q[0]],last=nm[q[-1]],num=str(getattr(t,'trip_short_name','') or ''))); tn+=1
        print(name,'trips in the city',tn,pd.Series([x['day'] for x in TR if x['key'][0]==k]).value_counts().to_dict(),'shapes',len(SH),round(time.time()-t0),flush=True)
    # AirTrain JFK: route lines, stops and running times from an archived timetable. The airport says trains come every 5 to 15 minutes; here, every 10, and every 15 overnight
    tr,R,SH,T,xy,nm=feed('airtrain'); 
    for route,name in (('2877','All terminals'),('2878','Jamaica'),('2879','Howard Beach')):
        t=tr[tr.route_id==route].iloc[0]; q,a,b=T[t.trip_id]; L=SH[t.shape_id]; keep=[i for i,x in enumerate(q) if x!='160561']   # Terminal 2 has closed
        s=order(L,np.array([xy[x] for x in q]))[keep]; q=[q[i] for i in keep]; a=np.array(a,float)[keep]; b=np.array(b,float)[keep]; b[1:-1]+=25; ROUTES.append(['airtrain',name,'5B6B7A','AirTrain JFK']); key=('airtrain',route,0,round(s[-1]),1.); jobs[key]=(key,L,max(0,s[0]-.1),min(L.length,s[-1]+.1),'air',1.,45,False); nn=[AIR.get(x,nm[x]) for x in q]
        for d in DAY:
            if route=='2877': go=range(0,86400,int(b[-1]-a[0])//2)
            else: go=[x for x in range(300 if route=='2879' else 0,86400,300) if (x%900==(300 if route=='2879' else 0) if x<18000 else x%600==(300 if route=='2879' else 0))]
            for x in go: TR.append(dict(key=key,r=len(ROUTES)-1,S=s,A=a-a[0]+x,B=b-a[0]+x,N=nn,head=name,day=d,first=nn[0],last=nn[-1] if route=='2877' else 'the terminals and back',num=''))
    with Pool(8,init) as p: PA=dict(p.map(path,list(jobs.values()),chunksize=4))
    bad=[k for k,v in PA.items() if v is None]; print('paths',len(PA),'with no track',len(bad),bad[:5]); ms=np.array([v['miss'] for v in PA.values() if v]); of=np.concatenate([v['off'] for v in PA.values() if v]); print('share of path without a track: mean %.4f worst %.3f'%(ms.mean(),ms.max()),[k for k,v in PA.items() if v and v['miss']>.05][:8],'track to route line, m',np.percentile(of,[50,90,99]).round(1))
    print('railroad paths on the track network',sum(v['net'] for v in PA.values() if v),'matched point by point',sum(not v['net'] for v in PA.values() if v),sorted({k[:2] for k,v in PA.items() if v and not v['net'] and k[0] in('lirr','mnr','amtrak','njt')})[:12])
    # which of the tracks on its side each train takes isn't in the timetables. Give each one the outermost that no other train is standing at when it calls
    pos={k:(np.r_[0,np.cumsum(np.hypot(*np.diff(v['F'][:,:2],axis=0).T))],v) for k,v in PA.items() if v}; busy={}; clash=moved=0; TR.sort(key=lambda t:t['A'][0])
    for t in TR:
        if len(t['key'])>4: continue
        best=None
        for j,lane in enumerate(LANES):
            k=t['key']+(lane,)
            if k not in pos: continue
            cl,v=pos[k]; q=np.interp(np.interp(t['S'],v['s'],v['at']),cl,np.arange(len(cl))); X=np.c_[[np.interp(q,np.arange(len(cl)),v['F'][:,i]) for i in range(3)]].T; cells=[]; c=0
            for x,a,b,nn in zip(X,t['A'],t['B'],t['N']):
                if nn is None: continue
                g=(t['day'],round(x[0]/4),round(x[1]/4),round(x[2]/5)); cells.append((g,a-50,b+50))
                for dx in(-1,0,1):
                    for dy in(-1,0,1): c+=any(a-50<e and b+50>s_ for s_,e in busy.get((g[0],g[1]+dx,g[2]+dy,g[3]),()))
            if best is None or c<best[0]: best=(c,k,cells,j)
            if c==0: break
        clash+=best[0]>0; moved+=best[3]>0; t['key']=best[1]
        for g,a,b in best[2]: busy.setdefault(g,[]).append((a,b))
    print('trains moved to another track',moved,'still sharing one at a station',clash,'of',len(TR)); used={t['key'] for t in TR}; PA={k:v for k,v in PA.items() if k in used}; print('paths kept',len(PA))
    pickle.dump(dict(paths=PA,trips=[t for t in TR if PA[t['key']]],routes=ROUTES),open('work/rail.pkl','wb')); print(round(time.time()-t0),'s')
def tram():
    """The Roosevelt Island tram. The laser scan caught its cables and towers: rope heights are read from it every 5 m, and the stretch over the river that it missed is a parabola between the parts it caught."""
    e=[x for x in json.load(open('raw/rail/osm.json'))['elements'] if x.get('tags',{}).get('aerialway')=='cable_car'][0]; L=planim.model(np.array([[p['lon'],p['lat']] for p in e['geometry']])); A,B=L[0],L[-1]; T=float(np.hypot(*(B-A))); u=(B-A)/T; v=np.array([-u[1],u[0]]); H=np.load('work/tram_dsm.npy'); W=60; s0=30
    tw=[]; from dem_check import at
    for a,b,f in ((160,190,60),(478,512,84),(842,872,50)):
        m=np.nanmax(H[W-9:W+10,a+s0:b+s0],0); w=np.flatnonzero(m>f)+a; c=float(w.mean()); q=A+u*c; tw.append([round(float(q[0]),2),round(float(q[1]),2),round(float(at(q[:1],q[1:])[0]),2),round(float(np.nanpercentile(H[W-12:W+13,int(c)+s0-4:int(c)+s0+5],98)),2),round(c,1),len(w)])
    s=np.arange(0,T+.1,5); out=[]
    for lane in (-4.5,4.5):
        rows=[W+int(round(lane+o)) for o in(-2.5,-2,-1.5,1.5,2,2.5)]; g=np.interp(s,[-30,150,494,855,935],[47,65,87,57,22]); z=np.full(len(s),np.nan)
        for i,x in enumerate(s):
            q=H[sorted(set(rows)),max(0,int(x)+s0-3):int(x)+s0+4].ravel(); q=q[np.isfinite(q)&(np.abs(q-g[i])<9)]
            if len(q)>2: z[i]=np.median(q)
        # one smooth curve in each span between supports
        sup=[0]+[t[4] for t in tw]+[T]; Z=np.zeros(len(s))
        for a,b in zip(sup[:-1],sup[1:]):
            m=(s>=a)&(s<=b); k=m&np.isfinite(z)&(s>a+9)&(s<b-9); c=np.polyfit(s[k],z[k],2); r=z[k]-np.polyval(c,s[k]); k2=np.flatnonzero(k)[np.abs(r)<1.2]; c=np.polyfit(s[k2],z[k2],2) if len(k2)>4 else c; Z[m]=np.polyval(c,s[m]); print('tram span',round(a),round(b),'readings',int(k.sum()),'typical miss m',round(float(np.median(np.abs(r))),2))
        for _ in range(3): Z[1:-1]=.25*Z[:-2]+.5*Z[1:-1]+.25*Z[2:]
        out.append(Z)
    json.dump(dict(a=A.round(2).tolist(),u=u.round(6).tolist(),length=round(T,1),towers=tw,lanes=[-4.5,4.5],step=5,rope=[z.round(2).tolist() for z in out]),open('site/tram.json','w'),separators=(',',':')); print('towers',tw)
    return A,u,v,T,s,out
def pack():
    from pack_service import service, vi, vi_plain
    A,u,v,T,s,ropes=tram(); D=pickle.load(open('work/rail.pkl','rb')); K_=pickle.load(open('work/rail_tracks.pkl','rb')); PA=D['paths']; TR=D['trips']; RT=D['routes']; z,kind,own,P=K_['z'],K_['kind'],K_['own'],K_['P']; fam=np.array([n.split('|')[0] for n in K_['names']])
    # the tram: a cabin on each pair of cables, leaving opposite ends together. Every 7.5 minutes at rush hour and 15 otherwise, as the operator says; the minutes themselves are made up
    RT.append(['tram','Roosevelt Island Tramway','C8102E','Roosevelt Island Tramway']); ends=('Manhattan','Roosevelt Island')
    for lane,Z in zip((-4.5,4.5),ropes):
        for way in(0,1):
            q=s[s<=T-1]; q=np.r_[q[(q>=6)&(q<=T-6)]]; F=np.c_[A+np.outer(q,u)+lane*v,np.interp(q,s,Z)]; F=F[::-1] if way else F; key=('tram',lane,way); L=float(q[-1]-q[0]); PA[key]=dict(F=F,k=np.full(len(F),2),s=np.array([0,L]),at=np.array([0,L]))
            for d in DAY:
                go=[]; t=6*3600.
                while t<(26 if d!='Saturday' else 27)*3600: go.append(t); t+=450 if d=='Weekday' and (7*3600<=t<10*3600 or 15*3600<=t<20*3600) else 900
                go.append(t)
                for i,(a,b) in enumerate(zip(go[:-1],go[1:])):
                    if (i%2==0)==((lane>0)==(way==0)): TR.append(dict(key=key,r=len(RT)-1,S=np.array([0,L]),A=np.array([a,a+170]),B=np.array([a,b]),N=[ends[way],ends[1-way]],head=ends[1-way],day=d,first=ends[way],last=ends[1-way],num=''))
    G={}
    for t in TR:
        a,b=t['A']-t['A'][0],t['B']-t['A'][0]; dur=max(b[-1],1.); G.setdefault((t['key'],t['r'],tuple(t['N']),t['first'],t['last'],tuple(np.round(a/dur*4000)),tuple(np.round(b/dur*4000))),[]).append(t)
    O=[]
    for (k,r,N,f,l,_,_),v in G.items():
        p=PA[k]; t=v[0]; dur=np.array([max(x['B'][-1]-x['A'][0],1.) for x in v]); O.append(dict(key=k,F=p['F'],k=p['k'],ri=r,stops=['' if x is None else 'Grand Central Madison' if x=='Grand Central' and k[0]=='lirr' else x for x in N],head=f'{l}|{f}',sd=np.interp(t['S'],p['s'],p['at']),prof=np.array([(t['A']-t['A'][0])/dur[0],(t['B']-t['A'][0])/dur[0]]),start=np.array([x['A'][0] for x in v]),dur=dur,svc=[x['day'] for x in v]))
    Pk=tiles.Pack(); m=service(Pk,O,lambda o:o['key'],True,5)
    # tracks, colored by the railroad that runs most trains there
    fc=['lirr','mnr','amtrak','njt','path','airtrain','tram']; col=['0F61A9','A32A2E','5E8FB0','C77A2C','C9A227','6E8796','C8102E']; g=np.zeros((len(P),len(fc)))
    for t in TR:
        q=PA[t['key']].get('use')
        if q is not None: g[q,fc.index(RT[t['r']][0])]+=1
    has=g.sum(1)>0; c=np.where(has,g.argmax(1),255); X=np.c_[P,z]; br=np.flatnonzero(np.r_[True,own[1:]!=own[:-1]]); en=np.r_[br[1:],len(own)]; TN=[];TV=[];TC=[];TK=[]; inn=CITY.contains(shapely.points(P))
    for a,b in zip(br,en):
        q=c[a:b].copy(); w=np.flatnonzero(q!=255)
        if len(w)>1 and len(w)>.3*(b-a): i=np.arange(b-a); q=q[w][np.abs(i[:,None]-w[None]).argmin(1)]
        k=kind[a:b]; ok=inn[a:b]
        if ok.sum()<2: continue
        i0,i1=np.flatnonzero(ok)[[0,-1]]; q,k,x=q[i0:i1+1],k[i0:i1+1],X[a:b][i0:i1+1]
        if fam[own[a]]=='yard' and (k==0).all(): continue
        f=thin(x.astype(float),.2); ch=np.r_[False,(q[1:]!=q[:-1])|(k[1:]!=k[:-1])]; f|=ch; f|=np.r_[ch[1:],False]; TN.append(f.sum());TV.append(x[f]*10);TC.append(q[f]);TK.append(k[f])
    Pk.add('kn',vi_plain(TN)); Pk.add('kv',vi(np.concatenate(TV),3)); Pk.add('kc',np.concatenate(TC).astype(np.uint8)); Pk.add('kk',np.concatenate(TK).astype(np.uint8))
    # stations, from the stops trains make inside the city, and their platforms from OpenStreetMap
    NM=dict(lirr='LIRR',mnr='Metro-North',amtrak='Amtrak',njt='NJ Transit',path='PATH',airtrain='AirTrain',tram='Tram'); S={}; IN=shapely.buffer(tiles.CITY,20)
    for o in O:
        F=o['F']; cl=np.r_[0,np.cumsum(np.hypot(*np.diff(F[:,:2],axis=0).T))]
        for n,x in zip(o['stops'],o['sd']):
            if not n or n in('Hillside Facility','Highbridge Yard'): continue   # for employees
            q=[float(np.interp(x,cl,F[:,i])) for i in range(3)]; k=int(o['k'][np.searchsorted(cl,x,'right')-1]); n='Grand Central Madison' if n=='Grand Central' and RT[o['ri']][0]=='lirr' else n; a=NM[RT[o['ri']][0]]
            if k==3 or not IN.contains(shapely.Point(q[:2])): continue
            h=next((w for w in S.setdefault(n,[]) if np.hypot(w['p'][0][0]-q[0],w['p'][0][1]-q[1])<450),None)
            if h is None: h=dict(p=[],k=[],a=[]); S[n].append(h)
            h['p'].append(q); h['k'].append(k); h['a'].append(a)
    from dem_check import at; ST_=[]; 
    for n,L_ in S.items():
        for h in L_: q=np.median(np.array(h['p']),0); ST_.append([n,round(float(q[0]),1),round(float(q[1]),1),round(float(q[2]),1),round(float(np.nan_to_num(at(q[:1],q[1:2])[0])),1),int(np.bincount(h['k']).argmax()),' '.join(dict.fromkeys(a.replace(' ','_') for a in h['a'])),n,'',140 if n=='Grand Central Madison' else 0])
    KT=cKDTree(P); xy=np.array([x[1:3] for x in ST_]); EN=[];EV=[];ET=[];PF=[]
    for e in json.load(open('raw/rail/osm.json'))['elements']:
        if e['type']!='way' or e.get('tags',{}).get('railway')!='platform' or len(e['geometry'])<4: continue
        c=planim.model(np.array([[p['lon'],p['lat']] for p in e['geometry']])); 
        if np.hypot(*(c[0]-c[-1]))>.5: continue
        g_=shapely.make_valid(shapely.Polygon(c)); 
        if g_.geom_type!='Polygon' or g_.area<60: continue
        q=np.asarray(g_.exterior.coords); dd,i=KT.query(q); 
        if np.median(dd)>7 or not CITY.contains(shapely.Point(g_.centroid)): continue
        i=i[dd<7]; i=i[fam[own[i]]!='yard']; dst=np.hypot(*(xy-np.array(g_.centroid.coords[0])).T); j=int(dst.argmin())
        if len(i)<2 or dst[j]>330: continue
        k=int(np.bincount(kind[i]).argmax()); h=float(np.median(z[i])); p=np.asarray(shapely.simplify(g_,.25).exterior.coords)[:-1]
        if k==0: EN.append(len(p)); EV.append(np.c_[p,np.full(len(p),h+1.1)]*10); ET.append(j)
        else: PF.append([[round(float(a),1) for a in p.ravel()],round(h+1.22,2),j])
    Pk.add('en',vi_plain(EN)); Pk.add('ev',vi(np.concatenate(EV),3)); Pk.add('es',vi_plain(ET))
    cars={'lirr':[10,25.9],'mnr':[8,25.9],'amtrak':[8,26],'njt':[10,25.9],'path':[8,15.6],'airtrain':[2,17.6],'tram':[1,7]}; n=Pk.out('site/rail.bin',**m,colors=col,routes=[[r[0],r[2],r[1],*cars[r[0]],r[3]] for r in RT],stations=ST_)
    json.dump(PF,open('site/platforms.json','w'),separators=(',',':')); print('rail.bin',n//1000,'KB; patterns',len(O),'trips',sum(len(o['start']) for o in O),'stations',len(ST_),'platforms outdoors',len(PF),'underground',len(EN),'track vertices',sum(TN)); print([x[:7] for x in ST_][:80])
if __name__=='__main__': main() if sys.argv[1:]!=['pack'] else None; pack()
