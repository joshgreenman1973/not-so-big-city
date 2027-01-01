// Unpacks tiles into GPU-ready arrays. Runs off the main thread.
import earcut from './vendor/earcut.js';
import { KIND } from './seasons.js';

const W = 65535, DROP = 65535;

// a dropped download is tried again, up to four times
async function get(u, n = 0) { try { const r = await fetch(u); if (r.status >= 500) throw new Error(r.status + ' ' + u); return r; } catch (e) { if (n > 3) throw e; await new Promise(q => setTimeout(q, 250 * 2 ** n)); return get(u, n + 1); } }
async function gunzip(buf) {
  const s = new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')));
  return new Uint8Array(await s.arrayBuffer());
}
function open(b) {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
  const base = b.byteOffset + 4 + n, buf = b.buffer;
  const get = k => {
    const e = h.s[k]; if (!e) return null;
    const [o, c, t, st] = e;
    if (t === 'B') return new Uint8Array(buf, base + o, c);
    if (t === 'b') return new Int8Array(buf, base + o, c);
    if (t === 'I') return new Uint32Array(buf.slice(base + o, base + o + c * 4));
    const lo = new Uint8Array(buf, base + o, c), hi = new Uint8Array(buf, base + o + c, c), out = new Int16Array(c), a = new Int32Array(st);
    for (let i = 0, k = 0; i < c; i++) { const z = lo[i] | (hi[i] << 8); a[k] += (z >>> 1) ^ -(z & 1); out[i] = a[k]; if (++k === st) k = 0; }
    return out;
  };
  return { get, h, has: k => k in h.s };
}

// one 500 m square of floodwater: how much of each 4 m cell is wet, its depth band and the water level
async function wet(url) {
  const r = await get(url); if (!r.ok) throw new Error(r.status + ' ' + url); const b = await gunzip(await r.arrayBuffer()), d = new DataView(b.buffer, b.byteOffset); if (d.getUint32(0, true) !== 0x31465701) throw new Error('water ' + url);
  const base = d.getInt32(4, true), n = 126, m = n * n, cov = b.slice(16, 16 + m), cat = b.slice(16 + m, 16 + 2 * m), lo = b.subarray(16 + 2 * m, 16 + 3 * m), hi = b.subarray(16 + 3 * m, 16 + 4 * m), pos = new Float32Array(m * 3), w = new Uint8Array(m * 4), z = new Float32Array(m); let k = 0; const I = new Uint16Array((n - 1) * (n - 1) * 6);
  for (let j = 0, i = 0; j < n; j++) { let v = 0; for (let c = 0; c < n; c++, i++) { v += (lo[i] | hi[i] << 8) << 16 >> 16; z[i] = (v + base) / 50; pos[i * 3] = c * 4 + 2; pos[i * 3 + 1] = j * 4 + 2; pos[i * 3 + 2] = z[i]; w[i * 4] = cov[i]; w[i * 4 + 1] = cat[i] === 2 ? 255 : 0; w[i * 4 + 2] = cat[i] === 3 ? 255 : 0; } }
  for (let j = 0; j < n - 1; j++) for (let c = 0; c < n - 1; c++) { const a = j * n + c; if (Math.max(cov[a], cov[a + 1], cov[a + n], cov[a + n + 1]) < 100) continue; I[k++] = a; I[k++] = a + 1; I[k++] = a + n + 1; I[k++] = a; I[k++] = a + n + 1; I[k++] = a + n; }
  return { cov, cat, z, pos, w, idx: I.slice(0, k) };
}

// growable typed arrays
class Mesh {
  constructor(cap = 1 << 15) { this.p = new Int16Array(cap * 4); this.n = new Int8Array(cap * 4); this.i = new Uint32Array(cap * 3); this.w = new Int16Array(cap * 2); this.h = new Int16Array(cap * 2); this.v = 0; this.t = 0; }
  room(v, t) {
    if ((this.v + v) * 4 > this.p.length) { const c = Math.max(this.p.length * 2, (this.v + v) * 4); const p = new Int16Array(c), n = new Int8Array(c); p.set(this.p); n.set(this.n); this.p = p; this.n = n; const w = new Int16Array(c / 2); w.set(this.w); this.w = w; const h = new Int16Array(c / 2); h.set(this.h); this.h = h; }
    if (this.t + t > this.i.length) { const q = new Uint32Array(Math.max(this.i.length * 2, this.t + t)); q.set(this.i); this.i = q; }
  }
  vert(x, y, z, id, nx, ny, nz, k, a = 0, l = 0, t = 0, b = 0) { const o = this.v * 4; this.h[this.v * 2] = t; this.h[this.v * 2 + 1] = b; this.w[this.v * 2] = a; this.w[this.v * 2 + 1] = l; this.p[o] = x; this.p[o + 1] = y; this.p[o + 2] = z; this.p[o + 3] = id; this.n[o] = nx * 127; this.n[o + 1] = ny * 127; this.n[o + 2] = nz * 127; this.n[o + 3] = k; return this.v++; }
  tri(a, b, c) { this.i[this.t++] = a; this.i[this.t++] = b; this.i[this.t++] = c; }
  done() { return { pos: this.p.slice(0, this.v * 4), nrm: this.n.slice(0, this.v * 4), wal: this.w.slice(0, this.v * 2), tb: this.h.slice(0, this.v * 2), idx: this.v < 65536 ? Uint16Array.from(this.i.subarray(0, this.t)) : this.i.slice(0, this.t) }; }
}
const clip = (P, a, b, c) => { // keep a*x+b*y+c >= 0; P flat [x,y,...]
  const o = []; const n = P.length;
  for (let i = 0; i < n; i += 2) {
    const x = P[i], y = P[i + 1], X = P[(i + 2) % n], Y = P[(i + 3) % n], d = a * x + b * y + c, D = a * X + b * Y + c;
    if (d >= 0) o.push(x, y);
    if ((d > 1e-6 && D < -1e-6) || (d < -1e-6 && D > 1e-6)) { const t = d / (d - D); o.push(x + (X - x) * t, y + (Y - y) * t); }
  }
  return o;
};
const area2 = P => { let s = 0; for (let i = 0, n = P.length; i < n; i += 2) { const j = (i + 2) % n; s += P[i] * P[j + 1] - P[j] * P[i + 1]; } return s; };

