// App-hailed cars and taxis stopping for riders. Where and when comes from counted trips (site/hail.json, from bake/hail.py); each stop, and how long it lasts, is made up.
import { loadingEdge } from './flow.js';
export const PACE = 1.35;
const wave = (H, h) => { const i = Math.floor(h - .5), u = h - .5 - i; return H[(i + 24) % 24] * (1 - u) + H[(i + 25) % 24] * u; };
export function hails(D) {
  const me = { now: [0, 0], clock: (weekend, seconds) => { for (let k = 0; k < 2; k++) me.now[k] = wave(D.hours[k][weekend ? 1 : 0], seconds / 3600); } };
  // stops an hour on each kilometre of this street, app cars and taxis
  me.at = r => { const i = Math.floor(r.x / D.s), j = Math.floor(r.y / D.s), z = i < 0 || j < 0 || i >= D.n || j >= D.n ? -1 : D.zone.charCodeAt(j * D.n + i) - 36; return z < 0 ? [0, 0] : [D.app[z], D.cab[z]]; };
  return me;
}
// The riders: out of the building to the car, or out of the car to the building, between parked cars where there's a gap.
export function fares(F, { parked, blocked }) {
  const out = [];
  function route(road, o) {
    const h = o.hail, p = F.pose(road, o.s, 0, 0); if (!p) return null; const { x, y, z, h: a } = p, c = Math.cos(a), s = Math.sin(a), edge = loadingEdge(o.r), at = (u, v, up) => [x + c * u + s * v, y + s * u - c * v, z + up], near = [];
    for (const q of parked()) { const dx = q.x - x, dy = q.y - y, u = dx * c + dy * s, v = dx * s - dy * c; if (Math.abs(u) < 12 && v > 0 && v < edge + 5) near.push(u); }
    let best = 0, score = -1e9; for (let u = -7; u <= 7; u += .25) { let room = 9; for (const q of near) room = Math.min(room, Math.abs(q - u)); const k = Math.min(room, 2.75) * 6 - Math.abs(u + .6); if (k > score) { score = k; best = u; } }
    const L = [at(-.6, o.lat + o.w / 2 + .22, 0), at(best, o.lat + o.w / 2 + .22, 0), at(best, edge + 2.5, .15)]; let v = edge + 2.9; for (; v < edge + 10; v += .4) { const q = at(best, v, 0); if (blocked(q[0], q[1])) break; } L.push(at(best, v + .3, .15));
    const D = [0]; for (let i = 1; i < 4; i++) D.push(D[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); return h.path = { L, D, end: D[3], curb: D[2] + .4 };
  }
  const stand = (h, d, inward, go, turn) => { const { L, D } = h.path; let i = 1; while (i < 3 && D[i] < d) i++; const w = D[i] - D[i - 1] || 1, f = Math.max(0, Math.min(1, (d - D[i - 1]) / w)), a = L[i - 1], b = L[i], A = Math.atan2(L[3][1] - L[2][1], L[3][0] - L[2][0]); let q = go ? Math.atan2(b[1] - a[1], b[0] - a[0]) : A; if (inward) q += Math.PI;
    const e = h.who ||= { k: h.k, still: true, ph: 0 }; e.x = a[0] + (b[0] - a[0]) * f; e.y = a[1] + (b[1] - a[1]) * f; e.z = a[2] + (b[2] - a[2]) * f; e.h = q + (turn || 0); e.go = go; e.ph = d * 4.3; out.push(e); };
  // t: the simulation's clock
  return (near, t) => {
    out.length = 0;
    for (const road of F.roads.values()) {
      for (const o of road.dp) { const h = o.hail; if (!h || o.i === undefined) continue; const p = F.pose(road, o.s, o.lat, 0); if (!p || !near(p.x, p.y, p.z)) continue; if (!h.path && !route(road, o)) continue; const age = h.stay - o.till, P = h.path;
        if (h.pick) { const d = h.cab ? P.curb - (age - 1) * PACE : (o.till - 7) * PACE; if (d > 0 && d < P.end) stand(h, Math.min(d, h.cab ? P.curb : 1e9), true, !h.cab || d < P.curb); }
        else { const d = (age - 5) * PACE; if (d > 0 && d < P.end) stand(h, d, false, true); } }
      for (const o of road.wants) { const h = o.hail; if (!h || !h.cab || !h.pick) continue; const p = F.pose(road, o.s, o.lat, 0); if (!p || !near(p.x, p.y, p.z)) continue; if (!h.path && !route(road, o)) continue; const P = h.path, age = t - o.since, back = age - F.PATIENCE + (P.end - P.curb) / PACE, d = back > 0 ? P.curb + back * PACE : Math.max(P.curb, P.end - age * PACE); // out to the curb to look for a cab, and back in if none comes
        if (d < P.end) stand(h, d, back <= 0, d > P.curb, d <= P.curb ? -.5 : 0); }
    }
    return out;
  };
}
