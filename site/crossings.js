// Where a bus may come to rest. The MTA reports each bus's position every half minute or so, to within some meters, and its timetable puts the bus at the pole;
// either one can leave it standing across a crosswalk. Here each route line gets the stretches where a bus would block a crosswalk or an intersection, and
// a bus rests before or after them. bake/crossings.py lists the crosswalks. No drawing here, so bake/buscheck.mjs can test it on its own.
export const HALF = 6.1, DOOR = 5.17; // half a bus's length, and how far its front door is from its middle
export function crossings(data, s) {
  const G = new Map(), Z = new Map(), key = (i, j) => i * 4096 + j, n = data[0].length; let x = 0, y = 0; const X = new Float64Array(n * 4);
  for (let i = 0; i < n; i++) { x += data[0][i]; y += data[1][i]; const a = x * .1, b = y * .1, w = data[2][i] * .1, h = data[3][i] * .1, L = Math.hypot(w, h) || 1, e = 2 / L; X.set([a - w * e, b - h * e, w * (1 + 2 * e), h * (1 + 2 * e)], i * 4); const k = key((a + w / 2) / 40 | 0, (b + h / 2) / 40 | 0), q = G.get(k); if (q) q.push(i); else G.set(k, [i]); }
  // stretches of route line q, as [start, end] of where the middle of a bus shouldn't rest
  function zones(q) {
    let z = Z.get(q); if (z) return z; const F = s.F, o = s.fo[q], e = s.fo[q + 1] - 1, hits = [], along = [], seen = new Set();
    for (let i = o; i < e; i++) {
      const ax = F[i * 3], ay = F[i * 3 + 1], dx = F[i * 3 + 3] - ax, dy = F[i * 3 + 4] - ay, L = Math.hypot(dx, dy); if (L < .05) continue; const near = new Set(); for (let u = 0; ; u += 30) { const t = Math.min(u, L) / L, cx = (ax + dx * t) / 40 | 0, cy = (ay + dy * t) / 40 | 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const k of G.get(key(cx + a, cy + b)) || []) near.add(k); if (u >= L) break; }
      for (const k of near) { const px = X[k * 4], py = X[k * 4 + 1], w = X[k * 4 + 2], h = X[k * 4 + 3], l = Math.hypot(w, h), c = Math.abs(w * dx + h * dy) / l / L;
        if (c < .8) { const D = dx * h - dy * w, t = ((px - ax) * h - (py - ay) * w) / D, v = ((px - ax) * dy - (py - ay) * dx) / D; if (t >= 0 && t <= 1 && v >= 0 && v <= 1) hits.push([s.cl[i] + t * L, 2 / Math.max(.6, Math.sqrt(1 - c * c))]); }
        if (c > .7) { const mx = px + w / 2 - ax, my = py + h / 2 - ay, t = (mx * dx + my * dy) / L, r = Math.abs(mx * dy - my * dx) / L; if (t >= 0 && t <= L && r < 18) along.push(s.cl[i] + t); } }
    }
    hits.sort((a, b) => a[0] - b[0]); z = []; const head = d => { let l = o, h = e; while (h - l > 1) { const c = (l + h) >> 1; if (s.cl[c] <= d) l = c; else h = c; } return Math.atan2(F[h * 3 + 1] - F[l * 3 + 1], F[h * 3] - F[l * 3]); };
    for (const [d, r] of hits) { const p = z.at(-1), a = d - r, b = d + r; if (p) { const gap = a - p[1], turn = gap < 45 && Math.cos(head(b) - head(p[1])) < .64; if (gap < HALF * 2 + 1.6 || turn || gap < 48 && along.some(t => t > p[1] - 1 && t < a + 1)) { p[1] = Math.max(p[1], b); continue; } } z.push([a, b]); }
    z = z.map(([a, b]) => [Math.max(0, a - HALF - 1), b + HALF + .3]); for (let i = 1; i < z.length; i++) if (z[i][0] < z[i - 1][1]) { z[i - 1][1] = z[i][1]; z.splice(i--, 1); } Z.set(q, z); return z;
  }
  const find = (q, d) => { const z = zones(q); let l = 0, h = z.length - 1; while (l <= h) { const c = (l + h) >> 1; if (z[c][1] <= d) l = c + 1; else if (z[c][0] >= d) h = c - 1; else return z[c]; } return null; };
  return { zones, find,
    // the nearest place to rest: short of the crossing, or past it for a bus reported most of the way over
    clear: (q, d) => { const z = zones(q).find(z => d >= z[0] && d < z[1]) , end = s.cl[s.fo[q + 1] - 1]; return !z ? d : z[1] > end ? z[0] : z[0] <= 0 || (d - z[0]) >= .6 * (z[1] - z[0]) ? z[1] : z[0]; },
    // on the move at v meters a second a slow bus holds short, then crosses at an ordinary pace, about 11 miles an hour
    pass: (q, d, v, from = -1) => { const z = v < 5 && find(q, d); if (!z || from > z[0] && from < z[1]) return d; const L = z[1] - z[0], f = Math.max(.12, v / 5), u = ((d - z[0]) / L - (1 - f)) / f; return z[0] + L * Math.max(0, Math.min(1, u)); } };
}