// ---- sidewalk sheds: which building has one, and the bays worked out for it
let SHEDS = null; const sheds = () => SHEDS ??= get('sheds.bin').then(async r => {
  if (!r.ok) throw new Error('sheds'); const b = await gunzip(await r.arrayBuffer()), d = new DataView(b.buffer, b.byteOffset), h = d.getUint32(0, true), H = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + h))), I = new Int32Array(b.slice(4 + h).buffer), n = H.n, m = H.b, by = new Map(); let o = m * 3; const ix = I.subarray(o, o += n), c = I.subarray(o, o += n * 4), w = I.subarray(o, o += n), z = I.subarray(o, o += n), f = I.subarray(o, o += n);
  for (let i = 0; i < m; i++) by.set(I[i] >>> 0, { first: I[m + i], exp: I[2 * m + i], bays: [] }); for (let i = 0; i < n; i++) by.get(I[ix[i]] >>> 0).bays.push([c[i] / 50, c[n + i] / 50, c[2 * n + i] / 50, c[3 * n + i] / 50, w[i] / 100, z[i] / 100, f[i]]); return { by, asof: H.asof };
}).catch(() => { SHEDS = null; return null; });
function shedMesh(M, id, bays, base, ox, oy) { // plywood parapet over a steel deck on posts, a lamp under each bay
  const q = (P, n, part, kd = 5) => { M.room(4, 2); const v = P.map(p => M.vert(Math.round((p[0] - ox) * 50), Math.round((p[1] - oy) * 50), Math.round((p[2] - base + 20) * 100) - 32768 /* stored 20 m high, so posts can start below the building's base */, id, n[0], n[1], n[2], kd, part)), e = P[1].map((x, k) => x - P[0][k]), f = P[2].map((x, k) => x - P[0][k]), s = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2]; if (s > 0) { M.tri(v[0], v[1], v[2]); M.tri(v[0], v[2], v[3]); } else { M.tri(v[0], v[2], v[1]); M.tri(v[0], v[3], v[2]); } };
  for (const [x0, y0, x1, y1, w, z, f] of bays) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < .3) continue; const u = [(x1 - x0) / L, (y1 - y0) / L], n = [u[1], -u[0]], P = (s, t, h) => [x0 + u[0] * s + n[0] * t, y0 + u[1] * s + n[1] * t, z + h], N = [n[0], n[1], 0], B = [-n[0], -n[1], 0], a = .05, o = w, i = w - .06;
    q([P(0, a, 2.78), P(L, a, 2.78), P(L, o, 2.78), P(0, o, 2.78)], [0, 0, 1], 1); q([P(0, a, 2.6), P(L, a, 2.6), P(L, o, 2.6), P(0, o, 2.6)], [0, 0, -1], 2);
    q([P(0, o, 2.55), P(L, o, 2.55), P(L, o, 3.85), P(0, o, 3.85)], N, 0); q([P(0, i, 2.78), P(L, i, 2.78), P(L, i, 3.85), P(0, i, 3.85)], B, 0); q([P(0, i, 3.85), P(L, i, 3.85), P(L, o, 3.85), P(0, o, 3.85)], [0, 0, 1], 0);
    if (f & 1) q([P(0, a, 2.55), P(0, o, 2.55), P(0, o, 3.85), P(0, a, 3.85)], [-u[0], -u[1], 0], 0); if (f & 2) q([P(L, a, 2.55), P(L, o, 2.55), P(L, o, 3.85), P(L, a, 3.85)], [u[0], u[1], 0], 0);
    const c = Math.max(1, Math.round(L / 2.44)); for (let k = 0; k < c + (f & 2 ? 1 : 0); k++) { const s = Math.min(L - .11, Math.max(0, L * k / c)); for (const t of [.3, w - .2]) { const e = .1; q([P(s, t, -.5), P(s + e, t, -.5), P(s + e, t, 2.6), P(s, t, 2.6)], B, 3); q([P(s, t + e, -.5), P(s + e, t + e, -.5), P(s + e, t + e, 2.6), P(s, t + e, 2.6)], N, 3); q([P(s, t, -.5), P(s, t + e, -.5), P(s, t + e, 2.6), P(s, t, 2.6)], [-u[0], -u[1], 0], 3); q([P(s + e, t, -.5), P(s + e, t + e, -.5), P(s + e, t + e, 2.6), P(s + e, t, 2.6)], [u[0], u[1], 0], 3); } }
    if (L > 2) q([P(L / 2 - .35, w / 2 - .07, 2.55), P(L / 2 + .35, w / 2 - .07, 2.55), P(L / 2 + .35, w / 2 + .07, 2.55), P(L / 2 - .35, w / 2 + .07, 2.55)], [0, 0, -1], 4, 6);
  }
}
function buildings(g, S /* metres per xy unit */, far, shed, ox, oy) {
  const nr = g.get('nr'); if (!nr) return null;
  const n = nr.length, M = new Mesh(far ? 1 << 13 : 1 << 16), rn = g.get('rn'), rk = g.get('rk'), rz = g.get('rz'), v = g.get('v'), lo = g.get('lo'), rl = g.get('rl'), pp = g.get('pp'), base = g.get('base');
  const top = new Float32Array(n), foot = [], rim = [], K = 1 / S; let r = 0, o = 0, p = 0;
  // The measured building grade can be well below the uphill sidewalk.
  // Record the highest ground along this wall in its existing lower bound.
  // Keep the actual vertices at the foundation, including on steep lots.
  const groundGrid = !far && g.get('dem');
  function streetHeight(x, y) {
    const a = Math.min(124.999, Math.max(0, x * .005 + 62.5));
    const b = Math.min(124.999, Math.max(0, y * .005 + 62.5));
    const i = a | 0, j = b | 0, u = a-i, v = b-j, k = 126*j+i;
    return (groundGrid[k]*(1-u)+groundGrid[k+1]*u)*(1-v)
         + (groundGrid[k+126]*(1-u)+groundGrid[k+127]*u)*v;
  }
  const wall = (id, ax, ay, bx, by, za, zb, l, sgn, s0 = 0, s1 = 1, full = 0) => { // za, zb, l in cm above base
    if (za <= l + 1 && zb <= l + 1) return; let dx = bx - ax, dy = by - ay; const len = Math.hypot(dx, dy); if (len < .5) return; const nx = dy / len * sgn, ny = -dx / len * sgn;
    const F = Math.min(32000, (full || len) * S * 20), A = F * s0, B = F * s1, t = Math.max(1, Math.min(za, zb) / 2 | 0), u = groundGrid && l < 550 ? Math.max(l / 2, 2.5 * (Math.max(
      streetHeight(ax,ay), streetHeight(bx,by), streetHeight((ax+bx)*.5,(ay+by)*.5)
    ) - base[id])) | 0 : l / 2 | 0;
    M.room(4, 6); const a = M.vert(ax, ay, l - 32768, id, nx, ny, 0, 1, A, F, t, u), b = M.vert(bx, by, l - 32768, id, nx, ny, 0, 1, B, F, t, u), c = M.vert(bx, by, Math.max(zb, l) - 32768, id, nx, ny, 0, 1, B, F, t, u), d = M.vert(ax, ay, Math.max(za, l) - 32768, id, nx, ny, 0, 1, A, F, t, u);
    if (sgn > 0) { M.tri(a, b, c); M.tri(a, c, d); } else { M.tri(b, a, d); M.tri(b, d, c); }
  };
  for (let b = 0; b < n; b++) {
    const end = r + nr[b];
    while (r < end) {
      const m = rn ? rn[r] & W : 0, k = rk[r] & 15, z = rz[r] & W, x0 = v[o * 2], y0 = v[o * 2 + 1];
      const P = new Array(m * 2); for (let i = 0; i < m * 2; i++) P[i] = v[o * 2 + i];
      const hole = rk[r] & 16, sgn = (area2(P) > 0) === !hole ? 1 : -1;
      if (lo) { if (hole && foot.length) foot[foot.length - 1].push(P); else foot.push([P]); } // every roof tier, low ones in light wells included
      if (lo && !hole) for (let i = 0; i < m; i++) { const j = (i + 1) % m, dx = P[j * 2] - P[i * 2], dy = P[j * 2 + 1] - P[i * 2 + 1], L = Math.hypot(dx, dy) * S; if (L < 1.5) continue; const q = Math.ceil(L / 7); for (let e = 0; e < q; e++) { const f = (e + .5) / q; rim.push(b, (P[i * 2] + dx * f) * S + dy * S / L * sgn * 2.5 + 250, (P[i * 2 + 1] + dy * f) * S - dx * S / L * sgn * 2.5 + 250); } } // points just outside each wall
      if (!k) {
        for (let i = 0; i < m; i++) { const l = rl ? rl[r] & W : lo[o + i] & W; if (l === DROP) continue; const j = (i + 1) % m; wall(b, P[i * 2], P[i * 2 + 1], P[j * 2], P[j * 2 + 1], z, z, l, sgn); }
        if (!hole) {
          const H = [], Q = P.slice(); let q = r + 1, oo = o + m;
          while (q < end && rk[q] & 16) { H.push(Q.length / 2); const c = rn[q] & W; for (let i = 0; i < c * 2; i++) Q.push(v[oo * 2 + i]); oo += c; q++; }
          const t = earcut(Q, H.length ? H : null, 2); M.room(Q.length / 2, t.length); const s = M.v; for (let i = 0; i < Q.length; i += 2) M.vert(Q[i], Q[i + 1], z - 32768, b, 0, 0, 1, 0);
          for (let i = 0; i < t.length; i += 3) { const A = t[i], B = t[i + 1], C = t[i + 2]; const cr = (Q[B * 2] - Q[A * 2]) * (Q[C * 2 + 1] - Q[A * 2 + 1]) - (Q[C * 2] - Q[A * 2]) * (Q[B * 2 + 1] - Q[A * 2 + 1]); cr > 0 ? M.tri(s + A, s + B, s + C) : M.tri(s + A, s + C, s + B); }
        }
        if (z > top[b] * 100) top[b] = z / 100;
      } else {
        // pitched: fitted plane set. u along ridge, v across, metres from the ring's first corner
        const th = pp[p * 6] / 1e4, u0 = pp[p * 6 + 1] / 100, v0 = pp[p * 6 + 2] / 100, L = pp[p * 6 + 3] / 100, sl = pp[p * 6 + 4] / 1e4, zr = (pp[p * 6 + 5] & W) / 100; p++;
        const ct = Math.cos(th), st = Math.sin(th);
        const U = (x, y) => (x - x0) * S * ct + (y - y0) * S * st - u0, V = (x, y) => -(x - x0) * S * st + (y - y0) * S * ct - v0;
        const F = (u, w) => k === 1 ? w : k === 2 ? -Math.abs(w - L) : -Math.max(Math.abs(w), Math.abs(u) - L), Zcm = (x, y) => Math.max(0, Math.min(64000, (zr + sl * F(U(x, y), V(x, y))) * 100));
        const Q = []; for (let i = 0; i < m; i++) Q.push(U(P[i * 2], P[i * 2 + 1]), V(P[i * 2], P[i * 2 + 1]));
        // facets: half-planes (a,b,c) in u,v and the height gradient (du,dv)
        const FA = k === 1 ? [[[], 0, 1]] : k === 2 ? [[[[0, 1, -L]], 0, -1], [[[0, -1, L]], 0, 1]] :
          [[[[0, 1, 0], [-1, 1, L], [1, 1, L]], 0, -1], [[[0, -1, 0], [-1, -1, L], [1, -1, L]], 0, 1], [[[1, -1, -L], [1, 1, -L]], -1, 0], [[[-1, -1, -L], [-1, 1, -L]], 1, 0]];
        for (const [hp, du, dv] of FA) {
          let R = Q; for (const c of hp) { R = clip(R, c[0], c[1], c[2]); if (R.length < 6) break; }
          if (R.length < 6 || Math.abs(area2(R)) < .02) continue;
          const t = earcut(R, null, 2); if (!t.length) continue; const gu = du * sl, gv = dv * sl, gx = gu * ct - gv * st, gy = gu * st + gv * ct, q = 1 / Math.hypot(gx, gy, 1); M.room(R.length / 2, t.length); const s = M.v;
          for (let i = 0; i < R.length; i += 2) { const u = R[i], w = R[i + 1], x = (u + u0) * ct - (w + v0) * st, y = (u + u0) * st + (w + v0) * ct; M.vert(x0 + x * K, y0 + y * K, Math.max(0, Math.min(64000, (zr + sl * F(u, w)) * 100)) - 32768, b, -gx * q, -gy * q, q, 2); }
          for (let i = 0; i < t.length; i += 3) { const A = t[i], B = t[i + 1], C = t[i + 2]; const cr = (R[B * 2] - R[A * 2]) * (R[C * 2 + 1] - R[A * 2 + 1]) - (R[C * 2] - R[A * 2]) * (R[B * 2 + 1] - R[A * 2 + 1]); cr > 0 ? M.tri(s + A, s + B, s + C) : M.tri(s + A, s + C, s + B); }
        }
        const lines = k === 1 ? [] : k === 2 ? [[0, 1, -L]] : [[0, 1, 0], [-1, 1, L], [1, 1, L], [-1, -1, L], [1, -1, L]];
        for (let i = 0; i < m; i++) {
          const l = lo[o + i] & W; if (l === DROP) continue; const j = (i + 1) % m, ax = P[i * 2], ay = P[i * 2 + 1], bx = P[j * 2], by = P[j * 2 + 1], T = [0];
          for (const c of lines) { const d = c[0] * Q[i * 2] + c[1] * Q[i * 2 + 1] + c[2], D = c[0] * Q[j * 2] + c[1] * Q[j * 2 + 1] + c[2]; if (d * D < 0) { const t = d / (d - D); if (t > .002 && t < .998) T.push(t); } }
          T.push(1); T.sort((a, b) => a - b);
          for (let q = 0; q + 1 < T.length; q++) { const X = ax + (bx - ax) * T[q], Y = ay + (by - ay) * T[q], X1 = ax + (bx - ax) * T[q + 1], Y1 = ay + (by - ay) * T[q + 1]; wall(b, X, Y, X1, Y1, Zcm(X, Y), Zcm(X1, Y1), l, sgn, T[q], T[q + 1], Math.hypot(bx - ax, by - ay)); }
          const zc = Zcm(ax, ay) / 100; if (zc > top[b]) top[b] = zc;
        }
        if (k > 1) top[b] = Math.max(top[b], Math.min(zr, top[b] + 9));
      }
      o += m; r++;
    }
  }
  // buildings the survey modelled as free-form triangles
  const mi = g.get('mi') || g.get('mi2'), mv = g.get('mv'), mc = g.get('mc'); // mc: a plain painted surface (copper, steel, marble) where it isn't 0
  // Dark glass drawn by hand (paint 31) comes as loose pieces: triangles that follow each other and touch. Each pane-sized piece gets a number, so it can be lit on its own after dark. Clock hands and thin bars stay 0.
  const pane = mc && !far ? new Int16Array(mc.length) : null; if (pane) for (let a = 0, num = 0; a < mc.length;) {
    if (mc[a] !== 31) { a++; continue; } let e = a, L = [1e9, 1e9, 1e9], H = [-1e9, -1e9, -1e9]; const near = t => [0, 1, 2].every(k => { let lo = 1e9, hi = -1e9; for (let j = 0; j < 3; j++) { const v = k === 2 ? (mv[t * 9 + j * 3 + 2] & W) / 100 : mv[t * 9 + j * 3 + k] * S; lo = Math.min(lo, v); hi = Math.max(hi, v); } return lo <= H[k] + .02 && hi >= L[k] - .02; });
    const take = t => { for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const v = k === 2 ? (mv[t * 9 + j * 3 + 2] & W) / 100 : mv[t * 9 + j * 3 + k] * S; L[k] = Math.min(L[k], v); H[k] = Math.max(H[k], v); } };
    take(e++); while (e < mc.length && mc[e] === 31 && near(e)) take(e++); num = num % 32000 + 1; if (Math.hypot(H[0] - L[0], H[1] - L[1]) > .5 && H[2] - L[2] > .6) pane.fill(num, a, e); a = e;
  }
  // Jefferson Market Library. Replace the four fixed pairs of hands from
  // landmarks3d.jefferson with a horizontal coordinate on each white dial.
  // In tile 44-53 the axis is (-7236,2939) in 2 cm steps, turned 30 degrees.
  const clockId = !far && ox===22250 && oy===26750 ? g.get('bin').indexOf(1082668) : -1;
  if (mi) for (let q = 0, t = 0; q < mi.length; q += 2) {
    const id = mi[q] & W, c = mi[q + 1] & W; M.room(c, c);
    for (let i = 0; i < c; i += 3, t += 3) {
      const a = t * 3, x = [mv[a], mv[a + 3], mv[a + 6]], y = [mv[a + 1], mv[a + 4], mv[a + 7]], z = [mv[a + 2] & W, mv[a + 5] & W, mv[a + 8] & W];
      const ux = (x[1] - x[0]) * S, uy = (y[1] - y[0]) * S, uz = (z[1] - z[0]) / 100, wx = (x[2] - x[0]) * S, wy = (y[2] - y[0]) * S, wz = (z[2] - z[0]) / 100; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz); if (l < 1e-5) continue; nx /= l; ny /= l; nz /= l;
      if (id===clockId && mc && z.every(h=>h>=3520 && h<=3880)) {
        if(mc[t/3]===31)continue;
        if(mc[t/3]===3){
          const first=M.v;
          for(let j=0;j<3;j++){
            const dx=x[j]+7236, dy=y[j]-2939;
            const u=.864*dx-.504*dy, v=.504*dx+.864*dy;
            const right=Math.abs(u)>Math.abs(v)?v*Math.sign(u):-u*Math.sign(v);
            // Negative pane numbers are reserved for dials.
            M.vert(x[j],y[j],z[j]-32768,id,nx,ny,nz,4,3,Math.round(2*right)-500);
          }
          M.tri(first,first+1,first+2); continue;
        }
      }
      const pc = mc ? mc[t / 3] : 0, kd = pc ? 4 : Math.abs(nz) < .2 ? 1 : 3, s = M.v, U = [0, 1, 2].map(j => (y[j] * nx - x[j] * ny) * S), U0 = Math.min(...U), WU = Math.max(...U) - U0, H = Math.max(...z); if (!far && (kd === 3 || kd === 4 && Math.min(z[0], z[1], z[2]) < 250 && Math.abs(nz) > .2)) foot.push([[x[0], y[0], x[1], y[1], x[2], y[2]]]); for (let j = 0; j < 3; j++) { pc > 31 && nz * nz < .04 ? M.vert(x[j], y[j], z[j] - 32768, id, nx, ny, nz, kd, pc, (U[j] - U0) * 20, WU * 50, H * .5) : M.vert(x[j], y[j], z[j] - 32768, id, nx, ny, nz, kd, pc, pane ? pane[t / 3] : 0); if (z[j] / 100 > top[id]) top[id] = z[j] / 100; } M.tri(s, s + 1, s + 2);
    }
  }
  const under = {}; if (shed) { const bin = g.get('bin'); for (let i = 0; i < n; i++) { const s = shed.by.get(bin[i]); if (!s) continue; under[i] = [s.first, s.exp]; shedMesh(M, i, s.bays, base[i] / 20, ox, oy); } }
  return { ...M.done(), n, top, base, foot, rim, under };
}
// 1 m grid of where buildings stand on the ground, so a walker can't pass through walls
function occupancy(foot) {
  const o = new Uint8Array(31250);
  for (const T of foot) { let y0 = 1e9, y1 = -1e9; const O = T[0]; for (let i = 1; i < O.length; i += 2) { const y = O[i] * .02 + 250; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    for (let j = Math.max(0, Math.ceil(y0 - .5)); j <= Math.min(499, y1 - .5); j++) { const yy = (j + .5 - 250) * 50, X = []; for (const P of T) for (let i = 0, n = P.length; i < n; i += 2) { const k = (i + 2) % n, a = P[i + 1], b = P[k + 1]; if ((a > yy) !== (b > yy)) X.push((P[i] + (P[k] - P[i]) * (yy - a) / (b - a)) * .02 + 250); } X.sort((a, b) => a - b); for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.ceil(X[q] - .5)); i <= Math.min(499, X[q + 1] - .5); i++) { const b = j * 500 + i; o[b >> 3] |= 1 << (b & 7); } } }
  return o;
}

