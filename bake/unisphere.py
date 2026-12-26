"""The Unisphere, which the laser scan and the tree finder took for two trees. Size, tilt, rings and base from the Landmarks Preservation Commission's
1995 report (LP-1925): a steel globe 120 feet across, 140 feet high with its base, tilted 23 1/2 degrees, with lines of latitude and longitude and three
orbit rings. Continents from Natural Earth's 1:110m land file (public domain). The way it faces, the angles of the rings and the shape of the base are estimated.
Writes site/globe.bin and takes the two trees out of tile 70-56. tiles.py leaves the trees out too."""
import sys; sys.path.insert(0,'bake')
import numpy as np, json, gzip, shapely, mapbox_earcut as ec
from dem_check import at
C=(35115.25,28116.42); TI,TJ=70,56; T=500.; R=60*.3048; FT=.3048
P=[];N=[];I=[]
def add(v,n,f): I.append(np.asarray(f)+sum(map(len,P))); P.append(np.asarray(v,float)); N.append(np.asarray(n,float))
def tube(c,w,h,up,closed=True):   # rectangular bar along a curve; up: outward direction at each point
    c=np.asarray(c);up=np.asarray(up);n=len(c); t=np.roll(c,-1,0)-np.roll(c,1,0) if closed else np.gradient(c,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; s=np.cross(t,up); s/=np.linalg.norm(s,axis=1)[:,None]; u=np.cross(s,t)
    for a,b in ((s,u),(u,-s),(-s,-u),(-u,s)):
        ka,kb=(w/2,h/2) if a is s or (a==-s).all() else (h/2,w/2); q=np.concatenate([c+a*ka+b*kb,c+a*ka-b*kb]); m=n if closed else n-1; i=np.arange(m); j=(i+1)%n; add(q,np.concatenate([a,a]),np.concatenate([np.c_[i,n+i,n+j],np.c_[i,n+j,j]]))
sph=lambda lo,la,r=R:np.c_[np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)]*r
A=np.linspace(0,2*np.pi,97)[:-1]; D=np.pi/180
for la in range(-75,76,15):   # parallels: steel tube, 10 3/4 inches below the equator to 6 near the pole
    w=(10.75-4.75*max(0,la)/75)*FT/12; k=96 if abs(la)<50 else 48; a=np.linspace(0,2*np.pi,k+1)[:-1]; c=sph(a,np.full(k,la*D)); tube(c,w,w,c/R)
for lo in range(0,360,15):    # meridians: 6 by 12 inches above the equator, 10 by 14 below
    for a,b,w,h in ((-90,0,10,14),(0,90 if lo%45==0 else 75,6,12)):
        la=np.linspace(max(a,-90 if lo%45==0 else -75),b,13)*D; c=sph(np.full(13,lo*D),la); tube(c,w*FT/12,h*FT/12,c/R,False)
land=shapely.union_all([shapely.make_valid(shapely.geometry.shape(f['geometry'])) for f in json.load(open('raw/land/ne_110m_land.geojson'))['features']]); land=shapely.simplify(land,.6)
for x in range(-180,180,10):
    for y in range(-90,90,10):
        for g in shapely.get_parts(shapely.intersection(land,shapely.box(x,y,x+10,y+10))):
            if g.geom_type!='Polygon' or g.area<1.2: continue
            v=np.concatenate([np.asarray(e.coords)[:-1] for e in (g.exterior,*g.interiors)]); e=np.cumsum([len(q.coords)-1 for q in (g.exterior,*g.interiors)]).astype(np.uint32); f=ec.triangulate_float64(v,e).reshape(-1,3).astype(int)
            for s in (1,-1):   # both faces of the sheet, just outside the cage
                p=sph(v[:,0]*D,v[:,1]*D,R+.12+.03*s); t=f.copy(); k=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); z=(k*p[t[:,0]]).sum(1)*s<0; t[z]=t[z][:,::-1]; add(p,s*p/np.linalg.norm(p,axis=1)[:,None],t)
nl=sum(map(len,P))
for r,tilt,turn in ((1.11,62,20),(1.15,38,150),(1.19,74,265)):   # orbit rings, as angles on the untilted globe
    c=np.c_[np.cos(A),np.sin(A),0*A]*R*r; t,u=tilt*D,turn*D; X=np.array([[1,0,0],[0,np.cos(t),-np.sin(t)],[0,np.sin(t),np.cos(t)]]); Z=np.array([[np.cos(u),-np.sin(u),0],[np.sin(u),np.cos(u),0],[0,0,1]]); c=c@(Z@X).T; tube(c,.3,.3,c/(R*r))
