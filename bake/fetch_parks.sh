#!/bin/sh
# Courts, fields and playgrounds. City records: Parks Department athletic facilities and spray showers. OpenStreetMap: pitches, playgrounds and mapped play equipment.
cd "$(dirname "$0")/.." && mkdir -p raw/parks && cd raw/parks
for o in 0 4000; do [ -s athletic_$o.json ] || curl -sS -m 90 -o athletic_$o.json "https://data.cityofnewyork.us/resource/qnem-b8re.json?\$limit=4000&\$offset=$o&\$order=:id"; done
[ -s spray.json ] || curl -sS -m 60 -o spray.json "https://data.cityofnewyork.us/resource/ckaz-6gaa.json?\$limit=5000"
[ -s props.json ] || curl -sS -m 60 -o props.json "https://data.cityofnewyork.us/resource/enfh-gkve.json?\$select=gispropnum,signname&\$limit=5000"
[ -s osm.json ] || curl -sS -m 120 -A "city-model/1.0" -o osm.json --data-urlencode 'data=[out:json][timeout:90];area(3600175905)->.a;(nwr["leisure"~"^(pitch|playground|track|fitness_station|horseshoes|skatepark|miniature_golf)$"](area.a);nwr["playground"](area.a););out tags geom;' https://overpass-api.de/api/interpreter
ls -la
# What each park has, and where the city says its children's play areas are
mkdir -p ../play && cd ../play
[ -s inv.json ] || curl -sS -m 60 -o inv.json "https://data.cityofnewyork.us/resource/86a8-pqby.json?\$limit=60000"
[ -s props.json ] || curl -sS -m 90 -o props.json "https://data.cityofnewyork.us/resource/enfh-gkve.json?\$limit=5000"
[ -s dca.json ] || curl -sS -m 60 -o dca.json "https://data.cityofnewyork.us/resource/j55h-3upk.json?\$limit=5000"
