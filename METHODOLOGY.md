# How the city was measured

The (not so) big city is a three-dimensional model of New York City's five boroughs built from public surveys and records. It holds 1,082,840 buildings. Buildings, ground, bridges and trees are measured. Trains and ferries follow published timetables, and buses show the MTA's live positions when the clock is set to now. Hydrants, traffic lights and other street objects stand where public lists put them, but most street lights are estimates, as are most subway tunnel depths. Planes and helicopters come from their own radio reports, live or recorded. Flooding comes from the city's maps. Cars, trucks, bikes, lit windows and weather are simulated. This page says where each part comes from, how it was checked and what is missing.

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

Outlines are from the planimetric database. Deck heights are the 35th percentile of laser readings inside the outline, so that trucks, trains and overhead steel don't lift the deck. Above and below the decks of bridges over water, the model shows the laser points themselves: 3,717,973 points on towers, cables, trusses and piers. The laser caught some cables only in part. Where two roadways are stacked, only the upper one is drawn, and traffic on the lower one is left out of view. On the Manhattan Bridge, subway trains run on the lower level, on either side of the lower roadway, as they do on the real one. Readings from below a deck, such as the water's surface, are set aside.

## Subway

- **Tracks.** About 890 miles of track, yards included, come from the MTA's [track file](https://data.ny.gov/d/dyuj-5if7) and, on Staten Island, the city's map of rail lines. About 53% of it is in tunnels.
- **Height above ground.** Where track runs in the open or on a structure, its height is read from the 2017 laser scan. Smith-9 Sts, the highest station, comes out 90 feet above the street. The MTA says [88 feet](https://amny.com/nyc-transit/ask-the-mta-march-2025).
- **Depth in tunnels.** Mostly an estimate, because no public file gives the depth of the tunnels. The model puts the rails 7 meters (23 feet) below the street, and 6 meters below the harbor floor under water. Platforms at 11 stations are set instead to depths published by [PIX11](https://www.yahoo.com/news/taking-subway-might-yourself-almost-162655211.html) or [Untapped New York](https://www.untappedcities.com/deepest-highest-subway-stations-nyc/): 191 St (173 feet), 190 St (140), 34 St-Hudson Yards (126), 72 St on the Q (105), Lexington Av/63 St (100), Roosevelt Island (89), Grand Central on the 7 (71), Times Sq on the 7 (52), 14 St-Union Sq on the L (43), Fulton St on the A and C (38) and Flushing-Main St (36). Where one of those stations has several levels, the figure is given to the deepest line. Published depths disagree: the MTA puts 191 St at 180 feet, not 173. Other deep stations, including 168 St on the 1 line, are drawn too shallow, and lines that cross at different levels can be drawn at the same one.
- **Stations.** The white outlines are the MTA's own [drawings of each station's extent](https://data.ny.gov/d/vkng-7ivg).
- **Trains.** Each train is where the MTA's [timetable](https://www.mta.info/developers) puts it, on tracks matched to its route: 8,498 trips on a weekday, 6,186 on a Saturday and 5,626 on a Sunday. The matched tracks are typically 3 meters from the timetable's route lines. Train lengths are the usual ones for each line. The model shows scheduled service, not delays, reroutes or weekend work.

## Buses and ferries

- **Live buses.** With the clock at the current time, each bus is drawn where the MTA's [Bus Time feed](https://bustime.mta.info/wiki/Developers/Index) last reported it. The page asks for new positions every 30 seconds, or every 60 on a phone. A report is moved onto the bus's own route line if that line is within 45 meters and runs the way the bus is pointing. Otherwise the bus is drawn where it was reported. It then glides from one report to the next, so it usually runs up to about a minute behind the real bus. Reports more than five minutes old are dropped. The feed is large, so on phones it runs only when zoomed in, and it stops when the page sits untouched.
- **Scheduled buses.** At any other time, or if the feed fails, buses follow the timetable: 55,159 weekday trips, from the MTA's six bus timetables for the week of Dec. 7, 2026. Each bus was moved from the route line to the right-hand side of the street. Depending on the timetable, 95% to 99.8% of points checked along the routes fall on a mapped roadway. Express buses disappear in tunnels and outside the city.
- **Timing.** To keep the files small, trips with the same stops share one pattern of running times. Half of stop times are within 23 seconds of the timetable for buses and 15 seconds for trains. Ninety percent are within 93 and 75 seconds.
- **Ferries.** [NYC Ferry](https://www.ferry.nyc/developer-tools/) and the [Staten Island Ferry](https://www.nyc.gov/html/dot/html/about/datafeeds.shtml), on the route lines in their timetables.
- **Holidays** run on that weekday's ordinary schedule.

## Time, sun and lights

The sun's position is calculated for New York City at the chosen day and minute, and shadows follow from it. Trees are in leaf all year.

No record says which windows are lit. The model draws a regular grid of windows on the walls and decides which are on.

- **When people sleep.** At home, the share of windows that can be lit follows the [American Time Use Survey](https://www.bls.gov/tus/tables/a3-1519.htm). By its count, 17% of people 15 and older are asleep from 9 to 10 p.m., 69% from 11 p.m. to midnight and 95% from 3 to 4 a.m. Those are national averages for 2015 to 2019. New York City may keep later hours.
- **Not in step.** Each household has its own bedtime and waking time, redrawn every night, and rooms within it go on and off separately. A [2015 study of 4,147 lights in Manhattan](https://rdw.rowan.edu/engineering_facpub/51) found that individual lights shift by about an hour from one night to the next.
- **Everything else is assumed.** That covers how many homes are occupied at each hour; office, store, school and hotel hours; the size and spacing of windows; and the color of the light. Offices are mostly dark on weekends.
- **Street light.** Its brightness in each part of the city follows NASA's [Black Marble](https://blackmarble.gsfc.nasa.gov/) satellite readings, 2022 to 2024. Close to the camera, light from individual street lights is added to that.

## Water tanks

The city records which buildings have [rooftop tanks](https://data.cityofnewyork.us/d/gjm4-k24g) but not where on the roof they stand. The model finds them in the laser scan by looking for a drum with a cone on top, and draws 1,264. In a check of 56 against aerial photographs, 53 were plainly tanks. Most tanks are missing: the search found one on about a third of the buildings known to have them.

## Sidewalk sheds

- **Which buildings.** 6,128 buildings had an active sidewalk shed permit in the [Department of Buildings' permit file](https://data.cityofnewyork.us/d/rbx6-tga4) as of Dec. 26, 2026, by way of the [sidewalk shed map](https://joshgreenman1973.github.io/nyc-sidewalk-sheds/). The model draws sheds at 5,577 of them. Another 529 have no matching building outline. The rest have no wall near a street.
- **Where they stand is an estimate.** A permit names the building. It almost never says which walls the shed covers or how long it is. The model puts one along every wall that faces a street across a sidewalk, up to 3 meters deep, and stops it 18 inches short of the curb. That comes to 188 miles. Where a real shed covers only part of a building's front, the model shows too much.
- **Permits aren't sheds.** Some permitted sheds aren't up yet, and some have come down before the permit ran out. The height, the green panels and the posts are standard shapes.

## Trees

The model has 2,374,551 trees. 889,604 are standing trees in the Parks Department's [tree inventory](https://data.cityofnewyork.us/d/hn5i-inap). 732,641 of those take their height from the laser. The other 156,963 have a height estimated from trunk width. 1,484,947 more appear only in the laser scan, mostly in backyards, woods and cemeteries, and may include some tall shrubs or poles. Crowns are generic shapes, not portraits of each tree. They get simpler with distance. The scan is from 2017, so young trees have since grown.

## Street traffic

Every car, truck and bike is simulated. No public source tracks individual vehicles. Counts set how many there are, and rules decide where each one goes. The simulation runs only near the camera, so the same corner looks different on each visit.

- **How many.** The state's [2019 traffic volumes](https://www.dot.ny.gov/tdv) cover 58,432 of the 121,404 street segments that carry cars. On 391 street directions that the [city also counted](https://data.cityofnewyork.us/d/7ym2-wayt) from 2022 to 2025, the city's figure was typically 0.97 times the state's, and half were between 0.78 and 1.18 times. Small streets that the state doesn't list are given 1,594 vehicles a day in each direction, the middle value of the city's counts on such streets. Larger unlisted streets and ramps are given assumed volumes.
- **By hour.** The daily rise and fall comes from 3,367 complete days of those city counts, on 369 street segments. Weekdays, Saturdays and Sundays differ. Every street follows the same curve. Bikes follow the city's [bike counters](https://data.cityofnewyork.us/d/ct66-47at) for 2025, by month.
- **What kind.** The city's [vehicle classification counts](https://data.cityofnewyork.us/d/96ay-ea4r), 2022 to 2025, set the shares of taxis (3.9% of traffic in Manhattan, 0.6% elsewhere), commercial vans (4.0%) and school buses (0.9%). Where the state doesn't give a truck share for a street, 4% of vehicles are trucks, and about one truck in 4 is a tractor-trailer. The rest are split like the vehicles [registered in the five boroughs](https://data.ny.gov/d/w4pv-hbkt) as of Dec. 2, 2026: 64% SUVs and wagons, 28% sedans, 3% pickups, 3% motorcycles and 2% vans. The state files SUVs and wagons under one code. School buses run only at school times on weekdays, which is an assumption. The number of bikes on each street is assumed: about 86 an hour on bike routes and 12 elsewhere, before the hourly curve.
- **Streets and lanes.** Directions, lane counts and widths come from the city's [street centerline file](https://data.cityofnewyork.us/d/inkn-q76z). How lanes share the width is assumed.
- **Car-free roads.** No cars drive on Central Park's drives, [closed to them since 2018](https://www.nyc.gov/html/dot/downloads/pdf/central-park-drives-status-update-jan2026.pdf); on the [Prospect Park loop](https://a860-gpp.nyc.gov/downloads/c821gn513?locale=en); or on [Governors Island](https://www.govisland.com/plan-your-visit). Bikes do.
- **How they drive.** Each driver follows the vehicle ahead, stops for red lights, takes turns at corners without lights, keeps clear of buses and changes lanes when there is room. Bus-only streets, pedestrians, crashes and closures aren't modeled.
- **Double parking.** Where, when and what kind of vehicle come from 397,967 double-parking tickets the city wrote in the [year that ended June 30, 2026](https://data.cityofnewyork.us/d/9mwx-gamw). 344,971 of them could be placed on a street. Trucks and vans got 50% of them. How many vehicles double-park for each ticket is an assumption: 50 stops of 12 minutes. That puts about 1,400 double-parked vehicles citywide at the weekday peak, from 1 to 2 p.m. Tickets also reflect where officers patrol, so some streets are probably undercounted.
- **Light timing.** The city's timing isn't public in one place. Every light here runs on an assumed 90-second cycle, staggered along one-way avenues for a car going 25 miles an hour.
- **Test.** In four areas of Manhattan, Brooklyn and Queens, with about 6,300 vehicles moving for four minutes, no more than 1.4% were touching another vehicle at any moment, and no more than 0.1% were touching a parked car. 3 of 23,052 passages through a traffic light were on red.
- **Parked cars.** The model has 886,543. They fill 71% of the spaces that fit beside the parking lanes in the centerline file, which is an assumption. Spaces near corners, hydrants, bus shelters and driveways, and any that fall off the surveyed roadway, are left empty. Colors are random.

## Street objects

Each object stands at its published coordinates, in a standard size and shape, and most are turned to face the nearest curb. Selecting one shows its source.

| Object | Number | Source |
|---|---|---|
| Fire hydrants | 109,709 | [City](https://data.cityofnewyork.us/d/5bgh-vtsn) |
| Storm drains | 154,212 | [City](https://data.cityofnewyork.us/d/2w2g-fk3i) |
| Citi Bike docks | 70,052 | [Citi Bike](https://citibikenyc.com/system-data) |
| Bike racks | 38,310 | [City](https://data.cityofnewyork.us/d/592z-n7dk) |
| Litter baskets | 20,220 | [City](https://data.cityofnewyork.us/d/8znf-7b2c) |
| Bus stops | 13,394 | [MTA](https://www.mta.info/developers) |
| Fire alarm boxes, 2019 | 13,008 | [City](https://data.cityofnewyork.us/d/v57i-gtxb) |
| Parking meters in use | 12,542 | [City](https://data.cityofnewyork.us/d/693u-uax6) |
| Benches | 5,907 | [City](https://data.cityofnewyork.us/d/esmy-s8q5) |
| Drinking fountains | 3,849 | [City](https://data.cityofnewyork.us/d/qnv7-p7a2) |
| Bus shelters | 3,312 | [City](https://data.cityofnewyork.us/d/t4f2-8md7) |
| LinkNYC kiosks | 2,244 | [City](https://data.cityofnewyork.us/d/s4kf-3yrf) |
| Newsstands | 361 | [City](https://data.cityofnewyork.us/d/w9zq-xm8b) |

- **Citi Bike.** The company publishes one point and a dock count for each station. The row of docks is laid out along the street from that point, and which docks hold a bike is random.
- **Traffic lights.** The model has them at 13,149 crossings, from 18,107 lights mapped by [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. The city says it runs [more than 13,500](https://www.nyc.gov/html/dot/html/infrastructure/infrastructure.shtml). Each pole's place on the corner is assumed.
- **Street lights.** The city maintains [nearly 400,000](https://www.nyc.gov/html/dot/html/infrastructure/streetlights.shtml) and doesn't publish a list of where they stand. The model has 291,627. Of those, 21,147 are at real positions, from OpenStreetMap or the city's list of [poles reserved for phone antennas](https://data.cityofnewyork.us/d/tbgj-tdd6). The other 270,480 are spaced by rule along the blocks, about one every 27 meters. Selecting a light says which kind it is. The total falls short of the city's because the rule skips spots that don't fit. Each light comes on at its own moment around dusk. How far its light spreads is assumed.

## Planes and helicopters

- **Live helicopters.** With the clock at the current time, helicopters are drawn where their own transmitters last reported them, about half a minute behind, by way of [Rotor](https://joshgreenman1973.github.io/rotor-motion/).
- **Live planes.** Planes on this website always come from the recording. They are live, about 15 seconds behind, only when someone runs the model on their own computer with the small server in its code. Those reports come from [adsb.fi](https://adsb.fi), a volunteer network whose free feed is for personal, noncommercial use and can't be read by a web page directly.
- **Recorded.** Otherwise, one real day replays: 7 p.m. Dec. 16 to 7 p.m. Dec. 17, 2026, from the public archive of [adsb.lol](https://www.adsb.lol/docs/open-data/historical/), under the Open Database License. It has 6,962 tracks near the city. They include 599 landings and 599 takeoffs at Kennedy and 542 and 533 at LaGuardia. The same day replays on every date.
- **Height.** From each aircraft's satellite position where it sends one, and otherwise from its air-pressure reading, corrected for that hour's weather. Aircraft above 3,700 meters (12,000 feet) aren't shown.
- **Shape.** Each is drawn in one of five general shapes, at the length and wingspan of its type. From far away they are drawn larger than life so they can be seen. Colors aren't the airlines' own.
- **Missing.** Aircraft that don't broadcast a position, which can include police, military and some small private flights.

## Elevation

Color the ground by height uses the same laser-survey ground as the rest of the model. Heights are above the national datum (NAVD 88), which is within a few inches of average sea level at the Battery. Lines mark every 10 feet up close.

## Flooding

The city's maps say where water would stand, not how deep it would be at any spot. The model takes the area from the maps and estimates the depth.

- **Heavy rain.** Four of the city's [stormwater flood maps](https://data.cityofnewyork.us/d/9i7c-xyvv), as updated July 3, 2024. They come from the city's own computer model of rain, streets and sewers. They leave out ponds smaller than about a quarter acre or shallower than 4 inches, and they don't account for clogged drains. Two of the four add high tides with a higher sea.
- **High tide.** Three of the city's [future high tide maps](https://data.cityofnewyork.us/d/xbxf-ev5m), updated Sept. 21, 2026. They show an ordinary high tide with no storm. The sea level rise is near the top of the range the city's climate panel gave in 2024.
- **Hurricane Sandy.** The [area flooded](https://data.cityofnewyork.us/d/5xsi-dfpx) on Oct. 29 and 30, 2012.
- **Depth of rain flooding.** The maps mark water of 4 inches to a foot, and a foot or more. Along the edge of each zone the depth is therefore known, and the water level there is the measured ground plus that depth. Between the edges the model uses the smoothest surface that fits.
- **Depth of high tides.** The water level is the average of each day's higher high tide, measured by [NOAA](https://tidesandcurrents.noaa.gov/datums.html) at 20 stations in and around the harbor, plus the sea level rise the map assumes.
- **Depth of Sandy.** The water level is the height of the ground along the edge of the flooded area, smoothed over a few kilometers. It comes out at 3.27 meters at the Battery, where NOAA's gauge peaked at 3.44, and 3.23 at Kings Point, where the gauge peaked at 3.08.
- **Around buildings.** Water stops at surveyed walls and stands around parked cars. The model doesn't show water inside buildings, basements or the subway. Each building's record says how deep the water is mapped to be at its walls.
- **Traffic.** Vehicles stay off blocks with 6 inches of water or more, because the National Weather Service says [that much can make most drivers lose control](https://www.weather.gov/media/twc/floodsafetytrifold.pdf). Cyclists stay out of all mapped water, and vehicles slow down in shallow water. Those rules are assumptions. Buses disappear where water is deeper than about a foot. Real detours aren't modeled.

| Map | Square miles of land covered | Fits the map's depth |
|---|---|---|
| Rain, 1.77 inches an hour | 2.2 | 83% |
| Rain, 2.13 inches an hour | 4.2 | 88% |
| Rain, 2.13 inches an hour, and high tides with the sea 30 inches higher | 9.4 | 89% |
| Rain, 3.66 inches an hour, and high tides with the sea 58 inches higher | 35.6 | 88% |
| High tide, 2050s, sea 23 inches higher | 6.7 | 91% |
| High tide, 2080s, sea 45 inches higher | 11.7 | 91% |
| High tide, 2100, sea 65 inches higher | 19.8 | 94% |
| Hurricane Sandy, 2012 | 41.8 | 90% |

The last column is the share of flooded ground where the estimated depth agrees with what the map says there. Where it doesn't, the ground in the laser survey and the ground in the city's flood model probably differ. Where the ground stands above the estimated water level, the water is drawn an inch deep.

- **Street sensors.** The 496 markers are [FloodNet](https://www.floodnet.nyc/) sensors, from its [list of sensors](https://data.cityofnewyork.us/d/kb2e-tjy3) and its [record of floods](https://data.cityofnewyork.us/d/aq7i-eu5q), as updated Dec. 15, 2026. The latest flood in it was on Nov. 30. The model shows that checked record, not live readings, because raw readings can mistake a parked car, trash or snow for water. Sensors go where flooding is expected, so they don't stand for the whole city.

## Weather

Weather is a choice, not a forecast or a record. It changes the light, the haze and what lies on the ground, and nothing else: rain doesn't cause flooding here, and traffic keeps its usual pace in snow. Where water would stand is a separate choice, under Flood.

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
- People on foot, the Long Island Rail Road, Metro-North, Amtrak, the AirTrain and the Roosevelt Island tram.
- Mezzanines, stairs and passages in subway stations.
- Columns under elevated lines, and the lower roadways of two-level bridges and highways.
- Water in basements, subway stations and tunnels during a flood.
- Buildings finished or torn down since the footprints file was last updated.

Floor lines are an option, off by default. They divide a building's height evenly by its recorded number of floors, which is a guess about where the floors are.

Year built comes from the [tax lot file](https://data.cityofnewyork.us/d/64uk-42ks) and the footprints file. The city says these years are generally accurate for the decade but not always for the specific year. For 22 buildings the recorded year can't be right, for instance because it is later than the building's own permits, and the model leaves it out.

## Search

Addresses, places and stations are looked up in an index built from the same city and MTA files. If it has no match, the words typed are sent to the city's [GeoSearch](https://geosearch.planninglabs.nyc/) service.

## Position

Positions use the New York State Plane coordinate system (Long Island zone, 1983 datum), converted to meters. The longitude and latitude in the city's open data files sit a steady 3 feet from the same shapes in the 3D model. That shift was measured on 1,054,015 matched buildings and removed; what remains is under 0.01 feet for 99% of them. In the viewer, positions are rounded to 2 centimeters across and 1 centimeter up near the camera. Far away, buildings under 28 meters tall become plain boxes of the right size and height.
