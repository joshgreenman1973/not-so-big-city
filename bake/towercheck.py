"""Verify recent buildings in the packed site after reshape.py and far.py.
Usage: .venv/bin/python bake/towercheck.py [review.csv]
Requires the local bake data. The optional queue is for human review. A
single height is a reason to check a photograph, not proof of an error.
"""
import csv
import gzip
import json
from pathlib import Path
import sys
from urllib.parse import quote_plus

import numpy as np
from only import read, unpack
from recent_towers import PAINT, FAR_TINT


def elevations(data):
    """Max in centimetres over the base. Handle both rings and triangle meshes."""
    nr=data('nr').astype(int)
    roofs=data('rz').astype(int)&65535
    h=np.zeros(len(nr),int)
    np.maximum.at(h,np.repeat(np.arange(len(nr)),nr),roofs)
    mi=data('mi').astype(int)&65535
    if not len(mi):
        mi=data('mi2').astype(int)
    if len(mi):
        z=data('mv')[2::3].astype(int)&65535
        np.maximum.at(h,np.repeat(mi[::2],mi[1::2]),z)
    return h


def far_check(man, extra):
    # The overview omits BINs. Confirm the order using the base elevations,
    # then check each added building in the actual compressed overview or
    # secondary box stream. The boxes use the oriented footprint centre.
    import shapely as sh
    from collections import defaultdict
    t=np.load('work/btile.npy')
    n=len(t)
    candidates=defaultdict(list)
    hidden=set(read('work/pools.pkl')['gone'])
    for i,base,_,_,_,parts in read('work/far.pkl'):
        if i in hidden: continue
        if i<n:
            if not parts: continue
            x,y=t[i]
        else:
            e=extra[i-n]
            c=e['g'].centroid
            x,y=int(c.x//500),int(c.y//500)
        candidates[x//4,y//4].append((i,round(base*20),bool(parts)))
    city=Path('site/city0.bin').read_bytes()
    seen=set()
    for x,y,offset,size,small,*_ in man['blocks']:
        rows=candidates[x,y]
        data=unpack(city[offset:offset+size])
        big=[(i,z) for i,z,parts in rows if parts]
        assert np.array_equal(data('base'),[z for i,z in big]),(x,y,'order')
        h=elevations(data)
        for j,(i,z) in enumerate(big):
            if i<n: continue
            assert h[j]>0,(i,'far')
            seen.add(i-n)
        layers=[data]
        if small: layers.append(unpack(Path(f'site/far/{x}_{y}.bin').read_bytes()))
        for i,z,parts in rows:
            if parts: continue
            c=sh.oriented_envelope(extra[i-n]['g']).centroid
            xy=np.rint((np.array([c.x,c.y])-[2000*x+1000,2000*y+1000])*20)
            assert any(np.any((g('bx').reshape(-1,2)==xy).all(1)&(g('bb')==z)&(g('bh')>0))
                       for g in layers),(i,'box')
            seen.add(i-n)
    assert seen==set(range(len(extra))),('missing from far view',set(range(len(extra)))-seen)
    return len(seen)


def audit(out=None):
    root=Path('site')
    man=json.loads((root/'manifest.json').read_text())
    extra=read('work/newer/fix.pkl')['extra']
    expected={int(e['bin']) for e in extra}
    assert len(expected)==len(extra)
    print('Overview verified',far_check(man,extra),'added buildings',flush=True)
    # Current records, including a valid color fallback when none is in the tile.
    fb=gzip.decompress((root/'facade.bin').read_bytes())
    n=int.from_bytes(fb[:4],'little')
    index=json.loads(fb[4:4+n])
    colors=np.frombuffer(fb,np.uint8,offset=4+n)
    seen=set()
    checked=set()
    glass=0
    queue=[]
    for tile in man['tiles']:
        d=unpack((root/'t'/f'{tile}.bin').read_bytes())
        b=d('bin')
        if not b.size: continue
        year=d('year')
        h=elevations(d)/100-d('gr')*.05
        m=d('mat')
        o,count=index[tile]
        assert count==len(b),(tile,'wall order')
        m=np.where(m,m,colors[o:o+count]).astype(int)
        glass+=int(((m>=76)&((m-16)%60>=31)&((m-16)%60<39)&(year>=1990)&(h>=36)).sum())
        nr=d('nr')
        for i,bin_ in enumerate(b):
            if bin_ in expected:
                assert h[i]>0,(tile,bin_,'missing up close')
                seen.add(int(bin_))
            if bin_ in PAINT or bin_ in FAR_TINT:
                assert h[i]>80,(tile,bin_,'tower height')
                if bin_ in PAINT:
                    assert PAINT[bin_][0] in d('mc'),(tile,bin_,'finish')
                checked.add(int(bin_))
        if not out: continue
        # Deliberately skip monuments, stepped towers and individually
        # illustrated buildings. Use the packed year, not a permit date.
        ids=np.flatnonzero((year>=2018)&(h>=35)&(nr==1)&(b%1000000!=0))
        if not len(ids): continue
        addr=json.loads(gzip.decompress((root/'d'/f'{tile}.bin').read_bytes()))
        starts=np.r_[0,np.cumsum(d('rn').astype(int)&65535)]
        rings=np.r_[0,np.cumsum(nr)]
        xy=d('v').reshape(-1,2)*.02+(np.array(list(map(int,tile.split('-'))))+.5)*500
        for j in ids:
            r=rings[j]; v=xy[starts[r]:starts[r+1]]
            if len(v)<3 or int(b[j]) in FAR_TINT: continue
            x,y=np.rint((v.min(0)+v.max(0))*.5).astype(int)
            rec=addr[j] or []
            name=(rec[0] if rec else '') or ''
            dist=int(max(310,4.55*h[j]))
            bin_=int(b[j])
            link=f'https://joshgreenman1973.github.io/not-so-big-city/#{x},{y},{dist},35,38,0,195,865,f,2026,0,{bin_},{x},{y}'
            borough=['','Manhattan','Bronx','Brooklyn','Queens','Staten Island']
            area=borough[bin_//1000000] if 1<=bin_//1000000<=5 else ''
            evidence='mapped shade' if m[j]>=136 else 'filed or mapped material' if m[j]>=76 else 'estimate' if m[j]>=16 or not m[j] else 'landmark file'
            queue.append([bin_,area,name,int(year[j]),round(h[j],1),evidence,link,
                f'https://data.cityofnewyork.us/resource/5zhs-2jue.json?bin={bin_}',
                'https://newyorkyimby.com/?s='+quote_plus(name+' '+area) if name else ''])
    assert seen==expected,('missing close',expected-seen)
    assert checked==set(PAINT)|set(FAR_TINT)
    print('Close view verified',len(seen),'added buildings,',len(checked),'tower profiles,',glass,'tall modern glass candidates')
    if out:
        with open(out,'w',encoding='utf-8-sig') as f:
            w=csv.writer(f)
            w.writerow(['BIN','Borough','Address on file','Year on file','Model height (m)','Wall evidence','Open 3D','City footprint lookup','YIMBY search'])
            w.writerows(sorted(queue,key=lambda x:-x[4]))
        print('One-height records for review',len(queue))


if __name__=='__main__':
    audit(*sys.argv[1:])
