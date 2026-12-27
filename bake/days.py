"""Picks an ordinary Weekday, Saturday and Sunday from a timetable: the first ones after today whose number of trips is typical, so a holiday schedule is never taken for a normal day. pick(folder) returns {'Weekday':'yyyymmdd',...}."""
import os,functools,collections,json,sys
import pandas as pd
DOW=['monday','tuesday','wednesday','thursday','friday','saturday','sunday']
@functools.lru_cache(None)
def pick(G,ahead=42):
    rd=lambda f:pd.read_csv(G+f,dtype=str,encoding='utf-8-sig').apply(lambda c:c.str.strip()) if os.path.exists(G+f) else None
    C,X,T=rd('calendar.txt'),rd('calendar_dates.txt'),rd('trips.txt'); n=T.service_id.value_counts(); today=pd.Timestamp.now().normalize()
    ends=[c for c in ((C.end_date.max() if C is not None and len(C) else None),(X.date.max() if X is not None and len(X) else None)) if c]; begin=today if pd.Timestamp(max(ends))>today+pd.Timedelta(days=8) else pd.Timestamp(max(ends))-pd.Timedelta(days=28)
    cnt={}
    for k in range(1,ahead+1):
        d=begin+pd.Timedelta(days=k); q=d.strftime('%Y%m%d'); on=set()
        if C is not None: on|=set(C.service_id[(C[DOW[d.weekday()]]=='1')&(C.start_date<=q)&(C.end_date>=q)])
        if X is not None: c=X[X.date==q]; on|=set(c.service_id[c.exception_type=='1']); on-=set(c.service_id[c.exception_type=='2'])
        cnt[q]=(d.weekday(),int(sum(n.get(s,0) for s in on)))
    out={}
    for name,w in (('Weekday',(1,2,3)),('Saturday',(5,)),('Sunday',(6,))):
        L=[(q,c) for q,(d,c) in cnt.items() if d in w and c]
        if not L: raise SystemExit(f'{G}: no {name} service in the timetable')
        m=collections.Counter(c for _,c in L).most_common(1)[0][0]; m=m if sum(c==m for _,c in L)>1 else sorted(c for _,c in L)[len(L)//2]
        out[name]=next(q for q,c in L if abs(c-m)<=.03*m)
    os.makedirs('work',exist_ok=True); p='work/days.json'; J=json.load(open(p)) if os.path.exists(p) else {}; J[G]=out; json.dump(J,open(p,'w'),indent=1); return out
if __name__=='__main__':
    for g in sys.argv[1:]: print(g,pick(g))
