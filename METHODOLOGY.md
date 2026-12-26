# How the city was measured

The (not so) big city is a three-dimensional model of New York City’s five boroughs built from public surveys and records. It holds 1,082,840 buildings. Buildings, ground, bridges and trees are measured. Trains, buses and ferries follow published timetables. Most subway tunnel depths are estimates, and which windows are lit is a simulation. This page says where each part comes from, how it was checked and what is missing.

## Buildings

- **Which buildings.** The list, outlines and construction years come from the city's [building footprints file](https://data.cityofnewyork.us/d/5zhs-2jue), as updated Dec. 20, 2026.
- **Shape.** Roof tiers and walls come from the city's [3D building model](https://github.com/CityOfNewYork/nyc-geo-metadata/blob/main/Metadata/Metadata_3DBuildingModel.md), drawn from 2014 aerial photographs. 1,040,366 of today's buildings match it. Matches were made by the city's own footprint number, then by comparing outlines.
- **Newer buildings.** 42,474 buildings were built or altered after that survey. They have a current outline and one recorded height, without roof tiers.
- **Sloped roofs.** The city's 3D model draws nearly every roof as flat: 116 of its 1,083,437 buildings have a sloped surface. Slopes here were recovered from the 2017 laser scan. For each roof tier, a program tried four shapes (flat, single slope, gable and hip), fitted them to three-quarters of the laser points and kept a slope only if it also beat a flat roof on the quarter held back. 565,416 buildings have at least one sloped tier. Many are slight, such as the tilt that drains a row house roof.
- **Corrected heights.** Where at least half of a tier's laser points sit at one level, and that level is more than 0.75 meters from the 2014 height, the laser's level is used. That changed 24,200 buildings that have no sloped tier, and some that do.

## Ground, water and streets