function table(g, n, top, far) { // two RGBA32F texels per building
  const h = Math.max(1, Math.ceil(n / 256)), a = new Float32Array(256 * 2 * h * 4), base = g.get('base'), year = g.get('year'), mat = g.get('mat'), src = far ? g.get('ev') : g.get('src'), err = g.get('err'), fl = g.get('fl'), loc = g.get('loc'), us = g.get('us');
  for (let i = 0; i < n; i++) { const o = (Math.floor(i / 256) * 512 + (i % 256) * 2) * 4; a[o] = base[i] / 20; a[o + 1] = year[i]; a[o + 2] = mat[i]; const own = !far && (src[i] & 3) === 3; a[o + 3] = far ? src[i] : own ? 5 + ((src[i] >> 2) & 3) : (src[i] >> 2) & 3 | ((src[i] & 3) === 1 ? 4 : 0); a[o + 4] = err[i] === 127 || own ? 99 : err[i] / 20; a[o + 5] = fl ? (fl[i] & W) / 10 : 0; a[o + 6] = top[i]; a[o + 7] = (loc ? loc[i] : 0) + (us ? us[i] * 16 : 0); }
  return { data: a, h };
}

function terrain(g, N, cell, S, half, tv = g.get('tv')) { // surface grid with water depth; cut cells on the city line
  const dem = g.get('dem'); if (!dem) return null; const dep = g.get('dep'), tm = g.get('tm'), n1 = N + 1, ex = tv ? tv.length / 2 : 0, pos = new Int16Array((n1 * n1 + ex) * 4), nrm = new Int8Array((n1 * n1 + ex) * 4);
  let lo = 1e9, hi = -1e9; const H = (i, j) => dem[Math.max(0, Math.min(N, j)) * n1 + Math.max(0, Math.min(N, i))] / 20;
  for (let j = 0, k = 0; j < n1; j++) for (let i = 0; i < n1; i++, k++) {
    const z = dem[k], gx = (H(i + 1, j) - H(i - 1, j)) / (cell * (i && i < N ? 2 : 1)), gy = (H(i, j + 1) - H(i, j - 1)) / (cell * (j && j < N ? 2 : 1)), l = 127 / Math.hypot(gx, gy, 1);
    pos[k * 4] = Math.round((i * cell - half) / S); pos[k * 4 + 1] = Math.round((j * cell - half) / S); pos[k * 4 + 2] = z; pos[k * 4 + 3] = dep ? dep[k] : 0; nrm[k * 4] = -gx * l; nrm[k * 4 + 1] = -gy * l; nrm[k * 4 + 2] = l; if (z / 20 < lo) lo = z / 20; if (z / 20 > hi) hi = z / 20;
  }
  let idx = null;
  if (tm) {
    const I = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (tm[j * N + i]) { const a = j * n1 + i; I.push(a, a + 1, a + n1 + 1, a, a + n1 + 1, a + n1); }
    for (let q = 0; q < ex; q++) { const k = n1 * n1 + q, x = tv[q * 2] * S + half, y = tv[q * 2 + 1] * S + half, i = Math.min(N - 1, Math.max(0, Math.floor(x / cell))), j = Math.min(N - 1, Math.max(0, Math.floor(y / cell))), fx = x / cell - i, fy = y / cell - j, a = j * n1 + i, L = A => A[a] * (1 - fx) * (1 - fy) + A[a + 1] * fx * (1 - fy) + A[a + n1] * (1 - fx) * fy + A[a + n1 + 1] * fx * fy;
      pos[k * 4] = tv[q * 2]; pos[k * 4 + 1] = tv[q * 2 + 1]; pos[k * 4 + 2] = Math.round(L(dem)); pos[k * 4 + 3] = dep ? Math.round(L(dep)) : 0; nrm[k * 4 + 2] = 127; }
    for (let q = 0; q < ex; q += 3) { const k = n1 * n1 + q, c = (tv[q * 2 + 2] - tv[q * 2]) * (tv[q * 2 + 5] - tv[q * 2 + 1]) - (tv[q * 2 + 4] - tv[q * 2]) * (tv[q * 2 + 3] - tv[q * 2 + 1]); c > 0 ? I.push(k, k + 1, k + 2) : I.push(k, k + 2, k + 1); }
    idx = Uint32Array.from(I);
  }
  return { pos, nrm, idx, lo, hi, dem };
}
function decks(g, S) { // bridge decks: top, 1.3 m edge, underside
  const sv = g.get('sv'); if (!sv) return null; const si = g.get('si'), se = g.get('se'), sl = g.get('sl'), n = sv.length / 3, M = new Mesh(n * 2 + se.length * 2 + 16), T = 130; let hi = 0;
  M.room(n * 2 + se.length * 2, si.length * 2 + se.length * 3);
  const N = new Float32Array(n * 3);
  for (let q = 0; q < si.length; q += 3) { const [a, b, c] = [si[q] & W, si[q + 1] & W, si[q + 2] & W].map(i => i * 3); const ux = (sv[b] - sv[a]) * S, uy = (sv[b + 1] - sv[a + 1]) * S, uz = (sv[b + 2] - sv[a + 2]) / 100, wx = (sv[c] - sv[a]) * S, wy = (sv[c + 1] - sv[a + 1]) * S, wz = (sv[c + 2] - sv[a + 2]) / 100; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; } for (const i of [a, b, c]) { N[i] += nx; N[i + 1] += ny; N[i + 2] += nz; } }
  for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; M.vert(sv[i * 3], sv[i * 3 + 1], sv[i * 3 + 2] - s * T, sl ? sl[i] : 0, s ? 0 : N[i * 3] / l, s ? 0 : N[i * 3 + 1] / l, s ? -1 : (N[i * 3 + 2] / l || 1), s ? 1 : 0); if (sv[i * 3 + 2] / 100 > hi) hi = sv[i * 3 + 2] / 100; }
  for (let q = 0; q < si.length; q += 3) { const a = si[q] & W, b = si[q + 1] & W, c = si[q + 2] & W; const cr = (sv[b * 3] - sv[a * 3]) * (sv[c * 3 + 1] - sv[a * 3 + 1]) - (sv[c * 3] - sv[a * 3]) * (sv[b * 3 + 1] - sv[a * 3 + 1]); if (cr > 0) { M.tri(a, b, c); M.tri(n + a, n + c, n + b); } else { M.tri(a, c, b); M.tri(n + a, n + b, n + c); } }
  for (let q = 0; q < se.length; q += 2) { const a = (se[q] & W) * 3, b = (se[q + 1] & W) * 3, dx = sv[b] - sv[a], dy = sv[b + 1] - sv[a + 1], l = Math.hypot(dx, dy); if (l < .5) continue; const nx = dy / l, ny = -dx / l, id = sl ? sl[a / 3] : 0; const A = M.vert(sv[a], sv[a + 1], sv[a + 2] - T, id, nx, ny, 0, 1), B = M.vert(sv[b], sv[b + 1], sv[b + 2] - T, id, nx, ny, 0, 1), C = M.vert(sv[b], sv[b + 1], sv[b + 2], id, nx, ny, 0, 1), D = M.vert(sv[a], sv[a + 1], sv[a + 2], id, nx, ny, 0, 1); M.tri(A, B, C); M.tri(A, C, D); }
  return { ...M.done(), hi };
}
const PARKY = new Set([0, 1, 2, 13, 14, 15, 19, 23, 25, 26, 27]);
function ground(g) { // flat paint polygons, in paint order
  const gc = g.get('gc'); if (!gc) return null; const gn = g.get('gn'), gh = g.get('gh'), gv = g.get('gv'), n = gv.length / 2, pos = new Int16Array(n * 2 + 8), cls = new Uint8Array(n * 4 + 16); let I = new Uint32Array(n * 3 + 6), t = 6, o = 0, r = 0, road = false; pos.set(gv); pos.set([-12500, -12500, 12500, -12500, 12500, 12500, -12500, 12500], n * 2); I.set([n, n + 1, n + 2, n, n + 2, n + 3]);
  while (r < gc.length) { let q = r + 1, m = gn[r] & W; const s = o, H = []; while (q < gc.length && gh[q]) { H.push(m); m += gn[q] & W; q++; } const e = earcut(gv.subarray(s * 2, (s + m) * 2), H.length ? H : null, 2); if (t + e.length > I.length) { const J = new Uint32Array(Math.max(I.length * 2, t + e.length)); J.set(I); I = J; } for (let i = 0; i < e.length; i++) I[t++] = s + e[i]; if (!PARKY.has(gc[r])) road = true; const c = gc[r] === 27 && !road ? 28 : gc[r]; for (let i = 0; i < m; i++) cls[(s + i) * 4] = c; o += m; r = q; } // 28 is a whole park. Planted medians have its color, but they go on after the streets
  // parks, open space and cemeteries go first, so the land cover survey can be painted between them and the mapped streets
  const J = new Uint32Array(t), first = c => c === 1 || c === 2 || c === 23 || c === 28; let na = 6, a = 6; J.set(I.subarray(0, 6)); for (let i = 6; i < t; i += 3) if (first(cls[I[i] * 4])) na += 3; let b = na;
  for (let i = 6; i < t; i += 3) { const f = first(cls[I[i] * 4]); J[f ? a : b] = I[i]; J[f ? a + 1 : b + 1] = I[i + 1]; J[f ? a + 2 : b + 2] = I[i + 2]; if (f) a += 3; else b += 3; }
  return { pos, cls, idx: J, na };
}
// the land cover survey, one class per square metre: rows packed two to a byte, each stored as its difference from the one below
async function cover(i, j) {
  const r = await get(`c/${i}-${j}.bin`); if (!r.ok) return null; const d = new Uint8Array(await gunzip(await r.arrayBuffer())), n = 500, o = new Uint8Array(n * n); if (d.length !== n * n / 2) return null;
  for (let k = n / 2; k < d.length; k++) d[k] ^= d[k - n / 2]; for (let k = 0; k < d.length; k++) { o[k * 2] = d[k] & 15; o[k * 2 + 1] = d[k] >> 4; } return o;
}
const lerpDem = (dem, x, y) => { const u = Math.max(0, Math.min(124.999, (x + 250) / 4)), v = Math.max(0, Math.min(124.999, (y + 250) / 4)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * 126 + i; return (dem[k] * (1 - a) * (1 - b) + dem[k + 1] * a * (1 - b) + dem[k + 126] * (1 - a) * b + dem[k + 127] * a * b) / 20; };

const buffers = o => { const s = new Set(); const w = x => { if (ArrayBuffer.isView(x)) s.add(x.buffer); else if (x && typeof x === 'object') Object.values(x).forEach(w); }; w(o); return [...s]; };

// A crown the laser found over the middle of a road is either something else (a truck, a light pole, a
// parked plane) or branches reaching out from beside it. It is kept, as branches without a trunk, if it
// is over 14 feet tall and touches a tree of similar height beside the road. bake/roadtrees.py counts them.
// Rasterize the tile's painted road polygons once in the worker. Keep every surveyed
// tree, and err on the side of keeping canopy at curbs, islands and tile seams.
let roadPixels;
function roadMask(g) {
  const gc=g.get('gc');
  if (!gc || !(gc.includes(8) || gc.includes(10))) return null;
  const gn=g.get('gn'), gh=g.get('gh'), v=g.get('gv'), mask=roadPixels ||= new Uint8Array(500*500);
  mask.fill(0);
  let offset=0;
  for (let r=0; r<gc.length;) {
    const first=r, start=offset;
    do { offset+=(gn[r++]&W)*2; } while (r<gc.length && gh[r]);
    const c=gc[first];
    if (c<8) continue;
    let lo=12500, hi=-12500;
    for(let i=start+1;i<offset;i+=2){ lo=Math.min(lo,v[i]); hi=Math.max(hi,v[i]); }
    const xs=[];
    for(let row=Math.max(0,Math.ceil(lo/50+249.5));row<500 && row<hi/50+249.5;row++){
      const y=(row-249.5)*50;
      xs.length=0;
      let a=start;
      for(let ring=first;ring<r;ring++){
        const end=a+(gn[ring]&W)*2;
        for(let i=a,j=end-2;i<end;j=i,i+=2) {
          if((v[i+1]>y)!==(v[j+1]>y)) xs.push(v[i]+(v[j]-v[i])*(y-v[i+1])/(v[j+1]-v[i+1]));
        }
        a=end;
      }
      xs.sort((a,b)=>a-b);
      for(let i=1;i<xs.length;i+=2) mask.fill(+(c===8||c===10),
        row*500+Math.max(0,Math.ceil(xs[i-1]/50+249.5)),row*500+Math.min(500,Math.ceil(xs[i]/50+249.5)));
    }
  }
  return (x,y)=>{
    const i=Math.floor(x+250), j=Math.floor(y+250);
    if(i<2||j<2||i>=498||j>=498) return false;
    const k=j*500+i;
    return mask[k]&&mask[k-2]&&mask[k+2]&&mask[k-1000]&&mask[k+1000];
  };
}

// condominiums that hold only businesses, by city building class: tiles.py's use() has the same rule
const OFFICE = 149, FLOORS = new Set([145, 150, 153]), SHOP = new Set([154, 157, 158]), INN = new Set([148, 152]);
function condos(g) { const c = g.get('cls'), u = g.get('us'), f = g.get('fl'); if (!c || !u) return; for (let i = 0; i < u.length; i++) { const k = c[i] & 65535, z = g.get('fc')?.[i]; if (k < 145 || k > 158 || z === 1) continue; if (k === OFFICE) u[i] = 3; else if (FLOORS.has(k)) u[i] = (f[i] & 65535) >= 70 ? 3 : 4; else if (SHOP.has(k)) u[i] = 4; else if (INN.has(k)) u[i] = 5; } }
// wall colors from facades.py, in the order each square lists its buildings
let WALLS = null; const walls = () => WALLS ??= get('facade.bin?v=e6f6204e').then(async r => { if (!r.ok) throw new Error('facade'); const b = await gunzip(await r.arrayBuffer()), n = new DataView(b.buffer, b.byteOffset).getUint32(0, true); return { at: JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), b: b.subarray(4 + n) }; }).catch(() => { WALLS = null; return null; });
let MIXED = null; const mixed = () => MIXED ??= get('mixed.bin?v=0992707e').then(async r => { if (!r.ok) throw new Error('mixed'); const b = await gunzip(await r.arrayBuffer()), n = new DataView(b.buffer, b.byteOffset).getUint32(0, true); return { at: JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), b: b.subarray(4 + n) }; }).catch(() => { MIXED = null; return null; });
async function near(url) {
  const [ti, tj] = url.match(/(\d+)-(\d+)\.bin/).slice(1).map(Number), [res, shed, wall, mx, cov] = await Promise.all([get(url), sheds(), walls(), mixed(), cover(ti, tj).catch(() => null)]); if (!res.ok) throw new Error(res.status + ' ' + url);
  const g = open(await gunzip(await res.arrayBuffer())), out = {};
  const b = buildings(g, .02, false, shed, ti * 500 + 250, tj * 500 + 250);
  const wa = wall?.at[ti + '-' + tj], mm = g.get('mat'); if (wa && mm?.length === wa[1]) for (let i = 0; i < mm.length; i++) if (!mm[i]) mm[i] = wall.b[wa[0] + i];
  if (b && g.get('us')) { const c = g.get('cls'), u = g.get('us'); for (let i = 0; i < u.length; i++) { const k = c[i] & 65535; if (k === 101 || k === 102) u[i] = 7; } } // churches, synagogues, mosques and temples get tall windows
  condos(g); { const a = mx?.at[ti + '-' + tj], u = g.get('us'); if (a && u?.length === a[1]) for (let i = 0; i < u.length; i++) u[i] = mx.b[a[0] + i] || u[i]; } // shops under something else
  if (b) { const t = table(g, b.n, b.top, false); out.b = { pos: b.pos, nrm: b.nrm, wal: b.wal, tb: b.tb, idx: b.idx, n: b.n, tab: t.data, tabh: t.h }; out.info = {}; for (const k of ['bin', 'base', 'year', 'cls', 'fl', 'mat', 'src', 'tank', 'err', 'fc', 'gr']) out.info[k] = g.get(k).slice(); out.info.top = b.top; out.info.shed = b.under; out.info.shedAsof = shed?.asof; const O = out.info.occ = occupancy(b.foot), R = []; for (let i = 0; i < b.rim.length; i += 3) { const x = b.rim[i + 1], y = b.rim[i + 2], k = (y | 0) * 500 + (x | 0); if (x >= 0 && y >= 0 && x < 500 && y < 500 && O[k >> 3] >> (k & 7) & 1) continue; R.push(b.rim[i], Math.round(x * 20), Math.round(y * 20)); } out.info.rim = Int16Array.from(R); }
  const tv = g.get('tv'); if (tv) for (let i = 0; i < tv.length; i++) tv[i] -= 12500; // stored from the square's corner, drawn from its center
  const t = terrain(g, 125, 4, .02, 250, tv); if (t) { out.t = { pos: t.pos, nrm: t.nrm, idx: t.idx, lo: t.lo, hi: t.hi }; out.dem = t.dem; }
  out.g = ground(g); if (cov) out.cov = cov; const s = decks(g, .02); if (s) out.s = s;
  const tx = g.get('tx'), dem = out.dem;
  if (tx && dem) {
    const n=tx.length/2, p=new Float32Array(n*4), q=new Uint8Array(n*4);
    const th=g.get('th'), tr=g.get('tr'), ts=g.get('ts'), tp=g.get('tp'), td=g.get('td'), species=new Uint8Array(n);
    const road=ts.some(v=>(v&3)===2) ? roadMask(g) : null;
    const inRoad=road && new Uint8Array(n), cells=new Map(), cell=(x,y)=>Math.floor(x/12)*4096+Math.floor(y/12);
    if(road) for(let i=0;i<n;i++) {
      const x=tx[i*2]*.05, y=tx[i*2+1]*.05;
      if((ts[i]&3)===2 && road(x,y)) { inRoad[i]=1; continue; }
      const k=cell(x,y), a=cells.get(k); if(a) a.push(i); else cells.set(k,[i]);
    }
    const reaches=i=>{ // does this crown touch one beside the road?
      const x=tx[i*2]*.05, y=tx[i*2+1]*.05;
      for(let u=-12;u<=12;u+=12) for(let v=-12;v<=12;v+=12) for(const k of cells.get(cell(x+u,y+v))||[])
        if(th[k]>.6*th[i] && Math.hypot(tx[k*2]*.05-x,tx[k*2+1]*.05-y)<(tr[k]+tr[i])*.1) return true;
      return false;
    };
    let count=0;
    for(let i=0;i<n;i++) {
      const x=tx[i*2]*.05, y=tx[i*2+1]*.05;
      const over=road && inRoad[i];
      if(over && (th[i]<22 || !reaches(i))) continue; // 22 is just over 14 feet
      const j=count++*4;
      p[j]=x; p[j+1]=y; p[j+2]=lerpDem(dem,x,y); p[j+3]=th[i]/5;
      species[count-1]=tp[i]; // same compaction as p and q after road filtering
      let k=KIND[tp[i]]||0;
      if(ts[i]&4 && k!==16) k=15;
      q[j]=tr[i]; q[j+1]=ts[i]|k<<3; q[j+2]=over?255:td[i]; q[j+3]=(i*73)&255;
    }
    if(count) out.tr={p:p.subarray(0,count*4), q:q.subarray(0,count*4),species:species.subarray(0,count)};
  }
  const px = g.get('px');
  if (px && dem) { const pk = g.get('pk'), pa = g.get('pa'), n = px.length / 2, p = new Float32Array(n * 4), an = new Float32Array(n); let c = 0; for (let i = 0; i < n; i++) { if (pk[i] === 6) continue; const x = px[i * 2] * .02, y = px[i * 2 + 1] * .02; p[c * 4] = x; p[c * 4 + 1] = y; p[c * 4 + 2] = lerpDem(dem, x, y); p[c * 4 + 3] = pk[i]; an[c] = pa[i] / 1e4; c++; } out.p = p.slice(0, c * 4); out.pr = an.slice(0, c); }
  out.hi = Math.max(t ? t.hi : 0, s ? s.hi : 0, b ? Math.max(...Array.from(b.top, (h, i) => h + b.base[i] / 20)) : 0) + 30; return out;
}
function boxes(g) {
  const bx = g.get('bx'); if (!bx) return null; const n = bx.length / 2, a = new Int16Array(n * 4), b = new Uint8Array(n * 4), c = new Uint8Array(n * 4), bw = g.get('bw'), ba = g.get('ba'), bh = g.get('bh'), bb = g.get('bb'), by = g.get('by'), bm = g.get('bm'), be = g.get('be'), br = g.get('br'), bl = g.get('bl'), bu = g.get('bu');
  for (let i = 0; i < n; i++) { a[i * 4] = bx[i * 2]; a[i * 4 + 1] = bx[i * 2 + 1]; a[i * 4 + 2] = bb[i]; a[i * 4 + 3] = bh[i]; b[i * 4] = bw[i * 2]; b[i * 4 + 1] = bw[i * 2 + 1]; b[i * 4 + 2] = ba[i]; b[i * 4 + 3] = bl[i] | (be[i] & 7) << 4; c[i * 4] = by[i]; c[i * 4 + 1] = bm[i]; c[i * 4 + 2] = br[i] + 128; c[i * 4 + 3] = bu ? bu[i] : 0; }
  // Bound the actual buildings, including the full diagonal of rotated
  // footprints. Many waterfront tiles have buildings in only one corner.
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=0;i<a.length;i+=4) {
    const x=a[i]*.05, y=a[i+1]*.05, z=a[i+2]*.05;
    const r=(b[i]+b[i+1])*.125+1;
    x0=Math.min(x0,x-r); x1=Math.max(x1,x+r);
    y0=Math.min(y0,y-r); y1=Math.max(y1,y+r);
    z0=Math.min(z0,z-1); z1=Math.max(z1,z+a[i+3]*.125+1);
  }
  return { a, b, c, n, bounds:[x0,y0,z0,x1,y1,z1] };
}
async function far(buf) {
  const g = open(await gunzip(buf)), out = {}; const b = buildings(g, .05, true); if (b) { const t = table(g, b.n, b.top, true); out.b = { pos: b.pos, nrm: b.nrm, idx: b.idx, n: b.n, tab: t.data, tabh: t.h }; }
  const t = terrain(g, 32, 62.5, .05, 1000); if (t) { out.t = { pos: t.pos, nrm: t.nrm, idx: t.idx }; out.dem = t.dem; } out.s = decks(g, .05); out.x = boxes(g); return out;
}
async function points(url) {
  const res = await get(url); if (!res.ok) throw new Error(res.status + ' ' + url); const g = open(await gunzip(await res.arrayBuffer())), v = g.get('v'), q = g.get('q'), n = v.length / 3, p = new Int16Array(n * 4); for (let i = 0; i < n; i++) { p[i * 4] = v[i * 3]; p[i * 4 + 1] = v[i * 3 + 1]; p[i * 4 + 2] = v[i * 3 + 2]; p[i * 4 + 3] = q ? q[i] : 0; } return { p, n };
}
async function span(url) { // a suspension bridge: painted triangles, then bars
  const r = await get(url); if (!r.ok) throw new Error(r.status + ' ' + url); const d = await gunzip(await r.arrayBuffer()), b = d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength), [t, n] = new Uint32Array(b, 0, 2), pos = new Float32Array(b, 16, t * 9), bar = new Float32Array(b, 16 + t * 36, n * 7), k = new Uint8Array(b, 16 + t * 36 + n * 28, n * 3), c = new Uint8Array(b, 16 + t * 36 + n * 31, t), nrm = new Int8Array(t * 9), m = new Uint8Array(t * 3);
  for (let i = 0; i < t; i++) { const p = i * 9, ax = pos[p + 3] - pos[p], ay = pos[p + 4] - pos[p + 1], az = pos[p + 5] - pos[p + 2], bx = pos[p + 6] - pos[p], by = pos[p + 7] - pos[p + 1], bz = pos[p + 8] - pos[p + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = 127 / (Math.hypot(x, y, z) || 1); for (let j = 0; j < 9; j += 3) { nrm[p + j] = x * l; nrm[p + j + 1] = y * l; nrm[p + j + 2] = z * l; } m.fill(c[i], i * 3, i * 3 + 3); }
  return { pos: pos.slice(), nrm, m, bar: bar.slice(), k: k.slice(), n, t };
}
async function apron(url) { const g = open(await gunzip(await (await get(url)).arrayBuffer())); return Object.fromEntries(['xy', 'd', 'i', 'ex', 'ed'].map(k => [k, g.get(k)])); }
async function jersey(url) { const g = open(await gunzip(await (await get(url)).arrayBuffer())); return Object.fromEntries(['xy', 'z', 'i', 'ih', 'd', 'e', 'ez'].map(k => [k, g.get(k)])); }
async function edge(url) { const g = open(await gunzip(await (await get(url)).arrayBuffer())); return { xy: g.get('xy'), z: g.get('z'), d: g.get('d'), n: g.get('n') }; }

