"""Corrects heights that bake/heights.py finds out of line with the records. A height changes only when two independent records agree on the new one.
  sliver   a strip of a taller neighbor's roof had been counted as part of a low building; it comes down to the roof around it
  floats   the whole roof sat too high or low because the city's file gave the wrong ground level; the city's roof height and the laser scan agree on the right one
  sunk     a building newer than the ground survey, drawn below ground, comes up to the city's height
  added    a finished filing since 2016 added floors, and the tax-lot file now counts them
  filed    a finished filing, the tax-lot file's floor count and its floor area agree on something much taller than the city measured, usually partway through construction
  rebuilt  the city's own newer height and the tax-lot file's floor count agree on something much taller
Needs work/heights_before.pkl (heights.py's result from before any of these corrections), raw/taller (fetch_taller.py) and work/newer/fix.pkl. -> work/newer/heights.pkl, read by reshape.py"""
import sys; sys.path.insert(0,'bake')
import json,pickle,collections,numpy as np,pandas as pd,shapely as sh,shapes
from newer import flatS
FT=.3048; f=lambda s:pd.to_numeric(s,errors='coerce')
def added():
    n=pd.DataFrame(json.load(open('raw/taller/now.json'))); o=pd.DataFrame(json.load(open('raw/taller/old.json'))); n=n[n.job_filing_number.str.contains('-I1')]
    a=pd.DataFrame(dict(bin=f(n.bin),e=f(n.existing_height)*FT,h=f(n.proposed_height)*FT,ef=f(n.existing_stories),fl=f(n.proposed_no_of_stories),done=n.filing_status.isin(['LOC Issued','CO Issued']),date=n.signoff_date))
    b=pd.DataFrame(dict(bin=f(o.bin__),e=f(o.existing_height)*FT,h=f(o.proposed_height)*FT,ef=f(o.existingno_of_stories),fl=f(o.proposed_no_of_stories),done=o.job_status_descrp.eq('SIGNED OFF'),date=o.signoff_date))
    J=pd.concat([a,b]); J['date']=pd.to_datetime(J.date,errors='coerce',format='mixed'); J=J[J.done&(J.date>='2016-01-01')&(J.h>J.e+1.5)&(J.fl>J.ef)&(J.h/J.fl).between(2.4,5.5)]; return J.sort_values('date').drop_duplicates('bin',keep='last').set_index('bin')
def finished():
    "every finished filing with its height, new buildings included"
    G=lambda p:pd.DataFrame(json.load(open(p))); n=G('raw/newer/now.json'); n=n[n.job_type.eq('New Building')]; t=G('raw/taller/now.json'); o=G('raw/taller/old.json'); b=G('raw/newer/old.json'); b=b[b.job_type.eq('NB')]; R=[]
    for d in (n,t): R.append(pd.DataFrame(dict(bin=f(d.bin),h=f(d.proposed_height)*FT,fl=f(d.proposed_no_of_stories),done=d.filing_status.isin(['LOC Issued','CO Issued']),date=d.signoff_date)))
    for d in (o,b): R.append(pd.DataFrame(dict(bin=f(d.bin__),h=f(d.proposed_height)*FT,fl=f(d.proposed_no_of_stories),done=d.job_status_descrp.eq('SIGNED OFF'),date=d.signoff_date)))
    J=pd.concat(R); J['date']=pd.to_datetime(J.date,errors='coerce',format='mixed'); return J[J.done&(J.h/J.fl).between(2.4,5.5)&(J.date>='2014-06-01')]
def tiers(i,new):
    "a building's pieces as drawn now"
    o=new.get(i)
    if o and o.get('pick') and o.get('S'): return o['S'],o
    R,ba,gr,_=shapes.tiles.building(i); S=[]; n=0
    while n<len(R):
        e=n+1
        while e<len(R) and R[e]['hole']: e+=1
        g=sh.make_valid(sh.Polygon(R[n]['X'],[q['X'] for q in R[n+1:e]]))
        if g.geom_type=='Polygon': S.append(dict(g=g,z=float(R[n]['zz'].mean()),low=None,rings=[(q['X'],np.where(q['L']<0,-1e6,q['L']+ba)) for q in R[n:e]],T=None))
        n=e
    return S,None
def inset(g,a):
    lo,hi=0.,30.
    for _ in range(20): d=(lo+hi)/2; lo,hi=(d,hi) if g.buffer(-d,join_style=2).area>a else (lo,d)
    q=g.buffer(-lo,join_style=2); return max(sh.get_parts(q),key=lambda t:t.area) if not q.is_empty else g