- **Ground.** Elevations are from the bare-earth grid of the [2017 laser scan](https://www.fisheries.noaa.gov/inport/item/64734), resampled to 4 meters.
- **Harbor and rivers.** The floor is from [NOAA's topobathymetric grid](https://coast.noaa.gov/htdata/raster2/elevation/NCEI_ninth_Topobathy_2014_8483/), which combines depth soundings and coastal scans, sampled every 8 meters. The laser grid was not used over tidal water because it records the water's surface there. Water stands at 0, in the national vertical datum (NAVD 88). Ponds and reservoirs show their surveyed surface, with no depth.
- **Streets, sidewalks, parks, piers and rail.** Outlines are from the city's [planimetric database](https://github.com/CityOfNewYork/nyc-planimetrics), traced from 2022 aerial photographs. They are kept to within 6 centimeters.
- **The edge.** The model is cut at the [city limits](https://data.cityofnewyork.us/d/wh2p-dxnf), including water. The block beneath the city is a base for the model and says nothing about geology.

## Bridges and elevated lines

Outlines are from the planimetric database. Deck heights are the 35th percentile of laser readings inside the outline, so that trucks, trains and overhead steel don't lift the deck. Above and below the decks of bridges over water, the model shows the laser points themselves: 3,717,973 points on towers, cables, trusses and piers. The laser caught some cables only in part. Where two decks are stacked, only the upper one is drawn. Readings from below a deck, such as the water's surface, are set aside.

## Subway

- **Tracks.** About 890 miles of track, yards included, come from the MTA's [track file](https://data.ny.gov/d/dyuj-5if7) and, on Staten Island, the city's map of rail lines. About 53% of it is in tunnels.
- **Height above ground.** Where track runs in the open or on a structure, its height is read from the 2017 laser scan. Smith-9 Sts, the highest station, comes out 90 feet above the street. The MTA says [88 feet](https://amny.com/nyc-transit/ask-the-mta-march-2025).
- **Depth in tunnels.** Mostly an estimate, because no public file gives the depth of the tunnels. The model puts the rails 7 meters (23 feet) below the street, and 6 meters below the harbor floor under water. Platforms at 11 stations are set instead to depths published by [PIX11](https://www.yahoo.com/news/taking-subway-might-yourself-almost-162655211.html) or [Untapped New York](https://www.untappedcities.com/deepest-highest-subway-stations-nyc/): 191 St (173 feet), 190 St (140), 34 St-Hudson Yards (126), 72 St on the Q (105), Lexington Av/63 St (100), Roosevelt Island (89), Grand Central on the 7 (71), Times Sq on the 7 (52), 14 St-Union Sq on the L (43), Fulton St on the A and C (38) and Flushing-Main St (36). Where one of those stations has several levels, the figure is given to the deepest line. Published depths disagree: the MTA puts 191 St at 180 feet, not 173. Other deep stations, including 168 St on the 1 line, are drawn too shallow, and lines that cross at different levels can be drawn at the same one.
- **Stations.** The white outlines are the MTA's own [drawings of each station's extent](https://data.ny.gov/d/vkng-7ivg).
- **Trains.** Each train is where the MTA's [timetable](https://www.mta.info/developers) puts it, on tracks matched to its route: 8,498 trips on a weekday, 6,186 on a Saturday and 5,626 on a Sunday. The matched tracks are typically 3 meters from the timetable's route lines. Train lengths are the usual ones for each line. The model shows scheduled service, not delays, reroutes or weekend work.

## Buses and ferries

- **Buses.** 55,159 weekday trips, from the MTA's six bus timetables for the week of Dec. 7, 2026. Each bus was moved from the route line to the right-hand side of the street. Depending on the timetable, 95% to 99.8% of points checked along the routes fall on a mapped roadway. Express buses disappear in tunnels and outside the city.
- **Timing.** To keep the files small, trips with the same stops share one pattern of running times. Half of stop times are within 23 seconds of the timetable for buses and 15 seconds for trains. Ninety percent are within 93 and 75 seconds.
- **Ferries.** [NYC Ferry](https://www.ferry.nyc/developer-tools/) and the [Staten Island Ferry](https://www.nyc.gov/html/dot/html/about/datafeeds.shtml), on the route lines in their timetables.
- **Holidays** run on that weekday's ordinary schedule.

## Time, sun and lights

The sun's position is calculated for New York City at the chosen day and minute, and shadows follow from it. Trees are in leaf all year.

No record says which windows are lit. The model draws a regular grid of windows on the walls and decides which are on.

- **When people sleep.** At home, the share of windows that can be lit follows the [American Time Use Survey](https://www.bls.gov/tus/tables/a3-1519.htm). By its count, 17% of people 15 and older are asleep from 9 to 10 p.m., 69% from 11 p.m. to midnight and 95% from 3 to 4 a.m. Those are national averages for 2015 to 2019. New York City may keep later hours.
- **Not in step.** Each household has its own bedtime and waking time, redrawn every night, and rooms within it go on and off separately. A [2015 study of 4,147 lights in Manhattan](https://rdw.rowan.edu/engineering_facpub/51) found that individual lights shift by about an hour from one night to the next.
- **Everything else is assumed.** That covers how many homes are occupied at each hour; office, store, school and hotel hours; the size and spacing of windows; and the color of the light. Offices are mostly dark on weekends.
- **Street light.** Its brightness in each part of the city follows NASA's [Black Marble](https://blackmarble.gsfc.nasa.gov/) satellite readings, 2022 to 2024. Lampposts aren't shown because no public file locates them.

## Water tanks

The city records which buildings have [rooftop tanks](https://data.cityofnewyork.us/d/gjm4-k24g) but not where on the roof they stand. The model finds them in the laser scan by looking for a drum with a cone on top, and draws 1,264. In a check of 56 against aerial photographs, 53 were plainly tanks. Most tanks are missing: the search found one on about a third of the buildings known to have them.

## Trees and street fixtures

The model has 2,376,528 trees. 889,604 are standing trees in the Parks Department's [tree inventory](https://data.cityofnewyork.us/d/hn5i-inap). 732,641 of those take their height from the laser. The other 156,963 have a height estimated from trunk width. 1,486,924 more appear only in the laser scan, mostly in backyards, woods and cemeteries, and may include some tall shrubs or poles. Crowns are simple rounded shapes. The scan is from 2017, so young trees have since grown.

Hydrants, catch basins, bus shelters, benches and LinkNYC kiosks stand at their recorded points in standard sizes. Shelters, benches and kiosks are turned to face the nearest curb.

## Color

Most buildings are white because no city file records what they are made of. Color marks the main material of landmarked buildings, from the [landmarks building database](https://data.cityofnewyork.us/d/gpmc-yuvp), which names one for 33,843 buildings.

## How accurate it is

The 2014 building survey and the 2017 laser scan were made separately, so each tests the other.

| Test | Compared | Typical gap | 90% are within |
|---|---|---|---|
| Flat roof tiers: 2014 survey against 2017 laser | 546,333 | 0.19 m | 0.62 m |
| Ground: laser grid against the city's [door-by-door grade survey](https://data.cityofnewyork.us/d/bsin-59hv) | 861,874 | 0.24 m | 1.18 m |
| Ground: laser grid against the footprints file | 1,082,267 | 0.12 m | 0.69 m |

The typical gap is the median, ignoring direction. For roofs it is weighted by the number of laser points on each tier, so large roofs count more. Tiers with fewer than 12 readings, and those where no level holds at least 35% of the readings, were left out. So were buildings dated 2014 or later. By that measure 94% of flat roof area is within 1 meter.

On 589,055 sloped tiers, the share of held-back laser points within half a meter of the roof rose from 57% with a flat roof to 81% with the fitted slope. The typical miss fell from 0.36 meters to 0.09 meters, leaving out the worst fifth of points on each tier, which are often chimneys, dormers and overhanging trees.

The Survey against laser view shows the gap for every building that could be checked, 1,008,094 of 1,082,840. It shows the difference before any correction.

## What isn't here

- Real windows, doors, cornices, fire escapes and storefronts. No citywide survey records them.
- Sewers and water mains. NYC Open Data has no map of them.
- Cars, taxis, trucks, the Long Island Rail Road, Metro-North, Amtrak, the AirTrain and the Roosevelt Island tram.
- Mezzanines, stairs and passages in subway stations.
- Columns under elevated lines, and the lower decks of two-level bridges.
- Buildings finished or torn down since the footprints file was last updated.

Floor lines are an option, off by default. They divide a building's height evenly by its recorded number of floors, which is a guess about where the floors are.

Year built comes from the [tax lot file](https://data.cityofnewyork.us/d/64uk-42ks) and the footprints file. The city says these years are generally accurate for the decade but not always for the specific year. For 22 buildings the recorded year can't be right, for instance because it is later than the building's own permits, and the model leaves it out.

## Position

Positions use the New York State Plane coordinate system (Long Island zone, 1983 datum), converted to meters. The longitude and latitude in the city's open data files sit a steady 3 feet from the same shapes in the 3D model. That shift was measured on 1,054,015 matched buildings and removed; what remains is under 0.01 feet for 99% of them. In the viewer, positions are rounded to 2 centimeters across and 1 centimeter up near the camera. Far away, buildings under 28 meters tall become plain boxes of the right size and height.
