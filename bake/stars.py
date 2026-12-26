"""Stars bright enough to see from New York, from the Yale Bright Star Catalogue (5th ed.), as the page's star list: direction in the sky (year 2026 axes), brightness and color.
A city sky hides most stars. The cut is magnitude 4, about what a clear night shows from the outer boroughs."""
import gzip,json,math
O=[]
for l in gzip.open('raw/sky/bsc5.dat.gz','rt',encoding='latin-1'):
    try: h,m,s=int(l[75:77]),int(l[77:79]),float(l[79:83]); sg=-1 if l[83]=='-' else 1; d=int(l[84:86])+int(l[86:88])/60+int(l[88:90])/3600; v=float(l[102:107])
    except ValueError: continue
    if v>4: continue
    try: bv=float(l[109:114])
    except ValueError: bv=.5
    a=math.radians((h+m/60+s/3600)*15); d=math.radians(sg*d)
    # precession from 2000 to 2026
    T=.26; ze=math.radians((2306.2181*T+.30188*T*T)/3600); zz=math.radians((2306.2181*T+1.09468*T*T)/3600); th=math.radians((2004.3109*T-.42665*T*T)/3600)
    A=math.cos(d)*math.sin(a+ze); B=math.cos(th)*math.cos(d)*math.cos(a+ze)-math.sin(th)*math.sin(d); C=math.sin(th)*math.cos(d)*math.cos(a+ze)+math.cos(th)*math.sin(d); a=math.atan2(A,B)+zz; d=math.asin(C)
    if d<math.radians(-49): continue
    O.append((round(math.cos(d)*math.cos(a),4),round(math.cos(d)*math.sin(a),4),round(math.sin(d),4),v,round(bv,2)))
O.sort(key=lambda r:r[3]); json.dump([x for r in O for x in r],open('site/stars.json','w'),separators=(',',':')); print(len(O),'stars',O[0])
