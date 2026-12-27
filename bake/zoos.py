"""Zoo animals in their enclosures. Writes site/zoo.json, drawn by site/wild.js.

Where: enclosures and points mapped by OpenStreetMap volunteers (bake/fetch_zoo.py). What lives there, and in which months: each zoo's own pages, read Dec. 26, 2026.
How many, and where each one stands, is made up, except where a note says otherwise. A point gets a round yard clear of buildings, roads and ponds."""
import json, sys, pickle, math
import numpy as np, pandas as pd, shapely as sh
sys.path.insert(0, 'bake'); import planim
from wildlife import ground
YEAR=range(1,13); PLAINS=range(4,11); WARM=range(5,11)
B='https://bronxzoo.com/things-to-do/exhibits/'; C='https://centralparkzoo.com/things-to-do/exhibits/'; Q='https://queenszoo.com/things-to-do/exhibits/'; P='https://prospectparkzoo.com/things-to-do/exhibits/'; S='https://www.statenislandzoo.org/meet-the-animals'
OUT='The zoo has them outdoors from about April to early November.'
AP='The zoo lists them here, but this yard isn’t mapped, so its shape and spot are approximate.'
N='https://nyaquarium.com/things-to-do/exhibits/sea-cliffs'; CLIFF='The map doesn’t say which Sea Cliffs pool is whose, so this pairing is a guess.'
# zoo, id or point, title, what's in it [shape, how many], months, extra words, settings
Z=[
 ('Bronx Zoo','n6947022610','Lions',[['Lion',1],['Lioness',3]],PLAINS,OUT,dict(r=17,lazy=.65)),
 ('Bronx Zoo','n14371862647','Nyala',[['Antelope',6]],PLAINS,OUT,dict(r=18)),
 ('Bronx Zoo','n1852162771','African painted dogs',[['Painted dog',5]],PLAINS,OUT,dict(r=14,pace=1.1)),
 ('Bronx Zoo','w1579078231','Giraffes and Grevy’s zebras',[['Giraffe',4],['Zebra',4]],PLAINS,OUT+' '+'The map doesn’t say which African Plains yard holds which animals, so this pairing is a guess.',dict(stand=1,graze=.35)),
 ('Bronx Zoo','w1579066093','Gazelles and ostriches',[['Gazelle',9],['Ostrich',3]],PLAINS,OUT+' '+'The map doesn’t say which African Plains yard holds which animals, so this pairing is a guess.',dict()),
 ('Bronx Zoo','n10565304299','Tigers',[['Tiger',2]],YEAR,'Tiger Mountain has Amur and Malayan tigers.',dict(r=17,lazy=.5)),
 ('Bronx Zoo','w1554620825','Snow leopards',[['Snow leopard',2]],YEAR,'The zoo counts eight in its Himalayan Highlands exhibit, one a cub named Sarka.',dict(lazy=.5)),
 ('Bronx Zoo','w742062943','Brown bears',[['Bear',3]],YEAR,'',dict(lazy=.45)),
 ('Bronx Zoo','r14767356','American bison',[['Bison',9]],YEAR,'',dict()),
 ('Bronx Zoo','w742062934','Geladas and Nubian ibexes',[['Baboon',10],['Ibex',5]],YEAR,'Geladas are monkeys from the highlands of Ethiopia.',dict()),
 ('Bronx Zoo','r23160545','California sea lions',[['Sea lion',5]],YEAR,'',dict(swim=2)),
 ('Bronx Zoo','n14522097909','White rhinoceros',[['Rhino',1]],YEAR,'',dict(r=13)),
 ('Bronx Zoo','@40.85178,-73.87848','Aldabra tortoises',[['Tortoise',3]],range(6,10),'They’re outside Zoo Center from mid-May to September. Their yard isn’t mapped, so this spot is approximate.',dict(r=8,pace=.08,lazy=.6)),
 ('Bronx Zoo','w742062933','Flamingos',[['Flamingo',22]],PLAINS,'They’re out in the warm months.',dict(wade=1,pace=.18)),
 ('Bronx Zoo','w742062942','Cranes',[['Crane',4]],PLAINS,'',dict(wade=1,pace=.25)),
 ('Bronx Zoo','@40.84722,-73.88135','Western lowland gorillas',[['Gorilla',6]],range(3,13),'They’re in Congo Gorilla Forest from March through December. '+AP,dict(r=17,lazy=.55)),
 ('Bronx Zoo','~129147029:0','Patty, an Asian elephant',[['Elephant',1]],WARM,'She’s 57 and the zoo’s only elephant. The Wild Asia monorail passes her yard from May through October. '+AP,dict(r=20,graze=.25,stand=1)),
 ('Bronx Zoo','~129147029:1','Greater one-horned rhinoceros',[['Rhino',2]],WARM,'It’s on the Wild Asia monorail, which runs May through October. '+AP,dict(r=18)),
 ('Bronx Zoo','~129147029:2','Przewalski’s horses',[['Wild horse',5]],WARM,'They’re on the Wild Asia monorail, which runs May through October. '+AP,dict(r=20)),
 ('Central Park Zoo','w108111423','California sea lions',[['Sea lion',4]],YEAR,'',dict(swim=2,top=13.76)),
 ('Central Park Zoo','w265347600','Harbor seals',[['Seal',3]],YEAR,'',dict(swim=2)),
 ('Central Park Zoo','n1240900963','Grizzly bears',[['Bear',2]],YEAR,'They live where the zoo’s polar bears used to.',dict(r=11,lazy=.5)),
 ('Central Park Zoo','n1240901124','Snow leopards',[['Snow leopard',2]],YEAR,'',dict(r=8,lazy=.55)),
 ('Central Park Zoo','n1240901027','Snow monkeys',[['Snow monkey',7]],YEAR,'',dict(r=9)),
 ('Central Park Zoo','n1240901089','Red panda',[['Red panda',1]],YEAR,'The zoo said this exhibit was closed until about Dec. 30, 2026.',dict(r=6,lazy=.6)),
 ('Central Park Zoo','w108111425','Goats, sheep and zebu',[['Goat',5],['Sheep',3],['Zebu',1]],YEAR,'This is the Tisch Children’s Zoo.',dict()),
 ('Queens Zoo','w742061416','Andean bears',[['Andean bear',2]],YEAR,'',dict(lazy=.5)),
 ('Queens Zoo','w742061422','Maned wolves',[['Maned wolf',2]],YEAR,'These two are Aspen and Cedar. They took over the coyotes’ yard in December 2026.',dict()),
 ('Queens Zoo','w742061423','American bison',[['Bison',6]],YEAR,'',dict()),
 ('Queens Zoo','w742061420','Roosevelt elk',[['Elk',2],['Deer',4]],YEAR,'',dict()),
 ('Queens Zoo','w742061418','Canada lynx',[['Lynx',2]],YEAR,'',dict(lazy=.55)),
 ('Queens Zoo','w742061417','Bald eagles',[['Bald eagle',2]],YEAR,'',dict(lazy=.85,pace=.2)),
 ('Queens Zoo','w742061421','California sea lions',[['Sea lion',4]],YEAR,'',dict(swim=2)),
 ('Queens Zoo','w742061424','Southern pudu',[['Pudu',3]],YEAR,'It’s one of the smallest deer in the world.',dict()),
 ('Queens Zoo','w742061431','Chacoan peccaries',[['Peccary',5]],YEAR,'',dict()),
 ('Queens Zoo','w742061433','Sandhill cranes',[['Crane',2]],YEAR,'',dict(pace=.3)),
 ('Queens Zoo','w742061434','American alligators',[['Alligator',2]],WARM,'The zoo closes this exhibit in the cold months.',dict(pace=.1,lazy=.85,stand=1)),
 ('Queens Zoo','w255349226','Trumpeter swans',[['Trumpeter swan',2]],YEAR,'',dict(swim=2)),
 ('Queens Zoo','w742061426','Cattle',[['Cattle',5]],YEAR,'',dict()),
 ('Queens Zoo','w742061427','Sheep',[['Sheep',7]],YEAR,'',dict()),
 ('Queens Zoo','w742061428','Horses',[['Horse',2],['Pony',1]],YEAR,'',dict(stand=1)),
 ('Prospect Park Zoo','w118509567','California sea lions',[['Sea lion',3]],YEAR,'',dict(swim=2)),
 ('Prospect Park Zoo','w760417895','Hamadryas baboons',[['Baboon',8]],YEAR,'',dict()),
 ('Prospect Park Zoo','w760417904','Red panda',[['Red panda',1]],YEAR,'',dict(lazy=.6)),
 ('Prospect Park Zoo','w760417905','Dingoes',[['Dingo',2]],YEAR,'',dict()),
 ('Prospect Park Zoo','w760417906','Emu',[['Emu',2]],YEAR,'',dict(pace=.5)),
 ('Prospect Park Zoo','w760417903','River otters',[['Otter',2]],YEAR,'',dict(pace=.8,lazy=.2)),
 ('Prospect Park Zoo','w760417908','Porcupine',[['Porcupine',1]],YEAR,'',dict(pace=.2,lazy=.6)),
 ('Prospect Park Zoo','w760417907','Tufted deer',[['Tufted deer',2]],YEAR,'',dict()),
 ('Prospect Park Zoo','@40.66590,-73.96560','Barn animals',[['Alpaca',2],['Sheep',3],['Goat',3],['Pig',1]],YEAR,'They’re by the zoo’s barn. Their pens aren’t mapped, so this yard is approximate.',dict(r=13)),
 ('New York Aquarium','w405885379','Southern sea otters',[['Sea otter',3]],YEAR,CLIFF,dict(swim=2)),
 ('New York Aquarium','w405885382','Harbor seals',[['Seal',3]],YEAR,CLIFF,dict(swim=2)),
 ('New York Aquarium','w405885385','California sea lions',[['Sea lion',2]],YEAR,CLIFF,dict(swim=2)),
 ('New York Aquarium','w405885392','African penguins',[['Penguin',14]],YEAR,'The aquarium counted 37 in March 2026. '+CLIFF,dict(dry=1,pace=.25,stand=1,lazy=.3,graze=.2)),
 ('New York Aquarium','w405887233','California sea lions',[['Sea lion',3]],YEAR,'This is the Aquatheater.',dict(swim=2)),
 ('Staten Island Zoo','w95168036','Amur leopard',[['Leopard',1]],YEAR,'',dict(lazy=.55)),
 ('Staten Island Zoo','w1116390885','Red fox',[['Fox',1]],YEAR,'',dict()),
 ('Staten Island Zoo','n10210762630','River otters',[['Otter',2]],YEAR,'',dict(r=6,pace=.8,lazy=.2)),
 ('Staten Island Zoo','w95167763','Porcupine',[['Porcupine',1]],YEAR,'',dict(pace=.2,lazy=.6)),
 ('Staten Island Zoo','w1361557430','Children’s Center animals',[['Pony',1],['Alpaca',1],['Goat',2],['Sheep',2]],YEAR,'',dict()),
]
if __name__=='__main__':
    E={('n' if e['type']=='node' else 'w' if e['type']=='way' else 'r')+str(e['id']):e for e in json.load(open('raw/zoo/osm.json'))['elements']}; D,gz=ground(); to=lambda g:sh.transform(g,planim.model)
    read=lambda n:sh.from_wkb(pickle.load(open(f'work/pl_{n}.pkl','rb'))[1]); walls=sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True)); walls=walls[pd.read_pickle('work/attrs.pkl').height_roof.fillna(0).values>.5]; wt=sh.STRtree(walls); hydro=read('hydro'); ht=sh.STRtree(hydro); bed=read('roadbed'); bt=sh.STRtree(bed)
    tz=np.load('work/trees.npz'); trees=sh.STRtree(sh.points(np.c_[tz['x'],tz['y']]))
    def without(g,t,G,m=0):
        i=t.query(g,predicate='intersects'); return g.difference(sh.union_all(sh.buffer(G[i],m))) if len(i) else g
    big=lambda g: max(getattr(g,'geoms',[g]),key=lambda q:q.area)
    ring=lambda q:[(p['lon'],p['lat']) for p in q]
    def outline(e):
        if e['type']=='relation':
            o=[sh.LineString(ring(m['geometry'])) for m in e['members'] if m.get('role')=='outer']; h=[sh.LineString(ring(m['geometry'])) for m in e['members'] if m.get('role')=='inner']
            g=sh.union_all(list(sh.polygonize(o).geoms)); return g.difference(sh.union_all(list(sh.polygonize(h).geoms))) if h else g
        return sh.make_valid(sh.Polygon(ring(e['geometry'])))
    used=[]
    def spot(line,k):
        """a clear place 32 metres off the monorail, with few trees, away from the ones already used"""
        c=line.centroid; best=None
        for s in np.arange(20,line.length-20,8):
            p=line.interpolate(s); q=line.interpolate(s+2); n=np.array([-(q.y-p.y),q.x-p.x]); n/=np.hypot(*n)
            for side in (1,-1):
                m=np.array([p.x,p.y])+n*side*31; g=sh.Point(*m).buffer(20)
                if wt.query(g,predicate='intersects').size or bt.query(g,predicate='intersects').size or ht.query(g,predicate='intersects').size or any(math.dist(m,u)<70 for u in used) or line.distance(sh.Point(*m))<24: continue
                t=len(trees.query(g,predicate='contains')); w=np.ptp(gz(m[0]+np.array([-16,16,0,0]),m[1]+np.array([0,0,-16,16])))
                if best is None or t*2+w<best[0]: best=(t*2+w,m,t)
        used.append(best[1]); print('  monorail spot',k,np.round(best[1]),'trees',best[2]); return best[1]
    pens=[]; pools=[]; fenced=[]; out=lambda g:[round(v*10) for xy in np.asarray(g.exterior.coords)[:-1] for v in xy]
    for zoo,ref,title,n,mon,more,o in Z:
        o=dict(o); r=o.pop('r',None); swim=o.get('swim'); top=o.pop('top',None)
        if ref[0]=='~': i,k=ref[1:].split(':'); m=spot(to(sh.LineString(ring(E['w'+i]['geometry']))),k); g=sh.Point(*m).buffer(r,6)
        elif ref[0] in '@n': la,lo=map(float,ref[1:].split(',')) if ref[0]=='@' else (E[ref]['lat'],E[ref]['lon']); g=sh.Point(*planim.model(np.array([[lo,la]]))[0]).buffer(r,6)
        else: g=to(outline(E[ref]))
        whole=g; inner=without(g,wt,walls,.8)
        if not swim and not o.get('wade') and not o.get('dry'): inner=without(inner,ht,hydro,.3)
        if ref[0] in '@n~': inner=without(inner,bt,bed,1)
        taken=[g for q,g in fenced if q==zoo and g.intersects(inner)]
        if taken: inner=inner.difference(sh.union_all(taken).buffer(1.5))   # yards don't overlap
        if inner.is_empty or inner.area<.25*whole.area: print('SKIP',zoo,title,'covered by a building or road'); continue
        if swim or o.get('wade'):
            i=ht.query(inner,predicate='intersects'); w=inner.intersection(sh.union_all(hydro[i])) if len(i) else None
            if w is not None and w.area>.2*inner.area: inner=big(w); have=True
            else: have=False
        inner=big(inner); edge=inner; m=min(1.3,math.sqrt(inner.area)*.09); walk=big(inner.buffer(-m)); walk=big(walk.simplify(.25)); c=walk.representative_point()
        z=float(np.median(gz(*np.asarray(sh.segmentize(walk,3).exterior.coords).T)))
        if (swim or o.get('wade')) and (not have or top) and ref[0] in 'wr': 
            hi=float(np.percentile(gz(*np.asarray(sh.segmentize(edge,2).exterior.coords).T),80)); z=top or hi+.12; pools.append([round(z*10),*out(edge.simplify(.2))])
        ex=np.asarray(sh.segmentize(edge.simplify(.2),5).exterior.coords); f=[round(v*10) for (x,y),h in zip(ex,gz(*ex.T)) for v in (x,y,h)]
        if not swim: fenced.append((zoo,edge))
        mask=sum(1<<(q-1) for q in mon); a,b,c2,d=walk.bounds
        note=f'{zoo}. '+(more+' ' if more else '')+('The zoo’s site lists this animal. ' if ref[0] in '@~' else f'The zoo’s site lists '+('this animal' if len(n)==1 and n[0][1]==1 else 'these animals')+', and OpenStreetMap volunteers mapped the spot. ')+('How it moves is made up.' if n[0][0]=='Elephant' else 'How many you see, and what they’re doing, is made up.')
        pens.append(dict(zoo=zoo,name=title,x=round(c.x,1),y=round(c.y,1),z=round(z,2),m=mask,n=n,P=[v/10 for v in out(walk)],box=[round(v,1) for v in (a,b,c2,d)],F=[] if swim or o.get('wade') else f,note=note,id=len(pens)*131+7,**{k:v for k,v in o.items() if k not in('wade','dry')},**({'flat':1} if swim or o.get('wade') else {})))
        print(f'{zoo:20} {title:32} {round(walk.area):6} m2 z {z:.1f}',''.join('x' if mask>>q&1 else '.' for q in range(12)),flush=True)
    json.dump({'read':'2026-12-26','map':'2026-12-27','pages':[B,C,Q,P,N,S],'pens':pens,'pools':pools},open('site/zoo.json','w'),separators=(',',':'),ensure_ascii=False); import os; print(len(pens),'yards',sum(k for p in pens for _,k in p['n']),'animals',len(pools),'pools drawn',os.path.getsize('site/zoo.json')//1024,'KB')
