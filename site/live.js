// Where the MTA says every city bus is right now. Each reported position is moved onto the bus's own route line,
// then the bus glides from one report to the next. When the feed fails, the timetable takes over again.
const KEY = '5ecc401b-fc5b-4048-91bc-df104885f171'; // a browser key, public by design: the companion bus tracker ships the same one
const FEED = 'https://bustime.mta.info/api/siri/vehicle-monitoring-v2.json?VehicleMonitoringDetailLevel=basic&key=' + KEY, one = a => Array.isArray(a) ? a[0] : a;
export function liveBuses({ mv, PJ, groundZ, small, wanted, changed }) {
  const EVERY = small ? 60000 : 30000, OLD = 150000, me = { buses: new Map(), at: 0, state: 'off', onRoute: 0, feed: FEED }; let busy = false, next = 0, fails = 0, lines = null;
  const now = () => performance.now(), set = s => { if (s !== me.state) { me.state = s; changed(); } };
  me.good = () => me.state === 'live';
  function index(s) { lines = new Map(); s.h.routes.forEach((r, i) => lines.set(r[0].toUpperCase(), { i, paths: new Set() })); const by = [...lines.values()]; const byId = []; for (const q of by) byId[q.i] = q; for (let p = 0; p < s.pr.length; p++) byId[s.pr[p]].paths.add(s.pp[p]); for (const q of by) q.paths = [...q.paths].map(p => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = s.fo[p]; i < s.fo[p + 1]; i++) { const x = s.F[i * 3], y = s.F[i * 3 + 1]; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } return [p, a - 60, b + 60, c - 60, d + 60]; }); }
  // nearest point on any of the route's lines that runs the way the bus is pointing
  function snap(s, line, x, y, h, was) {
    let best = null, bd = 45; const ux = Math.cos(h), uy = Math.sin(h), F = s.F;
    for (const [p, a, b, c, d] of line.paths) { if (x < a || x > b || y < c || y > d) continue; for (let i = s.fo[p], e = s.fo[p + 1] - 1; i < e; i++) { const j = i * 3, x0 = F[j], y0 = F[j + 1], dx = F[j + 3] - x0, dy = F[j + 4] - y0, L = dx * dx + dy * dy; if (L < .01) continue; const u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L)), q = Math.hypot(x - x0 - dx * u, y - y0 - dy * u) - (p === was ? 4 : 0); if (q < bd && dx * ux + dy * uy > 0) { bd = q; best = { p, d: s.cl[i] + (s.cl[i + 1] - s.cl[i]) * u }; } } } return best;
  }
  const berth = (s, q, d) => { const p = mv.stops(s, q); if (p < 0 || !mv.cross) return null; let b = null, e = 9; for (let i = s.po[p]; i < s.po[p + 1]; i++) { const g = Math.min(Math.abs(d - s.pd[i]), Math.abs(d - s.p0[i])); if (g < e) { e = g; b = s.pd[i]; } } return b; };
  // the stops a bus makes on the way from one report to the next, as far as there's time for them
  function plan(b) {
    const s = mv.bus, T = (b.t1 - b.t0) / 1000, D = b.d1 - b.d0, p = mv.stops(s, b.p), L = []; let W = 0; b.plan = { L, v: D / T }; if (p < 0 || !mv.riders) return; const id = +String(b.id).replace(/\D/g, '') || 1;
    for (let i = s.po[p] + 1; i < s.po[p + 1]; i++) { const d = s.pd[i]; if (d <= b.d0 + .5 || d > b.d1 + .5) continue; const r = mv.need(s, p, i - s.po[p], id); if (!r || !r.w) continue; const end = d > b.d1 - .5; if (!end) { if (W + r.w > T * .55 || D / (T - W - r.w) > 13) continue; W += r.w; } L.push({ d, r }); }
    const v = b.plan.v = D / (T - W), was = (b.ev || []).filter(e => e.at < b.t0); let t = 0, x = b.d0; for (const o of L) { t += v > 0 ? (o.d - x) / v : 0; o.t = t; x = o.d; was.push({ p: b.p, d: o.d, r: o.r, at: b.t0 + t * 1000 }); if (o.d < b.d1 - .5) t += o.r.w; } b.ev = was;
  }
  me.calls = (b, f) => { const t = now(); b.ev = b.ev.filter(e => (t - e.at) / 1000 < e.r.w + 30); for (const e of b.ev) f(mv.pose(mv.bus, e.p, e.d), e.r, (t - e.at) / 1000); };
  async function take(list) {
    const s = mv.bus, t = now(), seen = new Set(); if (!lines) index(s); let on = 0, n = 0;
    for (const a of list) {
      const v = a.MonitoredVehicleJourney, p = v?.VehicleLocation, at = Date.parse(a.RecordedAtTime); if (!p || !p.Longitude || !(Date.now() - at < 300000)) continue; if (++n % 250 === 0) await new Promise(r => setTimeout(r));
      const id = v.VehicleRef, route = String(v.LineRef).split('_').pop().toUpperCase().replace('+', '-SBS'), line = lines.get(route), { x, y } = PJ(p.Longitude, p.Latitude), h = (v.Bearing || 0) * Math.PI / 180, b = me.buses.get(id) || { id, first: true }, q = line && snap(s, line, x, y, h, b.p); seen.add(id); if (q) on++;
      const from = b.first ? null : me.where(b), call = v.MonitoredCall; b.route = line ? s.h.routes[line.i][0] : one(v.PublishedLineName) || route; b.to = one(v.DestinationName) || ''; b.stop = one(call?.StopPointName) || ''; b.when = call?.ExpectedArrivalTime || ''; b.near = call?.ArrivalProximityText || ''; b.riders = call?.Extensions?.Capacities?.EstimatedPassengerCount; b.stamp = at; b.t0 = t; b.t1 = t + EVERY * 1.08;
      // a new bus rolls up to its first reported spot at an ordinary bus's pace
      // it rests with its front door at a stop when it's reported within a few meters of one, and otherwise clear of crosswalks. A report slightly behind holds it still
      if (q) { const same = b.p === q.p && !b.first && q.d > b.d1 - 35 && q.d - b.d1 < 1500, K = mv.cross, rest = d => K ? K.clear(q.p, d) : d, d = berth(s, q.p, q.d) ?? rest(q.d); b.d0 = same ? from.d : v.ProgressRate === 'normalProgress' ? rest(Math.max(s.cl[s.fo[q.p]], d - 95)) : d; b.p = q.p; b.d1 = Math.max(d, b.d0); const z = K?.find(q.p, b.d1); if (z) b.d1 = z[1]; b.plan = null; b.free = null; }
      else { const last = from && b.free && Math.hypot(from.x - x, from.y - y) < 900 ? from : { x, y }; b.p = -1; b.free = { x0: last.x, y0: last.y, x1: x, y1: y, h, z: groundZ(x, y) }; }
      b.first = false; me.buses.set(id, b);
    }
    for (const id of me.buses.keys()) if (!seen.has(id)) me.buses.delete(id); me.onRoute = on; me.n = me.buses.size; me.at = Date.now(); me.got = now();
  }
  const W = { x: 0, y: 0, z: 0, kd: 0, d: 0, h: 0 };
  me.where = b => {
    if (!me.buses.has(b.id) || b.first) return null; const f = Math.max(0, Math.min(1, (now() - b.t0) / (b.t1 - b.t0))), s = mv.bus; if (b.free) { const q = b.free; return { x: q.x0 + (q.x1 - q.x0) * f, y: q.y0 + (q.y1 - q.y0) * f, z: q.z, kd: 0, d: 0, h: q.h, grade: 0 }; }
    let d = b.d0 + (b.d1 - b.d0) * f; if (mv.cross) {
      if (!b.plan && b.px !== undefined && mv.close(b.px, b.py)) plan(b);
      if (b.plan && b.plan.L.length && f < 1) { const { L, v } = b.plan, t = (now() - b.t0) / 1000; let x = b.d0, t0 = 0; d = null; for (const o of L) { if (t < o.t) break; x = o.d; if (o.d > b.d1 - .5 || t < o.t + o.r.w) { d = x; break; } t0 = o.t + o.r.w; } d ??= Math.min(b.d1, x + (t - t0) * v); }
      d = mv.cross.pass(b.p, d, b.plan ? b.plan.v : (b.d1 - b.d0) / ((b.t1 - b.t0) / 1000), b.d0);
    }
    const m = mv.at(s, b.p, d), x = b.px = m[0], y = b.py = m[1], z = m[2], kd = m[3], a = mv.at(s, b.p, d + 4), ax = a[0], ay = a[1], az = a[2], c = mv.at(s, b.p, d - 4), run = Math.hypot(ax - c[0], ay - c[1]); return { x, y, z, kd, d, h: run > .5 ? Math.atan2(ay - c[1], ax - c[0]) : 0, grade: run > .5 ? (az - c[2]) / run : 0 };
  };
  async function poll() {
    busy = true; const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20000);
    try { const r = await fetch(me.feed, { signal: stop.signal }); if (!r.ok) throw new Error(r.status); const list = (await r.json())?.Siri?.ServiceDelivery?.VehicleMonitoringDelivery?.[0]?.VehicleActivity; if (!list || list.length < 50) throw new Error('empty'); await take(list); fails = 0; if (wanted()) set('live'); next = now() + EVERY; }
    catch (e) { fails++; next = now() + Math.min(240000, 15000 * 2 ** fails); if (me.state !== 'live' || now() - me.got > OLD) set('failed'); }
    clearTimeout(timer); busy = false; changed();
  }
  setInterval(() => { if (!mv.bus) return; if (!wanted()) { if (me.state !== 'off') { set('off'); me.buses.clear(); next = 0; fails = 0; } return; } if (me.state === 'live' && now() - me.got > OLD) set('failed'); if (!busy && now() >= next && !document.hidden) { if (me.state === 'off') set('loading'); poll(); } }, 700);
  return me;
}
