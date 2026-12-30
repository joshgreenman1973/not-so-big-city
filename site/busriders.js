// People getting on and off buses. How many use each bus at each stop follows the MTA's ridership estimates for that stop and hour (bake/busriders.py);
// who they are, which buses they take and where they walk is made up. movers() asks how long a bus waits and hands over the stops being made near the camera.
const PACE = 1.35, WALK = 14, TAIL = 24; // meters a second; seconds before a bus arrives that the first riders set out, and after it leaves that the last are drawn
const val = c => { const n = c.charCodeAt(0); return (((n > 92 ? n - 1 : n) - 35) / 8) ** 2; }, hash = (a, b, c = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };
const some = (m, u) => { let k = 0, p = Math.exp(-Math.min(m, 9)), c = p; while (u > c && k < 9) { p *= m / ++k; c += p; } return k; };
export function busriders({ blocked, ground, poke, small }) {
  const G = new Map(), out = [], me = { info: null, hour: 0, kind: 0, on: true, moves: [] }, W = 4000; let have = null;
  fetch('busriders/index.json').then(r => r.ok ? r.json() : null).then(d => { if (d) { me.info = d; have = new Set(d.blocks); } }).catch(() => {});
  const load = (i, j) => { const k = i + '_' + j; if (!have || !have.has(k)) return null; const q = G.get(k); if (q !== undefined) return q; G.set(k, null); fetch(`busriders/${k}.bin`).then(async r => { if (!r.ok) throw 0; const t = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text(), M = new Map(); for (const a of JSON.parse(t)) { const s = { x: a[0] * .1, y: a[1] * .1, z: a[2] * .1, a: a[3] * .001, routes: a[4], v: a[5] }, c = Math.floor(s.x / 50) + '_' + Math.floor(s.y / 50); (M.get(c) || M.set(c, []).get(c)).push(s); } G.set(k, M); poke(); }).catch(() => {}); return null; };
  // the stop a route's timetable means by a point on its line: the nearest pole that route uses, on the right-hand side of a bus heading h
  me.pole = (x, y, h, route) => { let b = null, bd = 26, wait = !have; const c = Math.cos(h), s = Math.sin(h), I = Math.floor(x / 50), J = Math.floor(y / 50); route = route.toUpperCase().replace('-SBS', '+');
    for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) { const bi = Math.floor(i * 50 / W), bj = Math.floor(j * 50 / W), M = load(bi, bj); if (!M) { if (have?.has(bi + '_' + bj)) wait = true; continue; } for (const q of M.get(i + '_' + j) || []) { const dx = q.x - x, dy = q.y - y, side = dx * s - dy * c; if (side < -3 || !(' ' + q.routes + ' ').includes(' ' + route + ' ')) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; b = q; } } }
    return b || (wait ? undefined : null); };
  // how many get on and off the bus called `id` at a stop, and how long it waits for them
  me.need = (q, id, n) => { const k = me.kind * 24 + me.hour, on = Math.min(8, some(val(q.v[k]), hash(id % 9973, n, 1))), off = Math.min(8, some(val(q.v[48 + k]), hash(id % 9973, n, 2))); return { on, off, w: on + off ? Math.min(24, 4 + Math.max(2.4 * on, 1.7 * off)) : 0, seed: hash(id % 9973, n, 3) }; };
  me.clock = (min, weekday) => { me.hour = Math.floor(min / 60) % 24; me.kind = weekday ? 0 : 1; me.moves.length = 0; };
  // a stop being made: the bus's place and heading there, the pole, seconds since it pulled in, seconds it waits
  me.add = (x, y, z, h, q, t, r) => { if (me.on && r.w && t > -WALK - 18 && t < r.w + TAIL) me.moves.push({ x, y, z, h, q, t, r }); };
  const wall = new Map();
  me.list = near => {
    out.length = 0; let budget = small ? 24 : 70;
    for (const m of me.moves) { if (!near(m.x, m.y, m.z)) continue; const { r, t, q } = m, c = Math.cos(m.h), s = Math.sin(m.h), key = q.x + ',' + q.y, qx = (q.x - m.x) * s - (q.y - m.y) * c, curb = Math.max(1.75, Math.min(5, qx - .35)); // v: meters to the bus's right
      const at = (u, v) => [m.x + c * u + s * v, m.y + s * u - c * v]; let deep = wall.get(key); if (deep === undefined) { deep = curb + .8; while (deep < curb + 9) { const p = at(0, deep + .7); if (blocked(p[0], p[1])) break; deep += .4; } wall.set(key, deep); }
      const person = (P, d, go, face, k) => { if (budget-- < 0) return; let i = 1; const D = [0]; for (let j = 1; j < P.length; j++) D.push(D[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1])); d = Math.max(0, Math.min(D.at(-1), d)); while (i < P.length - 1 && D[i] < d) i++; const f = (d - D[i - 1]) / (D[i] - D[i - 1] || 1), a = P[i - 1], b = P[i], u = a[0] + (b[0] - a[0]) * f, v = a[1] + (b[1] - a[1]) * f, p = at(u, v), dir = go ? Math.atan2(-(b[1] - a[1]), b[0] - a[0]) : face, z = v > curb ? ground(p[0], p[1]) : m.z + Math.max(0, .36 * (1 - (v - 1.2) / Math.max(.2, curb - 1.2))); out.push({ x: p[0], y: p[1], z: Number.isFinite(z) ? z : m.z, h: m.h + dir, k, go: go ? 1 : 0, ph: d * 4.3, still: true, bus: m }); };
      for (let i = 0; i < r.on; i++) { // out from the building line to the queue by the front door, then aboard one at a time
        const k = hash(r.seed * 991, i, 4), spot = [5.17 - .85 * i, curb + .45 + .35 * (k - .5)], from = [spot[0] - 3 + 7 * hash(r.seed * 991, i, 5), deep], door = [5.17, 1.15], walk_ = Math.hypot(spot[0] - from[0], spot[1] - from[1]) / PACE, set = -3 - WALK * hash(r.seed * 991, i, 6) - walk_, go = 1.6 + i * 2.2;
        if (t < set) continue; if (t < go) { const d = (t - set) * PACE; person([from, spot], d, d < walk_ * PACE, 1.35 - .5 * k, k); } else { const P = [spot, [5.17, curb + .2], door], L = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) + curb - .95, d = (t - go) * PACE; if (d < L) person(P, d, true, 0, k); } }
      for (let i = 0; i < r.off; i++) { // out by the back door and across to the building line
        const k = hash(r.seed * 991, i, 7), go = 1.8 + i * 1.5, side = hash(r.seed * 991, i, 8) - .5, P = [[.3, 1.15], [.3, curb + .3], [.3 + side * 3, curb + .9], [.3 + side * 16, Math.min(deep, curb + 1.4 + 2 * k)], [.3 + side * 20, deep]]; if (t < go) continue; let L = 0; for (let j = 1; j < P.length; j++) L += Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]); const d = (t - go) * PACE; if (d < L) person(P, d, true, 0, k); }
    }
    return out;
  };
  return me;
}
