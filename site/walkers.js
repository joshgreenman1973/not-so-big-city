// How simulated people move. Each one walks the mapped sidewalks and crosswalks. At a corner the choice of where to go next is weighted
// by MIT's modeled volumes, which keeps the number of people on every block close to the model. They wait for the light, or for a gap in
// traffic where there's no light, and turn back from flooded blocks. No drawing here, so bake/walkcheck.mjs can test it on its own.
import { walk, holdFor } from './flow.js';
export const PACE = 1.32; // metres a second, about 3 miles an hour
// crowd(x, y) gives how many times busier a spot gets at the holidays, as [weekday, weekend], or null. W[4] is how much of that applies now.
export function unpackWalks(rows, crowd) {
  return rows.map(r => {
    const lit = r[2] > 3, sig = lit ? r.slice(10, 14) : null, o = lit ? 14 : 10, n = r[o], p = []; let x = 0, y = 0, z = 0, L = 0; const D = [0];
    for (let i = 0; i < n; i++) { const dx = r[o + 1 + i * 3], dy = r[o + 2 + i * 3], dz = r[o + 3 + i * 3]; x += dx; y += dy; z += dz; if (i) D.push(L += Math.hypot(dx, dy) * .1); p.push(x * .1, y * .1, z * .1); }
    const h = Math.floor(n / 2) * 3; return { fest: crowd?.(p[h], p[h + 1]) || null, a: r[0], b: r[1], kind: r[2] & 3, sig, hw: r[3] / 10, v: r.slice(4, 10), p, D, L: L || .1, x: p[h], y: p[h + 1], w: 0, n: 0, wet: false };
  });
}
export function walkers({ seed = 11 } = {}) {
  let rs = seed; const rnd = () => { rs = Math.imul(rs ^ rs >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; let t = rs ^ rs >>> 13; t = Math.imul(t, 0x297a2d39); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
  const me = { segs: new Set(), nodes: new Map(), all: [], time: null, wet: null, cars: [], due: 0, cross: new Map() };
  // packed sidewalks move at a shuffle, a bit under half the usual pace
  let fest = 0; const drag = g => g.fest && g.kind !== 1 ? 1 - .55 * fest : 1, time = g => g.L / PACE / drag(g) + (g.kind === 1 ? g.sig ? g.hold ??= holdFor(g.sig[1] / 10 | 0, g.sig[1] % 10, g.sig[2], g.sig[3]) : 6 : 0), poisson = m => { if (m > 30) { const g = Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd()); return Math.max(0, Math.round(m + g * Math.sqrt(m))); } let k = 0, p = Math.exp(-m), q = 1; do { k++; q *= rnd(); } while (q > p); return k - 1; };
  // W is [weekend?, a, b, c]: how much each modeled hour counts right now
  const rate = me.rate = (g, W) => g.wet ? 0 : (g.v[W[0] * 3] * W[1] + g.v[W[0] * 3 + 1] * W[2] + g.v[W[0] * 3 + 2] * W[3]) * (g.fest && W[4] ? 1 + (g.fest[W[0]] - 1) * W[4] : 1);
  me.count = (g, W) => rate(g, W) * g.L / PACE / 3600 / (g.fest && g.kind !== 1 ? 1 - .55 * (W[4] || 0) : 1);
  const soak = g => { g.wet = false; if (!me.wet || g.kind === 2) return; const n = Math.max(1, Math.ceil(g.L / 8)), q = {}; for (let i = 0; i <= n; i++) { at(g, g.L * i / n, 0, q); if (me.wet(q.x, q.y, q.z) > .06) { g.wet = true; return; } } };
  function at(g, s, lat, out) { const D = g.D, p = g.p; let k = 1; while (k < D.length - 1 && D[k] < s) k++; const j = k * 3, l = D[k] - D[k - 1] || 1, f = Math.max(0, Math.min(1, (s - D[k - 1]) / l)), dx = (p[j] - p[j - 3]) / l, dy = (p[j + 1] - p[j - 2]) / l; out.x = p[j - 3] + (p[j] - p[j - 3]) * f + dy * lat; out.y = p[j - 2] + (p[j + 1] - p[j - 2]) * f - dx * lat; out.z = p[j - 1] + (p[j + 2] - p[j - 1]) * f; out.dx = dx; out.dy = dy; return out; }
  me.at = at; const Q = {};
  const make = g => { const k = rnd(), dir = rnd() < .5 ? 1 : -1, c = { g, s: rnd() * g.L, dir, v: PACE * (.78 + .44 * rnd()), k, side: .15 + .8 * rnd(), wait: 0, ph: rnd() * 6.28, go: 1, x: 0, y: 0, z: 0, h: 0 }; at(g, c.s, dir * c.side * g.hw, Q); c.x = Q.x; c.y = Q.y; c.z = Q.z; c.h = Math.atan2(Q.dy * dir, Q.dx * dir); g.n++;
    if (g.sig && me.time !== null && walk(g.sig[1] / 10 | 0, g.sig[1] % 10, g.sig[2], g.sig[3], g.L, me.time)[0] === 0) { c.wait = .01; c.s = dir > 0 ? 0 : g.L; c.go = 0;
      // Start in the same waiting area used by step(), even when paused.
      at(g, c.s, dir * (c.side * 2 - 1) * g.hw, Q);
      const back = dir * (.4 + 1.5 * k);
      c.x = Q.x - Q.dx * back; c.y = Q.y - Q.dy * back; c.z = Q.z; } // nobody starts out in the middle of a crossing that has a red hand
    return c; };
  // Which stretches are in play. People on stretches that stay keep going.
  me.load = (list, W) => {
    fest = W[4] || 0;
    const next = new Set(list); let gone = false; for (const g of me.segs) if (!next.has(g)) { g.n = -1; gone = true; } if (gone) me.all = me.all.filter(c => c.g.n >= 0);
    me.nodes.clear(); for (const g of list) for (const e of [g.a, g.b]) { const a = me.nodes.get(e); if (a) a.push(g); else me.nodes.set(e, [g]); }
    for (const g of list) if (!me.segs.has(g)) { g.n = 0; soak(g); g.w = rate(g, W); for (let i = poisson(g.w * time(g) / 3600); i > 0; i--) me.all.push(make(g)); } me.segs = next; me.W = W.join();
  };
  me.flood = () => { for (const g of me.segs) soak(g); me.all = me.all.filter(c => !c.g.wet || (c.g.n--, false)); me.W = ''; };
  // the hour changed: bring each stretch to its new number
  function retune(W) { fest = W[4] || 0; const over = new Map(); let total = 0; for (const g of me.segs) { g.w = rate(g, W); const want = g.w * time(g) / 3600; total += want; g.want = want; } const have = me.all.length || 1, k = total / have; if (k < .97) me.all = me.all.filter(c => rnd() < k || (c.g.n--, false)); else if (k > 1.03) for (const g of me.segs) for (let i = poisson(g.want * (1 - 1 / k)); i > 0; i--) me.all.push(make(g)); me.W = W.join(); }
  me.expect = () => { let t = 0; for (const g of me.segs) t += g.w * time(g) / 3600; return t; };
  // may someone step off the curb? A lit crossing needs the light, with time to finish. An unlit one needs a gap.
  function may(g, c, t) {
    const T = g.L / c.v; if (g.sig) { const [node, q, p, flip] = g.sig, a = q / 10 | 0, held = me.held?.(node, t); if (held !== undefined && held >= 0) return flip ? held !== a : held === a; const [s, left] = walk(a, q % 10, p, flip, g.L, t); return s === 2 || s === 1 && left > T * .85; }
    const mx = g.x, my = g.y; for (const u of me.cars) { const rx = mx - u.x, ry = my - u.y, C = Math.cos(u.h), S = Math.sin(u.h), ahead = rx * C + ry * S; if (ahead > -3 && ahead < u.v * T + 5 && Math.abs(ry * C - rx * S) < g.L / 2 + 1) return false; } return true;
  }
  const next = (c, n) => { const o = me.nodes.get(n); let t = 0; for (const g of o) if (g !== c.g) t += g.w; if (t <= 0) return null; let u = rnd() * t; for (const g of o) if (g !== c.g && (u -= g.w) <= 0) return g; return null; };
  me.step = (t, dt, W) => {
    if (W.join() !== me.W) retune(W); me.cross.clear(); const snap = dt > 1.5;
    for (const c of me.all) {
      let g = c.g; if (c.wait) { if (may(g, c, t)) { c.wait = 0; c.go = 1; } else { c.wait += dt; if (c.wait > 32 && !g.sig) { const n = c.dir > 0 ? g.a : g.b, q = next(c, n); if (q) { g.n--; q.n++; c.g = g = q; c.dir = q.a === n ? 1 : -1; c.s = c.dir > 0 ? 0 : q.L; c.wait = q.kind === 1 ? .01 : 0; } } } }
      if (!c.wait) { c.s += c.dir * c.v * drag(g) * dt; let guard = 14; while ((c.s > g.L || c.s < 0) && guard--) {
        const n = c.dir > 0 ? g.b : g.a, over = c.dir > 0 ? c.s - g.L : -c.s, q = next(c, n); if (!q) { c.dir = -c.dir; c.s = c.dir > 0 ? over : g.L - over; continue; }
        g.n--; q.n++; c.dir = q.a === n && (q.b !== n || rnd() < .5) ? 1 : -1; c.g = g = q; c.s = c.dir > 0 ? over : q.L - over; if (q.kind === 1 && !snap && !may(q, c, t)) { c.wait = .01; c.s = c.dir > 0 ? 0 : q.L; break; }
      } if (guard < 0) c.s = Math.max(0, Math.min(g.L, c.s)); }
      // on the way across, keep to the right; at the curb, spread out behind it
      const set = c.wait ? -(c.pram ? 2.1 + .7 * c.k : c.dog ? 1.6 + .7 * c.k : .4 + 1.5 * c.k) : 0, at0 = c.dir > 0 ? c.s + set : c.s - set; at(g, c.s, c.dir * (c.wait ? c.side * 2 - 1 : c.side) * g.hw, Q); if (set) { Q.x += Q.dx * (at0 - c.s); Q.y += Q.dy * (at0 - c.s); }
      const ox = c.x, oy = c.y, ex = Q.x - ox, ey = Q.y - oy, far = Math.hypot(ex, ey); if (snap || far > 14) { c.x = Q.x; c.y = Q.y; c.z = Q.z; c.h = Math.atan2(Q.dy * c.dir, Q.dx * c.dir); }
      else { const most = c.v * 1.35 * dt, f = far > most ? most / far : 1; c.x += ex * f; c.y += ey * f; c.z += (Q.z - c.z) * Math.min(1, dt * 5); const m = far * f; c.go = m > .25 * c.v * dt ? 1 : 0; if (c.go) { c.ph += m * 4.3; const want = Math.atan2(ey, ex), d = Math.atan2(Math.sin(want - c.h), Math.cos(want - c.h)); c.h += d * Math.min(1, dt * 6); } else if (c.wait) { const want = Math.atan2(Q.dy * c.dir, Q.dx * c.dir), d = Math.atan2(Math.sin(want - c.h), Math.cos(want - c.h)); c.h += d * Math.min(1, dt * 3); } }
      if (g.kind === 1 && !c.wait) { const k = Math.floor(c.x / 5) * 9973 + Math.floor(c.y / 5); me.cross.set(k, (me.cross.get(k) || 0) + 1); }
    }
    me.time = t;
  };
  me.busy = (x, y) => { const i = Math.floor(x / 5), j = Math.floor(y / 5); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (me.cross.has((i + a) * 9973 + j + b)) return true; return false; };
  me.near = (x, y, most = 14) => { let best = null, bd = most; for (const g of me.segs) { if (Math.abs(g.x - x) > g.L + most || Math.abs(g.y - y) > g.L + most) continue; const p = g.p; for (let j = 3; j < p.length; j += 3) { const dx = p[j] - p[j - 3], dy = p[j + 1] - p[j - 2], q = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - p[j - 3]) * dx + (y - p[j - 2]) * dy) / q)), d = Math.max(0, Math.hypot(x - p[j - 3] - dx * u, y - p[j - 2] - dy * u) - g.hw); if (d < bd) { bd = d; best = g; } } } return best; };
  me.clear = () => { me.all = []; me.segs = new Set(); me.nodes.clear(); me.cross.clear(); me.time = null; };
  return me;
}
