"""The 2017 laser has no readings over the middle of the East River or the Narrows, so four suspension bridges came out with cables that stop in midair.
For each main cable, fit one parabola to the measured points on both sides of the gap (a loaded suspension cable hangs in very nearly that shape) and carry it across, with hangers down to the deck.
On the Brooklyn Bridge only the Brooklyn end of the main span was measured, so the Manhattan end mirrors it: the towers match and the low point is midway.
Writes work/cables.pkl: per bridge, the points added and how closely the curve matches the measured parts."""
import sys; sys.path.insert(0,'bake'); import numpy as np,pickle,json,bridges
HANG={'Brooklyn Bridge':7.5*.3048,'Manhatten Bridge':18.4*.3048,'Williamsburg Bridge':20*.3048,'Verrazano-Narrows Bridge':49.7*.3048}  # spacing drawn between hangers, approximate
D,G=bridges.load(); R=pickle.load(open('work/bridgepts.pkl','rb')); dk=pickle.load(open('work/decks.pkl','rb')); OUT={}
def zdeck(i,x,y):
    ox,oy,st,Z=dk[i][2]; u=np.clip((x-ox)/st,0,Z.shape[1]-1).round().astype(int); v=np.clip((y-oy)/st,0,Z.shape[0]-1).round().astype(int); return Z[v,u]
for i in R:
    nm=str(D.name[i])
    if nm not in HANG or len(R[i])<60000: continue
    p=np.asarray(R[i],float); hi=p[p[:,2]>55]; m=p[:,:2].mean(0); c=np.linalg.svd(hi[:,:2]-hi[:,:2].mean(0),full_matrices=False)[2][0]; n=np.array([-c[1],c[0]]); s=(p[:,:2]-m)@c; v=(p[:,:2]-m)@n
    e=np.arange(s.min(),s.max()+10,10); h=np.histogram(s,e)[0]; best=(0,0); a=None
    for k in range(len(h)+1):
        if k<len(h) and h[k]==0: a=k if a is None else a
        elif a is not None: best=max(best,(k-a,a)); a=None
    lo,hi_=e[best[1]],e[best[1]+best[0]]; dz=p[:,2]-zdeck(i,p[:,0],p[:,1]); T=[]                      # towers: the tallest stretch on each side
    for A,B in ((lo-520,lo),(hi_,hi_+520)):
        q=(s>A)&(s<B); top=np.percentile(p[q,2],99); x=s[q&(p[:,2]>top*.93)]; b=np.arange(A,B,8.); k=np.histogram(x,b)[0]; j=b[k.argmax()]+4; T.append(float(np.median(x[np.abs(x-j)<20])))
    mirror=nm=='Brooklyn Bridge'; mid=sum(T)/2
    q=(s>T[0]+6)&(s<T[1]-(10 if mirror else 6))&(dz>(12 if nm.startswith('Verr') else 2.5)); S,V,Z=s[q],v[q],p[q,2]; C=[]
    for v0 in np.arange(np.percentile(V,.5)-1,np.percentile(V,99.5)+1,.25):
        w=np.abs(V-v0)<.7; 
        if w.sum()<30: continue
        b=np.floor(S[w]/3).astype(int); u=np.unique(b); X=u*3+1.5; Y=np.array([Z[w][b==k].max() for k in u]); ok=np.ones(len(X),bool)
        if mirror: X,Y=np.r_[X,2*mid-X],np.r_[Y,Y]; ok=np.r_[ok,ok]
        # the cable is the top of everything at that distance from the center line; start from the highest points and drop what doesn't fit
        for it in range(14):
            if ok.sum()<8: break
            f=np.polyfit(X[ok],Y[ok],2); r=Y-np.polyval(f,X); ok=np.abs(r)<max(3.5-.25*it,.7)
        if ok.sum()<8 or f[0]<=0: continue
        L,RR=(X[ok]<(mid if mirror else lo+5)).sum(),(X[ok]>(mid if mirror else hi_-5)).sum(); low=np.polyval(f,-f[1]/2/f[0]); C.append((min(L,RR),ok.sum(),v0,f,float(np.sqrt(np.mean(r[ok]**2))),low,-f[1]/2/f[0]))
    C.sort(key=lambda t:-(t[0]*3+t[1]-t[4]*8)); K=[]
    for t in C:
        if t[0]>=3 and t[3][0]*(T[1]-T[0])**2/4>(.6 if mirror else .75)*(np.percentile(p[:,2],99.9)-t[5]) and all(abs(t[2]-k[2])>(1.9 if nm.startswith('Verr') else 2.8) for k in K) and abs(t[6]-sum(T)/2)<.04*(T[1]-T[0]): K.append(t)
    print(nm,i,'gap',round(lo),round(hi_),'towers',np.round(T),'span',round(T[1]-T[0])); 
    for t in K[:8]: x=np.array([[(lo+hi_)/2]]); xy=m+c*x[0]+n*t[2]; print('   offset',t[2],'bins each side >=',t[0],'total',t[1],'typical miss',round(t[4],2),'m; low point z',round(t[5],1),'deck there',round(float(zdeck(i,xy[0:1],xy[1:2])[0]),1),'at',round(t[6]-sum(T)/2,1),'from midspan; tower tops',np.polyval(t[3],T).round(1))

    if mirror and len(K)==3:   # the fourth cable was barely measured; the four are symmetrical about the center line
        a=sorted(K,key=lambda t:t[2]); inner=(a[1][2]+a[2][2])/2; K.append((*a[0][:2],2*inner-a[0][2],*a[0][3:]))
    P=[]; Q=[]
    for t in K[:4]:
        f=lambda x:np.polyval(t[3],x); at=lambda x:m+np.outer(x,c)+n*t[2]
        x=np.arange(T[0]+3,T[1]-3,.4); P.append(np.c_[at(x),f(x)]); Q.append(np.full(len(x),2))                     # main cable, tower to tower
        for x0 in np.arange(mid-np.floor((mid-lo+4)/HANG[nm])*HANG[nm],hi_+4,HANG[nm]):                                # hangers, only where nothing was measured
            o=at(np.array([x0])); d=float(zdeck(i,o[:,0],o[:,1])[0])+.5; z=np.arange(d,f(x0),.3); P.append(np.c_[np.repeat(o,len(z),0),z]); Q.append(np.zeros(len(z),int))
    if P: P=np.concatenate(P); Q=np.concatenate(Q); OUT[i]=(P,Q,dict(name=nm,gap=float(hi_-lo),span=float(T[1]-T[0]),cables=len(K[:4]),miss=[round(t[4],2) for t in K[:4]])); print('   added',len(P),'points')
pickle.dump(OUT,open('work/cables.pkl','wb'))
