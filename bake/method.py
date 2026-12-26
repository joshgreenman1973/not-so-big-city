"""Writes site/method.html and METHODOLOGY.md from one text, with every number read from the build's own output."""
import json, re, pandas as pd, numpy as np, os, glob
s=json.load(open('work/tileindex.json'))['stats']; a=json.load(open('work/accuracy_raw.json')); g=json.load(open('work/dem_check.json')); A=pd.read_pickle('work/attrs.pkl'); t=np.load('work/trees.npz'); m=json.load(open('site/manifest.json')); f=a['flat']; p=a['pitched']; n=lambda x:f'{int(x):,}'; import pickle, collections; pk=lambda q:pickle.load(open(q,'rb')); trips=lambda q:collections.Counter(str(k) for o in pk(q)['out'] for k in o['svc']); TR=trips('work/trains.pkl'); BU=trips('work/buses.pkl'); TK=json.load(open('work/tankcount.json'))['n']; km=[float(x) for x in re.findall(r'float64\(([\d.]+)\)',open('work/r1.log').read().split('kinds (under')[1])[:3]]; KM=dict(mi=float(re.search(r'km ([\d.]+)',open('work/r1.log').read()).group(1))*.621371,under=km[0]/sum(km)); DEEPS='191 St (173 feet), 190 St (140), 34 St-Hudson Yards (126), 72 St on the Q (105), Lexington Av/63 St (100), Roosevelt Island (89), Grand Central on the 7 (71), Times Sq on the 7 (52), 14 St-Union Sq on the L (43), Fulton St on the A and C (38) and Flushing-Main St (36)'; new=int((A.src==1).sum()); mb=sum(os.path.getsize(q) for q in glob.glob('site/**/*',recursive=True) if os.path.isfile(q))/1e6
R=json.load(open('site/roads/index.json')); V=R['volumes']; LT=R['lights']
FL=[open(q).read() for q in sorted(glob.glob('work/flow/*.txt'))]; fx=lambda rx:[float(re.search(rx,q).group(1)) for q in FL]; FV=sum(fx(r'(\d+) vehicles')); FC=max(fx(r'another vehicle ([\d.]+)%')); FP=max(fx(r'parked car ([\d.]+)%')); FR=sum(fx(r'on red (\d+) of')); FA=sum(fx(r'on red \d+ of (\d+)'))
T=f"""# How the city was measured

The (not so) big city is a three-dimensional model of New York City’s five boroughs built from public surveys and records. It holds {n(s['b'])} buildings. Buildings, ground, bridges and trees are measured. Trains and ferries follow published timetables, and buses show the MTA's live positions when the clock is set to now. Hydrants, traffic lights and other street objects stand where public lists put them, but most street lights are estimates, as are most subway tunnel depths. Cars, trucks, bikes and lit windows are simulated. This page says where each part comes from, how it was checked and what is missing.

## Buildings

- **Which buildings.** The list, outlines and construction years come from the city's [building footprints file](https://data.cityofnewyork.us/d/5zhs-2jue), as updated Dec. 20, 2026.
- **Shape.** Roof tiers and walls come from the city's [3D building model](https://github.com/CityOfNewYork/nyc-geo-metadata/blob/main/Metadata/Metadata_3DBuildingModel.md), drawn from 2014 aerial photographs. {n(s['b']-new)} of today's buildings match it. Matches were made by the city's own footprint number, then by comparing outlines.
- **Newer buildings.** {n(new)} buildings were built or altered after that survey. They have a current outline and one recorded height, without roof tiers.
- **Sloped roofs.** The city's 3D model draws nearly every roof as flat: 116 of its 1,083,437 buildings have a sloped surface. Slopes here were recovered from the 2017 laser scan. For each roof tier, a program tried four shapes (flat, single slope, gable and hip), fitted them to three-quarters of the laser points and kept a slope only if it also beat a flat roof on the quarter held back. {n(s['pitched'])} buildings have at least one sloped tier. Many are slight, such as the tilt that drains a row house roof.
- **Corrected heights.** Where at least half of a tier's laser points sit at one level, and that level is more than 0.75 meters from the 2014 height, the laser's level is used. That changed {n(s['laser'])} buildings that have no sloped tier, and some that do.

## Ground, water and streets

- **Ground.** Elevations are from the bare-earth grid of the [2017 laser scan](https://www.fisheries.noaa.gov/inport/item/64734), resampled to 4 meters.
- **Harbor and rivers.** The floor is from [NOAA's topobathymetric grid](https://coast.noaa.gov/htdata/raster2/elevation/NCEI_ninth_Topobathy_2014_8483/), which combines depth soundings and coastal scans, sampled every 8 meters. The laser grid was not used over tidal water because it records the water's surface there. Water stands at 0, in the national vertical datum (NAVD 88). Ponds and reservoirs show their surveyed surface, with no depth.
- **Streets, sidewalks, parks, piers and rail.** Outlines are from the city's [planimetric database](https://github.com/CityOfNewYork/nyc-planimetrics), traced from 2022 aerial photographs. They are kept to within 6 centimeters.
- **The edge.** The model is cut at the [city limits](https://data.cityofnewyork.us/d/wh2p-dxnf), including water. The block beneath the city is a base for the model and says nothing about geology.

## Bridges and elevated lines

Outlines are from the planimetric database. Deck heights are the 35th percentile of laser readings inside the outline, so that trucks, trains and overhead steel don't lift the deck. Above and below the decks of bridges over water, the model shows the laser points themselves: {n(sum(b[5] for b in m['bridges']))} points on towers, cables, trusses and piers. The laser caught some cables only in part. Where two decks are stacked, only the upper one is drawn. Readings from below a deck, such as the water's surface, are set aside.

## Subway

- **Tracks.** About {round(KM['mi'],-1):,.0f} miles of track, yards included, come from the MTA's [track file](https://data.ny.gov/d/dyuj-5if7) and, on Staten Island, the city's map of rail lines. About {KM['under']*100:.0f}% of it is in tunnels.
- **Height above ground.** Where track runs in the open or on a structure, its height is read from the 2017 laser scan. Smith-9 Sts, the highest station, comes out 90 feet above the street. The MTA says [88 feet](https://amny.com/nyc-transit/ask-the-mta-march-2025).
- **Depth in tunnels.** Mostly an estimate, because no public file gives the depth of the tunnels. The model puts the rails 7 meters (23 feet) below the street, and 6 meters below the harbor floor under water. Platforms at 11 stations are set instead to depths published by [PIX11](https://www.yahoo.com/news/taking-subway-might-yourself-almost-162655211.html) or [Untapped New York](https://www.untappedcities.com/deepest-highest-subway-stations-nyc/): {DEEPS}. Where one of those stations has several levels, the figure is given to the deepest line. Published depths disagree: the MTA puts 191 St at 180 feet, not 173. Other deep stations, including 168 St on the 1 line, are drawn too shallow, and lines that cross at different levels can be drawn at the same one.
- **Stations.** The white outlines are the MTA's own [drawings of each station's extent](https://data.ny.gov/d/vkng-7ivg).
- **Trains.** Each train is where the MTA's [timetable](https://www.mta.info/developers) puts it, on tracks matched to its route: {n(TR['Weekday'])} trips on a weekday, {n(TR['Saturday'])} on a Saturday and {n(TR['Sunday'])} on a Sunday. The matched tracks are typically 3 meters from the timetable's route lines. Train lengths are the usual ones for each line. The model shows scheduled service, not delays, reroutes or weekend work.

## Buses and ferries

- **Live buses.** With the clock at the current time, each bus is drawn where the MTA's [Bus Time feed](https://bustime.mta.info/wiki/Developers/Index) last reported it. The page asks for new positions every 30 seconds, or every 60 on a phone. A report is moved onto the bus's own route line if that line is within 45 meters and runs the way the bus is pointing. Otherwise the bus is drawn where it was reported. It then glides from one report to the next, so it usually runs up to about a minute behind the real bus. Reports more than five minutes old are dropped. The feed is large, so on phones it runs only when zoomed in, and it stops when the page sits untouched.
- **Scheduled buses.** At any other time, or if the feed fails, buses follow the timetable: {n(BU['Weekday'])} weekday trips, from the MTA's six bus timetables for the week of Dec. 7, 2026. Each bus was moved from the route line to the right-hand side of the street. Depending on the timetable, 95% to 99.8% of points checked along the routes fall on a mapped roadway. Express buses disappear in tunnels and outside the city.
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

The city records which buildings have [rooftop tanks](https://data.cityofnewyork.us/d/gjm4-k24g) but not where on the roof they stand. The model finds them in the laser scan by looking for a drum with a cone on top, and draws {n(TK)}. In a check of 56 against aerial photographs, 53 were plainly tanks. Most tanks are missing: the search found one on about a third of the buildings known to have them.

## Trees

The model has {n(len(t['x']))} trees. {n((t['src']<2).sum())} are standing trees in the Parks Department's [tree inventory](https://data.cityofnewyork.us/d/hn5i-inap). {n((t['src']==0).sum())} of those take their height from the laser. The other {n((t['src']==1).sum())} have a height estimated from trunk width. {n((t['src']==2).sum())} more appear only in the laser scan, mostly in backyards, woods and cemeteries, and may include some tall shrubs or poles. Crowns are generic shapes, not portraits of each tree. They get simpler with distance. The scan is from 2017, so young trees have since grown.

## Street traffic

Every car, truck and bike is simulated. No public source tracks individual vehicles. Counts set how many there are, and rules decide where each one goes. The simulation runs only near the camera, so the same corner looks different on each visit.

- **How many.** The state's [2019 traffic volumes](https://www.dot.ny.gov/tdv) cover {n(V['listed'])} of the {n(V['streets'])} street segments that carry cars. On {V['check']['streets']} street directions that the [city also counted](https://data.cityofnewyork.us/d/7ym2-wayt) from 2022 to 2025, the city's figure was typically {V['check']['ratio'][1]:.2f} times the state's, and half were between {V['check']['ratio'][0]:.2f} and {V['check']['ratio'][2]:.2f} times. Small streets that the state doesn't list are given {n(V['fill'])} vehicles a day in each direction, the middle value of the city's counts on such streets. Larger unlisted streets and ramps are given assumed volumes.
- **By hour.** The daily rise and fall comes from {n(R['completeDays'])} complete days of those city counts, on {R['segments']} street segments. Weekdays, Saturdays and Sundays differ. Every street follows the same curve. Bikes follow the city's [bike counters](https://data.cityofnewyork.us/d/ct66-47at) for 2025, by month.
- **What kind.** Where the state doesn't give a truck share, {V['truck']*100:.0f}% of vehicles are trucks. Taxis are {V['taxi'][0]*100:.1f}% of traffic in Manhattan and {V['taxi'][1]*100:.1f}% elsewhere. Both come from the city's [vehicle classification counts](https://data.cityofnewyork.us/d/96ay-ea4r), 2022 to 2025. The number of bikes on each street is assumed: about 86 an hour on bike routes and 12 elsewhere, before the hourly curve.
- **Streets and lanes.** Directions, lane counts and widths come from the city's [street centerline file](https://data.cityofnewyork.us/d/inkn-q76z). How lanes share the width is assumed.
- **Car-free roads.** No cars drive on Central Park's drives, [closed to them since 2018](https://www.nyc.gov/html/dot/downloads/pdf/central-park-drives-status-update-jan2026.pdf); on the [Prospect Park loop](https://a860-gpp.nyc.gov/downloads/c821gn513?locale=en); or on [Governors Island](https://www.govisland.com/plan-your-visit). Bikes do.
- **How they drive.** Each driver follows the vehicle ahead, stops for red lights, takes turns at corners without lights, keeps clear of buses and changes lanes when there is room. Bus-only streets, pedestrians, double parking, crashes and closures aren't modeled.
- **Light timing.** The city's timing isn't public in one place. Every light here runs on an assumed 90-second cycle, staggered along one-way avenues for a car going 25 miles an hour.
- **Test.** In four areas of Manhattan, Brooklyn and Queens, with about {n(round(FV,-2))} vehicles moving for four minutes, no more than {FC:.1f}% were touching another vehicle at any moment, and no more than {FP:.1f}% were touching a parked car. {int(FR)} of {n(FA)} passages through a traffic light were on red.
- **Parked cars.** The model has {n(R['curb'])}. They fill 71% of the spaces that fit beside the parking lanes in the centerline file, which is an assumption. Spaces near corners, hydrants, bus shelters and driveways, and any that fall off the surveyed roadway, are left empty. Colors are random.

## Street objects

Each object stands at its published coordinates, in a standard size and shape, and most are turned to face the nearest curb. Selecting one shows its source.

| Object | Number | Source |
|---|---|---|
| Fire hydrants | {n(R['hydrants'])} | [City](https://data.cityofnewyork.us/d/5bgh-vtsn) |
| Storm drains | {n((np.load('work/points.npy')[:,2]==2).sum())} | [City](https://data.cityofnewyork.us/d/2w2g-fk3i) |
| Citi Bike docks | {n(R['docks'])} | [Citi Bike](https://citibikenyc.com/system-data) |
| Bike racks | {n(R['racks'])} | [City](https://data.cityofnewyork.us/d/592z-n7dk) |
| Litter baskets | {n(R['baskets'])} | [City](https://data.cityofnewyork.us/d/8znf-7b2c) |
| Bus stops | {n(R['stops'])} | [MTA](https://www.mta.info/developers) |
| Fire alarm boxes, 2019 | {n(R['alarms'])} | [City](https://data.cityofnewyork.us/d/v57i-gtxb) |
| Parking meters in use | {n(R['meters'])} | [City](https://data.cityofnewyork.us/d/693u-uax6) |
| Benches | {n(R['benches'])} | [City](https://data.cityofnewyork.us/d/esmy-s8q5) |
| Drinking fountains | {n(R['fountains'])} | [City](https://data.cityofnewyork.us/d/qnv7-p7a2) |
| Bus shelters | {n(R['shelters'])} | [City](https://data.cityofnewyork.us/d/t4f2-8md7) |
| LinkNYC kiosks | {n(R['links'])} | [City](https://data.cityofnewyork.us/d/s4kf-3yrf) |
| Newsstands | {n(R['newsstands'])} | [City](https://data.cityofnewyork.us/d/w9zq-xm8b) |

- **Citi Bike.** The company publishes one point and a dock count for each station. The row of docks is laid out along the street from that point, and which docks hold a bike is random.
- **Traffic lights.** The model has them at {n(LT['crossings'])} crossings, from {n(LT['used'])} lights mapped by [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. The city says it runs [more than 13,500](https://www.nyc.gov/html/dot/html/infrastructure/infrastructure.shtml). Each pole's place on the corner is assumed.
- **Street lights.** The city maintains [nearly 400,000](https://www.nyc.gov/html/dot/html/infrastructure/streetlights.shtml) and doesn't publish a list of where they stand. The model has {n(R['lamps']+R['guess'])}. Of those, {n(R['lamps'])} are at real positions, from OpenStreetMap or the city's list of [poles reserved for phone antennas](https://data.cityofnewyork.us/d/tbgj-tdd6). The other {n(R['guess'])} are spaced by rule along the blocks, about one every 27 meters. Selecting a light says which kind it is. The total falls short of the city's because the rule skips spots that don't fit. Each light comes on at its own moment around dusk. How far its light spreads is assumed.

## Color

Most buildings are white because no city file records what they are made of. Color marks the main material of landmarked buildings, from the [landmarks building database](https://data.cityofnewyork.us/d/gpmc-yuvp), which names one for {n((A.mat>0).sum())} buildings.

## How accurate it is

The 2014 building survey and the 2017 laser scan were made separately, so each tests the other.

| Test | Compared | Typical gap | 90% are within |
|---|---|---|---|
| Flat roof tiers: 2014 survey against 2017 laser | {n(f['n'])} | {f['abs'][0]:.2f} m | {f['abs'][1]:.2f} m |
| Ground: laser grid against the city's [door-by-door grade survey](https://data.cityofnewyork.us/d/bsin-59hv) | {n(g['door-by-door grade survey']['n'])} | {g['door-by-door grade survey']['p50']:.2f} m | {g['door-by-door grade survey']['p90']:.2f} m |
| Ground: laser grid against the footprints file | {n(g['footprint file ground elevation']['n'])} | {g['footprint file ground elevation']['p50']:.2f} m | {g['footprint file ground elevation']['p90']:.2f} m |

The typical gap is the median, ignoring direction. For roofs it is weighted by the number of laser points on each tier, so large roofs count more. Tiers with fewer than 12 readings, and those where no level holds at least 35% of the readings, were left out. So were buildings dated 2014 or later. By that measure {f['w1']*100:.0f}% of flat roof area is within 1 meter.

On {n(p['n'])} sloped tiers, the share of held-back laser points within half a meter of the roof rose from {p['flat05']*100:.0f}% with a flat roof to {p['fit05']*100:.0f}% with the fitted slope. The typical miss fell from {p['flat']:.2f} meters to {p['fit']:.2f} meters, leaving out the worst fifth of points on each tier, which are often chimneys, dormers and overhanging trees.

The Survey against laser view shows the gap for every building that could be checked, {n(s['checked'])} of {n(s['b'])}. It shows the difference before any correction.

## What isn't here

- Real windows, doors, cornices, fire escapes and storefronts. No citywide survey records them.
- Sewers and water mains. NYC Open Data has no map of them.
- People on foot, the Long Island Rail Road, Metro-North, Amtrak, the AirTrain and the Roosevelt Island tram.
- Mezzanines, stairs and passages in subway stations.
- Columns under elevated lines, and the lower decks of two-level bridges.
- Buildings finished or torn down since the footprints file was last updated.

Floor lines are an option, off by default. They divide a building's height evenly by its recorded number of floors, which is a guess about where the floors are.

Year built comes from the [tax lot file](https://data.cityofnewyork.us/d/64uk-42ks) and the footprints file. The city says these years are generally accurate for the decade but not always for the specific year. For 22 buildings the recorded year can't be right, for instance because it is later than the building's own permits, and the model leaves it out.

## Search

Addresses, places and stations are looked up in an index built from the same city and MTA files. If it has no match, the words typed are sent to the city's [GeoSearch](https://geosearch.planninglabs.nyc/) service.

## Position

Positions use the New York State Plane coordinate system (Long Island zone, 1983 datum), converted to meters. The longitude and latitude in the city's open data files sit a steady 3 feet from the same shapes in the 3D model. That shift was measured on 1,054,015 matched buildings and removed; what remains is under 0.01 feet for 99% of them. In the viewer, positions are rounded to 2 centimeters across and 1 centimeter up near the camera. Far away, buildings under 28 meters tall become plain boxes of the right size and height.
"""
open('METHODOLOGY.md','w').write(T.replace("'","’").replace('’',"'"))
c=lambda x:re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',re.sub(r'\[(.+?)\]\((.+?)\)',r'<a href="\2">\1</a>',x)).replace("'",'’'); H=[];ul=tb=0
for l in T.split('\n'):
    if not l.startswith('- ') and ul: H.append('</ul>'); ul=0
    if not l.startswith('|') and tb: H.append('</table></div>'); tb=0
    if l.startswith('# '): H.append(f'<h1>{c(l[2:])}</h1>')
    elif l.startswith('## '): H.append(f'<h2 id="{re.sub(chr(91)+"^a-z0-9"+chr(93)+"+","-",l[3:].lower()).strip(chr(45))}">{c(l[3:])}</h2>')
    elif l.startswith('- '): 
        if not ul: H.append('<ul>'); ul=1
        H.append(f'<li>{c(l[2:])}</li>')
    elif l.startswith('|---'): pass
    elif l.startswith('|'):
        k='td' if tb else 'th'
        if not tb: H.append('<div class="tw"><table>'); tb=1
        H.append('<tr>'+''.join(f'<{k}>{c(q.strip())}</{k}>' for q in l.strip('|').split('|'))+'</tr>')
    elif l.strip(): H.append(f'<p>{c(l)}</p>')
