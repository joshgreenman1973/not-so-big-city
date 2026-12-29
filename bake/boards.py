"""Billboards and advertising signs -> site/boards.json. Size, height and address come from sign permit applications at the Department of Buildings (data.cityofnewyork.us/d/nyis-y4yr, last updated January 2024),
only those a plan examiner approved or a permit was issued for. Around Times Square, applications still in process of 500 square feet or more count too, marked as such. Billboards mapped in OpenStreetMap (ODbL) are added where no permit stands.
The application gives an area and a height above the curb, not a shape, so width and height are assumed. What the ads show is made up in boards.js."""
import sys; sys.path.insert(0,'bake'); import numpy as np,shapely as sh,pandas as pd,json,re,collections; from escapes import A,G,BT,C,br,ro,xyz,lo,gz,rh,rz,M,ground,pickle
FT=.3048
def walls(o):
    "every wall of a building as (a,b,bottom,top), from the model's own roof tiers"
    W=[]; g0=(A.ggz.iat[o] if np.isfinite(A.ggz.iat[o]) else 0)*FT; rings=[]
    if o in M or br[o]==br[o+1]:
        if sh.is_empty(G[o]): return W
        c=sh.get_coordinates(sh.get_exterior_ring(sh.get_parts(G[o])[0])); top=A.grz.iat[o]*FT if np.isfinite(A.grz.iat[o]) else g0+10; rings=[(c[:-1],np.full(len(c)-1,g0),top,False)]
    else: rings=[(xyz[ro[r]:ro[r+1]]/500.,np.where(np.abs(lo[ro[r]:ro[r+1]])>800000,-1e6,lo[ro[r]:ro[r+1]]/100.),rz[r]/100.,bool(rh[r])) for r in range(br[o],br[o+1])]
    raw=[lo[ro[r]:ro[r+1]] for r in range(br[o],br[o+1])] if len(rings)==br[o+1]-br[o] and o not in M else [None]*len(rings)
    for (X,l,top,hole),q in zip(rings,raw):
        n=len(X)
        if n<3: continue
        cc=((X[:,0]*np.roll(X[:,1],-1)-np.roll(X[:,0],-1)*X[:,1]).sum())>0; use=np.ones(n,bool) if q is None else q!=-999999; run=None
        def flush():
            if run:
                a,b=X[run[0]],X[run[1]]; a,b=(a,b) if cc!=hole else (b,a)
                if np.hypot(*(b-a))>2.5: W.append((*a,*b,max(run[2],g0),top))
        for v in range(n):
            if not use[v]: flush(); run=None; continue
            w=(v+1)%n; e=X[w]-X[v]; L=np.hypot(*e)
            if L<1e-6: continue
            if run:
                d=X[run[1]]-X[run[0]]
                if run[1]==v and (d@e)/(np.hypot(*d)*L+1e-9)>.985 and abs(run[2]-l[v])<1.5: run[1]=w; continue
                flush()
            run=[v,w,float(l[v])]
        flush()
    return W
