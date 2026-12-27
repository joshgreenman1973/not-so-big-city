#!/bin/zsh
# Download the timetables, tracks and platforms that bake/tracks.py rail and bake/rail.py need. Finished files are skipped.
cd "$(dirname $0)/.."; mkdir -p raw/rail; cd raw/rail
get(){ [[ -s $1.zip ]] || { curl -sSL -m 180 -A "city-model/1.0" -o $1.part "$2" && unzip -tq $1.part >/dev/null && mv $1.part $1.zip || { echo "FAIL $1"; return; }; }; mkdir -p $1; unzip -oq $1.zip -d $1; echo "ok $1"; }
get lirr https://rrgtfsfeeds.s3.amazonaws.com/gtfslirr.zip
get mnr https://rrgtfsfeeds.s3.amazonaws.com/gtfsmnr.zip
get amtrak https://content.amtrak.com/content/gtfs/GTFS.zip
get njt https://www.njtransit.com/rail_data.zip
get path2 https://files.mobilitydatabase.org/mdb-3696/latest.zip      # PATH, as kept by the Mobility Database
get airtrain https://files.mobilitydatabase.org/mdb-522/latest.zip    # AirTrain JFK, archived; its own dates end in 2021
# OpenStreetMap, by way of the Overpass service: tracks, platforms and the tram
[[ -s osm.json ]] || for h in overpass-api.de overpass.kumi.systems; do
  curl -sS -m 95 -A "city-model/1.0" --data-urlencode 'data=[out:json][timeout:90];(way["railway"~"^(rail|light_rail|subway|monorail)$"](40.49,-74.27,40.93,-73.68);way["aerialway"](40.74,-73.98,40.78,-73.93);node["aerialway"](40.74,-73.98,40.78,-73.93);way["railway"="platform"](40.49,-74.27,40.93,-73.68);node["railway"="station"](40.49,-74.27,40.93,-73.68););out tags geom;' -o osm.part https://$h/api/interpreter
  python3 -I -c "import json;assert len(json.load(open('osm.part'))['elements'])>10000" && mv osm.part osm.json && echo "ok osm.json" && break; done
