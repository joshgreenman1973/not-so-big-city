"""New Jersey's side of the water, for bake/nj.py -> raw/nj/. Building outlines, heights, roads, water and parks are from Overture Maps, which joins OpenStreetMap, Microsoft and others.
Ground heights are the U.S. Geological Survey's, by way of Mapzen's terrain tiles on Amazon's open data program. The state line is the Census Bureau's."""
import sys,json,subprocess,os,math; from concurrent.futures import ThreadPoolExecutor; import pyarrow.dataset as ds,pyarrow.fs as fs,pyarrow.compute as pc,pyarrow.parquet as pq
REL='2026-11-18.0'; W,S_,E,N=-74.32,40.47,-73.87,40.99
def get(theme,typ,cols):
    s3=fs.S3FileSystem(anonymous=True,region='us-west-2'); d=ds.dataset(f'overturemaps-us-west-2/release/{REL}/theme={theme}/type={typ}/',filesystem=s3,format='parquet'); b=lambda k:pc.field('bbox',k)
    t=d.to_table(columns=[c for c in cols if c in d.schema.names],filter=(b('xmin')<E)&(b('xmax')>W)&(b('ymin')<N)&(b('ymax')>S_)); pq.write_table(t,f'raw/nj/{typ}.parquet'); print(typ,t.num_rows,flush=True)
def tile(a):
    z,x,y=a; f=f'raw/nj/dem/{z}_{x}_{y}.png'
    if not os.path.exists(f): subprocess.run(['curl','-fsS','--retry','3','-m','40','-A','city-model/1.0','-o',f,f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],check=True)
JOBS=[('buildings','building',['geometry','height','num_floors','class','subtype','sources']),('transportation','segment',['geometry','subtype','class']),('base','water',['geometry','subtype','class']),('base','land_use',['geometry','subtype','class'])]
if __name__=='__main__':
    os.makedirs('raw/nj/dem',exist_ok=True); z=13; f=lambda lo,la:(int((lo+180)/360*2**z),int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*2**z)); (x0,y0),(x1,y1)=f(W,N),f(E,S_)
    with ThreadPoolExecutor(12) as p: list(p.map(tile,[(z,x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]))
    print('ground tiles',len(os.listdir('raw/nj/dem')))
    with ThreadPoolExecutor(4) as p: list(p.map(lambda j:get(*j),JOBS))
    q='https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/0/query?where=STUSAB%3D%27NJ%27&outFields=NAME&outSR=4326&f=geojson&returnGeometry=true'   # the state's outline
    if not os.path.exists('raw/nj/state.json'): subprocess.run(['curl','-fsS','-m','60','-A','city-model/1.0','-o','raw/nj/state.json',q],check=True)
