// Fifty invented New Yorkers and their day: when each trip starts, how long they wait at each light, which train or bus they catch.
// Homes, jobs and routes come from bake/lives.py and bake/lives.mjs. No drawing here, so bake/lives.mjs can plan with the same rules.
import { walk, light } from './flow.js';
export const PACE = 1.32;
// ---- a path as [x, y, z, ...] with the distance along it
export const measure = p => { const D = [0]; for (let i = 3; i < p.length; i += 3) D.push(D.at(-1) + Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2])); return D; };
export function along(p, D, s, out = {}) { let a = 0, b = D.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= s) a = m; else b = m; } const L = D[b] - D[a], f = L > 0 ? Math.max(0, Math.min(1, (s - D[a]) / L)) : 0, i = a * 3, j = b * 3; out.x = p[i] + (p[j] - p[i]) * f; out.y = p[i + 1] + (p[j + 1] - p[i + 1]) * f; out.z = p[i + 2] + (p[j + 2] - p[i + 2]) * f; if (L > .01) { out.ux = (p[j] - p[i]) / L; out.uy = (p[j + 1] - p[i + 1]) / L; } else { out.ux ??= 1; out.uy ??= 0; } return out; }
// ---- on foot: a list of [time, distance]. leg.x lists crossings with lights as [point it starts at, node, street and streets there, offset, crosses the first street?, length]
export function stroll(leg, t, v) {
  const K = [[t, 0]]; let s = 0; for (const [i, , q, p, flip, L] of leg.x || []) { const d = Math.max(s, leg.D[i] - .5); t += (d - s) / v; s = d; K.push([t, s]); let n = 0; const ok = () => { const [c, left] = walk(q / 10 | 0, q % 10, p, flip, L, t); return c === 2 || c === 1 && left > L / v * .95; }; while (!ok() && n++ < 150) t++; if (n) { t += .6; K.push([t, s]); } }
  const E = leg.D.at(-1); K.push([t + (E - s) / v, E]); return K;
}
// ---- by car or bike: keep to the speed for each stretch, brake for red lights and stop signs. leg.s lists stop lines as [point, street, streets, offset]
export function drive(leg, t, bike) {
  const D = leg.D, V = leg.v, up = bike ? .9 : 1.7, down = bike ? 1.4 : 2.1, K = [[t, 0]], n = D.length, stops = [...(leg.s || []), [n - 1, -1, 0, 0]]; let i0 = 0, k = 0;
  while (i0 < n - 1) {
    // how it would go with nothing in the way, from standing still at i0
    const cap = new Float64Array(n).fill(99), time = new Float64Array(n); for (let i = i0; i < n; i++) cap[i] = Math.max(1.2, V[i]); for (let i = n - 2; i >= i0; i--) cap[i] = Math.min(cap[i], Math.sqrt(cap[i + 1] ** 2 + 2 * down * (D[i + 1] - D[i])));
    const run = (end, halt) => { const w = new Float64Array(n); w[end] = halt ? 0 : cap[end]; for (let i = end - 1; i > i0; i--) w[i] = Math.min(cap[i], Math.sqrt(w[i + 1] ** 2 + 2 * down * (D[i + 1] - D[i]))); w[i0] = 0; time[i0] = t; for (let i = i0 + 1; i <= end; i++) { w[i] = Math.min(w[i], Math.sqrt(w[i - 1] ** 2 + 2 * up * (D[i] - D[i - 1]))); time[i] = time[i - 1] + (D[i] - D[i - 1]) / Math.max(.4, (w[i] + w[i - 1]) / 2); } };
    let end = n - 1, wait = null; run(n - 1, true); for (; k < stops.length - 1; k++) { const q = stops[k], j = q[0]; if (j <= i0) continue; if (q[3] < 0) { end = j; wait = () => false; k++; break; } if (light(q[1], q[2], q[3], time[j]) !== 2) { end = j; wait = T => light(q[1], q[2], q[3], T) !== 2; k++; break; } }
    run(end, true); for (let i = i0 + 1; i <= end; i++) K.push([time[i], D[i]]); t = time[end]; if (end < n - 1) { t += wait() === false ? 1.8 : 0; let g = 0; while (wait(t) && g++ < 150) t++; t += .9; K.push([t, D[end]]); } i0 = end;
  }
  return K;
}
const lookup = (K, t) => { let a = 0, b = K.length - 1; if (t >= K[b][0]) return [K[b][1], 0]; while (b - a > 1) { const m = (a + b) >> 1; if (K[m][0] <= t) a = m; else b = m; } const T = K[b][0] - K[a][0], S = K[b][1] - K[a][1]; return [K[a][1] + (T ? S * (t - K[a][0]) / T : 0), T ? S / T : 0]; };
// ---- the first train, bus or boat of these routes that calls at stop a and later at stop b, whichever gets there soonest
export function catchRide(s, leg, t, day) {
  const h = s.h, A = h.stops.indexOf(leg.a), B = h.stops.indexOf(leg.b), key = leg.r.join() + leg.a + '>' + leg.b; if (A < 0 || B < 0) return null; const M = s.calls ||= new Map(); let L = M.get(key);
  if (!L) { L = []; for (let p = 0; p < s.pr.length; p++) { if (!leg.r.includes(h.routes[s.pr[p]][0])) continue; const o = s.po[p], n = s.pn[p]; for (let i = 0; i < n; i++) if (s.ps[o + i] === A) { let j = i + 1; while (j < n && s.ps[o + j] !== B) j++; if (j < n) { L.push([p, i, j]); break; } } } M.set(key, L); }
  let best = null; for (const [p, i, j] of L) { const o = s.po[p]; for (let q = s.to[p]; q < s.to[p + 1]; q++) for (const off of s.tk[q] === day ? [0, 86400] : []) { const dep = s.ts[q] + s.pb[o + i] * s.td[q] - off; if (dep < t || dep > t + 7200) continue; const arr = s.ts[q] + s.pa[o + j] * s.td[q] - off; if (!best || arr < best.arr) best = { s, q, p, off, dep, arr, i, j }; } }
  return best;
}
// one trip as a list of stretches { t0, t1, how, ... } starting at T seconds after midnight. day: 0 weekday, 1 Saturday, 2 Sunday
export function schedule(trip, T, svc, day, v = PACE) {
  const out = []; let t = T, last = null; for (const leg of trip.legs) {
    if (leg.m === 'r') { const s = svc(leg.k), r = s && catchRide(s, leg, t + (last && last.how === 'ride' ? 75 : leg.g[0]), day); if (!r) return null; out.push({ t0: t, t1: r.dep, how: 'wait', leg, r }, { t0: r.dep, t1: r.arr, how: 'ride', leg, r }); t = r.arr; }
    else { if (last && last.how === 'ride' && last.leg.g[1]) { out.push({ t0: t, t1: t + last.leg.g[1], how: 'exit', leg, r: last.r }); t += last.leg.g[1]; } const K = leg.m === 'w' ? stroll(leg, t, v) : drive(leg, t, leg.m === 'b'), e = K.at(-1)[0]; out.push({ t0: t, t1: e, how: { w: 'walk', c: 'drive', b: 'bike' }[leg.m], leg, K }); t = e; }
    last = out.at(-1);
  }
  return out;
}
export const at = (S, t, out) => { const [d, v] = lookup(S.K, t); along(S.leg.p, S.leg.D, d, out); out.v = v; out.d = d; return out; };
export function unpackLives(data) { for (const p of data.people) for (const plan of p.plans) for (const t of plan) for (const g of t.legs || []) if (g.p) { let x = 0, y = 0, z = 0; const P = []; for (let i = 0; i < g.p.length; i += 3) { x += g.p[i]; y += g.p[i + 1]; z += g.p[i + 2]; P.push(x * .1, y * .1, z * .1); } g.p = P; g.D = measure(P); if (g.v) g.v = g.v.map(q => q * .1); } return data; }
