// Food carts and trucks. bake/vendors.py says where; the shapes are in props.js and the signs are lettered here.
// When each one is out, and who's waiting, is made up.
import * as THREE from './vendor/three.module.min.js';
import { plates } from './roadsigns.js';
const W = 384, H = 96, hash = (a, b = 0) => { let i = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; i = Math.imul(i ^ i >>> 13, 1274126177); return ((i ^ i >>> 16) >>> 0) / 4294967296; };
const SHAPE = ['cartgrill', 'cartcoffee', 'cartdog', 'cartfruit', 'cartgrill', 'cartices', 'foodtruck', 'icetruck'];
const WHAT = ['Halal cart', 'Coffee cart', 'Hot dog cart', 'Fruit and vegetable stand', 'Taco cart', 'Ices cart', 'Food truck', 'Ice cream truck'];
const PAINT = [[0xe2b22e, 0xc23a2b, 0x2f6fb0, 0x2f8a4e], [0xd9dde0, 0x7b2f2a, 0x24527a], [0x1f5fa8, 0xd8a01c, 0xc23a2b], [0x2f8a4e, 0x2f8a4e, 0xc9503a, 0x2f6fb0], [0xc23a2b, 0x2f8a4e, 0xe0862e], [0x46a3d0, 0xd84a5a, 0x6fbf73], [0xd84a34, 0x1f6f6b, 0xe3a32a, 0x274b7a, 0xeeeae0], [0xf4f4f0]];
const SIGNS = [[['HALAL FOOD', '#d8281f', '#fff'], ['CHICKEN • LAMB • RICE', '#f0b91d', '#7a1410'], ['HALAL', '#146b3a', '#fff'], ['GYRO • FALAFEL • KEBAB', '#b51e1a', '#ffe08a']], [['COFFEE • TEA • DONUTS', '#5a2418', '#fff3dc'], ['COFFEE & BAGELS', '#1b4a72', '#fff'], ['BREAKFAST', '#f3ead4', '#5a2418']], [['HOT DOGS • PRETZELS', '#c8261d', '#ffe27a'], ['HOT DOGS', '#f0b91d', '#b01a14'], ['COLD DRINKS • SNACKS', '#1a5aa6', '#fff']], [['FRESH FRUIT', '#1f7a3c', '#fff'], ['FRUTAS • VERDURAS', '#f2efe2', '#1f6b35']], [['TACOS', '#c8261d', '#fff'], ['TAMALES • TACOS', '#17703a', '#fff'], ['ANTOJITOS', '#e8a21c', '#7a1410']], [['ICES • HELADOS', '#1c78b8', '#fff'], ['COCO • MANGO • CHERRY', '#fff', '#c2264a']], [['TACOS', '#17384f', '#ffcf46'], ['BURGERS & FRIES', '#b51e1a', '#fff'], ['DUMPLINGS', '#141414', '#ff7a4a'], ['LOBSTER ROLLS', '#0f5a86', '#fff'], ['ARROZ CON POLLO', '#f0b91d', '#7a1410'], ['HALAL', '#146b3a', '#fff']], [['ICE CREAM', '#1c6fb4', '#fff'], ['SOFT ICE CREAM', '#e0457a', '#fff']]];
// where the sign goes on each shape: along, across, up, turn, width, height
const BOARD = { cartgrill: [[-.8, 0, 1.0, Math.PI, 2.2, .42], [0, 1.225, 1.92, Math.PI / 2, 1.3, .24], [0, -1.225, 1.92, -Math.PI / 2, 1.3, .24]], cartcoffee: [[-.84, 0, 2.2, Math.PI, 2.3, .32], [0, 1.27, 1.5, Math.PI / 2, 1.3, .4], [0, -1.27, 1.5, -Math.PI / 2, 1.3, .4]], cartdog: [[-.52, 0, .72, Math.PI, 1.5, .36], [.52, 0, .72, 0, 1.5, .36]], cartfruit: [[-.78, 0, .5, Math.PI, 1.8, .36]], cartices: [[-.42, 0, .72, Math.PI, 1, .3], [.42, 0, .72, 0, 1, .3]], foodtruck: [[-.2, -1.06, 3.2, -Math.PI / 2, 3.4, .44], [-.4, 1.125, 1.75, Math.PI / 2, 4, .9]], icetruck: [[-.2, -1.06, 3.2, -Math.PI / 2, 3.2, .42], [-.4, 1.125, 1.75, Math.PI / 2, 3.6, .85]] };
// opening hours by kind: usual start and end in hours, months, share out on a weekday and at the weekend. All guesses.
const OPEN = [[10, 21, 4095, .88, .8], [5.5, 11, 4095, .92, .35], [10.5, 19.5, 4095, .8, .85], [8, 20, 4095, .85, .85], [11, 23, 4095, .8, .92], [12, 20, 496, .85, .95], [11, 15, 4095, .8, .6], [12.5, 21, 1016, .85, .95]];
const LINE = [2.6, 1.8, 1.4, 1.2, 2.2, 1, 3.2, 1.6];
export function vendors({ scene, uniforms, poke, small }) {
  const me = { list: [], folk: [], ready: false, info: null, open: 0 }, most = small ? 26 : 60, far = small ? 260 : 460; let rows = null, asked = false, tex = null, boards = null, layers = null, grid = null, names = null, cells = new Map(), bays = new Set();
  function letter(g, text, bg, ink) { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 58; g.font = `800 ${s}px "DM Sans",Arial,sans-serif`; const w = g.measureText(text).width; if (w > W - 36) { s = Math.max(24, s * (W - 36) / w); g.font = `800 ${s}px "DM Sans",Arial,sans-serif`; } g.fillText(text, W / 2, H / 2 + 3, W - 28); }
  function start() {
    const all = []; layers = []; let n = 0; SIGNS.forEach((q, k) => { layers.push(q.map(s => { all.push(s); return n++; })); }); const own = names.map((s, i) => { if (!i) return -1; all.push([s.toUpperCase(), ['#c8261d', '#146b3a', '#17384f', '#f0b91d', '#5a2418'][i % 5], i % 5 === 3 ? '#7a1410' : '#fff']); return n++; });
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), px = new Uint8Array(W * H * 4 * n); all.forEach((s, i) => { letter(g, ...s); px.set(g.getImageData(0, 0, W, H).data, i * W * H * 4); });
    tex = new THREE.DataArrayTexture(px, W, H, n); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; boards = plates({ scene, uniforms, most: most * 3 })(new THREE.PlaneGeometry(1, 1), {}, tex); layers.own = own;
  }
  me.load = async () => {
    const d = await (await fetch('vendors.json')).json(); names = d.names; me.info = d.info; rows = []; grid = new Map();
    for (let i = 0; i < d.rows.length; i += 7) { const [x, y, z, a, k, src, name] = d.rows.slice(i, i + 7), id = x * 13 + y * 7, v = { x: x * .1, y: y * .1, z: z * .1, a: a * .001, k, src, name, id, truck: k > 5, hours: d.hours?.[i / 7] || null }, o = OPEN[k], j = (hash(id, 3) - .5) * 1.5; v.from = o[0] + j; v.to = o[1] + (hash(id, 4) - .5) * 1.5; if (k === 0 && hash(id, 5) < .25) v.to = 26 + hash(id, 6); if (k === 4 && hash(id, 5) < .4) { v.from = 17 + j; v.to = 25; } if (k === 6 && hash(id, 5) < .55) { v.from = 17 + j; v.to = 25.5; } if (src === 1) { v.from = 9.5 + j * .5; v.to = 18.5; }
      v.c = Math.cos(v.a); v.s = Math.sin(v.a); rows.push(v); const q = (v.x / 250 | 0) + '_' + (v.y / 250 | 0); if (!grid.has(q)) grid.set(q, []); grid.get(q).push(v); }
    me.rows = rows; me.ready = true; poke();
  };
  // is this one out right now?
  me.out = (v, minute, dow, month, day, weather) => {
    const h = minute / 60, late = h < v.to - 24, H = late ? h + 24 : h, D = late ? (dow + 6) % 7 : dow, o = OPEN[v.k]; if (v.hours) { const q = v.hours[D]; return !!q && H >= q[0] && H < q[1]; }
    if (H < v.from || H >= v.to || !(o[2] >> month & 1)) return false; const end = D === 0 || D === 6, cold = month < 2 || month > 10 ? v.src === 1 ? .4 : .72 : 1; return hash(v.id, day * 7 + 31) < (end ? o[4] : o[3]) * cold * (weather === 'rain' ? .55 : weather === 'snow' ? .2 : 1);
  };
  me.draw = (ex, ey, ez, on, f, clock, drawn, add, shade) => {
    me.list.length = me.folk.length = 0; cells.clear(); bays.clear(); if (!on || f.d > 1600) { boards?.end(0); return; } if (!rows) { if (!asked) { asked = true; me.load().catch(() => setTimeout(() => { asked = false; }, 20000)); } return; } if (!boards) start();
    const R = far + 60; for (let i = Math.floor((ex - R) / 250); i <= (ex + R) / 250; i++) for (let j = Math.floor((ey - R) / 250); j <= (ey + R) / 250; j++) for (const v of grid.get(i + '_' + j) || []) { const d = (v.x - ex) ** 2 + (v.y - ey) ** 2 + (v.z - ez) ** 2; if (d > R * R || clock.wet?.(v.x, v.y, v.z) > .1 || !me.out(v, clock.minute, clock.dow, clock.month, clock.day, clock.weather)) continue; v.d2 = d; me.list.push(v); }
    me.list.sort((a, b) => a.d2 - b.d2); let n = 0; const t = clock.minute * 60;
    me.list.forEach((v, i) => {
      const s = SHAPE[v.k], P = PAINT[v.k]; add(s, v.x, v.y, v.z, v.a, P[Math.floor(hash(v.id, 8) * P.length)], 0, true); shade(v.x, v.y, v.z + .05, v.a, v.truck ? 7.2 : 1.7, v.truck ? 2.7 : s === 'cartices' ? 1.5 : 2.7);
      const L = v.name && layers.own[v.name] >= 0 ? layers.own[v.name] : layers[v.k][Math.floor(hash(v.id, 9) * layers[v.k].length)]; if (i < most) for (const [q, r, up, turn, w, h] of BOARD[s]) boards.put(n++, v.x + v.c * q - v.s * r, v.y + v.s * q + v.c * r, v.z + up, v.a + turn, w, h, L, 0);
      if (v.d2 < 40000) drawn.push({ x: v.x, y: v.y, z: v.z, tall: v.truck ? 2.9 : 2.2, width: v.truck ? 4.4 : 1.6, info: about(v) });
      const q = Math.floor(v.x / 8) + '_' + Math.floor(v.y / 8); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const w = (Math.floor(v.x / 8) + a) + '_' + (Math.floor(v.y / 8) + b); if (!cells.has(w)) cells.set(w, []); cells.get(w).push(v); } if (v.truck) bays.add(v);
      // someone selling, and people waiting
      if (v.d2 > 22500) return; const at = (x, y, h, k, up = 0) => me.folk.push({ x: v.x + v.c * x - v.s * y, y: v.y + v.s * x + v.c * y, z: v.z + up, h: v.a + h, k, go: false, ph: 0, still: true });
      const lunch = clock.minute > 690 && clock.minute < 840 ? 1.5 : 1, line = v.queue = []; if (v.truck) at(.35, -.35, -Math.PI / 2, hash(v.id, 40), .62); else at(s === 'cartfruit' || s === 'cartdog' || s === 'cartices' ? .72 : .12, s === 'cartgrill' ? .45 : .3, Math.PI, hash(v.id, 40), s === 'cartcoffee' ? .28 : .05);
      for (let i = 0; i < 5; i++) { const T = 130 + 120 * hash(v.id, 50 + i), k = Math.floor(t / T + hash(v.id, 60 + i)), p = LINE[v.k] * lunch / 5 * (i < 2 ? 1.25 : .7); if (hash(v.id + i * 97, k) > p) continue; const w = .72 * (i % 2 ? 1 : -1) * Math.ceil(i / 2) + .2 * hash(v.id, k + 7), o = i > 2 ? .55 : 0; if (v.truck) at(.25 + w, -2.05 - o, Math.PI / 2 + .3 * (hash(k, i) - .5), hash(v.id + i, k + 70)); else at(-(s === 'cartices' || s === 'cartdog' ? 1.05 : 1.35) - o, w, .5 * (hash(k, i) - .5), hash(v.id + i, k + 70)); line.push(i); }
    }); boards.end(n); me.open = me.list.length;
  };
  // no parked car where a truck stands
  me.taken = (x, y) => { for (const v of bays) { const dx = x - v.x, dy = y - v.y; if (dx * dx + dy * dy < 45 && Math.abs(-dx * v.s + dy * v.c) < 2) return true; } return false; };
  // people walking past step around a cart and its line
  me.around = (x, y) => { const q = cells.size && cells.get(Math.floor(x / 8) + '_' + Math.floor(y / 8)); if (!q) return null; for (const v of q) { const dx = x - v.x, dy = y - v.y; let out, along, ox, oy; if (v.truck) { out = dx * v.s - dy * v.c; along = dx * v.c + dy * v.s; ox = v.s; oy = -v.c; if (out < 1.1 || !v.queue?.length) continue; } else { out = -(dx * v.c + dy * v.s); along = -dx * v.s + dy * v.c; ox = -v.c; oy = -v.s; } const want = v.truck ? 2.7 : v.queue?.length ? 1.95 : 1.2, half = v.truck ? 1.4 : 1.5; if (out < -.9 || out > want || Math.abs(along) > half + 2.2) continue; const k = Math.min(1, (half + 2.2 - Math.abs(along)) / 2), m = (want - out) * k * k * (3 - 2 * k); return [ox * m, oy * m]; } return null; };
  function about(v) {
    const own = v.name ? names[v.name] : '', how = v.src === 2 ? 'Mapped on OpenStreetMap.' + (v.hours ? ' So are its hours.' : ' Its hours are a guess.') : v.src === 1 ? 'The Parks Department has a permit in force for a food ' + (v.truck ? 'truck' : 'cart') + ' here. What it looks like, what it sells and its hours are guesses.' : `The city doesn’t publish where ${v.truck ? 'food trucks park' : 'food carts stand'}. This one is placed ${v.k === 7 ? 'beside a park at random' : 'at random, likelier where more people walk'}${v.truck ? '' : ', and set out by the Health Department’s rules for sidewalks'}. More than 5,800 food vendors had permits as of March 2026.`;
    return [own || WHAT[v.k], how];
  }
  return me;
}
