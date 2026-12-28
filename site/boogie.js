// The city as a moving painting, after Mondrian's "Broadway Boogie Woogie." Streets snap to a square grid turned to match the streets in view.
// Everything that moves lights the square it is in. bake/boogie.py makes the street lines; the color planes come from the joined blocks in blocks.bin.
import { light } from './flow.js';
const C0 = 24000, INK = { white: [244, 240, 228], yellow: [246, 201, 25], red: [204, 38, 28], blue: [28, 62, 160], gray: [196, 196, 188], water: [178, 205, 226], park: [196, 217, 170], out: [226, 222, 209], ink: [24, 24, 22], foot: [112, 112, 106] }, RAD = Math.PI / 180;
const css = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`, hash = n => { let t = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); t = Math.imul(t ^ t >>> 12, 0x297a2d39); return ((t ^ t >>> 15) >>> 0) / 4294967296; };
const PLANE = [null, 'yellow', 'red', 'blue', 'yellow', 'gray', 'gray'];
const unzip = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
export function boogie({ canvas, st, roads, folk, mv, size, poke }) {
  const me = { ready: false, cell: 16 }, x = canvas.getContext('2d', { alpha: false }); let S = null, B = null, G = null, M = null, loading = null, key = '', shown = 0; const lit = new Map();
  async function load() {
    const [a, b, m] = await Promise.all([unzip('boogie.bin'), unzip('blocks.bin'), unzip('boogiemap.bin').catch(() => null)]);
    { const [n, m] = new Uint32Array(a, 0, 2), len = new Uint16Array(a, 8, n), o = 8 + n * 2 + (n % 2) * 2, xy = new Uint16Array(a, o, m * 2), k = new Uint8Array(a, o + m * 4, n), at = new Uint32Array(n + 1), box = new Float32Array(n * 4); for (let i = 0; i < n; i++) { at[i + 1] = at[i] + len[i]; let q = [1e9, 1e9, -1e9, -1e9]; for (let j = at[i]; j < at[i + 1]; j++) { const X = xy[j * 2], Y = xy[j * 2 + 1]; q = [Math.min(q[0], X), Math.min(q[1], Y), Math.max(q[2], X), Math.max(q[3], Y)]; } box.set(q, i * 4); } S = { n, at, xy, k, box }; } if (m) { const H = new DataView(m).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(m, 4, H))); M = { ...h, of: new Uint16Array(m.slice(4 + H, 4 + H + S.n * 2)), a: new Uint8Array(m, 4 + H + S.n * 2) }; }
    { const H = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, H))); let o = 4 + H; const read = (T, n) => { const v = new T(b, o, n); o += v.byteLength; return v; }, xy = read(Uint16Array, h.v * 2), z = read(Uint16Array, h.n); read(Int16Array, h.n); const len = read(Uint8Array, h.n), use = read(Uint8Array, h.n), at = new Uint32Array(h.n + 1), mid = new Uint16Array(h.n * 2); for (let i = 0; i < h.n; i++) { at[i + 1] = at[i] + len[i]; let X = 0, Y = 0; for (let j = at[i]; j < at[i + 1]; j++) { X += xy[j * 2]; Y += xy[j * 2 + 1]; } mid[i * 2] = X / len[i]; mid[i * 2 + 1] = Y / len[i]; } B = { n: h.n, xy, z, use, at, mid }; }
    me.ready = true; poke();
  }
  me.want = () => loading ||= load().then(() => true, () => { loading = null; return false; });
  // the direction most of the streets around a point run, within a quarter turn
  me.bearing = (X, Y, r) => {
    if (!S) return null;
    // A straight avenue may run for miles with no vertex in the view.
    // Weight only the part of each segment inside the local circle.
    const lengths = new Float64Array(90), bearings = [];
    for (let i = 0; i < S.n; i++) {
      const b = i * 4;
      if (S.box[b] > X + r || S.box[b + 2] < X - r || S.box[b + 1] > Y + r || S.box[b + 3] < Y - r) continue;
      for (let j = S.at[i] * 2; j < (S.at[i + 1] - 1) * 2; j += 2) {
        const x = S.xy[j], y = S.xy[j + 1], dx = S.xy[j + 2] - x, dy = S.xy[j + 3] - y;
        const L = Math.hypot(dx, dy);
        if (!L) continue;
        const across = ((X - x) * dy - (Y - y) * dx) / L;
        if (Math.abs(across) >= r) continue;
        const along = ((X - x) * dx + (Y - y) * dy) / L;
        const reach = Math.sqrt(r * r - across * across);
        const length = Math.min(L, along + reach) - Math.max(0, along - reach);
        if (length <= 0) continue;
        const angle = (Math.atan2(dx, dy) / RAD + 180) % 90;
        lengths[Math.round(angle) % 90] += length;
        bearings.push(angle, length);
      }
    }
    if (!bearings.length) return null;
    // Average the dominant grid without pulling it toward diagonal streets.
    let axis = 0, best = 0;
    for (let i = 0; i < 90; i++) {
      const weight = lengths[(i + 89) % 90] + lengths[i] + lengths[(i + 1) % 90];
      if (weight > best) { axis = i; best = weight; }
    }
    let sum = 0, total = 0;
    for (let i = 0; i < bearings.length; i += 2) {
      const delta = (bearings[i] - axis + 135) % 90 - 45;
      if (Math.abs(delta) > 3) continue;
      sum += delta * bearings[i + 1];
      total += bearings[i + 1];
    }
    return axis + sum / total;
  };
  function scale() { const [W, H] = size(), fov = (W < H ? 46 : 34) * RAD, mpp = 2 * st.d * Math.tan(fov / 2) / H, px = Math.max(12, Math.min(22, Math.min(W, H) / 36)), want = px * mpp, c = 8 * 2 ** (Math.round(Math.log2(want / 8) * 2) / 2); return { W, H, mpp, c }; }
  // turn the map onto the grid: streets first, main ones before side streets, then a color plane for the biggest building on each patch
  function layout({ W, H, mpp, c }) {
    const a = st.az * RAD, rx = Math.cos(a), ry = -Math.sin(a), ux = Math.sin(a), uy = Math.cos(a), cu = ((st.x - C0) * rx + (st.y - C0) * ry) / c, cv = ((st.x - C0) * ux + (st.y - C0) * uy) / c, hw = W * mpp / c / 2, hh = H * mpp / c / 2, k = [Math.floor((cu - hw) / 6) * 6 - 6, Math.floor((cv - hh) / 6) * 6 - 6, Math.ceil((cu + hw) / 6) * 6 + 6, Math.ceil((cv + hh) / 6) * 6 + 6], id = [c, st.az.toFixed(2), ...k].join(); if (id === key) return; key = id;
    const [u0, v0, u1, v1] = k, w = u1 - u0, h = v1 - v0, road = new Uint8Array(w * h), way = new Uint8Array(w * h), own = new Int32Array(w * h).fill(-1), R = Math.hypot(w, h) * c / 2 + 200, U = (X, Y) => ((X - C0) * rx + (Y - C0) * ry) / c, V = (X, Y) => ((X - C0) * ux + (Y - C0) * uy) / c, inside = (i, j) => i >= u0 && i < u1 && j >= v0 && j < v1, I = (i, j) => (j - v0) * w + i - u0;
    G = { c, u0, v0, u1, v1, w, h, road, way, U, V, I, inside, planes: [] }; const most = c <= 19 ? 2 : c <= 50 ? 1 : 0;
    const paint = (i, j, d, o) => { if (!inside(i, j)) return; const q = I(i, j); if (road[q]) { if (own[q] !== o) way[q] |= d; return; } for (const s of [-1, 1]) { const e = d === 1 ? I(i, j + s) : I(i + s, j); if ((d === 1 ? inside(i, j + s) : inside(i + s, j)) && road[e] && way[e] === d && own[e] !== o) return; } road[q] = 1; way[q] = d; own[q] = o; };
    const trace = (n, P, o, side) => { let ci = null, cj = 0; for (let j = 0; j < n - 1; j++) { const [X, Y] = P(j), [X2, Y2] = P(j + 1), a0 = U(X, Y), b0 = V(X, Y), da = U(X2, Y2) - a0, db = V(X2, Y2) - b0, L = Math.hypot(da, db); if (L < 1e-6) continue; if (side && Math.min(Math.abs(da), Math.abs(db)) / L > .34) { ci = null; continue; } const m = Math.ceil(L * 2); for (let t = 0; t <= m; t++) { const p = a0 + da * t / m, q = b0 + db * t / m; if (ci === null) { ci = Math.floor(p); cj = Math.floor(q); paint(ci, cj, Math.abs(da) > Math.abs(db) ? 1 : 2, o); } for (let g = 0; g < 3; g++) { const ex = p - ci - .5, ey = q - cj - .5; if (Math.abs(ex) > .78 && Math.abs(ex) >= Math.abs(ey)) { ci += Math.sign(ex); paint(ci, cj, 1, o); } else if (Math.abs(ey) > .78) { cj += Math.sign(ey); paint(ci, cj, 2, o); } else break; } } } };
    // water, parks and the city's edge, squared off to the grid
    const land = G.land = new Uint8Array(w * h); if (M) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = (u0 + i + .5) * c, q = (v0 + j + .5) * c, X = Math.floor((C0 + p * rx + q * ux) / M.c), Y = Math.floor((C0 + p * ry + q * uy) / M.c); land[j * w + i] = X < 0 || Y < 0 || X >= M.n || Y >= M.n ? 3 : M.a[Y * M.n + X]; }
    const cx = st.x, cy = st.y; if (c > 50 && mv.sub) { me.lines ||= subway(); me.lines.forEach((l, i) => trace(l.length, j => l[j], 1e6 + i, false)); }
    for (let i = 0; i < S.n; i++) { if (S.k[i] > most) break; const b = i * 4; if (S.box[b] > cx + R || S.box[b + 2] < cx - R || S.box[b + 1] > cy + R || S.box[b + 3] < cy - R) continue; const o = S.at[i]; trace(S.at[i + 1] - o, j => [S.xy[(o + j) * 2], S.xy[(o + j) * 2 + 1]], i, S.k[i] === 2); }
    // the tallest building shapes in each patch of the grid
    const best = new Map(), F = c > 50 ? 5 : 7; for (let i = 0; i < B.n; i++) { const X = B.mid[i * 2], Y = B.mid[i * 2 + 1]; if (Math.abs(X - cx) > R || Math.abs(Y - cy) > R) continue; const a0 = U(X, Y), b0 = V(X, Y); if (!inside(Math.floor(a0), Math.floor(b0))) continue; let A = 0; for (let j = B.at[i], e = B.at[i + 1], p = e - 1; j < e; p = j++) A += B.xy[p * 2] * B.xy[j * 2 + 1] - B.xy[j * 2] * B.xy[p * 2 + 1]; A = Math.abs(A) / 2; const s = A * B.z[i] ** .7, q = Math.floor(a0 / F) + ',' + Math.floor(b0 / F), o = best.get(q); if (land[I(Math.floor(a0), Math.floor(b0))]) continue; if (A > c * c * (c > 50 ? .05 : 1.2) && (!o || s > o.s)) best.set(q, { s, i, a0, b0, A }); }
    // landmarks people know always get a plane, with a name
    const known = new Map(); if (M && c <= 50) for (const l of M.labels) { if (l[3] !== 'l' || Math.abs(l[1] - cx) > R || Math.abs(l[2] - cy) > R) continue; let n = -1, s = 140; for (let i = 0; i < B.n; i++) { const d = Math.hypot(B.mid[i * 2] - l[1], B.mid[i * 2 + 1] - l[2]) - B.z[i] / 40; if (d > 300 || known.has(i)) continue; let within = false; for (let a = B.at[i], b = B.at[i + 1] - 1; a < B.at[i + 1]; b = a++) { const ax = B.xy[a * 2], ay = B.xy[a * 2 + 1], bx = B.xy[b * 2], by = B.xy[b * 2 + 1]; if (ay > l[2] !== by > l[2] && l[1] < (bx - ax) * (l[2] - ay) / (by - ay) + ax) within = !within; } if ((within ? d - 1000 : d) < s) { s = within ? d - 1000 : d; n = i; } } if (n < 0) continue; const a0 = U(l[1], l[2]), b0 = V(l[1], l[2]); if (!inside(Math.floor(a0), Math.floor(b0))) continue; known.set(n, l[0]); for (const [q, o] of best) if (o.i === n) best.delete(q); best.set('l' + n, { s: 1e12, i: n, a0, b0, A: Math.max(c * c * 5, 2500) }); }
    const used = new Uint8Array(w * h); for (const { i, a0, b0, A } of [...best.values()].sort((p, q) => q.s - p.s)) { if (!known.has(i) && (!B.use[i] || hash(i) > .8)) continue;
      let ci = Math.floor(a0), cj = Math.floor(b0); const free = (p, q) => inside(p, q) && !road[I(p, q)] && !used[I(p, q)] && !land[I(p, q)]; if (!free(ci, cj)) { const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(d => free(ci + d[0], cj + d[1])); if (!n) continue; ci += n[0]; cj += n[1]; }
      const goal = Math.max(2, Math.min(34, c > 50 ? 2 + hash(i + 5) * 8 : A / c / c * 1.15)); let l = ci, r = ci, d = cj, t = cj, stop = 0; const row = (q, p0, p1) => { for (let p = p0; p <= p1; p++) if (!free(p, q)) return false; return true; }, col = (p, q0, q1) => { for (let q = q0; q <= q1; q++) if (!free(p, q)) return false; return true; }; // grow a rectangle until it is as big as the building or meets a street
      for (let g = 0; stop < 4 && (r - l + 1) * (t - d + 1) < goal && g < 40; g++) { const s = g % 4, wide = r - l > (t - d) * 2 + 1, tall = t - d > (r - l) * 2 + 1; let ok = false; if (s === 0 && !wide && r - l < 9 && col(r + 1, d, t)) { r++; ok = true; } if (s === 1 && !tall && t - d < 9 && row(t + 1, l, r)) { t++; ok = true; } if (s === 2 && !wide && r - l < 9 && col(l - 1, d, t)) { l--; ok = true; } if (s === 3 && !tall && t - d < 9 && row(d - 1, l, r)) { d--; ok = true; } stop = ok ? 0 : stop + 1; }
      if ((r - l + 1) * (t - d + 1) < 2) continue; for (let q = d; q <= t; q++) for (let p = l; p <= r; p++) used[I(p, q)] = 1; const ink = PLANE[B.use[i]] || 'gray'; G.planes.push({ name: known.get(i), l, d, r: r + 1, t: t + 1, ink, n: i, in: (r - l) > 1 && (t - d) > 1 && B.z[i] > 280 ? ink === 'gray' ? 'white' : 'gray' : null }); }
    // one straight stretch of each street for its name
    G.runs = []; const runs = (d, n1, n2, q) => { for (let a = 0; a < n1; a++) { let s = 0; for (let b = 1; b <= n2; b++) { const p = b < n2 ? q(a, b) : -1, o = q(a, s); if (p >= 0 && road[p] && way[p] & d && own[p] === own[o] && road[o]) continue; if (road[o] && way[o] & d && own[o] < 1e6 && own[o] >= 0 && b - s > 3) G.runs.push({ d, a, s, e: b, o: own[o] }); s = b; } } }; if (M) { runs(1, h, w, (a, b) => a * w + b); runs(2, w, h, (a, b) => b * w + a); G.runs.sort((p, q) => S.k[p.o] - S.k[q.o] || (q.e - q.s) - (p.e - p.s)); }
    lit.clear();
  }
  // names: streets along their bands, landmarks beside their planes, then places wherever there is room
  function names({ W, H, c }, px, sx, sy) {
    if (!M) return; const took = [], F = '"Helvetica Neue",Helvetica,Arial,sans-serif', top = document.querySelector('#brand,header')?.getBoundingClientRect(), hit = (l, t, r, b) => took.some(q => l < q[2] && r > q[0] && t < q[3] && b > q[1]); if (top) took.push([0, 0, top.right + 6, top.bottom + 6]); for (const s of ['#key', '#bar', '#locator', '#cb', '#home']) { const b = document.querySelector(s)?.getBoundingClientRect(); if (b?.width) took.push([b.left - 4, b.top - 4, b.right + 4, b.bottom + 4]); }
    x.textBaseline = 'middle'; x.textAlign = 'center'; const say = (t, X, Y, f, ink, back, pad = 5, turn = false) => { x.font = `700 ${f}px ${F}`; const w = x.measureText(t).width / 2 + pad, h = f * .72, [a, b] = turn ? [h, w] : [w, h]; if (X - a < 4 || X + a > W - 4 || Y - b < 4 || Y + b > H - 4 || hit(X - a - 3, Y - b - 3, X + a + 3, Y + b + 3)) return false; took.push([X - a, Y - b, X + a, Y + b]); if (back) { x.fillStyle = css(INK[back]); x.fillRect(X - a, Y - b, a * 2, b * 2); } x.fillStyle = css(INK[ink]); if (turn) { x.save(); x.translate(X, Y); x.rotate(-Math.PI / 2); x.fillText(t, 0, 1); x.restore(); } else x.fillText(t, X, Y + 1); return true; };
    const said = new Set(), area = k => { for (const [t, X, Y, q, big] of M.labels) if (q === k && !(k === 'p' && big < (c > 220 ? 500 : c > 60 ? 120 : 0)) && !(k !== 'w' && said.has(t))) { const a = sx(G.U(X, Y)), b = sy(G.V(X, Y)); if (a > -50 && a < W + 50 && b > -50 && b < H + 50 && say(t, a, b, k === 'b' ? 22 : k === 'n' ? 15 : 14, k === 'b' ? 'white' : 'ink', k === 'b' ? 'ink' : k === 'w' ? 'water' : k === 'p' ? 'park' : 'white', k === 'b' ? 9 : 6)) said.add(t); } };
    if (c > 220) area('b'); area('w');
    if (c <= 50) for (const p of G.planes) if (p.name) { const X = (sx(p.l) + sx(p.r)) / 2, f = 13; say(p.name, X, sy(p.d) + f * .9, f, 'white', 'ink', 5) || say(p.name, X, sy(p.t) - f * .9, f, 'white', 'ink', 5); }
    if (c > 28 && c <= 220) area('n'); area('p');
    const f = Math.max(10, Math.min(13, px * .72)), seen = new Map(); let n = 0; if (c <= 90) for (const r of G.runs) { if (n > (W < 600 ? 16 : 34)) break; const t = M.names[M.of[r.o]]; if (!t || t === 'Nan' || (seen.get(t) || 0) > 0) continue; x.font = `700 ${f}px ${F}`; const L = x.measureText(t).width + 16; if (r.d === 1) { const Y = sy(G.v0 + r.a + .5), a = Math.max(0, sx(G.u0 + r.s)), b = Math.min(W, sx(G.u0 + r.e)); if (Y < 0 || Y > H || b - a < L) continue; for (const g of [.3, .62, .15, .82]) if (say(t, a + L / 2 + (b - a - L) * g, Y, f, 'ink', 'yellow', 6)) { seen.set(t, 1); n++; break; } } else { const X = sx(G.u0 + r.a + .5), a = Math.max(0, sy(G.v0 + r.e)), b = Math.min(H, sy(G.v0 + r.s)); if (X < 0 || X > W || b - a < L) continue; for (const g of [.62, .35, .85, .15]) if (say(t, X, a + L / 2 + (b - a - L) * g, f, 'ink', 'yellow', 6, true)) { seen.set(t, 1); n++; break; } } }
    if (c > 19 && c <= 28) area('n');
  }
  const letter = v => { const r = v.s.h?.routes?.[v.r ?? v.s.pr?.[v.p]]?.[0] || ''; return v.s.kind === 1 ? ({ GS: 'S', FS: 'S', H: 'S', SI: 'SIR' }[r] || r[0] || '') : ''; };
  const subway = () => { const s = mv.sub, seen = new Set(), out = []; for (let q = 0; q < s.fo.length - 1; q++) { const l = []; let fresh = 0; for (let i = s.fo[q]; i < s.fo[q + 1]; i++) { const X = s.F[i * 3], Y = s.F[i * 3 + 1], e = l[l.length - 1]; if (e && Math.hypot(X - e[0], Y - e[1]) < 90) continue; l.push([X, Y]); const k = Math.round(X / 150) + '_' + Math.round(Y / 150); if (!seen.has(k)) { fresh++; seen.add(k); } } if (l.length > 3 && fresh > 6) out.push(l); } return out; };
  me.draw = now => {
    const z = scale(), { W, H, mpp, c } = z, dpr = Math.min(2, devicePixelRatio || 1); if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); } x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = css(INK.white); x.fillRect(0, 0, W, H); if (!me.ready) return; layout(z);
    const px = c / mpp, cu = G.U(st.x, st.y), cv = G.V(st.x, st.y), sx = u => W / 2 + (u - cu) * px, sy = v => H / 2 - (v - cv) * px, box = (l, d, r, t, e = 0) => { const X = sx(l), Y = sy(t); x.fillRect(X - e, Y - e, sx(r) - X + e * 2, sy(d) - Y + e * 2); }; me.at = (a, b) => [cu + (a - W / 2) / px, cv - (b - H / 2) / px]; me.cell = c;
    for (let j = 0; j < G.h; j++) { let s = 0; for (let i = 1; i <= G.w; i++) { const k = G.land[j * G.w + s]; if (i < G.w && G.land[j * G.w + i] === k) continue; if (k) { x.fillStyle = css(INK[k === 1 ? 'water' : k === 2 ? 'park' : 'out']); box(G.u0 + s, G.v0 + j, G.u0 + i, G.v0 + j + 1, .3); } s = i; } }
    for (const p of G.planes) { const j = (hash(p.n + 3) - .5) * .5; x.fillStyle = css(INK[p.ink]); box(p.l + .12, p.d + .12 + (j > 0 ? j : 0), p.r - .12 + (j < 0 ? j : 0), p.t - .12); if (p.in) { const w = p.r - p.l, h = p.t - p.d, a = w * (.3 + .3 * hash(p.n + 11)), b = h * (.3 + .3 * hash(p.n + 13)), u = p.l + .5 + (w - a - 1) * hash(p.n + 17), v = p.d + .5 + (h - b - 1) * hash(p.n + 19); x.fillStyle = css(INK[p.in]); box(u, v, u + a, v + b); } }
    x.fillStyle = css(INK.yellow); for (let j = G.v0; j < G.v1; j++) { let s = null; for (let i = G.u0; i <= G.u1; i++) { const on = i < G.u1 && G.road[G.I(i, j)]; if (on && s === null) s = i; else if (!on && s !== null) { box(s, j, i, j + 1, .3); s = null; } } }
    // what is in each square now
    const want = new Map(), put = (X, Y, ink, rank, big = 1, t = '') => { let i = Math.floor(G.U(X, Y)), j = Math.floor(G.V(X, Y)); if (!G.inside(i, j)) return; let q = G.I(i, j); if (!G.road[q]) { const a = G.U(X, Y) - i, b = G.V(X, Y) - j, near = [[a, -1, 0], [1 - a, 1, 0], [b, 0, -1], [1 - b, 0, 1]].sort((p, r) => p[0] - r[0]).find(n => n[0] < .6 && G.inside(i + n[1], j + n[2]) && G.road[G.I(i + n[1], j + n[2])]); if (!near) return; q = G.I(i + near[1], j + near[2]); } const o = want.get(q); if (!o || rank > o[1]) want.set(q, [ink, rank, big, t]); };
    const F = roads.sim; if (roads.ready && F && c <= 80) {
      if (F.time !== null) { const done = new Set(); for (const r of F.roads.values()) for (const m of r.marks) { if (m.off < 0 || done.has(m.node)) continue; const p = r.recs.find(q => m.s >= q.start && m.s <= q.start + q.length + 1); if (!p) continue; let k = p.distances.length - 1; while (k > 1 && p.distances[k - 1] > m.s - p.start) k--; const f = (m.s - p.start - p.distances[k - 1]) / Math.max(.01, p.distances[k] - p.distances[k - 1]), X0 = p.points[k * 3 - 3], Y0 = p.points[k * 3 - 2], dx = p.points[k * 3] - X0, dy = p.points[k * 3 + 1] - Y0; if (Math.abs(G.V(X0 + dx, Y0 + dy) - G.V(X0, Y0)) < Math.abs(G.U(X0 + dx, Y0 + dy) - G.U(X0, Y0))) continue; done.add(m.node); const X = X0 + dx * f, Y = Y0 + dy * f; put(X, Y, light(m.g, m.n, m.off, F.time) ? 'yellow' : 'red', 1, .42); } }
      const many = Math.max(1, Math.round(c * c / 90)), foot = new Map(); if (folk.on !== false) for (const p of folk.sim?.all || []) { const i = Math.floor(G.U(p.x, p.y)), j = Math.floor(G.V(p.x, p.y)), k = i + ',' + j, n = (foot.get(k) || 0) + 1; foot.set(k, n); if (n === many) put(p.x, p.y, 'foot', 2, .42); }
      F.each(null, v => { const t = v.c.type, two = t === 2 || t === 7 || t > 12; if (t < 9 && c > 17 && hash((v.c.k || 0) * 1e6 | 0) > 17 / c) return; if (v.c.paint === -1) return put(v.x, v.y, 'yellow', 3); put(v.x, v.y, two ? 'foot' : t === 0 ? 'red' : t > 8 && t < 13 ? (now % 700 < 350 ? 'red' : 'white') : 'blue', two ? 2.5 : t > 8 && t < 13 ? 9 : 4, two ? .42 : 1); });
    }
    for (const v of mv.vis) { const long = v.s.kind === 1 ? 180 : v.s.kind === 2 ? 150 : 0; if (!long) { put(v.x, v.y, v.s === mv.fer ? 'red' : 'blue', 5); continue; } if (c <= 50 && v.kd === 0) continue; const n = Math.max(1, Math.min(9, Math.round(long / c))); for (let k = 0; k < n; k++) { const p = mv.at(v.s, v.s.pp[v.p], Math.max(0, v.d - k * c)); put(p[0], p[1], 'ink', k ? 6 : 7, 1, k ? '' : letter(v)); } }
    const dt = Math.min(200, now - shown); shown = now; const ease = 1 - Math.exp(-dt / 70); for (const [q, w] of want) if (w[1] < 6 && ((q % G.w) + Math.floor(q / G.w) & 1) && [1, -1, G.w, -G.w].some(d => want.get(q + d)?.[0] === w[0])) want.delete(q); // no long runs of one color
    for (const [q, [ink, , big]] of want) { let e = lit.get(q); if (!e) lit.set(q, e = [...INK.yellow]); e.to = INK[ink]; e.big = big; } for (const [q, e] of lit) { if (!want.has(q)) e.to = INK.yellow; let far = 0; for (let k = 0; k < 3; k++) { e[k] += (e.to[k] - e[k]) * ease; far = Math.max(far, Math.abs(e.to[k] - e[k])); } if (e.to === INK.yellow && far < 4) { lit.delete(q); continue; } const i = q % G.w + G.u0, j = Math.floor(q / G.w) + G.v0; x.fillStyle = css(e); if (e.big < 1) { const g = (1 - e.big) / 2; box(i + g, j + g, i + 1 - g, j + 1 - g); } else box(i, j, i + 1, j + 1, .2); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [q, w] of want) if (w[3]) { const f = px * (w[3].length > 1 ? .46 : .82); x.font = `700 ${f}px "Helvetica Neue",Helvetica,Arial,sans-serif`; x.fillStyle = css(INK.white); x.fillText(w[3], sx(q % G.w + G.u0 + .5), sy(Math.floor(q / G.w) + G.v0 + .5) + f * .07); }
    names(z, px, sx, sy); me.lit = want.size;
  };
  return me;
}
