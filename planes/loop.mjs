// Reads aircraft near New York City from adsb.fi every 10 seconds and posts them to the relay in planes/worker. Runs inside .github/workflows/planes.yml
// for about five and a half hours, starts its own successor, and stays up two more minutes so the feed has no gap. Usage: node planes/loop.mjs [--once] [--dry]
// adsb.fi is a volunteer network whose free feed is for personal, noncommercial use, at most one request a second, with credit.
const FEED = 'https://opendata.adsb.fi/api/v3/lat/40.70/lon/-73.95/dist/26', RELAY = 'https://not-so-big-city-planes.josh-greenman.workers.dev/ingest', AUDIENCE = 'not-so-big-city-planes';
const KEEP = ['hex', 'flight', 't', 'desc', 'category', 'lat', 'lon', 'alt_baro', 'alt_geom', 'track', 'true_heading', 'seen_pos', 'dbFlags'], CEILING = 13500; // feet. The model shows nothing above 12,000
const once = process.argv.includes('--once'), dry = process.argv.includes('--dry'), START = Date.now(), BUDGET = +(process.env.RUN_BUDGET_MIN || 330) * 6e4, sleep = ms => new Promise(r => setTimeout(r, ms)), quick = () => AbortSignal.timeout(9000);
// A broken answer throws, so it's never passed on as an empty sky.
async function read() {
  const r = await fetch(FEED, { headers: { 'User-Agent': 'not-so-big-city-planes' }, signal: quick() }); if (!r.ok) throw Error('adsb.fi answered ' + r.status);
  const j = await r.json(); if (!Array.isArray(j.ac)) throw Error('adsb.fi sent no aircraft list'); const now = Date.now() / 1000, t = j.now > 1e12 ? j.now / 1000 : j.now || now; if (Math.abs(t - now) > 60) throw Error('adsb.fi sent old positions');
  return { t: +t.toFixed(1), source: 'adsb.fi', ac: j.ac.filter(a => a.lat != null && a.lon != null && !((a.alt_geom ?? a.alt_baro) > CEILING)).map(a => { const o = Object.fromEntries(KEEP.filter(k => a[k] != null).map(k => [k, a[k]])); if ((a.dbFlags || 0) & 12) delete o.flight; return o; }) }; // owners who asked for privacy keep it
}
let token = '', until = 0;
async function pass() { // GitHub's signed proof that this job is the one it says it is
  if (token && Date.now() / 1000 < until - 60) return token; const u = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL); u.searchParams.set('audience', AUDIENCE);
  const r = await fetch(u, { headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN }, signal: quick() }); if (!r.ok) throw Error('token request answered ' + r.status);
  token = (await r.json()).value; until = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).exp; return token;
}
async function post(b) { const r = await fetch(RELAY, { method: 'POST', body: JSON.stringify(b), headers: { Authorization: 'Bearer ' + await pass(), 'Content-Type': 'application/json' }, signal: quick() }); if (!r.ok) { if (r.status === 401) token = ''; throw Error('relay answered ' + r.status + ' ' + (await r.text()).slice(0, 160)); } }
async function successor() { for (let i = 0; i < 4; i++) { const r = await fetch(`https://api.github.com/repos/${process.env.REPO}/actions/workflows/planes.yml/dispatches`, { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json' }, body: JSON.stringify({ ref: 'main', inputs: { predecessor: process.env.GITHUB_RUN_ID } }) }); if (r.ok) return console.log('successor started'); console.log('::warning::successor: ' + r.status); await sleep(5000); } throw Error('could not start a successor'); }
if (once || dry) { const b = await read(); if (!dry) await post(b); console.log(b.ac.length, 'aircraft', JSON.stringify(b).length, 'bytes', dry ? JSON.stringify(b.ac[0]) : 'posted'); process.exit(0); }
let good = Date.now(), n = 0, handed = 0, bad = 0;
while (!handed || Date.now() - handed < 12e4) {
  const tick = Date.now(); try { const b = await read(); await post(b); good = Date.now(); bad = 0; if (n++ % 90 === 0) console.log(new Date().toISOString(), b.ac.length, 'aircraft'); } catch (e) { bad++; if (bad < 5 || bad % 30 === 0) console.log('::warning::' + e.message); }
  if (!handed && Date.now() - START > BUDGET) { await successor(); handed = Date.now(); }
  if (Date.now() - good > 36e5) { console.log('::error::nothing delivered for an hour'); process.exit(1); } // the hourly schedule tries again
  await sleep(Math.max(1000, 1e4 * Math.min(6, 1 + (bad > 5 ? bad / 5 : 0)) - (Date.now() - tick)));
}
