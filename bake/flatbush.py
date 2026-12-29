"""Flatbush Avenue's center bus lanes between Livingston Street and Grand Army Plaza: which blocks have them, where the six boarding islands stand, and where buses drive and stop.
The blocks are the city's; islands are placed from the Department of Transportation's September 2025 plans, which show the block and side of each. Lengths, railings and shelters are estimated from the drawings.
traffic.py and buses.py read this. Run by itself (after traffic.py) it writes site/flatbush.bin, the islands and barriers.
bake/flatbush.json holds the avenue's line so the weekly timetable update can use it: `python bake/flatbush.py --line` makes that file again."""
import sys; sys.path.insert(0,'bake'); import os,json,gzip,numpy as np
IDS=[60534,60533,60532,60531,60530,60529,60528,60527,60526,60524,60523,60522,60521,60520,60519,60541,60542,60543,60544,60545,60546]
FIRST,WIDE=1.72,5.0      # the bus lane's middle, and the step out to the middle of the car lane beyond the island, in meters from the center line
IN,OUT=3.45,5.5          # an island's two edges
# (block, side: 1 buses toward Grand Army Plaza, -1 toward downtown; which end of the block it is near, or meters along it)
ISLANDS=[(60528,1,'end'),(60527,-1,74.),(60523,1,'end'),(60522,-1,'start'),(60541,-1,'start'),(60542,1,'end')]; LONG=34.
HERE=os.path.dirname(os.path.abspath(__file__))+'/flatbush.json'
def line(): return json.load(open(HERE))
def along(P):
    c=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; return c
def at(P,s):
    c=along(P); s=np.asarray(s,float); X=np.c_[np.interp(s,c,P[:,0]),np.interp(s,c,P[:,1])]; e=np.c_[np.interp(s+1.5,c,P[:,0])-np.interp(s-1.5,c,P[:,0]),np.interp(s+1.5,c,P[:,1])-np.interp(s-1.5,c,P[:,1])]; e/=np.maximum(np.hypot(*e.T),1e-6)[:,None]; return X,e
def spots():
    "each island: side, where it starts and ends along the avenue"
    D=line(); O=[]
    for i,side,where in ISLANDS:
        a,b,g0,g1=D['blocks'][str(i)]; a+=g0; b-=g1; L=min(LONG,b-a); s=a if where=='start' else b-L if where=='end' else D['blocks'][str(i)][0]+where-L/2; O.append((side,s,s+L,i))
    return O
def lanes(d):
    "traffic.py: a bus lane each way beside the center line, all day, on these blocks"
    import pandas as pd; k=np.isin(pd.to_numeric(d.physicalid).to_numpy(),IDS); d.loc[k,['busA','busB']]=3; d.loc[k,['curbA','curbB']]=False; d['mid_bus']=k; return k
def widths(d):
    "traffic.py: after the usual sharing out of the street. One bus lane and one car lane each way, no parking"
    k=d.mid_bus.to_numpy(bool); d.loc[k,'lanes']=2; d.loc[k,['busA','busB']]=3; d.loc[k,'nb']=1; d.loc[k,'w']=WIDE; d.loc[k,'first']=FIRST; d.loc[k,['parkR','parkL']]=False; h=d.half.to_numpy()[k]; d.loc[k,'mid']=0.; d.loc[k,'edgeR']=h-.3; d.loc[k,'edgeL']=h-.3; d.loc[k,'keep']=0.; d.loc[k,'room']=h-.3
def drive(Q,W):
    "buses.py: a path's points (as mapped, and as moved into the roadway) with those on this stretch of Flatbush brought to the middle"
    P=np.array(line()['p']); c=along(P); d=((Q[:,None]-P[None])**2).sum(2); k=np.clip(d.argmin(1),1,len(P)-2); near=np.sqrt(d.min(1))<16; h=np.gradient(Q,axis=0); h/=np.maximum(np.hypot(*h.T),1e-6)[:,None]; e=P[k+1]-P[k-1]; e/=np.hypot(*e.T)[:,None]; dot=(h*e).sum(1); on=near&(abs(dot)>.94)
    s=c[k]+((Q-P[k])*e).sum(1); on&=(s>2)&(s<c[-1]-2); n=np.convolve(on,np.ones(9),'same'); on&=n>=6
    if not on.any(): return W,on
    m=np.convolve(np.pad(on.astype(float),3,'edge'),np.ones(7)/7,'valid')*on; m=np.minimum(m*1.25,1); X,e=at(P,s); r=np.c_[e[:,1],-e[:,0]]*np.sign(dot)[:,None]; return W+(X+r*FIRST-W)*m[:,None],on