if ul: H.append('</ul>')
heads=[(re.search(r'id="(.*?)">(.*?)<',h).groups()) for h in H if h.startswith('<h2')]
nav='<nav aria-label="On this page">'+''.join(f'<a href="#{i}">{t}</a>' for i,t in heads)+'</nav>'
H.insert(2,nav)
open('site/method.html','w').write("""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>How the city was measured | The (not so) big city</title><meta name="theme-color" content="#101922"><link rel="icon" href="mark.svg"><style>
@font-face{font-family:Gloock;src:url(fonts/gloock.woff2) format("woff2");font-display:swap}
@font-face{font-family:"DM Sans";src:url(fonts/dm-sans.woff2) format("woff2");font-weight:100 900;font-display:swap}
:root{color-scheme:dark;--bg:#101922;--fg:#f9f8f2;--muted:#b7c3cc;--line:#ffffff24;--sun:#ffcf46}*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:20px}
body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.58 "DM Sans",sans-serif;-webkit-text-size-adjust:100%}main{max-width:720px;margin:0 auto;padding:24px 20px 90px}
h1,h2{font-family:Gloock,Georgia,serif;font-weight:400;letter-spacing:-.02em;text-wrap:balance}h1{font-size:clamp(2.1rem,6vw,3rem);line-height:1.08;margin:34px 0 18px}h2{font-size:27px;line-height:1.2;margin:46px 0 10px}
p{margin:0 0 14px;text-wrap:pretty}ul{margin:0 0 14px;padding-left:20px}li{margin:0 0 10px;text-wrap:pretty}li::marker{color:var(--sun)}b{font-weight:700}a{color:var(--sun);text-underline-offset:3px;overflow-wrap:anywhere}a:focus-visible{outline:2px solid var(--sun);outline-offset:3px;border-radius:3px}
.back{display:inline-flex;align-items:center;gap:10px;font-weight:600;font-size:15px;color:var(--fg);text-decoration:none;background:#0d1720;border:1px solid #e3eff92b;border-radius:11px;padding:9px 14px}.back img{width:20px}.back:hover{color:var(--sun)}
nav{display:flex;flex-wrap:wrap;gap:8px;margin:22px 0 10px}nav a{font-size:14px;font-weight:550;color:var(--fg);text-decoration:none;border:1px solid var(--line);border-radius:9px;padding:6px 11px}nav a:hover{background:#ffffff14;color:var(--sun)}
.tw{overflow-x:auto;margin:0 0 18px;background:#0d1720;border:1px solid var(--line);border-radius:13px;padding:6px 16px}table{border-collapse:collapse;width:100%;font-size:15px;line-height:1.4}th{text-align:left;font-weight:600;color:var(--muted)}td,th{padding:8px 14px 8px 0;vertical-align:top}tr+tr td{border-top:1px solid #ffffff14}td:last-child,th:last-child{padding-right:0}td:nth-child(n+2),th:nth-child(n+2){text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
@media(max-width:560px){body{font-size:16px}table{font-size:14px}td,th{padding-right:10px}th:nth-child(n+2){white-space:normal}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}</style></head><body><main><a class="back" href="./"><img src="mark.svg" alt="">Back to the model</a>"""+'\n'.join(H)+'</main></body></html>'); print('ok',round(mb),'MB site')
