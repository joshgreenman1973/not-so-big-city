// Delivery riders: e-bikes and mopeds carrying food from real restaurants to homes nearby, then heading back for more.
// The city says how many deliveries there are and how that changes by hour. Every rider and every trip here is made up.
// No drawing, so bake/ridercheck.mjs can test it on its own.
import { KIND, place, isOpen } from './hours.js';
const REACH = 1000, NEAR = 800, PI = Math.PI, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const LOOP = 690; // seconds from one pickup to the next, on average, measured by the test
export function riders(F, { most = 260, seed = 11 } = {}) {
  let rs = seed; const rnd = () => { rs = Math.imul(rs ^ rs >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; let t = rs ^ rs >>> 13; t = Math.imul(t, 0x297a2d39); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
  const me = { info: null, halts: [], n: 0, want: 0, done: 0, lost: 0, loops: 0, looped: 0, on: true }, blocks = new Map(); let version = 0, open = [], total = 0, share = 0, stamp = '', cx = 0, cy = 0, min = 0, day = 0, fill = false, eye = null;
  // one block's doors, sorted along each street
  function unpack(d) {
    const by = new Map(), at = k => { let q = by.get(k); if (!q) by.set(k, q = { eats: [], homes: [] }); return q; };
    for (let i = 0, j = 0; i < d.e.length; i += 4, j++) { const kind = KIND[d.e[i + 3]]; at(d.e[i]).eats.push({ s: d.e[i + 1] / 10, lat: d.e[i + 2] / 10, w: me.info.part[d.e[i + 3]] || 0, name: d.n[j], hours: place(d.b[j], d.n[j], kind, d.t[j] || null) }); }
    for (let i = 0; i < d.h.length; i += 4) at(d.h[i]).homes.push({ s: d.h[i + 1] / 10, lat: d.h[i + 2] / 10, w: d.h[i + 3] });
    return by;
  }
  me.block = (k, d) => { if (blocks.has(k)) return; blocks.set(k, unpack(d)); version++; fill = true; };
  me.keep = keys => { for (const k of blocks.keys()) if (!keys.includes(k)) { blocks.delete(k); version++; } };
  const doors = road => { if (road.doors?.v === version && road.doors.recs === road.recs) return road.doors; const q = road.doors = { v: version, recs: road.recs, eats: [], homes: [] }; for (const b of blocks.values()) { const a = b.get(road.id); if (a) for (const k of ['eats', 'homes']) for (const o of a[k]) if (F.piece(road, o.s)) q[k].push(o); } return q; };
  const fine = o => isOpen(o.hours, min, day);
  // Where can a rider get to from here, keeping to one-way streets and off flooded ones? A shortest-path search, corner by corner.
  function reach(road, s, what) {
    const heap = [], seen = new Set(), found = []; const push = q => { let i = heap.length; heap.push(q); while (i) { const p = i - 1 >> 1; if (heap[p].d <= q.d) break; heap[i] = heap[p]; i = p; } heap[i] = q; };
    const pop = () => { const a = heap[0], q = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].d < heap[c].d) c++; if (heap[c].d >= q.d) break; heap[i] = heap[c]; i = c; } heap[i] = q; } return a; };
    push({ d: 0, road, s, from: null, leg: null });
    while (heap.length) {
      const q = pop(), R = q.road, M = R.marks; let k = 0; while (k < M.length && M[k].s - M[k].back <= q.s) k++; const id = R.id + '@' + k; if (seen.has(id)) continue; seen.add(id); if (F.barred(R, q.s + .5, true)) continue;
      const m = M[k], end = m ? m.s - m.back : 1e9; for (const o of doors(R)[what]) if (o.s > q.s + 6 && o.s < end && (what === 'homes' || o.w && fine(o))) found.push({ o, d: q.d + o.s - q.s, q });
      if (!m) continue; const D = q.d + m.s - q.s; if (D > REACH || !F.piece(R, m.s)) continue;
      if (m.end !== 2 && F.piece(R, m.s + m.back + 2)) push({ d: D, road: R, s: m.s + m.back + .1, from: q, leg: null });
      for (const arm of F.nodes.get(m.node)?.arms || []) { if (arm.road === R || arm.m.end === 2) continue; const at = arm.m.s + arm.m.back + 1, p = F.piece(arm.road, at); if (!p || p.kind !== 1 && p.kind !== 2) continue; const t = F.swing(R, m, arm); if (t === null || Math.abs(t) > 2.4) continue; push({ d: D + arm.m.back + (t > .5 ? 25 : 0), road: arm.road, s: at, from: q, leg: { node: m.node, s: m.s, to: arm.road.id, at } }); }
    }
    return found;
  }
  function choose(road, s, what) {
    const A = reach(road, s, what); let t = 0; for (const a of A) t += a.w = a.o.w * (a.d < 60 ? .2 : a.d < NEAR ? 1 : Math.max(0, (REACH + 60 - a.d) / (REACH + 60 - NEAR))); if (!t) return null; let u = rnd() * t, a = A[0]; for (const q of A) if ((u -= q.w) < 0) { a = q; break; }
    const legs = [], runs = [{ road: a.q.road, a: a.q.s, b: a.o.s }]; for (let q = a.q; q; q = q.from) { if (q.leg) { legs.unshift(q.leg); runs.unshift({ road: q.from.road, a: q.from.s, b: q.leg.s }); } else if (q.from) runs[0].a = q.from.s; } return { legs, runs, o: a.o, d: a.d };
  }
  const make = o => { const moped = rnd() < me.info.moped; return { type: moped ? 14 : 13, len: moped ? 1.9 : 1.85, w: .7, k: rnd(), fast: moped ? 6.2 + rnd() * 1.6 : 5.3 + rnd() * 1.3, box: rnd() * 6 | 0, s: 0, v: 0, lat: 0, lane: 0, i: 0, m: 0, l: 0, held: 0, plan: null, load: false, home: o, born: me.time }; };
  const near = c => c.x === undefined || Math.hypot(c.x - cx, c.y - cy) < NEAR + 150;
  // the spot on the sidewalk's edge, with the bike's nose toward the building
  function kerb(road, o) { const p = F.pose(road, o.s, o.lat, 0); return p && { x: p.x, y: p.y, z: p.z, h: wrap(p.h - Math.sign(o.lat) * PI / 2) }; }
  function rest(c, road, o, till) { const p = kerb(road, o); if (!p) return false; Object.assign(c, { x: p.x, y: p.y, off: true }); me.halts.push({ c, road, o, ph: 'stay', till, ...p }); return true; }
  // pulling in: off the street, between the parked cars, up to the door
  F.arrive = (road, c) => { const o = c.trip.o, p = F.pose(road, c.s, c.lat, c.i); if (!p) return; const a = { x: p.x, y: p.y, z: p.z, h: p.h }, b = kerb(road, o); if (!b) return; me.halts.push({ c, road, o, ph: 'in', u: 0, T: Math.hypot(a.x - b.x, a.y - b.y) / 1.7 + .8, a, b, ...a }); c.v = 0; };
  F.lose = () => { me.lost++; };
  const stay = o => o.name ? 90 + 300 * rnd() * (.4 + .6 * rnd()) : 45 + 80 * rnd(); // at the counter; at the door
  const pop = (h, i) => { me.halts.splice(i, 1); };
  me.tick = (t, h) => {
    me.time = t; for (let i = me.halts.length - 1; i >= 0; i--) {
      const q = me.halts[i], c = q.c; if (F.roads.get(q.road.id) !== q.road || !F.piece(q.road, q.o.s) || F.barred(q.road, q.o.s, true)) { pop(q, i); continue; }
      if (q.ph === 'in') { q.u += h / q.T; if (q.u < 1) continue; Object.assign(q, q.b, { ph: 'stay', till: stay(q.o) }); c.off = true; if (q.o.name) { if (c.since) { me.looped += t - c.since; me.loops++; } c.since = t; } else me.done++; continue; }
      if (q.ph === 'stay') { q.till -= h; if (q.till > 0) continue; const from = !!q.o.name; if (from && (me.n > me.want * 1.08 + 1 || !near(c)) || !me.on) { pop(q, i); me.n--; continue; }
        const go = choose(q.road, q.o.s + 2, from ? 'homes' : 'eats'); if (!go) { if (from && fine(q.o) && (q.tries = (q.tries || 0) + 1) < 3) q.till = 30; else pop(q, i); continue; }
        c.trip = { legs: go.legs, n: 0, s: go.o.s, o: go.o, d: go.d, out: from }; if (from) { c.home = q.o; } c.load = from; c.off = false; q.ph = 'out'; q.u = 0; q.T = 0; continue; }
      if (!q.T) { // look before pulling out
        const s = Math.min(q.o.s + 3.5, (c.trip.legs.length ? c.trip.legs[0].s : c.trip.s) - 1), r = F.piece(q.road, s); if (!r) { pop(q, i); continue; } if (!F.free(q.road.riders, s, 5, 3) || !F.free(q.road.bikes, s, 5, 2)) continue;
        const p = F.pose(q.road, s, r.side, 0); q.a = { x: q.x, y: q.y, z: q.z, h: wrap(q.h + PI) }; q.b = { x: p.x, y: p.y, z: p.z, h: p.h }; q.s = s; q.T = Math.hypot(q.a.x - p.x, q.a.y - p.y) / 1.7 + .9; }
      q.u += h / q.T; if (q.u < 1) continue; if (!F.free(q.road.riders, q.s, 2, 2)) { q.u = 1; continue; } const r = F.piece(q.road, q.s); pop(q, i); if (r) { c.s = q.s; c.lat = r.side; c.i = c.m = 0; c.v = 1.6; c.held = 0; F.join(q.road, c); }
    }
  };
  // how many should be out now, from the city's count of deliveries and this area's part of the city's restaurants
  me.plan = (x, y, m, d, seconds, profile) => { cx = x; cy = y; min = m; day = d; if (!me.info) return; const key = [Math.round(x / 60), Math.round(y / 60), Math.floor(m / 15), d, version, F.roads.size].join(); if (key !== stamp) { stamp = key; open = []; total = share = 0; for (const road of F.roads.values()) for (const o of doors(road).eats) { const p = F.pose(road, o.s, o.lat, 0); if (!p || Math.hypot(p.x - cx, p.y - cy) > NEAR) continue; share += o.w; if (o.w && fine(o)) open.push({ road, o, t: total += o.w }); } }
    me.rate = me.info.weekly / 7 * me.info.bike * profile(me.info.hours, seconds) * share / me.info.weight; me.want = me.on && total ? Math.min(most, me.rate * LOOP / 3600) : 0; };
  const pick = () => { const u = rnd() * total; let a = 0, b = open.length - 1; while (a < b) { const k = a + b >> 1; if (open[k].t < u) a = k + 1; else b = k; } return open[a]; };
  // Bring the number up. When the streets have just been filled, riders start partway through a trip; later on they turn up at a restaurant.
  me.fill = (ms, look) => {
    let n = 0; for (const road of F.roads.values()) for (const c of road.riders) if (near(c)) n++; for (const q of me.halts) if (near(q.c)) n++; me.n = n; if (fill && me.want && n >= me.want - 1) fill = false; if (!open.length || n >= me.want) return; const t0 = performance.now(); let tries = 0;
    while (me.n < me.want && performance.now() - t0 < ms && tries++ < 60) {
      const at = pick(), c = make(at.o), way = me.halts.length > .44 * me.n + 1 ? .46 + .54 * rnd() : rnd(); if (F.roads.get(at.road.id) !== at.road) return; if (!fill) { if (rnd() < .06 && rest(c, at.road, at.o, 5 + rnd() * 120)) { me.n++; } return; }
      if (way < .34) { if (rest(c, at.road, at.o, rnd() * 260)) me.n++; continue; }
      let go = choose(at.road, at.o.s + 2, 'homes'), last = go?.runs.at(-1); if (!go) continue; if (way > .45) { if (way > .74) { const back = choose(last.road, go.o.s + 2, 'eats'); if (!back) continue; go = { ...back, back: true }; } } else { if (rest(c, last.road, go.o, rnd() * 90)) me.n++; continue; }
      let u = rnd() * go.runs.reduce((a, r) => a + Math.max(0, r.b - r.a), 0), i = 0; while (i < go.runs.length - 1 && u > go.runs[i].b - go.runs[i].a) u -= Math.max(0, go.runs[i++].b - go.runs[i].a); const R = go.runs[i], s = Math.min(R.a + u, R.b - 5), r = s > R.a && F.piece(R.road, s); if (!r || !F.free(R.road.riders, s, 4, 4) || F.barred(R.road, s, true) || R.road.marks.some(m => Math.abs(m.s - s) < m.back + 3)) continue; const p = F.pose(R.road, s, r.side, 0); if (look && look(p.x, p.y)) continue;
      Object.assign(c, { s, lat: r.side, v: 3.5, x: p.x, y: p.y, load: !go.back, trip: { legs: go.legs, n: i, s: go.o.s, o: go.o, d: go.d, out: !go.back } }); F.join(R.road, c); me.n++;
    }
  };
  me.reset = () => { me.halts.length = 0; fill = true; stamp = ''; };
  me.again = () => { fill = true; };
  me.flood = () => { me.halts = me.halts.filter(q => !F.barred(q.road, q.o.s, true)); };
  // everyone who is off the road: pulling in, parked at a door or pulling out
  const V = { x: 0, y: 0, z: 0, h: 0, slope: 0, c: null };
  me.each = f => { for (const q of me.halts) { V.c = q.c; V.x = q.x; V.y = q.y; V.z = q.z; V.h = q.h;
    if (q.ph !== 'stay' && q.T) { const { a, b } = q, u = Math.min(1, q.u), w = 1 - u, k = Math.hypot(a.x - b.x, a.y - b.y) * .45, ax = a.x + Math.cos(a.h) * k, ay = a.y + Math.sin(a.h) * k, bx = b.x - Math.cos(b.h) * k, by = b.y - Math.sin(b.h) * k, e = [w * w * w, 3 * w * w * u, 3 * w * u * u, u * u * u]; V.x = e[0] * a.x + e[1] * ax + e[2] * bx + e[3] * b.x; V.y = e[0] * a.y + e[1] * ay + e[2] * by + e[3] * b.y; V.z = a.z * w + b.z * u; const tx = w * w * (ax - a.x) + 2 * w * u * (bx - ax) + u * u * (b.x - bx), ty = w * w * (ay - a.y) + 2 * w * u * (by - ay) + u * u * (b.y - by); V.h = Math.atan2(ty, tx); }
    q.c.x = V.x; q.c.y = V.y; f(V); } };
  return me;
}
