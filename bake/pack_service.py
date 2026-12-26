"""site/sub.bin (tracks, stations, trains) and site/bus.bin (buses). Whole numbers, stored as differences in a variable-length code, then gzipped."""
import sys; sys.path.insert(0,'bake'); import numpy as np, pickle, json, tiles, shapely, planim, os, pandas as pd
from scipy.spatial import cKDTree
def vi(a,stride=1):
    a=np.asarray(np.round(a)).astype(np.int64).reshape(-1,stride); d=np.diff(a,axis=0,prepend=0).ravel(); z=(d<<1)^(d>>63); out=[]; z=z.astype(np.uint64); cols=[]; more=np.ones(len(z),bool); 
    for k in range(6): cols.append(((z&np.uint64(127)).astype(np.uint8)|np.where(z>=128,128,0).astype(np.uint8))); out.append(more.copy()); more=more&(z>=128); z=z>>np.uint64(7)
    C=np.stack(cols,1); M=np.stack(out,1); return C[M]
def raw(a): return vi_plain(np.asarray(a))
def vi_plain(a): # no differencing
    a=np.asarray(np.round(a)).astype(np.int64); return vi(np.cumsum(a))
SV={'Weekday':0,'Saturday':1,'Sunday':2}
def service(P,O,key,three,step):
    """paths once each, then patterns (which stops, how the running time is shared out), then trips"""
    paths={};pi=[]
    for o in O: paths.setdefault(key(o),(len(paths),o))
    F=[p[1]['F'][:,:3 if three else 2]*10 for p in sorted(paths.values(),key=lambda p:p[0])]; P.add('fn',vi_plain([len(f) for f in F])); P.add('fv',vi(np.concatenate(F),3 if three else 2))
    if three and 'k' in O[0]: P.add('fk',np.concatenate([p[1]['k'] for p in sorted(paths.values(),key=lambda p:p[0])]).astype(np.uint8))
    names={};hs={}; sn=[names.setdefault(s,len(names)) for o in O for s in o['stops']]; hd=[hs.setdefault(o['head'],len(hs)) for o in O]
    P.add('pp',vi_plain([paths[key(o)][0] for o in O])); P.add('pr',vi_plain([o['ri'] for o in O])); P.add('ph',vi_plain(hd)); P.add('pn',vi_plain([len(o['stops']) for o in O])); P.add('ps',vi(sn)); P.add('pd',vi(np.concatenate([o['sd']*10 for o in O]))); P.add('pa',vi(np.concatenate([o['prof'][0]*8000 for o in O]))); P.add('pb',vi_plain(np.concatenate([(o['prof'][1]-o['prof'][0])*8000 for o in O])))
    n=[];s=[];d=[];k=[]
    for o in O:
        sv=np.array([SV[x] for x in o['svc']]); q=np.lexsort((o['start'],sv)); n.append(len(q)); s.append(o['start'][q]/step); d.append(o['dur'][q]/step); k.append(sv[q])
    P.add('tn',vi_plain(n)); P.add('ts',vi(np.concatenate(s))); P.add('td',vi(np.concatenate(d))); P.add('tk',np.concatenate(k).astype(np.uint8)); return dict(stops=list(names),heads=list(hs),step=step)
def tidy(s):
    s=' '.join(w if w.lower() in('via','to','and') else w.title() if not any(c.isdigit() for c in w) else w.lower() if w[0].isdigit() else w for w in str(s).split()); return s.replace(' Sbs','').strip()
