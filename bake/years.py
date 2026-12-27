"""Counts today's buildings by the year each was built, for the city-by-year view. Writes site/years.json: buildings standing by 1800, 1801 and so on, and how many have no usable year."""
import pandas as pd,numpy as np,json,os,pickle
f='work/newer/fix.pkl'; w=pickle.load(open(f,'rb')) if os.path.exists(f) else dict(fix={},gone=[],extra=[])     # buildings newer.py changed, took out or added
y=pd.read_pickle('work/attrs.pkl').year.values.copy()
for i,o in w['fix'].items(): y[i]=o.get('newyear',y[i])
y=np.r_[np.delete(y,w['gone']),[e['year'] for e in w['extra']]].astype(int); k=y>=1650; c=[int((k&(y<=q)).sum()) for q in range(1800,2028)]
json.dump({'n':c,'unknown':int((~k).sum()),'all':len(y)},open('site/years.json','w'),separators=(',',':')); print(c[0],c[100],c[-1],int((~k).sum()))
