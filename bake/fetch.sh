#!/bin/zsh
# Download every city dataset the model is built from. Safe to re-run: finished files are skipped.
cd "$(dirname $0)/../raw"
D=https://data.cityofnewyork.us/resource
get(){ # id name select
  [[ -s $2.csv.gz ]] && return
  for try in 1 2 3 4 5; do
    curl -sS -m 1500 --compressed -G "$D/$1.csv" --data-urlencode "\$select=$3" --data-urlencode "\$limit=3000000" -w "%{http_code}" -o $2.csv > $2.code 2>$2.err
    if [[ $(cat $2.code) == 200 && $(wc -l < $2.csv) -gt 1 ]]; then gzip -f $2.csv; rm -f $2.code $2.err; echo "ok $2"; return; fi
    sleep $((try*15))
  done; echo "FAIL $2 $(cat $2.code)"; }
case $1 in
 a) get 5zhs-2jue buildings "the_geom,name,bin,doitt_id,base_bbl,construction_year,feature_code,geom_source,ground_elevation,height_roof,last_edited_date,last_status_type,mappluto_bbl";;
 b) get 64uk-42ks pluto "bbl,address,bldgclass,landuse,numfloors,unitsres,unitstotal,yearbuilt,yearalter1,yearalter2,histdist,landmark,numbldgs,borocode,bldgarea,comarea,retailarea,version"
    get hn5i-inap trees "location,dbh,tpstructure,tpcondition,genusspecies";;
 c) get i36f-5ih7 roadbed "the_geom,feat_code,sub_code,status"
    get 52n9-sdep sidewalk "the_geom,feat_code,sub_code,status";;
 d) for x in "ees7-4ufv median" "pjs3-c3z5 hydro" "y6ja-fw4f park" "b7j8-z8a7 openspace" "7cgt-uhhz parking" "p9cw-7gsv boardwalk" "ue2e-9jm2 plaza" "r9cu-9r7b transstruct" "dwer-xbgx railstruct" "anc7-97cy railline" "6hbv-tek4 hydrostruct" "6uj9-35vn pools" "92m5-3pwp miscstruct" "s2pi-ccum retaining"; do set -- ${=x}; get $1 $2 "*"; done;;
 e) get x748-37q7 coolingtowers "the_geom,bin,status"
    get 5bgh-vtsn hydrants "latitude,longitude"
    get 2w2g-fk3i catchbasins "latitude,longitude"
    get t4f2-8md7 shelters "latitude,longitude,on_street,cross_stre"
    get esmy-s8q5 seats "*"
    get s4kf-3yrf linknyc "latitude,longitude,planned_kiosk_type,link_installation_status"
    get gpmc-yuvp lpc "bin,bbl,des_addres,date_combo,arch_build,style_prim,mat_prim,mat_sec,build_type,build_nme,hist_dist,altered"
    get gjm4-k24g tanks "bin,reporting_year,tank_num,inspection_performed"
    get bsin-59hv bes "bin,z_grade,z_floor,subgrade,notes1,latitude,longitude";;
 f) mkdir -p subway/gtfs bus ferry/e7cdaf ferry/si   # timetables and the subway's tracks
    curl -sSL -o subway/gtfs_subway.zip https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip && unzip -oq subway/gtfs_subway.zip -d subway/gtfs
    for b in b bx m q si busco; do mkdir -p bus/gtfs_$b; curl -sSL -o bus/$b.zip https://rrgtfsfeeds.s3.amazonaws.com/gtfs_$b.zip && unzip -oq bus/$b.zip -d bus/gtfs_$b; done
    curl -sSL -o ferry/n.zip https://nycferry.connexionz.net/rtt/public/utility/gtfs.aspx && unzip -oq ferry/n.zip -d ferry/e7cdaf
    curl -sSL -A Mozilla/5.0 -o ferry/s.zip https://www.nyc.gov/html/dot/downloads/misc/siferry-gtfs.zip && unzip -ojq ferry/s.zip -d ferry/si
    echo 'Also needed by hand, from data.ny.gov: dyuj-5if7 (tracks) as subway/lrs.gdb.zip, vkng-7ivg (station outlines) as subway/env.json, 39hk-dx4f (stations) as subway/stations.json';;
esac
