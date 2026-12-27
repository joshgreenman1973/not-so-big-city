"""The New Jersey ends of the bridges to it. The city's files stop at the state line, near midspan, and each of these bridges is close to symmetrical, so the far half is the measured near half turned around.
The George Washington Bridge's main cables were only partly measured. They're carried across as parabolas fitted to the measured part. Pieces that would run into the ground on the far side are left out. Used by nj.py."""
import sys; sys.path.insert(0,'bake'); import pickle,re,json,os,glob,numpy as np,tiles
#   deck pieces, midpoint of the main span, which way is New York
BR=[('George Washington Bridge',[409],(26023,39793),(.9688,-.2483)),('Goethals Bridge',[911,915],(5333,15796),(.834,-.551)),('Bayonne Bridge',[913],(9998,16527),(-.28,-.96)),('Outerbridge Crossing',[955],(1010,3522),(1,.03)),('Arthur Kill Vertical Lift Bridge',[819],(5425,16056),(.95,-.31))]
def load(key):
    from reshape import read
    S,_=read(f'site/br/{key}.bin'); return np.array(S['v'][0]).reshape(-1,3)/20,np.array(S['q'][0]).ravel()&65535
def turn(q):   # the packed direction each point faces, turned halfway around
    u=(q&63)/63*2-1; v=(q>>6&63)/63*2-1; f=lambda t:np.clip(np.round((t*.5+.5)*63),0,63).astype(int); return f(-u)|f(-v)<<6|(q&~4095)
def build(dem,C):
    D=pickle.load(open('work/decks.pkl','rb')); m=json.load(open('site/manifest.json')); m['bridges']=[b for b in m['bridges'] if not b[6].startswith('nj')]; rng=np.random.default_rng(1); blocks={}; tot=0
    for f in glob.glob('site/br/nj*'): os.remove(f)
    import shapely as sh
    for k,(name,ids,mid,ax) in enumerate(BR):
        hz,lz=(15,8) if k<4 else (3,3)   # decks counted as the crossing itself, not ramps
        mid=np.array(mid,float); ax=np.array(ax)/np.hypot(*ax); pc=[q for i in ids for q in D[i][0][0]]; V=np.concatenate([q[0] for q in pc]); d=sh.distance(C.boundary,sh.points(V[:,:2])); e=V[(d<26 if k else (V[:,:2]-mid)@ax<((V[:,:2]-mid)@ax).min()+12)&(V[:,2]>hz)]; end=e[:,:2].mean(0); end=(end+V[((V[:,:2]-end)@ax<12)&(V[:,2]>hz),:2].mean(0))/2; stop=9e9
        W=np.c_[2*end-V[:,:2],V[:,2]]; s=-(W[:,:2]-end)@ax; low=W[:,2]<dem(W[:,:2])+1.2; b=s[low&(s>150)]; stop=np.percentile(b,3) if len(b) else 9e9; kept=0
        for v,t,ed,*_ in pc:
            w=np.c_[2*end-v[:,:2],v[:,2]]; z=-(w[:,:2]-end)@ax
            if z.mean()>stop or v[:,2].max()<lz or z.max()<1: continue
            c=w[:,:2].mean(0)//2000; blocks.setdefault((int(c[0]),int(c[1])),[]).append((w,t,ed)); kept+=1
        P=[];Q=[]
        for b in m['bridges']:
            if b[6][0]!='n' and int(re.match(r'\d+',b[6]).group()) in ids and not b[6].endswith('c'): v,q=load(b[6]); P.append(np.c_[v[:,:2]+[b[1],b[2]],v[:,2]]); Q.append(q)
        if not P: continue
        P=np.concatenate(P); Q=np.concatenate(Q)
        own=None
        if k==3: t=(P[:,:2]-mid)@ax; g=np.percentile(t,.3); w=t<2*g; u=P[w].copy(); u[:,:2]+=(2*(g-t[w]))[:,None]*ax; own=(u,turn(Q[w])); P=np.concatenate([P,u]); Q=np.r_[Q,own[1]]; print('unmeasured middle filled',round(2*g),'m')   # the scan misses the middle of the truss
        f=(P[:,:2]-mid)@ax>4; R=np.c_[2*mid-P[f,:2],P[f,2]]; q=turn(Q[f]); s=-(R[:,:2]-mid)@ax; g=dem(R[:,:2]); ok=(R[:,2]>np.maximum(g,0)+.3)&(s<stop+30); R,q=R[ok],q[ok]
        if own: R=np.concatenate([R,own[0]]); q=np.r_[q,own[1]]
        if k==0:
            n=np.array([-ax[1],ax[0]]); s=(P[:,:2]-mid)@ax; l=(P[:,:2]-mid)@n; T=float(np.median(s[P[:,2]>np.percentile(P[:,2],99.7)])); a=(s>T-150)&(s<T-12)&(P[:,2]>95); new=[]
            for lo in (l[a]<np.median(l[a]),l[a]>=np.median(l[a])):
                x,z,o=s[a][lo],P[a,2][lo],l[a][lo]; b=np.floor(x/4); X=np.array([x[b==i].mean() for i in np.unique(b)]); Z=np.array([np.percentile(z[b==i],96) for i in np.unique(b)]); c=np.polyfit(X**2,Z,1); print('cable low point',round(c[1],1),'at the tower',round(np.polyval(c,T*T),1),'miss',round(float(np.abs(Z-np.polyval(c,X**2)).mean()),2),'offset',round(float(np.median(o)),1),'tower',round(T))
                for w in np.percentile(o,(25,75)):
                    S=np.arange(-T,T,.35); keep=(S<T-150); S=S[keep]; new.append(np.c_[mid+S[:,None]*ax+w*n,np.polyval(c,S*S)])
                    for h in np.arange(-T+18,T-150,18.3): z=np.arange(66 if abs(h)<300 else 70,np.polyval(c,h*h),.6); new.append(np.c_[np.repeat((mid+h*ax+w*n)[None],len(z),0),z])
            new=np.concatenate(new); R=np.concatenate([R,new]); q=np.r_[q,np.full(len(new),1<<14|1<<12)]
        o=rng.permutation(len(R))[:60000]; R,q=R[o],q[o]; c=np.round((R[:,:2].min(0)+R[:,:2].max(0))/2); v=np.c_[np.round(np.c_[R[:,:2]-c,R[:,2]]*20),q]; r=rng.integers(0,16,len(v)); v=v[np.lexsort((v[:,2],v[:,1]//40,v[:,0]//40,r))]; K=tiles.Pack(); K.add('v',v[:,:3],3); K.add('q',v[:,3],1); tot+=K.out(f'site/br/nj{k}.bin'); m['bridges'].append([name,int(c[0]),int(c[1]),int(np.hypot(*np.ptp(R[:,:2],0))/2)+5,int(R[:,2].max())+2,len(v),f'nj{k}']); print(name,'deck end',end.round(),'pieces',kept,'stops at',round(float(stop)),'points',len(v))
    json.dump(m,open('site/manifest.json','w'),separators=(',',':')); print('bridge points',tot//1024,'KB'); return blocks
