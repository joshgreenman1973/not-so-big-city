"""Six buildings stand under a bridge or a viaduct, and the survey read the deck above as part of the roof. Each comes down to the roof height the city lists, which fits under the deck.
Changes the near and distant map squares they are in. Run after reshape.py and far.py; running it again changes nothing."""
import sys; sys.path.insert(0,'bake'); import json,io,os,numpy as np,shapely as sh,shapes
from reshape import read,write
BINS={1089275:'under the Queensboro on Roosevelt Island',1090506:'under the Queensboro at East 59 Street',1045270:'under the Queensboro at East 59 Street',3022200:'124 9 Street, under the subway viaduct in Gowanus',1079607:'72 Henry Street, under the Manhattan Bridge',1081960:'75 East Broadway, under the Manhattan Bridge'}
T=500.; u=lambda S,k:np.asarray(S[k][0]).ravel().astype(int)&65535
def near(f,L):
    S,m=read(f); x0,y0=[(int(t)+.5)*T for t in os.path.basename(f)[:-4].split('-')]; nr=u(S,'nr'); rn=u(S,'rn'); rs=np.r_[0,np.cumsum(nr)]; vs=np.r_[0,np.cumsum(rn)]; rk=S['rk'][0]; rz=u(S,'rz'); v=S['v'][0]; lo=u(S,'lo'); pp=S['pp'][0].reshape(-1,6) if 'pp' in S else np.zeros((0,6),int); pk=np.r_[0,np.cumsum((rk&15)>0)]; k='mi' if 'mi' in S else 'mi2'; mi=(S[k][0].reshape(-1,2).astype(np.int64)) if k in S else np.zeros((0,2),int)
    if k=='mi': mi=mi&65535
    ms=np.r_[0,np.cumsum(mi[:,1])].astype(int); own=np.repeat(np.arange(len(nr)),nr); O=dict(nr=nr.copy(),rn=[],rk=[],rz=[],v=[],lo=[],pp=[])
    for j in range(len(nr)):
        if j not in L:
            for r in range(rs[j],rs[j+1]): O['rn'].append(rn[r]); O['rk'].append(rk[r]); O['rz'].append(rz[r]); O['v'].append(v[vs[r]:vs[r+1]]); O['lo'].append(lo[vs[r]:vs[r+1]]); O['pp'].append(pp[pk[r]:pk[r+1]])
            continue
        g,h=L[j]; z=int(round((h+S['gr'][0].ravel()[j]/20)*100)); n=0
        for p in sh.get_parts(g):
            p=sh.geometry.polygon.orient(p)
            for i,q in enumerate((p.exterior,*p.interiors)):
                X=np.round((np.asarray(q.coords)[:-1,:2]-[x0,y0])*50).astype(int); X=X[(X!=np.roll(X,-1,0)).any(1)]
                if len(X)>2: O['rn'].append(len(X)); O['rk'].append((16 if i else 0)|32); O['rz'].append(z); O['v'].append(X); O['lo'].append(np.zeros(len(X),int)); n+=1
        O['nr'][j]=n; S['src'][0][j]=1|(int(S['src'][0][j])&16); S['err'][0][j]=127
    c=lambda l,s:np.concatenate(l).reshape(-1,s) if l else np.zeros((0,s),int)
    S['nr']=(O['nr'],1); S['rn']=(np.array(O['rn']),1); S['rk']=(np.array(O['rk'],np.uint8),0); S['rz']=(np.array(O['rz']),1); S['v']=(c(O['v'],2),2); S['lo']=(np.concatenate(O['lo']),1); p=c(O['pp'],6)
    if len(p): S['pp']=(p,6)
    else: S.pop('pp',None)
    if len(mi):
        w=~np.isin(mi[:,0],list(L)); t=np.repeat(w,mi[:,1]); a=mi[w]; S['mv']=(S['mv'][0].reshape(-1,3)[t],3)
        if 'mc' in S: S['mc']=(S['mc'][0][np.repeat(w,mi[:,1]//3)],0)
        if len(a): S[k]=(a,2) if k=='mi' else (a.astype(np.uint32),0)
        else: [S.pop(q,None) for q in ('mi','mi2','mv','mc')]
    write(f,S,m)
def far(B,cx,cy,L):
    S,m=read(io.BytesIO(B)); nr=u(S,'nr'); rn=u(S,'rn'); rs=np.r_[0,np.cumsum(nr)]; vs=np.r_[0,np.cumsum(rn)]; rz=u(S,'rz'); v=np.asarray(S['v'][0]).reshape(-1,2); n=0
    for g,h in L:
        for j in range(len(nr)):
            if nr[j]==0: continue
            q=v[vs[rs[j]]:vs[rs[j+1]]]/20+[cx,cy]
            if sh.contains_xy(sh.buffer(g,1.5),q[:,0],q[:,1]).mean()>.9 and np.ptp(q[:,0])>.6*(g.bounds[2]-g.bounds[0]):
                d=np.arange(rs[j],rs[j+1]); cap=int(round((h+1)*SC)); n+=int((rz[d]>cap).any()); rz[d]=np.minimum(rz[d],cap)
                if 'rl' in S: l=u(S,'rl'); l[d]=np.minimum(l[d],np.maximum(0,rz[d]-50)); S['rl']=(l,1)
    S['rz']=(rz,1); return S,m,n
SC=100
if __name__=='__main__':
    shapes.init(); A,fp=shapes.A,shapes.fp; bt=np.load('work/btile.npy'); b=A.bin.values.astype(int); J={}; F={}
    for q,w in BINS.items():
        i=int(np.flatnonzero(b==q)[0]); h=float(A.height_roof.values[i]*.3048); t=tuple(map(int,bt[i])); J.setdefault(t,[]).append((q,fp[i],h)); c=fp[i].centroid; F.setdefault((int(c.x//2000),int(c.y//2000)),[]).append((fp[i],h)); print(w,round(h,1))
    for t,l in J.items(): f=f'site/t/{t[0]}-{t[1]}.bin'; B=read(f)[0]['bin'][0].astype(int); near(f,{int(np.flatnonzero(B==q)[0]):(g,h) for q,g,h in l})
    M=json.load(open('site/manifest.json')); raw=open('site/city0.bin','rb').read(); O=0; o=[]; n=0
    for q in M['blocks']:
        B=raw[q[2]:q[2]+q[3]]
        if (q[0],q[1]) in F: S,m,k=far(B,q[0]*2000+1000,q[1]*2000+1000,F[q[0],q[1]]); n+=k; write('work/one.bin',S,m); B=open('work/one.bin','rb').read(); os.remove('work/one.bin')
        q[2]=O; q[3]=len(B); O+=len(B); o.append(B)
    open('site/city0.bin','wb').write(b''.join(o)); json.dump(M,open('site/manifest.json','w'),separators=(',',':')); print('distant copies lowered',n)