if __name__=='__main__':
    # --- subway
    D=pickle.load(open('work/trains.pkl','rb')); T=pickle.load(open('work/tracks.pkl','rb')); R=D['routes']; O=D['out']; sp=pd.read_csv('raw/subway/gtfs/stops.txt',dtype=str).set_index('stop_id'); P=tiles.Pack(); n=0
    for o in O: o['ri']=o['r']; o['stops']=[s[:-1] for s in o['stops']]
    m=service(P,O,lambda o:id(o),True,30)
    # tracks: thin polylines colored by the route that runs most trains there
    from trains import thin
    col=[c for c in R.route_color.fillna('7C858C')]; uc=sorted(set(col)); cu=np.array([uc.index(c) for c in col]); use=D['use']; g=np.zeros((len(use),len(uc)))
    for r in range(use.shape[1]): g[:,cu[r]]+=use[:,r]
    has=g.sum(1)>0; c=np.where(has,g.argmax(1),255); own=T['own']; X=np.c_[T['P'],T['z']]; cc=c.copy(); br=np.flatnonzero(np.r_[True,own[1:]!=own[:-1]]); en=np.r_[br[1:],len(own)]; TN=[];TV=[];TC=[];TK=[]; e=np.array([p.sum() for p in g])
    for a,b in zip(br,en):
        # a sample with no train between two that have one takes theirs
        s=cc[a:b]; w=np.flatnonzero(s!=255)
        if len(w)>1 and len(w)>.3*(b-a): i=np.arange(b-a); s=s[w][np.abs(i[:,None]-w[None]).argmin(1)]; cc[a:b]=s
        p=X[a:b]; k=T['kind'][a:b]; f=thin(p.astype(float),.3); ch=np.r_[False,(s[1:]!=s[:-1])|(k[1:]!=k[:-1])]; f|=ch; f|=np.r_[ch[1:],False]; TN.append(f.sum());TV.append(p[f]*10);TC.append(s[f]);TK.append(k[f])
    P.add('kn',vi_plain(TN)); P.add('kv',vi(np.concatenate(TV),3)); P.add('kc',np.concatenate(TC).astype(np.uint8)); P.add('kk',np.concatenate(TK).astype(np.uint8))
    # stations: the MTA's outline of each, at rail height
    S=json.load(open('raw/subway/stations.json')); E=json.load(open('raw/subway/env.json')); EV=[];EN=[];ET=[]; K=cKDTree(T['P']); sc=np.array([planim.model(np.array([[float(x['gtfs_longitude']),float(x['gtfs_latitude'])]]))[0] for x in S]); env=[]
    for x in E:
        if not str(x.get('agency')).startswith('NYCT'): continue
        for q in shapely.get_parts(shapely.geometry.shape(x['shape'] if isinstance(x['shape'],dict) else eval(x['shape']))): env.append((shapely.transform(q,planim.model),x['station_name']))
    ET_=shapely.STRtree([q for q,_ in env]); deep={'110':173,'A05':140,'726':126,'Q03':105,'B06':89,'B08':100,'701':36,'723':71,'725':52,'L03':43,'A38':38}; st=[]; used=set()
    for x,c0 in zip(S,sc):
        d,i=K.query(c0); near=K.query_ball_point(c0,40); k=int(np.bincount(T['kind'][near]).argmax()) if near else int(T['kind'][i]); near=[j for j in near if T['kind'][j]==k] or [i]; z=float(np.median(T['z'][near])); gr=float(np.nanmedian(T['gr'][near])); st.append([x['stop_name'],round(float(c0[0]),1),round(float(c0[1]),1),round(z,1),round(gr,1),k,x['daytime_routes'],x['gtfs_stop_id'],x['structure'],deep.get(x['gtfs_stop_id'],0)])
        for j in ET_.query(shapely.Point(c0).buffer(12),predicate='intersects'):
            if j in used: continue
            used.add(j); p=np.asarray(shapely.simplify(env[j][0],.6).exterior.coords)[:-1]; EN.append(len(p)); EV.append(np.c_[p,np.full(len(p),z+1.1)]*10); ET.append(len(st)-1)
    P.add('en',vi_plain(EN)); P.add('ev',vi(np.concatenate(EV),3)); P.add('es',vi_plain(ET)); names=[[x[7],x[0]] for x in st]
    # cars: count and length in metres, standard formations
    A=15.67; L={**{r:[10,A] for r in '1 2 3 4 5 6 6X'.split()},'7':[11,A],'7X':[11,A],'GS':[6,A],**{r:[10,18.4] for r in 'A C E B D F FX N Q R W'.split()},**{r:[8,18.4] for r in 'J Z L M'.split()},'G':[5,18.4],'FS':[2,22.9],'H':[5,18.4],'SI':[5,18.4]}
    s_=P.out('site/sub.bin',**m,colors=uc,routes=[[r,c,n_,*L[r]] for r,c,n_ in zip(R.route_id,col,R.route_long_name)],stations=st,stopname={k:sp.stop_name[k] for k in m['stops']}); print('subway',s_//1000,'KB; stations',len(st),'outlines',len(EN),'track vertices',sum(TN),'km %.0f'%(sum(np.hypot(*np.diff(v[:,:2],axis=0).T).sum() for v in TV)/1e4),'with trains %.2f'%np.mean(np.concatenate(TC)!=255))
    # --- buses
    D=pickle.load(open('work/buses.pkl','rb')); R=D['routes']; ix={r:i for i,r in enumerate(R.route_id)}; P=tiles.Pack()
    for o in D['out']: o['ri']=ix[o['r']]; o['head']=tidy(o['head']); o['stops']=[tidy(s) for s in o['stops']]
    m=service(P,D['out'],lambda o:o['sh'],True,1); F={o['sh']:o['F'] for o in D['out']}; s_=P.out('site/bus.bin',**m,shapes=list(dict.fromkeys(o['sh'] for o in D['out'])),routes=[[a if isinstance(a,str) else b,tidy(c)] for b,a,c in zip(R.route_id,R.route_short_name,R.route_long_name)]); print('buses',s_//1000,'KB; path vertices',sum(map(len,F.values())),'patterns',len(D['out']))
