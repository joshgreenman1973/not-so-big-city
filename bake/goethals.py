"""The second span of the Goethals Bridge was still being built when the laser flew in 2017, so its deck was read as water. It opened in 2018 beside its twin: give it the twin's height at the same distance along the crossing.
Changes work/decks.pkl and the near and distant map squares it runs through. Run once, before nj.py."""
import sys; sys.path.insert(0,'bake'); import pickle,numpy as np,json,io,os,tiles
from reshape import read,write
D=pickle.load(open('work/decks.pkl','rb')); ax=np.array([.834,-.551]); ax/=np.hypot(*ax)
tw=np.concatenate([q[0] for q in D[915][0][0]]); s=tw[:,:2]@ax; b=np.arange(s.min(),s.max()+20,20); X=[];Y=[]
for a in b:
    q=(s>=a)&(s<a+20)
    if q.any(): X.append(a+10); Y.append(np.median(tw[q,2]))
h=lambda xy:np.interp(np.asarray(xy)@ax,X,Y)
old={}
def fix(xy,z):
    z=np.asarray(z,float); n=h(xy); return np.where((z<n-1.5)&(n>9),n,z)
def fix1(i,fix):
    r=D[i]; out={}
    for l in r[0]: out[l]=[(np.c_[v[:,:2],fix(v[:,:2],v[:,2])],*q) for v,*q in r[0][l]]
    ox,oy,st,Z=r[2]; yy,xx=np.mgrid[:Z.shape[0],:Z.shape[1]]; Z=fix(np.stack([xx*st+ox,yy*st+oy],-1),Z).astype(np.float32); D[i]=(out,r[1],(ox,oy,st,Z)); return np.concatenate([q[0] for l in r[0] for q in r[0][l]])
rail=lambda xy,z:np.maximum(np.asarray(z,float),8.)   # the Arthur Kill lift bridge beside it: its lift span was read as water too, so the approach's height carries across
PART=[(fix1(911,fix),fix),(fix1(819,rail),rail)]; pickle.dump(D,open('work/decks.pkl','wb'))
allv=np.concatenate([a for a,_ in PART]); T=tiles.T
def patch(S,cx,cy,sc):
    v=np.array(S['sv'][0]).reshape(-1,3); xy=v[:,:2]/sc+[cx,cy]; from scipy.spatial import cKDTree; z=v[:,2]/100.; n=z
    for a,fx in PART: n=np.where(cKDTree(a[:,:2]).query(xy)[0]<.06,fx(xy,n),n)
    c=(np.abs(n-z)>.1).sum(); v[:,2]=np.round(n*100); S['sv']=(v,3); return int(c)
if __name__=='__main__':
    n=0
    for i,j in sorted({(int(x//T),int(y//T)) for x,y in allv[:,:2]}|{(int(x//T)+a,int(y//T)+e) for x,y in allv[:,:2] for a in (-1,0,1) for e in (-1,0,1)}):
        f=f'site/t/{i}-{j}.bin'
        if not os.path.exists(f): continue
        S,m=read(f)
        if 'sv' in S and (c:=patch(S,(i+.5)*T,(j+.5)*T,50)): write(f,S,m); n+=c
    M=json.load(open('site/manifest.json')); raw=open('site/city0.bin','rb').read(); O=0; o=[]; k=0
    for q in M['blocks']:
        B=raw[q[2]:q[2]+q[3]]
        if abs(q[0]*2000+1000-5700)<2200 and abs(q[1]*2000+1000-15600)<2200:
            S,m=read(io.BytesIO(B))
            if 'sv' in S and (c:=patch(S,q[0]*2000+1000,q[1]*2000+1000,20)): write('work/one.bin',S,m); B=open('work/one.bin','rb').read(); os.remove('work/one.bin'); k+=c; q[6]=max(q[6],50)
        q[2]=O; q[3]=len(B); O+=len(B); o.append(B)
    open('site/city0.bin','wb').write(b''.join(o)); json.dump(M,open('site/manifest.json','w'),separators=(',',':')); print('corners raised near',n,'far',k)
    import gzip,glob; from scipy.spatial import cKDTree; K=cKDTree(PART[0][0][:,:2]); c=0   # and the traffic on it
    for f in glob.glob('site/roads/[123]_[678].bin'):
        d=json.loads(gzip.open(f).read()); e=0
        for p in d['paths']:
            if len(p)<25 or (len(p)-19)%3: continue
            q=np.array(p[19:],float).reshape(-1,3)/10; near=K.query(q[:,:2])[0]<9; z=np.where(near,fix(q[:,:2],q[:,2]),q[:,2]); b=np.abs(z-q[:,2])>.5
            for i in np.flatnonzero(b): p[19+3*int(i)+2]=int(round(z[i]*10)); e+=1
        if e: open(f,'wb').write(gzip.compress(json.dumps(d,separators=(',',':')).encode(),9,mtime=0)); c+=e
    print('street points raised',c)
