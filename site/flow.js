// How simulated traffic moves near the camera: each vehicle follows the one ahead, stops at red lights,
// takes turns at corners without lights, keeps clear of buses, works its way around double-parked vehicles
// and turns where its street ends or the next block is flooded. Turns are made from the right lane, after slowing down, and left turns
// wait for oncoming traffic. On highways, ramp traffic speeds up and slots into a gap, drivers behind make room, and cars leaving
// get over beforehand.
// No drawing here, so bake/flowcheck.mjs can test it on its own.
// Every light follows a plan packed in one number by bake/traffic.py: when its cycle starts, how long the cycle is, whether people
// get a head start or a phase of their own, and how much green the cross street has. Each green ends in 3 seconds of yellow and 2 of all red.
const CYCLES = [60, 90, 120], PLANS = new Map(), PACE = 1.07; // 3.5 feet a second, the walking speed crossing times are set for
export const plan = (p, n) => {
  const k = (p >> 7) * 4 + n; let q = PLANS.get(k); if (q) return q; const b = p >> 7, C = CYCLES[b & 3], lead = b & 4 ? 7 : 0, X = b & 8 ? 30 : 0, c = 16 + 5 * (b >> 4), m = Math.max(1, n), w = [[0, C - X - 5 - (m > 1 ? (m - 1) * (c + 5) : X ? 0 : c + 5)]];
  for (let i = 1; i < m; i++) { const a = w[i - 1][1] + 5; w.push([a, a + c]); } PLANS.set(k, q = { C, lead, X, w }); return q;
};
const place = (p, C, t) => ((t + (p & 127)) % C + C) % C;
// what drivers on street g see: 2 green, 1 yellow, 0 red
export const light = (g, n, p, t) => { const { C, lead, w } = plan(p, n), W = w[g]; if (!W) return 0; const q = place(p, C, t); return q >= W[0] + lead && q < W[1] ? 2 : q >= W[1] && q < W[1] + 3 ? 1 : 0; };
export const isGreen = (g, n, p, t) => light(g, n, p, t) === 2;
// what people see on a crosswalk L metres long: [2 walk, 1 flashing hand, 0 hand; seconds left to cross]. `flip` means it crosses street g, rather than running beside it.
export const walk = (g, n, p, flip, L, t) => {
  const { C, X, w } = plan(p, n), W = w[g]; if (!W) return [0, 0]; let a = W[0], b = W[1]; if (X) { a = C - X; b = C - 2; } else if (flip) { a = W[1] + 5; b = W[0] - 5 + C; }
  const u = ((place(p, C, t) - a) % C + C) % C, left = b - a - u; return left <= 0 ? [0, 0] : [left > Math.min(L / PACE, b - a - 4) ? 2 : 1, left];
};
// how long someone who arrives at any moment waits, on average
export const holdFor = (g, n, p, flip) => { const { C, X, w } = plan(p, n), W = w[g]; if (!W) return 19; const on = X ? 28 : flip ? C - (W[1] - W[0]) - 10 : W[1] - W[0]; return (C - on * .6) ** 2 / (2 * C); };
// vehicle types: 0 sedan, 1 box truck, 2 bike, 3 SUV, 4 van, 5 pickup, 6 tractor-trailer, 7 motorcycle, 8 school bus,
// 9 ambulance, 10 fire engine, 11 ladder truck, 12 police car, 13 delivery e-bike, 14 delivery moped
// 15 snowplow
export const LONG = [4.5, 7.6, 1.8, 4.75, 5.9, 5.6, 15.4, 2.1, 10.6, 6.7, 9.5, 12.5, 5.05, 1.85, 1.9, 8.9], WIDE = [1.8, 2.3, .5, 1.92, 2.05, 1.98, 2.5, .8, 2.45, 2.34, 2.46, 2.46, 1.98, .7, .75, 2.75];
const BUS = 12.2, HOLD = 720; // a double-parked vehicle stays 12 minutes on average

// the fastest comfortable speed at each point of a highway or ramp, from how sharply it bends
function bends(p, D) { const n = D.length, V = new Float32Array(n).fill(99); for (let k = 1; k < n - 1; k++) { const j = k * 3, a = Math.atan2(p[j + 1] - p[j - 2], p[j] - p[j - 3]), b = Math.atan2(p[j + 4] - p[j + 1], p[j + 3] - p[j]), t = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))), L = Math.max(5, (D[k + 1] - D[k - 1]) / 2); V[k] = Math.max(6, Math.sqrt(2.6 * L / Math.max(t, 1e-4))); } return V; }

// On streets with a protected cycle track, side is the signed center of
// that track (often on the left). The outside of the rightmost motor lane
// is the loading edge. Reusing side here sent pickups across the avenue.
export const loadingEdge = r => r.lane ? r.first+(r.lanes-.5)*r.w : r.side+.38;
export function unpack(block) {
  block.paths = block.paths.map(a => {
    const n = a[12], marks = [], links = [], veils = [], p = a.slice(13 + n * 6).map(v => v * .1), distances = [0]; let length = 0;
    for (let i = 3; i < p.length; i += 3) distances.push(length += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]));
    const start = a[1] * .1;
    // Legacy tiles reserved a cycle track against a 7 m street but then
    // used 4 m for the motor roadway. Recover the missing 3 m on these
    // single-lane records. Their centers and protected tracks are correct.
    const narrow=a[2] && a[3]===1 && (a[5]===-45 || a[5]===75);
    const width=narrow ? Math.min(335,a[5]+300) : a[5];
    const offset=narrow && a[8]%100<10 ? a[9]+150 : a[9];
    for (let i = 0; i < n; i++) { const q = a.slice(13 + i * 6, 19 + i * 6); if (q[5] === 8) { veils.push({ s: start + q[0] * .1, e: start + q[0] * .1 + q[4] * .1 }); continue; } if (q[5] > 2) { links.push({ s: start + q[0] * .1, id: q[1], right: q[3] >= 10, own: q[3] % 10, x: q[4], role: q[5] }); continue; } marks.push({ s: start + q[0] * .1, node: q[1], back: q[2] * .1, g: q[3] / 10 | 0, n: q[3] % 10, off: q[4], stop: q[4] === -2, end: q[5] }); }
    return { chain: a[0], start, kind: a[2], lanes: a[3], first: a[4] / 100, w: width / 100, flow: a[6], truck: a[7] % 10000 / 1000, middle: (a[7] / 10000 | 0) % 10 > 0, plow: a[7] / 100000 | 0, bike: a[8] % 10, lane: (a[8] / 10 | 0) % 10, busl: a[8] / 100 | 0, red: a[8] / 100 | 0, side: offset / 100, boro: a[10] % 10, dp: Math.floor(a[10] / 10) / 100, v: a[11] / 10, marks, links, veils, lim: a[2] === 3 ? bends(p, distances) : null, points: p, distances, length, x: p[0], y: p[1] };
  });
  return block;
}