def stops(F2,cl,sd,names):
    "buses.py: stops on this stretch move to the island for their direction; each island takes the nearest one and the rest go, as the lanes were built with six islands in place of the curb stops"
    P=np.array(line()['p']); c=along(P); I=spots(); hit={}; drop=set(); sd=np.array(sd,float); X=np.c_[np.interp(sd,cl,F2[:,0]),np.interp(sd,cl,F2[:,1])]; Y=np.c_[np.interp(sd+3,cl,F2[:,0]),np.interp(sd+3,cl,F2[:,1])]-X
    for i,(x,v) in enumerate(zip(X,Y)):
        d=np.hypot(*(P-x).T); k=int(np.clip(d.argmin(),1,len(P)-2)); e=P[k+1]-P[k-1]; e=e/np.hypot(*e); g=v@e/max(np.hypot(*v),1e-6)
        if d.min()>6 or abs(g)<.9 or c[k]>c[-1]-115 or c[k]<4: continue
        side=1 if g>0 else -1; q=[(abs((a+b)/2-c[k]),j) for j,(w,a,b,_) in enumerate(I) if w==side]; z,j=min(q); drop.add(i)
        if z<150 and (j not in hit or z<hit[j][0]): hit[j]=(z,i)
    for j,(z,i) in hit.items():
        w,a,b,_=I[j]; x,_=at(P,[b-9 if w>0 else a+9]); p,e=x[0],_[0]; x=p+np.array([e[1],-e[0]])*w*FIRST; q=np.hypot(*(F2-x).T); ok=np.abs(cl-sd[i])<260; m=int(np.where(ok,q,1e9).argmin()); best=(1e9,sd[i])
        for t in (m-1,m):
            if 0<=t<len(F2)-1: ab=F2[t+1]-F2[t]; l=max(ab@ab,1e-9); u=np.clip((x-F2[t])@ab/l,0,1); best=min(best,(float(np.hypot(*(F2[t]+u*ab-x))),float(cl[t]+u*np.sqrt(l))))
        if best[0]<8: sd[i]=best[1]; drop.discard(i)
    keep=np.array([i not in drop for i in range(len(sd))]); keep[[0,-1]]=True; return np.maximum.accumulate(sd),keep
def make_line():
    import pandas as pd,shapely as sh; from traffic import load
    d,g=load('cscl'); pid=pd.to_numeric(d.physicalid).to_numpy(); P=[]; B={}; T=sh.STRtree(g); s=0.; X=[]
    for i in IDS:
        k=int(np.flatnonzero(pid==i)[0]); c=sh.get_coordinates(sh.segmentize(g[k],4.)); L=float(sh.length(g[k])); X.append(c[0]); B[i]=[s,s+L]; s+=L; P+=list(c if not P else c[1:])
    X.append(P[-1]); G=[]
    for p in X:     # half the width of whatever crosses there, and its crosswalk
        q=[k for k in T.query(sh.Point(p),'dwithin',distance=1.) if pid[k] not in IDS and d.trafdir.iat[k]!='NV' and d.streetwidth.iat[k]==d.streetwidth.iat[k]]; G.append(max([float(d.streetwidth.iat[k])*.3048/2/.85 for k in q]+[-4.])+6.2)
    json.dump(dict(p=[[round(float(v),2) for v in q] for q in P],blocks={str(i):[round(v,2) for v in (*B[i],G[n],G[n+1])] for n,i in enumerate(IDS)}),open(HERE,'w'),separators=(',',':')); print('line',round(s),'m',G)