t=23.5*D; Q=np.array([[np.cos(t),0,np.sin(t)],[0,1,0],[-np.sin(t),0,np.cos(t)]]); P=[p@Q.T for p in P]; N=[n@Q.T for n in N]
g=float(np.nanmedian(at(np.array([C[0]]),np.array([C[1]])))); zc=g+80*FT
P=[p+[0,0,zc] for p in P]
for k in range(3):   # base: three legs that spread as they rise 20 feet to the globe
    a=k*120*D+.5; d=np.array([np.cos(a),np.sin(a),0]); s=np.linspace(0,1,7); r=1.1+s**1.5*7.2; z=g-.2+s*20.5*FT*.98; hit=zc-np.sqrt(R*R-r**2); z=np.where(s>.99,hit,np.minimum(z+(hit[-1]-z[-1])*s,hit)); c=d*r[:,None]+np.c_[0*z,0*z,z]; tg=np.gradient(c,axis=0); side=np.cross(d,[0,0,1.]); up=np.cross(tg,side); tube(c,1.5,1.0,up/np.linalg.norm(up,axis=1)[:,None],False)
P=np.concatenate(P);N=np.concatenate(N);I=np.concatenate(I).ravel(); 
f=I.reshape(-1,3); k=np.cross(P[f[:,1]]-P[f[:,0]],P[f[:,2]]-P[f[:,0]]); b=(k*N[f[:,0]]).sum(1)<0; f[b]=f[b][:,::-1]; I=f.ravel(); x0,y0=(TI+.5)*T,(TJ+.5)*T
p=np.c_[(P[:,0]+C[0]-x0)*50,(P[:,1]+C[1]-y0)*50,P[:,2]*100,np.full(len(P),9)].round().astype(np.int16); n=np.c_[N/np.linalg.norm(N,axis=1)[:,None]*127,np.ones(len(N))].round().astype(np.int8); assert len(p)<65536
z=gzip.compress(np.array([len(p),len(I)],np.uint32).tobytes()+p.tobytes()+n.tobytes()+I.astype(np.uint16).tobytes(),9,mtime=0); open('site/globe.bin','wb').write(z)
print('ground',round(g,2),'top',round(P[:,2].max()-g,1),'m, vertices',len(p),'triangles',len(I)//3,'land',nl,'bytes',len(z))
# the two trees
fn=f'site/t/{TI}-{TJ}.bin'; b=gzip.open(fn).read(); m=int(np.frombuffer(b[:4],'<u4')[0]); h=json.loads(b[4:4+m]); body=b[4+m:]
from tiles import enc
def dec(e): a=np.frombuffer(body,np.uint8,e[1]*2,e[0]).astype(np.int32); q=a[:e[1]]|(a[e[1]:]<<8); d=(q>>1)^-(q&1); v=np.cumsum(d.reshape(-1,e[3]),0); return ((v+32768)&65535)-32768
xy=dec(h['s']['tx']); w=np.hypot(xy[:,0]*.05+x0-C[0],xy[:,1]*.05+y0-C[1])>30; print('trees taken out',int((~w).sum()))
if not w.all():
    out=[];o=0;s={}
    for k_,e in h['s'].items():
        size={'d':2,'B':1,'b':1,'I':4}[e[2]]
        if k_=='tx': v=xy[w]; raw=enc(v,2); e2=[o,v.size,'d',2]
        elif k_ in('th','tr','ts','tp','td'): v=np.frombuffer(body,np.uint8,e[1],e[0])[w]; raw=v.tobytes(); e2=[o,v.size,'B',1]
        else: raw=body[e[0]:e[0]+e[1]*size]; e2=[o,*e[1:]]
        s[k_]=e2; raw+=b'\0'*((-len(raw))%4); out.append(raw); o+=len(raw)
    h['s']=s; j=json.dumps(h,separators=(',',':')).encode(); j+=b' '*((-len(j))%4); open(fn,'wb').write(gzip.compress(np.uint32(len(j)).tobytes()+j+b''.join(out),9,mtime=0))
