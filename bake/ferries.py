"""NYC Ferry's and the Staten Island Ferry's timetables, same form as the buses. Boats keep to the published route lines at the water's surface."""
import sys; sys.path.insert(0,'bake'); import numpy as np, pandas as pd, tiles, planim, json, collections
from pack_service import service
O=[]; RT=[]; cnt=collections.Counter(); t2=lambda c:c.str.strip().str.split(':',expand=True).astype(int)@[3600,60,1]
def feed(G,days,trim=0):
    rd=lambda f:pd.read_csv(G+f,dtype=str,encoding='utf-8-sig'); C=rd('calendar.txt'); X=rd('calendar_dates.txt'); tr=rd('trips.txt'); R=rd('routes.txt'); base=len(RT); RT.extend([a,b] for a,b in zip(R.route_id,R.route_long_name))
    st=rd('stop_times.txt'); st['stop_sequence']=st.stop_sequence.astype(int); st['a']=t2(st.arrival_time); st['d']=t2(st.departure_time); st=st.sort_values(['trip_id','stop_sequence']); sp=rd('stops.txt').set_index('stop_id'); sxy=dict(zip(sp.index,planim.model(sp[['stop_lon','stop_lat']].astype(float).values)))
    sh=pd.read_csv(G+'shapes.txt',dtype={'shape_id':str},encoding='utf-8-sig').sort_values(['shape_id','shape_pt_sequence']); SH={k:planim.model(v[['shape_pt_lon','shape_pt_lat']].values) for k,v in sh.groupby('shape_id')}; on={}
    for n,d in zip(('Weekday','Saturday','Sunday'),days):
        w=pd.Timestamp(d).day_name().lower(); a=set(C.service_id[(C[w]=='1')&(C.start_date<=d)&(C.end_date>=d)])|set(X.service_id[(X.date==d)&(X.exception_type=='1')]); a-=set(X.service_id[(X.date==d)&(X.exception_type=='2')]); [on.setdefault(i,[]).append(n) for i in a]; print(G,n,d,sorted(a))
    tr=tr[tr.service_id.isin(on)].set_index('trip_id'); st=st[st.trip_id.isin(tr.index)]; g=st.groupby('trip_id',sort=False); tr=tr.loc[g.size().index]; tr['seq']=g.stop_id.agg(','.join); tr['a']=g.a.agg(np.array); tr['dd']=g.d.agg(np.array); ix={r:base+i for i,r in enumerate(R.route_id)}
    for (r,s,q),v in tr.groupby(['route_id','shape_id','seq'],sort=False):
        c=SH[s]; c=c[np.r_[True,np.hypot(*np.diff(c,axis=0).T)>1]]; stops=q.split(','); cl=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; sd=[]; cur=0.; off=[]
        for x in stops:
            a,b=c[:-1],c[1:]; ab=b-a; l=np.maximum((ab**2).sum(1),1e-9); t=np.clip(((sxy[x]-a)*ab).sum(1)/l,0,1); dd=np.hypot(*(sxy[x]-a-ab*t[:,None]).T); al=cl[:-1]+t*np.sqrt(l); dd=np.where(al>=cur-1,dd,1e9); j=np.argmin(dd); cur=max(cur,al[j]); sd.append(cur); off.append(dd[j])
        sd=np.clip(sd,trim,cl[-1]-trim); du=np.array([y[-1]-x[0] for x,y in zip(v.a,v.dd)]); A=np.stack([(x-x[0])/max(y[-1]-x[0],1) for x,y in zip(v.a,v.dd)]).mean(0); B=np.stack([(y-x[0])/max(y[-1]-x[0],1) for x,y in zip(v.a,v.dd)]).mean(0); S_=[]; D_=[]; K_=[]
        for sv,x,d in zip(v.service_id,v.a,du):
            for n in on[sv]: S_.append(x[0]); D_.append(d); K_.append(n); cnt[n]+=1
        h=v.trip_headsign.iloc[0]; O.append(dict(ri=ix[r],head=str(h) if isinstance(h,str) else sp.stop_name[stops[-1]],F=np.c_[c,np.zeros(len(c))],k=np.zeros(len(c),int),sh=s,sd=np.array(sd),stops=[sp.stop_name[x] for x in stops],prof=np.array([A,B]),start=np.array(S_),dur=np.array(D_),svc=np.array(K_)))
        if max(off)>150: print(r,s,'stop off line m',np.round(off))
feed('raw/ferry/e7cdaf/',('20261230','20261226','20261227')); feed('raw/ferry/si/',('20261209','20261212','20261213'),48.)
P=tiles.Pack(); m=service(P,O,lambda o:o['sh'],True,1); print('ferry patterns',len(O),dict(cnt),P.out('site/ferry.bin',**m,routes=RT)//1000,'KB'); json.dump(cnt,open('work/ferrycount.json','w'))
