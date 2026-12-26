import pickle,numpy as np,shapely
from scipy.spatial import cKDTree
D=pickle.load(open('work/trains.pkl','rb')); T=pickle.load(open('work/tracks.pkl','rb')); O=D['out']; R=D['routes']
def path(r,di): return max([o for o in O if R.route_id[o['r']]==r and o['dir']==di],key=lambda o:len(o['start']))
for a,b in((('1',0),('1',1)),(('2',1),('1',1)),(('7',0),('7',1)),(('Q',0),('B',0)),(('A',1),('C',1)),(('6',0),('4',0)),(('L',0),('L',1))):
    p,q=path(*a),path(*b); L=shapely.LineString(q['F'][:,:2]); d=shapely.distance(shapely.points(p['F'][:,:2]),L); d=d[d<25]; print(a,b,'gap where they run together, m',np.percentile(d,[10,50,90]).round(1),len(d))
K=cKDTree(T['P'])
for nm in ('191 St','181 St','34 St-Hudson Yards','168 St-Washington Hts','Lexington Av/63 St','Clark St','Smith-9 Sts','Roosevelt Island','72 St','Bowling Green','Forest Hills-71 Av'):
    for s in [s for s,v in D['names'].items() if v==nm and len(s)==3][:3]:
        x=D['sxy'][s]; dd,i=K.query(x); print(nm,s,'%.0f ft below'%((T['gr'][i]-T['z'][i])*3.28),'kind',T['kind'][i],'dist %.0f'%dd)
