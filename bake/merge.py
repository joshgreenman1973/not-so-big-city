"""One citywide list in master order. src 0 = 2014 surveyed roof still standing unchanged; 1 = built or altered since (footprint + recorded height); 2 = surveyed sloped icon (full mesh)."""
import numpy as np, pandas as pd, shapely, glob, pickle, time
t=time.time(); FT=0.3048006096
m=pd.read_pickle('work/master.pkl'); G=pd.read_pickle('work/gmlidx.pkl'); PX,PY=np.load('work/shift.npy'); fp=shapely.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); N=len(m)
xy=[];lo=[];rn=[];rh=[];rz=[];br=[0];gz=[];top=[];base={};mesh={}; nb=0; nr=0
for da in sorted(G.da.unique()):
    z=np.load(f'work/cmp/{da}.npz'); base[da]=nb; xy.append(z['xy']);lo.append(z['lo']);rn.append(z['rn']);rh.append(z['rh']);rz.append(z['rz']); br+=(z['br'][1:]+nr).tolist(); gz.append(z['gz']);top.append(z['top'])
    for k,v in pickle.load(open(f'work/cmp/{da}.mesh.pkl','rb')).items(): mesh[nb+k]=v
    nb+=len(z['gz']); nr+=len(z['rn'])
xy,lo,rn,rh,rz,gz,top=map(np.concatenate,(xy,lo,rn,rh,rz,gz,top)); br=np.array(br); ro=np.r_[0,np.cumsum(rn)]
B=np.c_[np.ones(N),m.cx-1e6,m.cy-2e5]; off=np.hypot(m.gx-(m.cx+B@PX),m.gy-(m.cy+B@PY)); same=(off<1)&((m.gA/m.area_ft).between(.98,1.02))
gid=np.where(m.da.notna(),m.da.map(base).fillna(0).astype(int)+m.gi.fillna(0).astype(int),-1).astype(int); src=np.where(same,0,1); src[[i for i in np.flatnonzero(same) if gid[i] in mesh]]=2
print('unchanged since 2014',(src==0).sum(),'new or altered',(src==1).sum(),'of which had an older surveyed shape',((src==1)&(gid>=0)).sum(),'sloped icons',(src==2).sum())
OX=[];OL=[];ON=[];OH=[];OZ=[];OB=np.zeros(N+1,np.int64); GZ=np.zeros(N,np.float32); M={}
S=np.array([912000,119000])*100; r=0
rcm=lambda a:np.round((a-S)*FT/100*500).astype(np.int32)          # 2 mm units
zc=lambda a:np.round(a*FT).astype(np.int32)                          # hundredths of ft -> cm
new_ring=shapely.get_rings; ge=m.ground_elevation.values; hr=m.height_roof.values
for i in range(N):
    if src[i]==0:
        g=gid[i]; a,b=br[g],br[g+1]; OX.append((ro[a],ro[b],0)); ON.append(rn[a:b]); OH.append(rh[a:b]); OZ.append(zc(rz[a:b])); GZ[i]=gz[g]*FT; r+=b-a
    elif src[i]==2:
        g=gid[i]; M[i]=np.c_[rcm(mesh[g][:,:2]),zc(mesh[g][:,2])]; GZ[i]=gz[g]*FT
    else:
        z0=ge[i] if np.isfinite(ge[i]) else np.nan; GZ[i]=z0*FT*100; zt=(z0+hr[i])*FT*100 if np.isfinite(z0) else np.nan
        for p in shapely.get_parts(fp[i]):
            if p.geom_type!='Polygon' or p.area<.5: continue
            for h,q in enumerate([p.exterior,*p.interiors]):
                c=np.asarray(q.coords)[:-1]; OX.append((np.round(c*500).astype(np.int32),None,1)); ON.append(np.array([len(c)])); OH.append(np.array([min(h,1)],np.int8)); OZ.append(np.array([zt])); r+=1
    OB[i+1]=r
RX=rcm(xy); RL=np.where(lo==-99999,-999999,zc(lo))
XY=np.concatenate([RX[a:b] if k==0 else a for a,b,k in OX]); LO=np.concatenate([RL[a:b] if k==0 else np.full(len(a),-888888,np.int32) for a,b,k in OX])  # -888888: drop to ground
RN=np.concatenate(ON).astype(np.int32); RZ=np.concatenate(OZ).astype(np.float32); RH=np.concatenate(OH).astype(np.int8)
np.savez('work/city.npz',xy=XY,lo=LO,rn=RN,rh=RH,rz=RZ,br=OB,gz=GZ,src=src.astype(np.int8)); pickle.dump(M,open('work/city_mesh.pkl','wb')); m['src']=src; m.to_pickle('work/master2.pkl')
gone=~G.doitt_id.isin(m.doitt_id)&(G.doitt_id>0); print('surveyed 2014, not standing now',gone.sum()); print('roofs',len(RN),'verts',len(XY),'no ground elev',np.isnan(GZ).sum(),round(time.time()-t))
