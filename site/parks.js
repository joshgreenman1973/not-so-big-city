// Courts, fields and playgrounds. bake/parks.py says where, and which pieces the 2017 laser scan saw. Lines follow each sport's standard dimensions.
import * as THREE from './vendor/three.module.min.js';
const C0 = 24000, F = .3048, SHAPE = ['hoop', 'hwall', 'tnet', 'vnet', 'backstop', 'sgoal', 'fgoal', 'pdeck', 'proof', 'pslide', 'psteps', 'pclimb', 'plow', 'swing', 'swingtot', 'spray', 'pingpong'];
const TALL = [4, 4.9, 1.1, 2.5, 5.2, 2.5, 9, 2.3, 3.7, 1.6, 2, 2, 1.4, 2.5, 2.2, 3.4, .9], WIDE = [1.4, 1.6, 6, 5, 4, 3.6, 3.5, .9, .9, 1.4, .8, .7, .8, 1.6, 1.6, .5, 1.3], FAR = [420, 620, 330, 330, 620, 460, 900, 330, 380, 300, 260, 260, 260, 340, 320, 300, 240];
const POSTS = [0x2f6a4a, 0x2b5f8f, 0x9a3b2f, 0x6b7a35, 0x7a5a3a, 0x3c7f8a, 0x51606b], CONCRETE = [0xb9b6ad, 0xc6c3ba, 0xa9aca8, 0x9fb1a4, 0xb7c3cc];
const WHAT = ['Basketball hoop', 'Handball wall', 'Tennis net', 'Volleyball net', 'Backstop', 'Soccer goal', 'Football goalpost', 'Play structure', 'Play structure', 'Slide', 'Play structure', 'Climber', 'Climber', 'Swings', 'Toddler swings', 'Spray shower', 'Ping-pong table'];
export function parks({ under, paint, poke, small }) {
  let D = null, asked = false, mesh = null, px = 1e9, py = 1e9; const cells = new Map(), lawns = new Map(), me = { info: null, shown: 0 }, key = (x, y) => (x / 200 | 0) + '_' + (y / 200 | 0), put = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, a = []); a.push(v); };
  async function load() {
    const d = await (await fetch('parks.json')).json(); for (let i = 0; i < d.gear.length; i += 7) { const [t, x, y, z, a, s, n] = d.gear.slice(i, i + 7); put(cells, key(x * .1, y * .1), { t, x: x * .1, y: y * .1, z: z * .1, a: a * .001, s, n: n & 16383, c: n >> 14 }); }
    for (let i = 0; i < d.courts.length; i += 18) { const q = d.courts.slice(i, i + 18); put(lawns, key(q[1] * .1, q[2] * .1), { k: d.sports[q[0]], x: q[1] * .1, y: q[2] * .1, a: q[3] * .001, L: q[4] * .1, W: q[5] * .1, m: q[6], f: q[7], z: q.slice(9).map(v => v * .1) }); }
    for (const t of d.tracks) put(lawns, key(t[3] * .1, t[4] * .1), { k: 'track', x: t[3] * .1, y: t[4] * .1, t }); me.info = d.info; D = d; px = 1e9; poke();
  }
  function build(x, y) {
    const P = [], W = [], T = [], I = [], R = small ? 380 : 640, list = []; for (let i = (x - R) / 200 | 0; i <= (x + R) / 200; i++) for (let j = (y - R) / 200 | 0; j <= (y + R) / 200; j++) for (const c of lawns.get(i + '_' + j) || []) if ((c.x - x) ** 2 + (c.y - y) ** 2 < R * R) list.push(c);
    const pair = (x, y, z, nx, ny, k, h) => { P.push(x - C0, y - C0, z, x - C0, y - C0, z); W.push(nx, ny, -nx, -ny); T.push(0, k, h, 0, k, h); return P.length / 3 - 2; };
    // a line through points given along and across the court, following the ground
    function draw(c, pts, half = .032, style = 0, loop = false) {
      const C = Math.cos(c.a), S = Math.sin(c.a), n = pts.length, at = (u, v) => { const a = Math.max(0, Math.min(2, (u / c.L + .5) * 2)), b = Math.max(0, Math.min(2, (v / c.W + .5) * 2)), i = Math.min(1, a | 0), j = Math.min(1, b | 0), p = a - i, q = b - j, z = c.z; return (z[i * 3 + j] * (1 - q) + z[i * 3 + j + 1] * q) * (1 - p) + (z[i * 3 + j + 3] * (1 - q) + z[i * 3 + j + 4] * q) * p; };
      let last = -1, first = -1; const dir = i => { const a = pts[(i + n) % n], b = pts[(i + 1 + n) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      for (let i = 0; i < n; i++) {
        const d0 = i || loop ? dir(i - 1) : dir(0), d1 = i < n - 1 || loop ? dir(i) : d0; let mx = -(d0[1] + d1[1]), my = d0[0] + d1[0], l = Math.hypot(mx, my) || 1, g = Math.min(1.6, 2 / l); mx = mx / l * g; my = my / l * g; const [u, v] = pts[i], add = (u, v, mx, my) => { const k = pair(c.x + C * u - S * v, c.y + S * u + C * v, at(u, v), C * mx - S * my, S * mx + C * my, style, half); if (last >= 0) I.push(last, last + 1, k, last + 1, k + 1, k); else first = k; last = k; };
        if (i && Math.hypot(u - pts[i - 1][0], v - pts[i - 1][1]) > 14) { const [a, b] = pts[i - 1], m = Math.ceil(Math.hypot(u - a, v - b) / 12); for (let s = 1; s < m; s++) add(a + (u - a) * s / m, b + (v - b) * s / m, -d0[1], d0[0]); }
        add(u, v, mx, my);
      }
      if (loop) I.push(last, last + 1, first, last + 1, first + 1, first);
    }
    const arc = (x, y, r, a, b, n = 20) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + r * Math.cos(t), y + r * Math.sin(t)]; }), rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], PI = Math.PI;
    // surfaces first, so every line lands on top
    for (const c of list) if (c.f & 16 && !['baseball', 'softball', 'soccer', 'football', 'cricket', 'rugby', 'multi', 'track'].includes(c.k)) { const s = c.f & 15; if (s !== 3) { const g = s === 8 ? 0 : c.k === 'handball' ? 1.5 : c.k === 'tennis' && c.W < 14 ? 2.4 : 0; draw(c, [[-c.L / 2 - g, 0], [c.L / 2 + g, 0]], c.W / 2 + g, s === 8 ? 16 : s === 2 ? 12 : s === 5 ? 11 : s === 6 ? 13 : 10); } }
    for (const c of list) {
      const { L, W: w } = c, l = L / 2, h = w / 2, box = (x0, y0, x1, y1, t) => draw(c, rect(x0, y0, x1, y1), t, 0, true), seg = (x0, y0, x1, y1, t) => draw(c, [[x0, y0], [x1, y1]], t);
      if (c.k === 'basketball') { // the hoop's backboard is m metres inside the end line
        const ends = c.m & 3, back = (c.m >> 2) * .1; box(-l, -h, l, h); for (const s of ends === 2 ? [1, -1] : [1]) { const e = s * l, rim = e - s * (back + .38), ft = e - s * (back + 4.57), k = 1.83, toward = s > 0 ? PI : 0, r = Math.min(6.02, h - .5); if (Math.abs(e - ft) > L * (ends === 2 ? .48 : .95)) continue; draw(c, [[e, -k], [ft, -k], [ft, k], [e, k]]); draw(c, arc(ft, 0, k, toward - PI / 2, toward + PI / 2, 14)); if (r > 4.6 && L > 13) { const A = arc(rim, 0, r, toward - PI / 2, toward + PI / 2, 24); draw(c, [[e, A[0][1]], ...A, [e, A[24][1]]]); } }
        if (ends === 2) { seg(0, -h, 0, h); if (L > 17) draw(c, arc(0, 0, k0(w), 0, 2 * PI, 22).slice(0, 22), .032, 0, true); }
      } else if (c.k === 'handball') { const a = l; seg(-a, -h, a, -h); seg(-a, h, a, h); seg(-a, -h, -a, h); const s = a - 16 * F; seg(s, -h, s, h); for (const q of [-1, 1]) seg(a - 25 * F, q * h, a - 25 * F, q * (h - .16)); }
      else if (c.k === 'tennis') { const n = Math.max(1, c.m), W1 = w / n, e = Math.min(l, 39 * F), D2 = Math.min(18 * F, W1 / 2 - .1), S2 = D2 * .75; for (let i = 0; i < n; i++) { const y = (i + .5) * W1 - h; box(-e, y - D2, e, y + D2); for (const s of [-1, 1]) { seg(-e, y + s * S2, e, y + s * S2); seg(s * 21 * F, y - S2, s * 21 * F, y + S2); seg(s * e, y, s * (e - .12), y); } seg(-21 * F, y, 21 * F, y); } }
      else if (c.k === 'volleyball') { const a = Math.min(l, 9), b = Math.min(h, 4.5); box(-a, -b, a, b); if ((c.f & 15) !== 6) for (const s of [-3, 3]) seg(s, -b, s, b); }
      else if (c.k === 'pickleball') { const a = Math.min(l, 6.7), b = Math.min(h, 3.05); box(-a, -b, a, b); for (const s of [-1, 1]) { seg(s * 2.13, -b, s * 2.13, b); seg(s * 2.13, 0, s * a, 0); } }
      else if (c.k === 'netball') { box(-l, -h, l, h); for (const s of [-1, 1]) { seg(s * l / 3, -h, s * l / 3, h); draw(c, arc(s * l, 0, 4.9, s > 0 ? PI / 2 : -PI / 2, s > 0 ? 1.5 * PI : PI / 2, 14)); } }
      else if (c.k === 'hockey') { box(-l, -h, l, h, .05); seg(0, -h, 0, h, .05); draw(c, arc(0, 0, Math.min(4.5, h * .35), 0, 2 * PI, 22).slice(0, 22), .04, 0, true); for (const s of [-1, 1]) { seg(s * l * .87, -h, s * l * .87, h, .04); draw(c, arc(s * l * .87, 0, 1.8, s > 0 ? PI / 2 : -PI / 2, s > 0 ? 1.5 * PI : PI / 2, 10)); } }
      else if (c.k === 'soccer' || c.k === 'rugby') { const t = .055; box(-l, -h, l, h, t); seg(0, -h, 0, h, t); const r = Math.min(9.15, h * .3), q = Math.min(1, L / 95, w / 58); draw(c, arc(0, 0, r, 0, 2 * PI, 30).slice(0, 30), t, 0, true); if (c.k === 'soccer') for (const s of [-1, 1]) { draw(c, [[s * l, -20.15 * q], [s * (l - 16.5 * q), -20.15 * q], [s * (l - 16.5 * q), 20.15 * q], [s * l, 20.15 * q]], t); draw(c, [[s * l, -9.16 * q], [s * (l - 5.5 * q), -9.16 * q], [s * (l - 5.5 * q), 9.16 * q], [s * l, 9.16 * q]], t); const b = Math.acos(5.5 / 9.15), o = s > 0 ? PI : 0; draw(c, arc(s * (l - 11 * q), 0, 9.15 * q, o - b, o + b, 10), t); } }
      else if (c.k === 'football') { const t = .055, e = Math.min(9.14, L * .083), n = 20, g = l - e; box(-l, -h, l, h, .08); for (let i = 0; i <= n; i++) { const x = -g + 2 * g * i / n; seg(x, -h, x, h, i % 20 ? t : .08); } }
      else if (c.k === 'baseball' || c.k === 'softball') { // home plate is at one end; the foul lines run out at 45 degrees
        const p = -l, b = c.m * F, r = Math.SQRT1_2, hard = (c.f & 15) === 1 || (c.f & 15) === 2, e = h * .985; for (const s of [-1, 1]) { draw(c, [[p + .4, s * .4], [p + e, s * e]], .055); draw(c, [[p + b * 2 * r, 0], [p + b * r, s * b * r]], hard ? .055 : .001); draw(c, [[p + b * r - .2, s * b * r], [p + b * r + .2, s * b * r]], .2); draw(c, rect(p - .6, s * .55, p + 1.2, s * 1.75), .04, 0, true); }
        draw(c, [[p + b * 2 * r - .2, 0], [p + b * 2 * r + .2, 0]], .2); draw(c, [[p - .1, 0], [p + .34, 0]], .22); const m = (c.m > 80 ? 60.5 : 43) * F; draw(c, [[p + m, -.3], [p + m, .3]], .08);
      } else if (c.k === 'cricket') { draw(c, [[-10.06, 0], [10.06, 0]], 1.5, 15); for (const s of [-1, 1]) { seg(s * 8.84, -1.8, s * 8.84, 1.8, .04); seg(s * 10.06, -1.32, s * 10.06, 1.32, .04); } }
      else if (c.k === 'bocce') box(-l, -h, l, h, .05);
      else if (c.k === 'track') { const t = c.t, n = (t.length - 3) / 3, in_ = t[2] ? -1 : 1, X = i => t[3 + i * 3] * .1, Y = i => t[4 + i * 3] * .1, w = t[1] * .01, m = n - 1; for (let q = 0; q <= t[0]; q++) { const o = .05 + (w - .1) * q / t[0]; let last = -1, first = -1; for (let i = 0; i < m; i++) { const a = (i + m - 1) % m, b = (i + 1) % m, dx = X(b) - X(a), dy = Y(b) - Y(a), d = Math.hypot(dx, dy) || 1, nx = -dy / d * in_, ny = dx / d * in_, k = pair(X(i) + nx * o, Y(i) + ny * o, t[5 + i * 3] * .1, nx, ny, 0, .03); if (last >= 0) I.push(last, last + 1, k, last + 1, k + 1, k); else first = k; last = k; } I.push(last, last + 1, first, last + 1, first + 1, first); } }
    }
    if (mesh) { under.remove(mesh); mesh.geometry.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('way', new THREE.BufferAttribute(new Float32Array(W), 2)); g.setAttribute('tone', new THREE.BufferAttribute(new Float32Array(T), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); mesh = new THREE.Mesh(g, paint); mesh.renderOrder = -2; mesh.frustumCulled = false; mesh.visible = I.length > 0; under.add(mesh); me.lines = list.length;
  }
  const k0 = w => Math.min(1.83, w * .2);
  me.draw = (x, y, z, on, drawn, add, shade) => {
    me.shown = 0; if (!on || z > 1300) { if (mesh) mesh.visible = false; return; } if (!D) { if (!asked) { asked = true; load().catch(() => setTimeout(() => { asked = false; poke(); }, 20000)); } return; }
    if ((x - px) ** 2 + (y - py) ** 2 > 6400) { px = x; py = y; build(x, y); } if (mesh) mesh.visible = mesh.geometry.index.count > 0;
    const R = small ? 330 : 620, near = []; for (let i = (x - R) / 200 | 0; i <= (x + R) / 200; i++) for (let j = (y - R) / 200 | 0; j <= (y + R) / 200; j++) for (const g of cells.get(i + '_' + j) || []) { const d = (g.x - x) ** 2 + (g.y - y) ** 2 + (g.z - z) ** 2, r = FAR[g.t] * (small ? .6 : 1); if (d < r * r) { g.d2 = d; near.push(g); } }
    near.sort((a, b) => a.d2 - b.d2);
    for (const g of near) { const c = g.t === 1 ? CONCRETE[(g.n * 7 + (g.x / 90 | 0) + (g.y / 90 | 0) * 3) % 5] : g.t === 2 || g.t === 3 ? 0x1a1c1e : g.t === 5 ? 0xe8e8e4 : g.t === 16 ? 0x2d6a8f : POSTS[g.c % 7]; add(SHAPE[g.t], g.x, g.y, g.z, g.a, c, 0, true); me.shown++; if (g.d2 < 48400) { if (g.t > 6 && g.t < 15) shade(g.x + (g.t > 8 && g.t < 12 ? Math.cos(g.a) * .8 : 0), g.y + (g.t > 8 && g.t < 12 ? Math.sin(g.a) * .8 : 0), g.z + .05, g.a, g.t > 12 ? 3.4 : 1.9, 1.9); drawn.push({ x: g.x, y: g.y, z: g.z, tall: TALL[g.t], width: WIDE[g.t], info: about(g) }); } }
  };
  function about(g) {
    const at = D.names[g.n] ? `In ${D.names[g.n]}. ` : '', play = g.t > 6 && g.t < 15;
    const how = g.t === 15 ? 'The Parks Department’s list says where it is. Its shape is generic.' : g.s === 0 ? play ? 'The 2017 laser scan saw something this tall standing here. Its shape, parts and color are drawn to fit, and it may have been replaced since.' : `The 2017 laser scan saw it standing here${g.t === 0 ? ', and that’s where the backboard is' : ''}.` : g.s === 2 ? 'Mapped on OpenStreetMap. Its size, shape and color are guesses.' : play ? 'Placed to finish a play structure the 2017 laser scan saw here.' : g.t === 2 || g.t === 3 || g.t === 16 ? 'The court is on the city’s or OpenStreetMap’s map. The net follows standard dimensions and may not be up all year.' : 'The court or field is on the city’s or OpenStreetMap’s map. The laser scan didn’t get a clear look, so where this stands is estimated.';
    return [WHAT[g.t], at + how];
  }
  return me;
}
