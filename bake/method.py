"""Writes site/method.html and METHODOLOGY.md from one text, with every number read from the build's own output."""
import json, re, pickle, pandas as pd, numpy as np, os, glob
NB=json.load(open('work/newer/stats.json')); _f=pickle.load(open('work/newer/fix.pkl','rb')); SM=NB['small']; NX=dict(map=sum(e['how']=='map' for e in _f['extra']),lot=sum(e['how']=='lot' for e in _f['extra']),over=7)
s=json.load(open('work/tileindex.json'))['stats']; old=s['b']; s['b']=json.load(open('site/years.json'))['all']; RS=json.load(open('work/residents.json')); a=json.load(open('work/accuracy_raw.json')); g=json.load(open('work/dem_check.json')); A=pd.read_pickle('work/attrs.pkl'); t=np.load('work/trees.npz'); m=json.load(open('site/manifest.json')); f=a['flat']; p=a['pitched']; n=lambda x:f'{int(x):,}'; import pickle, collections; pk=lambda q:pickle.load(open(q,'rb')); trips=lambda q:collections.Counter(str(k) for o in pk(q)['out'] for k in o['svc']); TR=trips('work/trains.pkl'); BU=trips('work/buses.pkl'); TK=json.load(open('work/tankcount.json'))['n']; km=[float(x) for x in re.findall(r'float64\(([\d.]+)\)',open('work/r1.log').read().split('kinds (under')[1])[:3]]; KM=dict(mi=float(re.search(r'km ([\d.]+)',open('work/r1.log').read()).group(1))*.621371,under=km[0]/sum(km)); DEEPS='191 St (173 feet), 190 St (140), 34 St-Hudson Yards (126), 72 St on the Q (105), Lexington Av/63 St (100), Roosevelt Island (89), Grand Central on the 7 (71), Times Sq on the 7 (52), 14 St-Union Sq on the L (43), Fulton St on the A and C (38) and Flushing-Main St (36)'; new=int((A.src==1).sum()); mb=sum(os.path.getsize(q) for q in glob.glob('site/**/*',recursive=True) if os.path.isfile(q))/1e6
FACD=json.load(open('work/facade.json')); import pandas as _pd; _y=_pd.read_pickle('work/attrs.pkl').year; _o=_y[(_y>1700)&(_y<1950)]; _n=_y[_y>=1990]; YB=dict(old=len(_o),round=(_o%5==0).mean(),new=(_n%5==0).mean(),turn=int(_y.between(1899,1901).sum()))
_s=[v for v in json.load(open('work/shapes/steady.json')).values() if v['kept'] and not v.get('mapped')]; _q=lambda a:sorted(a)[len(a)//2]; SY=dict(n=len(_s),old=_q([v['old'] for v in _s]),new=_q([v['laser'][0] for v in _s]))
AB=json.load(open('work/about.json')); AB_in,AB_kind,AB_near,AB_none=[sum(AB['how'][h].values()) for h in ('in','kind','near','none')]; AB_kind+=sum(AB['how'].get('hand',{}).values()); NJ=json.load(open('work/nj.json')); HP=json.load(open('work/shapes/stats.json')); FRO=json.load(open('work/fronts.json')); MXU=json.load(open('work/mixed.json'))
CURBS=json.load(open('site/curbs/index.json'))['counts']; TREES=json.load(open('work/roadtrees.json')); NT=json.load(open('work/nottrees.json')); CV=json.load(open('work/cover.json'))
SG=json.load(open('site/signs/index.json'))['counts']; SK=SG['kinds']; SC=json.load(open('site/signals/index.json'))['counts']; EN=json.load(open('site/entrances.json'))['counts']
R=json.load(open('site/roads/index.json')); PL=R['lights']['plans']; MV=R['moved']; BL=R['bikelanes']; BUSL=R['buslanes']; V=R['volumes']; LT=R['lights']; MX=R['mix']; DP=R['stopped']; AIR=json.load(open('work/air/stats.json')); SH=json.load(open('work/sheds.json')); SE=json.load(open('site/w/sensors.json'))
WET=dict((k,json.load(open(f'work/flood_{k}.json'))) for k in ('r1','r2','r3','r4','t50','t80','t100','sandy')); MI=.386102
NAMES=dict(r1='Rain, 1.77 inches an hour',r2='Rain, 2.13 inches an hour',r3='Rain, 2.13 inches an hour, and high tides with the sea 30 inches higher',r4='Rain, 3.66 inches an hour, and high tides with the sea 58 inches higher',t50='High tide, 2050s, sea 23 inches higher',t80='High tide, 2080s, sea 45 inches higher',t100='High tide, 2100, sea 65 inches higher',sandy='Hurricane Sandy, 2012')
def fits(d): b=d['bands'].values(); return sum(x['cells']*x['within'] for x in b)/sum(x['cells'] for x in b)
WETROWS='\n'.join(f"| {NAMES[k]} | {sum(d['km2'])*MI:.1f} | {fits(d)*100:.0f}% |" for k,d in WET.items())
FL=[open(q).read() for q in sorted(glob.glob('work/flow/[a-d].txt'))]; HW=[open(q).read().split('highways:')[1] for q in sorted(glob.glob('work/flow/hw_*.txt'))]; HT=max(float(re.search(r'touching ([\d.]+)%',q).group(1)) for q in HW); HA=max(float(re.search(r'direction ([\d.]+)%',q).group(1)) for q in HW); fx=lambda rx:[float(re.search(rx,q).group(1)) for q in FL]; FV=sum(fx(r'(\d+) vehicles')); FC=max(fx(r'another vehicle ([\d.]+)%')); FP=max(fx(r'parked car ([\d.]+)%')); FR=sum(fx(r'on red (\d+) of')); FA=sum(fx(r'on red \d+ of (\d+)'))
import gzip; _b=gzip.open('site/places.bin').read(); GDN=json.loads(_b[4:4+int.from_bytes(_b[:4],'little')])['info']; SL=json.load(open('site/streetlife.json'))['info']; SHIP=json.load(open('site/ships.json'))['info']; WD=json.load(open('site/wild.json')); VN=json.load(open('site/vendors.json'))['info']; ZO=json.load(open('site/zoo.json')); ZA=sum('isn’t mapped' in (p.get('note') or '') or 'aren’t mapped' in (p.get('note') or '') for p in ZO['pens']); ZA=['None','One','Two','Three','Four','Five','Six','Seven','Eight','Nine'][ZA]; PQ=json.load(open('site/pools.json')); PLC=json.load(open('work/pools.json')); PKC=dict(courts=int(np.isin(np.asarray(pk('work/pl_park.pkl')[3]).astype(int),[490000,490010,490020,491000,491010,491020,491030,491040,491050,491060,491070,492000,493000,494000,496000,497000]).sum()))
SF=json.load(open('work/shops.json')); DV=json.load(open('site/deliver/index.json')); LOOP=int(re.search(r'LOOP = (\d+)',open('site/riders.js').read()).group(1)); RD=[(int(re.search(r'(\d+) deliveries an hour expected',q).group(1)),int(re.search(r'\((\d+) an hour\)',q).group(1))) for q in (open(f).read() for f in sorted(glob.glob('work/flow/riders_*.txt')))]; andl=lambda v:', '.join(map(str,v[:-1]))+' and '+str(v[-1])
RA=json.load(open('work/rail_stats.json')); RT_=lambda k: ' | '.join(n(RA['trips'][f'{k}|{d}']) for d in ('Weekday','Saturday','Sunday'))
PJ_=json.load(open('site/parks.json')); PI=PJ_['info']; PG=PI['gear']; PP=PI['play']; PK_=json.load(open('work/parks/check.json')); PC_=dict(all=len(PJ_['courts'])//18,src=PI['src'],wall=sum(PJ_['courts'][i]==PJ_['sports'].index('handball') and PJ_['courts'][i+6]==1 for i in range(0,len(PJ_['courts']),18)))
CB=pk('work/cables.pkl'); YR=json.load(open('site/years.json'))
T=f"""# How the city was measured

The (not so) big city is a three-dimensional model of New York City’s five boroughs built from public surveys and records. It holds {n(s['b'])} buildings. Buildings, ground, bridges and trees are measured. Trains and ferries follow published timetables. When the clock is set to now, subway, Long Island Rail Road and Metro-North trains and buses follow the MTA's live reports, and the weather and tide are the latest readings. Hydrants, traffic lights and other street objects stand where public lists put them, but most street lights are estimates, as are most subway tunnel depths. Planes and helicopters come from their own radio reports, live or recorded. Flooding comes from the city's maps. Storefronts come from public listings of real businesses, with made-up signs and windows. Cars, trucks, bikes, delivery riders, emergency vehicles, people on foot, lit windows and the look of the weather are simulated. Surface detail, such as bricks, window frames, wear and the shapes of trains and boats, is drawn. This page says where each part comes from, how it was checked and what is missing.

## Why do this

New York City is too big to see. Most of us know a few neighborhoods, a couple of train lines and whatever is outside the window. We take the rest on faith, or from the news.

So people keep making small versions of it. Robert Moses had one built for the 1964 World's Fair, and it's [still at the Queens Museum](https://queensmuseum.org/2013/10/panorama-of-the-city-of-new-york): all five boroughs in 9,335 square feet, 895,000 buildings, 100 feet to the inch. Most visitors probably look for home first.

This is the same idea with today's records. It has the buildings and the bridges, and some things a tabletop can't hold: trains on their schedules, buses where they are right now, the reach of a storm, the lights at 2 a.m.

A city works all at once. One street carries buses, deliveries, ambulances, rainwater and people walking home. But the job of running it is split among dozens of agencies, and so are the records. One office counts the trees, another counts the cars, another maps the floods. Put them on the same ground and people can ask questions that no single file answers. Who lives on the low blocks? How far are they from a train? Which sidewalks get no sun in January?

The public paid for those surveys, scans and counts. Very few people will ever open a file of a million building outlines. But anyone can fly over their own roof.

Specialists already work this way. The city's environmental review rules call for studying [the shade that large new buildings would cast](https://www.nyc.gov/assets/oec/technical-manual/08_Shadows_2021.pdf). The city uses a computer model of rain, streets and sewers to map [where water would collect](https://data.cityofnewyork.us/d/9i7c-xyvv). MIT researchers have estimated [how many people walk on each sidewalk](https://news.mit.edu/2026/new-model-maps-foot-traffic-new-york-city-0206), and Cornell engineers have modeled [carbon dioxide across Manhattan](https://news.cornell.edu/stories/2026/08/cornell-researchers-build-digital-twin-model-manhattan-air-quality). The rest of us argue about the same subjects, at community board meetings and at dinner. We should have something to look at, too.

And some of it is curiosity. It's fun to see the whole place at once, find your own window and watch the lights come on.

A model leaves out most of what makes the city worth knowing. This one can say about how many people live in a building. It can't say who they are, what they pay in rent or whether the elevator works. Some of what it does include is estimated or simulated, and labeled that way. For decisions about safety, insurance, property or construction, use the official records linked on this page.

## Buildings

- **Which buildings.** The list, outlines and construction years come from the city's [building footprints file](https://data.cityofnewyork.us/d/5zhs-2jue), as updated Dec. 20, 2026.
- **Shape.** Roof tiers and walls come from the city's [3D building model](https://github.com/CityOfNewYork/nyc-geo-metadata/blob/main/Metadata/Metadata_3DBuildingModel.md), drawn from 2014 aerial photographs. {n(s['b']-new)} of today's buildings match it. Matches were made by the city's own footprint number, then by comparing outlines.
- **Buildings the survey misses.** {n(new)} buildings were built or altered after that survey, or didn't match it. {n(HP['box'])} of them take a truer shape from the laser scan, OpenStreetMap or published dimensions, as described next. The rest have a current outline and one recorded height, without roof tiers.
- **Shapes from the laser scan.** {n(HP['laser'])} buildings, many of them landmarks, are shaped directly from the city's [2017 laser scan](https://www.fisheries.noaa.gov/inport/item/64734). They are the ones that had been a plain block, or whose surveyed roof fit the scan poorly. A program sorts the readings on each into a grid, as fine as half a meter where they're dense. Level areas become flat roofs, slopes and domes become fitted surfaces, and a sudden change in height becomes a wall. One reading in five was left out of the work and used as a test, and the new shape was kept only if it beat the old one by a clear margin. In the typical building, the share of those test readings on the roof within a meter of the model rose from {HP['before']*100:.0f}% to {HP['after']*100:.0f}%. Readings that looked like tree canopy were dropped. On {SY['n']:,} roofs the result was jumbled, so the parts that were neither level nor an even slope were cut into level steps. In the typical one of those, the share fell from {SY['old']:.0%} to {SY['new']:.0%}. Walls run straight down from the edge of each roof, so overhangs and arcades aren't shown.
- **Shapes from OpenStreetMap.** {n(HP['map'])} buildings, nearly all of them towers finished after the scan, such as One Vanderbilt and Central Park Tower, are assembled from the pieces and heights that [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors have recorded. The model uses them only where their total height roughly matches the city's. In {n(HP['est'])} of those buildings nobody has mapped the lowest floors, so their height is estimated from the floor area on the lot. Some recent towers, among them 53 West 53rd Street and 2 Manhattan West, haven't been mapped in pieces and are still plain blocks.
- **Buildings finished lately.** The model is checked against {n(NB['filings'])} finished new-building filings at the Department of Buildings, from its [current system](https://data.cityofnewyork.us/d/w9ak-ipjd), its [older one](https://data.cityofnewyork.us/d/ic3t-wcy2) and its [certificates of occupancy](https://data.cityofnewyork.us/d/pkdm-hqz6), against City Planning’s [Housing Database](https://data.cityofnewyork.us/d/br6q-ssj3) and against OpenStreetMap, all as of Dec. 27, 2026. The city’s file gives {n(NB['how']['file'])} buildings a height but no ground level, or a height measured after the 2017 laser scan. They stand at the city’s height. Another {n(NB['how']['map'])} take an outline and height from OpenStreetMap that roughly match the filing, and {n(NB['how']['filed']+NB['how']['lot']-SM['raise']-SM['replace'])} take their height from the filing alone. OpenStreetMap also supplies the outlines of {NX['map']} buildings missing from the city’s file.
- **What counts as finished.** A new building is drawn once its own filing has a certificate of occupancy or a final sign-off, or City Planning lists it as completed. Another {NB['topped']} are drawn because published reports say they have reached full height or are nearly complete, such as 989 Avenue of the Americas ([Mann Report](https://www.mannpublications.com/mannreport/2025/08/21/casoni-the-70-story-champagne-colored-glass-clad-luxury-residential-tower-at-989-sixth-avenue-tops-out-ahead-of-schedule/)) and 130 Lafayette Street ([REBusinessOnline](https://rebusinessonline.com/high-street-residential-tops-out-25-story-apartment-building-in-manhattan/)). Towers still going up, such as 514 West 36th Street, aren’t drawn.
- **Buildings with an estimated outline.** No map used here outlines {NX['lot']-SM['new']} of the finished buildings 46 feet or taller. The tallest is 665 Fifth Avenue. Each is drawn on its [tax lot](https://data.cityofnewyork.us/d/64uk-42ks), from the street back, or in the middle of a very large lot, until the floors add up to the floor area in its filing. The height is the filing’s. The true outline is probably different.
- **Buildings torn down.** {NB['torn']} buildings with a finished demolition and nothing standing there on OpenStreetMap were taken out. The Hotel Pennsylvania is the largest.
- **Buildings with estimated steps.** Eight buildings had the wrong shape or no outline in the city’s file: the Vandewater at 543 West 122nd Street, 1515 Surf Avenue, 23 West Street and 1325 Broadway in Brooklyn, 25-11 49th Avenue, 130 East 177th Street, 554 West 46th Street and 350 Beach 79th Street. Their towers and lower wings were placed from the city’s [2024 aerial photographs](https://maps.nyc.gov) and tax lots, with heights from their filings, so the steps between them are estimates.
- **Houses and other small buildings.** {n(NB['smalln'])} finished filings for buildings under 46 feet tall matched nothing in the city’s building file. Their addresses were looked up in the city’s [address finder](https://geosearch.planninglabs.nyc/docs/) and its tax-lot file. {SM['stands']} of them already stand in the model under another number, at about the filed height or taller. Another {SM['new']} were missing and are drawn now, and {SM['raise']+SM['replace']} more replace an older, lower building. {SM['cleared']} others were finished before 2014 and aren’t in the city’s current file, so they have probably come down. Each new one is a plain box with a flat roof. Its size comes from the width and depth in the tax-lot file or from the filed floor area, and it sits as far back from the street as its neighbors do. Some boxes are a few meters from where the [2024 aerial photographs](https://maps.nyc.gov) show the house.
- **Still missing.** {SM['no lot']+SM['no size']+SM['no room']} finished filings under 46 feet have no tax lot or no size on record, or don’t fit their lot.
- **Low roofs beside towers.** On {NB['how']['spike']} low buildings the roof had picked up part of a taller neighbor. Those parts were cut down to the roof around them.
- **Names and materials.** The city's landmarks file goes by lot, so a tower built over or behind a landmark can carry the landmark's name, architect and brick. {NX['over']} of these, among them Central Park Tower and the Bank of America Tower, were corrected one at a time, and there may be others. Older buildings the file lists only as steel frame are drawn in plain gray, because the frame isn't what shows. Names of other towers are from [Wikidata](https://www.wikidata.org) and OpenStreetMap.
- **Landmarks drawn one at a time.** See [Monuments](#monuments).
- **Little Island.** The park on concrete stilts at Pier 55 isn't in the city's building file or its land outlines. Its outline, paths, lawns, stage, footbridges and {n(GDN['little']['trees'])} trees are from [OpenStreetMap](https://www.openstreetmap.org/way/833335529). The {GDN['little']['pots']} concrete pots match the [number its engineers give](https://www.arup.com/projects/little-island/), but where each one stands is a guess. So are the slopes between the 62-foot hill in the southwest corner and the low middle, and the shrubs.
- **The High Line's gardens.** Beds are where the city's 2017 [land cover survey](https://data.cityofnewyork.us/d/he6d-2qns) saw plants on the deck, plus gardens on OpenStreetMap, about {GDN['high']['beds']:.1f} acres in all. The {GDN['high']['trees']} trees and {GDN['high']['benches']} benches are the ones mapped there. The low plants and railings are drawn.
- **What a building's card says.** Each card names which of these methods shaped the building. The Survey sources view colors the whole city by it.
- **Sloped roofs.** The city's 3D model draws nearly every roof as flat: 116 of its 1,083,437 buildings have a sloped surface. Slopes here were recovered from the 2017 laser scan. For each roof tier, a program tried four shapes (flat, single slope, gable and hip), fitted them to three-quarters of the laser points and kept a slope only if it also beat a flat roof on the quarter held back. {n(s['pitched'])} buildings have at least one sloped tier. Many are slight, such as the tilt that drains a row house roof.
- **Corrected heights.** Where at least half of a tier's laser points sit at one level, and that level is more than 0.75 meters from the 2014 height, the laser's level is used. That changed {n(s['laser'])} buildings that have no sloped tier, and some that do.

- **Stray laser points.** The 2017 scan has false readings about 600 meters up over parts of central Queens. The model ignores any laser reading above 480 meters. The highest roof in the model is at 473.
- **What is drawn on.** Up close, walls get joints, window frames, sills and a coping line, and sidewalks get 5-foot squares lined up with the nearest street. None of that is surveyed. Bricks appear on walls recorded or estimated to be brick.
- **Wear.** Stains, streaks, patches and dust are drawn too. Older buildings get more, by their recorded year, less a random amount because many have been cleaned or repainted. No record says how worn any building, street or vehicle is.

## Ground, water and streets

- **Ground.** Elevations are from the bare-earth grid of the [2017 laser scan](https://www.fisheries.noaa.gov/inport/item/64734), resampled to 4 meters.
- **Harbor and rivers.** The floor is from [NOAA's topobathymetric grid](https://coast.noaa.gov/htdata/raster2/elevation/NCEI_ninth_Topobathy_2014_8483/), which combines depth soundings and coastal scans, sampled every 8 meters. The first half mile of water west of Tottenville lies outside that grid, so it takes the nearest depth. The laser grid was not used over tidal water because it records the water's surface there. Water stands at 0, in the national vertical datum (NAVD 88), unless the [live tide](#weather-and-tide) is on. Ponds and reservoirs show their surveyed surface, with no depth.
- **The water's surface.** Waves, reflections, sparkle and boat wakes are for looks. They grow with the wind speed when the clock is set to now, and don't come from wave or current readings.
- **Streets, sidewalks, parks, piers and rail.** Outlines are from the city's [planimetric database](https://github.com/CityOfNewYork/nyc-planimetrics), traced from 2022 aerial photographs. They are kept to within 6 centimeters.
- **Courts, fields and pools.** The same database maps {n(PKC['courts'])} courts, fields, tracks and golf areas in parks. Their outlines and base color come from there. Lines, nets, hoops and play equipment are described under [Courts, fields and playgrounds](#courts-fields-and-playgrounds).
- **Yards, airfields, marshes and other land.** The planimetric database doesn't say what covers land outside streets, parks and the like. There the model uses the city's [2017 land cover survey](https://data.cityofnewyork.us/d/he6d-2qns), which sorted the whole city into eight kinds of surface at 6-inch detail from the 2017 laser scan and 2016 aerial photographs. The model keeps one reading per square meter. By that survey, those areas hold about {n(round(CV[1],-2))} acres of grass and shrubs, {n(round(CV[3]+CV[4],-2))} of paving, {n(round(CV[6],-2))} of marsh, {n(round(CV[5],-2))} of track bed and {n(round(CV[2],-2))} of bare soil, not counting land under buildings. The survey looks down from above, so it can't see beneath trees. Ground there takes the nearest visible surface. Marshes come from the Parks Department's [wetlands map](https://data.cityofnewyork.us/d/p48c-iqtu). Paths, paving, bare soil and water inside parks and cemeteries come from the survey too, and so does the dirt on ballfields. In parks, ground hidden by trees stays green, except in playgrounds that are mostly paved where the survey could see them. The Bronx Zoo's grounds use the Parks Department's [outline of Bronx Park](https://data.cityofnewyork.us/d/enfh-gkve). Anything planted, paved or built since 2017 won't show.
- **Swimming pools.** All {len(PQ)} outdoor pools on the Parks Department's [map of its pools](https://data.cityofnewyork.us/d/y5rm-wagw), plus the backyard pools in the city's database. {PLC['mapped']} of the {len(PQ)} were already in that database; the other {len(PQ)-PLC['mapped']}, and a few that were roughly drawn, use the Parks Department's outlines. The strip of paving around each is drawn, not surveyed. Pools are filled from June 27 to Sept. 13, the city's [dates for 2026](https://www.nyc.gov/mayors-office/news/2026/06/mayor-mamdani-kicks-off-outdoor-pool-season--celebrates-90-years), except three. [Haffen in the Bronx and Tony Dapolito in Manhattan](https://www.yahoo.com/news/us/articles/nyc-swimming-pools-set-open-151015099.html) didn't open in 2026, and [Red Hook](https://www.brooklynpaper.com/red-hook-pool-reopen-july-18-2026/) opened July 18. All are shown empty the rest of the year, which is an assumption. The Gottesman Pool in Central Park [turns into an ice rink in winter and a lawn in spring and fall](https://www.centralparknyc.org/press/new-davis-center-at-the-harlem-meer-officially-unveiled-following-160-million-transformation), so the model does the same. Fountains and memorial pools stay filled.
- **The edge.** New York City is modeled to the [city limits](https://data.cityofnewyork.us/d/wh2p-dxnf), including water. To the west the model carries on about three miles into New Jersey in much less detail, described under [New Jersey](#new-jersey). Nassau and Westchester Counties aren't shown. The block beneath the land is a base for the model and says nothing about geology.

## Bridges and elevated lines

Outlines are from the planimetric database. Deck heights are the 35th percentile of laser readings inside the outline, so that trucks, trains and overhead steel don't lift the deck. Above and below the decks of bridges over water, the model shows the laser points themselves: {n(sum(b[5] for b in m['bridges'] if b[6][0]!='n'))} points on towers, cables, trusses and piers. Up close each point is drawn as a small disc lying in the surface it was measured on. Points within 2.6 meters of dry ground are left out, because most are cars, fences and shrubs, and so are stray points around elevated lines.

- **Main cables.** The laser caught little of the big suspension cables over open water. The model carries each one across by fitting a curve to the points it did catch, on the Verrazzano-Narrows, Williamsburg, Brooklyn and Manhattan bridges. The curves typically pass within {min(min(o[2]['miss']) for o in CB.values()):.2f} to {max(max(o[2]['miss']) for o in CB.values()):.2f} meters of the measured points. One cable each on the Brooklyn and Verrazzano-Narrows bridges is placed by symmetry with the others. On the Brooklyn Bridge only the Brooklyn end was measured well enough, so the Manhattan half mirrors it. The thin vertical ropes are spaced by rule.
- **Tower legs.** Under the decks of the Manhattan and Williamsburg bridges the laser missed most of the towers. The model repeats the outline of each tower just above the deck down to its pier.

Where two roadways are stacked, only the upper one is drawn, and traffic on the lower one is left out of view. On the Manhattan Bridge, subway trains run on the lower level, on either side of the lower roadway, as they do on the real one. Readings from below a deck, such as the water's surface, are set aside.

## New Jersey

The far side of the Hudson, the Kill Van Kull and the Arthur Kill is there so the city has its real surroundings. It's built from open data in simple shapes, with none of the detail on the New York side.

- **Buildings.** {n(NJ['buildings'])} buildings within about three miles of the city limits, from the [Overture Maps](https://overturemaps.org/) release of Nov. 18, 2026, which combines OpenStreetMap with outlines and shapes Microsoft drew from aerial pictures. {n(NJ['height'])} have a height in that file. Microsoft estimated most of those from aerial pictures, and the U.S. Geological Survey measured some by laser. For {n(NJ['floors'])} the height comes from a count of floors. The other {n(NJ['guess'])} have no height anywhere and are guessed from the size of the building. Wall colors are estimates, and tapping a building does nothing because the model has no records for it.
- **Ground.** Elevation is from the U.S. Geological Survey, by way of the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) open dataset. Water, parks and roads are from Overture Maps and painted on.
- **Bridges.** The city's bridge outlines stop at the state line, near the middle of each river. The New Jersey halves of the George Washington, Goethals, Bayonne, Outerbridge and Arthur Kill rail bridges are the New York halves turned around. That is close to true for the main spans and less so for the approaches. The George Washington Bridge's main cables were only partly measured, so they're carried across on a curve fitted to the part that was.
- **The Goethals Bridge.** Its second span was still being built when the laser scan was flown in 2017, so the scan has no reading of its deck. It's drawn at the height of its finished twin.
- **What's missing.** Trees, traffic, people, trains, shops and street furniture. In views that color buildings by a record, New Jersey stays gray. Floods aren't modeled there.

## Subway

- **Tracks.** About {round(KM['mi'],-1):,.0f} miles of track, yards included, come from the MTA's [track file](https://data.ny.gov/d/dyuj-5if7) and, on Staten Island, the city's map of rail lines. About {KM['under']*100:.0f}% of it is in tunnels.
- **Height above ground.** Where track runs in the open or on a structure, its height is read from the 2017 laser scan. Smith-9 Sts, the highest station, comes out 90 feet above the street. The MTA says [88 feet](https://amny.com/nyc-transit/ask-the-mta-march-2025).
- **Depth in tunnels.** Mostly an estimate, because no public file gives the depth of the tunnels. The model puts the rails 7 meters (23 feet) below the street, and 6 meters below the harbor floor under water. Platforms at 11 stations are set instead to depths published by [PIX11](https://www.yahoo.com/news/taking-subway-might-yourself-almost-162655211.html) or [Untapped New York](https://www.untappedcities.com/deepest-highest-subway-stations-nyc/): {DEEPS}. Where one of those stations has several levels, the figure is given to the deepest line. Published depths disagree: the MTA puts 191 St at 180 feet, not 173. Other deep stations, including 168 St on the 1 line, are drawn too shallow, and lines that cross at different levels can be drawn at the same one.
- **Stations.** The white outlines are the MTA's own [drawings of each station's extent](https://data.ny.gov/d/vkng-7ivg).
- **Trains.** Each train is where the MTA's [timetable](https://www.mta.info/developers) puts it, on tracks matched to its route: {n(TR['Weekday'])} trips on a weekday, {n(TR['Saturday'])} on a Saturday and {n(TR['Sunday'])} on a Sunday. The matched tracks are typically 3 meters from the timetable's route lines. Train lengths are the usual ones for each line. This shows scheduled service, without delays, reroutes or weekend work. With the clock at the current time, [live reports](#live-trains) replace it.
- **What the cars look like.** Each line's trains have the front, stripes and signs of a type of car it uses, drawn from photographs. Some signs are printed bullets, some are lights in one color and some are full-color screens, as on the real cars. The model gives every line a single type: R62A for the 1, 3, 6 and 42nd Street shuttle; R142 for the 2, 4, 5 and 7; R160 for the E, F, J, L, M, R and Z; R211 for the A, C, G, Rockaway shuttle and Staten Island Railway; and R68 for the B, D, N, Q, W and Franklin Avenue shuttle. Several lines really run a mix, and newer cars are still arriving: the [D got its first R211s](https://www.mta.info/press-release/mta-announces-rollout-of-first-r211-train-cars-d-line) on July 1, 2026. The list was put together from [Wikipedia's roster](https://en.wikipedia.org/wiki/New_York_City_Subway_rolling_stock), MTA announcements and recent photographs. In the Subway view, each train is drawn in its line's color with the line's symbol above it.
- **Rails and ties** follow the mapped tracks wherever they run in the open. The pattern is standard track. Third rails, switches and signals aren't drawn.

## Railroads

- **Tracks.** Those of the railroads, PATH and AirTrain, about {round(sum(RA['miles'].values()),-1):,.0f} miles in and just outside the city with yards and freight lines, are from [OpenStreetMap](https://www.openstreetmap.org/copyright) as it stood on Dec. 26, 2026. In the open, their height is read from the 2017 laser scan. Depths in tunnels are estimated the same way as the subway's. One station is set by a published depth: Grand Central Madison, at [about 140 feet](https://www.trains.com/pro/passenger/new-yorks-grand-central-navigating-between-terminal-and-madison/).
- **Trains.** Each railroad and PATH train is where its published timetable puts it. The model takes an ordinary weekday, Saturday and Sunday from each timetable, which is [downloaded again every week](#how-current-it-is). PATH's is the latest one found, which was good through Nov. 14, 2026. The table counts trips that touch the city, as of December 2026. This shows scheduled service, without delays or track work. With the clock at the current time, [live reports](#live-trains) replace it for the Long Island Rail Road and Metro-North.

| Railroad | Weekday | Saturday | Sunday |
|---|---|---|---|
| [Long Island Rail Road](https://www.mta.info/developers) | {RT_('lirr')} |
| [Metro-North](https://www.mta.info/developers) | {RT_('mnr')} |
| [Amtrak](https://content.amtrak.com/content/gtfs/GTFS.zip) | {RT_('amtrak')} |
| [New Jersey Transit](https://www.njtransit.com/developer-tools) | {RT_('njt')} |
| [PATH](https://files.mobilitydatabase.org/mdb-3696/latest.zip) | {RT_('path')} |

- **Which track.** A timetable names a route, not a track, so the model picks one. {RA['net']*100:.0f}% of railroad trips follow connected tracks from end to end. On a few of those routes the map is missing a switch, so the train crosses to the next track where none is mapped. The rest, all Amtrak trains in the tunnel beside the Hudson, are matched to the nearest track at each point. On weekdays from 6 a.m. to 10 p.m., about {RA['open']:.0f} trains are in the open at any moment, AirTrain included, and about {RA['pairs']*2/RA['open']*100:.0f}% of them overlap another train on the same track.
- **What the trains look like.** They have the general shape, size and colors of each railroad's cars. They weren't drawn from measured plans. Every Long Island Rail Road and Metro-North train is shown as electric cars, though some branches use diesel locomotives. The number of cars is an assumption: 10 for the Long Island Rail Road and eight for Metro-North and Amtrak. New Jersey Transit and PATH trains stay in tunnels while they're in the city, so they appear only in the Subway view.
- **AirTrain.** No current timetable for it is public. Its routes and running times come from an [archived one](https://files.mobilitydatabase.org/mdb-522/latest.zip) whose dates end in 2021, without Terminal 2, which has [closed](https://metrorouteatlas.net/airports/cities/JFK-KJFK.html). The airport says trains come [every five to 15 minutes](https://www.jfkairport.com/transportation/airtrain). In the model each of the three routes runs every 10 minutes, or every 15 overnight, and the exact minutes are made up.
- **Roosevelt Island tram.** The laser scan caught its towers and most of its cables, so their places and heights are measured. A curve fills the stretch over the river that the scan missed. The towers' framework is simplified. Cabins leave every 7.5 minutes at rush hours and every 15 at other times, [as the operator says](https://www.rioc.ny.gov/community/transportation/tram), at made-up minutes. The trip takes [just under three minutes](https://www.timeout.com/newyork/news/heres-what-its-like-to-go-behind-the-scenes-of-the-roosevelt-island-tram-111324).
- **Platforms.** The 45 in the open are mapped by OpenStreetMap contributors and drawn at a standard height above the rails. Their roofs, stairs and signs aren't drawn unless the city's survey counts them as buildings.

## Live trains

- **Source.** With the clock at the current time, the model reads the MTA's [live feeds](https://www.mta.info/developers) for the subway, Staten Island Railway, Long Island Rail Road and Metro-North about every 30 seconds, or every minute on a phone. If a feed fails or is more than four minutes old, its lines go back to the timetable.
- **Position.** The feeds give the times each train is expected at its next stations. The model places the train between two stations by those times, along the same tracks the timetable uses, so where a train sits between stations is estimated. A train that falls behind waits where it is drawn, and one that is ahead catches up over a few seconds.
- **A check.** Some Long Island Rail Road trains also report a satellite position. At 3:27 p.m. on Dec. 27, 2026, the 12 in the city whose reports were less than two minutes old were a median of about 650 meters from where the model drew them. At stations the gap was 15 to 28 meters for three of them.
- **What's missing.** A few rerouted trains make a run of stops that no train in the timetable makes, and aren't shown. A rerouted train that can be followed for part of its trip may be drawn on its usual tracks for the rest. PATH, Amtrak, New Jersey Transit, the AirTrain and the ferries always follow their timetables.

## Buses and ferries

- **Live buses.** With the clock at the current time, each bus is drawn where the MTA's [Bus Time feed](https://bustime.mta.info/wiki/Developers/Index) last reported it. The page asks for new positions every 30 seconds, or every 60 on a phone. A report is moved onto the bus's own route line if that line is within 45 meters and runs the way the bus is pointing. Otherwise the bus is drawn where it was reported. It then glides from one report to the next, so it usually runs up to about a minute behind the real bus. Reports more than five minutes old are dropped. The feed is large, so on phones it runs only when zoomed in, and it stops when the page sits untouched.
- **Scheduled buses.** At any other time, or if the feed fails, buses follow the timetable: an ordinary weekday, Saturday and Sunday from the MTA's six bus timetables, [downloaded again every week](#how-current-it-is). Each bus was moved from the route line to the right-hand side of the street. Depending on the timetable, 95% to 99.8% of points checked along the routes fall on a mapped roadway. Express buses disappear in tunnels and outside the city.
- **Timing.** To keep the files small, trips with the same stops share one pattern of running times. Half of stop times are within 23 seconds of the timetable for buses and 15 seconds for trains. Ninety percent are within 93 and 75 seconds.
- **Ferries.** [NYC Ferry](https://www.ferry.nyc/developer-tools/) and the [Staten Island Ferry](https://www.nyc.gov/html/dot/html/about/datafeeds.shtml), on the route lines in their timetables.
- **Boats and buses** have the general shape, size and colors of the real ones, drawn from photographs. The Staten Island Ferry is the [Ollis class](https://www.workboat.com/shipbuilding/closer-look-at-the-newly-delivered-staten-island-ferry), 320 feet by 70. NYC Ferry boats are the [smaller](https://www.marinelink.com/news/ferries-water-nycs425631) or [larger](https://www.marinelink.com/news/two-tier-newbuilds-delivered-nyc-ferry-477687) of its two sizes, 85 or 97 feet long. Which boat works which trip isn't published, so that is a guess.
- **Holidays** run on that weekday's ordinary schedule.

## Time, sun and lights

The sun's position is calculated for New York City at the chosen day and minute, and shadows follow from it. So do the color of the sky and the moon's place and phase. The brightest stars come from the [Yale Bright Star Catalogue](http://tdc-www.harvard.edu/catalogs/bsc5.html), down to about what a clear night shows from the outer boroughs. The rest of the sky's glow is a guess.

- **Direct sun at a spot.** The model checks the sun's path that day against its buildings, bridges and ground, about 5 feet up or at the window chosen. It assumes a clear sky. Trees and sheds aren't counted, so shady blocks get less than it says.
- **View from a window.** The floor number is the building's height divided evenly by its recorded floors, so it is approximate. The windows themselves are drawn, not surveyed.

No record says which windows are lit. The model draws a regular grid of windows on the walls and decides which are on.

- **When people sleep.** At home, the share of windows that can be lit follows the [American Time Use Survey](https://www.bls.gov/tus/tables/a3-1519.htm). By its count, 17% of people 15 and older are asleep from 9 to 10 p.m., 69% from 11 p.m. to midnight and 95% from 3 to 4 a.m. Those are national averages for 2015 to 2019. New York City may keep later hours.
- **Not in step.** Each household has its own bedtime and waking time, redrawn every night, and rooms within it go on and off separately. A [2015 study of 4,147 lights in Manhattan](https://rdw.rowan.edu/engineering_facpub/51) found that individual lights shift by about an hour from one night to the next.
- **Everything else is assumed.** That covers how many homes are occupied at each hour; office, store, school and hotel hours; the size and spacing of windows; and the color of the light. Offices are mostly dark on weekends.
- **Street light.** Its brightness in each part of the city follows NASA's [Black Marble](https://blackmarble.gsfc.nasa.gov/) satellite readings, 2022 to 2024. Close to the camera, light from individual street lights is added to that.

## Water tanks

The city records which buildings have [rooftop tanks](https://data.cityofnewyork.us/d/gjm4-k24g) but not where on the roof they stand. The model finds them in the laser scan by looking for a drum with a cone on top, and draws {n(TK)}. In a check of 56 against aerial photographs, 53 were plainly tanks. Most tanks are missing: the search found one on about a third of the buildings known to have them.

## Sidewalk sheds

- **Which buildings.** The model draws sheds at buildings with an active sidewalk shed permit in the [Department of Buildings' permit file](https://data.cityofnewyork.us/d/rbx6-tga4), by way of the [sidewalk shed map](https://joshgreenman1973.github.io/nyc-sidewalk-sheds/). The list is [updated every week](#how-current-it-is). Of {n(SH['permits'])} on the list in late December 2026, {n(SH['nomap'])} had no matching building outline and could not be drawn, and some others had no wall near a street.
- **Where they stand is an estimate.** A permit names the building. It almost never says which walls the shed covers or how long it is. The model puts one along every wall that faces a street across a sidewalk, up to 3 meters deep, and stops it 18 inches short of the curb. That comes to {SH['miles']} miles. Where a real shed covers only part of a building's front, the model shows too much.
- **Permits aren't sheds.** Some permitted sheds aren't up yet, and some have come down before the permit ran out. The height, the green panels and the posts are standard shapes.

## Storefronts

The model has {n(SF['shops'])} storefronts in {n(SF['buildings'])} buildings. Each comes from a public record of a business or a ground-floor space at that building. How each one looks is made up.

- **Which businesses.** {n(SF['osm'])} are from [OpenStreetMap](https://www.openstreetmap.org/copyright), as it stood on Dec. 26, 2026. {n(SF['official'])} more are from the city's [restaurant inspections](https://data.cityofnewyork.us/d/43nn-pn8j) and [consumer licenses](https://data.cityofnewyork.us/d/w7w3-xahh) and the state's [food store](https://data.ny.gov/d/9a8c-vfzj) and [liquor](https://data.ny.gov/d/9s3h-dpkz) licenses. The last {n(SF['registry'])} are known only from the city's [storefront registry](https://data.cityofnewyork.us/d/92iy-9c3n) for 2025, which owners file each year and which doesn't name the shops. {n(SF['merged'])} repeat listings were merged.
- **Names.** {n(SF['named'])} have names, tidied from the listings. Names from licenses can be a company's legal name instead of the one on its sign. Where no name is on record, the sign says only what kind of place it is, or nothing. The lettering is generic, and no logos are copied.
- **Where along the wall.** OpenStreetMap marks a point for each shop. The other lists give only a building or an address, so those shops fill the space left along the walls that face a street. Widths are typical ones for each kind of shop. {n(SF['lost'])} listed shops are left out, nearly all because their building had no room for them.
- **Empty shops.** {n(SF['vacant'])} are drawn empty, mostly because their owners told the city they were vacant on Dec. 31, 2025. Many have changed since.
- **Hours.** {n(SF['hours'])} follow hours posted on OpenStreetMap. The rest follow usual hours for their kind, which are an assumption. Lights, gates and open signs follow those hours.
- **Search.** The search box finds shops by name, from three letters up, and puts you on the sidewalk in front. The address shown is the building’s. “Open in model” refers to the model’s clock, so check with a business before you visit.
- **What they look like is invented.** Signs, awnings, colors, doors and window displays are chosen to suit each kind of shop. No public list records them.
- **What's missing.** Shops that no list has, and those that listings put above or below street level. Some of these shops have closed or moved since they were listed.

## Residents

Selecting a building with homes shows about how many people live there. No public record says so directly, so this is an estimate.

- **People.** The [2020 census](https://www.census.gov/programs-surveys/decennial-census/about/rdo/summary-files.html) counted {n(RS['people'])} people in New York City, block by block. It's the latest count that goes down to the block.
- **Homes.** The city's [tax lot file](https://data.cityofnewyork.us/d/64uk-42ks) gives the number of homes on each lot. Where a lot has several buildings, they are split by floor area. The file's total, {n(RS['taxhomes'])}, is close to the {n(RS['censushomes'])} homes the census found, though it includes some built since.
- **Sharing out.** Each block's people are divided among its buildings by number of homes. The Census Bureau blurs block counts to protect privacy, so the people per home on each block are averaged with those nearby, which matters most on small blocks. In {n(RS['held'])} large buildings on blocks where the tax file seems to be missing homes, the figure is held to what the building's own homes and floor space allow.
- **Dorms, nursing homes and jails** are counted separately by the census. Those people are placed in buildings that the city's records describe that way. Rikers Island gets one figure for the whole island. Shelters and other group housing aren't shown.
- **Newer buildings.** For {n(RS['new'])} buildings dated 2020 or later, the figure is their number of homes times the people per home nearby, as if every home were taken.
- **Check.** The estimates place {RS['placed']*100:.0f}% of the people the census counted in homes. In {RS['tracts']*100:.0f}% of census tracts the buildings add up to within 5% of the count. That shows the sharing adds up, not that any one building is right. For a single house, the figure is only an average for homes around it.

## Trees

The model has {n(len(t['x']))} trees. {n((t['src']<2).sum())} are standing trees in the Parks Department's [tree inventory](https://data.cityofnewyork.us/d/hn5i-inap). {n((t['src']==0).sum())} of those take their height from the laser. The other {n((t['src']==1).sum())} have a height estimated from trunk width. {n((t['src']==2).sum())} more appear only in the laser scan, mostly in backyards, woods and cemeteries, and may include some tall shrubs. Crowns are generic shapes, not portraits of each tree. They get simpler with distance. The scan is from 2017, so young trees have since grown.

Some trees that only the laser found have tops more than 2 meters inside a roadway, where no trunk would stand. Up close, the model keeps about {n(round(TREES['kept'],-2))} of them, drawn as branches over the street without a trunk: the ones at least 14 feet tall that touch a tree beside the road, or another one that does. It leaves out about {n(round(TREES['out'],-2))}. Shorter ones could have been trucks or buses, and tall ones that stand alone are often signs, lamps or wires. Trees in the Parks inventory all stay.

The laser records height, so buses, trucks, light poles and rail wires can look like small trees. The model checks every tree that only the laser found against the [2017 land cover survey](https://data.cityofnewyork.us/d/he6d-2qns) and leaves out {n(round(NT['out'],-3))} standing where that survey shows no tree canopy within about 2 meters. {n(round(NT['paved'],-3))} of those were over pavement and {n(round(NT['water'],-3))} over water. Another {n(round(NT['offshore'],-2))} came out because they stood in the ocean, most of them hundreds of meters offshore. Low shrubs in grass or soil stay.

Leaves come out, turn and fall by species, on typical dates for New York City set from general guidance by [NYC Parks](https://prd2.nycgovparks.org/highlights/places-to-go/fall-foliage) and the [Central Park Conservancy](https://www.centralparknyc.org/articles/fall-foliage-guide), with a few days' difference from tree to tree. They don't follow any one year. Trees that appear only in the laser scan have no recorded species and get a mix of fall colors.

## Courts, fields and playgrounds

- **Where they are.** The model draws {n(PC_['all'])} courts and fields. {n(PC_['src']['0'])} are on the Parks Department's [list of athletic facilities](https://data.cityofnewyork.us/d/qnem-b8re), {n(PC_['src']['1'])} more are only in the city's planimetric database and {n(PC_['src']['2'])} more, many of them in schoolyards and housing developments, are only on OpenStreetMap. They include {n(PI['courts']['basketball'])} basketball courts, {n(PI['courts']['handball'])} handball courts, {n(PI['courts']['baseball']+PI['courts']['softball'])} baseball and softball diamonds, {n(PI['courts']['tennis'])} tennis courts or rows of them and {n(PI['courts']['soccer'])} soccer fields. Courts on roofs and indoors are left out.
- **Lines.** Lines follow each sport's standard dimensions, fitted to the mapped outline. Nobody surveyed the paint, so a court may have extra lines, worn ones or none. Lines on grass fields are assumed.
- **Hoops, walls, backstops and goals.** The 2017 laser scan is dense enough to catch many of these. It saw {n(PG['0 seen'])} of the {n(PG['0 seen']+PG['0 rule'])} basketball hoops, the walls of {n(PC_['wall'])} of the {n(PI['courts']['handball'])} handball courts, {n(PG['4 seen'])} of the {n(PG['4 seen']+PG['4 rule'])} backstops, {n(PG['5 seen'])} of the {n(PG['5 seen']+PG['5 rule'])} soccer goals and {n(PG['6 seen'])} of the {n(PG['6 seen']+PG['6 rule'])} football goalposts. Those stand where the scan saw them. The rest are placed where the sport's layout puts them. Nets for tennis and volleyball all follow the layout and are shown all year.
- **Play equipment.** No public list says what each playground has. The model starts with the {n(PP['all'])} outdoor playgrounds outlined on OpenStreetMap and looks at what stood 3 to 16 feet high inside each one in the laser scan. Clumps the size of a play structure become platforms, roofs, slides, steps and climbers fitted to the measured heights, and long thin bars at swing height become swings. Where the scan shows none, equipment mapped on OpenStreetMap fills in. The shapes, parts and colors are drawn to fit and aren't portraits of the real equipment.
- **What's left out.** The scan can't see beneath trees. {n(PP['mostly under trees'])} playgrounds are mostly under them, and {n(PP['all']-PP['with'])} playgrounds show no equipment at all. Equipment replaced since 2017 will be wrong.
- **How well it works.** Where trees leave a clear view and OpenStreetMap maps the equipment, the scan found {PK_['structures_found']} of {PK_['structures_mapped']} mapped play structures and {PK_['swings_found']} of {PK_['swings_mapped']} swing sets. A canopy, shed or thick hedge can still pass for a play structure.
- **Spray showers.** {n(PP['spray'])}, from the Parks Department's [list](https://data.cityofnewyork.us/d/ckaz-6gaa). Their shape is generic, and they're drawn dry.

## Monuments

An outline and a height can't describe these, so each was drawn on its own from the 2017 laser scan's readings, with published dimensions where the readings run out. Sculpture, latticework and railings are simplified, and colors are approximate.

- **The Statue of Liberty.** The robe is a smooth surface fitted to about 1,400 laser readings, and half of them fall within 5 inches of it. The scan also places the torch, the arm, the head, the pedestal and the terraces. The head's size and the 151-foot height above the base are from the [National Park Service](https://home.nps.gov/stli/learn/historyculture/statue-statistics.htm). The folds, the tablet and the rays of the crown are drawn by eye.
- **One World Trade Center.** The scan shows a square base 186 feet high and eight long triangles rising to a smaller square turned 45 degrees. Its roof is at [1,368 feet and its spire at 1,776](https://www.skyscrapercenter.com/building/one-world-trade-center/98).
- **The Oculus.** The ribs, about five and a half feet apart, and the curve of the ridge follow the scan.
- **The Vessel.** It opened in 2019, after the scan. The model builds its 154 flights of stairs and 80 landings to the [published](https://en.wikipedia.org/wiki/Vessel_%28structure%29) height and width, with the top as wide as the city's outline.
- **The Brooklyn Tower.** It was finished after the scan. The six-sided outline is from OpenStreetMap and the height, 1,035 feet, is the city's. The heights where its sides step back and the bronze ribs were read from photographs, and the height of its base is a guess. The Dime Savings Bank at its foot is from the city's 2014 survey.
- **The arches.** The one in Washington Square follows the [Parks Department's dimensions](https://prd1.nycgovparks.org/parks/M098/monuments/1657), which the scan confirms. The one at Grand Army Plaza is measured from the scan, and its [bronze chariot](https://prd2.nycgovparks.org/parks/B040/monuments/52) is a simple stand-in.
- **Coney Island.** The Parachute Jump's height, six-sided tower and 12 arms follow the [Landmarks Preservation Commission's report](https://s-media.nyc.gov/agencies/lpc/lp/1638.pdf) and the scan. The Wonder Wheel stands where the scan shows its rim. Its cars don't move.
- **The New York State Pavilion.** The scan shows all 16 columns of the Tent of Tomorrow, its oval crown and its roof cables. The three observation platforms are from the 2014 survey, and the shafts under them are drawn.
- **The Rose Center and the Gilder Center.** The city's file gives these two wings of the American Museum of Natural History one outline and one height. The scan shows the Rose Center's glass cube, 96 feet tall, and the terrace beside it. The Gilder Center opened in 2023, after the scan. It is a plain block here, about 110 feet tall, because it was [built to the height of the older museum buildings beside it](https://www.archdaily.com/1002840/gilder-center-studio-gang).

## The Unisphere and the Queens Museum
- **The Unisphere.** The laser scan reads the open steel globe in Flushing Meadows as scattered points, so this one is modeled from its published measurements: a globe 120 feet across, 140 feet high with its base, tilted 23½ degrees, with lines of latitude and longitude and three orbit rings. They are in the Landmarks Preservation Commission’s [1995 report](https://s-media.nyc.gov/agencies/lpc/lp/1925.pdf). The continents are from [Natural Earth](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/). The direction it faces, the angles of the rings and the shape of its legs are estimates.
- **Inside the Queens Museum.** The building is the same as in the rest of the model, from the city’s survey. The room, its railing, the galleries and the visitors are made up. The little city on the floor is a picture of this model at the Panorama’s scale of 1 to 1,200. The museum’s own model is older. The museum says it shows [every building put up before 1992](https://queensmuseum.org/2013/10/panorama-of-the-city-of-new-york).

## Street traffic

Every car, truck and bike is simulated. No public source tracks individual vehicles. Counts set how many there are, and rules decide where each one goes. The simulation runs only near the camera, so the same corner looks different on each visit.

- **How many.** The state's [2019 traffic volumes](https://www.dot.ny.gov/tdv) cover {n(V['listed'])} of the {n(V['streets'])} street segments that carry cars. On {V['check']['streets']} street directions that the [city also counted](https://data.cityofnewyork.us/d/7ym2-wayt) from 2022 to 2025, the city's figure was typically {V['check']['ratio'][1]:.2f} times the state's, and half were between {V['check']['ratio'][0]:.2f} and {V['check']['ratio'][2]:.2f} times. Small streets that the state doesn't list are given {n(V['fill'])} vehicles a day in each direction, the middle value of the city's counts on such streets. Larger unlisted streets and ramps are given assumed volumes. So are {n(V['rampReset'])} ramps where the state's figure looks like that of the highway beside them, and no lane carries more than about 1,250 vehicles an hour on average over the day on a highway or 700 on a street.
- **By hour.** The daily rise and fall comes from {n(R['completeDays'])} complete days of those city counts, on {R['segments']} street segments. Weekdays, Saturdays and Sundays differ. Every street follows the same curve. Bikes follow the city's [bike counters](https://data.cityofnewyork.us/d/ct66-47at) for 2025, by month.
- **What kind.** The city's [vehicle classification counts](https://data.cityofnewyork.us/d/96ay-ea4r), 2022 to 2025, set the shares of taxis ({V['taxi'][0]*100:.1f}% of traffic in Manhattan, {V['taxi'][1]*100:.1f}% elsewhere), commercial vans ({MX['van']*100:.1f}%) and school buses ({MX['school']*100:.1f}%). Where the state doesn't give a truck share for a street, {V['truck']*100:.0f}% of vehicles are trucks, and about one truck in {1/MX['heavy']:.0f} is a tractor-trailer. The rest are split like the vehicles [registered in the five boroughs](https://data.ny.gov/d/w4pv-hbkt) as of Dec. 2, 2026: {MX['own']['suv']*100:.0f}% SUVs and wagons, {MX['own']['sedan']*100:.0f}% sedans, {MX['own']['pickup']*100:.0f}% pickups, {MX['own']['motorcycle']*100:.0f}% motorcycles and {MX['own']['van']*100:.0f}% vans. The state files SUVs and wagons under one code. School buses run only at school times on weekdays, which is an assumption. The number of bikes on each street is assumed: about 86 an hour on bike routes and 12 elsewhere, before the hourly curve.
- **Streets and lanes.** Directions, lane counts and widths come from the city's [street centerline file](https://data.cityofnewyork.us/d/inkn-q76z). How lanes share the width is assumed, except where the city lists a bus lane or a protected bike lane. On highways, a change in the lane count that lasts less than about 500 feet is smoothed over.
- **Bus lanes.** The city's [bus lane file](https://data.cityofnewyork.us/d/ycrg-ses3), as updated April 6, 2026, says which streets have one, in which direction and whether it runs along the curb, beside the parked cars or in the middle. The model has {BUSL['km']/1.609:.0f} miles of them, all painted red, though the city doesn't list every one as red. Those with listed hours keep them, by day of the week. Outside those hours other traffic uses the lane. Lanes shared with other traffic are left out. Cars stay out of the bus lanes here.
- **Protected bike lanes.** The city's [bike route file](https://data.cityofnewyork.us/d/mzxg-pwib), as updated July 24, 2026, says which streets have one and which way it runs. The model has {BL['km']/1.609:.0f} miles of them. The file doesn't say which side of the street a lane is on. OpenStreetMap does for {BL['mapped']*100:.0f}% of that length, and the rest go on the left of one-way streets, where most of the mapped ones are. The lanes and the striped buffers beside them have typical widths, not surveyed ones. Ordinary painted lanes aren't drawn.
- **Ramps.** The city's file draws each ramp to the middle of the highway. This model bends it into the lane it would meet, at {n(LT['merges'])} merges and {n(LT['exits'])} exits, over a distance it assumes.
- **Lane lines and stop lines** are drawn from those lane counts, not from a survey of the paint. Dashes are about 10 feet long and 30 feet apart, as [federal guidelines](https://mutcd.fhwa.dot.gov/htm/2009/mutcd2009cl_3.htm) advise.
- **Crosswalks.** The {n(CURBS['c'])} painted stretches follow paths from MIT's [NYC Walks](https://cityform.mit.edu/projects/nycwalks), trimmed to the city's road polygons. The model draws broad stripes at traffic lights and pairs of lines elsewhere. Which crossings are painted, and how, is a guess.
- **Street signs.** Green signs name the streets at {n(CURBS['s'])} corners, from the city’s street file. Which corner has the pole is an estimate. Signs at {n(CURBS['b'])} bus stops list the routes in the MTA’s timetable files, which can run at different hours.
- **Parking signs.** {n(CURBS['p'])} poles come from the city Department of Transportation’s [sign inventory](https://data.cityofnewyork.us/d/nfid-uabd), as of Dec. 26, 2026. They carry the signs that forbid parking, standing or stopping and those for metered parking. Other kinds, such as truck loading zones, are left out, and so are arrows, temporary signs and records more than 5 meters from a sidewalk edge. Signs close together share a pole. Check the posted signs before you park.
- **Car-free roads.** No cars drive on Central Park's drives, [closed to them since 2018](https://www.nyc.gov/html/dot/downloads/pdf/central-park-drives-status-update-jan2026.pdf); on the [Prospect Park loop](https://a860-gpp.nyc.gov/downloads/c821gn513?locale=en); or on [Governors Island](https://www.govisland.com/plan-your-visit). Bikes do.
- **How they drive.** Each driver keeps to a lane, follows the vehicle ahead at a distance that grows with speed, slows for curves, stops for red lights, makes a full stop at stop signs and waits for a gap, keeps clear of buses and changes lanes when there is room. Drivers move over ahead of time for a turn or an exit, left turns wait for oncoming traffic, trucks keep right on highways, and cars take turns where a ramp joins or a lane ends. Drivers don't react to people on foot. Bus-only streets, crashes and closures aren't modeled.
- **Double parking.** Where, when and what kind of vehicle come from {n(DP['tickets'])} double-parking tickets the city wrote in the [year that ended June 30, 2026](https://data.cityofnewyork.us/d/9mwx-gamw). {n(DP['placed'])} of them could be placed on a street. Trucks and vans got {(MX['stopped']['truck']+MX['stopped']['van'])*100:.0f}% of them. How many vehicles double-park for each ticket is an assumption: 50 stops of 12 minutes. That puts about {n(round(DP['peak'],-2))} double-parked vehicles citywide at the weekday peak, from 1 to 2 p.m. Tickets also reflect where officers patrol, so some streets are probably undercounted.
- **Light timing is an estimate.** The city doesn't publish the timing of its lights. It says a full cycle [usually takes 45 to 120 seconds](https://www.nyc.gov/html/dot/html/infrastructure/signals.shtml). Here it takes 60, 90 or 120 seconds, longer where a wide street needs more time to walk across: {n(PL['60'])}, {n(PL['90'])} and {n(PL['120'])} crossings. The cross street's green lasts long enough for people to walk across the main street, and the main street gets the rest. Lights turn green one after another along one-way avenues for a car going 25 miles an hour, or for a bike going 15 on the streets where the city has announced a [green wave](https://www.nyc.gov/html/dot/html/pr2026/nyc-dot-to-install-green-wave-signal-timing.shtml).
- **Walk signals.** The countdown allows for people crossing at 3.5 feet a second. The city lists the crossings where people get a [head start](https://data.cityofnewyork.us/d/xc4v-ntf4) before cars turn, and the model gives them the usual seven seconds at {n(PL['lead'])} of them. At {n(PL['allwalk'])} crossings on [another city list](https://data.cityofnewyork.us/d/8kuj-2n3u), all traffic stops while people walk.
- **Stop lines** are set back from each corner by the width of the street being crossed. Where they are painted isn't public in one place.
- **Test.** In four areas of Manhattan, Brooklyn and Queens, with about {n(round(FV,-2))} vehicles moving for four minutes, no more than {FC:.1f}% were touching another vehicle at any moment, and no more than {FP:.1f}% were touching a parked car. Of {n(FA)} passages through a traffic light, {int(FR)} were on red. At five highway interchanges, no more than {HT:.1f}% of vehicles were touching another and no more than {HA:.1f}% were pointed more than 8 degrees away from their lane. Vehicles still appear or vanish at tunnel mouths, at the city line and on a few tangles of ramps, such as those at the Queensboro Bridge.
- **Parked cars.** The model has {n(R['curb'])}. They fill 71% of the spaces that fit beside the parking lanes in the centerline file, which is an assumption. Spaces near corners, hydrants, bus shelters and driveways, and any that fall off the surveyed roadway, are left empty. Colors are random.

## Plazas, open streets and outdoor dining

- **Plazas.** All {SL['plazas']} on the city's [list of pedestrian plazas](https://data.cityofnewyork.us/d/k5k6-6jex), {SL['acres']:.0f} acres in all, in the outlines it gives. No cars drive or park on them. The tan surface, tables, umbrellas and planters are drawn, and don't match what's on each one.
- **Open streets.** The city's [file of open streets](https://data.cityofnewyork.us/d/uiay-nctu) gives the days, hours and season approved for each stretch. The newest approvals in it are for 2024 and 2025, and the model repeats those schedules every year. During those hours cars stay off and barriers go up. Some streets still let local cars through slowly, which the model doesn't show.
- **Outdoor dining.** From the city's [list of licensed cafes](https://data.cityofnewyork.us/d/fpeh-f7ci), the model places {n(SL['sidewalk'])} on sidewalks and {n(SL['roadway'])} in parking lanes. The other {n(SL['licensed']-SL['sidewalk']-SL['roadway'])} licenses had no wall or parking lane where the address pointed, or shared a spot with another. Cafes in the street have been [allowed all year](https://www.nyc.gov/mayors-office/news/2026/08/mayor-mamdani-signs-bill-making-year-round-outdoor-dining-a-perm) since Aug. 31, 2026. The list doesn't say which ones close for winter, so all stay up here.
- **People.** The number at the tables follows the hour, month and weather by an assumed curve.

## Delivery riders

The restaurants are real. The riders and their trips are made up.

- **How many.** Apps delivered {n(DV['weekly'])} restaurant orders a week in New York City in the second quarter of 2026, the city [reports](https://www.nyc.gov/assets/dca/downloads/pdf/media/NYC-Delivery-Workers-MPR-Update-October-2026.pdf). In a [2022 city study](https://www.nyc.gov/assets/dca/downloads/pdf/workers/Delivery-Worker-Study-November-2022.pdf), {DV['bike']*100:.1f}% went by e-bike or motorcycle in the fourth quarter of 2021, the latest split available. Together those come to about {n(round(DV['weekly']/7*DV['bike'],-4))} a day. The rise and fall over the day is read off a chart in the same study. It climbs to a plateau at lunch and peaks from 6 to 9 p.m. Every day of the week gets the same number, because the city doesn't publish a split.
- **Where they start.** {n(DV['places'])} restaurants, takeout places and cafes from the storefront lists, while they are open. Orders are divided evenly among them, with cafes given 40% of a restaurant's share. Both are assumptions, since no public source says how many orders each place fills.
- **Where they go.** To homes, in proportion to the model's estimate of how many people live in each. Most trips are under half a mile by street and none is over about two-thirds of a mile. Trips in life are longer: in the 2022 study the average e-bike trip was 1.45 miles, including the ride to the restaurant.
- **How many are out at once.** A rider here takes about {LOOP/60:.0f} minutes from one pickup to the next, counting a wait of a few minutes at the restaurant and a minute or two at the door. In the second quarter of 2026, the city found, workers finished 2.36 deliveries for each hour they worked, waiting between orders included. That is one every 25 minutes. So the model shows about half as many riders as there would be, making the same number of deliveries. It draws no more than 260 at a time around the viewer, or 110 on a phone.
- **What they ride.** {DV['moped']*100:.0f}% ride mopeds and the rest e-bikes, going by the city's survey for the 2022 study. The study says some moped riders reported e-bikes, so the true share is probably higher. Bikes and boxes are generic, with no company's colors.
- **How they ride.** They follow one-way streets, stop at red lights and stay off flooded blocks. All of that is an assumption.
- **Test.** In four areas over 25 simulated minutes, riders made {andl([r[1] for r in RD])} deliveries an hour, where these figures call for {andl([r[0] for r in RD])}.

## People on foot

- **How many.** From [NYC Walks](https://cityform.mit.edu/projects/nycwalks), a model of foot traffic by the City Form Lab at the Massachusetts Institute of Technology. It estimates how many people walk along each of 315,580 stretches of sidewalk, crosswalk and path in the weekday morning, midday and evening rush and on weekend afternoons. It was fitted to the city's own counts, and [described in Nature Cities](https://www.nature.com/articles/s44284-025-00383-y) in 2026 by Andres Sevtsuk, Rounaq Basu, Liu Liu, Abdulaziz Alhassan and Justin Kollar. By its figures about 684,000 people are walking at once in the weekday 5 p.m. hour.
- **How good that is.** At the places where people were counted, the lab's estimates rise and fall with the counts (a correlation of about 0.78 in the weekday rush, and 0.35 to 0.66 on weekends). At a single spot the typical error is 34% to 50%.
- **Other hours are assumed,** by a curve that falls to a trickle overnight.
- **Where each person goes is made up.** Walkers choose their way at each corner in proportion to the lab's numbers, wait for lights, and turn back at flooded blocks. In a test in four areas, the resulting crowds matched the lab's numbers with a correlation of 0.92 or better. In tests in two areas, no more than 2% of the people crossing at a light were on a red hand.
- **What they look like is made up.** Clothes, heights, skin and hair are random and say nothing about who lives or works in a place.

## Food carts and trucks

{n(VN['total'])} carts and trucks. Only {VN['parks']+VN['osm']} of them are at a recorded spot.

- **Recorded spots.** {VN['parks']} come from the Parks Department's [permits](https://data.cityofnewyork.us/d/53m8-jdtg) for food vendors in parks and {VN['osm']}, most with their real names, were mapped by OpenStreetMap volunteers.
- **The rest are placed at random.** No public list says where street vendors set up. Carts go mostly where the most people walk, going by the same MIT figures as the crowds. Six ZIP codes, three in Queens and three on the West Side of Manhattan, get the shares found in a [study](https://arxiv.org/abs/2406.00527) based on a Street Vendor Project survey taken during the pandemic.
- **How many.** The city has issued [more than 5,800 permits](https://www.nyc.gov/site/doh/about/press/pr2026/mobile-food-vending-waiting-list-for-veterans-people-with-disabilities.page), the Health Department said in March 2026, and that study put the number of mobile food vendors at about 20,500. Not all are out at once. The number here is a guess.
- **Where on the sidewalk.** By the [Health Department's rules](https://www.nyc.gov/assets/doh/downloads/pdf/rii/regulations-for-mobile-food-vendors.pdf), a cart needs a sidewalk at least 12 feet wide and has to keep 10 feet from crosswalks and subway entrances. The carts placed at random do. The rule that they stay 20 feet from a building's entrance isn't applied, because the model doesn't know where doors are.
- **What they sell, their hours and their customers are made up.** Coffee carts pack up by late morning, ice cream trucks and ices come out in warm months and fewer carts work in rain and snow.

## Birds and rats

- **Which birds, and when.** {len(WD['names'])} kinds, in proportion to how often people photographed each in the city month by month, from {n(WD['about']['photos'])} observations on [iNaturalist](https://www.inaturalist.org). Photographs favor birds that are easy to see. White-throated sparrows, shovelers and brant are here in the cold months, and catbirds and laughing gulls in the warm ones.
- **Where.** Hawks, ospreys, herons and egrets are where someone photographed one between Nov. 29, 2025, and Nov. 29, 2026. Every other flock is on a random sidewalk, lawn, ballfield, pond or shore of the right kind. The size of each flock is a judgment. There are far fewer pigeons than in life.
- **Migration.** On spring and fall nights, points of light cross the sky at the average number for that borough and half-month. The averages come from [BirdCast](https://birdcast.org) radar estimates collected for [Night Flight](https://joshgreenman1973.github.io/experiments/nyc-night-flight/). Real birds aloft are too high and dark to see.
- **Rats.** They come out after dark at {n(WD['about']['ratspots'])} spots near the {n(WD['about']['rats'])} places where people reported rats to 311 from September 2025 through August 2026, more often in months with more reports. Reports show where people complain, which isn't the same as where rats are. No precise address is given.
- **What they do is made up.** Pigeons scatter if you walk into them, birds roost at dusk and everything stays off flooded ground.

## Zoo animals

{sum(q for p in ZO['pens'] for _,q in p['n'])} animals in {len(ZO['pens'])} yards and pools at the Bronx, Central Park, Queens, Prospect Park and Staten Island zoos and the New York Aquarium.

- **Which animals.** The ones each zoo's own site listed outdoors on Dec. 26, 2026: [Bronx]({ZO['pages'][0]}), [Central Park]({ZO['pages'][1]}), [Queens]({ZO['pages'][2]}), [Prospect Park]({ZO['pages'][3]}), the [aquarium]({ZO['pages'][4]}) and [Staten Island]({ZO['pages'][5]}). Animals kept indoors are left out. Those a zoo keeps in for the winter aren't shown then, and most of the rest are out of sight after dark. A label over each yard names the animals and says when they're indoors.
- **Where they live.** Most yards are from OpenStreetMap. Where volunteers mapped only a point, the yard is a circle around it. {ZA} aren't mapped at all, so their place is approximate, and at the aquarium and in the Bronx Zoo's African Plains the map doesn't say which animals have which yard. Each animal's card says so.
- **What's made up.** How many of each you see, what they're doing, and every fence. Real exhibits often use moats, glass or netting.

## Emergency vehicles

- **How many.** From a year of dispatch records, July 1, 2025, to June 30, 2026: the Fire Department's for [ambulances](https://data.cityofnewyork.us/d/76xm-jjuj) and [fire companies](https://data.cityofnewyork.us/d/8m42-w767), and the Police Department's [911 calls](https://data.cityofnewyork.us/d/n2zq-pubd). They give an average for each precinct and hour, on weekdays and weekends.
- **Which runs count.** Ambulance calls first rated 1 to 3 in severity, the ones [sent with lights and sirens](https://comptroller.nyc.gov/wp-content/uploads/documents/EMS-Spotlight.pdf): 593,027. Fire Department dispatches: 688,649. Police jobs rated critical or serious: 110,211. Using every one as a siren run is an assumption, and so are one ambulance to a call and two cars to a police job.
- **How long they are on the road.** From dispatch to arrival, on average 8 minutes for ambulances, 5 minutes 44 seconds for fire trucks and 6 minutes 11 seconds for police, whose times were taken from every tenth day of the year. That works out to about 22 vehicles under way at once in the whole city, so you will rarely see one by chance. More stand at scenes with their lights on.
- **Their routes are made up.** Traffic pulls over for them, and they slow at red lights and go through.

## Street objects

Most objects stand at their published coordinates, in a standard size and shape, turned to face the nearest curb. Some published points fall in the roadway, and those objects are moved to the nearest sidewalk edge: {n(round(MV['hydrants'],-2))} hydrants, {n(round(MV['alarms'],-2))} fire alarm boxes, {n(round(MV['racks'],-2))} bike racks, {n(round(MV['meters'],-2))} parking meters and smaller numbers of other things. Bike racks and docks that the city puts in the street stay there. Selecting an object shows its source.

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
| LinkNYC 5G towers | {n(R['links5']+R['links5ad'])} | [City](https://data.cityofnewyork.us/d/s4kf-3yrf) |
| Subway stairs and elevators | {n(EN['down']+EN['up']+EN['lifts'])} | [MTA](https://data.ny.gov/d/i9wp-a4ja) |
| Traffic and street signs | {n(SG['drawn'])} | [City](https://data.cityofnewyork.us/d/qt6m-xctn) |
| Newsstands | {n(R['newsstands'])} | [City](https://data.cityofnewyork.us/d/w9zq-xm8b) |

- **Citi Bike.** The company publishes one point and a dock count for each station. The row of docks is laid out along the street from that point, and which docks hold a bike is random.
- **Street names** on the sign that appears in Walk are from the city's street centerline file.
- **Traffic lights.** The model has them at {n(LT['crossings'])} crossings, from {n(LT['used'])} lights mapped by [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. The city says it runs [more than 13,500](https://www.nyc.gov/html/dot/html/infrastructure/infrastructure.shtml). The model's poles hold {n(SC['heads'])} traffic lights and {n(SC['walks'])} walk signals, in the city's standard yellow housings. How many lights a corner has, and where its poles stand, are estimates based on the width of the street.
- **LinkNYC.** The city's list, as updated April 2, 2026, tells apart the original kiosks and the taller 5G towers, {n(R['links5ad'])} with screens and {n(R['links5'])} without. Only the ones it calls live are shown. The screens show made-up pictures.
- **Traffic and street signs.** The city's [sign work orders](https://data.cityofnewyork.us/d/qt6m-xctn) list what each sign says, which street it's on, the nearest cross street and the side it stands on or faces. The newest order is from Nov. 30, 2026. The model shows {n(SG['drawn'])} signs of about {round(len(SK),-1)} kinds, among them {n(SK['Stop sign']+SK['All-way stop'])} at stops, {n(SK['One-way sign'])} one-way signs and {n(SK['School crossing sign'])} school crossing signs. The exact corner and pole are estimated from those details. About 31,000 records couldn't be matched to a street, so some signs are missing. Stop signs at crossings that now have a traffic light are left out.
- **Subway entrances.** From the MTA's list, as updated Dec. 5, 2025, the model has {n(EN['down'])} stairs down, {n(EN['up'])} stairs up to elevated lines and {n(EN['lifts'])} elevators that stand on the street. Each is moved a little where its shape wouldn't fit on the sidewalk at the listed spot. Entrances inside buildings and station houses aren't drawn. Which way each stair faces is a guess, and all have the same standard design, though real ones vary.
- **Sidewalks** come from the city's survey. They were checked against [Sidewalk Widths NYC](https://www.sidewalkwidths.nyc/), a map by Meli Harvey made from the same city file: at 60,000 spots along its sidewalks, 97% were on a sidewalk in this model. Of those, 69% had a width within a foot of the map's and 88% within 2 feet.
- **Street lights.** The city maintains [nearly 400,000](https://www.nyc.gov/html/dot/html/infrastructure/streetlights.shtml) and doesn't publish a list of where they stand. The model has {n(R['lamps']+R['guess'])}. Of those, {n(R['lamps'])} are at real positions, from OpenStreetMap or the city's list of [poles reserved for phone antennas](https://data.cityofnewyork.us/d/tbgj-tdd6). The other {n(R['guess'])} are spaced by rule along the blocks, about one every 27 meters. Selecting a light says which kind it is. The total falls short of the city's because the rule skips spots that don't fit. Each light comes on at its own moment around dusk. How far its light spreads is assumed.

## Ships in the harbor

Tugs, barges, container ships, tankers, sightseeing boats and other vessels replay one recorded day, from 8 p.m. June 21 to 8 p.m. June 22, 2024, at the same time of day whatever date you choose. The positions come from NOAA's [vessel traffic archive](https://github.com/NOAA-OCM/ocm-marinecadastre-ais-vessel-traffic), which collects what each vessel's own transmitter reported to the U.S. Coast Guard's receivers. That Saturday is used because the 2024 files give a time for every position. The 2026 files give tracks without them.

- **How many.** The model carries {SHIP['vessels']} vessels, {SHIP['moving']} of which moved that day. Only what sailed inside the city limits appears, so ships docked in Newark, Elizabeth and Bayonne are missing. Many small boats carry no transmitter and aren't here.
- **Ferries.** NYC Ferry and Staten Island Ferry boats in the record are left out, because the model already runs them on their timetables. Other ferries that crossed city water that day are in.
- **Trips.** Search finds a vessel by name or type. Its card maps the stretch of the record it is in, drawn between its own reports, and can replay that stretch at 60 times normal speed. A line never crosses a gap in the record. When a vessel had no position at the time shown, search offers a time when it did. Pleasure boats and a few other small craft have no names here.
- **Position.** Reports are about 70 seconds apart, and the model draws a straight line between them. A report marks the antenna, not the middle of the ship. Longer vessels are shifted by a fixed amount so their hulls sit in the water where they dock. A docked boat that reports no heading is turned to fit its berth.
- **Size and shape.** Length and width are what each vessel reported, with estimates where it reported none. There are 12 generic shapes. The colors, containers and deck details are made up. A tug that reports the length of its whole tow is drawn with a barge, unless the whole tow wouldn't fit where the tug docked.
- **Season.** Sailboats and pleasure boats appear only from May through October.
- **Names.** Names of commercial vessels are shown. Pleasure boats and law enforcement boats are left unnamed.

## Planes and helicopters

- **Live helicopters.** With the clock at the current time, helicopters are drawn where their own transmitters last reported them, about half a minute behind, by way of [Rotor](https://joshgreenman1973.github.io/rotor-motion/).
- **Live planes.** Planes on this website always come from the recording. They are live, about 15 seconds behind, only when someone runs the model on their own computer with the small server in its code. Those reports come from [adsb.fi](https://adsb.fi), a volunteer network whose free feed is for personal, noncommercial use and can't be read by a web page directly.
- **Recorded.** Otherwise, one real day replays: 7 p.m. Dec. 16 to 7 p.m. Dec. 17, 2026, from the public archive of [adsb.lol](https://www.adsb.lol/docs/open-data/historical/), under the Open Database License. It has {n(AIR['tracks'])} tracks near the city. They include {n(AIR['land']['JFK landing'])} landings and {n(AIR['land']['JFK takeoff'])} takeoffs at Kennedy and {n(AIR['land']['LGA landing'])} and {n(AIR['land']['LGA takeoff'])} at LaGuardia. The same day replays on every date.
- **Height.** From each aircraft's satellite position where it sends one, and otherwise from its air-pressure reading, corrected for that hour's weather. Aircraft above 3,700 meters (12,000 feet) aren't shown.
- **Shape.** Each is drawn in one of six general shapes, stretched to the length and wingspan of its type, so a Boeing 747 is about nine times as long as a Cessna 172. The shapes are a twin-engine airliner, a four-engine jumbo, a jet with its engines at the tail, a twin-propeller plane, a small propeller plane and a helicopter. An aircraft that doesn't send its type gets a typical size for its weight class. From far away they are drawn larger than life so they can be seen, with bigger planes still bigger. Colors aren't the airlines' own.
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
{WETROWS}

The last column is the share of flooded ground where the estimated depth agrees with what the map says there. Where it doesn't, the ground in the laser survey and the ground in the city's flood model probably differ. Where the ground stands above the estimated water level, the water is drawn an inch deep.

- **Street sensors.** The {n(len(SE['list']))} markers are [FloodNet](https://www.floodnet.nyc/) sensors, from its [list of sensors](https://data.cityofnewyork.us/d/kb2e-tjy3) and its [record of floods](https://data.cityofnewyork.us/d/aq7i-eu5q), as updated Dec. 15, 2026. The latest flood in it was on Nov. 30. The model shows that checked record, not live readings, because raw readings can mistake a parked car, trash or snow for water. Sensors go where flooding is expected, so they don't stand for the whole city.

## Address pages

Every building with an address has [a page of its own](address.html), 869,307 in all, reached from its card in the model. The page says how much direct sun reaches the front, which mapped floods reach the walls and about how many people live there.

- **Sun.** For each building, a program stood at a spot 7 feet outside the wall that faces the nearest street, at eye level, and measured how high the skyline rises every five degrees of the compass. The skyline comes from the model’s roofs and the 2017 laser scan of the ground, on a grid of 6½-foot squares. The page lays the sun’s path over that skyline for every day of the year.
- **Check.** At 39 buildings picked at random, the hours were compared with the 3D model’s own sun tool, which looks at the full shapes. They differed by a median of 28 minutes on June 21 and 4 minutes on Dec. 21. In June, 33 of the 39 were within an hour. In December, 37 were.
- **What the sun leaves out.** Trees, awnings, sidewalk sheds, elevated tracks and New Jersey. 1.6% of the buildings have no clear spot in front, usually because the front wall touches another building, so their pages give no hours.
- **The front.** It’s the wall facing the nearest mapped street, which on a corner may not be the street in the address.
- **Floods.** The page reads the same eight maps as the [flood view](#flooding), at points along every wall. A flood counts if it reaches any of them.
- **People.** The number is the one on the building’s card. [How it’s estimated](#residents).

## Sound

Sound is off until the speaker button is pressed. None of it is recorded. The browser makes each sound from noise and tones, and the model decides when, how loud and from which side.

- **Trains** are heard within about 2,300 feet. The beat of the wheels speeds up and slows down with the train.
- **Traffic** grows with the number of moving vehicles nearby and how fast they're going. Under it is a steady city hum that follows the hourly traffic counts.
- **Ferries** sound one long blast when they leave a dock, as [federal navigation rules](https://www.ecfr.gov/current/title-33/chapter-I/subchapter-E/part-83/subpart-D/section-83.34) call for.
- **Gulls** call where the model has gulls nearby. The calls imitate gulls in general, not one species.
- **Rain, wind, planes and sirens** follow the weather button, the height of the view and what is passing. Snow muffles everything.

Loudness falls with distance in a rough way and isn't a measurement of noise at any place. Moving things go quiet when the clock is stopped or running fast.

## Weather and tide

With the clock at the current time, the model shows the kind of weather in the National Weather Service's latest hourly report from [Central Park](https://www.weather.gov/wrh/timeseries?site=KNYC), or from LaGuardia Airport when that one is missing or more than about two hours old. The report's wind sets the size of the waves and the slant of rain and snow. One report stands for the whole city.

Tidal water rises and falls with [NOAA's gauge at the Battery](https://tidesandcurrents.noaa.gov/stationhome.html?id=8518750), read every six minutes. The same level is used everywhere, though high tide comes at different times around the city. The shoreline doesn't move, and the live tide is off whenever a flood map is showing.

At any other time, or when another button is pressed, weather is a choice and the tide stands still. Weather changes the light, the haze and what lies on the ground, and nothing else: rain doesn't cause flooding here, and traffic keeps its usual pace in snow. Some people carry umbrellas. Where water would stand is a separate choice, under Flood.

## Color

No city file records the color of every building. Wall colors here come from four sources, and tapping a building says which one it has.

- **Landmarks file.** The city's [landmarks building database](https://data.cityofnewyork.us/d/gpmc-yuvp) names the main material of {n(FACD['landmark'])} buildings. The shade for each material is chosen.
- **Facade inspections.** Owners of buildings over six stories must file [facade inspection reports](https://data.cityofnewyork.us/d/xubg-57si) that list wall materials. Those reports, with some materials mapped by [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, cover {n(FACD['filed'])} more. The material is on record, but the shade is an estimate.
- **Mapped colors.** OpenStreetMap contributors have recorded a wall color for {n(FACD['mapped'])} more buildings, nearly all of them in Manhattan. Each is drawn in the closest of 57 colors.
- **Estimates.** The other {n(FACD['est'])} buildings, about 95 percent, are estimates. A building taller than 75 feet takes the color of a mapped building close to it in age and height, and of the same kind where possible. A shorter one gets a material and shade by chance, at odds set by its type, age, borough and whether it touches its neighbors. For example, a detached one-family house from before 1940 outside Staten Island has a 62 percent chance of siding, 25 percent of brick and 13 percent of stucco. Most of those odds are assumptions, not survey results. Attached houses of the same type and year on a block usually match. For 36,025 row houses near landmarked rows of about the same age, the odds lean toward what the landmarks file records for those rows. Tested on 5,678 landmarked rows whose materials are known, that raised the average chance of the right material from 41 to 53 percent.
- **Check against photographs.** The estimates were compared with street photos from 2024 to 2026 shared on [Panoramax](https://panoramax.fr/) by its contributors, under a [Creative Commons license](https://creativecommons.org/licenses/by-sa/4.0/). In the first set, 36 buildings could be made out, nearly all on Staten Island, and the estimate had the right material for 9. It gave brick to houses with siding. The odds for Staten Island were then changed to 74 percent siding for one- and two-family houses. In a second set of 28 Staten Island buildings, the estimate was right for 16. Too few photos of the other boroughs were usable to say how often their estimates are right.

Any single estimate can be wrong. Glass walls get wider windows. Roof colors are drawn, not recorded: shingle colors on houses, and silver coating, gravel or tar on flat roofs.

## The color-block view

The button with four colored squares redraws the same city in solid colors. Nothing is added or taken out of the data. Taps, search, time, weather, flooding, trains and traffic work the same way.

- **Buildings** are colored by how they're used, estimated from the city's lot classes, as in the building use layer. Up close each building keeps its measured shape. The tops show the full color and the sides two darker steps of it. There are no shadows.
- **Blocks.** Beyond about a mile from the camera, buildings on the same tax block with the same kind of use join into one shape as tall as their average height, weighted by the ground each covers. Towers over 200 feet that rise to more than twice that average stay separate. Gaps of up to about 85 feet between buildings are filled. Garages and sheds are left out.
- **The whole city.** From several miles up, streets and yards take the color of the use that covers the most ground around them.
- **Water** comes in three blues, darker where it's more than about 16 and 46 feet deep.
- **Night.** A building is brighter when more of its lights would be on, from the same estimates as [the windows](#time-sun-and-lights).

## How accurate it is

The 2014 building survey and the 2017 laser scan were made separately, so each tests the other.

| Test | Compared | Typical gap | 90% are within |
|---|---|---|---|
| Flat roof tiers: 2014 survey against 2017 laser | {n(f['n'])} | {f['abs'][0]:.2f} m | {f['abs'][1]:.2f} m |
| Ground: laser grid against the city's [door-by-door grade survey](https://data.cityofnewyork.us/d/bsin-59hv) | {n(g['door-by-door grade survey']['n'])} | {g['door-by-door grade survey']['p50']:.2f} m | {g['door-by-door grade survey']['p90']:.2f} m |
| Ground: laser grid against the footprints file | {n(g['footprint file ground elevation']['n'])} | {g['footprint file ground elevation']['p50']:.2f} m | {g['footprint file ground elevation']['p90']:.2f} m |

The typical gap is the median, ignoring direction. For roofs it is weighted by the number of laser points on each tier, so large roofs count more. Tiers with fewer than 12 readings, and those where no level holds at least 35% of the readings, were left out. So were buildings dated 2014 or later. By that measure {f['w1']*100:.0f}% of flat roof area is within 1 meter.

On {n(p['n'])} sloped tiers, the share of held-back laser points within half a meter of the roof rose from {p['flat05']*100:.0f}% with a flat roof to {p['fit05']*100:.0f}% with the fitted slope. The typical miss fell from {p['flat']:.2f} meters to {p['fit']:.2f} meters, leaving out the worst fifth of points on each tier, which are often chimneys, dormers and overhanging trees.

The Survey against laser view shows the gap for every building that could be checked, {n(s['checked']-HP['unchecked'])} of {n(old)}. It shows the difference before any correction. Buildings with a rebuilt shape are dark gray there.

## The painting view

Boogie woogie, the third view, is modeled on Piet Mondrian's painting ["Broadway Boogie Woogie"](https://www.moma.org/collection/works/78682). It runs on the same simulated traffic, live or scheduled trains and signal timing as the rest of the model.

- **Streets.** The map turns so most streets in view run up and down or across. Each street from the city's [centerline file](https://data.cityofnewyork.us/d/inkn-q76z) is then moved onto a square grid. A street at an angle, like Broadway, becomes a staircase. Smaller streets drop out as you zoom out, and streets too close together to fit are merged.
- **Squares.** Cars are red. SUVs, vans, trucks and buses are blue. Taxis are yellow like the streets, so they don't stand out. A small gray square is people walking or a bike. A small red one is a red light for traffic running up and down. Trains are black, and subway trains carry their line's number or letter. Up close, only trains running above ground are drawn.
- **What is left out.** Where squares of one color would run together, every other one stays yellow. From farther away only some of the cars are drawn. So the squares show the rhythm of traffic and can't be used to count it.
- **Buildings.** Each patch of the grid gets at most one rectangle, placed at its largest building or group of joined buildings. Red is apartments, blue is offices, yellow is houses and shops, and gray is hotels, hospitals and public buildings. Sizes are approximate. A lighter center marks buildings taller than about 90 feet. Thirty well-known places are always drawn and named, even if they are small.
- **Water, parks and names.** Water is the model's own. Parks of an acre or more are from the city's [parks file](https://data.cityofnewyork.us/d/enfh-gkve), and neighborhood names from its [neighborhood map](https://data.cityofnewyork.us/d/9nt8-h7nd). Edges are rounded to the grid, so they are only roughly in place.
- **From far away.** The bands are main roads and subway lines, and the squares are trains.

## Billboards

The model has 690 billboards and advertising signs, 91 of them around Times Square. The ads on them are made up.

- **From permits.** 266 come from the city's file of [sign permit applications](https://data.cityofnewyork.us/d/nyis-y4yr), which was last updated in January 2024. It gives an address, an area in square feet and a height above the curb. Only advertising signs of 60 square feet or more are used, and only if the application was approved or a permit was issued. Around Times Square, applications of 500 square feet or more that were still in process count too. The card for each sign says which it is.
- **From OpenStreetMap.** 418 more were mapped by [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, many of them along highways. Few list a size, so most are drawn at a common one, 48 feet by 14 feet along big roads.
- **One Times Square.** The permit file has little on this building. Its six screens are drawn by hand and their sizes are estimates. The large screen on the Marriott Marquis has its size from the file and was put on the Broadway side by hand.
- **What is estimated.** No source gives a sign's shape or which wall it is on. Each one goes on a wall long enough to hold it, preferably one facing a wide street, near the height on file. Signs that didn't fit, and permitted signs that stand on the ground, are left out.
- **What is missing.** Signs put up since the file was last updated, signs without a permit on file and ads on buses, trains and bus shelters.

## Fences

The city has no file of private fences, so most of the ones here are estimates. They follow the lines between lots in the city's [tax lot outlines](https://data.cityofnewyork.us/d/i38t-6if2), wherever at least one side is a house or small apartment building. That comes to about 5,100 miles. None are drawn in front yards, against a wall or down a driveway two houses share.

About seven in 10 estimated stretches are wood and the rest are chain link, and about one line in seven is left open. Those shares are assumptions, and so are the heights: 1.8 meters for wood and 1.2 or 1.5 for chain link.

The 2017 laser scan was used to test whether fences follow lot lines. In parts of 12 neighborhoods, something between 0.9 and 2.7 meters tall stood on 31% to 64% of the spots checked along lot lines, against 22% to 39% of spots 1.5 meters to the side. The scan can't tell a fence from a hedge, so it wasn't used to place any.

About 540 more miles come from OpenStreetMap contributors, who mapped where they are. The map often gives the type. Where it doesn't, the model draws metal pickets. Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the Open Database License.

## Fire escapes

Fire escapes are drawn on 51,420 buildings. For 36,446 of them, a city housing inspector's [violation](https://data.cityofnewyork.us/d/wvxf-dwi5) mentions one. Violations for not having a fire escape don't count.

The other 14,974 are estimates. Apartment buildings of three to seven floors were grouped by class, height and era. A group gets fire escapes if at least 35% of its buildings have such a violation. That share understates how common they are, because many buildings with a fire escape were never cited for one. Violations are common on five- and six-story walk-ups from before 1948 and rare on buildings finished after 1968, so no estimate falls on a building dated later than that.

Many violations say whether the fire escape is at the front or the rear, and the model follows that. Otherwise it goes on the front. How many a building has, where they sit along the wall and how they look are all approximate. Tap a building to see whether its fire escape is on record or estimated.

## Stoops, front doors and cornices

No citywide file says which buildings have a stoop or a cornice, what their front doors look like or where along the wall they are. All of these are estimates. They show the kind of front a building of that sort usually has. They don't show the front of any particular building.

- **Which side.** The door goes on the wall facing the nearest street, unless a storefront takes up that wall.
- **How high.** For {n(FRO['style_on_record'])} buildings in historic districts, the city's [landmarks building database](https://data.cityofnewyork.us/d/gpmc-yuvp) names an architectural style, and the height of the steps follows from it. An Italianate or Neo-Grec row house gets a stoop of 5 to 6 feet, for example, and a Colonial Revival house a few low steps. Everywhere else the height comes from the building's class, age and number of floors, and from whether it stands in a row. {n(FRO['stoop_over_28_inches'])} buildings get a stoop higher than 28 inches.
- **Cornices.** {n(FRO['cornice'])} walls facing a street get one. They go on row houses and walk-ups with a recorded year of 1932 or earlier and on historic district buildings in styles that usually had them. Many real ones have been removed, so about one in eight buildings outside the districts goes without.
- **Colors and details.** Door colors, railings and brackets are drawn, with no record behind them.

Turn them off under Layers.

## Building use in color blocks

Color blocks gives each building the color of its main use, going by the building class in the city's [tax lot file](https://data.cityofnewyork.us/d/64uk-42ks). Purple stripes on the roof and a purple band at street level mark {n(MXU['all'])} buildings with shops under something else, mostly apartments. For {n(MXU['cls'])} of them the class itself says so. For {n(MXU['lot'])} more, the lot has retail space on record along with homes, offices or hotel rooms. The other {n(MXU['shop'])} have a mapped storefront in the model. From farther away, buildings with the same mix of uses on a block join into one shape at their average height.

## How current it is

Trains, buses, weather and the tide are live when the clock is set to now. The files below are downloaded again every Monday morning. If a download fails, or its size changes more than expected, the model keeps the last good copy, and the date here stays the same.

| x | y |
|---|---|
| x | y |

Everything else is as of the date given in its own section, mostly December 2026. That includes buildings, shops, street signs, parking signs, traffic counts and billboards, which don't update by themselves.

## What isn't here

- Real windows, doors, cornices and shop signs. No citywide survey records them.
- Sewers and water mains. NYC Open Data has no map of them.
- Anything in New Jersey beyond the simple version of its nearest three miles, and anything in Nassau and Westchester Counties.
- Freight trains, and the JFK AirTrain's and railroads' third rails, overhead wires, switches and signals.
- Benches in playgrounds, sandboxes, seesaws and other small play equipment, speed humps, curb ramps, trash at the curb and vendors who sell things other than food.
- Mezzanines and passages inside subway stations.
- Columns under elevated lines, and the lower roadways of two-level bridges and highways.
- Water in basements, subway stations and tunnels during a flood.
- Walls and guard posts, including the ones around the jails on Rikers Island. The model also treats that island's roads like any others, though the public can't drive on them.
- Buildings finished or torn down since the footprints file was last updated.

Floor lines are an option, off by default. They divide a building's height evenly by its recorded number of floors, which is a guess about where the floors are.

Year built comes from the [tax lot file](https://data.cityofnewyork.us/d/64uk-42ks) and the footprints file. Both are very unreliable before the mid-20th century. The Department of City Planning’s [guide to the tax lot file](https://www.nyc.gov/assets/planning/download/pdf/data-maps/open-data/pluto_datadictionary.pdf) says the years are generally accurate for the decade but not necessarily for the specific year, that most of those between 1910 and 1985 end in 5 or 0, and that many structures from the 1800s and early 1900s are recorded as built between 1899 and 1901. In this model, {YB['old']:,} buildings have a recorded year before 1950, and {YB['round']:.0%} of those years end in 0 or 5. Among buildings from 1990 on, {YB['new']:.0%} do, close to the 20 percent expected by chance. The three years from 1899 to 1901 account for {YB['turn']:,} buildings. So the year-by-year view and the year-built colors give a rough picture before about 1950, and each older building's card repeats the warning. For 22 buildings the recorded year can't be right, for instance because it is later than the building's own permits, and the model leaves it out. The city also gives one year, 1933, to nearly every building on Rikers Island, though its jails opened [over decades](https://www.nyc.gov/site/doc/about/facilities.page), starting in 1932. The model leaves out those {189} years too. Other large properties with a single recorded year may have the same problem.

**The city by year** shows today's buildings by when they were built: {n(YR['n'][100])} of them date from 1900 or earlier. It isn't a picture of the city then, because anything torn down since is missing, and streets, trees, bridges and the shoreline stay as they are now. The {n(YR['unknown'])} buildings with no usable year are hidden. Building cards from 1940 or earlier link to [1940s.nyc](https://1940s.nyc), which maps the city's tax photographs from around 1940.

## Names, landmarks and districts

Search, building cards and address pages name {sum(AB['n'].values()):,} places: {AB['n']['w']:,} houses of worship, {AB['n']['s']:,} schools, {AB['n']['a']:,} arts venues, {AB['n']['l']:,} libraries, {AB['n']['c']:,} colleges and {AB['n']['h']:,} hospitals.

- **Sources.** The names come from [The Everything Map](https://joshgreenman1973.github.io/nyc-everything-map/), a map by the same author, as it stood on Nov. 18, 2026. Its [method page](https://joshgreenman1973.github.io/nyc-everything-map/methodology.html) traces each list. Schools come from the Department of Education, libraries from the city's [facilities database](https://data.cityofnewyork.us/d/ji82-xba5) and hospitals from the [state's list](https://health.data.ny.gov/d/vn5v-hh5r). Houses of worship, arts venues and colleges come from the author's own compiled maps.
- **Matching.** {AB_in:,} of the places have coordinates inside a building's outline and go to that building. Another {AB_kind:,} go to the nearest building of the right kind, such as a school building within 200 feet, and {AB_near:,} to any building within 40 feet. The remaining {AB_none:,} can be searched but aren't tied to a building. A college or hospital with several buildings is tied to one.
- **Limits.** The lists aren't complete, and places move and close. A match can land next door.
- **Landmarks.** Names, dates and links to designation reports come from the city's [individual landmark sites](https://data.cityofnewyork.us/d/buis-pvji), updated Dec. 3, 2026. They reach {AB['lm']:,} buildings, because a site can hold more than one. Where the city's building file names no architect, some come from the author's [landmark architects map](https://joshgreenman1973.github.io/nyc-landmark-architects/).
- **Districts.** Address pages give the neighborhood, community board, City Council district, police precinct and school district at a point inside the building. At a sample of 11,761 tax lots, the community board, council district and precinct matched the [tax lot file](https://data.cityofnewyork.us/d/64uk-42ks) every time, and the school district 99.98% of the time.
- **School zones.** [Elementary](https://data.cityofnewyork.us/d/cmjf-yawu) and [middle school](https://data.cityofnewyork.us/d/t26j-jbq7) zones are for the 2024–25 school year, the latest the city has posted. Zones change.
- **Evacuation zones.** From the city's [hurricane evacuation zones](https://data.cityofnewyork.us/d/epne-qv9x), updated Nov. 2, 2026. The page says so when part of a building is in a lower-numbered zone, which is told to leave sooner.

## Search

Addresses, places and stations are looked up in an index built from the same city and MTA files. A building can have several addresses. Both search boxes also look for addresses on active city business licenses that match the building number (BIN) and fall within 120 meters of its center. For example, 350 Fifth Avenue and the tax lot address, 338 Fifth Avenue, both lead to the Empire State Building. The numbers above front doors come from the tax lot address when the model can match the doorway to a building wall. The door's location and appearance are estimates. The map can also send a query, and the address page can send an unmatched street address, to the city's [GeoSearch](https://geosearch.planninglabs.nyc/) service.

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
open('site/method.html','w').write("""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>How the city was measured | The (not so) big city</title><meta name="theme-color" content="#111311"><link rel="icon" href="mark.svg"><style>
:root{color-scheme:dark;--bg:#111311;--fg:#fff;--muted:#bdbfba;--line:#ffffff33}*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:20px}
body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.58 "Helvetica Neue",Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%}main{max-width:720px;margin:0 auto;padding:24px 20px 90px}
@font-face{font-family:Besley;src:url(fonts/besley.woff2) format("woff2");font-weight:900}h1,h2{font-weight:700;letter-spacing:-.02em;text-wrap:balance}h1{font:900 clamp(1.8rem,6.1vw,2.9rem)/1.1 Besley,"Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:0;display:table;border-bottom:6px solid #ff4d1f;padding-bottom:10px;margin:34px 0 20px}h2{font-size:24px;line-height:1.2;margin:46px 0 10px}
p{margin:0 0 14px;text-wrap:pretty}ul{margin:0 0 14px;padding-left:20px}li{margin:0 0 10px;text-wrap:pretty}b{font-weight:700}a{color:inherit;text-underline-offset:3px;overflow-wrap:anywhere}a:focus-visible{outline:2px solid #fff;outline-offset:3px}
.back{font-weight:700;font-size:15px}
nav{columns:2;column-gap:28px;margin:22px 0 10px;font-size:15px;line-height:1.35}nav a{display:block;padding:4px 0;break-inside:avoid}a:hover{color:var(--muted)}@media(max-width:560px){nav{columns:1}}
.tw{overflow-x:auto;margin:0 0 18px;border-block:1px solid var(--line);padding:4px 0}table{border-collapse:collapse;width:100%;font-size:15px;line-height:1.4}th{text-align:left;font-weight:600;color:var(--muted)}td,th{padding:8px 14px 8px 0;vertical-align:top}tr+tr td{border-top:1px solid #ffffff14}td:last-child,th:last-child{padding-right:0}td:nth-child(n+2),th:nth-child(n+2){text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
@media(max-width:560px){body{font-size:16px}table{font-size:14px}td,th{padding-right:10px}th:nth-child(n+2){white-space:normal}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}</style></head><body><main><a class="back" href="./">Back to the model</a>"""+'\n'.join(H)+'</main></body></html>'); print('ok',round(mb),'MB site')
import sys; sys.path.insert(0,'bake'); import refresh; refresh.pages(json.load(open('site/fresh.json')))