// The line a turning vehicle follows. The front wheels steer: straight on to the corner, around an arc, then along the new street. The back
// wheels are towed behind, so they cut inside the front ones, more so the longer the vehicle. A and B are where its middle starts and ends up.
// Long vehicles go a little past the corner first. Speed is held to what a comfortable sideways pull allows on that arc.
const GRIP = [2.2, 1.3, 1.8, 2, 1.7, 1.9, .9, 2.2, 1.1, 1.8, 1.4, 1.2, 2.2, 1.8, 1.8, 1.2]; // metres a second squared
// Where a parked car or a pole is in the way, the driver tries tighter and wider lines and takes the one that clears it.
export function steer(A, B, len, type, v, hit) {
  const T = trace(A, B, len, type, v, 0, 0); if (!hit || type === 6) return T; const w = (WIDE[type] || 1.8) / 2, bad = T => { let n = 0; for (let i = 2; i < T.n - 1; i += 2) { const x = T.P[i * 4], y = T.P[i * 4 + 1], C = Math.cos(T.P[i * 4 + 2]), S = Math.sin(T.P[i * 4 + 2]); for (const l of [-.48, -.24, 0, .24, .48]) for (const s of [-w, w]) if (hit(x + C * l * len - S * s, y + S * l * len + C * s)) n++; } return n; };
  let best = T, least = bad(T); for (const [cap, wide] of least ? [[8, 0], [6, 0], [5, 1.2], [5, 2.4], [8, 2], [6, -1.2]] : []) { const Q = trace(A, B, len, type, v, cap, wide), n = bad(Q); if (n < least) { best = Q; least = n; if (!n) break; } } return best;
}
function trace(A, B, len, type, v, cap, wide) {
  const semi = type === 6, ef = semi ? 6.8 : len * .3, er = semi ? 2.75 : -len * .3, wb = ef - er, C0 = Math.cos(A.h), S0 = Math.sin(A.h), C1 = Math.cos(B.h), S1 = Math.sin(B.h), d = Math.atan2(Math.sin(B.h - A.h), Math.cos(B.h - A.h));
  const ax = A.x + C0 * ef, ay = A.y + S0 * ef, bx = B.x + C1 * ef, by = B.y + S1 * ef, D = C0 * S1 - S0 * C1, F = [], a = ((bx - ax) * S1 - (by - ay) * C1) / (D || 1), b = ((by - ay) * C0 - (bx - ax) * S0) / (D || 1);
  let R = 60;
  if (Math.abs(d) > .35 && a > .6 && b > .6) {
    const over = Math.max(-a * .5, Math.min(b * .45, (d < 0 && len > 7 ? Math.min(2.4, len * .16, b * .3) : 0) + wide)), px = ax + C0 * (a + over), py = ay + S0 * (a + over), ex = bx - px, ey = by - py, El = Math.hypot(ex, ey) || 1, h2 = Math.atan2(ey, ex), q = Math.atan2(Math.sin(h2 - A.h), Math.cos(h2 - A.h)), k = Math.tan(Math.min(1.45, Math.abs(q) / 2)) || .01, tight = Math.max(4.8, wb * 1.75), t = Math.min(a + over, El, (cap || (d < 0 ? 11 : 14)) * k, Math.max(tight * k, El - wb * 1.5)); R = t / k; // no tighter than it can steer, and room to straighten out where there is any
    const s = Math.sign(q), sx = px - C0 * t, sy = py - S0 * t, ox = sx - S0 * R * s, oy = sy + C0 * R * s, line = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / .4)); for (let i = 0; i < n; i++) F.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
    line(ax, ay, sx, sy); const n = Math.max(2, Math.ceil(R * Math.abs(q) / .4)); for (let i = 0; i < n; i++) { const g = A.h + q * i / n; F.push([ox + Math.sin(g) * R * s, oy - Math.cos(g) * R * s]); } line(px + ex / El * t, py + ey / El * t, bx, by); F.push([bx, by]);
  } else { const k = Math.hypot(bx - ax, by - ay) * .4, n = Math.max(6, Math.ceil(k * 2.5 / .4)), cx = ax + C0 * k, cy = ay + S0 * k, gx = bx - C1 * k, gy = by - S1 * k; for (let i = 0; i <= n; i++) { const u = i / n, w = 1 - u; F.push([w * w * w * ax + 3 * w * w * u * cx + 3 * w * u * u * gx + u * u * u * bx, w * w * w * ay + 3 * w * w * u * cy + 3 * w * u * u * gy + u * u * u * by]); } R = Math.max(5, k * 2.5 / Math.max(.05, Math.abs(d))); }
  // the wheel is turned gradually, so ease the ends of the arc
  const n = F.length, G = F.map((q, i) => { const m = Math.min(i, n - 1 - i, 5); let x = 0, y = 0; for (let j = i - m; j <= i + m; j++) { x += F[j][0]; y += F[j][1]; } return [x / (2 * m + 1), y / (2 * m + 1)]; });
  const P = new Float64Array(n * 4); let rx = A.x + C0 * er, ry = A.y + S0 * er, L = 0; for (let i = 0; i < n; i++) { const [x, y] = G[i]; if (i) L += Math.hypot(x - G[i - 1][0], y - G[i - 1][1]); const l = Math.hypot(x - rx, y - ry) || 1, ux = (x - rx) / l, uy = (y - ry) / l; rx = x - ux * wb; ry = y - uy * wb; P[i * 4] = rx - ux * er; P[i * 4 + 1] = ry - uy * er; P[i * 4 + 2] = Math.atan2(uy, ux); P[i * 4 + 3] = L; }
  // the last bit of straightening up
  const e = (n - 1) * 4, fx = B.x - P[e], fy = B.y - P[e + 1], fh = Math.atan2(Math.sin(B.h - P[e + 2]), Math.cos(B.h - P[e + 2])); for (let i = 0; i < n; i++) { let w = Math.max(0, (P[i * 4 + 3] / (L || 1) - .5) / .5); w = w * w * (3 - 2 * w); P[i * 4] += fx * w; P[i * 4 + 1] += fy * w; P[i * 4 + 2] += fh * w; }
  const vm = Math.min(12, Math.sqrt((GRIP[type] || 2) * R)); return { P, n, L: Math.max(.5, L), u: 0, vm, v: Math.max(1.5, Math.min(v, vm * 1.25)), z: A.z, R };
}
export const roll = (T, h) => { const top = T.u > .8 ? T.vm * 1.4 : T.vm; T.v = Math.max(1.2, T.v + Math.max(-3 * h, Math.min(1.5 * h, top - T.v))); T.u += T.v * h / T.L; return T.v; };
export function onTurn(T, V) { const P = T.P, s = Math.min(1, T.u) * P[T.n * 4 - 1]; let a = 0, b = T.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (P[m * 4 + 3] <= s) a = m; else b = m; } const i = a * 4, j = b * 4, f = Math.max(0, Math.min(1, (s - P[i + 3]) / (P[j + 3] - P[i + 3] || 1))), dh = Math.atan2(Math.sin(P[j + 2] - P[i + 2]), Math.cos(P[j + 2] - P[i + 2])); V.x = P[i] + (P[j] - P[i]) * f; V.y = P[i + 1] + (P[j + 1] - P[i + 1]) * f; V.h = P[i + 2] + dh * f; return V; }
export function flow({ cab = [.039, .006], colors = 12, seed = 7 } = {}) {
  let rs = seed; const rnd = () => { rs = Math.imul(rs ^ rs >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; let t = rs ^ rs >>> 13; t = Math.imul(t, 0x297a2d39); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
  const roads = new Map(), nodes = new Map(), me = { roads, nodes, cab, list: [], time: null, n: 0, budget: 0, hidden: 0, ran: 0, stop: 0, school: 0, mix: { own: { suv: .643, sedan: .275, pickup: .03, van: .023, motorcycle: .029 }, stopped: { suv: .289, sedan: .194, pickup: .017, van: .245, truck: .255 }, van: .04, school: .009, heavy: .255 } };
  const draw = (o, r) => { let u = rnd(); for (const [k, v] of Object.entries(o)) if ((u -= v) < 0) return k; return r; }, TYPE = { suv: 3, sedan: 0, pickup: 5, van: 4, motorcycle: 7, truck: 1 };
  // While snow is falling: about 3 or 4 plows a square kilometre, which is what a few thousand trucks citywide comes to, most of them on critical streets
  const PLOWS = [0, 1 / 6000, 1 / 15000, 1 / 20000, 1 / 15000];
  function kindOf(r) { const x = me.mix; if (me.snow && r.plow && rnd() < Math.min(.6, PLOWS[r.plow] * 3600 * r.v / Math.max(2, r.flow * r.lanes * (me.level ?? 1)))) return 15; if (rnd() < r.truck) return r.kind > 1 && rnd() < x.heavy ? 6 : 1; if (rnd() < x.school * me.school && r.w > 2.6) return 8; if (rnd() < x.van) return 4; return TYPE[draw(x.own, 'sedan')]; }
  // ---- ambulances, fire trucks and police cars on urgent calls. me.urgent is how many are under way per square km here and now, me.onscene how many are
  // standing where they were called. They take the middle of the street or the gap between lanes, slow for red lights and go through. Everyone else pulls over.
  me.urgent = me.onscene = null; me.km2 = 0; me.calls = 0;
  const siren = k => k === 0 ? 9 : k === 2 ? 12 : rnd() < .353 ? 11 : 10, curbside = loadingEdge, twoWay = r => r.first > 1, roomy = r => curbside(r) > (r.lanes > 1 ? twoWay(r) ? 5.6 : r.lanes > 2 ? 0 : 3.35 : twoWay(r) ? 3.25 : 2.35), // is there space to get by?
    gapLat = (r, w = 2.4) => !roomy(r) ? r.first : r.lanes > 1 ? r.first + r.w / 2 : twoWay(r) ? r.first - r.w / 2 : w / 2 + .12 - curbside(r),
    aside = (r, L, w) => r.lanes > 1 ? L === 0 ? -Math.max(.5, 1.35 + w / 2 - r.w / 2) : L === 1 ? Math.max(.5, 1.35 + w / 2 - r.w / 2) : 0 : Math.max(0, Math.min(1.5, curbside(r) - w / 2 - .1 - r.first)); // how far a car can pull over
  const count = m => { let k = 0, p = Math.exp(-m), q = 1; do { k++; q *= rnd(); } while (q > p); return k - 1; };
  const urgentCar = (r, s, type) => ({ s, v: r.v, lane: 0, lat: gapLat(r, WIDE[type]), len: LONG[type], w: WIDE[type], type, paint: 0, k: rnd(), i: 0, m: 0, held: 0, turn: null, hide: false, l: 0, yaw: 0, done: -1, plan: null, exit: null, saw: null, eye: null, shy: -1, zt: -1, zg: 0, zv: 0, zb: 0, past: null, pull: null, siren: true, left: 250 - Math.log(1 - rnd()) * 1500 });
  function pickRoad(ok) { let best = null, bw = 0, A = me.list; if (!A.length) return null; for (let i = 0; i < 14; i++) { const road = A[rnd() * A.length | 0], r = ok(road); if (!r) continue; const w = r.flow * r.lanes * (.3 + rnd()); if (w > bw) { bw = w; best = [road, r]; } } return best; }
  function muster(share) { // fill a freshly loaded area
    for (let k = 0; k < 3; k++) { for (let i = count(me.urgent[k] * me.km2 * share); i > 0; i--) { const q = pickRoad(R => { const r = R.recs[rnd() * R.recs.length | 0]; return r.kind && r.kind < 4 ? r : null; }); if (q) { const c = urgentCar(q[1], q[1].start + rnd() * q[1].length, siren(k)); if (!roomy(q[1]) && !free(q[0].lanes[0], c.s, 11, 11)) continue; skip(q[0], c); q[0].rush.push(c); } }
      for (let i = count(me.onscene[k] * me.km2 * share); i > 0; i--) for (let tries = 5; tries--;) { const q = pickRoad(R => { const r = R.recs[rnd() * R.recs.length | 0]; return r.kind && r.kind < 3 && r.length > 25 ? r : null; }), o = q && spot(q[0], q[1], undefined, siren(k)); if (o) { o.flash = true; o.till = 1500 * rnd() + 60; q[0].dp.push(o); break; } } }
  }
  me.send = (road, r, type) => { const c = urgentCar(r, r.start + 2, type); skip(road, c); road.rush.push(c); return c; };
  function turnRush(road, c, arm) { const B = arm.road, m = arm.m; if (B === road) return false; const s = m.s + m.back + 1, r = piece(B, s); if (!r || !r.kind || r.kind === 4 || barred(B, s, false) || !roomy(r) && !free(B.lanes[0], s, 9, c.len + 4)) return false; const a = pose(road, c.s, c.lat, c.i); if (!a) return false; const x0 = a.x, y0 = a.y, z0 = a.z, h0 = a.h, b = pose(B, s, 0); if (!b) return false; const d = Math.atan2(Math.sin(b.h - h0), Math.cos(b.h - h0)); if (Math.abs(d) > 2.5) return false; const far = Math.hypot(b.x - x0, b.y - y0); c.s = s; c.lat = gapLat(r, c.w); c.i = 0; c.m = 0; { const e = pose(B, s, c.lat, 0); c.turn = steer({ x: x0, y: y0, z: z0, h: h0 }, e, c.len, c.type, Math.max(3, c.v), me.solid); } c.v = c.turn.v; c.past = null; c.park = null; skip(B, c); B.rush.push(c); return true; }
  // someone turning waits for a street sweeper about to be in the way, for a few seconds at most
  const HV = { x: 0, y: 0, h: 0 }; me.brooms = [];
  const held = (c, h) => { if (!me.brooms.length) return false; const T = c.turn, L = T.P[T.n * 4 - 1] || 1; if (T.wait > 9) return false; for (const d of [2.5, 4.5]) { onTurn({ P: T.P, n: T.n, u: T.u + d / L }, HV); for (const r of me.brooms) { const x = HV.x - r.x, y = HV.y - r.y, C = Math.cos(r.h), S = Math.sin(r.h); if (Math.abs(x * C + y * S) < 4.1 && Math.abs(y * C - x * S) < 2.5) { T.wait = (T.wait || 0) + h; return true; } } } return false; };
  function rush(road, t, h) {
    const A = road.rush, M = road.marks; for (let i = 0; i < A.length; i++) {
      const c = A[i]; if (c.done === t) continue; c.done = t; if (c.turn) { c.v = held(c, h) ? 0 : roll(c.turn, h); if (c.turn.u < 1) continue; c.turn = null; }
      const r = piece(road, c.s, c.i); if (!r || barred(road, c.s, false)) { A.splice(i--, 1); continue; } c.i = road.i; const open = roomy(r); let want = Math.min(17, r.v * 1.35 + 1.5), gap = 1e3, lv = 0, goal = gapLat(r, c.w);
      const ahead = o => { if (o === c || o.turn) return; const d = o.s - c.s, half = (o.len + c.len) / 2; if (d < half * .5 || d > 70 || Math.abs(o.lat - c.lat) > (o.w + c.w) / 2 - .08) return; const g = d - half - .4; if (g < gap) { gap = Math.max(.05, g); lv = o.v; } };
      for (const o of road.dp) { const d = o.s - c.s, half = (o.len + c.len) / 2; if (d > -half - 2 && d < half + 22 && !open) goal = Math.min(goal, o.pass - (c.w - 1.9) / 2); ahead(o); } for (let L = 0; L < road.lanes.length; L++) for (const o of road.lanes[L]) ahead(o); for (const o of A) ahead(o);
      for (let L = 0; L < road.bus.length; L++) for (const u of road.bus[L] || []) ahead({ s: u.s, v: u.v, lat: laneAt(r, L), len: BUS, w: 2.55 });
      if (r.lanes === 1 && open) { const p = pose(road, c.s, -1.2, c.i), q = p && me.locate(p.x, p.y, p.z, Math.atan2(-Math.sin(p.h), -Math.cos(p.h)), true); if (q && q.road !== road) q.road.onc = { s: q.s, till: t + .7 }; }
      // arriving: pull up beside the parked cars and stay, lights on
      if (c.left < 0 && !c.park && r.kind < 3 && t > (c.look || 0)) { c.look = t + 1; const o = spot(road, r, c.s + 26 + c.v * 2, c.type); if (o && o.s < r.start + r.length) c.park = o; } if (c.park) { const d = c.park.s - c.s; if (d < 20) goal = c.park.lat; if (d < gap) { gap = Math.max(.05, d); lv = 0; } if (d < 1.3 && c.v < .5 || d < -2) { const o = { ...c.park, s: c.s, lat: c.lat, k: c.k, flash: true, till: 240 - Math.log(1 - rnd()) * 900 }; o.pass = o.lat - o.w / 2 - 1.35; road.dp.push(o); A.splice(i--, 1); continue; } }
      if (c.m < M.length) { const m = M[c.m], dl = m.s - m.back - c.s - c.len / 2, q = nodes.get(m.node);
        if (dl < 62 + c.v * 2) { q.sir = m.g; q.sirTill = t + 1.4; q.narrow = !open; if (dl < 24 && !(m.off >= 0 ? isGreen(m.g, m.n, m.off, t) : m.n < 2)) want = Math.min(want, 5.2); }
        if (dl < 1.4 && c.at !== m) { const last = m.end === 2 || closed(road, c.m + 1, false); if (last || rnd() < .2) { const arms = q.arms.filter(a => a.m.end !== 2 && a.road !== road), o = rnd() * arms.length | 0; let any = false; for (let j = 0; j < arms.length; j++) if (turnRush(road, c, arms[(o + j) % arms.length])) { any = true; break; } if (any || last) { A.splice(i--, 1); continue; } } c.at = m; }
        if (dl < -1) c.m++; }
      const a = c.type === 12 ? 2.4 : c.type === 9 ? 1.7 : 1.2, dv = c.v - lv, ss = 1.4 + Math.max(0, c.v * .7 + c.v * dv / (2 * Math.sqrt(a * 3))), acc = a * (1 - (c.v / Math.max(want, .5)) ** 4 - (ss / Math.max(gap, .3)) ** 2), v = Math.max(0, c.v + Math.max(-7, acc) * h), move = Math.min((v + c.v) / 2 * h, Math.max(0, gap - .2)); c.v = move < (v + c.v) / 2 * h - 1e-6 ? move / h : v; c.s += move; c.left -= move; if (road.tail && c.s >= road.tail.s) { const j = road.tail.j.main; A.splice(i--, 1); if (j && !barred(j.road, j.l.s, false) && cross(road, c, road.tail, j.road, j.l)) j.road.rush.push(c); continue; } c.held = c.v < .3 ? c.held + h : 0; if (c.held > 90) { A.splice(i--, 1); continue; }
      const d = goal - c.lat, most = 1.8 * h, was = c.lat; c.lat += Math.abs(d) < most ? d : Math.sign(d) * most; c.yaw = c.v > .3 ? (c.yaw || 0) * .7 + .3 * Math.atan2(was - c.lat, Math.max(c.v * h, .12)) : (c.yaw || 0) * .9;
    }
  }
  function dispatch(h) { // new ones arrive at the edges of what's loaded
    for (let k = 0; k < 3; k++) if (rnd() < me.urgent[k] * me.km2 / Math.max(40, 1.25 * Math.sqrt(me.km2 / 3.1416) * 1000 / 9) * h) { const q = pickRoad(R => { const r = R.recs[0]; return r.kind && r.kind < 4 && !barred(R, r.start + 3, false) && (roomy(r) || free(R.lanes[0], r.start + 3, 6, 14)) ? r : null; }); if (q) me.send(q[0], q[1], siren(k)); }
  }
  // while a bus or a siren is being let through, which street has the green at this crossing; -1 when the light is on its usual plan
  // A bus can hold a green. The light still changes the ordinary way: 3 seconds of yellow, 2 of all red, then the bus's green, and the same on the way back.
  // Returns 2 green, 1 yellow, 0 red for street g, or -1 when no bus has a hand in it.
  const YEL = 3, ALL = 5; const show = (q, g, n, off, t) => {
    const a = t - q.preFrom, z = t - q.preTill; if (!(a >= 0) || !(z < ALL)) return -1; const was = light(g, n, off, q.preFrom);
    if (z < 0) { if (g === q.pre) return was === 2 || a >= ALL ? 2 : 0; return was && a < YEL ? 1 : 0; }
    if (g === q.pre) return a - z < ALL && was !== 2 ? 0 : light(g, n, off, t) === 2 ? 2 : z < YEL ? 1 : 0; return was && a < YEL ? 1 : 0; };
  me.show = (q, m, t) => { const k = show(q, m.g, m.n, m.off, t); return k < 0 ? light(m.g, m.n, m.off, t) : k; };
  // and what people at a crosswalk see then: 1 walk, 0 don't, -1 when no bus has a hand in it. `flip` means they cross street g.
  me.heldWalk = (id, t, g, n, off, flip) => { const q = nodes.get(id); if (!q || me.time === null) return -1; const k = show(q, g, n, off, t); return k < 0 ? -1 : (flip ? k === 0 && q.pre !== g && t < q.preTill && t - q.preFrom >= ALL : k === 2 && t < q.preTill) ? 1 : 0; };
  me.held = (id, t, g, n, off) => { const q = nodes.get(id); return q && me.time !== null ? show(q, g, n, off, t) : -1; };
  const node = id => { let q = nodes.get(id); if (!q) nodes.set(id, q = { pre: -1, preTill: -1e9, preFrom: 1e9, g: -1, till: -1, since: 0, wait: -1, arms: [] }); return q; };
  // bus lanes: 1 the right lane, 2 the two right lanes, 3 the left lane. Only buses drive in them; cars cross them to turn.
  const forBus = (r, L) => !r.busl ? false : r.busl === 3 ? L === 0 : L >= r.lanes - r.busl, own = (r, L) => !forBus(r, L) ? L : r.busl === 3 ? 1 : Math.max(0, r.lanes - r.busl - 1), spare = r => !r.busl ? 1 : r.lanes / Math.max(1, r.lanes - (r.busl === 2 ? 2 : 1));
  const laneAt = (r, lane) => r.first + r.w * Math.min(lane, r.lanes - 1);
  // the piece of road under a distance, or null where nothing is loaded
  function piece(road, s, hint = 0) { const R = road.recs; let i = Math.min(hint, R.length - 1); while (i > 0 && s < R[i].start) i--; while (i < R.length - 1 && s >= R[i].start + R[i].length) i++; const r = R[i]; road.i = i; return s >= r.start - .5 && s <= r.start + r.length + .5 ? r : null; }
  // Where a street bends, the way over to the right swings around gradually, so anything off the center line rounds the corner instead of skipping across it.
  function round(R) {
    const dir = (r, k) => { const p = r.points, L = Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 1] - p[k * 3 - 2]) || 1; return [(p[k * 3] - p[k * 3 - 3]) / L, (p[k * 3 + 1] - p[k * 3 - 2]) / L]; }, joined = (a, b) => a && b && b.start - a.start - a.length < 1;
    R.forEach((r, i) => { const n = r.distances.length; if (n < 2) return; const N = new Float32Array(n * 2), A = joined(R[i - 1], r) ? R[i - 1] : null, B = joined(r, R[i + 1]) ? R[i + 1] : null; let bent = false; for (let k = 0; k < n; k++) { const a = k ? dir(r, k) : A && A.distances.length > 1 ? dir(A, A.distances.length - 1) : dir(r, 1), b = k < n - 1 ? dir(r, k + 1) : B && B.distances.length > 1 ? dir(B, 1) : a; const x = a[0] + b[0], y = a[1] + b[1], L = Math.hypot(x, y); if (L < .5) { N[k * 2] = a[1]; N[k * 2 + 1] = -a[0]; continue; } if (L < 1.9995) bent = true; const g = Math.min(1.35, 2 / L) / L; N[k * 2] = y * g; N[k * 2 + 1] = -x * g; } r.turns = bent && r.kind !== 3 ? N : null; });
  }
  // place and heading at distance s, set over to the right
  const P = { x: 0, y: 0, z: 0, h: 0, slope: 0 };
  function pose(road, s, lat, hint) {
    const r = piece(road, s, hint); if (!r) return null; const u = s - r.start, D = r.distances, p = r.points; let k = 1; while (k < D.length - 1 && D[k] <= u) k++;
    const j = k * 3, L = D[k] - D[k - 1] || 1, f = (u - D[k - 1]) / L, dx = (p[j] - p[j - 3]) / L, dy = (p[j + 1] - p[j - 2]) / L, dz = (p[j + 2] - p[j - 1]) / L;
    let nx = dy, ny = -dx; const N = r.turns; if (N) { const a = u - D[k - 1], b = D[k] - u, e = Math.min(L / 2, 8), v = a < b ? k - 1 : k, w = 1 - Math.max(0, Math.min(a, b)) / e; if (w > 0) { nx += (N[v * 2] - nx) * w; ny += (N[v * 2 + 1] - ny) * w; } }
    P.x = p[j - 3] + (p[j] - p[j - 3]) * f + nx * lat; P.y = p[j - 2] + (p[j + 1] - p[j - 2]) * f + ny * lat; P.z = p[j - 1] + (p[j + 2] - p[j - 1]) * f; P.h = Math.atan2(nx, -ny); P.slope = dz; return P;
  }
  me.pose = pose;
  // ---- flooding. me.wet(x, y, z) gives metres of water over the road. Nothing drives onto a block with six inches or more on it, and nobody cycles onto one with any, in the middle or along the edge where the bikes are.
  me.wet = null; const DEEP = .15, block = (road, s) => { const M = road.marks; let i = 0; while (i < M.length && s > M[i].s) i++; return i; }, closed = (road, i, bike) => !!road.wet && (road.wet.B[i] & (bike ? 6 : 5)) > 0 || !bike && !!road.shut && road.shut[i] > 0, barred = (road, s, bike) => (road.wet || road.shut) && closed(road, block(road, s), bike);
  function soak(road) {
    road.wet = null; if (!me.wet) return; const M = road.marks, B = new Uint8Array(M.length + 1), S = [];
    for (const r of road.recs) { const D = r.distances, p = r.points; for (let k = 1; k < D.length; k++) { const j = k * 3, L = D[k] - D[k - 1], n = Math.max(1, Math.ceil(L / 6)), ux = (p[j + 1] - p[j - 2]) / (L || 1), uy = (p[j] - p[j - 3]) / (L || 1), side = Math.max(2, Math.abs(r.side || 0)); for (let q = 0; q <= n; q++) { const f = q / n, x = p[j - 3] + (p[j] - p[j - 3]) * f, y = p[j - 2] + (p[j + 1] - p[j - 2]) * f, z = p[j - 1] + (p[j + 2] - p[j - 1]) * f, d = me.wet(x, y, z); let bit = d >= DEEP ? 3 : d > 0 ? 2 : 0; if (!bit) for (const v of [side, -side]) if (me.wet(x + ux * v, y - uy * v, z) > 0) { bit = 2; break; } if (!bit) continue; const s = r.start + D[k - 1] + L * f, b = block(road, s); B[b] |= bit; if (b && s - M[b - 1].s < M[b - 1].back + 1) B[b - 1] |= bit; if (b < M.length && M[b].s - s < M[b].back + 1) B[b + 1] |= bit; S.push(s); } } }
    if (S.length) road.wet = { B, S: Float32Array.from(S).sort() };
  }
  const wading = (road, s) => { const S = road.wet.S; let a = 0, b = S.length; while (a < b) { const c = (a + b) >> 1; if (S[c] < s) a = c + 1; else b = c; } return a < S.length && S[a] - s < 5 || a > 0 && s - S[a - 1] < 5; };
  // plazas, open streets and bus lanes keep hours: site/streetlife.js says which blocks are shut now. Cars already on one drive off it, unless `clear`
  me.rule = clear => { if (me.life) for (const road of roads.values()) { me.life.rule(road); if (clear && road.shut) { road.lanes = road.lanes.map(A => A.filter(c => !barred(road, c.s, false))); road.dp = road.dp.filter(o => !barred(road, o.s, false)); } } };
  // Dry blocks that water has cut off: no way to drive in from the rest of the city, or no way back out. Nothing moves on them. Streets that were dead ends all along don't count.
  function strand() {
    if (!me.wet) return; const R = [...roads.values()].filter(r => r.recs[0]?.kind), at = new Map(); let n = 0; for (const r of R) { if (r.wet) for (let i = 0; i < r.wet.B.length; i++) r.wet.B[i] &= 3; at.set(r, n); n += r.marks.length + 1; } if (!R.some(r => r.wet)) return;
    const out = Array.from({ length: n }, () => []), into = Array.from({ length: n }, () => []), first = [], final = [], link = (a, b) => { out[a].push(b); into[b].push(a); };
    for (const r of R) { const o = at.get(r), M = r.marks, E = r.recs.at(-1), end = E.start + E.length; for (let i = 0; i < M.length; i++) { if (M[i].end !== 2) link(o + i, o + i + 1); for (const a of nodes.get(M[i].node)?.arms || []) if (a.road !== r && a.m.end !== 2 && at.has(a.road)) link(o + i, at.get(a.road) + a.road.marks.indexOf(a.m) + 1); }
      for (const l of r.links) if (l.role === 6 && l.j?.ramp && at.has(l.j.ramp.road)) link(o + block(r, l.s), at.get(l.j.ramp.road) + block(l.j.ramp.road, l.j.ramp.l.s + 1)); if (r.tail?.j?.main && at.has(r.tail.j.main.road)) link(o + block(r, r.tail.s), at.get(r.tail.j.main.road) + block(r.tail.j.main.road, r.tail.j.main.l.s));
      let was = -1e9; for (const p of r.recs) { if (p.start - was > 1) { if (p.start >= 1) first.push(o + block(r, p.start + 3)); if (was > 0) final.push(o + block(r, was - 1)); } was = p.start + p.length; } if (!M.some(m => m.end === 2 && end - m.s < 40) && !r.tail) final.push(o + block(r, end)); }
    const wet = new Uint8Array(n); for (const r of R) if (r.wet) for (let i = 0; i <= r.marks.length; i++) wet[at.get(r) + i] = r.wet.B[i] & 1;
    const reach = (from, G, dry) => { const S = new Uint8Array(n), Q = []; for (const k of from) if (!S[k] && !(dry && wet[k])) { S[k] = 1; Q.push(k); } while (Q.length) for (const k of G[Q.pop()]) if (!S[k] && !(dry && wet[k])) { S[k] = 1; Q.push(k); } return S; };
    const a = reach(first, out), b = reach(final, into), c = reach(first, out, true), d = reach(final, into, true); me.cut = 0;
    for (const r of R) for (let i = 0; i <= r.marks.length; i++) { const k = at.get(r) + i; if (wet[k] || !(a[k] && !c[k] || b[k] && !d[k])) continue; if (!r.wet) r.wet = { B: new Uint8Array(r.marks.length + 1), S: new Float32Array(0) }; r.wet.B[i] |= 4; me.cut++; }
    for (const road of R) if (road.wet?.B.some(v => v & 4)) { road.lanes = road.lanes.map(A => A.filter(c => !barred(road, c.s, false))); road.bikes = road.bikes.filter(c => !barred(road, c.s, true)); road.riders = road.riders.filter(c => !barred(road, c.s, true)); road.dp = road.dp.filter(o => !barred(road, o.s, false)); }
  }
  me.flood = () => { let n = 0; for (const road of roads.values()) soak(road); strand(); for (const road of roads.values()) { if (!road.wet) continue; n++; road.lanes = road.lanes.map(A => A.filter(c => !barred(road, c.s, false))); road.bikes = road.bikes.filter(c => !barred(road, c.s, true)); road.riders = road.riders.filter(c => !barred(road, c.s, true)); road.dp = road.dp.filter(o => !barred(road, o.s, false)); road.wants.length = 0; } return n; };
  const make = (r, s, lane, v, bike, type = bike ? 2 : kindOf(r)) => { const taxi = !bike && type !== 15 && rnd() < me.cab[r.boro === 1 ? 0 : 1] + (me.hails ? cabs(r) : 0); if (taxi && type > 2 && type !== 3) type = 3; return { s, v, lane, lat: bike ? r.side : laneAt(r, lane), len: LONG[type], w: WIDE[type], type, paint: taxi && type !== 1 ? -1 : rnd() * colors | 0, k: rnd(), i: 0, m: 0, held: 0, turn: null, hide: false, l: 0, yaw: 0, done: -1, plan: null, exit: null, saw: null, eye: null, shy: -1, zt: -1, zg: 0, zv: 0, zb: 0, past: null, pull: null }; };
  const skip = (road, c) => { while (c.m < road.marks.length && c.s + c.len / 2 > road.marks[c.m].s - road.marks[c.m].back + 1) c.m++; c.l = 0; while (c.l < road.links.length && c.s > road.links[c.l].s) c.l++; };
  const drop = c => { if (c.plan) { if (c.plan.kept) c.plan.arm.road.need++; c.plan = null; } }; // give up a planned turn
  const bend = (r, s) => { if (!r.lim) return 99; const u = s - r.start, D = r.distances; let k = 1; while (k < D.length - 1 && D[k] < u) k++; return Math.min(r.lim[k], r.lim[k - 1]); };
  // ---- ramps. A join ties the spot where a ramp ends or starts to the same spot on the highway.
  const joins = new Map(); me.joins = joins;
  // carry a vehicle across a join, keeping its speed, place and direction
  function cross(road, c, from, to, at) {
    const p = pose(road, Math.min(c.s, from.s), c.lat, c.i); if (!p) return false; const x = p.x, y = p.y, q = pose(to, at.s, 0, 0); if (!q) return false; const lat = (x - q.x) * Math.sin(q.h) - (y - q.y) * Math.cos(q.h);
    c.s = at.s + Math.max(0, c.s - from.s); c.lat = lat; c.i = to.i; c.m = 0; c.past = c.pull = c.exit = null; c.saw = c.eye = null; drop(c); skip(to, c); return true;
  }
  // the last vehicle on the far side of a join: how far ahead, and how fast
  const seen = { gap: 1e3, v: 0 };
  function past(c, near, W, from, z) { seen.gap = 1e3; if (W) for (let k = W.length - 1; k >= 0; k--) { const o = W[k]; if (o.s < from - .5) continue; if (o.s - from > z) break; seen.gap = near + o.s - from - (o.len + c.len) / 2; seen.v = o.v; break; } return seen; }
  const cap = (o, gap, v, brake, t) => { if (o.zt !== t || gap < o.zg) { o.zt = t; o.zg = gap; o.zv = v; o.zb = brake; } };
  // Where a ramp runs into an existing lane: whoever gets there first goes first. The ramp car slots in behind the one ahead, and the one behind eases off for the first in line.
  function zip(j, t) {
    const R = j.ramp.road, M = j.main.road, a = j.ramp.l, b = j.main.l, r = piece(M, b.s); if (!r) return; const lane = b.right ? r.lanes - 1 : 0, A = [];
    for (const W of R.lanes) for (const c of W) if (a.s - c.s < 150 && !c.turn) A.push(c); if (!A.length) return;
    if (j.z === undefined) j.z = apart(R, a.s, M, b.s, lane, -1); mesh(A, a.s, M, b.s, lane, j.z, t);
  }
  // how far from a join the two paths are close enough to touch
  function apart(R, sa, M, sb, lane, way) { let z = 0; for (let u = 4; u < 90; u += 3) { const ra = piece(R, sa + way * u), p = ra && pose(R, sa + way * u, laneAt(ra, 0), 0); if (!p) break; const x = p.x, y = p.y, rb = piece(M, sb + way * u), q = rb && pose(M, sb + way * u, laneAt(rb, lane), 0); if (!q) break; if (Math.hypot(x - q.x, y - q.y) > 2.7) break; z = u; } return z + 3; }
  // The same where a lane ends.
  function taper(road, D, t) { const A = []; for (let L = D.n; L < D.hi && L < road.lanes.length; L++) for (const c of road.lanes[L]) { const d = D.s - c.s; if (d > 0 && d < 150 && !c.turn) A.push(c); } if (A.length) mesh(A, D.s, road, D.s, D.n - 1, 5, t); }
  function mesh(A, sa, M, sb, lane, z, t) {
    const B = [], a = { s: sa }, b = { s: sb }; A.sort((p, q) => q.s - p.s); for (const o of M.lanes[lane] || []) { const d = b.s - o.s; if (d > -45 && d < z + 170) B.push(o); } for (const u of M.bus[lane] || []) { const d = b.s - u.s; if (d > -45 && d < z + 170) B.push({ s: u.s, v: u.v, len: BUS, bus: true }); }
    for (let i = 1; i < A.length; i++) if (A[i].lane !== A[i - 1].lane && sa - A[i].s < z + 50) cap(A[i], Math.max(.3, A[i - 1].s - A[i].s - (A[i].len + A[i - 1].len) / 2), A[i - 1].v, -2.4, t);
    let first = true; for (const c of A) {
      const d = a.s - c.s, v = Math.max(c.v, 3);
      if (d < z) { for (const o of B) { const e = b.s - o.s, g = Math.abs(d - e) - (c.len + o.len) / 2; if (e < d) cap(c, g, o.v, -7, t); else if (!o.bus) cap(o, g, c.v, -7, t); } continue; } // side by side already: one lane
      if (d > z + 110) break; const eta = (d - z) / v; let L = null, F = null, el = -1e9, ef = 1e9; for (const o of B) { const e = b.s - o.s, q = (e - z) / Math.max(o.v, 3); if (e < z || q < eta) { if (q > el) { el = q; L = o; } } else if (q < ef) { ef = q; F = o; } }
      let ok = true; if (L) { const g = d - (b.s - L.s) - (c.len + L.len) / 2; cap(c, Math.max(g, (eta - el) * Math.max(L.v, 3) - (c.len + L.len) / 2, .5), L.v, -2.4, t); if (g < 1.5) ok = false; }
      if (F) { const g = b.s - F.s - d - (c.len + F.len) / 2; if (first && !F.bus) cap(F, Math.max(g, (ef - eta) * v - (c.len + F.len) / 2, .5), c.v, -1.5, t); if (g < 1.5 + Math.max(0, F.v - c.v) * 1.3) ok = false; if (!F.bus && rnd() < .06) F.shy = t; }
      if (!ok && d - z - c.len / 2 < c.v * c.v / 4 + c.v * .6 + 5) cap(c, Math.max(.05, d - z - c.len / 2), 0, -5, t); first = false;
    }
  }
  const insert = (arr, c) => { let i = arr.length; while (i > 0 && arr[i - 1].s < c.s) i--; arr.splice(i, 0, c); };
  const free = (arr, s, behind, ahead) => { for (const c of arr) if (c.s < s + ahead && c.s > s - behind - Math.max(0, c.v - 3) * 1.4) return false; return true; };
  // ---- double parking: a place beside the parked cars, clear of corners, with a way around it
  function spot(road, r, s = r.start + rnd() * r.length, type = TYPE[draw(me.mix.stopped, 'van')]) {
    const len = LONG[type], w = WIDE[type], edge = loadingEdge(r), one = r.lanes === 1; if (road.marks.some(m => Math.abs(m.s - s) < m.back + 9 + len / 2) || road.dp.some(o => Math.abs(o.s - s) < 26) || barred(road, s, false)) return null;
    const o = { s, v: 0, lane: r.lanes - 1, lat: Math.min(edge - w / 2 - .08, laneAt(r, 9) + 1.1), len, w, type, paint: rnd() * colors | 0, k: rnd(), i: 0, still: true, till: HOLD, r }; o.pass = o.lat - w / 2 - 1.35; if (one && r.first < 0 && r.w < 3) return null;
    if (me.life?.dining) for (let u = -len / 2 - 1; u <= len / 2 + 1.1; u += 2) for (const v of [o.lat, o.lat + w / 2]) { const p = pose(road, s + u, v, 0); if (p && me.life.dining(p.x, p.y, .5)) return null; } // nobody pulls over into outdoor dining
    return o;
  }
  // may a car swing out around a stopped vehicle? On a two-way street that means a gap in oncoming traffic.
  function clear(road, o, c, t) {
    if (o.far === undefined) { const p = pose(road, o.s, -1.2, 0), q = p && me.locate(p.x, p.y, p.z, Math.atan2(-Math.sin(p.h), -Math.cos(p.h)), true); o.far = q && q.road !== road ? { road: q.road, s: q.s } : null; }
    if (!o.far) return true; const B = o.far.road, S = o.far.s, room = o.len / 2 + 9; if (B.dp.some(q => Math.abs(q.s - S) < 32 && q.busy > t)) return false; const eager = c.held > 9;
    for (const q of B.lanes[0] || []) { const d = S - q.s; if (d > -room - q.len / 2 && d < (eager ? room + q.len / 2 + 3 + q.v * 1.6 : room + 16 + q.v * 5)) return false; } return !(B.bus[0] || []).some(q => S - q.s > -room - 7 && S - q.s < 70);
  }
  // ---- riders: an app car or a taxi stops for one. Each street's share of its zone's counted trips
  me.hails = null; me.PATIENCE = 150; let keen = 1; // cabs gather where they're hailed: more of the cars are taxis there, by as much as it takes to answer the counted hails
  const cabs = r => Math.min(.3, .009 * keen * (r.hail ??= me.hails.at(r))[1] * me.hails.now[1]); const hailing = (r, k) => (r.hail ??= me.hails.at(r))[k] * me.hails.now[k] * r.length / 1000;
  function hail(road, r, cab) { for (let q = 0; q < 4; q++) { const s = r.start + rnd() * r.length; if (road.wants.some(o => Math.abs(o.s - s) < 14)) continue; const o = spot(road, r, s, cab ? 3 : 0); if (!o) continue; const pick = rnd() < .5; o.lat -= r.lanes > 1 ? .4 : .2; o.pass = o.lat - o.w / 2 - 1.35; o.hail = { cab: !!cab, pick, k: rnd(), stay: pick ? 24 + 46 * rnd() : 20 + 25 * rnd() }; return o; } return null; }
  const suits = (c, o) => o.hail ? (c.type === 0 || c.type === 3) && c.paint < 0 === o.hail.cab : c.type === o.type && c.paint >= 0;
  function kerb(road, t, h) { // some leave, others pull up
    for (let i = 0; i < road.dp.length; i++) { const o = road.dp[i]; o.till -= h; if (o.till > 0) continue; const A = road.lanes[o.lane]; if (!A || !free(A, o.s, 16, o.len / 2 + 5)) continue; road.dp.splice(i--, 1); const c = { ...o, still: false, flash: false, v: 0, held: 0, turn: null, hide: false, m: 0, i: 0 }; skip(road, c); insert(A, c); }
    for (const r of road.recs) if (r.dp && r.kind && r.kind < 3) { if (rnd() < r.dp * me.stop * r.length / 1000 / HOLD * h && !road.wants.some(o => !o.hail)) { const o = spot(road, r); if (o) { o.since = t; road.wants.push(o); } } }
    if (me.hails) for (const r of road.recs) if (r.kind && r.kind < 3) for (let k = 0; k < 2; k++) if (rnd() < hailing(r, k) / 3600 * h) { const o = hail(road, r, k); if (o) { o.since = t; road.wants.push(o); } }
    for (let i = 0; i < road.wants.length; i++) { const o = road.wants[i]; if (t - o.since > (o.hail ? me.PATIENCE : 240) || t < o.since) road.wants.splice(i--, 1); }
  }
  function settle(road, r) { // stops already under way when a street comes into view
    if (me.hails && r.kind && r.kind < 3) for (let k = 0; k < 2; k++) for (let n = count(hailing(r, k) * 40 / 3600); n > 0; n--) { const o = hail(road, r, k); if (o) { o.type = k ? 3 : rnd() < .5 ? 0 : 3; o.len = LONG[o.type]; o.w = WIDE[o.type]; if (k) o.paint = -1; o.till = rnd() * o.hail.stay; road.dp.push(o); } }
  }
  me.open = H => { me.hails = H; for (const road of roads.values()) for (const r of road.recs) settle(road, r); };
  function fill(road, r, rate, bikeRate) {
    if (r.dp && r.kind < 3 && r.kind) { let n = r.dp * me.stop * r.length / 1000; n = Math.floor(n) + (rnd() < n % 1 ? 1 : 0); while (n-- > 0) { const o = spot(road, r); if (o) { o.till = rnd() * HOLD * 2; road.dp.push(o); } } }
    settle(road, r);
    if (r.kind) for (let L = 0; L < r.lanes; L++) {
      if (forBus(r, L)) continue; const q = r.flow * spare(r) * rate / 3600, dens = Math.min(1 / 9, q / (r.v * (road.marks.length ? .62 : .9))); if (dens < 1e-6) continue;
      for (let s = r.start - Math.log(1 - rnd()) / dens; s < r.start + r.length; s += 9 - Math.log(1 - rnd()) / dens) { if (road.marks.some(m => Math.abs(m.s - s) < m.back + 4) || !free(road.lanes[L], s, 9, 9) || road.dp.some(o => Math.abs(o.s - s) < 14) || barred(road, s, false) || road.links.some(l => l.role === 3 ? l.s - s < 45 : l.role === 4 ? s - l.s < 25 : l.role < 7 && Math.abs(l.s - s) < 14)) continue; const c = make(r, s, L, r.v * (r.kind === 3 ? .85 : .5)); if (c.len > 8 && !free(road.lanes[L], s, 14, 14)) continue; skip(road, c); insert(road.lanes[L], c); }
    }
    if (r.bike) { const dens = Math.min(.1, (r.bike === 2 ? 86 : 12) * bikeRate / 3600 / 4); for (let s = r.start - Math.log(1 - rnd()) / dens; s < r.start + r.length; s += 3 - Math.log(1 - rnd()) / dens) { if (barred(road, s, true)) continue; const c = make(r, s, 0, 4, true); skip(road, c); insert(road.bikes, c); } }
  }
  // Which pieces of street are in play. Vehicles on pieces that stay keep going.
  me.load = (recs, rate, bikeRate) => {
    const by = new Map(); for (const r of recs) { const a = by.get(r.chain); if (a) a.push(r); else by.set(r.chain, [r]); } let fresh = 0;
    for (const k of roads.keys()) if (!by.has(k)) roads.delete(k);
    for (const [k, R] of by) {
      R.sort((a, b) => a.start - b.start); let road = roads.get(k); const old = road ? new Set(road.recs) : new Set();
      if (road && road.recs.length === R.length && R.every(r => old.has(r))) continue;
      if (!road) roads.set(k, road = { id: k, lanes: [], bikes: [], riders: [], bus: [], dp: [], rush: [], over: [], gone: [], next: [], drops: [], veils: [], marks: [], links: [], recs: [], tail: null, i: 0, wants: [], need: 0, clock: 0 });
      road.recs = R; round(R); road.marks = R.flatMap(r => r.marks).sort((a, b) => a.s - b.s); road.links = R.flatMap(r => r.links).sort((a, b) => a.s - b.s); road.veils = R.flatMap(r => r.veils); road.tail = road.links.find(l => l.role === 3) || null; road.drops = []; for (let k = 1; k < R.length; k++) { const a = R[k - 1], b = R[k]; if (b.lanes >= a.lanes || !a.kind || !b.kind || b.start - a.start - a.length > 1) continue; let own = 0; for (const l of road.links) if (l.role === 6 && l.s < b.start + 5 && b.start - l.s < 110) own += l.own; if (a.lanes - own > b.lanes) road.drops.push({ s: b.start, n: b.lanes, hi: a.lanes - own }); } const n = Math.max(...R.map(r => r.lanes)); while (road.lanes.length < n) road.lanes.push([]);
      for (const A of [...road.lanes, road.bikes, road.riders, road.rush]) for (const c of A) { c.i = 0; c.m = 0; c.past = null; skip(road, c); } road.wants.length = 0; road.busy = undefined; road.dp = road.dp.filter(o => { o.i = 0; o.far = undefined; return piece(road, o.s); });
      soak(road); me.life?.rule(road); for (const r of R) if (!old.has(r)) { fresh++; fill(road, r, rate, bikeRate); }
    }
    nodes.forEach(q => { q.arms.length = 0; q.signs = false; }); for (const road of roads.values()) for (const m of road.marks) { const q = node(m.node); q.arms.push({ road, m }); if (m.stop) q.signs = true; }
    for (const [id, q] of nodes) if (!q.arms.length) nodes.delete(id); joins.clear(); for (const road of roads.values()) for (const l of road.links) { if (l.role === 7) continue; let j = joins.get(l.id); if (!j) joins.set(l.id, j = {}); l.j = j; j[l.role < 5 ? 'ramp' : 'main'] = { road, l }; } strand(); me.grid = null; me.list = [...roads.values()].filter(r => r.recs[0].kind); if (me.urgent && fresh) muster(fresh / Math.max(1, recs.length)); return fresh / Math.max(1, recs.length);
  };
  // may this vehicle enter the crossing? dl is metres from its nose to the stop line
  // is someone who doesn't have to stop here about to cross? h is how many seconds away counts as about to
  function through(road, m, q, h) { for (const w of q.arms) { if (w.road === road || w.m.stop || w.m.end === 1 || w.m.g === m.g) continue; for (const A of w.road.lanes) for (const o of A) { const D = w.m.s - o.s; if (D > -w.m.back - o.len / 2 && D < w.m.back + 2 + o.v * h && (o.v > .8 || D < w.m.back - 1) && !o.turn) return true; } } return false; }
  function may(m, q, t, dl, c, road, bike) {
    if (q.sirTill > t) { if (q.sir !== m.g) return dl < -.5; if (q.narrow) return true; } // a siren is coming through: cross streets hold, and on a tight street cars ahead of it clear out
    if (m.off >= 0) return me.show(q, m, t) === 2;
    if (m.stop && !bike) { // a stop sign: come to rest at the line, look, then go when nobody with the right of way is near
      if (c.halt !== m) { if (dl < 3.2 && c.v < .35) { c.halt = m; c.rest = t; } if (dl > -.5) return false; }
      else if (dl > 0 && (t - c.rest < .8 + c.k || through(road, m, q, t - c.rest > 25 ? 2.4 : 4.4))) return false;
    } else if (q.signs && !m.stop && !bike) return !(q.g !== m.g && q.till > t);
    if (m.n < 2) return true; if (dl > 16) return c.v < 5;
    if (q.preTill > t) return q.pre === m.g; if (q.g !== m.g && q.till > t) { q.wait = t; return false; }
    if (q.g !== m.g) { q.g = m.g; q.since = t; } else if (q.wait > q.since && t - q.since > 9 && q.wait > t - 3 && dl > 1) return false;
    q.till = Math.max(q.till, t + (dl + m.back * 2 + c.len) / Math.max(c.v, 3.2) + .3); return true;
  }
  // how far a turn swings, in radians: left is positive
  function swing(road, m, arm) { const a = pose(road, Math.max(m.s - m.back - 2, road.recs[0].start), 0, 0); if (!a) return null; const h = a.h, b = pose(arm.road, arm.m.s + arm.m.back + 1, 0, 0); return b ? Math.atan2(Math.sin(b.h - h), Math.cos(b.h - h)) : null; }
  // Decide ahead of time whether to turn at this corner. Right turns are made from the right lane, left turns from the left.
  function decide(road, r, L, c, m, q, last) {
    drop(c); let best = null, bw = 0; for (const arm of q.arms) {
      if (arm.road === road || !arm.road.lanes.length || (last ? arm.m.end === 2 : arm.m.end !== 1 || arm.road.need < 1)) continue; const p = piece(arm.road, arm.m.s + arm.m.back + 1); if (!p || !p.kind || p.kind === 4) continue; const d = swing(road, m, arm); if (d === null || Math.abs(d) > 2.5) continue;
      const flat = m.n < 2 ? .05 : .35, fits = r.lanes < 2 || (d < -flat ? L === own(r, r.lanes - 1) : d > flat ? L === own(r, 0) : true); if (!fits && !last) continue; const w = (p.flow * p.lanes + 20) * (fits ? 1 : .001) * (.2 + rnd()); if (w > bw) { bw = w; best = { m, arm, d, kept: !last }; }
    }
    if (best) { c.plan = best; if (best.kept) best.arm.road.need--; }
  }
  // is anyone coming the other way through the same green?
  function oncoming(road, m, q, B) { const a = pose(road, Math.max(m.s - m.back - 2, road.recs[0].start), 0, 0); if (!a) return false; const h = a.h; for (const w of q.arms) { if (w.road === road || w.road === B || w.m.g !== m.g || w.m.end === 1) continue; const b = pose(w.road, Math.max(w.m.s - w.m.back - 2, w.road.recs[0].start), 0, 0); if (!b || Math.cos(b.h - h) > -.75) continue; for (const A of w.road.lanes) for (const o of A) { const D = w.m.s - o.s; if (D > -w.m.back - 2 && D < w.m.back + 5 + o.v * 3 && o.v > .8 && !(o.plan && o.plan.m === w.m && o.plan.d > .35)) return true; } } return false; }
  // move a vehicle onto another street at the same corner
  function turnTo(road, c, arm, from, q) {
    const { road: B, m } = arm; if (B === road) return false; let s = m.s + m.back + 1; { const k = B.marks.indexOf(m), nx = B.marks[k + 1], E = B.recs.at(-1), end = Math.min(nx ? nx.s - nx.back - c.len / 2 - 3 : 1e9, E.start + E.length - 2); s += Math.max(0, Math.min(c.len * .85, end - s)); } const r = piece(B, s); // room to straighten out past the crosswalk
    if (!r || !r.kind || barred(B, s, false)) return false;
    if (me.walkers && c.held < 25) { const w = pose(B, m.s + m.back * .8, laneAt(r, 0), 0); if (w && me.walkers(w.x, w.y)) return false; } // let people finish crossing
    const a = pose(road, c.s, c.lat, c.i); if (!a) return false; const x0 = a.x, y0 = a.y, z0 = a.z, h0 = a.h, b = pose(B, s, 0); if (!b) return false;
    const d = Math.atan2(Math.sin(b.h - h0), Math.cos(b.h - h0)); if (Math.abs(d) > 2.5) return false; const lane = own(r, Math.abs(d) < .35 ? Math.min(c.lane, r.lanes - 1) : d < 0 ? r.lanes - 1 : 0), A = B.lanes[lane];
    if (!free(A, s, 11, c.len + 3) || (B.bus[lane] || []).some(u => Math.abs(u.s - s) < 22) || d > .5 && c.held < 40 && oncoming(road, from, q, B)) return false;
    const far = Math.hypot(b.x - x0, b.y - y0); road.gone.push({ c, s: c.s, lane: c.lane, far }); c.s = s; c.lane = lane; c.lat = laneAt(r, lane); c.i = 0; c.m = 0; { const e = pose(B, s, c.lat, 0); c.turn = steer({ x: x0, y: y0, z: z0, h: h0 }, e, c.len, c.type, Math.max(2.5, c.v), me.solid); } c.v = c.turn.v; c.plan = c.eye = c.saw = c.exit = null; c.held = 0; skip(B, c); insert(A, c); return true;
  }
  // a delivery rider takes the next turn on the route. Left turns wait for traffic, up to a point.
  function veer(road, c, leg, m, q) {
    const B = roads.get(leg.to), s = leg.at, r = B && piece(B, s); if (!r || barred(B, s, true)) return 'lost'; const a = pose(road, c.s, c.lat, c.i); if (!a) return 'lost'; const x0 = a.x, y0 = a.y, z0 = a.z, h0 = a.h, b = pose(B, s, r.side, 0), d = Math.atan2(Math.sin(b.h - h0), Math.cos(b.h - h0));
    if (d > .5 && c.held < 16 && (road.lanes.some(A => A.some(o => o.v > 1 && o.s > c.s - 12 - o.v && o.s < c.s + 7)) || oncoming(road, m, q, B))) return false; if (!free(B.riders, s, 3, 3)) return false;
    const e = pose(B, s, r.side, 0), T = steer({ x: x0, y: y0, z: z0, h: h0 }, e, c.len, c.type, Math.max(3, Math.min(c.v, 4.6)), me.solid); c.turn = T; c.s = s; c.lat = r.side; c.i = c.m = 0; c.v = T.v; c.held = 0; c.trip.n++; skip(B, c); insert(B.riders, c); return true;
  }
  Object.assign(me, { piece, barred, swing, free, join: (road, c) => { skip(road, c); insert(road.riders, c); } });
  function hop(road, L, i, c, to, need, ease = 1) { // change lanes if there is room for the speed everyone is going
    const A = road.lanes[to], r = road.recs[road.i]; if (!A || r && Math.abs(c.lat - laneAt(r, L)) > .7 && c.past == null && r.kind === 3) return false; for (const o of A) { const d = o.s - c.s, g = Math.abs(d) - (o.len + c.len) / 2; if (g < need + ease * (d < 0 ? Math.max(0, o.v - c.v) * 1.8 + o.v * .3 : Math.max(0, c.v - o.v) * 1.8 + c.v * .22)) return false; }
    if ((road.bus[to] || []).some(u => Math.abs(u.s - c.s) < 20)) return false; for (const o of road.over) if (o !== c && o.lane !== to && Math.abs(o.s - c.s) < (o.len + c.len) / 2 + 1 && r && Math.abs(o.lat - laneAt(r, to)) < (o.w + c.w) / 2) return false;
    for (const l of road.links) if (l.role === 5 && l.j?.z && l.j.ramp && !l.own) { const d = l.s - c.s; if (d > -8 && d < l.j.z + 30 && r && to === (l.right ? r.lanes - 1 : 0) && l.j.ramp.road.lanes.some(W => W.some(o => l.j.ramp.l.s - o.s < l.j.z + 30))) return false; } // keep out of a lane that others are merging into
    road.lanes[L].splice(i, 1); c.lane = to; drop(c); insert(A, c); road.over.push(c); road.next.push(c); return true;
  }
  function drive(road, L, A, t, h, bike) {
    const M = road.marks, bus = bike ? null : road.bus[L];
    for (let i = 0; i < A.length; i++) {
      const c = A[i]; if (c.done === t) continue; c.done = t;
      if (c.turn) { c.v = held(c, h) ? 0 : roll(c.turn, h); if (c.turn.u < 1) continue; c.turn = null; }
      const r = piece(road, c.s, c.i); if (!r) { drop(c); A.splice(i--, 1); continue; } c.i = road.i; const fast = r.kind === 3 && !bike;
      let gap = 1e3, lv = 0; if (i) { const o = A[i - 1]; gap = o.s - o.len / 2 - c.s - c.len / 2; lv = o.v; } const heavy = c.type === 1 || c.type === 6 || c.type === 8 || c.type === 15; let want = bike ? c.trip ? c.fast : 4 + c.k : r.v * (.86 + .28 * c.k) * (fast ? (heavy ? .9 : 1) * (1.05 - .05 * L) : 1), push = false; if (c.type === 15) want = Math.min(want, fast ? 13 : 6.7); if (fast) want = Math.min(want, bend(r, c.s), bend(r, c.s + c.v * 1.5 + 6) + 2);
      if (!bike && road.links.length) { let P = null;
        if (road.tail && !i && road.tail.s - c.s < 130) { const j = road.tail.j?.main; if (j) { const n = piece(j.road, j.l.s)?.lanes || 1, keep = j.l.own || 1; P = past(c, road.tail.s - c.s, j.road.lanes[Math.max(0, Math.min(n - 1, j.l.right ? n - keep + L : L))], j.l.s, 1e3); if (P.gap < gap) { gap = P.gap; lv = P.v; } } }
        for (let q = c.l; q < road.links.length; q++) { const l = road.links[q], near = l.s - c.s; if (near > 130) break; if (l.role === 7 && near >= 0 && L + l.own * l.x >= 0) { P = past(c, near, road.lanes[L + l.own * l.x], l.s, 1e3); if (P.gap < gap) { gap = P.gap; lv = P.v; } } if (l.role !== 6 || near < 0 || !l.j?.ramp) continue; const n = piece(road, l.s, c.i)?.lanes || r.lanes, keep = l.own || 1; road.i = c.i; if (l.right ? L < n - keep : L >= keep) continue;
          const B = l.j.ramp, off = c.exit === l || l.own; if (l.j.z === undefined) l.j.z = l.own ? 0 : apart(B.road, B.l.s, road, l.s, l.right ? n - 1 : 0, 1) + 3; P = past(c, near, B.road.lanes[Math.max(0, l.right ? L - n + keep : L)], B.l.s, off ? 1e3 : l.j.z); if (P.gap < gap) { gap = P.gap; lv = P.v; } }
        road.i = c.i; if (gap < .1) gap = .1; }
      const lean = !bike && r.lanes > 1 ? c.lat - laneAt(r, L) : 0; if (Math.abs(lean) > .5) for (const o of road.lanes[lean > 0 ? L + 1 : L - 1] || []) if (o.s > c.s && o.s - c.s < 40 && Math.abs(o.lat - c.lat) < (o.w + c.w) / 2 + .1) { const g = o.s - c.s - (o.len + c.len) / 2; if (g < gap) { gap = Math.max(g, .1); lv = o.v; } } // not clear of the lane it is leaving
      for (const o of road.over) if (o !== c && !bike && o.lane !== L && o.s > c.s && Math.abs(o.lat - c.lat) < (o.w + c.w) / 2 + .15) { const g = o.s - c.s - (o.len + c.len) / 2; if (g > -1.5 && g < gap) { gap = Math.max(g, .1); lv = o.v; } } // someone still moving across
      if (!bike) for (const q of road.gone) if (q.lane === L && q.c.turn) { const g = q.s + q.c.turn.u * q.far * .7 - c.s - (q.c.len + c.len) / 2; if (g > -2 && g < gap) { gap = Math.max(g, .1); lv = Math.min(3, q.c.v); } } // and someone still turning off
      c.hide = false; if (road.wet && wading(road, c.s)) want = Math.min(want, 3.6);
      if (bus && bus.length) for (const u of bus) { const d = u.s - c.s, half = (BUS + c.len) / 2; if (Math.abs(d) < half - .4) { c.hide = true; push = true; } else if (d > 0) { if (d - half < gap) { gap = d - half; lv = u.v; } if (d < 40) push = true; } else if (-d < half + 12) { push = true; want = Math.max(want, u.v + 3); } }
      let ease = null; if (c.trip) { // a delivery rider slows for the door, and passes slower bikes where there's room
        if (c.trip.n >= c.trip.legs.length) { const d = c.trip.s - c.s; if (d < .7) { A.splice(i--, 1); me.arrive(road, c); continue; } want = Math.min(want, Math.sqrt(.5 + 2.2 * d)); }
        for (const o of road.bikes) { const d = o.s - c.s; if (d < -2.6 || d > 9 || o.v > c.fast - .6 && d > 0) continue; const clear = r.bike === 2 || !(road.lanes[r.lanes - 1] || []).some(q => Math.abs(q.s - c.s) < q.len / 2 + 5 + q.v * .6); if (clear || c.lat < r.side - .4) ease = r.side - .8; else if (d > 0 && d - 1.8 < gap) { gap = Math.max(.1, d - 1.8); lv = o.v; } } }
      if (bike && me.life?.dining) for (const u of [0, 3]) { const p = pose(road, c.s + u, r.side, 0); if (p && me.life.dining(p.x, p.y, .25)) ease = r.side - 1.1; } // around outdoor dining
      if (road.dp.length) for (const o of road.dp) {
        const d = o.s - c.s, half = (o.len + c.len) / 2; if (d < -half - 2 || d > 60) { if (c.past === o) c.past = null; continue; }
        if (bike) { if (Math.abs(d) < half + 5 && Math.abs(o.lat - r.side) < o.w / 2 + .6) ease = o.lat - o.w / 2 - .6; continue; }
        if (o.lane !== L) continue; if (r.lanes > 1) { if (d > -half) { if (d < 42) push = true; if (d - half - .6 < gap) { gap = Math.max(d - half - .6, .1); lv = 0; } } continue; }
        const to = o.pass - (c.w - 1.9) / 2; if (c.past !== o && d < half + 11 && d > half * .5 && clear(road, o, c, t)) c.past = o;
        if (c.past === o) { ease = to; want = Math.min(want, 4.6); o.busy = t + 1; if (o.far) { const y = o.far.road; y.yield = { s: o.far.s - o.len / 2 - 8, till: t + 1 }; } if (d > half - .3 && c.lat - to > .5 && d - half - .5 < gap) { gap = Math.max(.42, d - half - .5); lv = 0; } }
        else if (d > 0 && d - half - 5 < gap) { gap = Math.max(d - half - 5, .1); lv = 0; c.held += h; }
      }
      if (!bike && road.yield && road.yield.till > t && !L) { const d = road.yield.s - c.s - c.len / 2; if (d > -1 && d < gap && c.v * c.v / 11 < d + 1) { gap = Math.max(d, .1); lv = 0; } }
      if (!bike && (road.wants.length || c.pull)) { if (c.pull && (c.turn || !road.wants.includes(c.pull) || c.pull.lane !== L || c.pull.s < c.s - 4)) { c.pull.c = null; c.pull = null; }
        if (!c.pull && !c.turn && !c.plan && !c.trip) for (const o of road.wants) { const d = o.s - c.s; if (o.lane === L && (!o.c || o.c.pull !== o) && d > 12 && d < 60 && suits(c, o)) { c.pull = o; o.c = c; break; } }
        if (c.pull) { const o = c.pull, d = o.s - c.s; if (d < 18) ease = o.lat; const e = Math.max(d + 1.1, .05); if (e < gap) { gap = e; lv = 0; } if (d < 1.4 && c.v < .5) { o.s = c.s; o.paint = c.paint; o.k = c.k; o.lat = c.lat; if (o.type !== c.type) { o.type = c.type; o.len = c.len; o.w = c.w; } o.pass = o.lat - o.w / 2 - 1.35; o.till = o.hail ? o.hail.stay : HOLD * (.3 + 1.4 * rnd()); if (o.hail) o.hail.path = null; o.c = null; road.dp.push(o); road.wants.splice(road.wants.indexOf(o), 1); A.splice(i--, 1); continue; } } }
      if (!bike) { // a siren behind, or coming the other way: pull over
        for (const e of road.rush) if (!e.turn) { const d = c.s - e.s; if (d < -9 || d > 26 + e.v * 3.5) continue; if (roomy(r)) { ease = laneAt(r, L) + aside(r, L, c.w); if (d < 14 + e.v * 2.6 && L < 2) want = Math.min(want, .9); push = false; } else { want *= 1.2; if (r.lanes > 1 && !L && d > 0) push = true; } break; }
        if (road.onc && road.onc.till > t && r.lanes === 1) { const d = road.onc.s - c.s; if (d > -9 && d < 75) { ease = laneAt(r, 0) + aside(r, 0, c.w); if (d < 48) want = Math.min(want, .9); } }
      }
      if (push && r.lanes > 1 && hop(road, L, i, c, L ? L - 1 : 1, 1.6, .5)) { i--; continue; }
      let bound = false; if (!bike && road.links.length) { // exits ahead
        let k = null; for (let q = c.l; q < road.links.length; q++) { const l = road.links[q]; if (l.s - c.s > 280) break; if (l.role === 6 && l.j?.ramp && l.s > c.s) { k = l; break; } }
        if (k) {
          const n = piece(road, k.s, c.i)?.lanes || r.lanes, keep = k.own || 1, inside = k.right ? L >= n - keep : L < keep, near = k.s - c.s; bound = inside && k.own > 0; road.i = c.i;
          if (c.saw !== k) { c.saw = k; const p = k.x / 1000 * n, wet = barred(k.j.ramp.road, k.j.ramp.l.s + 1, false), edge = k.right ? n - 1 - L : L; c.exit = !wet && rnd() < (k.own ? inside ? .9 : edge === keep ? Math.min(.6, p - .9 * keep) : 0 : edge < Math.min(2, n) ? Math.min(.85, p / Math.min(2, n)) : 0) ? k : null; }
          if (c.exit === k) { if (!inside) { if (near < 14 + c.v * .8) c.exit = null; else if (hop(road, L, i, c, k.right ? L + 1 : L - 1, 2, .8)) { i--; continue; } } else { const u = k.j.ramp.road.recs[0].v * 1.15; if (near < 110) want = Math.min(want, Math.sqrt(u * u + 2.6 * near)); } }
          else if (inside && k.own && near > 25 && rnd() < h * 1.5 && hop(road, L, i, c, k.right ? L - 1 : L + 1, 2)) { i--; continue; }
        } else c.exit = null;
      }
      if (!bike && L >= r.lanes) { A.splice(i--, 1); c.lane = r.lanes - 1; drop(c); insert(road.lanes[c.lane], c); road.over.push(c); road.next.push(c); continue; } // its lane has ended
      if (!bike && r.busl && forBus(r, L) && !(c.plan && c.plan.d < 0) && rnd() < h && hop(road, L, i, c, own(r, L), 3)) { i--; continue; } // out of the bus lane
      let ends = null; if (!bike && !bound) for (const D of road.drops) if (D.s > c.s) { if (D.s - c.s < (fast ? 60 + c.v * 6 : 45) && L >= D.n && L < D.hi) ends = D; break; }
      if (ends) { if (c.v > 2 && ends.s - c.s > 12 && rnd() < h * .8 && hop(road, L, i, c, L - 1, 2.5)) { i--; continue; } }
      else if (!bike && r.lanes > 1 && !c.plan && !c.exit && !c.pull) { road.i = c.i;
        if (c.shy === t && fast && hop(road, L, i, c, L ? L - 1 : 1, 3)) { i--; continue; } // make room for a merge
        if (heavy && fast && !L && r.lanes > 2 && rnd() < h * .5 && hop(road, L, i, c, 1, 3)) { i--; continue; } // trucks keep out of the left lane
        const slow = fast ? gap < 12 + c.v * 1.4 && gap > (c.v > 5 ? 6 : 10) && lv < want * .82 : gap < 14 && c.v < want * .7 && (c.v > 2.5 || gap > 7), dl = c.m < M.length ? M[c.m].s - M[c.m].back - c.s : 1e3;
        if (slow && dl > 28 && rnd() < h * (fast ? .25 : .3)) { const to = L + (rnd() < .5 ? -1 : 1), B = road.lanes[to]; if (to >= 0 && to < r.lanes && !forBus(r, to) && !road.drops.some(D => D.s > c.s && D.s - c.s < 220 && to >= D.n && to < D.hi) && !(heavy && fast && !to && r.lanes > 2) && !(road.bus[to] || []).length) { let g = 1e3; for (const o of B) if (o.s > c.s) g = Math.min(g, o.s - c.s - (o.len + c.len) / 2 + (o.v - lv) * 3); if (g > gap + 8 && hop(road, L, i, c, to, fast ? 4 : 5)) { i--; continue; } } } }
      let out = false;
      if (c.m < M.length) {
        const m = M[c.m], dl = m.s - m.back - c.s - c.len / 2, shut = closed(road, c.m + 1, bike), last = m.end === 2 || shut;
        if (dl < 70) {
          const q = nodes.get(m.node); if (!bike && dl < 55 && dl > -1 && c.eye !== m) { c.eye = m; decide(road, r, L, c, m, q, last); } const turning = !bike && c.plan && c.plan.m === m ? c.plan : null; if (turning) want = Math.min(want, Math.sqrt((Math.abs(turning.d) > .5 ? 23 : 64) + 3 * Math.max(0, dl)));
          const leg = c.trip && c.trip.legs[c.trip.n], here = !!leg && leg.node === m.node && Math.abs(leg.s - m.s) < 1; if (here) want = Math.min(want, Math.sqrt(14 + 2.6 * Math.max(0, dl)));
          const room = c.v * c.v / 9 < dl + .8, blocked = !last && m.n > 1 && i && gap - Math.max(0, dl) < m.back * 2 + 1.5 && lv < 1.5 && dl > -.5; let ok = !blocked && may(m, q, t, dl, c, road, bike);
          if (ok && dl < 1.2 && !bike && (last || turning)) {
            out = last; if (turning && turnTo(road, c, turning.arm, m, q)) { A.splice(i--, 1); continue; }
            if (last && (!turning || c.held > 8)) { const arms = q.arms.filter(a => a.m.end !== 2 && a.road !== road && a.road.lanes.length && !barred(a.road, a.m.s + a.m.back + 1, false)), o = c.k * 7 | 0; let any = false; for (let j = 0; j < arms.length; j++) if (turnTo(road, c, arms[(o + j) % arms.length], m, q)) { any = true; break; } if (any || !arms.length || c.held > 45) { drop(c); A.splice(i--, 1); continue; } }
            if (last) ok = false; else if (c.held > 14) drop(c); else { ok = false; out = true; } // wait for a gap, then give up and go straight
          }
          if (here && ok && dl < 1.2) { const w = veer(road, c, leg, m, q); if (w || c.held > 90) { A.splice(i--, 1); if (w !== true) me.lose(c); continue; } ok = false; out = true; }
          if (!ok && (room || out)) { const g = Math.max(dl, .05); if (g < gap) { gap = g; lv = 0; } c.held += h; } else if (ok) c.held = 0;
        }
        if (dl < -1) { if (last && bike) { A.splice(i--, 1); if (c.trip) me.lose(c); continue; } c.m++; }
      }
      const s0 = bike ? 1.2 : 1.9, T = bike ? .8 : 1.15, a = bike ? 1 : c.type === 6 ? .7 : c.type === 15 || c.type === 1 || c.type === 8 ? 1 : 1.7, dv = c.v - lv, ss = s0 + Math.max(0, c.v * T + c.v * dv / (2 * Math.sqrt(a * 2.4))), brake = 2 * Math.sqrt(a * 2.4); let acc = a * (1 - (c.v / want) ** 4 - (gap > 0 ? (ss / Math.max(gap, .3)) ** 2 : 9)); if (fast && gap > 6) acc = Math.max(acc, -4.5);
      if (c.zt === t && !bike) { if (c.zb < -6 && c.zg < gap) gap = Math.max(c.zg, .1); const g = Math.max(c.zg, .3), sz = s0 + Math.max(0, c.v * T * .8 + c.v * (c.v - c.zv) / brake); acc = Math.min(acc, Math.max(c.zb, a * (1 - (c.v / want) ** 4 - (sz / g) ** 2))); }
      const v = Math.max(0, c.v + Math.max(-7, acc) * h), move = Math.min((v + c.v) / 2 * h, Math.max(0, gap - .4));
      // A short hold prevents the lights flickering as drivers creep in a queue.
      if (!bike && acc < -.85) c.brakingUntil = t + .38;
      c.v = move < (v + c.v) / 2 * h - 1e-6 ? move / h : v; c.s += move;
      if (!bike && road.links.length) { // off a ramp, onto one, or past a lane that starts or ends
        if (road.tail && c.s >= road.tail.s) { const j = road.tail.j.main; if (!j) { A.splice(i--, 1); continue; } const p = piece(j.road, j.l.s), keep = j.l.own || 1; if (!p || barred(j.road, j.l.s, false) || !cross(road, c, road.tail, j.road, j.l)) { A.splice(i--, 1); continue; } A.splice(i--, 1); c.lane = Math.max(0, Math.min(p.lanes - 1, j.l.right ? p.lanes - keep + L : L)); insert(j.road.lanes[c.lane], c); continue; }
        let moved = false; while (c.l < road.links.length && c.s > road.links[c.l].s) { const l = road.links[c.l++], n = piece(road, l.s, c.i)?.lanes || r.lanes, keep = l.own || 1; road.i = c.i;
          if (l.role === 6 && l.j?.ramp && (c.exit === l || l.own && (l.right ? L >= n - keep : L < keep))) { const B = l.j.ramp, p = piece(B.road, B.l.s + .1); if (p && !barred(B.road, B.l.s + 1, false) && cross(road, c, l, B.road, B.l)) { A.splice(i--, 1); c.lane = Math.max(0, Math.min(p.lanes - 1, l.right ? L - n + keep : L)); insert(B.road.lanes[c.lane], c); moved = true; break; } }
          if (l.role === 7) { const to = Math.max(0, L + l.own * l.x); if (to !== L && road.lanes[to]) { A.splice(i--, 1); c.lane = to; insert(road.lanes[to], c); moved = true; break; } } }
        if (moved) continue; }
      const goal = ease !== null ? ease : bike ? r.side : laneAt(r, L), d = goal - c.lat, most = h * Math.min(1.3, bike ? 1.3 : ease !== null ? Math.max(.25, c.v * .42) : c.v * (fast ? .2 : .24)); const was = c.lat; if (!bike && (r.lanes > 1 || L) && Math.abs(d) > .6) road.next.push(c); c.lat += Math.abs(d) < most ? d : Math.sign(d) * most; c.yaw = c.v > .3 ? (c.yaw || 0) * .7 + .3 * Math.atan2(was - c.lat, Math.max(c.v * h, .12)) : (c.yaw || 0) * .9;
    }
    // a vehicle passed by a neighbour changing lanes can be out of order for a moment
    for (let i = 1; i < A.length; i++) for (let j = i; j && A[j].s > A[j - 1].s; j--) { const o = A[j]; A[j] = A[j - 1]; A[j - 1] = o; }
  }
  function enter(road, t, h, rate, bikeRate) {
    let prevEnd = -1e9; for (const r of road.recs) {
      if (r.start - prevEnd > 1) { // the start of a stretch: the true start of a street, or the edge of what is loaded
        const m = road.marks.find(q => q.end === 1 && q.s >= r.start - 1), truth = r.start < 1 && m, s = truth ? m.s + m.back + 1 : r.start + 3;
        if (r.kind && !barred(road, s, false)) {
          road.need = Math.min(6, road.need + r.flow * r.lanes * rate / 3600 * h * (r.kind === 3 ? 1.1 : 1.25)); const others = truth && nodes.get(m.node)?.arms.some(a => a.road !== road && a.m.end !== 1);
          if (road.need >= 1 && !others && !(r.start < 1 && road.links[0]?.role === 4 && road.links[0].j?.main)) { const L = own(r, rnd() * r.lanes | 0); if (free(road.lanes[L], s, 6, r.kind === 3 ? 24 : 10) && !(road.bus[L] || []).some(u => Math.abs(u.s - s) < 18)) { const c = make(r, s, L, r.v * (r.kind === 3 ? .9 : .7)); skip(road, c); insert(road.lanes[L], c); road.need--; } }
        }
        if (r.bike && !barred(road, s, true)) { const p = (r.bike === 2 ? 86 : 12) * bikeRate / 3600 * h; if (rnd() < p && free(road.bikes, s, 2, 3)) { const c = make(r, s, 0, 4, true); skip(road, c); insert(road.bikes, c); } }
      }
      prevEnd = r.start + r.length;
    }
  }
  function tick(t, h, rate, bikeRate) {
    if (me.hails) { let w = 0; for (const road of roads.values()) for (const o of road.wants) if (o.hail && o.hail.cab && !o.c && t - o.since > 25) w++; keen = Math.max(.4, Math.min(3, keen + (w ? .004 * Math.min(w, 5) : -.004) * h)); }
    if (me.urgent) dispatch(h);
    for (const road of roads.values()) { // a bus near a crossing gets the green: its own path comes from the MTA and won't wait for a simulated light
      for (let L = 0; L < road.bus.length; L++) for (const u of road.bus[L] || []) for (const m of road.marks) { const d = m.s - m.back - u.s - BUS / 2; if (d < 55 && u.s - BUS / 2 < m.s + m.back) { const q = nodes.get(m.node); if (m.off >= 0 ? u.v > .6 && (q.preTill + ALL <= t || q.preTill > t + 60 || q.pre === m.g) : q.preTill <= t || q.pre === m.g) { if (q.pre !== m.g || q.preTill + ALL <= t || q.preTill > t + 60) q.preFrom = t; q.pre = m.g; q.preTill = t + 1.2; } break; } }
      if (road.rush.length) rush(road, t, h); enter(road, t, h, rate, bikeRate); if (road.dp.length || road.wants.length || me.hails || me.stop && (road.busy ??= road.recs.some(r => r.dp))) kerb(road, t, h);
    }
    for (const j of joins.values()) if (j.ramp && j.main && j.ramp.l.role === 3 && !j.main.l.own) zip(j, t);
    for (const road of roads.values()) { road.next = []; for (const D of road.drops) taper(road, D, t); if (road.gone.length) road.gone = road.gone.filter(q => q.c.turn && q.c.turn.u < .5); for (let L = road.lanes.length - 1; L >= 0; L--) if (road.lanes[L].length) drive(road, L, road.lanes[L], t, h, false); if (road.bikes.length) drive(road, 0, road.bikes, t, h, true); if (road.riders.length) drive(road, 0, road.riders, t, h, true); road.over = road.next; } if (me.riders) me.riders.tick(t, h);
  }
  me.jump = (t, rate, bikeRate, warm = 40) => { for (let i = warm; i > 0; i--) tick(t - i * .8, .8, rate, bikeRate); me.time = t; };
  me.reset = () => { me.list = []; me.grid = null; roads.clear(); nodes.clear(); joins.clear(); me.time = null; };
  // bring everything up to t. Returns false when the clock leapt and the streets should be filled afresh.
  me.step = (t, rate, bikeRate) => { me.level = rate;
    if (me.time === null) { me.time = t; return true; } let d = t - me.time; if (d < -43200) d += 86400; if (d < 0 || d > 45) return false; if (!d) return true;
    const n = Math.min(9, Math.max(1, Math.ceil(d / .45))), h = Math.min(.5, d / n), t0 = me.budget ? performance.now() : 0; for (let i = 1; i <= n; i++) { tick(t - (n - i) * d / n, h, rate, bikeRate); me.ran++; if (me.budget && performance.now() - t0 > me.budget) break; } me.time = t; return true; // with the clock running fast, traffic moves as far as there's time to work out
  };
  // ---- buses
  function index() { const G = me.grid = new Map(); for (const road of roads.values()) for (const r of road.recs) if (r.kind) for (let k = 1; k < r.distances.length; k++) { const p = r.points, j = k * 3, n = Math.max(1, Math.ceil((r.distances[k] - r.distances[k - 1]) / 30)); let last = ''; for (let q = 0; q <= n; q++) { const key = Math.floor((p[j - 3] + (p[j] - p[j - 3]) * q / n) / 40) + ',' + Math.floor((p[j - 2] + (p[j + 1] - p[j - 2]) * q / n) / 40); if (key !== last) { last = key; let a = G.get(key); if (!a) G.set(key, a = []); a.push([road, r, k]); } } } }
  // the lane a bus at x, y heading h belongs in
  me.locate = (x, y, z, h, plain) => {
    if (!me.grid) index(); let best = null, bd = 13; const cx = Math.floor(x / 40), cy = Math.floor(y / 40), ux = Math.cos(h), uy = Math.sin(h);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const [road, r, k] of me.grid.get(i + ',' + j) || []) {
      const p = r.points, q = k * 3, L = r.distances[k] - r.distances[k - 1]; if (L < .01) continue; const dx = (p[q] - p[q - 3]) / L, dy = (p[q + 1] - p[q - 2]) / L; if (dx * ux + dy * uy < .86) continue; const ax = x - p[q - 3], ay = y - p[q - 2], u = Math.max(0, Math.min(L, ax * dx + ay * dy)), d = Math.hypot(ax - dx * u, ay - dy * u); if (d >= bd || Math.abs(p[q - 1] - z) > 7) continue;
      const lat = laneAt(r, 9); bd = d; best = { road, s: r.start + r.distances[k - 1] + u, lane: r.lanes - 1, x: p[q - 3] + dx * u + dy * lat, y: p[q - 2] + dy * u - dx * lat, h: Math.atan2(dy, dx), r, dx, dy };
    }
    if (best && !plain) for (const o of best.road.dp) { const d = o.s - best.s; if (o.lane !== best.lane || d < -14 - o.len / 2 || d > 24 + o.len / 2) continue; const at = laneAt(best.r, 9), to = best.r.lanes > 1 ? laneAt(best.r, best.r.lanes - 2) : o.pass - .35; if (best.r.lanes > 1) best.lane = best.r.lanes - 2; best.x += best.dy * (to - at); best.y -= best.dx * (to - at); break; } // buses go around stopped vehicles too
    return best;
  };
  // what a bus of 12.2 meters at x, y is coming up to: the next stop line and its signal, and the vehicle in front. All distances from its front bumper
  me.ahead = (x, y, z, h, t, self) => {
    const q = me.locate(x, y, z, h); if (!q) return null; const R = q.road, o = { line: null, light: -1, stop: false, m: null, busy: null, gap: 1e3, v: 0 }, nose = q.s + BUS / 2;
    for (const m of R.marks) { const g = m.s - m.back - nose; if (g < -2) continue; if (g > 70) break; if (m.off < 0 && !m.stop) continue; const k = me.held(m.node, t, m.g, m.n, m.off); o.line = g; o.m = m; o.stop = m.stop; if (m.off >= 0) o.light = k >= 0 ? k : light(m.g, m.n, m.off, t); else { const n = nodes.get(m.node); o.busy = () => !!n && through(R, m, n, 4.4); } break; }
    for (const c of R.lanes[q.lane] || []) if (c.s > q.s) { const g = c.s - c.len / 2 - nose; if (g > -4 && g < o.gap) { o.gap = g; o.v = c.v; } }
    for (const b of R.bus[q.lane] || []) if (b !== self && b.s > q.s + 1) { const g = b.s - BUS / 2 - nose; if (g > -9 && g < o.gap) { o.gap = g; o.v = b.v; } }
    return o;
  };
  me.buses = list => { for (const road of roads.values()) road.bus.length = 0; for (const u of list) { const a = u.road.bus[u.lane] || (u.road.bus[u.lane] = []); a.push(u); } };
  // every vehicle, with its place
  const V = { x: 0, y: 0, z: 0, h: 0, slope: 0, c: null, r: null };
  me.each = (test, f) => {
    me.n = me.hidden = 0; for (const road of roads.values()) { if (test && !test(road)) continue; for (const A of [...road.lanes, road.bikes, road.riders, road.dp, road.rush]) for (const c of A) {
      me.n++; if (c.hide) { me.hidden++; continue; } if (road.veils.length && road.veils.some(q => c.s > q.s && c.s < q.e)) continue; const p = pose(road, c.s, c.lat, c.i); if (!p) continue; V.x = p.x; V.y = p.y; V.z = p.z; V.h = p.h; V.slope = p.slope; V.c = c; V.road = road; if (c.trip) { c.x = p.x; c.y = p.y; } if (road.recs[road.i].kind === 4) continue;
      if (!c.still && !c.turn) { const e = c.len * .3, i = road.i, a = pose(road, c.s + e, c.lat, i), ax = a && a.x, ay = a && a.y, b = a && pose(road, c.s - e, c.lat, i); if (b) { V.h = Math.atan2(ay - b.y, ax - b.x); V.x = (ax + b.x) / 2; V.y = (ay + b.y) / 2; } if (c.yaw) V.h += Math.max(-.4, Math.min(.4, c.yaw)); }
      if (c.turn) { const T = c.turn, u = Math.min(1, T.u); onTurn(T, V); V.z = T.z + (p.z - T.z) * u; V.slope = Math.max(-.2, Math.min(.2, (p.z - T.z) / T.L)); }
      if (c.type === 6) { const hx = V.x + Math.cos(V.h) * 3.2, hy = V.y + Math.sin(V.h) * 3.2, mx = hx - (c.px ?? 1e9), my = hy - c.py; c.th = c.th === undefined || !(Math.hypot(mx, my) < 25) ? V.h : c.th + (my * Math.cos(c.th) - mx * Math.sin(c.th)) / 9.5; c.px = hx; c.py = hy; V.th = c.th; } // the trailer is towed around the corner by the cab
      f(V); } }
  };
  return me;
}
