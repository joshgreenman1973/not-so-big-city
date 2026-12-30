// The 50 invented New Yorkers in motion: where each one is now, what the page says about it, and handing them to the crowd and the traffic.
import { schedule, at, unpackLives } from './lives.js';
import { light } from './flow.js';
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
// Days when nobody goes to school: summer, the week after Christmas, Presidents’ Day week and the main holidays. Offices close on the main holidays only.
const nth = (y, m, dow, n) => { const d = new Date(y, m, 1); return 1 + (dow - d.getDay() + 7) % 7 + (n - 1) * 7; }, lastMon = (y, m) => { const d = new Date(y, m + 1, 0); return d.getDate() - (d.getDay() + 6) % 7; };
export function daysOff(date) { const y = date.getFullYear(), m = date.getMonth(), d = date.getDate(), md = m * 100 + d, work = md === 1 || md === 604 || md === 1125 || m === 4 && d === lastMon(y, 4) || m === 8 && d === nth(y, 8, 1, 1) || m === 10 && d === nth(y, 10, 4, 4), P = nth(y, 1, 1, 3);
  return { work, school: work || md >= 526 && md <= 808 || md >= 1124 || m === 0 && d === nth(y, 0, 1, 3) || m === 1 && d >= P && d < P + 5 || md === 519 || md === 1011 || m === 10 && d === nth(y, 10, 4, 4) + 1 }; }
