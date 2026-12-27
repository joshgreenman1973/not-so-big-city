"""Building pieces from OpenStreetMap, through the Overpass service: every mapped building part in the city, every building with a shaped roof, and the outlines around
buildings finished since the city's 2014 survey (their podiums are often mapped as separate buildings). Map data (c) OpenStreetMap contributors, ODbL.
Writes raw/osmparts/parts.json and raw/osmparts/new.json."""
import sys; sys.path.insert(0,'bake'); import json,os,time,urllib.request,urllib.parse
U=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']; BB='40.49,-74.27,40.92,-73.68'
def ask(q):
    for k in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(U[k%2],urllib.parse.urlencode({'data':q}).encode(),{'User-Agent':'city-model/1.0'}),timeout=200))
        except Exception as e: print('retry',k,str(e)[:80],flush=True); time.sleep(4+6*k)
    raise SystemExit('Overpass gave nothing')
def parts():
    j=ask(f'[out:json][timeout:180][bbox:{BB}];(way["building:part"];relation["building:part"];way["building"]["roof:shape"]["roof:shape"!="flat"];relation["building"]["roof:shape"]["roof:shape"!="flat"];);out geom;'); assert len(j['elements'])>15000; json.dump(j,open('raw/osmparts/parts.json','w'))
def new():
    import numpy as np,shapely as sh,pandas as pd,planim
    from scipy.optimize import least_squares
    A=pd.read_pickle('work/attrs.pkl'); g=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); s=np.load('work/city.npz')['src']; y=A.construction_year.values; w=np.flatnonzero((s==1)&~(y<2017)&(sh.area(g)>250)&(A.height_roof.fillna(0).values*.3048>25)); print(len(w),'buildings')
    # model meters back to longitude and latitude, by fitting the forward conversion around the city
    lo,la=np.meshgrid(np.linspace(-74.26,-73.69,40),np.linspace(40.49,40.92,40)); L=np.c_[lo.ravel(),la.ravel()]; M=planim.model(L); f=lambda X:np.c_[np.ones(len(X)),X,X**2,X[:,:1]*X[:,1:],X**3]/1.; m,d=M.mean(0),M.std(0); c,*_=np.linalg.lstsq(f((M-m)/d),L,rcond=None); inv=lambda X:f((np.asarray(X)-m)/d)@c; print('worst fit, degrees',abs(inv(M)-L).max()); E={}
    for a in range(0,len(w),90):
        q=''
        for i in w[a:a+90]: b=g[i].bounds; p=inv([[b[0],b[1]],[b[2],b[3]]]); q+=f'nwr["building"]({p[0,1]:.6f},{p[0,0]:.6f},{p[1,1]:.6f},{p[1,0]:.6f});'
        for e in ask(f'[out:json][timeout:120];({q});out geom;')['elements']: E[(e['type'],e['id'])]=e
        print(a,len(E),flush=True); time.sleep(1)
    json.dump({'elements':list(E.values())},open('raw/osmparts/new.json','w'))
if __name__=='__main__': os.makedirs('raw/osmparts',exist_ok=True); [globals()[k]() for k in (sys.argv[1:] or ['parts','new'])]
