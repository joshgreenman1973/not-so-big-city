// How simulated traffic moves near the camera: each vehicle follows the one ahead, stops at red lights,
// takes turns at corners without lights, keeps clear of buses, works its way around double-parked vehicles
// and turns where its street ends or the next block is flooded.
// No drawing here, so bake/flowcheck.mjs can test it on its own.
export const CYCLE = 90;
const GREEN = [null, [[0, 55]], [[0, 47], [52, 85]], [[0, 35], [40, 61], [66, 85]]];
export const isGreen = (g, n, off, t) => { const q = ((t + off) % CYCLE + CYCLE) % CYCLE, w = (GREEN[n] || GREEN[2])[g]; return !!w && q >= w[0] && q < w[1]; };
// vehicle types: 0 sedan, 1 box truck, 2 bike, 3 SUV, 4 van, 5 pickup, 6 tractor-trailer, 7 motorcycle, 8 school bus,
// 9 ambulance, 10 fire engine, 11 ladder truck, 12 police car
export const LONG = [4.5, 7.6, 1.8, 4.75, 5.9, 5.6, 15.4, 2.1, 10.6, 6.7, 9.5, 12.5, 5.05], WIDE = [1.8, 2.3, .5, 1.92, 2.05, 1.98, 2.5, .8, 2.45, 2.34, 2.46, 2.46, 1.98];
const BUS = 12.2, HOLD = 720; // a double-parked vehicle stays 12 minutes on average

export function unpack(block) {
  block.paths = block.paths.map(a => {
    const n = a[12], marks = [], p = a.slice(13 + n * 6).map(v => v * .1), distances = [0]; let length = 0;
    for (let i = 3; i < p.length; i += 3) distances.push(length += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]));
    const start = a[1] * .1;
    for (let i = 0; i < n; i++) { const q = a.slice(13 + i * 6, 19 + i * 6); marks.push({ s: start + q[0] * .1, node: q[1], back: q[2] * .1, g: q[3] / 10 | 0, n: q[3] % 10, off: q[4], end: q[5] }); }
    return { chain: a[0], start, kind: a[2], lanes: a[3], first: a[4] / 100, w: a[5] / 100, flow: a[6], truck: a[7] / 1000, bike: a[8], side: a[9] / 100, boro: a[10] % 10, dp: Math.floor(a[10] / 10) / 100, v: a[11] / 10, marks, points: p, distances, length, x: p[0], y: p[1] };
  });
  return block;
}