def main():
    shapes.init(); fp,A=shapes.fp,shapes.A; T=sh.STRtree(fp); H=pd.read_pickle('work/heights_before.pkl'); q=pickle.load(open('work/newer/fix.pkl','rb')); mon=pickle.load(open('work/shapes/monuments.pkl','rb')); new=pickle.load(open('work/shapes/new.pkl','rb')); FIX={}; LOG=[]
    skip=set(q['fix'])|set(q['gone'])|set(mon)|set(q['attr'])|{987267}|set(shapes.tiles.M); H['bbl']=A.bbl.fillna(0).astype(np.int64).values
    P=pd.read_csv('raw/pluto.csv.gz',usecols=['bbl','numfloors','bldgarea','numbldgs']); P['bbl']=f(P.bbl); P=P.dropna(subset=['bbl']).drop_duplicates('bbl').set_index('bbl').reindex(H.bbl); H['pf'],H['pa'],H['nb']=P.numfloors.values,P.bldgarea.values/10.764,P.numbldgs.values
    H['lotmax']=H.groupby('bbl').drawn.transform('max'); H['lotarea']=H.groupby('bbl').area.transform('sum'); H.loc[H.bbl==0,'lotmax']=H.drawn
    for e in q['extra']:
        for i in T.query(e['g'].buffer(3),'intersects'): H.at[i,'lotmax']=max(H.at[i,'lotmax'],e['h'])
    ok=~H.index.isin(skip)&H.drawn.notna(); c=H.city.where(H.city>1.8); near=lambda a,b:(a-b).abs()<np.maximum(2.5,.12*b); tol=np.maximum(3,.2*c); Z=H.grade.values; absz=(H.grade+H.drawn).values
    def mapped(i,h):      # OpenStreetMap's pieces, where they reach about the same height
        try: q=shapes.frommap(i,float(Z[i]-H.at[i,'slope']-.25),float(Z[i]))
        except Exception: return None
        return q if q and q[2]>.35 and abs(q[4]/h-1)<.15 else None
    def put(i,how,S,h,pick,**k):
        if not S: return
        if how in('added','rebuilt','filed'):
            q=mapped(i,h)
            if q: S,h,pick=q[1],q[4],'mapnew'; k['est']=q[3]
        FIX[i]=dict(i=int(i),bin=int(A.bin[i]),how=how,pick=pick,S=S,h=float(h),was=float(H.drawn[i]),base=float(H.at[i,'grade']-H.at[i,'slope']-.25),grade=float(Z[i]),**k); LOG.append((how,H.addr[i],round(H.drawn[i],1),round(float(h),1),round(H.city[i],1),round(H.laser[i],1),H.pf[i],round(H.area[i]),int(i)))
    J=added(); M=H.join(J,on='bin',rsuffix='_f'); m=ok&M.h.notna()&(M.lotmax<M.h-2.5)&((M.pf>=M.fl_f-.6)|near(H.city,M.h))&(((M.mid-M.e).abs()<3.2)|(M.fl_f-M.ef>=5))&(M.pf<M.fl_f+3)
    for i in np.flatnonzero(m):
        r=M.loc[i]; old=float(r.mid); h=old+r.h-r.e; n=r.fl_f-r.ef; h=r.h if n>=5 else h; s=(r.pa-r.area*r.ef)/(n*r.area) if r.ef>0 and r.nb<=1 and r.pa>0 else np.nan
        if n<=2 and .25<s<.85: g=inset(fp[i],s*fp[i].area); S=flatS(fp[i].difference(g),old,Z[i])+flatS(g,h,Z[i])
        else: S=flatS(fp[i],h,Z[i])
        if S: put(i,'added',S,h,'filed',floors=float(n),est=1)
    X=finished(); g=(H.pa/(H.lotarea*H.pf)).between(.35,1.35)&(H.pf>=4)&(H.lotmax/H.pf<2.4)&(H.area>.5*H.lotarea)&ok&~H.index.isin(list(FIX)); X=X.merge(H.loc[g,['bin','pf','drawn','laser']].reset_index(names='i'),on='bin'); X=X[((X.fl-X.pf).abs()<=1.5)&(X.h>X.drawn+2.5)&((X.date>='2017-06-01')|~((X.laser-X.drawn).abs()<2.5))].sort_values('date').drop_duplicates('i',keep='last')
    for r in X.itertuples():
        i=int(r.i); e=H.pa[i]/(H.area[i]*r.pf)
        if e<.6: bf=2 if r.pf>4 else 1; g=inset(fp[i],np.clip((H.pa[i]-bf*H.area[i])/(r.pf-bf),.2*H.area[i],.9*H.area[i])); S=flatS(fp[i].difference(g),bf*r.h/r.fl,Z[i])+flatS(g,r.h,Z[i])
        else: S=flatS(fp[i],r.h,Z[i])
        put(i,'filed',S,r.h,'filed',est=1)
    step=(H.lotmax<.8*c)&(H.drawn<c-tol)&(H.pf>=8)&(c/H.pf).between(2.5,4.5)&(H.area>.8*H.lotarea)&(H.pa/(H.area*H.pf)).between(.2,.6)     # a tower on part of its lot, over an older building
    for i in np.flatnonzero(ok&~H.index.isin(list(FIX))&step):
        bf=max(1,H.mid[i]/3.8); a=np.clip((H.pa[i]-bf*H.area[i])/(H.pf[i]-bf),.15*H.area[i],.9*H.area[i]); g=inset(fp[i],a); put(i,'rebuilt',flatS(fp[i].difference(g),H.mid[i],Z[i])+flatS(g,c[i],Z[i]),c[i],'file',est=1)
    left=lambda:~H.index.isin(list(FIX))
    eff=H.pa/(H.lotarea*H.pf); m=ok&left()&(H.pf>=3)&eff.between(.6,1.35)&(H.drawn<c-tol)&(H.lotmax<.8*c)&(c/H.pf).between(2.5,5.2)&(H.drawn/H.pf<2.4)&(H.area>.5*H.lotarea)
    for i in np.flatnonzero(m): put(i,'rebuilt',flatS(fp[i],c[i],Z[i]),c[i],'file')
    L=H.laser.notna()&near(H.laser,c); odd=((c/H.pf)<2.65)&(H.mid/H.pf).between(2.8,4.3); per=(c/H.pf).between(2.3,7)&~(H.mid/H.pf).between(2.3,7)&(H.pf<=12); m=ok&left()&~odd&L&((H.mid>c+tol)&(H.laser<H.mid-2.5)|(H.drawn<c-tol)&(H.laser>H.drawn+2.5)) | ok&left()&(H.src==1)&H.laser.isna()&(H.city>1.8)&((H.mid-H.city).abs()>tol)&((H.grade-H.cityground).abs()>3)&((H.mid<1.5)|per)
    for i in np.flatnonzero(m): put(i,'floats',flatS(fp[i],H.city[i],Z[i]),H.city[i],'file')
    m=ok&left()&(H.src==1)&(H.drawn<1.5)&(H.city>2.5)&~((H.laser>3)&(H.laser<c-3))     # newer than the laser scan and sunk in ground the scan measured before it was built
    for i in np.flatnonzero(m): put(i,'sunk',flatS(fp[i],H.city[i],Z[i]),H.city[i],'file')
    m=ok&left()&(H.over>0)&(H.over<.25*H.area)&(H.drawn>c+np.maximum(6,.35*c))&~(H.laser>H.drawn-3)
    fl=H.fl.where(H.fl>0); cl=A.cls.fillna('').str[:1]; wild=(H.drawn/fl>5.5)&(fl<30)&(c/fl).between(2.3,6.5)&near(H.laser,c)&~cl.isin(['M','W','Y','T','U'])     # far taller than its floors allow, though the city, the laser and the floor count agree. Not churches, schools or utilities, which have steeples and masts
    for i in np.flatnonzero(m):
        S,o=tiers(i,new); lim=Z[i]+c[i]+max(5,.3*c[i]); over=lambda s:s.get('T') is not None and len(s['T']) and np.max(s['T'][...,2])>lim; hi=[s for s in S if s.get('g') is not None and s.get('z') is not None and s['z']>lim and not over(s)]; sl=[s for s in S if over(s)]; ks=[s for s in S if not any(s is t for t in hi+sl)]
        if not hi+sl or not ks: continue
        near_=len(T.query(fp[i],'dwithin',40)) and max((absz[k] for k in T.query(fp[i],'dwithin',40) if k!=i),default=0); tall=H.city[i]>0 and H.drawn[i]>2.5*c[i] and near_>Z[i]+.85*H.drawn[i] and near(H.laser,c)[i]
        if sl and not(wild[i] or tall): continue
        bad=list(hi) if wild[i] or tall else []
        for s in ([] if bad else hi):
            nb=[k for k in T.query(s['g'],'dwithin',1.5) if k!=i and absz[k]>s['z']-3 and H.city[k]>.7*(s['z']-Z[k])]
            if nb: bad.append(s)
        if not bad+sl: continue
        good=[s for s in S if not any(s is t for t in bad+sl)]; w=[(s['z'],s['g'].area) for s in ks if s.get('z') is not None and s['g'] is not None]
        if not w: continue
        w.sort(); a=np.cumsum([x[1] for x in w]); zz=w[int(np.searchsorted(a,a[-1]/2))][0]; S2=good+[{**s,'T':np.concatenate([s['T'][...,:2],np.minimum(s['T'][...,2:],zz)],-1),'z':None if s.get('z') is None else min(s['z'],zz)} for s in sl]+[t for s in bad for t in flatS(s['g'],zz-Z[i],Z[i])]; top=max(s['z'] for s in good if s.get('z') is not None)-Z[i]
        if H.pf[i]>=8 and top/H.pf[i]<2.2: continue     # the floor count says a tower belongs here
        put(i,'sliver',S2,top,'laser' if o and o.get('pick')=='laser' else 'file',keepsrc=True,laser=o.get('laser') if o else None)
    D=pd.DataFrame(LOG,columns=['how','addr','was','now','city','laser','floors','area','i']); D.to_csv('work/newer/heights.csv',index=False); pickle.dump(FIX,open('work/newer/heights.pkl','wb')); print(D.how.value_counts().to_dict())
    pd.set_option('display.width',200)
    for h in ('filed','added','rebuilt','floats','sliver'): d=D[D.how==h].assign(x=lambda t:(t.now-t.was).abs()).sort_values('x',ascending=False); print(h,d.x.describe().round(1).to_dict()); print(d.head(28).to_string(index=False))
if __name__=='__main__': main()
