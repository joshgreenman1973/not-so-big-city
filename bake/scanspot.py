# every laser reading around one spot: archpts.py x0 y0 x1 y1 out.npy
import sys; sys.path.insert(0,'bake'); import lidar,json,io,numpy as np,laspy,pyproj
from concurrent.futures import ThreadPoolExecutor
x0,y0,x1,y1=map(float,sys.argv[1:5]); FT=lidar.FT
I=pyproj.Transformer.from_crs(6539,6347,always_xy=True); F=pyproj.Transformer.from_crs(6347,6539,always_xy=True)
c=np.array([I.transform(x/FT+lidar.X0,y/FT+lidar.Y0) for x in (x0,x1) for y in (y0,y1)]); a,b=c.min(0),c.max(0)
H=lidar.H; ks=list(H) if isinstance(H,dict) else [k if isinstance(k,str) else '-'.join(map(str,k)) for k in H]; K=[]; print(type(H).__name__,ks[:2])
E=json.load(open('raw/ept.json')); B=E['bounds']; S=B[3]-B[0]
for k in ks:
    try: d,i,j,z=map(int,k.split('-'))
    except ValueError: continue
    w=S/2**d; X=B[0]+i*w; Y=B[1]+j*w
    if X<b[0] and X+w>a[0] and Y<b[1] and Y+w>a[1]: K.append(k)
print(len(K),'tiles'); P=[]
def one(k):
    l=laspy.read(io.BytesIO(lidar.get(k))); m=(l.x>=a[0])&(l.x<=b[0])&(l.y>=a[1])&(l.y<=b[1]); return np.c_[l.x[m],l.y[m],l.z[m],l.classification[m],l.return_number[m]]
with ThreadPoolExecutor(10) as ex: P=np.concatenate(list(ex.map(one,K)))
fx,fy=F.transform(P[:,0],P[:,1]); P[:,0]=(np.array(fx)-lidar.X0)*FT; P[:,1]=(np.array(fy)-lidar.Y0)*FT; P=P[(P[:,0]>x0)&(P[:,0]<x1)&(P[:,1]>y0)&(P[:,1]<y1)]; np.save(sys.argv[5],P); print(len(P),P[:,2].min(),P[:,2].max(),np.unique(P[:,3],return_counts=True))