def build():
    import solids as so; from dem_check import at as hm
    P=np.array(line()['p']); D=line(); T=[]; items=[]; CONC,YEL,IRON,RED,POST=(196,194,186),(224,190,60),(38,40,42),(168,60,48),(235,120,40); z=lambda X:np.nan_to_num(hm(X[:,0].copy(),X[:,1].copy()),nan=14.)
    def strip(side,a,b,u0,u1,h,col,step=4.,h0=-.3,taper=0.):
        s=np.linspace(a,b,max(2,int((b-a)/step)+1)); X,e=at(P,s); r=np.c_[e[:,1],-e[:,0]]*side; g=z(X); t=np.clip(np.minimum(s-a,b-s)/max(taper,1e-3),0,1) if taper else np.ones(len(s)); L,R=X+r*u0,X+r*u1; H=g+np.maximum(h*t,.03); lo=g+h0
        q=lambda A,za,B,zb:np.concatenate([so.quad([*A[i],za[i]],[*A[i+1],za[i+1]],[*B[i+1],zb[i+1]],[*B[i],zb[i]]) for i in range(len(s)-1)])
        W=[q(L,H,R,H),q(L,lo,L,H),q(R,lo,R,H)]; W+=[so.quad([*L[i],lo[i]],[*R[i],lo[i]],[*R[i],H[i]],[*L[i],H[i]]) for i in (0,-1)]; T.append((np.concatenate(W),col))
    I=spots()
    for side,a,b,_ in I:
        strip(side,a,b,IN,OUT,.2,CONC,taper=2.2); strip(side,a+2.3,b-2.3,IN,IN+.6,.215,YEL,h0=.1)
        s=np.arange(a+2.6,b-2.4,2.2); X,e=at(P,s); r=np.c_[e[:,1],-e[:,0]]*side; g=z(X)+.2; J=X+r*(OUT-.12)
        for p,h in zip(J,g): T.append((so.box(p,(1,0),.06,.06,h,h+1.02),IRON))
        for h_ in (.55,1.0):
            for i in range(len(s)-1): T.append((so.bar([*J[i],g[i]+h_],[*J[i+1],g[i+1]+h_],.05),IRON))
        L=b-a; ang=lambda e:float(np.arctan2(*(-e[::-1] if side>0 else e[::-1])))
        for f,t in ((.30,'shelter'),(.66,'shelter'),(.48,'bench'),(.84,'bench'),(.14,'bench')):
            x,e=at(P,[a+L*f]); r=np.array([e[0][1],-e[0][0]])*side; items.append((t,*(x[0]+r*(OUT-.62)),float(z(x)[0]+.2),float(np.arctan2(-r[1],-r[0]))))
        f=.94 if side>0 else .06; x,e=at(P,[a+L*f]); r=np.array([e[0][1],-e[0][0]])*side; p=x[0]+r*(IN+1.); h=float(z(x)[0])+.2; T.append((so.box(p,(1,0),.12,.12,h,h+3.1),IRON)); T.append((so.box(p,e[0],.75,.16,h+2.3,h+2.95),IRON))
    for i,(a,b,g0,g1) in D['blocks'].items():
        for side in (1,-1):
            R=[(a+g0,b-g1)]
            for w,p,q,_ in I:
                if w==side: R=[t for u,v in R for t in ((u,min(v,p-1.2)),(max(u,q+1.2),v)) if t[1]-t[0]>3]
            for u,v in R:
                strip(side,u,v,IN,IN+.32,.17,CONC,taper=.4); X,e=at(P,np.arange(u+.6,v,4.5)); r=np.c_[e[:,1],-e[:,0]]*side; h=z(X)
                for p,q in zip(X+r*(IN+.16),h): T.append((so.box(p,(1,0),.09,.09,q+.1,q+.95),POST))
    # packed like places.bin
    M=np.concatenate([t for t,_ in T]); C=np.concatenate([np.repeat([[*c,0]],len(t)*3,0) for t,c in T]).astype(np.uint8); parts=[]; body=b''; cell=(M.mean(1)//250).astype(int); C=C.reshape(-1,3,4)
    for k in np.unique(cell,axis=0):
        m=(cell==k).all(1); t=M[m]; o=t.reshape(-1,3); c=(o.min(0)+o.max(0))/2; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]; q=np.c_[np.round((o-[c[0],c[1],0])*50),np.zeros(len(o))].astype(np.int16); N=np.c_[np.repeat(n,3,0)*127,np.zeros(len(o))].astype(np.int8); body+=q.tobytes()+N.tobytes()+C[m].reshape(-1,4).tobytes()
        parts.append(dict(n=len(o),x=round(float(c[0]),2),y=round(float(c[1]),2),z=[round(float(o[:,2].min()),1),round(float(o[:,2].max()),1)],r=round(float(np.hypot(*(o[:,:2]-c[:2]).T).max()),1)))
        parts[-1]['x']=float(c[0]); parts[-1]['y']=float(c[1])
    h=json.dumps(dict(parts=parts,trees=[],items=[[q[0],*[round(float(v),2) for v in q[1:]]] for q in items],info={}),separators=(',',':')).encode(); h+=b' '*(-len(h)%4); open('site/flatbush.bin','wb').write(gzip.compress(np.uint32(len(h)).tobytes()+h+body,9,mtime=0)); print('triangles',len(M),'parts',len(parts),'items',len(items),'KB',os.path.getsize('site/flatbush.bin')//1024)
def patch(new):
    """Puts only this avenue's lanes from a fresh run of traffic.py (its site/roads copied to `new`) into the finished street files, which later steps have added to and whose street numbers other files use. Takes away the cars parked there"""
    P=np.array(line()['p']); rd=lambda f:json.loads(gzip.open(f).read()); n=g=0; near=lambda X,d:((X[:,None]-P[None])**2).sum(2).min(1)<d*d
    for f in sorted(os.listdir(new)):
        if not f.endswith('.bin'): continue
        x,y=map(int,f[:-4].split('_'))
        if not((abs(P-[x*2000+1000,y*2000+1000])<1100).all(1).any()): continue
        a,b=rd('site/roads/'+f),rd(f'{new}/{f}'); pts=lambda r:r[13+r[12]*6:]; B={json.dumps(pts(r)):r for r in b['paths'] if r[8]//100==3}
        for r in a['paths']:
            q=B.get(json.dumps(pts(r)))
            if q is not None and near(np.array(pts(r)).reshape(-1,3)[:,:2]*.1,3.).all(): r[3:12]=q[3:12]; n+=1
        c=np.array(a['curb']).reshape(-1,4); away=~near(c[:,:2]*.1,11.); g+=int((~away).sum()); a['curb']=c[away].ravel().tolist(); open('site/roads/'+f,'wb').write(gzip.compress(json.dumps(a,separators=(',',':')).encode(),6,mtime=0))
    print('street pieces',n,'parked cars taken away',g)
if __name__=='__main__': make_line() if '--line' in sys.argv else patch(sys.argv[2]) if '--patch' in sys.argv else build()
