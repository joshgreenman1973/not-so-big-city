"""Stream the city's 2014 CityGML survey (13.7 GB) out of its zip into compact arrays, one file per delivery area.
Coordinates: EPSG:2263 US survey feet, NAVD88 feet -> kept in feet as float64->int32 hundredths, no smoothing, no simplification."""
import zipfile, sys, re, numpy as np, time
from array import array
from multiprocessing import Pool
Z='raw/DA_WISE_GML.zip'
KIND={b'<bldg:RoofSurface':0,b'<bldg:WallSurface':1,b'<bldg:GroundSurface':2,b'<bldg:ClosureSurface':3,b'<bldg:OuterFloor':4,b'<bldg:OuterCeil':5}
def run(name):
    t=time.time(); tag=re.search(r'DA(\d+)_',name).group(1)
    V=array('d'); ring_n=array('i'); ring_hole=array('b'); ring_kind=array('b'); ring_b=array('i'); bins=array('q'); doitt=array('q')
    b=-1; kind=9; hole=0; want=None; other={}
    with zipfile.ZipFile(Z).open(name) as f:
        # areas 1-6 are indented and put the coordinates on their own line; areas 7-20 are flat
        for ln in f:
            ln=ln.lstrip(); c=ln[:19]
            if c.startswith(b'<gml:posList>'):
                s=ln[13:]
                while b'</gml' not in s: s+=b' '+next(f)
                a=np.array(s[:s.rfind(b'</gml')].split(),dtype=np.float64)
                a=a[:len(a)//3*3]; V.frombytes(a.tobytes()); ring_n.append(len(a)//3); ring_hole.append(hole); ring_kind.append(kind); ring_b.append(b)
            elif c.startswith(b'<gen:value>'):
                if want is not None and b>=0:
                    v=ln[11:ln.rfind(b'</gen')].strip()
                    try: v=int(v)
                    except: v=0
                    if want==0 and bins[b]==0: bins[b]=v
                    elif want==1 and doitt[b]==0: doitt[b]=v
                want=None
            elif c.startswith(b'<gen:stringAttribut'):
                want=0 if b'"BIN"' in ln else 1 if b'"DOITT_ID"' in ln else None
            elif c.startswith(b'<gml:interior'): hole=1
            elif c.startswith(b'<gml:exterior'): hole=0
            elif c.startswith(b'<bldg:Building ') or c.startswith(b'<bldg:Building>'):
                b+=1; bins.append(0); doitt.append(0); kind=9
            elif c.startswith(b'<bldg:'):
                k=ln.split(b' ',1)[0].rstrip(b'>\r\n')
                if k in KIND: kind=KIND[k]
                elif k not in (b'<bldg:boundedBy',b'<bldg:lod2MultiSurface'): other[k]=other.get(k,0)+1
    v=np.frombuffer(V,dtype=np.float64).reshape(-1,3)
    np.savez(f'work/gml/{tag}.npz',v=np.round(v*100).astype(np.int32),n=np.array(ring_n,np.int32),hole=np.array(ring_hole,np.int8),kind=np.array(ring_kind,np.int8),b=np.array(ring_b,np.int32),bin=np.array(bins),doitt=np.array(doitt))
    return tag,b+1,len(ring_n),len(v),dict(zip(*[x.tolist() for x in np.unique(np.array(ring_kind),return_counts=True)])),int(sum(ring_hole)),other,round(time.time()-t)
if __name__=='__main__':
    names=[i.filename for i in sorted(zipfile.ZipFile(Z).infolist(),key=lambda i:-i.file_size) if i.filename.endswith('.gml') and (len(sys.argv)<2 or re.search(r'DA(\d+)_',i.filename).group(1) in sys.argv[1:])]
    with Pool(8) as p:
        for r in p.imap_unordered(run,names): print(*r,flush=True)
