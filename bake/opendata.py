"""The building records as open data -> site/data: one table, a sunlight table, and small lookup files by tax block and by building number.

The main table holds only what comes from the city's own files and from this model's readings of them. A height or shape taken from OpenStreetMap,
a filing or a published figure is left blank and marked. Sunlight depends on every neighbor's shape, OpenStreetMap's among them, so it is a separate
file under OpenStreetMap's license. Buildings the city's footprints file doesn't have, and those torn down since, aren't included.
Run after address.py:  python bake/opendata.py heights   (reads every square, about a minute), then  python bake/opendata.py"""
import sys, os, re, glob, gzip, json, pickle, shutil, time; sys.path.insert(0, 'bake')
import numpy as np, pandas as pd
from multiprocessing import Pool
OUT = 'site/data'; AS_OF = '2026-12-30'
FLOOD = ['flood_rain_1_77in', 'flood_rain_2_13in', 'flood_rain_2_13in_2050s', 'flood_rain_3_66in_2080s', 'flood_tide_2050s', 'flood_tide_2080s', 'flood_tide_2100', 'flood_sandy_2012']

def one(k):
    from address import heights
    _, _, t = heights(k)
    if t is None: return None
    f = f'site/d/{k}.bin'; d = json.loads(gzip.open(f).read()) if os.path.exists(f) else []
    return t['bin'].astype(np.int64), t['top'], t['src'], [[int(b), *r[:8]] for b, r in zip(t['bin'], d) if any(r[1:7])]
def scan():
    ks = sorted(os.path.basename(f)[:-4] for f in glob.glob('site/t/*.bin'))
    with Pool(8) as p: R = [r for r in p.imap_unordered(one, ks, 16) if r]
    b, h, s = [np.concatenate(x) for x in list(zip(*R))[:3]]; json.dump([q for r in R for q in r[3]], open('work/opendata_shown.json', 'w')); np.savez('work/opendata_heights.npz', bin=b, top=h, src=s); print(len(b), 'buildings read')

def addresses():
    """floods and sun from the address pages' files"""
    from address import sunmin
    B = []; F = []; J = []; D = []
    for f in sorted(glob.glob('site/a/*-*.bin')):
        b = gzip.open(f).read(); n = int(np.frombuffer(b, np.uint32, 1)[0]); p = 4
        def take(t, c):
            nonlocal p
            a = np.frombuffer(b, t, c, p); p += a.nbytes; return a
        bins = take(np.uint32, n); take(np.uint16, 5 * n); take(np.int16, 2 * n); good = take(np.uint8, n); take(np.uint8, n)
        band = take(np.uint8, 8 * n).reshape(8, n).T; take(np.uint8, 6 * n); sky = take(np.uint8, 51 * n).reshape(51, n).T; assert p == len(b), f
        B.append(bins); F.append(band > 0); j = sunmin(sky, 172).astype(float); d = sunmin(sky, 355).astype(float); j[good == 0] = d[good == 0] = np.nan; J.append(j); D.append(d)
    b = np.concatenate(B).astype(np.int64); X = pd.DataFrame(np.concatenate(F).astype(int), columns=FLOOD); X['june'] = np.concatenate(J); X['dec'] = np.concatenate(D); X['bin'] = b
    return X.drop_duplicates('bin', keep=False).set_index('bin')

