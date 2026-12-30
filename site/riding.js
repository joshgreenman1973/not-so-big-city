// Who is on a subway train and who is waiting for it. Everything here follows from the clock, so the same minute always looks the same.
// A trip is a list of stops with the times the train gets in and pulls out. The riders are invented; how many get on at each stop comes from the MTA's hourly station counts.
import { glide } from './move.js';
export const RIDE = 25 * 60, STAND = 25; // assumed length of an average trip, and the longest a train stands at a platform, in seconds
const hash = (a, b = 0, c = 0) => { let h = Math.imul(a + 0x9e3779b9 | 0, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15 | 0, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1 | 0, 0x27d4eb2f); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
export { hash };
// kinds of car: length, width, doors on each side, and the colors of the seats
export const CARS = { r62: { L: 15.6, W: 2.68, doors: 3, seat: [[.80, .30, .16], [.84, .42, .20]] }, r142: { L: 15.6, W: 2.68, doors: 3, seat: [[.36, .52, .70], [.42, .58, .76]] }, r68: { L: 22.9, W: 3.05, doors: 4, seat: [[.86, .48, .16], [.90, .68, .26]] }, r160: { L: 18.3, W: 3.05, doors: 4, seat: [[.30, .47, .68], [.36, .53, .74]] }, r211: { L: 18.3, W: 3.05, doors: 4, seat: [[.16, .32, .62], [.92, .72, .18]] } };
export const DOOR = 1.27, SEAT = .46;
export const doorsOf = c => Array.from({ length: c.doors }, (_, i) => (i - (c.doors - 1) / 2) * (c.L - .5) / c.doors * (c.doors === 3 ? 1.0 : .985));
// every place to sit or stand in a car: { x, y, h, sit, door }
export function places(c) {
  const X = doorsOf(c), end = (c.L - .5) / 2 - .35, w = c.W / 2 - .12, P = [], runs = []; let a = -end; for (const x of [...X, null]) { const b = x === null ? end : x - DOOR / 2 - .16; if (b - a > SEAT) runs.push([a, b]); if (x !== null) a = x + DOOR / 2 + .16; }
  const near = x => X.reduce((b, d, i) => Math.abs(d - x) < Math.abs(X[b] - x) ? i : b, 0); c.runs = runs;
  for (const s of [-1, 1]) for (const [a, b] of runs) { const n = Math.floor((b - a) / SEAT), o = (a + b) / 2 - (n - 1) * SEAT / 2; for (let i = 0; i < n; i++) { const x = o + i * SEAT; P.push({ x, y: s * (w - .27), h: -s * Math.PI / 2, sit: true, door: near(x) }); } }
  X.forEach((x, i) => { for (const [dx, s] of [[-.46, 1], [.46, 1]]) P.push({ x: x + dx, y: s * (w - .3), h: -s * Math.PI / 2, lean: true, door: i }); });
  for (const [a, b] of runs) for (let x = a + .5; x < b - .3; x += .95) for (const s of [-1, 1]) P.push({ x: x + s * .2, y: s * .43, h: s * Math.PI / 2, hold: true, door: near(x) });
  return P;
}
// a trip out of the timetable
export function planned(s, q, off) {
  const p = s.tp[q], a = s.po[p], n = s.pn[p], du = s.td[q], t0 = s.ts[q] - off, arr = [], dep = []; for (let i = 0; i < n; i++) { const A = t0 + s.pa[a + i] * du, B = t0 + s.pb[a + i] * du; if (!i) { arr.push(t0 - STAND); dep.push(t0); } else if (i === n - 1) { arr.push(A); dep.push(A + STAND); } else { const T = (s.pa[a + i + 1] - s.pb[a + i]) * du; arr.push(A); dep.push(B + (B - A < 5 ? Math.min(STAND, T * .3) : 0)); } }
  return trip(s, p, s.pr[p], arr, dep, q * 2 + (off ? 1 : 0), s.heads[s.ph[p]]);
}
// one from the live reports, whose times are moved onto the page's clock. Stops the train has already left are filled in from the timetable
export function reported(b, shift) {
  const s = b.s, p = b.p, a = s.po[p], n = s.pn[p], q = s.to[p], run = s.td[q] || 3000, arr = Array(n), dep = Array(n), K = b.ks; if (!K?.length) return null;
  for (const k of K) { const [A, D] = b.k.get(k); arr[k] = A + shift; dep[k] = Math.max(D, A + 20) + shift; }
  for (let i = K[0] - 1; i >= 0; i--) { arr[i] = arr[i + 1] - Math.max(25, (s.pa[a + i + 1] - s.pa[a + i]) * run); dep[i] = Math.min(arr[i] + 20, arr[i + 1] - 12); }
  for (let i = 0; i < n; i++) if (arr[i] === undefined) { arr[i] = arr[i - 1] + Math.max(25, (s.pa[a + i] - s.pa[a + i - 1]) * run); dep[i] = arr[i] + 20; }
  for (let i = 0; i + 1 < n; i++) dep[i] = Math.max(arr[i] + 4, Math.min(dep[i], arr[i + 1] - 12)); let seed = 7; for (const c of b.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619); return trip(s, p, b.r, arr, dep, seed >>> 1, b.to);
}
function trip(s, p, r, arr, dep, seed, to) {
  const a = s.po[p], n = s.pn[p], D = Array.from({ length: n }, (_, i) => s.pd[a + i]), ids = Array.from({ length: n }, (_, i) => s.h.stops[s.ps[a + i]]), t = { s, p, r, n, arr, dep, D, ids, seed, to, path: s.pp[p], sims: new Map() };
  // how far along it is at T, the stop it's at or last left, and the seconds since it got there
  t.at = T => { let k = 0; while (k < n - 1 && arr[k + 1] <= T) k++; if (T <= dep[k] || k === n - 1) { const go = Math.max(0, T - dep[k]); return { d: D[k] + (k === n - 1 ? .5 * go * go : 0), k, in: true, t: T - arr[k], w: dep[k] - arr[k], v: 0, over: T > dep[n - 1] }; } const L = D[k + 1] - D[k], R = arr[k + 1] - dep[k], u = T - dep[k]; return { d: D[k] + glide(u, R, L), v: Math.max(0, glide(u + .5, R, L) - glide(u - .5, R, L)), k, in: false, t: T - arr[k], w: dep[k] - arr[k] }; };
  return t;
}
export function crowds(sub, data) {
  const me = {}, s = sub, N = s.pn.length, stopsAt = new Map(); // station complex -> [pattern, place in it]
  for (let p = 0; p < N; p++) for (let i = 0; i < s.pn[p]; i++) { const c = data.at[s.h.stops[s.ps[s.po[p] + i]]]; if (c) (stopsAt.get(c) || stopsAt.set(c, []).get(c)).push([p, i]); }
  const cars = r => { const R = s.h.routes[r]; return /^(B|D|N|Q|W|FS)$/.test(R[0]) && R[4] < 20 ? Math.round(R[3] * .8) : R[3]; }, hour = T => Math.floor((T / 3600 % 24 + 24) % 24), memo = new Map(); me.cars = cars;
  // trains an hour stopping at a station, all lines and both directions
  me.trains = (c, h, day) => { const k = c + '|' + day; let H = memo.get(k); if (!H) { H = new Float32Array(24); for (const [p, i] of stopsAt.get(c) || []) if (i < s.pn[p] - 1) for (let q = s.to[p]; q < s.to[p + 1]; q++) if (s.tk[q] === day) H[hour(s.ts[q] + s.pa[s.po[p] + i] * s.td[q])]++; memo.set(k, H); } return H[h]; };
  // riders in an average car: everyone who has come in within the last 25 minutes, over the cars then running
  const load = [null, null, null]; me.load = (h, day) => { if (!load[day]) { const C = new Float32Array(24); for (let q = 0; q < s.ts.length; q++) { if (s.tk[q] !== day) continue; const n = cars(s.pr[s.tp[q]]); for (let t = s.ts[q] + 300; t < s.ts[q] + s.td[q]; t += 600) C[hour(t)] += n / 6; } load[day] = data.city[day].map((v, i) => v * RIDE / 3600 / Math.max(1, C[i])); } return load[day][h]; };
  me.entries = (id, h, day) => data.n[data.at[id]]?.[day]?.[h] ?? 0;
  me.boarding = (id, T, day) => { const h = hour(T), n = me.trains(data.at[id], h, day); return n ? me.entries(id, h, day) / Math.max(1, n) : 0; }; // people getting on each train here
  // one car's riders over the whole trip: on[k] holds those aboard after stop k
  me.car = (t, c, day, who) => {
    const key = c + '|' + day + '|' + (who ? who.i + '.' + who.j : ''); let S = t.sims.get(key); if (S) return S; const nc = cars(t.r), type = CARS[me.type(t.r)], P = type.places ||= places(type), seed = Math.imul(t.seed + 1, 131) + c; S = { P, on: [], get: [], off: [] }; let L = []; let id = 0; const wt = .75 + .5 * hash(seed, 5), kept = who ? P.findIndex(q => q.sit && q.y < 0 && q.x > -.5) : -1;
    for (let k = 0; k < t.n; k++) {
      const h = hour(t.arr[k]), last = k === t.n - 1, ends = Math.min(1, .25 + 3.2 * Math.min(k + .5, t.n - 1 - k) / t.n), want = Math.min(P.length * .92, me.load(h, day) * wt * ends * 1.12), f = me.boarding(t.ids[k], t.arr[k], day) / nc * wt, b = last ? 0 : Math.min(Math.floor(f + hash(seed, k, 3)), 16), out = last ? L.length : Math.min(L.length, Math.max(0, Math.round(L.length + b - want + hash(seed, k, 9) - .5), Math.floor(L.length * .05 + hash(seed, k, 4))));
      const pick = L.filter(r => !r.who).sort((x, y) => (x.b > k - 2) - (y.b > k - 2) || hash(x.id, k) - hash(y.id, k)).slice(0, out), gone = L.filter(r => pick.includes(r) || r.who && r.who.j === k || last); for (const r of gone) r.a = k; L = L.filter(r => !gone.includes(r));
      const taken = new Set(L.map(r => r.at)), open = P.map((q, i) => i).filter(i => !taken.has(i) && !(i === kept && k < who.j)), add = []; if (who && who.i === k) add.push({ id: 1e6 + who.k * 1e6 | 0, at: kept, b: k, who });
      for (let i = 0; i < b && open.length && L.length + add.length < P.length * .92; i++) { const z = Math.imul(seed, 977) + id++ | 0, stand = hash(z, 1) < .16; let best = 0, bs = -1e9; const drv = Math.floor(hash(z, 2) * type.doors); open.forEach((o, j) => { const q = P[o], v = (q.sit === !stand || !q.sit && stand ? 2 : 0) - Math.abs(q.door - drv) * .5 + hash(z, o) - (taken.has(o - 1) || taken.has(o + 1) ? .5 : 0); if (v > bs) { bs = v; best = j; } }); const o = open.splice(best, 1)[0]; taken.add(o); add.push({ id: z, at: o, b: k }); }
      L.push(...add); S.on.push(L.slice()); S.get.push(add); S.off.push(gone);
    } for (const L of [...S.get]) for (const r of L) r.a ??= t.n - 1; t.sims.set(key, S); return S;
  };
  me.type = r => { const n = s.h.routes[r][0]; return me.kinds?.[n] || 'r160'; };
  // every train due at one platform: a station and the way it's facing
  const boards = new Map(); me.due = (ids, dir, way, T, day, yest) => {
    const key = [ids.join('.'), dir, day].join(); let L = boards.get(key); if (!L) { L = []; for (let p = 0; p < N; p++) for (let i = 0; i < s.pn[p]; i++) { if (!ids.includes(s.h.stops[s.ps[s.po[p] + i]]) || i === s.pn[p] - 1 && s.pn[p] > 1 || way(p, i) !== dir) continue; for (let q = s.to[p]; q < s.to[p + 1]; q++) { const a = s.ts[q] + s.pa[s.po[p] + i] * s.td[q]; if (s.tk[q] === day && a < 86400 + 7200) L.push([a, q, 0, i]); if (s.tk[q] === yest && a >= 86400) L.push([a - 86400, q, 86400, i]); } } L.sort((x, y) => x[0] - y[0]); boards.set(key, L); if (boards.size > 24) boards.delete(boards.keys().next().value); } return L; };
  return me;
}
