"""Pull one day of recorded flights near the city from adsb.lol's public archive (Open Database License) into raw/air/day.jsonl.gz.

The archive for a day is a tar split in two, about 2.6 GB. It is read as a stream and only aircraft that came near the city are kept.
A release runs on Greenwich time, so 2026-12-17 covers 7 p.m. Dec. 16 to 7 p.m. Dec. 17 in New York."""
import gzip, json, re, subprocess, sys, tarfile, zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

DAY=sys.argv[1] if len(sys.argv)>1 else '2026.12.17'
BOX=(40.38,41.02,-74.36,-73.58)
NEAR=re.compile(rb',4(?:0\.[3-9]|1\.0)\d*,-7(?:4\.[0-3]|3\.[5-9])')

def pick(blob):
    try: raw=gzip.decompress(blob)
    except (OSError,EOFError,zlib.error): return None
    if not NEAR.search(raw): return None
    d=json.loads(raw); base=d['timestamp']; out=[]
    for p in d['trace']:
        if p[1] is None or not(BOX[0]<p[1]<BOX[1] and BOX[2]<p[2]<BOX[3]): continue
        x=p[8] or {}
        out.append([round(base+p[0],1),p[1],p[2],p[3],p[10] if len(p)>10 else None,p[4],p[5],p[6],(x.get('flight') or '').strip(),x.get('category')])
    if len(out)<3: return None
    return json.dumps(dict(hex=d['icao'],r=d.get('r'),t=d.get('t'),desc=d.get('desc'),op=d.get('ownOp'),flags=d.get('dbFlags',0),p=out))

def main():
    tag=f'v{DAY}-planes-readsb-prod-0'; root=f'https://github.com/adsblol/globe_history_{DAY[:4]}/releases/download/{tag}/{tag}.tar.'
    Path('raw/air').mkdir(parents=True,exist_ok=True)
    feed=subprocess.Popen(['curl','-fsSL','--retry','3','-A','nyc-model-build/1.0',root+'aa',root+'ab'],stdout=subprocess.PIPE,bufsize=1<<22)
    seen=kept=0
    with gzip.open('raw/air/day.jsonl.gz','wt') as f, ProcessPoolExecutor(5) as pool, tarfile.open(fileobj=feed.stdout,mode='r|',bufsize=1<<20) as tar:
        batch=[]
        def flush():
            nonlocal kept
            for r in pool.map(pick,batch,chunksize=40):
                if r: f.write(r+'\n'); kept+=1
            batch.clear()
        for m in tar:
            if not m.isfile() or 'trace_full_' not in m.name: continue
            batch.append(tar.extractfile(m).read()); seen+=1
            if len(batch)>=4000: flush(); print(seen,'aircraft read,',kept,'near the city',flush=True)
        flush()
    feed.wait(); print('done',seen,kept,'curl',feed.returncode)
    if feed.returncode or kept<500: sys.exit('the archive looks incomplete')
if __name__=='__main__': main()