def table():
    diff = []; A = pd.read_pickle('work/attrs.pkl').reset_index(drop=True); H = np.load('work/opendata_heights.npz')
    dup = A.bin.duplicated(keep=False); drawn = pd.DataFrame(dict(bin=H['bin'], top=H['top'], src=H['src'])).drop_duplicates('bin', keep=False).set_index('bin').reindex(A.bin.values)
    gone = pickle.load(open('work/newer/fix.pkl', 'rb'))['gone']; stands = np.isin(A.bin.values, H['bin']); stands[sorted(gone)] = False; s = drawn.src.fillna(0).astype(int).values; src = s & 3; ev = (s >> 2) & 3
    known = drawn.top.notna().values & ~dup.values & ((src != 3) | (ev == 0)); low = known & (drawn.top.values < 1); known &= ~low
    how = np.where(low, 'none', np.where(~known, 'withheld', np.where(src == 3, 'laser', np.where(src == 1, np.where(ev > 0, 'city+laser', 'city'), np.where(ev > 0, 'survey+laser', 'survey')))))
    from pyproj import Transformer
    lon, lat = Transformer.from_crs(2263, 4326, always_xy=True).transform(A.cx.values, A.cy.values)
    bad = set(map(int, re.search(r'const BAD = new Set\(\[([\d, ]+)\]', open('site/app.js').read())[1].split(',')))
    year = A.year.where((A.year > 1650) & ~A.bin.isin(bad) & ~((A.bbl == 2026050040) & (A.year == 1933)))
    # the site corrected some landmark records that belonged to an older building on the same lot; those rows are left blank here
    shown = {r[0]: r for r in json.load(open('work/opendata_shown.json'))}; L = A[['lname', 'matname', 'arch', 'style', 'ldate', 'hd']]
    for i in np.flatnonzero(L.notna().any(axis=1).values):
        r = shown.get(int(A.bin[i])) or [None] * 9
        for c, q in (('matname', 3), ('arch', 4), ('style', 5), ('ldate', 6), ('hd', 7)):
            if isinstance(A.at[i, c], str) and A.at[i, c] != r[q]: diff.append((int(A.bin[i]), A.at[i, 'addr'], c, A.at[i, c], r[q]))
    over = {d[0] for d in diff}; A.loc[A.bin.isin(over), ['lname', 'matname', 'arch', 'style', 'ldate', 'hd']] = None
    tidy = lambda v: ' '.join('; '.join(dict.fromkeys(q.strip() for q in re.split(r'[\r\n]+', v) if q.strip())).split()) if isinstance(v, str) else None   # a few of the city's entries hold line breaks, or the same name twice
    text = lambda c: A[c].map(tidy, na_action='ignore').where(A[c].notna(), None)
    X = addresses().reindex(A.bin.values); X[dup.values] = np.nan
    T = pd.DataFrame(dict(bin=A.bin, footprint_id=A.doitt_id, bbl=A.bbl.where(A.bbl > 0), base_bbl=A.base_bbl.where(A.base_bbl > 0), address=text('addr'), latitude=np.round(lat, 6), longitude=np.round(lon, 6),
        feature_code=A.feature_code, main_building=A.main.astype(int), building_class=A.cls.where(A.cls != '', None), year_built=year, floors=A.floors.where(A.floors > 0), lot_homes=A.units.where(A.bbl > 0),
        footprint_sqft=A.area_ft.round(), ground_ft=A.ground_elevation.round(1), roof_ft=A.height_roof.where(A.height_roof > 0).round(1), model_height_ft=pd.Series(np.where(known, drawn.top.values / .3048, np.nan)).round(1), model_height_source=how,
        landmark_name=text('lname'), historic_district=text('hd'), architect=text('arch'), style=text('style'), material=text('matname'), landmark_date=text('ldate')))
    for f in FLOOD: T[f] = X[f].values
    for c in ('bbl', 'base_bbl', 'year_built', 'lot_homes', 'footprint_sqft', *FLOOD): T[c] = T[c].astype('Int64')
    S = pd.DataFrame(dict(bin=A.bin, sun_minutes_june_21=X.june.values, sun_minutes_december_21=X.dec.values)).dropna(); S = S.astype(int)
    keep = stands; print('left out, torn down', int((~keep).sum()), 'repeated numbers', int(dup.sum())); return T[keep].reset_index(drop=True), S[S.bin.isin(T.bin[keep])], diff

