// The weather and the tide right now: the National Weather Service's last hourly report from Central Park, or LaGuardia when that one is missing, and NOAA's gauge at the Battery.
const WX_ = s => `https://api.weather.gov/stations/${s}/observations/latest`, TIDE = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?date=latest&station=8518750&product=water_level&datum=NAVD&time_zone=gmt&units=metric&format=json&application=city-model', WHERE = { KNYC: 'Central Park', KLGA: 'LaGuardia Airport' };
export function nowcast({ wanted, changed }) {
  const me = { wx: null, tide: null, was: null, on: false }; const limits = { wx: 7.5e6, tide: 54e5 };
  const fresh = (key, at) => Number.isFinite(at) && at <= Date.now()+60000 && Date.now()-at < limits[key];
  const get = async u => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000); try { const r = await fetch(u, { signal: stop.signal }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); } };
  async function weather() {
    for (const k of ['KNYC', 'KLGA']) try { const p = (await get(WX_(k))).properties, at = Date.parse(p.timestamp); if (!p.textDescription && p.temperature?.value == null || !fresh('wx', at)) continue; const w = p.windSpeed?.value; return { p, at, place: WHERE[k], text: p.textDescription, temp: p.temperature?.value ?? null, wind: w == null ? null : w / 3.6, from: p.windDirection?.value ?? null }; } catch { } return null;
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
