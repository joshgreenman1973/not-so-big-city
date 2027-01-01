"""Front doors, stoops and cornices -> site/fronts/. No citywide record says which buildings have them. In historic districts the landmarks file gives each building's style, which says a good deal:
an Italianate or Neo-Grec row house usually has a high stoop and a bracketed cornice. Elsewhere they're estimated from class, age, height and whether the building stands in a row. Run after tiles.py, shops.py and traffic.py."""
import sys; sys.path.insert(0,'bake'); import numpy as np,shapely as sh,pandas as pd,json,pickle,gzip,os,glob,time,collections
from multiprocessing import Pool
T0=time.time(); lap=lambda *a:print(f'{time.time()-T0:.0f}s',*a,flush=True)
def load():
    global A,G,br,ro,xyz,lo,gz,rh,rz,M
    A=pd.read_pickle('work/attrs.pkl'); C=np.load('work/city.npz'); br=C['br']; ro=np.r_[0,np.cumsum(C['rn'].astype(np.int64))]; xyz=C['xy']; lo=C['lo']; gz=C['gz']; rh=C['rh']; rz=C['rz']; M=pickle.load(open('work/city_mesh.pkl','rb')); G=np.load('work/fp_model.npy',allow_pickle=True)
def walls(S):
    F=[]; top=A.grz.values
    for o in S:
        R=[]; top0=(top[o] if np.isfinite(top[o]) else 0)*30.48
        if o in M or br[o]==br[o+1]:
            g=sh.make_valid(sh.from_wkb(G[o])) if G[o] is not None else None
            if g is None or g.is_empty: continue
            c=sh.get_coordinates(sh.get_exterior_ring(max(sh.get_parts(g),key=lambda q:q.area))); 
            if len(c)<4: continue
            c=c if sh.is_ccw(sh.linearrings(c)) else c[::-1]; R.append((c[:-1],np.ones(len(c)-1,bool),top0,True))
        else:
            for r in range(br[o],br[o+1]):
                X=xyz[ro[r]:ro[r+1]]/500.; l=lo[ro[r]:ro[r+1]]
                if len(X)>2: R.append((X,(l==-888888)|((l!=-999999)&(l<=gz[o]+2)),rz[r],(((X[:,0]*np.roll(X[:,1],-1)-np.roll(X[:,0],-1)*X[:,1]).sum())>0)!=bool(rh[r])))
        for X,low,tp,out in R:
            Y=np.roll(X,-1,0); d=Y-X; n=np.hypot(*d.T); run=None
            for v in range(len(X)):
                if low[v] and n[v]>1e-6:
                    if run is not None and run[2]==v and (d[v]@(run[1]-run[0]))/(n[v]*np.hypot(*(run[1]-run[0]))+1e-9)>.985: run=[run[0],Y[v],v+1]; continue
                    if run is not None and np.hypot(*(run[1]-run[0]))>3.3: F.append((o,*(np.r_[run[0],run[1]] if out else np.r_[run[1],run[0]]),tp))
                    run=[X[v],Y[v],v+1]
                elif not low[v]:
                    if run is not None and np.hypot(*(run[1]-run[0]))>3.3: F.append((o,*(np.r_[run[0],run[1]] if out else np.r_[run[1],run[0]]),tp))
                    run=None
            if run is not None and np.hypot(*(run[1]-run[0]))>3.3: F.append((o,*(np.r_[run[0],run[1]] if out else np.r_[run[1],run[0]]),tp))
    return np.array(F,float).reshape(-1,6)
def rays(job):
    a,z,own=job; ln=sh.linestrings(np.stack([a,z],1)); out=[]
    for tree,geo,o in ((RT,RB,None),(BT,GG,own)):
        i,j=tree.query(ln,predicate='intersects')
        if o is not None: q=o[i]!=j; i,j=i[q],j[q]
        d=sh.distance(sh.points(a[i]),sh.intersection(ln[i],geo[j])); r=np.full(len(a),np.inf); np.minimum.at(r,i,d); out.append(r)
    return out
def loadrays():
    global RT,RB,BT,GG
    k_,w_,f_,q_=pickle.load(open('work/pl_roadbed.pkl','rb')); RB=sh.make_valid(sh.from_wkb(w_)[np.isin(q_,[350000,350010])]); RT=sh.STRtree(RB); GG=sh.make_valid(sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True))); GG=np.where(sh.is_missing(GG),sh.Point(),GG); BT=sh.STRtree(GG)
