// The weather and the tide right now: the National Weather Service's last hourly report from Central Park, or LaGuardia when that one is missing, and NOAA's gauge at the Battery.
const WX_ = s => `https://api.weather.gov/stations/${s}/observations/latest`, TIDE = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?date=latest&station=8518750&product=water_level&datum=NAVD&time_zone=gmt&units=metric&format=json&application=city-model', WHERE = { KNYC: 'Central Park', KLGA: 'LaGuardia Airport' };
export function nowcast({ wanted, changed }) {
  const me = { wx: null, tide: null, was: null, on: false }; let next = 0, busy = false;
  const get = async u => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000); try { const r = await fetch(u, { signal: stop.signal }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); } };
  async function weather() {
    for (const k of ['KNYC', 'KLGA']) try { const p = (await get(WX_(k))).properties, at = Date.parse(p.timestamp); if (!p.textDescription && p.temperature?.value == null || Date.now() - at > 7.5e6) continue; const w = p.windSpeed?.value; return { p, at, place: WHERE[k], text: p.textDescription, temp: p.temperature?.value ?? null, wind: w == null ? null : w / 3.6, from: p.windDirection?.value ?? null }; } catch { } return null;
  }
  async function water() { try { const q = (await get(TIDE)).data?.[0], z = parseFloat(q?.v), at = Date.parse(q?.t.replace(' ', 'T') + ':00Z'); return Number.isFinite(z) && Date.now() - at < 54e5 ? { z, at } : null; } catch { return null; } }
  async function poll() { busy = true; const [w, t] = await Promise.all([weather(), water()]); busy = false; if (!wanted()) return; if (t && me.tide && t.at > me.tide.at) me.was = me.tide; me.wx = w; me.tide = t; next = Date.now() + (w && t ? 36e4 : 9e4); changed(); }
  setInterval(() => { const on = wanted(); if (on !== me.on) { me.on = on; if (!on) { next = 0; me.wx = me.tide = me.was = null; } changed(); } if (on && !busy && !document.hidden && Date.now() >= next) poll(); }, 600);
  return me;
}
