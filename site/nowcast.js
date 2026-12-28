// The weather and the tide right now: the National Weather Service's last hourly report from Central Park, or LaGuardia when that one is missing, and NOAA's gauge at the Battery.
const WX_ = s => `https://api.weather.gov/stations/${s}/observations/latest`, TIDE = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?date=latest&station=8518750&product=water_level&datum=NAVD&time_zone=gmt&units=metric&format=json&application=city-model', WHERE = { KNYC: 'Central Park', KLGA: 'LaGuardia Airport' };
// When the Weather Service's server is down, the same two stations' reports from Iowa State University, put in the Weather Service's form
const COPY = { KNYC: 'NYC', KLGA: 'LGA' }, SKY = { RA: 'rain', DZ: 'drizzle', SN: 'snow', SG: 'snow', PL: 'ice_pellets', GR: 'hail', GS: 'hail', FG: 'fog', BR: 'fog_mist', HZ: 'haze', TS: 'thunderstorms', UP: 'rain' };
export function copied(o) { const n = (k, f) => ({ value: typeof o[k] === 'number' ? f(o[k]) : null }), W = (o.presentwx || []).map(c => { const m = String(c).match(/^([-+]?)(VC)?(.*)$/), kinds = m[3].match(/../g) || []; const k = kinds.find(q => SKY[q] && q !== 'TS') || kinds.find(q => SKY[q]); return !m[2] && k ? { intensity: m[1] === '-' ? 'light' : m[1] === '+' ? 'heavy' : null, weather: SKY[k] } : null; }).filter(Boolean), p = / P(\d{4})\b/.exec(o.raw || ''), cover = (o['skycover[code]'] || []).filter(Boolean), say = { OVC: 'cloudy', BKN: 'mostly cloudy', SCT: 'partly cloudy', FEW: 'mostly clear', CLR: 'clear', SKC: 'clear' };
  return { timestamp: o.utc_valid, textDescription: W.map(w => (w.intensity ? w.intensity + ' ' : '') + w.weather.replace('fog_mist', 'mist').replace('_', ' ')).join(', ') || say[cover.at(-1)] || '', presentWeather: W, cloudLayers: cover.map(amount => ({ amount })), temperature: n('airtemp[F]', v => (v - 32) / 1.8), windSpeed: n('windspeed[kt]', v => v * 1.852), windDirection: n('winddirection[deg]', v => v), visibility: n('visibility[mile]', v => v * 1609.34), precipitationLastHour: { value: p ? +p[1] * .254 : W.some(w => /rain|snow|drizzle/.test(w.weather)) ? null : 0 } }; }
export function nowcast({ wanted, changed }) {
  const me = { wx: null, tide: null, was: null, on: false }; const limits = { wx: 7.5e6, tide: 54e5 };
  const fresh = (key, at) => Number.isFinite(at) && at <= Date.now()+60000 && Date.now()-at < limits[key];
  const get = async u => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000); try { const r = await fetch(u, { signal: stop.signal }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); } };
  async function weather() {
    for (const copy of [false, true]) for (const k of ['KNYC', 'KLGA']) try { const p = copy ? copied((await get(`https://mesonet.agron.iastate.edu/json/current.py?station=${COPY[k]}&network=NY_ASOS`)).last_ob) : (await get(WX_(k))).properties, at = Date.parse(p.timestamp); if (!p.textDescription && p.temperature?.value == null || !fresh('wx', at)) continue; const w = p.windSpeed?.value; return { p, at, copy, place: WHERE[k], text: p.textDescription, temp: p.temperature?.value ?? null, wind: w == null ? null : w / 3.6, from: p.windDirection?.value ?? null }; } catch { } return null;
  }
  async function water() { try { const q = (await get(TIDE)).data?.[0], z = parseFloat(q?.v), at = Date.parse(q?.t.replace(' ', 'T') + ':00Z'); return Number.isFinite(z) && fresh('tide', at) ? { z, at } : null; } catch { return null; } }
  // Each source refreshes independently. A slow station should never delay
  // the water level, or a temporary outage erase a still-current reading.
  const sources = [{ key: 'wx', read: weather }, { key: 'tide', read: water }];
  let generation = 0;
  async function poll(source, id) {
    const { key, read } = source;
    source.busy = true;
    const value = await read();
    if (id !== generation) return;
    source.busy = false;
    if (!wanted()) return;
    source.next = Date.now() + (value ? 360000 : 90000);
    if (!value || (me[key] && value.at < me[key].at)) return;
    if (key === 'tide' && me.tide && value.at > me.tide.at) me.was = me.tide;
    me[key] = value;
    changed();
  }
  setInterval(() => {
    const on = wanted();
    if (on !== me.on) {
      me.on = on;
      generation++;
      for (const s of sources) { s.next = 0; s.busy = false; }
      if (!on) me.wx = me.tide = me.was = null;
      changed();
    }
    if (!on || document.hidden) return;
    for (const s of sources) {
      if (me[s.key] && !fresh(s.key,me[s.key].at)) {
        me[s.key] = null;
        if (s.key === 'tide') me.was = null;
        s.next = 0;
        changed();
      }
      if (!s.busy && Date.now() >= s.next) poll(s,generation);
    }
  }, 600);
  return me;
}
