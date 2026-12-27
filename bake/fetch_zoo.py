"""Download the zoo enclosures volunteers have mapped on OpenStreetMap (ODbL). Which animal lives where comes from each zoo's own pages: see bake/zoos.py."""
import json, urllib.request, urllib.parse, os, sys
WAYS = [742062934,742062943,1554620825,742062933,742062942,1579066093,1579078231,284841288,284841311,284841289,129147026,129147029,103109955,
 108111423,265347600,108111417,108111425, 742061416,742061422,742061423,742061420,742061418,742061417,742061419,742061421,742061424,742061431,742061433,742061434,255349226,742061426,742061427,742061428,284860837,
 118509567,760417895,760417904,760417905,760417906,760417903,760417908,760417907,760417896,760417900,241846607, 405885379,405885382,405885385,405885389,405885392,405885395,405887233,405887234,405887236, 95168036,1116390885,95167763,1361557430,1361557392]
RELS = [14767356, 23160545]
NODES = [6947022610,14371862647,1852162771,10565304299,14522097909,1240900963,1240901124,1240901027,1240901089,10210762630]
q = f"[out:json][timeout:90];(way(id:{','.join(map(str,WAYS))});rel(id:{','.join(map(str,RELS))});node(id:{','.join(map(str,NODES))}););out geom;"
os.makedirs('raw/zoo', exist_ok=True)
for host in ('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'):
    try:
        r = urllib.request.urlopen(urllib.request.Request(host, urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'nyc-model-build/1.0'}), timeout=100).read(); d = json.loads(r); break
    except Exception as e: print(host, e, file=sys.stderr)
else: raise SystemExit('Overpass did not answer')
got = {(e['type'], e['id']) for e in d['elements']}
for t, L in (('way', WAYS), ('relation', RELS), ('node', NODES)):
    for i in L:
        if (t, i) not in got: print('missing', t, i)
open('raw/zoo/osm.json', 'wb').write(r); print(len(got), 'enclosures and points', d['osm3s']['timestamp_osm_base'])
