#!/bin/zsh
# Download the six public lists that bake/shops.py builds the storefronts from. Safe to run again: finished files are skipped.
cd "$(dirname $0)/.."; mkdir -p raw/shops; cd raw/shops
CITY=https://data.cityofnewyork.us/resource STATE=https://data.ny.gov/resource
get(){ # file, address, then the query's parts
  local f=$1 u=$2; shift 2; [[ -s $f ]] && { echo "have $f"; return; }; local a=(); for p in "$@"; do a+=(--data-urlencode "$p"); done
  for try in 1 2 3; do curl -sS -m 600 --compressed -G "$u" "${a[@]}" -o $f.part && [[ $(head -c 1 $f.part) == "[" && $(wc -c < $f.part) -gt 1000 ]] && { mv $f.part $f; echo "ok $f"; return; }; sleep $((try*10)); done; echo "FAIL $f"; }
# OpenStreetMap, by way of the Overpass service: shops, restaurants, banks and other places at street level in New York City
if [[ ! -s osm.json ]]; then cat > q.txt <<'Q'
[out:json][timeout:170];area(3600175905)->.a;(nwr["shop"](area.a);nwr["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|pharmacy|bank|clinic|dentist|doctors|veterinary|post_office|cinema|nightclub|bureau_de_change|money_transfer|childcare|laundry|theatre)$"](area.a);nwr["craft"](area.a);nwr["office"~"^(estate_agent|insurance|tax_advisor|travel_agent|lawyer)$"](area.a);nwr["leisure"~"^(fitness_centre|dance|amusement_arcade)$"](area.a);nwr["disused:shop"](area.a);nwr["disused:amenity"](area.a););out center tags;
Q
  curl -sS -m 200 --data-urlencode data@q.txt https://overpass-api.de/api/interpreter -o osm.part && python3 -I -c "import json;assert len(json.load(open('osm.part'))['elements'])>50000" && mv osm.part osm.json && echo "ok osm.json" || echo "FAIL osm.json"; fi
# the city's storefront registry (Department of Finance), restaurant inspections and consumer licenses
for o in 0 50000; do get reg$o.json $CITY/92iy-9c3n.json "\$select=borough_block_lot,bin,latitude,longitude,property_number,property_street,unit,primary_business_activity,vacant_on_12_31,property_street_address_or" "\$where=reporting_year='2025' and filing_due_date='2026-06-01T00:00:00.000'" "\$order=:id" "\$limit=50000" "\$offset=$o"; done
get rest.json $CITY/43nn-pn8j.json "\$select=camis,dba,cuisine_description,bin,latitude,longitude,max(inspection_date) as last" "\$group=camis,dba,cuisine_description,bin,latitude,longitude" "\$limit=60000"
get lic.json $CITY/w7w3-xahh.json "\$where=license_status='Active' and license_type='Premises'" "\$limit=60000"
# the state's food store and liquor licenses
get food.json $STATE/9a8c-vfzj.json "\$where=upper(county) in('NEW YORK','KINGS','QUEENS','BRONX','RICHMOND')" "\$limit=60000"
get sla.json $STATE/9s3h-dpkz.json "\$where=upper(premisescounty) in('NEW YORK','KINGS','QUEENS','BRONX','RICHMOND')" "\$limit=60000"
