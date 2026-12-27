"""Which ways into a crossing have a stop sign, from the city's street sign records. traffic.py makes cars stop there, signs.py hangs the signs."""
import re
import numpy as np, pandas as pd
from scipy.spatial import cKDTree
import planim
SRC='raw/traffic/street_signs.csv'
WAY={'North':np.pi/2,'East':0.,'South':-np.pi/2,'West':np.pi}
SHORT={'EAST':'E','WEST':'W','NORTH':'N','SOUTH':'S','STREET':'ST','AVENUE':'AVE','AV':'AVE','ROAD':'RD','BOULEVARD':'BLVD','PLACE':'PL','PARKWAY':'PKWY','DRIVE':'DR','LANE':'LN','COURT':'CT','TERRACE':'TER','EXPRESSWAY':'EXPY','SAINT':'ST','HIGHWAY':'HWY','TURNPIKE':'TPKE','SQUARE':'SQ'}
norm=lambda s:' '.join(SHORT.get(w,w) for w in re.sub(r'[^A-Z0-9 ]',' ',str(s).upper()).split())
def spots(t):
    x,y=t.sign_x_coord.to_numpy(float),t.sign_y_coord.to_numpy(float); B=np.c_[np.ones(len(x)),x-1e6,y-2e5]
    return np.c_[x+B@planim.PX-912000,y+B@planim.PY-119000]*planim.FT
def pick(tree,H,ends,names,p,h,name,r=30):
    """The way in (or out) heading h, nearest the recorded spot. The street's own name counts for more than a few metres."""
    k=[j for j in tree.query_ball_point(p,r) if np.cos(H[j]-h)>.76]
    return min(k,key=lambda j:(names[j]!=name)*18+np.hypot(*(ends[j]-p))) if k else None
def stopped(E):
    """For each way a street is driven, does a stop sign face it at the far end?"""
    t=pd.read_csv(SRC,usecols=['sign_x_coord','sign_y_coord','sign_code','facing_direction','on_street'],low_memory=False); t=t[t.sign_code.isin(['R1-1','R1-1A'])&t.facing_direction.isin(list(WAY))]
    P=spots(t); on=t.on_street.map(norm).to_numpy(); F=t.facing_direction.map(WAY).to_numpy(float)+np.pi; names=np.array([norm(s) for s in E['name']]); T=cKDTree(E['b']); out=np.zeros(len(E['b']),bool)
    for p,f,o in zip(P,F,on):
        j=pick(T,E['h1'],E['b'],names,p,f,o)
        if j is not None: out[j]=True
    return out
