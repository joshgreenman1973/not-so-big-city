"""The 80 buildings of 100 meters or more that went up since 2018 and had only an outline and one height. bake/tall.json holds what was read from photographs of each one:
floors, setbacks as fractions of its outline, wall colors, window sizes (sources in the same file). The outline is the city's and the height is on record; the rest is drawn.
Writes site/walls.js, the table of wall styles that shaders.js reads: paint number 96 plus the row."""
import json,re,numpy as np,shapely as sh
from gowanus import Lot,rnd,MECH,ROOF,SLAB,N0
FIRST=96; TINT=dict(clear=0,blue=1,dark=2,bronze=3,green=4)
def specs(): return json.load(open('bake/tall.json'))
def palette():
    m=re.search(r"const WALLS = '([^']+)'",open('site/app.js').read()); return np.array([[int(h[i:i+2],16)/255 for i in(1,3,5)] for h in m[1].split()])
def shade(c,glass):
    P=palette(); k=np.arange(len(P)); ok=(k>30)&(k<39) if glass else (k<31)|(k>38); d=((np.minimum(P*[1.2,1.19,1.17]+.015,.95)-c)**2@[.3,.5,.2]); d[~ok]=9; return int(d.argmin())
class Styles:
    "rows of the table; styles that would look the same share one"
    def __init__(s,tol=1.): s.rows=[]; s.tol=tol
    def add(s,w,fh,gr):
        c=lambda v:[round(float(x),3) for x in v]; glass=w.get('material')=='glass'; bay=max(.9,float(w.get('bay_m') or 3)); band=w.get('band') if w.get('band_every') else None
        shape=1 if w.get('arched') else 2 if w.get('rounded') else 0; ww=float(w['win_w']); wh=min(1,float(w['win_h']))
        r=[c(w['color'])+[round(bay,2)],c(w.get('between') or w['color'])+[round(fh,2)],[round(min(1,ww),2),round(wh,2),round(gr,1),shape],(c(band)+[w['band_every']]) if band else [0,0,0,0],[max(1,min(6,int(w.get('panes') or 1))),1 if w.get('material')=='brick' else 0,TINT.get(w.get('glass_tint'),0) if glass or ww*wh>.6 else 0,w.get('scatter',0)]]
        v=np.array(r,float).ravel()
        if getattr(s,'map',None): return FIRST+s.map[s.add0.add(w,fh,gr)-FIRST]
        for i,q in enumerate(s.rows):
            u=np.array(q,float).ravel()
            if np.abs(u-v)[[0,1,2,4,5,6,12,13,14]].max()<.03*s.tol and np.abs(u-v)[[8,9]].max()<.05*s.tol and abs(u[3]-v[3])<.3*s.tol and abs(u[7]-v[7])<.12*s.tol and abs(u[10]-v[10])<.6*s.tol and (u[[11,15,16,17,18]]==v[[11,15,16,17,18]]).all() and abs(u[19]-v[19])<.05: return FIRST+i
        s.rows.append(r); return FIRST+len(s.rows)-1
    def squeeze(s,n):
        W=np.array([40,40,40,1.2,40,40,40,2,8,8,.4,99,25,25,25,99,3,99,99,30],float); V=np.array(s.rows,float).reshape(len(s.rows),-1)*W; g=[[i] for i in range(len(V))]
        D=np.abs(V[:,None]-V[None]).sum(2); D[np.tril_indices(len(V))]=np.inf
        while sum(x is not None for x in g)>n:     # complete linkage: a group is as different as its two least alike members
            i,j=np.unravel_index(D.argmin(),D.shape); d=np.maximum(np.minimum(D[i],D[:,i]),np.minimum(D[j],D[:,j])); d[[i,j]]=np.inf
            D[i]=D[:,i]=np.inf; D[j]=D[:,j]=np.inf; k=np.arange(len(V)); D[i,k>i]=d[k>i]; D[k<i,i]=d[k<i]; g[i]+=g[j]; g[j]=None
        old=s.rows; new=[x for x in g if x]; s.rows=[old[x[0]] for x in new]; m={json.dumps(old[a]):k for k,x in enumerate(new) for a in x}; first=s.add0=Styles(); first.rows=old; s.map=[m[json.dumps(r)] for r in old]
        far=max(np.abs(V[a]-V[x[0]]).sum() for x in new for a in x); print('shared',len(old),'styles as',len(new),'largest difference %.1f'%far,[(old[x[0]][0],old[a][0]) for x in new for a in x if np.abs(V[a]-V[x[0]]).sum()>.8*far][:3])
