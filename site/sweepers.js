// Street sweepers on their posted days and hours. bake/sweep.py strings blocks into rounds, from the city's parking signs and the times
// its sweepers usually pass. Here each round is timed through the traffic lights and driven along, waiting behind anything in its way.
import { light } from './flow.js';
const SWEEP = 3.1, DRIVE = 6.2, HALF = 2.6;
export function sweepers({ work, poke, year }) {
  const me = { on: true, info: null, list: [], n: 0 }, cache = new Map(), busy = new Set(), retry = new Map(); let ver = 0, tiles = null, nextLoad = 0, key = '', near = [], zones = new Map(), last = null;
  const load = async () => { const r = await fetch('sweep/index.json'); if (!r.ok) throw Error('sweepers'); me.info = await r.json(); tiles = new Set(me.info.tiles); poke(); };
  const open = a => { const n = a.length / 3, p = new Float64Array(a.length); let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { p[i * 3] = (x += a[i * 3]) * .1; p[i * 3 + 1] = (y += a[i * 3 + 1]) * .1; p[i * 3 + 2] = (z += a[i * 3 + 2]) * .1; } return p; };
  // no sweeping on the days parking rules are suspended. The city's calendar covers one year; for others, only the fixed holidays
  const fixed = new Set(['0101', '0619', '0704', '1111', '1225']);
  let calendar = null, checkedYear, checkedDay, suspended;
  me.off = day => {
    // Avoid formatting the same date and scanning the holiday list on every frame.
    if (calendar !== me.info.off || checkedYear !== year || checkedDay !== day) {
      calendar = me.info.off; checkedDay = day; checkedYear = year;
      const date = new Date(Date.UTC(year, 0, day)).toISOString().slice(0, 10).replaceAll('-', '');
      suspended = calendar.some(s => s.startsWith(String(year))) ? calendar.includes(date) : fixed.has(date.slice(4));
    }
    return suspended;
  };
  // when a round reaches each point: [distance, second] pairs, with waits at red lights
  function timed(r) {
    const P = r.p, n = P.length / 3, D = r.D = new Float64Array(n); for (let i = 1; i < n; i++) D[i] = D[i - 1] + Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2]);
    const swept = d => { for (let i = 0; i < r.sw.length; i += 2) if (d > r.sw[i] * .1 && d <= r.sw[i + 1] * .1 + .06) return true; return false; }, T = r.T = [[0, r.t0]]; let t = r.t0, k = 0; r.on = []; for (let i = 0; i < n; i++) r.on.push(i > 0 && swept(D[i]));
    for (let i = 1; i < n; i++) { const v = r.on[i] ? SWEEP : DRIVE; let a = D[i - 1]; while (k < r.st.length && r.st[k][0] * .1 <= D[i] + .06) { const [d, g, m, off] = r.st[k++], q = Math.max(a, Math.min(D[i], d * .1)); t += (q - a) / v; a = q; T.push([q, t]); if (off === -2) t += 2; else for (let w = 0; w < 120 && light(g, m, off, t) !== 2; w++) t++; T.push([q, t]); } t += (D[i] - a) / v; T.push([D[i], t]); }
    r.end = t; r.L = D[n - 1];
  }
  const where = (r, t) => { const T = r.T; let a = 0, b = T.length - 1; while (b - a > 1) { const m = a + b >> 1; if (T[m][1] <= t) a = m; else b = m; } const u = T[b][1] - T[a][1]; return T[a][0] + (T[b][0] - T[a][0]) * (u > 0 ? Math.max(0, Math.min(1, (t - T[a][1]) / u)) : 1); };
  const at = (r, d, o) => { const D = r.D, P = r.p; let a = 0, b = D.length - 1; while (b - a > 1) { const m = a + b >> 1; if (D[m] <= d) a = m; else b = m; } const u = Math.max(0, Math.min(1, (d - D[a]) / (D[b] - D[a] || 1))); for (let k = 0; k < 3; k++) o[k] = P[a * 3 + k] + (P[b * 3 + k] - P[a * 3 + k]) * u; o[3] = r.on[b]; return o; }, A = [0, 0, 0, 0], B = [0, 0, 0, 0];
  const say = m => (Math.floor(m / 60) % 12 || 12) + (m % 60 ? ':' + String(m % 60).padStart(2, '0') : '') + (m % 1440 < 720 ? ' a.m.' : ' p.m.');
  me.plan = (cx, cy, range) => { // rounds and posted curbs near the view
    if (!me.on) return;
    if (!tiles) {
      if (Date.now() < nextLoad) return;
      nextLoad = Infinity;
      load().catch(() => { nextLoad = Date.now() + 20000; setTimeout(poke, 20000); });
      return;
    }
    const want = []; for (let i = Math.floor((cx - range) / 2000); i <= Math.floor((cx + range) / 2000); i++) for (let j = Math.floor((cy - range) / 2000); j <= Math.floor((cy + range) / 2000); j++) if (tiles.has(i + '_' + j)) want.push(i + '_' + j);
    for (const q of want) if (!cache.has(q) && !busy.has(q) && !(retry.get(q) > Date.now())) { busy.add(q); work({ t: 'json', url: 'sweep/' + q + '.bin' }).then(d => { retry.delete(q); cache.set(q, { rules: d.rules, runs: d.runs.map(([id, days, t0, st, sw, p]) => ({ id, days, t0, sw, st: st.reduce((o, v, i) => (i % 4 ? o[o.length - 1].push(v) : o.push([v]), o), []), p: open(p) })), zones: d.zones.map(([k, p]) => { const q = []; let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) q.push((x += p[i]) * .1, (y += p[i + 1]) * .1); return [k, q]; }) }); key = ''; poke(); }).catch(() => { retry.set(q, Date.now() + 20000); setTimeout(poke, 20000); }).finally(() => busy.delete(q)); }
    for (const q of cache.keys()) if (cache.size > 6 && !want.includes(q)) cache.delete(q);
    const k = want.filter(q => cache.has(q)).join(); if (k === key) return; key = k; ver++; const seen = new Map(near.map(r => [r.id, r])), got = new Set(); near = []; zones = new Map();
    for (const q of want) { const c = cache.get(q); if (!c) continue; for (const r of c.runs) if (!got.has(r.id)) { got.add(r.id); near.push(seen.get(r.id) || r); }
      const add = (x, y, o) => { const k = Math.floor(x / 20) * 32768 + Math.floor(y / 20), l = zones.get(k); if (!l) zones.set(k, [o]); else if (l[l.length - 1] !== o) l.push(o); };
      for (const [n, p] of c.zones) for (let i = 2; i < p.length; i += 2) { const o = [p[i - 2], p[i - 1], p[i], p[i + 1], c.rules[n], 5.2], L = Math.hypot(o[2] - o[0], o[3] - o[1]); for (let d = 0; d < L + 10; d += 10) { const f = L ? Math.min(1, d / L) : 0; add(o[0] + (o[2] - o[0]) * f, o[1] + (o[3] - o[1]) * f, o); } }
      for (const r of c.runs) { if (!r.T) timed(r); for (let i = 1; i < r.D.length; i++) { const P = r.p, o = [P[i * 3 - 3], P[i * 3 - 2], P[i * 3], P[i * 3 + 1], [r.days, r.t0 / 60 - 12, r.end / 60 + 4], r.on[i] ? 2.6 : 2.2], L = Math.hypot(o[2] - o[0], o[3] - o[1]); for (let d = 0; d < L + 10; d += 10) { const f = L ? Math.min(1, d / L) : 0; add(o[0] + (o[2] - o[0]) * f, o[1] + (o[3] - o[1]) * f, o); } } } }
  };
  me.clock = (day, dow, seconds, snow, selectedYear = year) => {
    year = selectedYear;
    me.live = me.on && !!me.info && !snow && !me.off(day); me.bit = 1 << dow; me.min = seconds / 60;
    // The same day number can fall on another weekday in a different year.
    me.stamp = (ver * 7 + dow) * 1440 + Math.floor(me.min);
  };
  const rule = r => (r[0] & me.bit) && me.min >= r[1] && me.min < r[2];
  // has the car parked here been moved for street cleaning?
  me.moved = a => { const k = me.stamp; if (!me.live) return false; if (a.swK !== k) { a.swK = k; a.sw = gone(a.x, a.y); } return a.sw; };
  const gone = (x, y) => {
    const i = Math.floor(x / 20), j = Math.floor(y / 20); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const o of zones.get(a * 32768 + b) || []) { if (!rule(o[4])) continue; const dx = o[2] - o[0], dy = o[3] - o[1], u = Math.max(0, Math.min(1, ((x - o[0]) * dx + (y - o[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - o[0] - dx * u, y - o[1] - dy * u) < o[5]) return true; } return false;
  };
  // where every sweeper at work nearby is now. ahead(x, y, h) is the clear distance in front
  me.step = (t, ahead) => {
    me.list.length = 0; if (!me.live) { last = null; return me.list; } const dt = last === null ? 99 : t - last; last = t;
    for (const r of near) {
      if (!(r.days & me.bit) || t < r.t0 || !r.T || t > r.end + 90) { r.d = undefined; continue; } const goal = where(r, t); if (r.d === undefined || dt < 0 || dt > 4 || Math.abs(goal - r.d) > 60) { r.d = goal; r.v = 0; r.o = 0; r.age = 0; } else if (dt) { const [clear, left] = ahead(r.bx, r.by, r.h, r.o); r.age += dt; r.o += r.age < 1 ? left - r.o : Math.max(-.9 * dt, Math.min(.9 * dt, left - r.o)); // out around anything double-parked, then back
        at(r, r.d, A); const lag = goal - r.d, stop = r.st.find(q => q[0] * .1 > r.d + .2), red = stop && stop[3] !== -2 && light(stop[1], stop[2], stop[3], t) !== 2 ? stop[0] * .1 - r.d + 1.5 : 99, room = Math.min(red, clear), top = lag > 0 ? Math.min((A[3] ? SWEEP : DRIVE) * 1.35, lag / dt) : 0; r.v = Math.max(0, Math.min(top, r.v + 1.2 * dt, Math.max(0, room - 1.5) * .8)); r.d = Math.min(r.L, r.d + r.v * dt);
      }
      if (r.d >= r.L - .5) continue; at(r, Math.min(r.L, r.d + HALF), A); at(r, Math.max(0, r.d - HALF), B); r.h = Math.atan2(A[1] - B[1], A[0] - B[0]); r.bx = (A[0] + B[0]) / 2; r.by = (A[1] + B[1]) / 2; r.x = r.bx - Math.sin(r.h) * r.o; r.y = r.by + Math.cos(r.h) * r.o; r.z = (A[2] + B[2]) / 2; r.slope = (A[2] - B[2]) / (2 * HALF); r.sweeping = at(r, r.d, A)[3] && r.o < .6; me.list.push(r);
    } return me.list;
  };
  me.card = () => ['Street sweeper', `A Sanitation Department mechanical broom. Streets, days and hours come from the city’s parking signs. The time it passes is the usual one in the department’s GPS records, ${me.info.from_.slice(0, 4) === '2026' ? 'May to October 2026' : 'over six months'}. Its route from block to block is a guess.`];
  me.next = () => near.filter(r => r.T).map(r => [r.id, r.days, Math.round(r.t0 / 60), Math.round(r.end / 60), r.p[0] | 0, r.p[1] | 0]);
  return me;
}
