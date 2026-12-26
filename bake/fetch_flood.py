"""Flood sources, into raw/flood/: the city's stormwater and future high tide maps, the area Sandy flooded and the FloodNet record. The light-storm map (1.77 inches an hour) comes from New York City Emergency Management's tiled copy, because the open-data file uses a compression our tools can't read."""
import urllib.request,os,sys,zipfile,subprocess,concurrent.futures as cf,time
O='https://data.cityofnewyork.us/'; FILES=[ # address, where it goes, folder to unpack into
 (O+'download/9i7c-xyvv/application%2Fzip','raw/flood/storm/maps.zip','raw/flood/storm/x'),
 (O+'download/xbxf-ev5m/application%2Fzip','raw/flood/ht/maps.zip','raw/flood/ht'),
 (O+'resource/5xsi-dfpx.geojson?$limit=50000','raw/flood/sandy/sandy.geojson',None),
 (O+'resource/kb2e-tjy3.json?$limit=50000','raw/flood/kb2e-tjy3.json',None),
 (O+'resource/aq7i-eu5q.json?$limit=50000','raw/flood/aq7i-eu5q.json',None)]
def grab(url,to,into):
    if not os.path.exists(to):
        os.makedirs(os.path.dirname(to),exist_ok=True); subprocess.run(['curl','-fsSL','--retry','3','-m','600','-A','city-model/1.0','-o',to+'.part',url],check=True); n=os.path.getsize(to+'.part')
        if n<20000: raise SystemExit(f'{url} returned only {n} bytes')
        os.replace(to+'.part',to); print(to,round(n/1e6,1),'MB')
    if into and not any(f.endswith('.gdb') for _,d,_ in os.walk(into) for f in d):
        with zipfile.ZipFile(to) as z:
            root=os.path.realpath(into)
            if any(not os.path.realpath(os.path.join(into,n)).startswith(root) for n in z.namelist()): raise SystemExit('unexpected paths in '+to)
            z.extractall(into)
U='https://tiles.arcgis.com/tiles/8cuieNI8NbqQZQVJ/arcgis/rest/services/DEP_Stormwater_Flood_Limited_SLR_2020s/MapServer/tile/15/'
D='raw/flood/limited/z15'; os.makedirs(D,exist_ok=True)
def one(a):
    y,x=a; p=f'{D}/{y}_{x}.png'
    if os.path.exists(p): return 0
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(U+f'{y}/{x}',headers={'User-Agent':'Mozilla/5.0'}),timeout=20) as r: b=r.read()
            open(p,'wb').write(b); return len(b)
        except urllib.error.HTTPError as e:
            if e.code==404: open(p,'wb').close(); return 0
        except Exception: pass
        time.sleep(.5*2**i)
    return -1
if __name__=='__main__':
    for f in FILES: grab(*f)
    t=time.time(); J=[(y,x) for y in range(12295,12347) for x in range(9624,9677)]
    with cf.ThreadPoolExecutor(8) as ex: r=list(ex.map(one,J))
    print(len(J),'tiles, failed',r.count(-1),'MB',round(sum(x for x in r if x>0)/1e6,2),round(time.time()-t),'s')