export function life({ work, mv, roads, folk, groundZ, poke }) {
  const me = { people: [], ready: false, on: true, sel: null, T: 0 }, SV = k => [mv.bus, mv.sub, null, mv.fer][k], by = new Map(); let key = '', day = 0, off = { work: false, school: false };
  let getting = null; me.load = () => getting ||= fetch_().catch(e => { getting = null; throw e; }); const fetch_ = async () => { const D = unpackLives(await work({ t: 'json', url: 'lives.bin' })); for (const p of D.people) { const k = hash(p.id + 'q'); by.set(p.id, p); p.k = k; p.S = {}; p.first = p.name; const kid = p.age < 12; p.c = { guest: p, k, side: .5, ph: k * 6, go: 0, wait: 0, x: 0, y: 0, z: 0, h: 0, v: 1.3, g: { kind: 0 }, pr: p.flag === 'pram' ? -1 : 9, dr: p.flag === 'dog' ? -1 : 9, kid, gray: p.age > 63, tall: p.age < 2 ? .4 : p.age < 5 ? .56 : p.age < 7 ? .63 : p.age < 9 ? .7 : p.age < 12 ? .8 : p.age < 14 ? .88 : .93 + .1 * hash(p.id) }; p.car = { kind: ['car', 'suv'][+(k > .45)], color: [0x8f9498, 0x2d3338, 0x7a2f2c, 0x36506b, 0xd9dbd8][k * 41 % 5 | 0] }; } me.people = D.people; me.ready = true; poke(); };
  const planOf = p => day || off.work && !/Nurse|Line cook|hotel|Hotel/.test(p.who) || p.flag === 'school' && off.school ? 1 : 0;
  // today's trips for one person, worked out once a day: leaving times, lights, and which train
  function today(p) {
    const w = planOf(p), k = w + '|' + day; if (p.S.key === k && p.S.sv === !!(mv.sub && mv.bus)) return p.S; const sv = !!(mv.sub && mv.bus), L = [];
    for (const t of p.plans[w]) { if (!sv && t.legs.some(g => g.m === 'r')) continue; const S = schedule(t, t.at, SV, day, t.v); if (S) L.push({ t, S, t0: t.at, t1: S.at(-1).t1, who: p }); }
    const lead = p.lead && by.get(p.lead); if (lead) for (const q of today(lead).L) if (q.t.with?.includes(p.id)) L.push({ ...q, lead }); L.sort((a, b) => a.t0 - b.t0); return p.S = { key: k, sv, L };
  }
  me.today = p => today(p).L;
  me.clock = (T, type, date) => { me.T = T; day = type; const k = date.toDateString(); if (k !== key) { key = k; off = daysOff(date); } };
  // what someone is doing at T: { trip, stage } on the way, or { place, until } once there
  me.now = (p, T = me.T) => { const L = today(p).L, i = L.findIndex(q => T >= q.t0 && T < q.t1); if (i >= 0) { const q = L[i]; return { trip: q, i, stage: q.S.find(s => T < s.t1) || q.S.at(-1), lead: q.lead }; }
    let last = null, next = null; for (const q of L) if (q.t1 <= T) last = q; else { next = q; break; } const q = last || L.at(-1); return { place: q ? q.t.to : 'home', out: !!(last && q.t.out), from: q, next, tomorrow: !next }; };
  const O = {}, end = (q, first) => { const g = q.t.legs.at(-1), n = g.p.length; return [g.p[n - 3], g.p[n - 2], g.p[n - 1]]; };
  const boat = (r, T) => { const w = mv.where(r.s, r.q, r.off, Math.max(r.dep, Math.min(r.arr, T))); return w && { x: w.x, y: w.y, z: w.z, p: w.p, d: w.d, kd: w.kd, v: w.v }; };
  // the place itself, before the crowd nudges anyone: x, y, z, heading, speed and whether they'd be in view
  me.spot = (p, T = me.T) => {
    const n = me.now(p, T); if (!n.trip) { const e = n.from ? end(n.from) : p.home; return { x: e[0], y: e[1], z: e[2], h: p.h ?? 0, v: 0, how: 'in', out: n.out, n }; }
    const s = n.stage, L = n.trip.S, i = L.indexOf(s); if (s.K) { const q = at(s, T, O); return { x: q.x, y: q.y, z: q.z, h: Math.atan2(q.uy, q.ux), v: q.v, how: s.how, d: q.d, leg: s.leg, out: true, n, K: s }; }
    if (s.how === 'ride') { const w = boat(s.r, T); if (w) return { ...w, h: Math.PI / 2 - mv.heading(s.r.s, w.p, w.d), v: w.v || 0, how: 'ride', r: s.r, under: s.leg.k === 1 && w.kd === 0, n }; }
    // between the street and the platform or the boat
    const wait = s.how === 'wait', w = boat(s.r, wait ? s.r.dep : s.r.arr), near = L[wait ? i - 1 : i + 1], g = near?.leg.p, e = g ? wait ? g.slice(-3) : g.slice(0, 3) : w ? [w.x, w.y, w.z] : p.home, a = w ? [w.x, w.y, w.z] : e, gap = s.leg.k === 0 ? 0 : wait ? Math.max(1, s.leg.g?.[0] || 1) : s.t1 - s.t0, f = gap ? Math.max(0, Math.min(1, (T - s.t0) / gap)) : 0, u = wait ? f : 1 - f;
    return { x: e[0] + (a[0] - e[0]) * u, y: e[1] + (a[1] - e[1]) * u, z: e[2] + (a[2] - e[2]) * u, h: p.h ?? 0, v: 0, how: s.how, out: wait && s.leg.k === 0, r: s.r, under: s.leg.k === 1 && w?.kd === 0, n };
  };
  // ---- on foot: handed to the crowd, which gives them room and keeps them out of tree beds and tables
  folk.guests = dt => {
    if (!me.ready || !me.on) return; const F = folk.sim.folks, R = folk.sim, f = me.view; for (const p of me.people) {
      p.shown = false; if (p.age < 2) continue; const n = me.now(p); if (n.lead) continue; const q = me.spot(p); if (!q.out || q.how === 'drive' || q.how === 'bike' || q.how === 'ride' || Math.hypot(q.x - f.x, q.y - f.y) > 900) continue;
      const c = p.c, far = Math.hypot(q.x - c.x, q.y - c.y), fresh = far > 14 || dt > 1.5; if (fresh) { c.rx = null; c.ox = c.oy = c.dx = c.dy = 0; c.own = false; } c.x = q.x; c.y = q.y; c.z = q.z; const go = q.v > .05; c.ux = go || q.how === 'walk' ? Math.cos(q.h) : c.ux ?? 1; c.uy = go || q.how === 'walk' ? Math.sin(q.h) : c.uy ?? 0; c.v = Math.max(1, q.n.trip?.t.v || 1.2); c.wait = go ? 0 : .5; c.wx = null; if (!c.own) { c.go = go ? 1 : 0; if (go && !fresh) c.ph += far * 4.3; const d = Math.atan2(Math.sin(q.h - c.h), Math.cos(q.h - c.h)); if (go) c.h = fresh ? q.h : c.h + d * Math.min(1, dt * 6); }
      const kids = (q.n.trip || q.n.from)?.t.with; if (kids && (q.n.trip || q.n.out)) { if (!c.with || c.kids !== kids.join()) { c.kids = kids.join(); c.with = kids.map(id => by.get(id)).filter(k => k.age > 1).map((k, i) => Object.assign(k.c, { lead: c, slot: i + 1, x: c.x, y: c.y, z: c.z, h: c.h })); if (!c.with.length) c.with = null; } } else if (c.with) { for (const k of c.with) k.lead = null; c.with = null; c.kids = ''; }
      F.push(c); p.shown = true; if (c.with) { R.follow(c, dt || .01); F.push(...c.with); for (const k of c.with) k.guest.shown = true; }
      if (go && q.leg?.x && q.leg.x.some(([i, , , , , L]) => q.d >= q.leg.D[i] - .6 && q.d <= q.leg.D[i] + L)) { const k = Math.floor(c.x / 5) * 9973 + Math.floor(c.y / 5); R.cross.set(k, (R.cross.get(k) || 0) + 1); }
    } };
  // ---- driving or biking: they aim for their plan, and hold back for whatever is in front and for red lights
  const OUT = {}; roads.lives = (T, clear) => { const list = []; if (!me.ready || !me.on) return list; for (const p of me.people) { const n = me.now(p, T), s = n.stage; if (!s || s.how !== 'drive' && s.how !== 'bike') { p.run = null; continue; }
      const q = me.spot(p, T), f = me.view; if (Math.hypot(q.x - f.x, q.y - f.y) > 1500) { p.run = null; continue; } const bike = s.how === 'bike'; let r = p.run; if (!r || r.s !== s || Math.abs(T - r.T) > 1.5 || q.d - r.d > 120 || r.d - q.d > 6) r = p.run = { s, d: q.d, v: q.v, T };
      const dt = T - r.T; r.T = T; const D = s.leg.D; if (dt > 0) { at0(s, r.d, OUT); const h = Math.atan2(OUT.uy, OUT.ux); let i = 0; while (i < D.length - 1 && D[i + 1] <= r.d) i++; const lag = q.d - r.d, want = lag > 1 ? Math.min((s.leg.v[i] || 5) * 1.15, q.v + lag * .25 + .5) : q.v; let room = clear(OUT.x, OUT.y, h, 0)[0] - 1; if (lag > .6) for (const [j, g, c, o] of s.leg.s || []) { const e = D[j] - r.d; if (e > -.3 && o >= 0 && light(g, c, o, T) !== 2) { room = Math.min(room, e); break; } }
        const lim = Math.max(0, Math.min(want, Math.sqrt(Math.max(0, 2 * 2.6 * room)))); r.v += Math.max(-6 * dt, Math.min(2.4 * dt, lim - r.v)); if (room < .1) r.v = 0; r.d = Math.min(D.at(-1), r.d + Math.max(0, r.v) * dt); if (lag <= 1 && room > 20) r.d = Math.max(r.d, q.d); }
      at0(s, r.d, OUT); const a = at0(s, r.d + 1.6, {}), b = at0(s, r.d - 1.3, {}), len = Math.hypot(a.x - b.x, a.y - b.y); const h = len > .5 ? Math.atan2(a.y - b.y, a.x - b.x) : Math.atan2(OUT.uy, OUT.ux); p.at = { x: OUT.x, y: OUT.y, z: OUT.z, h, v: r.v }; list.push({ ...p.at, slope: len > .5 ? (a.z - b.z) / len : 0, bike, kind: p.car.kind, color: bike ? 0x3d6d8a : p.car.color, who: p }); } return list; };
  const at0 = (s, d, o) => { const D = s.leg.D, P = s.leg.p; d = Math.max(0, Math.min(D.at(-1), d)); let a = 0, b = D.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= d) a = m; else b = m; } const L = D[b] - D[a] || 1, f = (d - D[a]) / L, i = a * 3, j = b * 3; o.x = P[i] + (P[j] - P[i]) * f; o.y = P[i + 1] + (P[j + 1] - P[i + 1]) * f; o.z = P[i + 2] + (P[j + 2] - P[i + 2]) * f; o.ux = (P[j] - P[i]) / L; o.uy = (P[j + 1] - P[i + 1]) / L; return o; };
  // where the page should look and put the name
  me.where = p => { if (!me.ready) return null; const n = me.now(p), lead = n.lead, q = me.spot(p); let { x, y, z, h } = q; const c = p.c, m = q.how === 'drive' || q.how === 'bike' ? p.run && p.at : null; if (m) ({ x, y, z, h } = m); else if (p.shown || lead?.shown) { const g = p.age < 2 && lead ? lead.c : c; x = g.x + (g.ox || 0); y = g.y + (g.oy || 0); z = g.z; h = g.h; } p.h = h; if (q.under && !mv.xOn) z = groundZ(x, y); return { ...q, x, y, z, h, v: m ? m.v : q.v, tall: q.how === 'ride' ? q.r.s.kind === 3 ? 18 : 4.5 : m ? 2.2 : 2 * (c.tall || .9) + .5 }; };
  return me;
}
