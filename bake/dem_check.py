"""Independent ground check: the city's door-by-door grade survey and its footprint elevations against our 2017 laser ground grid."""
import sys; sys.path.insert(0,'bake'); import numpy as np, pandas as pd, planim, json
D=np.load('work/dem4b.npy').astype(np.float32); D[D==-32768]=np.nan; D/=100; FT=.3048006096
def at(x,y):
    u=x/4-.5;v=y/4-.5;i=np.floor(u).astype(int);j=np.floor(v).astype(int);fu=u-i;fv=v-j; ok=(i>=0)&(j>=0)&(i<11998)&(j<11998); i=np.clip(i,0,11998);j=np.clip(j,0,11998)
    r=D[j,i]*(1-fu)*(1-fv)+D[j,i+1]*fu*(1-fv)+D[j+1,i]*(1-fu)*fv+D[j+1,i+1]*fu*fv; r[~ok]=np.nan; return r
if __name__=='__main__':
    S={}
    def rep(n,r): r=r[np.isfinite(r)]; S[n]=dict(n=len(r),median=round(float(np.median(r)),3),p50=round(float(np.percentile(abs(r),50)),3),p90=round(float(np.percentile(abs(r),90)),3),p95=round(float(np.percentile(abs(r),95)),3)); print(n,S[n])
    b=pd.read_csv('raw/bes.csv.gz',low_memory=False); zg=pd.to_numeric(b.z_grade,errors='coerce'); q=zg.notna()&b.longitude.notna(); b=b[q]; c=planim.model(b[['longitude','latitude']].values.astype(float)); rep('door-by-door grade survey',zg[q].values*FT-at(c[:,0],c[:,1]))
    print(b.notes1.value_counts().head(3).to_dict(), b.subgrade.value_counts().to_dict())
    m=pd.read_pickle('work/master2.pkl'); x=(m.cx.values-912000)*FT+.12; y=(m.cy.values-119000)*FT-.917; rep('footprint file ground elevation',(m.ground_elevation*FT).values-at(x,y))
    z=np.load('work/city.npz'); g=z['gz']/100-at(x,y); rep('2014 survey building base',g[z['src']==0]); json.dump(S,open('work/dem_check.json','w'),indent=1)