export function flow({ cab = [.039, .006], colors = 12, seed = 7 } = {}) {
  let rs = seed; const rnd = () => { rs = Math.imul(rs ^ rs >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; let t = rs ^ rs >>> 13; t = Math.imul(t, 0x297a2d39); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
  const roads = new Map(), nodes = new Map(), me = { roads, nodes, cab, list: [], time: null, n: 0, hidden: 0, ran: 0, stop: 0, school: 0, mix: { own: { suv: .643, sedan: .275, pickup: .03, van: .023, motorcycle: .029 }, stopped: { suv: .289, sedan: .194, pickup: .017, van: .245, truck: .255 }, van: .04, school: .009, heavy: .255 } };
  const draw = (o, r) => { let u = rnd(); for (const [k, v] of Object.entries(o)) if ((u -= v) < 0) return k; return r; }, TYPE = { suv: 3, sedan: 0, pickup: 5, van: 4, motorcycle: 7, truck: 1 };
  function kindOf(r) { const x = me.mix; if (rnd() < r.truck) return r.kind > 1 && rnd() < x.heavy ? 6 : 1; if (rnd() < x.school * me.school && r.w > 2.6) return 8; if (rnd() < x.van) return 4; return TYPE[draw(x.own, 'sedan')]; }
  // ---- ambulances, fire trucks and police cars on urgent calls. me.urgent is how many are under way per square km here and now, me.onscene how many are
  // standing where they were called. They take the middle of the street or the gap between lanes, slow for red lights and go through. Everyone else pulls over.
  me.urgent = me.onscene = null; me.km2 = 0; me.calls = 0;
  const siren = k => k === 0 ? 9 : k === 2 ? 12 : rnd() < .353 ? 11 : 10, curbside = r => r.side + .38, twoWay = r => r.first > 1, roomy = r => curbside(r) > (r.lanes > 1 ? twoWay(r) ? 5.6 : r.lanes > 2 ? 0 : 3.35 : twoWay(r) ? 3.25 : 2.35), // is there space to get by?
    gapLat = (r, w = 2.4) => !roomy(r) ? r.first : r.lanes > 1 ? r.first + r.w / 2 : twoWay(r) ? r.first - r.w / 2 : w / 2 + .12 - curbside(r),
    aside = (r, L, w) => r.lanes > 1 ? L === 0 ? -Math.max(.5, 1.35 + w / 2 - r.w / 2) : L === 1 ? Math.max(.5, 1.35 + w / 2 - r.w / 2) : 0 : Math.max(0, Math.min(1.5, curbside(r) - w / 2 - .1 - r.first)); // how far a car can pull over
  const count = m => { let k = 0, p = Math.exp(-m), q = 1; do { k++; q *= rnd(); } while (q > p); return k - 1; };
  const urgentCar = (r, s, type) => ({ s, v: r.v, lane: 0, lat: gapLat(r, WIDE[type]), len: LONG[type], w: WIDE[type], type, paint: 0, k: rnd(), i: 0, m: 0, held: 0, turn: null, hide: false, siren: true, left: 250 - Math.log(1 - rnd()) * 1500 });
  function pickRoad(ok) { let best = null, bw = 0, A = me.list; if (!A.length) return null; for (let i = 0; i < 14; i++) { const road = A[rnd() * A.length | 0], r = ok(road); if (!r) continue; const w = r.flow * r.lanes * (.3 + rnd()); if (w > bw) { bw = w; best = [road, r]; } } return best; }
  function muster(share) { // fill a freshly loaded area
    for (let k = 0; k < 3; k++) { for (let i = count(me.urgent[k] * me.km2 * share); i > 0; i--) { const q = pickRoad(R => { const r = R.recs[rnd() * R.recs.length | 0]; return r.kind && r.kind < 4 ? r : null; }); if (q) { const c = urgentCar(q[1], q[1].start + rnd() * q[1].length, siren(k)); if (!roomy(q[1]) && !free(q[0].lanes[0], c.s, 11, 11)) continue; skip(q[0], c); q[0].rush.push(c); } }
      for (let i = count(me.onscene[k] * me.km2 * share); i > 0; i--) for (let tries = 5; tries--;) { const q = pickRoad(R => { const r = R.recs[rnd() * R.recs.length | 0]; return r.kind && r.kind < 3 && r.length > 25 ? r : null; }), o = q && spot(q[0], q[1], undefined, siren(k)); if (o) { o.flash = true; o.till = 1500 * rnd() + 60; q[0].dp.push(o); break; } } }
  }
  me.send = (road, r, type) => { const c = urgentCar(r, r.start + 2, type); skip(road, c); road.rush.push(c); return c; };
  function turnRush(road, c, arm) { const B = arm.road, m = arm.m; if (B === road) return false; const s = m.s + m.back + 1, r = piece(B, s); if (!r || !r.kind || r.kind === 4 || barred(B, s, false) || !roomy(r) && !free(B.lanes[0], s, 9, c.len + 4)) return false; const a = pose(road, c.s, c.lat, c.i); if (!a) return false; const x0 = a.x, y0 = a.y, z0 = a.z, h0 = a.h, b = pose(B, s, 0); if (!b) return false; const d = Math.atan2(Math.sin(b.h - h0), Math.cos(b.h - h0)); if (Math.abs(d) > 2.5) return false; const far = Math.hypot(b.x - x0, b.y - y0); c.turn = { x: x0, y: y0, z: z0, h: h0, u: 0, T: Math.max(1.6, far * 1.12 / 5.5) }; c.s = s; c.lat = gapLat(r, c.w); c.i = 0; c.m = 0; c.v = 5; c.past = null; c.park = null; skip(B, c); B.rush.push(c); return true; }
  function rush(road, t, h) {
    const A = road.rush, M = road.marks; for (let i = 0; i < A.length; i++) {
      const c = A[i]; if (c.done === t) continue; c.done = t; if (c.turn) { c.turn.u += h / c.turn.T; if (c.turn.u < 1) continue; c.turn = null; }
      const r = piece(road, c.s, c.i); if (!r || barred(road, c.s, false)) { A.splice(i--, 1); continue; } c.i = road.i; const open = roomy(r); let want = Math.min(17, r.v * 1.35 + 1.5), gap = 1e3, lv = 0, goal = gapLat(r, c.w);
      const ahead = o => { if (o === c || o.turn) return; const d = o.s - c.s, half = (o.len + c.len) / 2; if (d < half * .5 || d > 70 || Math.abs(o.lat - c.lat) > (o.w + c.w) / 2 - .08) return; const g = d - half - .4; if (g < gap) { gap = Math.max(.05, g); lv = o.v; } };
      for (const o of road.dp) { const d = o.s - c.s, half = (o.len + c.len) / 2; if (d > -half - 2 && d < half + 22 && !open) goal = Math.min(goal, o.pass - (c.w - 1.9) / 2); ahead(o); } for (let L = 0; L < road.lanes.length; L++) for (const o of road.lanes[L]) ahead(o); for (const o of A) ahead(o);
      for (let L = 0; L < road.bus.length; L++) for (const u of road.bus[L] || []) ahead({ s: u.s, v: u.v, lat: laneAt(r, L), len: BUS, w: 2.55 });
      if (r.lanes === 1 && open) { const p = pose(road, c.s, -1.2, c.i), q = p && me.locate(p.x, p.y, p.z, Math.atan2(-Math.sin(p.h), -Math.cos(p.h)), true); if (q && q.road !== road) q.road.onc = { s: q.s, till: t + .7 }; }
      // arriving: pull up beside the parked cars and stay, lights on
      if (c.left < 0 && !c.park && r.kind < 3 && t > (c.look || 0)) { c.look = t + 1; const o = spot(road, r, c.s + 26 + c.v * 2, c.type); if (o && o.s < r.start + r.length) c.park = o; } if (c.park) { const d = c.park.s - c.s; if (d < 20) goal = c.park.lat; if (d < gap) { gap = Math.max(.05, d); lv = 0; } if (d < 1.3 && c.v < .5 || d < -2) { const o = { ...c.park, s: c.s, lat: c.lat, k: c.k, flash: true, till: 240 - Math.log(1 - rnd()) * 900 }; o.pass = o.lat - o.w / 2 - 1.35; road.dp.push(o); A.splice(i--, 1); continue; } }
      if (c.m < M.length) { const m = M[c.m], dl = m.s - m.back - c.s - c.len / 2, q = nodes.get(m.node);
        if (dl < 62 + c.v * 2) { q.sir = m.g; q.sirTill = t + 1.4; q.narrow = !open; if (dl < 24 && !(m.off >= 0 ? isGreen(m.g, m.n, m.off, t) : m.n < 2)) want = Math.min(want, 5.2); }
        if (dl < 1.4 && c.at !== m) { const last = m.end === 2 || !!road.wet && (road.wet.B[c.m + 1] & 1) > 0; if (last || rnd() < .2) { const arms = q.arms.filter(a => a.m.end !== 2 && a.road !== road), o = rnd() * arms.length | 0; let any = false; for (let j = 0; j < arms.length; j++) if (turnRush(road, c, arms[(o + j) % arms.length])) { any = true; break; } if (any || last) { A.splice(i--, 1); continue; } } c.at = m; }
        if (dl < -1) c.m++; }
      const a = c.type === 12 ? 2.4 : c.type === 9 ? 1.7 : 1.2, dv = c.v - lv, ss = 1.4 + Math.max(0, c.v * .7 + c.v * dv / (2 * Math.sqrt(a * 3))), acc = a * (1 - (c.v / Math.max(want, .5)) ** 4 - (ss / Math.max(gap, .3)) ** 2), v = Math.max(0, c.v + Math.max(-7, acc) * h), move = Math.min((v + c.v) / 2 * h, Math.max(0, gap - .2)); c.v = move < (v + c.v) / 2 * h - 1e-6 ? move / h : v; c.s += move; c.left -= move; c.held = c.v < .3 ? c.held + h : 0; if (c.held > 90) { A.splice(i--, 1); continue; }
      const d = goal - c.lat, most = 1.8 * h, was = c.lat; c.lat += Math.abs(d) < most ? d : Math.sign(d) * most; c.yaw = c.v > .3 ? (c.yaw || 0) * .7 + .3 * Math.atan2(was - c.lat, Math.max(c.v * h, .12)) : (c.yaw || 0) * .9;
    }
  }
  function dispatch(h) { // new ones arrive at the edges of what's loaded
    for (let k = 0; k < 3; k++) if (rnd() < me.urgent[k] * me.km2 / Math.max(40, 1.25 * Math.sqrt(me.km2 / 3.1416) * 1000 / 9) * h) { const q = pickRoad(R => { const r = R.recs[0]; return r.kind && r.kind < 4 && !barred(R, r.start + 3, false) && (roomy(r) || free(R.lanes[0], r.start + 3, 6, 14)) ? r : null; }); if (q) me.send(q[0], q[1], siren(k)); }
  }
  const node = id => { let q = nodes.get(id); if (!q) nodes.set(id, q = { pre: -1, preTill: -1, g: -1, till: -1, since: 0, wait: -1, arms: [] }); return q; };
  const laneAt = (r, lane) => r.first + r.w * Math.min(lane, r.lanes - 1);
  // the piece of road under a distance, or null where nothing is loaded
  function piece(road, s, hint = 0) { const R = road.recs; let i = Math.min(hint, R.length - 1); while (i > 0 && s < R[i].start) i--; while (i < R.length - 1 && s >= R[i].start + R[i].length) i++; const r = R[i]; road.i = i; return s >= r.start - .5 && s <= r.start + r.length + .5 ? r : null; }
  // place and heading at distance s, set over to the right
  const P = { x: 0, y: 0, z: 0, h: 0, slope: 0 };
  function pose(road, s, lat, hint) {
    const r = piece(road, s, hint); if (!r) return null; const u = s - r.start, D = r.distances, p = r.points; let k = 1; while (k < D.length - 1 && D[k] <= u) k++;
    const j = k * 3, L = D[k] - D[k - 1] || 1, f = (u - D[k - 1]) / L, dx = (p[j] - p[j - 3]) / L, dy = (p[j + 1] - p[j - 2]) / L, dz = (p[j + 2] - p[j - 1]) / L;
    P.x = p[j - 3] + (p[j] - p[j - 3]) * f + dy * lat; P.y = p[j - 2] + (p[j + 1] - p[j - 2]) * f - dx * lat; P.z = p[j - 1] + (p[j + 2] - p[j - 1]) * f; P.h = Math.atan2(dy, dx); P.slope = dz; return P;
  }
  me.pose = pose;
  // ---- flooding. me.wet(x, y, z) gives metres of water over the road. Nothing drives onto a block with six inches or more on it, and nobody cycles onto one with any.
  me.wet = null; const DEEP = .15, block = (road, s) => { const M = road.marks; let i = 0; while (i < M.length && s > M[i].s) i++; return i; }, barred = (road, s, bike) => !!road.wet && (road.wet.B[block(road, s)] & (bike ? 2 : 1)) > 0;
  function soak(road) {
    road.wet = null; if (!me.wet) return; const M = road.marks, B = new Uint8Array(M.length + 1), S = [];
    for (const r of road.recs) { const D = r.distances, p = r.points; for (let k = 1; k < D.length; k++) { const j = k * 3, L = D[k] - D[k - 1], n = Math.max(1, Math.ceil(L / 6)); for (let q = 0; q <= n; q++) { const f = q / n, d = me.wet(p[j - 3] + (p[j] - p[j - 3]) * f, p[j - 2] + (p[j + 1] - p[j - 2]) * f, p[j - 1] + (p[j + 2] - p[j - 1]) * f); if (d < .03) continue; const s = r.start + D[k - 1] + L * f, bit = d >= DEEP ? 3 : 2, b = block(road, s); B[b] |= bit; if (b && s - M[b - 1].s < M[b - 1].back + 1) B[b - 1] |= bit; if (b < M.length && M[b].s - s < M[b].back + 1) B[b + 1] |= bit; S.push(s); } } }
    if (S.length) road.wet = { B, S: Float32Array.from(S).sort() };
  }
  const wading = (road, s) => { const S = road.wet.S; let a = 0, b = S.length; while (a < b) { const c = (a + b) >> 1; if (S[c] < s) a = c + 1; else b = c; } return a < S.length && S[a] - s < 5 || a > 0 && s - S[a - 1] < 5; };
  me.flood = () => { let n = 0; for (const road of roads.values()) { soak(road); if (!road.wet) continue; n++; road.lanes = road.lanes.map(A => A.filter(c => !barred(road, c.s, false))); road.bikes = road.bikes.filter(c => !barred(road, c.s, true)); road.dp = road.dp.filter(o => !barred(road, o.s, false)); road.want = null; } return n; };
  const make = (r, s, lane, v, bike, type = bike ? 2 : kindOf(r)) => { const taxi = !bike && rnd() < me.cab[r.boro === 1 ? 0 : 1]; if (taxi && type > 2 && type !== 3) type = 3; return { s, v, lane, lat: bike ? r.side : laneAt(r, lane), len: LONG[type], w: WIDE[type], type, paint: taxi && type !== 1 ? -1 : rnd() * colors | 0, k: rnd(), i: 0, m: 0, held: 0, turn: null, hide: false }; };
  const skip = (road, c) => { while (c.m < road.marks.length && c.s + c.len / 2 > road.marks[c.m].s - road.marks[c.m].back + 1) c.m++; };
  const insert = (arr, c) => { let i = arr.length; while (i > 0 && arr[i - 1].s < c.s) i--; arr.splice(i, 0, c); };
  const free = (arr, s, behind, ahead) => { for (const c of arr) if (c.s < s + ahead && c.s > s - behind - Math.max(0, c.v - 3) * 1.4) return false; return true; };
  // ---- double parking: a place beside the parked cars, clear of corners, with a way around it
  function spot(road, r, s = r.start + rnd() * r.length, type = TYPE[draw(me.mix.stopped, 'van')]) {
    const len = LONG[type], w = WIDE[type], edge = r.side + .38, one = r.lanes === 1; if (road.marks.some(m => Math.abs(m.s - s) < m.back + 9 + len / 2) || road.dp.some(o => Math.abs(o.s - s) < 26) || barred(road, s, false)) return null;
    const o = { s, v: 0, lane: r.lanes - 1, lat: Math.min(edge - w / 2 - .08, laneAt(r, 9) + 1.1), len, w, type, paint: rnd() * colors | 0, k: rnd(), i: 0, still: true, till: HOLD, r }; o.pass = o.lat - w / 2 - 1.35; if (one && r.first < 0 && r.w < 3) return null; return o;
  }
  // may a car swing out around a stopped vehicle? On a two-way street that means a gap in oncoming traffic.
  function clear(road, o, c, t) {
    if (o.far === undefined) { const p = pose(road, o.s, -1.2, 0), q = p && me.locate(p.x, p.y, p.z, Math.atan2(-Math.sin(p.h), -Math.cos(p.h)), true); o.far = q && q.road !== road ? { road: q.road, s: q.s } : null; }
    if (!o.far) return true; const B = o.far.road, S = o.far.s, room = o.len / 2 + 9; if (B.dp.some(q => Math.abs(q.s - S) < 32 && q.busy > t)) return false; const eager = c.held > 9;
    for (const q of B.lanes[0] || []) { const d = S - q.s; if (d > -room - q.len / 2 && d < (eager ? room + q.len / 2 + 3 + q.v * 1.6 : room + 16 + q.v * 5)) return false; } return !(B.bus[0] || []).some(q => S - q.s > -room - 7 && S - q.s < 70);
  }
  function kerb(road, t, h) { // some leave, others pull up
    for (let i = 0; i < road.dp.length; i++) { const o = road.dp[i]; o.till -= h; if (o.till > 0) continue; const A = road.lanes[o.lane]; if (!A || !free(A, o.s, 16, o.len / 2 + 5)) continue; road.dp.splice(i--, 1); const c = { ...o, still: false, flash: false, v: 0, held: 0, turn: null, hide: false, m: 0, i: 0 }; skip(road, c); insert(A, c); }
    for (const r of road.recs) if (r.dp && r.kind && r.kind < 3) { if (rnd() < r.dp * me.stop * r.length / 1000 / HOLD * h && !road.want) { const o = spot(road, r); if (o) road.want = { o, since: t }; } }
    if (road.want && t - road.want.since > 240) road.want = null;
  }
  function fill(road, r, rate, bikeRate) {
    if (r.dp && r.kind < 3 && r.kind) { let n = r.dp * me.stop * r.length / 1000; n = Math.floor(n) + (rnd() < n % 1 ? 1 : 0); while (n-- > 0) { const o = spot(road, r); if (o) { o.till = rnd() * HOLD * 2; road.dp.push(o); } } }
    if (r.kind) for (let L = 0; L < r.lanes; L++) {
      const q = r.flow * rate / 3600, dens = Math.min(1 / 9, q / (r.v * (road.marks.length ? .62 : .9))); if (dens < 1e-6) continue;
      for (let s = r.start - Math.log(1 - rnd()) / dens; s < r.start + r.length; s += 9 - Math.log(1 - rnd()) / dens) { if (road.marks.some(m => Math.abs(m.s - s) < m.back + 4) || !free(road.lanes[L], s, 9, 9) || road.dp.some(o => Math.abs(o.s - s) < 14) || barred(road, s, false)) continue; const c = make(r, s, L, r.v * .5); if (c.len > 8 && !free(road.lanes[L], s, 14, 14)) continue; skip(road, c); insert(road.lanes[L], c); }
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
      if (!road) roads.set(k, road = { id: k, lanes: [], bikes: [], bus: [], dp: [], rush: [], want: null, need: 0, clock: 0 });
      road.recs = R; road.marks = R.flatMap(r => r.marks).sort((a, b) => a.s - b.s); const n = Math.max(...R.map(r => r.lanes)); while (road.lanes.length < n) road.lanes.push([]);
      for (const A of [...road.lanes, road.bikes, road.rush]) for (const c of A) { c.i = 0; c.m = 0; c.past = null; skip(road, c); } road.want = null; road.busy = undefined; road.dp = road.dp.filter(o => { o.i = 0; o.far = undefined; return piece(road, o.s); });
      soak(road); for (const r of R) if (!old.has(r)) { fresh++; fill(road, r, rate, bikeRate); }
    }
    nodes.forEach(q => { q.arms.length = 0; }); for (const road of roads.values()) for (const m of road.marks) node(m.node).arms.push({ road, m });
    for (const [id, q] of nodes) if (!q.arms.length) nodes.delete(id); me.grid = null; me.list = [...roads.values()].filter(r => r.recs[0].kind); if (me.urgent && fresh) muster(fresh / Math.max(1, recs.length)); return fresh / Math.max(1, recs.length);
  };
  // may this vehicle enter the crossing? dl is metres from its nose to the stop line
  function may(m, q, t, dl, c) {
    if (q.sirTill > t) { if (q.sir !== m.g) return dl < -.5; if (q.narrow) return true; } // a siren is coming through: cross streets hold, and on a tight street cars ahead of it clear out
    if (m.off >= 0) return q.preTill > t ? q.pre === m.g : isGreen(m.g, m.n, m.off, t);
    if (m.n < 2) return true; if (dl > 16) return c.v < 5;
    if (q.preTill > t) return q.pre === m.g; if (q.g !== m.g && q.till > t) { q.wait = t; return false; }
    if (q.g !== m.g) { q.g = m.g; q.since = t; } else if (q.wait > q.since && t - q.since > 9 && q.wait > t - 3 && dl > 1) return false;
    q.till = Math.max(q.till, t + (dl + m.back * 2 + c.len) / Math.max(c.v, 3.2) + .3); return true;
  }
  // move a vehicle onto another street at the same corner
  function turnTo(road, c, arm) {
    const { road: B, m } = arm; if (B === road) return false; const s = m.s + m.back + 1, r = piece(B, s); if (!r || !r.kind || barred(B, s, false)) return false;
    if (me.walkers && c.held < 25) { const q = pose(B, m.s + m.back * .8, laneAt(r, 0), 0); if (q && me.walkers(q.x, q.y)) return false; } // let people finish crossing
    const a = pose(road, c.s, c.lat, c.i); if (!a) return false; const x0 = a.x, y0 = a.y, z0 = a.z, h0 = a.h, b = pose(B, s, 0); if (!b) return false;
    const d = Math.atan2(Math.sin(b.h - h0), Math.cos(b.h - h0)); if (Math.abs(d) > 2.5) return false; const lane = d < 0 ? r.lanes - 1 : 0, A = B.lanes[lane];
    if (!free(A, s, 11, c.len + 3) || (B.bus[lane] || []).some(u => Math.abs(u.s - s) < 22)) return false;
    const far = Math.hypot(b.x - x0, b.y - y0); c.turn = { x: x0, y: y0, z: z0, h: h0, u: 0, T: Math.max(1.4, far * 1.12 / 5) }; c.s = s; c.lane = lane; c.lat = laneAt(r, lane); c.i = 0; c.m = 0; c.v = 4; skip(B, c); insert(A, c); return true;
  }
  function hop(road, L, i, c, to, need) { // change lanes if there is room
    const A = road.lanes[to]; if (!A) return false; for (const o of A) { const g = Math.abs(o.s - c.s) - (o.len + c.len) / 2; if (g < need + (o.s < c.s ? Math.max(0, o.v - c.v) * 1.2 : 0)) return false; }
    if ((road.bus[to] || []).some(u => Math.abs(u.s - c.s) < 20)) return false; road.lanes[L].splice(i, 1); c.lane = to; insert(A, c); return true;
  }
  function drive(road, L, A, t, h, bike) {
    const M = road.marks, bus = bike ? null : road.bus[L];
    for (let i = 0; i < A.length; i++) {
      const c = A[i]; if (c.done === t) continue; c.done = t;
      if (c.turn) { c.turn.u += h / c.turn.T; if (c.turn.u < 1) { c.v = 4; continue; } c.turn = null; }
      const r = piece(road, c.s, c.i); if (!r) { A.splice(i--, 1); continue; } c.i = road.i;
      let gap = 1e3, lv = 0; if (i) { const o = A[i - 1]; gap = o.s - o.len / 2 - c.s - c.len / 2; lv = o.turn ? 0 : o.v; } let want = bike ? 4 + c.k : r.v * (.86 + .28 * c.k), push = false; c.hide = false; if (road.wet && wading(road, c.s)) want = Math.min(want, 3.6);
      if (bus && bus.length) for (const u of bus) { const d = u.s - c.s, half = (BUS + c.len) / 2; if (Math.abs(d) < half - .4) { c.hide = true; push = true; } else if (d > 0) { if (d - half < gap) { gap = d - half; lv = u.v; } if (d < 40) push = true; } else if (-d < half + 12) { push = true; want = Math.max(want, u.v + 3); } }
      let ease = null; if (road.dp.length) for (const o of road.dp) {
        const d = o.s - c.s, half = (o.len + c.len) / 2; if (d < -half - 2 || d > 60) { if (c.past === o) c.past = null; continue; }
        if (bike) { if (Math.abs(d) < half + 5 && Math.abs(o.lat - r.side) < o.w / 2 + .6) ease = o.lat - o.w / 2 - .6; continue; }
        if (o.lane !== L) continue; if (r.lanes > 1) { if (d > -half) { if (d < 42) push = true; if (d - half - .6 < gap) { gap = Math.max(d - half - .6, .1); lv = 0; } } continue; }
        const to = o.pass - (c.w - 1.9) / 2; if (c.past !== o && d < half + 11 && d > half * .5 && clear(road, o, c, t)) c.past = o;
        if (c.past === o) { ease = to; want = Math.min(want, 4.6); o.busy = t + 1; if (o.far) { const y = o.far.road; y.yield = { s: o.far.s - o.len / 2 - 8, till: t + 1 }; } if (d > half - .3 && c.lat - to > .5 && d - half - .5 < gap) { gap = Math.max(.42, d - half - .5); lv = 0; } }
        else if (d > 0 && d - half - 5 < gap) { gap = Math.max(d - half - 5, .1); lv = 0; c.held += h; }
      }
      if (!bike && road.yield && road.yield.till > t && !L) { const d = road.yield.s - c.s - c.len / 2; if (d > -1 && d < gap && c.v * c.v / 11 < d + 1) { gap = Math.max(d, .1); lv = 0; } }
      if (!bike && road.want && road.want.o.lane === L && !c.turn) { const o = road.want.o, d = o.s - c.s; if (!c.pull && !road.want.c && c.type === o.type && c.paint >= 0 && d > 12 && d < 60) { c.pull = o; road.want.c = c; }
        if (c.pull === o) { if (d < 18) ease = o.lat; const e = Math.max(d, .05); if (e < gap) { gap = e; lv = 0; } if (d < 1.2 && c.v < .4) { o.s = c.s; o.paint = c.paint; o.k = c.k; o.lat = c.lat; o.pass = o.lat - o.w / 2 - 1.35; o.till = HOLD * (.3 + 1.4 * rnd()); road.dp.push(o); road.want = null; A.splice(i--, 1); continue; } } } else if (c.pull) c.pull = null;
      if (!bike) { // a siren behind, or coming the other way: pull over
        for (const e of road.rush) if (!e.turn) { const d = c.s - e.s; if (d < -9 || d > 26 + e.v * 3.5) continue; if (roomy(r)) { ease = laneAt(r, L) + aside(r, L, c.w); if (d < 14 + e.v * 2.6 && L < 2) want = Math.min(want, .9); push = false; } else { want *= 1.2; if (r.lanes > 1 && !L && d > 0) push = true; } break; }
        if (road.onc && road.onc.till > t && r.lanes === 1) { const d = road.onc.s - c.s; if (d > -9 && d < 75) { ease = laneAt(r, 0) + aside(r, 0, c.w); if (d < 48) want = Math.min(want, .9); } }
      }
      if (push && r.lanes > 1 && hop(road, L, i, c, L ? L - 1 : 1, 1.6)) { i--; continue; }
      if (L >= r.lanes || (L && piece(road, c.s + 38, c.i)?.lanes <= L)) { const end = L >= r.lanes ? 0 : r.start + r.length - c.s - c.len / 2; if (hop(road, L, i, c, L - 1, 1.2)) { i--; continue; } if (end < gap) { gap = Math.max(end, .1); lv = 0; } }
      else if (!bike && r.lanes > 1 && gap < 14 && c.v < want * .7 && rnd() < h * .3) { const to = L + (rnd() < .5 ? -1 : 1); if (to >= 0 && to < r.lanes && !(road.bus[to] || []).length && hop(road, L, i, c, to, 9)) { i--; continue; } }
      let out = false;
      if (c.m < M.length) {
        const m = M[c.m], dl = m.s - m.back - c.s - c.len / 2, shut = !!road.wet && (road.wet.B[c.m + 1] & (bike ? 2 : 1)) > 0, last = m.end === 2 || shut;
        if (dl < 70) {
          const q = nodes.get(m.node), room = c.v * c.v / 9 < dl + .8, blocked = !last && i && gap - Math.max(0, dl) < m.back * 2 + 1.5 && lv < 1.5 && dl > -.5; let ok = !blocked && may(m, q, t, dl, c);
          if (ok && dl < 1.2 && !bike) {
            if (last) { out = true; const arms = q.arms.filter(a => a.m.end !== 2 && a.road !== road && a.road.lanes.length), o = c.k * 7 | 0; let any = false; for (let j = 0; j < arms.length; j++) { if (turnTo(road, c, arms[(o + j) % arms.length])) { any = true; break; } } if (any || !arms.length || c.held > (shut ? 14 : 45)) { A.splice(i--, 1); continue; } ok = false; }
            else { const taker = q.arms.find(a => a.m.end === 1 && a.road.need >= 1 && a.road !== road); if (taker && turnTo(road, c, taker)) { taker.road.need--; A.splice(i--, 1); continue; } }
          }
          if (!ok && (room || out)) { const g = Math.max(dl, .05); if (g < gap) { gap = g; lv = 0; } c.held += h; } else if (ok) c.held = 0;
        }
        if (dl < -1) { if (last && bike) { A.splice(i--, 1); continue; } c.m++; }
      }
      const s0 = bike ? 1.2 : 1.9, T = bike ? .8 : 1.15, a = bike ? 1 : c.type === 6 ? .7 : c.type === 1 || c.type === 8 ? 1 : 1.7, dv = c.v - lv, ss = s0 + Math.max(0, c.v * T + c.v * dv / (2 * Math.sqrt(a * 2.4))), acc = a * (1 - (c.v / want) ** 4 - (gap > 0 ? (ss / Math.max(gap, .3)) ** 2 : 9));
      const v = Math.max(0, c.v + Math.max(-7, acc) * h), move = Math.min((v + c.v) / 2 * h, Math.max(0, gap - .4)); c.v = move < (v + c.v) / 2 * h - 1e-6 ? move / h : v; c.s += move;
      const goal = ease !== null ? ease : bike ? r.side : laneAt(r, L), d = goal - c.lat, most = 1.3 * h; const was = c.lat; c.lat += Math.abs(d) < most ? d : Math.sign(d) * most; c.yaw = c.v > .3 ? (c.yaw || 0) * .7 + .3 * Math.atan2(was - c.lat, Math.max(c.v * h, .12)) : (c.yaw || 0) * .9;
    }
    // a vehicle passed by a neighbour changing lanes can be out of order for a moment
    for (let i = 1; i < A.length; i++) for (let j = i; j && A[j].s > A[j - 1].s; j--) { const o = A[j]; A[j] = A[j - 1]; A[j - 1] = o; }
  }
  function enter(road, t, h, rate, bikeRate) {
    let prevEnd = -1e9; for (const r of road.recs) {
      if (r.start - prevEnd > 1) { // the start of a stretch: the true start of a street, or the edge of what is loaded
        const m = road.marks.find(q => q.end === 1 && q.s >= r.start - 1), truth = r.start < 1 && m, s = truth ? m.s + m.back + 1 : r.start + 3;
        if (r.kind && !barred(road, s, false)) {
          road.need = Math.min(4, road.need + r.flow * r.lanes * rate / 3600 * h); const others = truth && nodes.get(m.node)?.arms.some(a => a.road !== road && a.m.end !== 1);
          if (road.need >= (others ? 3 : 1)) { const L = rnd() * r.lanes | 0; if (free(road.lanes[L], s, 6, 10) && !(road.bus[L] || []).some(u => Math.abs(u.s - s) < 18)) { const c = make(r, s, L, others ? 2 : r.v * .7); skip(road, c); insert(road.lanes[L], c); road.need--; } }
        }
        if (r.bike && !barred(road, s, true)) { const p = (r.bike === 2 ? 86 : 12) * bikeRate / 3600 * h; if (rnd() < p && free(road.bikes, s, 2, 3)) { const c = make(r, s, 0, 4, true); skip(road, c); insert(road.bikes, c); } }
      }
      prevEnd = r.start + r.length;
    }
  }
  function tick(t, h, rate, bikeRate) {
    if (me.urgent) dispatch(h);
    for (const road of roads.values()) { // a bus near a crossing gets the green: its own path comes from the MTA and won't wait for a simulated light
      for (let L = 0; L < road.bus.length; L++) for (const u of road.bus[L] || []) for (const m of road.marks) { const d = m.s - m.back - u.s - BUS / 2; if (d < 55 && u.s - BUS / 2 < m.s + m.back) { const q = nodes.get(m.node); if (q.preTill <= t || q.pre === m.g) { q.pre = m.g; q.preTill = t + 1.2; } break; } }
      if (road.rush.length) rush(road, t, h); enter(road, t, h, rate, bikeRate); if (road.dp.length || road.want || me.stop && (road.busy ??= road.recs.some(r => r.dp))) kerb(road, t, h);
    }
    for (const road of roads.values()) { for (let L = road.lanes.length - 1; L >= 0; L--) if (road.lanes[L].length) drive(road, L, road.lanes[L], t, h, false); if (road.bikes.length) drive(road, 0, road.bikes, t, h, true); }
  }
  me.jump = (t, rate, bikeRate, warm = 40) => { for (let i = warm; i > 0; i--) tick(t - i * .8, .8, rate, bikeRate); me.time = t; };
  me.reset = () => { me.list = []; roads.clear(); nodes.clear(); me.time = null; };
  // bring everything up to t. Returns false when the clock leapt and the streets should be filled afresh.
  me.step = (t, rate, bikeRate) => {
    if (me.time === null) { me.time = t; return true; } let d = t - me.time; if (d < -43200) d += 86400; if (d < 0 || d > 45) return false; if (!d) return true;
    const n = Math.min(9, Math.max(1, Math.ceil(d / .45))), h = Math.min(.5, d / n); for (let i = 1; i <= n; i++) tick(t - (n - i) * d / n, h, rate, bikeRate); me.time = t; me.ran += n; return true;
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
  me.buses = list => { for (const road of roads.values()) road.bus.length = 0; for (const u of list) { const a = u.road.bus[u.lane] || (u.road.bus[u.lane] = []); a.push(u); } };
  // every vehicle, with its place
  const V = { x: 0, y: 0, z: 0, h: 0, slope: 0, c: null, r: null };
  me.each = (test, f) => {
    me.n = me.hidden = 0; for (const road of roads.values()) { if (test && !test(road)) continue; for (const A of [...road.lanes, road.bikes, road.dp, road.rush]) for (const c of A) {
      me.n++; if (c.hide) { me.hidden++; continue; } const p = pose(road, c.s, c.lat, c.i); if (!p) continue; V.x = p.x; V.y = p.y; V.z = p.z; V.h = p.h; V.slope = p.slope; V.c = c; V.road = road; if (road.recs[road.i].kind === 4) continue; if (c.yaw && !c.turn && !c.still) V.h += Math.max(-.4, Math.min(.4, c.yaw));
      if (c.turn) { const T = c.turn, u = T.u, w = 1 - u, d = Math.atan2(Math.sin(p.h - T.h), Math.cos(p.h - T.h)), k = Math.hypot(p.x - T.x, p.y - T.y) * .4, ax = T.x + Math.cos(T.h) * k, ay = T.y + Math.sin(T.h) * k, bx = p.x - Math.cos(p.h) * k, by = p.y - Math.sin(p.h) * k, e = [w * w * w, 3 * w * w * u, 3 * w * u * u, u * u * u];
        V.x = e[0] * T.x + e[1] * ax + e[2] * bx + e[3] * p.x; V.y = e[0] * T.y + e[1] * ay + e[2] * by + e[3] * p.y; V.z = T.z * w + p.z * u; V.h = T.h + d * (u * u * (3 - 2 * u)); V.slope = 0; }
      if (c.type === 6) { const m = Math.hypot(V.x - (c.px ?? 1e9), V.y - c.py); c.th = m > 25 || c.th === undefined ? V.h : c.th + Math.sin(V.h - c.th) * m / 9; c.px = V.x; c.py = V.y; V.th = c.th; } // the trailer follows the cab around a corner
      f(V); } }
  };
  return me;
}