def draw(q,g,base,st):
    l=Lot(g,base); H=q['height']; gr=q.get('ground',5.); T=q['tiers']; N=max(t['to'] for t in T); bk=q.get('bulkhead'); main=q.get('main') or (H-min(9,max(4,.04*H)) if bk else H); fh=(main-.9-gr)/max(1,N-1); z=lambda n:gr+(n-1)*fh+.9; S={k:st.add(w,fh,gr) for k,w in q['walls'].items()}
    def walls(t):
        f=t.get('faces')
        if not f: return S[t['wall']]
        D={'a0':-l.u,'a1':l.u,'b0':-l.v,'b1':l.v}; return lambda n:S[f.get(max(D,key=lambda k:D[k]@n),t['wall'])]
    def piece(r,rad=0,out=False):
        p=l.frac(*r); p=rnd(p,rad) if rad else p; w=p if out else p&l.g; return w if w.area>.5 else p
    for t in T: l.up(piece(t['rect'],t.get('round') or 0,t.get('from',0)>0 and (min(t['rect'])<0 or max(t['rect'])>1)),t.get('top_m') or min(z(t['to']),main),walls(t),z(t['from'])-.9 if t.get('from',0)>1 else None)
    if bk: l.up(piece(bk['rect'],bk.get('round') or 0),H,S.get(bk.get('wall'),MECH),main-1)
    for e in q.get('extra',[]):   # sloping tops: a rectangle whose top runs from one height to another across a or b
        a0,a1,b0,b1=e['rect']; P=np.asarray(l.rect(a0*l.A,a1*l.A,b0*l.B,b1*l.B).exterior.coords)[:-1]; z0,z1=e['top']; Zt=np.array([z0,z1,z1,z0] if e['along']=='a' else [z0,z0,z1,z1],float)+base; lo=base+e.get('from_m',main-1); k=S.get(e.get('wall'),MECH)
        for i in range(4):
            j=(i+1)%4; a,b=P[i],P[j]; l.add([[[*a,lo],[*b,lo],[*b,Zt[j]]],[[*a,lo],[*b,Zt[j]],[*a,Zt[i]]]],k)
        l.add([[[*P[0],Zt[0]],[*P[1],Zt[1]],[*P[2],Zt[2]]],[[*P[0],Zt[0]],[*P[2],Zt[2]],[*P[3],Zt[3]]]],ROOF)
    b=q.get('balconies') or {}
    if b.get('kind') in('corner','full') and b.get('floors'):
        lo,hi=b['floors']; t=max((t for t in T if t['to']>=min(hi,N)),key=lambda t:(t['rect'][1]-t['rect'][0])*(t['rect'][3]-t['rect'][2])); p=piece(t['rect']); a0,a1,b0,b1=t['rect']; n=int(hi-lo+1); d=1.5
        for s in b.get('sides',[]):
            A,B=l.A,l.B; e={'a0':(a0*A-d,a0*A,b0*B,b1*B),'a1':(a1*A,a1*A+d,b0*B,b1*B),'b0':(a0*A,a1*A,b0*B-d,b0*B),'b1':(a0*A,a1*A,b1*B,b1*B+d)}.get(s)
            if not e: continue
            along=0 if s[0]=='b' else 2; L=e[along+1]-e[along]; F=[e] if b['kind']=='full' else [tuple(e[:along])+(u,v)+tuple(e[along+2:]) for u,v in((e[along]+.3,e[along]+min(4,L*.3)),(e[along+1]-min(4,L*.3),e[along+1]-.3))]
            import solids as so
            for f in F:
                R=l.rect(*f)
                for i in range(n): y=base+z(lo+i)-.9; l.add(so.prism(R,y-.22,y,True),SLAB)
    w=q['walls'][max(T,key=lambda t:t['to']*(t['rect'][1]-t['rect'][0]))['wall']]; glass=w.get('material')=='glass' or w['win_w']*w['win_h']>.72; c=np.array(w['color'],float)
    if glass: c=.55*c+.45*np.array([.42,.50,.56])
    return l.done(shade(c,glass),(12,True))
def build(fp,extra,base,only=None):
    import pandas as pd
    A=pd.read_pickle('work/attrs.pkl'); ix={int(b):i for i,b in enumerate(A.bin.values)}; xb={int(e['bin']):k for k,e in enumerate(extra)}; st=Styles()
    for turn in (0,1):     # a wall's paint number is one byte, which leaves room for 160 styles: draw once to collect them, share the closest, draw again
        out={}
        for q in specs():
            b=q['bin']; i=ix.get(b)
            if i is None: k=xb[b]; out[N0+k]=draw(q,extra[k]['g'],extra[k]['base']+.3,st)
            else: out[i]=draw(q,fp[i],base(i),st)
        if len(st.rows)<=160: break
        worst=st.squeeze(160)
    open('site/walls.js','w').write('// Written by bake/tall.py. One row a wall style: color and window spacing, color between floors and floor height, window shape, bands, panes and glass.\nexport const WALLSET = '+json.dumps(st.rows,separators=(',',':'))+';\n'); print('buildings',len(out),'wall styles',len(st.rows)); return out