def write(T, S):
    shutil.rmtree(OUT + '/block', ignore_errors=True); shutil.rmtree(OUT + '/bin', ignore_errors=True)
    for d in ('block', 'bin'): os.makedirs(f'{OUT}/{d}', exist_ok=True)
    def save(D, name):
        with gzip.GzipFile(f'{OUT}/{name}', 'wb', 9, mtime=0) as z: z.write(D.to_csv(index=False).encode())
        return dict(file=name, rows=len(D), bytes=os.path.getsize(f'{OUT}/{name}'))
    files = [save(T, 'buildings.csv.gz'), dict(save(S, 'sunlight.csv.gz'), license='ODbL 1.0')]
    F = list(T.columns); plain = lambda v: None if v is None or v is pd.NA or v != v else int(v) if isinstance(v, (float, np.floating)) and v == int(v) else v.item() if isinstance(v, np.generic) else v
    cols = [[plain(v) for v in T[c].astype(object)] for c in F]; rows = list(zip(*cols)); blk = (T.bbl // 10000).astype(int).values; dump = lambda o, p: open(p, 'w').write(json.dumps(o, separators=(',', ':'), ensure_ascii=False))
    for b, ix in pd.Series(range(len(T))).groupby(blk): dump(dict(as_of=AS_OF, block=int(b), fields=F, buildings=[rows[i] for i in ix]), f'{OUT}/block/{b}.json')
    bins = T.bin.values
    for q, ix in pd.Series(range(len(T))).groupby(bins // 1000): dump({str(bins[i]): int(blk[i]) for i in ix if bins[i] % 1000000}, f'{OUT}/bin/{q}.json')
    page(T, S, files)
    info = dict(title='The (not so) big city: building records', as_of=AS_OF, buildings=len(T), blocks=len(set(blk)), fields=F, files=files, lookup=dict(by_block='block/{borough and block, 6 digits}.json', by_bin='bin/{first 4 digits}.json gives each building number its block'), guide='https://joshgreenman1973.github.io/not-so-big-city/data/')
    json.dump(info, open(f'{OUT}/info.json', 'w'), indent=1); print(info['files'], info['blocks'])

U = 'https://joshgreenman1973.github.io/not-so-big-city/data/'
def page(T, S, files):
    n = lambda x: f'{int(x):,}'; mb = lambda f: f"{f['bytes'] / 1e6:.0f} MB"; far = int(((T.model_height_ft - T.roof_ft).abs() > 50).sum()); src = T.model_height_source.value_counts()
    city = 'https://data.cityofnewyork.us/d/'; fp, pl, lp = [f'<a href="{city}{i}">{t}</a>' for i, t in (('5zhs-2jue', 'building footprints'), ('64uk-42ks', 'tax lot file'), ('gpmc-yuvp', 'landmarks file'))]
    fields = [('Identity and place', [
        ('bin', 'Building number. The city’s seven-digit ID. The first digit is the borough: 1 Manhattan, 2 the Bronx, 3 Brooklyn, 4 Queens, 5 Staten Island.'), ('footprint_id', 'The city’s ID for this outline (doitt_id in its file). It is unique in every row.'),
        ('bbl', 'Tax lot, as borough, block and lot. For condominiums this is the billing lot.'), ('base_bbl', 'The lot the building stands on.'), ('address', 'The lot’s address in the tax lot file. Buildings that share a lot share an address.'), ('latitude, longitude', 'The center of the outline. In an L-shaped or U-shaped building it can fall outside the walls.'),
        ('feature_code', 'The city’s code for the kind of structure. 2100 is a building and 5110 a garage. The <a href="https://github.com/CityOfNewYork/nyc-geo-metadata/blob/main/Metadata/Metadata_BuildingFootprints.md">city’s notes</a> list the rest.')]),
      ('Lot and use', [('main_building', '1 for the largest building on the lot, 0 for the others.'), ('building_class', 'The <a href="https://www.nyc.gov/assets/finance/jump/hlpbldgcode.html">city’s class</a> for the lot, such as C0 for a three-family walk-up.'), ('year_built', f'From the footprints file, or the tax lot file where that is blank. Both are very unreliable before the mid-20th century. {n(T.year_built.isna().sum())} are blank, including some known to be wrong.'),
        ('floors', 'The lot’s recorded floors, given only for its main building.'), ('lot_homes', 'Homes on the whole lot. Adding this up across buildings will count large lots many times.')]),
      ('Size', [('footprint_sqft', 'Area of the outline, in square feet.'), ('ground_ft', 'Ground elevation in feet above sea level, from the footprints file.'), ('roof_ft', 'Roof height in feet above the ground, from the footprints file.'), ('model_height_ft', 'Highest point of the model’s version, in feet above the ground. It can include a spire or rooftop structure.'),
        ('model_height_source', f'Where that height is from: “survey,” the city’s 2014 aerial survey ({n(src["survey"])}); “survey+laser,” the same with roof slopes or heights from the 2017 laser scan ({n(src["survey+laser"])}); “laser,” the scan alone ({n(src["laser"])}); “city” or “city+laser,” the footprints file, with or without a correction from the scan ({n(src["city"] + src["city+laser"])}); “none,” no usable reading ({n(src["none"])}); or “withheld,” which is explained under limits ({n(src["withheld"])}).')]),
      ('Landmarks', [('landmark_name, historic_district, architect, style, material, landmark_date', f'From the {lp}. Filled only for buildings the Landmarks Preservation Commission has recorded. The date is the commission’s for construction, as written.')]),
      ('Flooding', [('flood_rain_1_77in, flood_rain_2_13in, flood_rain_2_13in_2050s, flood_rain_3_66in_2080s', 'Rain at that many inches an hour, with today’s sea level or the one expected in the 2050s or 2080s.'), ('flood_tide_2050s, flood_tide_2080s, flood_tide_2100', 'An ordinary high tide in those years.'), ('flood_sandy_2012', 'Hurricane Sandy, Oct. 29, 2012.'),
        ('Reading these', f'1 means the water on the city’s map reaches at least one wall, and 0 means it doesn’t. {n(T.flood_sandy_2012.isna().sum())} rows are blank, most of them garages. The maps are models of what could happen, except Sandy’s, which records what did. They say nothing about basements or sewer backups.')])]
    dl = ''.join(f'<h3>{h}</h3><dl>' + ''.join(f'<dt>{", ".join(f"<code>{x}</code>" for x in k.split(", ")) if k != "Reading these" else k}</dt><dd>{v}</dd>' for k, v in fs) + '</dl>' for h, fs in fields)
    css = re.search(r'<style>(.*?)</style>', open('site/method.html').read(), re.S)[1].replace('url(fonts/', 'url(../fonts/')
    css += 'h3{font-size:18px;margin:26px 0 8px}dl{margin:0 0 14px}dt{font-weight:700;margin-top:12px;overflow-wrap:anywhere}dd{margin:2px 0 0}code{font:.88em/1.5 ui-monospace,Menlo,Consolas,monospace}pre{background:#000;border:1px solid var(--line);padding:14px;overflow-x:auto;margin:0 0 14px;font-size:14px;line-height:1.5}pre code{font-size:inherit}'
    e = T[T.bin == 3019481].iloc[0]; b = int(e.bbl // 10000)
    html = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Building data | The (not so) big city</title><meta name="description" content="Records on {n(len(T))} New York City buildings, free to download or look up."><meta name="theme-color" content="#111311"><link rel="icon" href="../mark.svg"><style>{css}</style></head><body><main><a class="back" href="../">Back to the model</a><h1>Building data</h1>
<p>These are the records behind the buildings in The (not so) big city: {n(len(T))} of them, with location, height, year, use, landmark details and flood exposure. You can download them all or look up one block at a time. There is no key and nothing to sign up for.</p>
<p>This is a snapshot from Dec. 30, 2026. It doesn’t update on its own.</p>
<h2 id="download">Download everything</h2>
<ul><li><a href="buildings.csv.gz"><b>buildings.csv.gz</b></a>, {mb(files[0])}. One row per building, as a compressed table. It has too many rows for a spreadsheet program to open whole.</li><li><a href="sunlight.csv.gz"><b>sunlight.csv.gz</b></a>, {mb(files[1])}. Minutes of direct sun at the front of {n(len(S))} buildings on June 21 and Dec. 21. It has its own <a href="#credit">license</a>.</li></ul>
<h2 id="look-up">Look up a block or a building</h2>
<p>Each tax block has one small file. Its name is the borough number followed by the block number, padded to five digits. Block 948 in Brooklyn is 300948:</p>
<pre><code>{U}block/{b}.json</code></pre>
<p>Inside, <code>fields</code> lists the column names and <code>buildings</code> has one list of values for each building, in the same order.</p>
<p>If you have a building number instead, the file named for its first four digits says which block it’s on:</p>
<pre><code>{U}bin/3019.json</code></pre>
<p>In JavaScript, on any website:</p>
<pre><code>const base = '{U}';
const get = path =&gt; fetch(base + path).then(r =&gt; r.json());

async function building(bin) {{
  const block = (await get(`bin/${{String(bin).slice(0, 4)}}.json`))[bin];
  const {{ fields, buildings }} = await get(`block/${{block}}.json`);
  const row = buildings.find(b =&gt; b[0] === bin);
  return Object.fromEntries(fields.map((f, i) =&gt; [f, row[i]]));
}}

await building(3019481);  // {e.address.title().replace("St Johns", "St. Johns")}, Brooklyn</code></pre>
<p>There is no search. To find, say, every building over 300 feet tall, download the whole table. For live queries of the basic records, use the <a href="https://data.cityofnewyork.us/d/5zhs-2jue">city’s own dataset</a>, which has an interface for programmers. The file <a href="info.json">info.json</a> gives the date, the counts and the field names.</p>
<h2 id="fields">Fields</h2>{dl}
<h3>In the sunlight file</h3><dl><dt><code>sun_minutes_june_21</code>, <code>sun_minutes_december_21</code></dt><dd>Estimated minutes of direct sun, under a clear sky, at a point about five feet above the ground outside the wall nearest the street. The estimate counts shadows from buildings and hills. It leaves out trees, elevated tracks and sidewalk sheds.</dd></dl>
<h2 id="limits">Limits</h2>
<ul><li><b>Heights withheld.</b> {n(src["withheld"])} buildings have no model height here, most of them because their shape came from OpenStreetMap, a builder’s filing or published dimensions. Their <code>roof_ft</code> is still the city’s.</li>
<li><b>Heights that disagree.</b> In {n(far)} rows the two heights differ by more than 50 feet. A spire explains some of them, and a mistake or an old outline in one source explains others. Check both before relying on either.</li>
<li><b>Buildings left out.</b> The model also draws several hundred recent buildings that aren’t in the city’s footprints file. They aren’t here. Neither are 85 the city still lists that have been torn down.</li>
<li><b>Residents.</b> The model’s estimates of how many people live in each building aren’t included. They are too rough to use one building at a time.</li>
<li><b>Placeholder numbers.</b> The city gives 3000000, 4000000 and 5000000 to buildings without a number of their own, two rows each. They can’t be looked up by building number, and their model heights and flood fields are blank. <code>footprint_id</code> tells them apart.</li>
<li><b>Outlines and 3D shapes.</b> These aren’t included. The city publishes both: <a href="https://data.cityofnewyork.us/d/5zhs-2jue">outlines</a> and a <a href="https://github.com/CityOfNewYork/nyc-geo-metadata/blob/main/Metadata/Metadata_3DBuildingModel.md">3D model</a>.</li></ul>
<p>For decisions about safety, insurance, property or construction, use the official records. <a href="../method.html">How the city was measured</a> explains how the model was made and checked.</p>
<h2 id="credit">Sources and credit</h2>
<p>The main table combines the city’s {fp} (updated Dec. 20, 2026), its {pl} (version 26v3) and its {lp}, the 2014 aerial survey, the 2017 laser scan and the flood maps described in the <a href="../method.html">methodology</a>. Those are public records. If you use the table, please credit the city agencies and link to this page.</p>
<p>The sunlight file also depends on building shapes from OpenStreetMap, so it is available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</a>. Credit © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, and share anything you adapt from it under the same terms.</p>
<p>Something wrong? <a href="https://github.com/joshgreenman1973/not-so-big-city/issues/new">Report it</a>, with the building number.</p>
</main></body></html>"""
    open(f'{OUT}/index.html', 'w').write(html)

if __name__ == '__main__':
    if sys.argv[1:] == ['heights']: scan(); sys.exit()
    t = time.time(); T, S, diff = table(); T.to_pickle('work/opendata.pkl'); S.to_pickle('work/opendata_sun.pkl'); print(len(T), 'landmark records blanked', len({d[0] for d in diff})); print(T.model_height_source.value_counts().to_dict()); write(T, S); print(round(time.time() - t), 's')
