"""One day of ship positions around New York City, from NOAA's Nationwide Automatic Identification System file for June 22, 2024 (public domain, CC0): 8 p.m. June 21 to 8 p.m. June 22, New York time.
The 2026 files give tracks without a time at each point, so they can't be replayed. Later daily files with times aren't posted."""
import sys; sys.path.insert(0,'bake'); import os,pyarrow.parquet as pq,pyarrow as pa,shapely as sh; from ranged import Ranged; from concurrent.futures import ThreadPoolExecutor
U='https://ocmgeodatastor1.blob.core.windows.net/marinecadastre/ais2024/ais-2024-06-22.parquet'; B=(-74.30,40.47,-73.69,40.93); C=['mmsi','base_date_time','sog','cog','heading','vessel_name','vessel_type','status','length','width','geometry']
m=pq.ParquetFile(Ranged(U)).metadata
def part(i):
    t=pq.ParquetFile(Ranged(U)).read_row_group(i,columns=C); p=sh.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)); x,y=sh.get_x(p),sh.get_y(p); k=pa.array((x>B[0])&(x<B[2])&(y>B[1])&(y<B[3])); return t.append_column('x',pa.array(x)).append_column('y',pa.array(y)).drop_columns('geometry').filter(k)
with ThreadPoolExecutor(4) as ex: t=pa.concat_tables(ex.map(part,range(m.num_row_groups)))
os.makedirs('raw/ships',exist_ok=True); pq.write_table(t,'raw/ships/day.parquet'); print(t.num_rows,'positions near the city')