DEM=np.load('work/dem4b.npy',mmap_mode='r')
def ground(p):
    u=np.clip(p[:,0]/4-.5,0,11998.9); v=np.clip(p[:,1]/4-.5,0,11998.9); i=u.astype(int); j=v.astype(int); a=u-i; c=v-j; Z=lambda r,s:DEM[r,s].astype(float)/100; return Z(j,i)*(1-a)*(1-c)+Z(j,i+1)*a*(1-c)+Z(j+1,i)*(1-a)*c+Z(j+1,i+1)*a*c
HIGH={'italianate':1.75,'neo-grec':1.7,'second empire':1.7,'romanesque':1.45,'queen anne':1.4,'greek revival':1.2,'gothic':1.3,'federal':.85,'renaissance':1.05,'colonial':.6,'georgian':.5,'beaux':.5,'classic':.8,'anglo-italianate':.45}
KNOWN={3019362:.5} # doors whose place along the wall someone has reported, as a share of its width: 160 Fifth Avenue, Brooklyn
if __name__=='__main__':
    load(); rng=np.random.default_rng(5); cl=[q if isinstance(q,str) else '' for q in A.cls]; c1=np.array([q[:1] for q in cl]); c2=np.array([q[:2] for q in cl]); fl=pd.to_numeric(A.floors,errors='coerce').fillna(0).values; yr=pd.to_numeric(A.year,errors='coerce').fillna(0).values; main=(A['main']==True).values; style=np.array([str(q).lower() if isinstance(q,str) else 'nan' for q in A['style']],object)
    S=np.flatnonzero(main&np.isin(c1,list('ABCDSRKHO'))); lap('buildings',len(S))
    with Pool(8,load) as p: F=np.concatenate(p.map(walls,np.array_split(S,160),chunksize=1))
    O=F[:,0].astype(int); a,b=F[:,1:3],F[:,3:5]; W=np.hypot(*(b-a).T); u=(b-a)/W[:,None]; no=np.c_[u[:,1],-u[:,0]]; m=(a+b)/2; lap('walls',len(F))
    from doors import door,C as RC
    cx=np.array([[*q] for q in np.c_[np.bincount(O,m[:,0]*W,len(A)),np.bincount(O,m[:,1]*W,len(A))]/np.maximum(np.bincount(O,W,len(A)),1e-9)[:,None]]); d=np.full(len(A),-1); has=np.unique(O); d[has]=door(cx[has]); t=d[O]; v=RC[t]-m; near=np.hypot(*v.T); face=(t>=0)&((v*no).sum(1)>.5*near); lap('facing a street',face.sum())
    I=np.flatnonzero(face); q=m[I]+no[I]*.3; J=np.array_split(np.arange(len(I)),64)
    with Pool(6,loadrays) as p: r=p.map(rays,[(q[j],q[j]+no[I][j]*40,O[I][j]) for j in J],chunksize=1)
    road=np.concatenate([x[0] for x in r]); wall=np.concatenate([x[1] for x in r]); ok=(road<wall)&np.isfinite(road); I=I[ok]; road=road[ok]; wall=wall[ok]; lap('open to it',len(I))
    # a building in a row touches another
    g=sh.make_valid(sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True))); g=np.where(sh.is_missing(g),sh.Point(),g); mi=np.flatnonzero(main); BT=sh.STRtree(g[mi]); i,j=BT.query(g[mi],predicate='dwithin',distance=.35); row=np.zeros(len(A),bool); row[mi[i[i!=j]]]=True; lap('in rows',row.sum())
    shop=collections.defaultdict(list); [shop[int(s[0])].append((s[1],s[2],s[3])) for s in pickle.load(open('work/shops.pkl','rb'))]
    byo=collections.defaultdict(list); [byo[O[k]].append((k,road[n])) for n,k in enumerate(I)]
    fac=np.load('work/facade.npy'); lime=(fac>15)&np.isin((fac.astype(int)-16)%60,np.arange(19,24)) # walls colored as pale stone
    D=[]; K=[]; Z=[]; cnt=collections.Counter()
    for o,L in byo.items():
        r0=min(x[1] for x in L); L=[x for x in L if x[1]<r0+7]; c,s,y,f=c1[o],style[o],yr[o],fl[o]; known=s!='nan'
        # cornices, on walls facing a street
        H=max(F[k,5] for k,_ in L)/100-ground(m[L[0][0]][None])[0]
        old=0<y<=1932 or known and any(w in s for w in ('ital','grec','empire','roman','anne','greek','renais','beaux','classic')); flat=o not in M
        if old and flat and 6.3<H<42 and (row[o] or c in 'CD' and f>=4) and not (c=='A' and c2[o] in ('A1','A2','A3','A0')) and (known or rng.random()<.87):
            br_=y<=1901 if not known else any(w in s for w in ('ital','grec','empire','anne','roman')); 
            for k,_ in L:
                if W[k]<60: K.append((*(m[k]+no[k]*.01),F[k,5]/100,np.arctan2(no[k][1],no[k][0]),W[k],(1.0 if br_ else .72)*(1.25 if f>=6 else 1),0 if br_ else 1,rng.integers(0,8))); cnt['cornice']+=1
        if c in 'KHO': continue
        N=[k for k,_ in L if not any(abs((np.array(q[:2])-m[k])@no[k])<1.6 and abs((np.array(q[:2])-m[k])@u[k])<W[k]/2+.5 for q in shop.get(o,()))]
        if not N or len(N)<len(L) and shop.get(o): cnt['shop at the street']+=1; continue
        small=c in 'ABS' or c2[o] in ('C0','C2','C3'); N.sort(key=lambda k:W[k] if small and W[k]>4.2 else -W[k] if not small else 99); k=N[0]; w=W[k]; rd=dict(L)[k]; H=F[k,5]/100-ground(m[k][None])[0]
        if H<2.9 or w<3.4: cnt['too low']+=1; continue
        big=not small and w>9
        if known: h=next((v for n,v in ((n,HIGH[n]) for n in ('anglo-italianate',*[z for z in HIGH if z!='anglo-italianate'])) if n in s),.5); h=min(h,.5) if big else h
        elif small and row[o] and 0<y<=1903 and f>=2: h=1.45 if f>=3 else 1.0
        elif small and row[o] and 0<y<=1922: h=.8
        elif small: h=.55 if y<1965 else .36
        else: h=.45 if 0<y<=1930 and c=='C' else .16
        h*=rng.uniform(.88,1.12); land=.95 if h>.7 else .75; run=1.4 if h>.7 else 1.75; room=min(rd-2.3,wall[np.searchsorted(I,k)]-1.2 if False else 99)
        if land+h*run>room: h=min(h,max(.16,(room-land)/run))
        if h>.4 and H-h<2.5: h=.18
        dw=1.65 if big else 1.0 if h<1 else 1.32; sw=dw+(.9 if h>.7 else .6)
        side=((int(m[k][0]//90)*7+int(m[k][1]//90)*13)%2); tt=.5 if w>9 or not row[o] and w>7 else (.24 if side else .76); tt=(.5/max(2,int(w/1.9+.5)) if side else 1-.5/max(2,int(w/1.9+.5))) if tt!=.5 and w<9 else tt; tt=KNOWN.get(int(pd.to_numeric(A['bin'].iat[o],errors='coerce') or 0) if pd.notna(A['bin'].iat[o]) else 0,tt); x=min(max(tt*w,sw/2+.12),w-sw/2-.12) if w>sw+.3 else w/2
        p=a[k]+u[k]*x+no[k]*.02; col=1 if lime[o] or 'lime' in str(A.matname.iat[o]).lower() else 0 if known and ('brown' in str(A.matname.iat[o]).lower() or A['mat'].iat[o]==2) or 0<y<=1903 and small else 2 if small and y>1922 or not small else 3
        D.append((*p,np.arctan2(no[k][1],no[k][0]),h,dw,col,rng.integers(0,64),o)); late=any(w_ in s for w_ in ('roman','anne','renais','beaux','colonial','classic')) if known else y>=1890; Z.append((h>=.85 and small and bool(row[o]),late,k,rd)); cnt['stoop over 28 inches' if h>.7 else 'steps' if h>.25 else 'at the sidewalk']+=1; cnt['style on record']+=known
    D=np.array(D); K=np.array(K); lap(dict(cnt)); zd=ground(D[:,:2]+np.c_[np.cos(D[:,2]),np.sin(D[:,2])]*.8)
    # Brownstone stoops. They come out to the city's surveyed sidewalk where nine or ten ordinary steps can cover the distance. x runs along the wall.
    st=np.array([z[0] for z in Z]); X=np.zeros((len(D),8),int); j=np.flatnonzero(st); no_=np.c_[np.cos(D[j,2]),np.sin(D[j,2])]; u_=np.c_[-no_[:,1],no_[:,0]]; p=D[j,:2]
    k_,w_,f_,q_=pickle.load(open('work/pl_sidewalk.pkl','rb')); SW=sh.make_valid(sh.from_wkb(w_)); ln=sh.linestrings(np.stack([p+no_*.1,p+no_*20],1)); a_,b_=sh.STRtree(SW).query(ln,predicate='intersects'); s_=np.full(len(j),99.); np.minimum.at(s_,a_,sh.distance(sh.points(p[a_]),sh.intersection(ln[a_],SW[b_])))
    n_=np.maximum(1,np.floor(D[j,3]/.185+.5)); R_=np.clip(s_,.8+n_*.25,1.5+n_*.40); R_=np.minimum(R_,np.array([Z[i][3] for i in j])-1.6); s_=np.where(s_<12,s_,0)
    P_=[sh.get_coordinates(g[int(o)]) for o in D[j,7]]; lf=np.array([(p[i]-q)@u_[i] for i,q in enumerate(P_)],object); L_=np.array([v.max() for v in lf]); r_=np.array([-v.min() for v in lf])
    G0=ground(p+no_*.8); sx=(ground(p+no_*.8+u_*2)-ground(p+no_*.8-u_*2))/4; sy=(ground(p+no_*3.8)-G0)/3; kind=np.where((D[j,6]/64)<np.where([Z[i][1] for i in j],.55,.10),2,1)
    X[j]=np.c_[np.round(R_*20),np.round(s_*20),np.round(L_*20),np.round(r_*20),kind,np.round(sx*400)+128,np.round(sy*400)+128,np.zeros(len(j))].clip(0,255); lap('brownstone stoops',len(j),'reach the sidewalk',int((abs(R_-s_)<.06).sum()),'solid sides',int((kind==2).sum()))
    json.dump(dict(all=len(j),reach=int((abs(R_-s_)<.06).sum()),solid=int((kind==2).sum())),open('work/stoops.json','w')); os.makedirs('site/fronts',exist_ok=True); [os.remove(x) for x in glob.glob('site/fronts/*')]; TD=(D[:,:2]//500).astype(int)@[1000,1]; TK=(K[:,:2]//500).astype(int)@[1000,1]; OD=np.argsort(TD,kind='stable'); OK=np.argsort(TK,kind='stable'); TD=TD[OD]; TK=TK[OK]; tot=0; names=[]; i2=lambda v:np.round(v).clip(-32767,32767).astype('<i2')
    for k in np.unique(np.r_[TD,TK]):
        i=OD[np.searchsorted(TD,k):np.searchsorted(TD,k,'right')]; j=OK[np.searchsorted(TK,k):np.searchsorted(TK,k,'right')]; o=np.array([k//1000*500+250,k%1000*500+250]); d,q=D[i],K[j]
        raw=np.array([len(i),len(j)],'<u4').tobytes()+np.c_[i2((d[:,:2]-o)*100),i2(zd[i]*100),i2(d[:,2]*1e4)].tobytes()+np.c_[i2((q[:,:2]-o)*100),i2(q[:,2]*50),i2(q[:,3]*1e4)].tobytes()+np.c_[np.round(d[:,3]*100),np.round(d[:,4]*100),d[:,5],d[:,6]].astype('u1').tobytes()+np.c_[np.round(q[:,4]*4),np.round(q[:,5]*100),q[:,6],q[:,7]].astype('u1').tobytes()+(X[i].astype('u1').tobytes() if X[i,4].any() else b'')
        n=f'{k//1000}-{k%1000}'; names.append(n); z=gzip.compress(raw,9,mtime=0); tot+=len(z); open(f'site/fronts/{n}.bin','wb').write(z)
    json.dump(names,open('site/fronts/index.json','w'),separators=(',',':')); json.dump(dict(doors=len(D),cornices=len(K),buildings=len(set(D[:,7])),**{k.replace(' ','_'):int(v) for k,v in cnt.items()}),open('work/fronts.json','w')); lap(len(names),'squares',round(tot/1e6,1),'MB')