// variable-length whole numbers, stored as differences unless plain
function vint(b, st = 1, plain = false) {
  let n = 0; for (let i = 0; i < b.length; i++) if (b[i] < 128) n++; const o = new Int32Array(n), a = new Int32Array(st);
  for (let i = 0, q = 0, k = 0; q < n; q++) { let v = 0, s = 0, c; do { c = b[i++]; v |= (c & 127) << s; s += 7; } while (c > 127); v = (v >>> 1) ^ -(v & 1); if (plain) o[q] = v; else { a[k] += v; o[q] = a[k]; if (++k === st) k = 0; } } return o;
}
const starts = n => { const o = new Uint32Array(n.length + 1); for (let i = 0; i < n.length; i++) o[i + 1] = o[i] + n[i]; return o; };
async function service(url) { // timetable: paths, stopping patterns, trips
  const res = await get(url); if (!res.ok) throw new Error(res.status + ' ' + url); const g = open(await gunzip(await res.arrayBuffer())), V = (k, s, p) => vint(g.get(k), s, p), o = { h: { ...g.h, s: 0 } };
  const fv = V('fv', 3), n = fv.length / 3; o.fo = starts(V('fn', 1, true)); o.F = Float32Array.from(fv, x => x / 10); o.cl = new Float32Array(n); o.fk = g.get('fk').slice(); for (let p = 0; p + 1 < o.fo.length; p++) { let s = 0; for (let i = o.fo[p] + 1; i < o.fo[p + 1]; i++) { s += Math.hypot(o.F[i * 3] - o.F[i * 3 - 3], o.F[i * 3 + 1] - o.F[i * 3 - 2]); o.cl[i] = s; } }
  o.pp = V('pp', 1, true); o.pr = V('pr', 1, true); o.ph = V('ph', 1, true); o.pn = V('pn', 1, true); o.po = starts(o.pn); o.ps = V('ps'); o.pd = Float32Array.from(V('pd'), x => x / 10); o.pa = Float32Array.from(V('pa'), x => x / 8000); const b = V('pb', 1, true); o.pb = Float32Array.from(o.pa, (x, i) => x + b[i] / 8000);
  o.to = starts(V('tn', 1, true)); o.ts = V('ts').map(x => x * o.h.step); o.td = V('td').map(x => x * o.h.step); o.tk = g.get('tk').slice(); o.tp = new Uint16Array(o.ts.length); for (let p = 0; p + 1 < o.to.length; p++) o.tp.fill(p, o.to[p], o.to[p + 1]);
  if (g.has('kv')) { // tracks and station outlines as line segments
    const seg = (cnt, v, col, close) => { const S = []; let k = 0; cnt.forEach((c, j) => { for (let i = 0; i < (close ? c : c - 1); i++) { const a = k + i, b = k + (i + 1) % c; S.push(v[a * 3] / 10, v[a * 3 + 1] / 10, v[a * 3 + 2] / 10, v[b * 3] / 10, v[b * 3 + 1] / 10, v[b * 3 + 2] / 10, ...col(a, j)); } k += c; }); return new Float32Array(S); };
    const kc = g.get('kc'), kk = g.get('kk'); o.seg = seg(V('kn', 1, true), V('kv', 3), i => [kc[i], kk[i]], false); o.out = seg(V('en', 1, true), V('ev', 3), () => [254, 0], true);
  }
  return o;
}
async function tanks(url) { const g = open(await gunzip(await (await get(url)).arrayBuffer())), v = vint(g.get('v'), 6), n = v.length / 6; return { n, a: Float32Array.from({ length: n * 4 }, (_, i) => v[(i >> 2) * 6 + [0, 1, 5, 2][i & 3]] / 10), b: Float32Array.from({ length: n * 2 }, (_, i) => i & 1 ? v[(i >> 1) * 6 + 4] / 100 : v[(i >> 1) * 6 + 3] / 10) }; }

onmessage = async e => {
  const m = e.data; try {
    const r = m.t === 'blocks' ? (await import('./blockdata.js')).unpackBlocks((await gunzip(await (await get(m.url)).arrayBuffer())).buffer) :
      m.t === 'near' ? await near(m.url) : m.t === 'far' ? await far(m.buf) : m.t === 'pts' ? await points(m.url) : m.t === 'span' ? await span(m.url) : m.t === 'edge' ? await edge(m.url) : m.t === 'apron' ? await apron(m.url) : m.t === 'nj' ? await jersey(m.url) : m.t === 'svc' ? await service(m.url) : m.t === 'wet' ? await wet(m.url) : m.t === 'tanks' ? await tanks(m.url) : m.t === 'box' ? boxes(open(await gunzip(await (await get(m.url)).arrayBuffer()))) : m.t === 'json' ? JSON.parse(new TextDecoder().decode(await gunzip(await (await get(m.url)).arrayBuffer()))) : null;
    postMessage({ id: m.id, r }, m.t === 'json' ? [] : buffers(r));
  } catch (err) { postMessage({ id: m.id, e: String(err) }); }
};
postMessage({ up: 1 });
