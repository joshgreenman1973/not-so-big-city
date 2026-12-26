# The (not so) big city

**[Open the model](https://joshgreenman1973.github.io/not-so-big-city/)**

A three-dimensional model of the five boroughs that runs in a web browser: 1,082,840 buildings, the ground beneath them and the harbor floor, with subway trains and ferries on their timetables, buses at their live positions, simulated traffic, planes and helicopters, flood maps, a choice of weather, street lights, hydrants and other street objects, and windows that light up and go dark through the night.

Buildings, ground, bridges and trees are measured. Hydrants, traffic lights and most other street objects stand at published positions. Most street lights, subway tunnel depths, flood depths and the positions of sidewalk sheds are estimates. Cars, trucks, bikes, lit windows and weather are simulated. [METHODOLOGY.md](METHODOLOGY.md) gives the source of each part, how it was checked and what is missing.

## Run it

`site/` is a static site with no build step. Serve that folder with any web server. The one here also passes on live aircraft positions from adsb.fi, for personal use:

    python3 bake/serve.py 8931

## Rebuild it

The data comes from public files. `bake/fetch.sh` downloads the city, MTA and ferry files into `raw/`; the laser scan and the city's 3D building model are fetched separately, as described at the top of `bake/lidar.py` and `bake/parse_gml.py`. The scripts in `bake/` then write everything in `site/`:

1. `parse_gml.py`, `planim.py`, `attributes.py`, `merge.py`, `lidar.py`, `roofs.py`, `terrain.py`, `harbor.py`, `bridges.py`, `trees.py`, `tanks.py` measure the city.
2. `tiles.py`, `far.py`, `ground.py`, `pack_misc.py` (always after `far.py`), `tankpack.py`, `glow.py` pack it for the browser.
3. `tracks.py`, `trains.py`, `buses.py`, `pack_service.py`, `ferries.py` build the subway, buses and ferries.
4. `fetch_traffic.py` downloads traffic counts, traffic lights and street objects, and `traffic.py` packs them. `node bake/flowcheck.mjs x y radius seconds hour` tests how the simulated traffic behaves; `method.py` reads its results from `work/flow/`.
5. `fetch_flights.py` streams one recorded day of flights (about 2.6 GB, of which it keeps only aircraft near the city) and `flights.py` packs it.
6. `fetch_flood.py` and `fetch_tides.py` download the flood maps, the FloodNet record and NOAA's tide levels. `python bake/flood.py masks`, then `flood.py` with each map's name, then `flood.py index` build the water. `sensors.py` packs the street sensors.
7. `fetch_sheds.py` and `sheds.py` place the sidewalk sheds.
8. `explore.py` builds the search index and the overview map.
9. `method.py` writes the methodology, reading its figures from the build.

## Credits

Data from New York City agencies, the MTA, NOAA, NASA, the Bureau of Labor Statistics, the New York State Departments of Transportation and Motor Vehicles, FloodNet and Citi Bike. Live aircraft positions are from [adsb.fi](https://adsb.fi) and recorded ones from [adsb.lol](https://www.adsb.lol), under the Open Database License. Traffic lights and some street lights are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the Open Database License. The viewer uses [three.js](https://threejs.org). [Open Cambridge](https://github.com/burhanazeem/open-cambridge) was the prompt for it; no code or data was taken from it.
