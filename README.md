# The (not so) big city

**[Open the model](https://joshgreenman1973.github.io/not-so-big-city/)**

A three-dimensional model of the five boroughs that runs in a web browser: 1,082,840 buildings, the ground beneath them and the harbor floor, with subway trains, railroad trains and ferries on their timetables, buses at their live positions, simulated traffic, emergency vehicles and people on foot, planes and helicopters, flood maps, a choice of weather, seasons, street lights, hydrants and other street objects, and windows that light up and go dark through the night. You can look out from a window, see when a spot gets sun and watch the city fill in by year built.

Buildings, ground, bridges and trees are measured. Hydrants, traffic lights and most other street objects stand at published positions. Most street lights, subway tunnel depths, flood depths and the positions of sidewalk sheds are estimates. Cars, trucks, bikes, emergency vehicles, people on foot, lit windows and weather are simulated. Bricks, window frames, wear and the look of trains and boats are drawn. [METHODOLOGY.md](METHODOLOGY.md) gives the source of each part, how it was checked and what is missing.

## Why do this

New York City is too big to see, so people keep making small versions of it. This one puts the city's public records in one place, where anyone can look around. [METHODOLOGY.md](METHODOLOGY.md#why-do-this) says more.

## Run it

`site/` is a static site with no build step. Serve that folder with any web server. The one here also passes on live aircraft positions from adsb.fi, for personal use:

    python3 bake/serve.py 8931

## Rebuild it

The data comes from public files. `bake/fetch.sh` downloads the city, MTA and ferry files into `raw/`; the laser scan and the city's 3D building model are fetched separately, as described at the top of `bake/lidar.py` and `bake/parse_gml.py`. The scripts in `bake/` then write everything in `site/`:

1. `parse_gml.py`, `planim.py`, `attributes.py`, `merge.py`, `lidar.py`, `roofs.py`, `terrain.py`, `harbor.py`, `bridges.py`, `trees.py`, `tanks.py` measure the city.
2. `tiles.py`, `far.py`, `ground.py`, `pack_misc.py` (always after `far.py`), `tankpack.py`, `glow.py` pack it for the browser. Then `cables.py` and `bridge_skin.py` (always after `pack_misc.py`) finish the bridges, and `years.py` counts buildings by year.
3. `tracks.py`, `trains.py`, `buses.py`, `pack_service.py`, `ferries.py` build the subway, buses and ferries.
4. `fetch_traffic.py` downloads traffic counts, traffic lights and street objects, and `fetch_street.py` the lists behind light timing, LinkNYC, bike and bus lanes and subway entrances. `traffic.py` packs them, with help from `bikelanes.py`, `stopsigns.py` and `curbs.py`. It needs the city's sign records first: `python bake/signs.py --fetch`. `node bake/flowcheck.mjs x y radius seconds hour` tests how the simulated traffic behaves; `method.py` reads its results from `work/flow/`.
5. `fetch_flights.py` streams one recorded day of flights (about 2.6 GB, of which it keeps only aircraft near the city) and `flights.py` packs it.
6. `fetch_flood.py` and `fetch_tides.py` download the flood maps, the FloodNet record and NOAA's tide levels. `python bake/flood.py masks`, then `flood.py` with each map's name, then `flood.py index` build the water. `sensors.py` packs the street sensors.
7. `fetch_sheds.py` and `sheds.py` place the sidewalk sheds.
8. `residents.py` (always after `tiles.py`) estimates how many people live in each building and writes it onto the building records. It needs 2020 census counts by block (`raw/census/pl_005.json` and so on, from the Census Bureau's P.L. 94-171 file, with a free key) and the city's 2020 census block map (`raw/census/blocks.geojson`, NYC Open Data wmsu-5muw).
9. `fetch_shops.sh` downloads six public lists of businesses into `raw/shops/`, and `shops.py` (after `tiles.py` and `sheds.py`) merges them, matches them to buildings and gives each a stretch of wall. `deliver.py` (after `shops.py`, `residents.py` and `traffic.py`) ties restaurants and homes to the street for the delivery riders. `node bake/ridercheck.mjs x y minutes hour` tests how the riders behave; `method.py` reads its results from `work/flow/`.
10. `people.py` (after `traffic.py`) packs MIT's foot-traffic model, which has to be downloaded by hand from the [City Form Lab](https://cityform.mit.edu/projects/nycwalks) into `raw/ped/`. `node bake/walkcheck.mjs x y radius seconds hour` tests how the simulated crowds behave.
11. `fetch_911.py` downloads a year of dispatch totals and `sirens.py` turns them into emergency vehicles on the road.
12. `stars.py`, `seasons.py` and `names.py` write the stars, the trees' calendar and the street names. `unisphere.py` (always after `tiles.py`) builds the Unisphere from its landmark report and Natural Earth's land outlines (`raw/land/ne_110m_land.geojson`).
13. `explore.py` builds the search index and the overview map. `tour.py` makes the Explore list from screenshots of the views in `tour_views.json`.
14. `python bake/curbs.py --fetch` downloads the city's parking sign inventory and builds `site/curbs/` after the planimetric layers, street names, roads and walks. Omit `--fetch` to reuse the local CSV. `node bake/shopsearch.mjs` builds `site/storesearch/` from the storefront and address tiles. Run `node bake/curbcheck.mjs` to verify both sets of files.
15. After `traffic.py`, run `people.py`, then `signals.py` (poles, traffic lights and walk signals), `signs.py` (traffic and street signs), `curbs.py`, `entrances.py` (subway stairs and elevators) and `deliver.py`. `roadtrees.py` (after `trees.py` and `planim.py`) sorts out trees that seem to stand in a roadway.
16. `pools.py` (before `ground.py`) reads the Parks Department's pool map, tells swimming pools from fountains and finds buildings mapped over a pool. Add `--fetch` to download it again.
17. `fetch_wild.py` and `wildlife.py` place birds and rats. They read iNaturalist and BirdCast figures from two other projects, `nyc-wild-census` and `nyc-night-flight`, and 311 rat reports from `nyc-rat-map`. `vendors.py` (after `people.py`, `curbs.py` and `entrances.py`) sets out food carts and trucks. `fetch_zoo.py` and `zoos.py` build the zoo yards.
18. `cover_read.py` reads the city's 2017 land cover survey (`raw/cover/Land_Cover.zip`, NYC Open Data he6d-2qns) at 3-foot detail without unzipping it; unpacked, it takes 130 GB. `cover.py` (after `ground.py`, before `far.py`) colors land the street map leaves blank and writes `site/c/`. `nottrees.py` (right after `cover_read.py` and `tiles.py`, before `roadtrees.py`, `far.py`, `wildlife.py`, `vendors.py` and `zoos.py`) takes trucks, poles and boats out of the laser's trees.
19. `fetch_rail.sh` downloads the railroad, PATH and AirTrain timetables and OpenStreetMap's tracks into `raw/rail/`. `python bake/tracks.py rail` lays the tracks, `rail.py` (always after it) puts the trains, the AirTrain and the Roosevelt Island tram on them and writes `site/rail.bin`, `site/platforms.json` and `site/tram.json`, and `railcheck.py` counts trains that overlap; `method.py` reads its numbers.
20. `method.py` writes the methodology, reading its figures from the build.

## Credits

Data from New York City agencies, the MTA, NOAA, NASA, the Bureau of Labor Statistics, the New York State Departments of Transportation and Motor Vehicles, the state's food store and liquor licenses, FloodNet and Citi Bike. Bird sightings are from [iNaturalist](https://www.inaturalist.org) observers and overnight migration from [BirdCast](https://birdcast.org). Foot traffic is from [NYC Walks](https://cityform.mit.edu/projects/nycwalks), by the City Form Lab at MIT: Andres Sevtsuk, Rounaq Basu, Liu Liu, Abdulaziz Alhassan and Justin Kollar, [Spatial distribution of foot traffic in New York City and applications for urban planning](https://www.nature.com/articles/s44284-025-00383-y), Nature Cities, 2026. Stars are from the Yale Bright Star Catalogue. Live aircraft positions are from [adsb.fi](https://adsb.fi) and recorded ones from [adsb.lol](https://www.adsb.lol), under the Open Database License. Railroad tracks and platforms, traffic lights, some street lights and more than half of the storefronts are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the Open Database License. The files in `site/shops/`, `site/storesearch/` and `site/deliver/`, plus `site/vendors.json`, `site/zoo.json`, `site/rail.bin`, `site/platforms.json` and `site/tram.json`, are built partly from OpenStreetMap and are offered under the same [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The viewer uses [three.js](https://threejs.org). [Open Cambridge](https://github.com/burhanazeem/open-cambridge) was the prompt for it; no code or data was taken from it. The street sign in Walk and the links to 1940s photographs were suggested by [Clockwalk](https://clockwalk.com); no code or artwork was taken from it either.
