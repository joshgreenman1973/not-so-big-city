# The (not so) big city

A three-dimensional model of the five boroughs that runs in a web browser: 1,082,840 buildings, the ground beneath them and the harbor floor, with subway trains, buses and ferries on their timetables and lights that come on and off through the night.

Buildings, ground, bridges and trees are measured. Most subway tunnel depths are estimates. Which windows are lit is a simulation. [METHODOLOGY.md](METHODOLOGY.md) gives the source of each part, how it was checked and what is missing.

## Run it

`site/` is a static site with no build step. Serve that folder with any web server:

    python3 -m http.server 8931 -d site

## Rebuild it

The data comes from public files. `bake/fetch.sh` downloads the city, MTA and ferry files into `raw/`; the laser scan and the city's 3D building model are fetched separately, as described at the top of `bake/lidar.py` and `bake/parse_gml.py`. The scripts in `bake/` then write everything in `site/`:

1. `parse_gml.py`, `planim.py`, `attributes.py`, `merge.py`, `lidar.py`, `roofs.py`, `terrain.py`, `harbor.py`, `bridges.py`, `trees.py`, `tanks.py` measure the city.
2. `tiles.py`, `far.py`, `ground.py`, `pack_misc.py`, `tankpack.py`, `glow.py` pack it for the browser.
3. `tracks.py`, `trains.py`, `buses.py`, `pack_service.py`, `ferries.py` build the subway, buses and ferries.
4. `method.py` writes the methodology, reading its figures from the build.

## Credits

Data from New York City agencies, the MTA, NOAA, NASA and the Bureau of Labor Statistics. The viewer uses [three.js](https://threejs.org). [Open Cambridge](https://github.com/burhanazeem/open-cambridge) was the prompt for it; no code or data was taken from it.