if __name__=='__main__':
    D=pd.concat([pd.read_json(f'raw/signs/{k}.json',dtype=str) for k in('ad','elec','big')]).drop_duplicates(['job__','doc__']); D=D.apply(lambda c:c.str.strip())
    D['sf']=pd.to_numeric(D.sign_sq_footage,errors='coerce'); D['hc']=pd.to_numeric(D.sign_height_curb,errors='coerce').fillna(0)/12; st=D.job_status_descrp.fillna('')
    D['ok']=np.select([st.str.contains('PERMIT ISSUED|SIGNED OFF'),st.str.contains('EXAM - APPROVED'),st.str.contains('PROCESSED - ENTIRE')],[2,1,0],-1); ad=D.sign_advertising=='ADVERTISING'
    at={int(b):i for i,b in enumerate(A.bin.values) if A.main.iat[i] or True}; D['o']=[at.get(int(b),-1) if str(b).isdigit() else -1 for b in D.bin__]; D=D[D.o>=0]; ad=ad[D.index] if False else (D.sign_advertising=='ADVERTISING')
    c=sh.centroid(G[D.o.values]); X,Y=sh.get_x(c),sh.get_y(c); TS=(np.hypot(X-23260,Y-29560)<620)
    keep=(D.sf>=60)&(D.sf<30000)&ad&((D.ok>=1)|((D.ok==0)&TS&(D.sf>=500))); D=D[keep]; D=D.sort_values(['ok','sf'],ascending=False).drop_duplicates(['o','sf','hc','sign_type']); print('signs',len(D),'buildings',D.o.nunique(),D.ok.value_counts().to_dict(),'Times Sq',int(TS[keep.values].sum()))
    k_,w_,f_,q_=pickle.load(open('work/pl_roadbed.pkl','rb')); RB=sh.make_valid(sh.from_wkb(w_)[np.isin(q_,[350000,350010])]); RT=sh.STRtree(RB); fp=sh.STRtree(G)
    def clash(o,p,no,w,z,h): # another sign of the same building on or right behind this spot
        for q,m,w1,z1,h1 in taken[o]:
            d=p-q; t=np.array([-no[1],no[0]])
            if no@m>.55 and abs(d@no)<9 and abs(d@t)<(w+w1)/2+.4 and z<z1+h1+.4 and z1<z+h+.4: return True
            if no@m<=.55 and np.hypot(*d)<max(w,w1)/2 and z<z1+h1 and z1<z+h and abs(d@no)<w1/2 and abs(d@t)<w/2: return True
        return False
    def road(p,no):
        ln=sh.LineString([p+no*.4,p+no*60]); i=RT.query(ln,'intersects'); d=min((sh.Point(p).distance(ln.intersection(RB[j])) for j in i),default=99.); return d
    def open_(p,no,z,o,far=45.): # how far until a building stands in front at this height
        ln=sh.LineString([p+no*.4,p+no*far]); d=far
        for j in fp.query(ln,'intersects'):
            if j!=o and (A.grz.iat[j]*FT if np.isfinite(A.grz.iat[j]) else 0)>z: d=min(d,sh.Point(p).distance(ln.intersection(G[j])))
        return d
    out=[]; lost=collections.Counter(); taken=collections.defaultdict(list); cache={}
    for r in D.sort_values('sf',ascending=False).itertuples():
        o=r.o; S=r.sf*FT*FT; dig=r.sign_changeable_copy=='Y'; lit=dig or r.sign_illumination=='Y'
        if o not in cache:
            W=[]
            for w in walls(o):
                a,b=np.array(w[:2]),np.array(w[2:4]); L=np.hypot(*(b-a)); u=(b-a)/L; no=np.array([u[1],-u[0]]); p=(a+b)/2; rd=road(p,no); W.append([a,b,L,u,no,w[4],w[5],rd,open_(p,no,max(w[4]+3,min(w[5]-1,w[4]+25)),o,80.) if rd<58 and L>3 else 0.])
            # fronts broken into short pieces: a big sign spans them, so the sides of the building's hull count as walls too
            if not sh.is_empty(G[o]) and W:
                H=sh.get_coordinates(sh.simplify(sh.convex_hull(G[o]),6)); H=H if sh.is_ccw(sh.linearrings(H)) else H[::-1]; bot=min(w[5] for w in W)
                for a,b in zip(H[:-1],H[1:]):
                    L=np.hypot(*(b-a)); u=(b-a)/max(L,1e-6); no=np.array([u[1],-u[0]]); N=[w for w in W if w[4]@no>.75 and -9<((w[0]+w[1])/2-a)@no<7 and -1<((w[0]+w[1])/2-a)@u<L+1 and w[5]<bot+8]
                    if L<8 or sum(w[2] for w in N)<L*.4: continue
                    p=(a+b)/2; rd=road(p,no); top=float(np.average([w[6] for w in N],weights=[w[2] for w in N])); W.append([a,b,L,u,no,bot,top,rd,open_(p,no,min(top-1,bot+20),o,80.) if rd<58 else 0.])
            cache[o]=W
        g=float(ground(*(np.array([sh.get_x(sh.centroid(G[o])),sh.get_y(sh.centroid(G[o]))])))); z0=g+min(max(r.hc*FT,3.2),320)
        if r.sign_type in('ROOF','GROUND') and r.sign_type=='ROOF':
            W=[w for w in cache[o] if w[7]<60]; tops=[w[6] for w in cache[o]]
            if not W or not tops: lost['no wall']+=1; continue
            w=max(W,key=lambda w:w[2]*.4+w[8]); h=min(max((S/2.4)**.5,2.5),14); wd=S/h; p=(w[0]+w[1])/2-w[4]*1.2; z=w[6]+2.2
            if clash(o,p,w[4],wd,z,h): lost['no room']+=1; continue
            taken[o].append((p,w[4],wd,z,h)); out.append([*p,z,np.arctan2(w[4][1],w[4][0]),wd,h,1,dig,lit,r]); continue
        if r.sign_type=='GROUND': lost['ground']+=1; continue
        if int(A.bin.iat[o])==1024727 and r.sf>10000: # the Marriott Marquis screen, which is known to run along its Broadway side
            no=np.array([np.cos(-.434),np.sin(-.434)]); p=np.array([23237.3,29438.2]); h=S/52; taken[o].append((p,no,52.,z0,h)); out.append([*p,z0,-.434,52.,h,0,dig,lit,r]); continue
        best=None
        for asp in (1.,.62,1.6,.4,2.4,0): # 0: as wide as the wall allows
            for q,w in enumerate(cache[o]):
                a,b,L,u,no,lo_,top,rd,op=w
                wd0=(S*1.7*asp)**.5 if asp else L-.8
                if not asp and not .3<wd0**2/(1.7*S)<2.6: continue
                h0=S/wd0
                if rd>58 or L<wd0+.4 or top-lo_<h0+.3: continue
                for z in (z0,z0-h0,z0+h0+.6,z0-2*h0,z0+2*(h0+.6),lo_+3.4):
                    z=max(z,lo_+.2 if lo_>g+2 else g+3.2)
                    if z+h0>top+.2: z=top-h0-.1
                    if z<max(g+2.6,lo_): continue
                    for t in np.linspace(wd0/2+.1,L-wd0/2-.1,max(1,min(9,int((L-wd0)/1.5)+1))) if L>wd0+.6 else [L/2]:
                        if clash(o,a+u*t+no*.35,no,wd0,z,h0): continue
                        v=abs(z-z0)*.6-min(op,60)*.8+abs(np.log(wd0**2/(1.7*S)))*4+abs(t-L/2)*.04
                        if best is None or v<best[0]-1e-6:
                            if open_(a+u*t,no,z+h0*.5,o)<12: continue
                            best=(v,q,t,wd0,z,h0)
        if best is None: lost['no room']+=1; continue
        v,q,t,wd,z,h=best; a,b,L,u,no,*_=cache[o][q]; p=a+u*t+no*.35; taken[o].append((p,no,wd,z,h)); out.append([*p,z,np.arctan2(no[1],no[0]),wd,h,0,dig,lit,r])
    B=[]
    for x,y,z,an,w,h,roof,dig,lit,r in out:
        i=r.o; B.append([round(x,1),round(y,1),round(z,1),round(float(an),3),round(w,1),round(h,1),roof|(2 if dig else 0)|(4 if lit else 0),int(r.ok),round(r.sf),A.addr.iat[i] if isinstance(A.addr.iat[i],str) else '',round(r.hc)])
    # One Times Square's stack of screens, which the permit file has only one unfinished application for: sizes estimated
    B=[b for b in B if '1475 BROADWAY'!=b[9]]; B+=[[23168.6,29219.2,z,1.06,10.,h,6,4,0,'1475 BROADWAY',0] for z,h in((23,14),(38.5,18),(58,12.5),(72,12.))]+[[23159.4,29194.6,z,1.05,12.4,h,6,4,0,'1475 BROADWAY',0] for z,h in((87.5,13),(102,13.5))]
    n=len(B)
    P=np.array([b[:2] for b in B],float); rd_=sh.STRtree(RB); gone=0
    for e in json.load(open('raw/facade/ads.json'))['elements']:
        t=e.get('tags',{}); q=e.get('center',e)
        if t.get('advertising') not in('billboard','screen','board') or t.get('indoor')=='yes' or t.get('location')=='indoor' or 'lat' not in q: continue
        p=planim_=__import__('planim').model(np.array([[q['lon'],q['lat']]]))[0]
        if not (0<p[0]<48000 and 0<p[1]<50000) or np.hypot(*(P-p).T).min()<22: gone+=1; continue
        num=lambda k,d:float(re.sub(r'[^\d.]','',str(t.get(k,''))) or d)
        j=rd_.nearest(sh.Point(p)); near=sh.get_coordinates(sh.shortest_line(sh.Point(p),RB[j]))[1]; d=near-p; s=np.hypot(*d); hid=fp.query(sh.Point(p),'within')
        an=np.arctan2(d[1],d[0]) if s>.5 else 0.; deg=t.get('direction','')
        if re.fullmatch(r'\d+(\.\d+)?',deg): an=np.pi/2-np.radians(float(deg))
        z=float(ground(*p)); two=t.get('sides')=='2'; big=t['advertising']=='billboard'; w,h=(num('width',14.6 if s>18 or len(hid) else 7.),num('height',4.3 if s>18 or len(hid) else 3.2)) if big else (3.,2.)
        if h>9: h=4.3
        base=z+4.5 if not len(hid) else (A.grz.iat[hid[0]]*FT if np.isfinite(A.grz.iat[hid[0]]) else z+6)+1.5
        dig=t.get('animated') in('digital_display','screen','winding_posters') or t.get('display')=='digital' or t['advertising']=='screen'
        if s>55 and not len(hid): base+=4
        # a face along the road is read by drivers coming toward it, so a pole sign stands across the road's direction
        if not len(hid) and not deg: an+=np.pi/2
        B.append([round(p[0],1),round(p[1],1),round(base,1),round(float(an),3),round(min(w,20),1),round(h,1),(8 if not len(hid) else 1)|(2 if dig else 0)|(4 if dig or t.get('lit')=='yes' or big else 0),3,0,'',0])
    # Roof surfaces vary underneath a single sign. Let each support run
    # through the roof to the terrain so the visible portion always meets it.
    for b in B:
        if b[6] & 9: b.append(round(float(ground(*b[:2])),1))
    s=json.dumps(dict(asof='2024-01-03',b=B),ensure_ascii=False,separators=(',',':'),default=lambda v:round(float(v),2)); open('site/boards.json','w').write(s); print(n,'permits placed',len(B)-n,'mapped, already there or outside',gone,'left out',dict(lost),len(s)//1024,'KB'); P=np.array([b[:6] for b in B]); T=np.hypot(P[:,0]-23260,P[:,1]-29560)<620; print('Times Square',T.sum(),'area m2',round((P[T,4]*P[T,5]).sum()))
