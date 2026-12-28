// People on foot near the camera, drawn from the simulation in walkers.js. What they look like is invented.
import * as THREE from './vendor/three.module.min.js';
import { folkVS, folkFS } from './shaders.js';
import { walkers, unpackWalks } from './walkers.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// coat colors for cold, mild and warm months
const COATS = [[0x17191d, 0x17191d, 0x22262e, 0x1f2a3d, 0x3b3f45, 0x5c5f63, 0x46503a, 0x9a7b55, 0x5e2230, 0x7f1d1d, 0x2c4a63, 0xb9b3a6], [0x1d2127, 0x2b3a4d, 0x4c6178, 0x6f7a80, 0x8a8f86, 0x5b6b4a, 0x9c5a3c, 0xb08d57, 0xd8d3c6, 0x7a2f36, 0x34566b, 0xc9b9a0], [0xf1efe9, 0xe8e6e0, 0xc9d8e4, 0x8fb2cc, 0x2a2f36, 0x3f5f86, 0xd98a76, 0xc0563f, 0xe2c26a, 0x7fa086, 0xb7a3c4, 0x9aa0a6]];
function figure(near) {
  const P = [], N = [], K = [], add = (g, x, y, z, k) => { g.translate(x, y, z); const q = g.index ? g.toNonIndexed() : g; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) K.push(k); };
  const box = (x, y, z, l, w, h, k, tl = 1, tw = 1) => { const g = new THREE.BoxGeometry(l, w, h), p = g.attributes.position; if (tl !== 1 || tw !== 1) { for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { p.setX(i, p.getX(i) * tl); p.setY(i, p.getY(i) * tw); } g.computeVertexNormals(); } add(g, x, y, z, k); };
  // key = what moves (0 nothing, 1-2 legs, 3-4 arms) + 10 x color (0 coat, 1 trousers, 2 skin, 3 hair, 4 shoes, 5 sleeve)
  if (!near) { for (const s of [-1, 1]) box(0, s * .09, .43, .15, .14, .86, s < 0 ? 11 : 12); box(0, 0, 1.13, .25, .44, .62, 0, .9, .8); box(.01, 0, 1.6, .19, .16, .25, 20); }
  else {
    const tube = (r0, r1, h, x, y, z, k, flat = 1, n = 7) => { const g = new THREE.CylinderGeometry(r1, r0, h, n).rotateX(Math.PI / 2); g.scale(flat, 1, 1); add(g, x, y, z, k); };
    for (const s of [-1, 1]) { const m = s < 0 ? 1 : 2; tube(.062, .092, .82, 0, s * .095, .49, 10 + m, 1.05, 6); box(.045, s * .095, .045, .27, .1, .09, 40 + m); tube(.042, .058, .56, 0, s * .245, 1.12, 50 + (s < 0 ? 3 : 4), 1, 5); add(new THREE.SphereGeometry(.05, 5, 4), 0, s * .245, .82, 20 + (s < 0 ? 3 : 4)); }
    tube(.19, .205, .5, 0, 0, 1.1, 0, .66, 8); tube(.205, .1, .13, 0, 0, 1.41, 0, .68, 8); tube(.052, .052, .1, 0, 0, 1.49, 20, 1, 6); add(new THREE.SphereGeometry(.112, 8, 7).scale(1, .88, 1.15), .012, 0, 1.61, 20); add(new THREE.SphereGeometry(.121, 8, 5, 0, 6.2832, 0, 1.75).rotateX(Math.PI / 2).scale(1, .92, 1.1), -.018, 0, 1.63, 30);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1)); return g;
}
function brolly() { const c = new THREE.ConeGeometry(.55, .24, 8, 1, true).rotateX(Math.PI / 2).toNonIndexed(), s = new THREE.CylinderGeometry(.012, .012, .95, 4).rotateX(Math.PI / 2).toNonIndexed(); c.computeVertexNormals(); c.translate(.06, .12, 2.12); s.translate(.06, .12, 1.7); const g = new THREE.InstancedBufferGeometry(), j = n => new THREE.Float32BufferAttribute([...c.attributes[n].array, ...s.attributes[n].array], 3); g.setAttribute('position', j('position')); g.setAttribute('normal', j('normal')); g.setAttribute('part', new THREE.Float32BufferAttribute([...Array(c.attributes.position.count).fill(0), ...Array(s.attributes.position.count).fill(40)], 1)); return g; }
export function people({ R, U, work, cam, poke, small, blocked, roads, on, weather }) {
  const C0 = 24000, scene = new THREE.Scene(), depth = { value: null }, nf = { value: null }, mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uD: depth, uNF: nf }, vertexShader: folkVS, fragmentShader: folkFS, side: THREE.DoubleSide }), sim = walkers(), cache = new Map(), loading = new Set(), bad = new Map(), MAX = small ? 2600 : 11000;
  const batch = (g, max) => { const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; const a = ['pose', 'look'].map(n => { const q = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; }); scene.add(mesh); return { g, mesh, a, max, n: 0 }; };
  const close = batch(figure(true), small ? 260 : 900), far = batch(figure(false), MAX), cover = batch(brolly(), small ? 500 : 2200), all = [close, far, cover]; let meta = null, tiles = null, last = '', list = [], stale = false, R0 = 0;
  const me = { sim, ready: false, drawn: 0, all, mat };
  me.load = async () => { const r = await fetch('walk/index.json'); if (!r.ok) throw Error('walks'); meta = await r.json(); tiles = new Set(meta.blocks); me.ready = true; poke(); };
  // how much each modeled hour counts at this time of day
  const mix = (weekend, seconds) => { const T = meta.hours[weekend ? 1 : 0], h = seconds / 3600 - .5, i = Math.floor(h), u = h - i, a = T[(i + 24) % 24], b = T[(i + 25) % 24]; return [weekend ? 1 : 0, ...a.map((v, k) => Math.round((v * (1 - u) + b[k] * u) * 50) / 50)]; };
  me.range = f => f.d > 1500 ? 0 : clamp(f.d * .5 + 270, 300, small ? 340 : 720);
  function plan(f, W) {
    const range = me.range(f), key = [Math.round(f.x / 35), Math.round(f.y / 35), Math.round(range / 60), cache.size].join(); if (key === last) return; last = key; R0 = range; list = []; stale = true; if (!range) return;
    const want = []; for (let i = Math.floor((f.x - range) / 1000); i <= (f.x + range) / 1000; i++) for (let j = Math.floor((f.y - range) / 1000); j <= (f.y + range) / 1000; j++) if (tiles.has(i + '_' + j)) want.push(i + '_' + j);
    for (const q of cache.keys()) if (cache.size > 16 && !want.includes(q)) cache.delete(q);
    for (const q of want) { const d = cache.get(q); if (!d) { if (loading.has(q) || bad.get(q) > 2) continue; loading.add(q); work({ t: 'json', url: 'walk/' + q + '.bin' }).then(r => cache.set(q, unpackWalks(r))).catch(() => bad.set(q, (bad.get(q) || 0) + 1)).finally(() => { loading.delete(q); last = ''; poke(); }); continue; } for (const g of d) { const m = (g.x - f.x) ** 2 + (g.y - f.y) ** 2; if (m < range * range) { g.m = m; list.push(g); } } }
    // busy places: keep the nearest blocks if everyone wouldn't fit
    let t = 0; const n = g => (g.v[W[0] * 3] * W[1] + g.v[W[0] * 3 + 1] * W[2] + g.v[W[0] * 3 + 2] * W[3]) * g.L / 4752; for (const g of list) t += n(g); if (t > MAX * .9) { list.sort((a, b) => a.m - b.m); t = 0; let k = 0; while (k < list.length && (t += n(list[k])) < MAX * .9) k++; list.length = k; }
  }
  const M = new THREE.Matrix4(); function seen(x, y, z) { const m = M.elements; x -= C0; y -= C0; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return w > -1 && Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) < w + 6 && Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) < w + 6; }
  const put = (b, c, x, y, z, w) => { if (b.n >= b.max) return; const i = b.n++ * 4, p = b.a[0].array, q = b.a[1].array; p[i] = c.x - C0 + (c.ox || 0); p[i + 1] = c.y - C0 + (c.oy || 0); p[i + 2] = c.z + .02; p[i + 3] = c.h; q[i] = x; q[i + 1] = y; q[i + 2] = z; q[i + 3] = w; };
  // move everyone up to the clock. Runs before the traffic is drawn, so shadows underfoot go down with the cars'.
  me.move = (f, seconds, weekend) => {
    roads.soft.length = 0; me.on = me.ready && on(); if (!me.on) { if (sim.time !== null) { sim.clear(); last = ''; } return; }
    const W = mix(weekend, seconds); plan(f, W); if (!R0) { if (sim.time !== null) sim.clear(); return; }
    let d = sim.time === null ? 1e9 : seconds - sim.time; if (d < -43200) d += 86400; if (d < 0 || d > 90) { sim.clear(); stale = true; } if (stale) { sim.time ??= seconds; sim.load(list, W); stale = false; }
    sim.cars = roads.moving; sim.held = roads.sim.held; if (d > 0 && d <= 90) sim.step(seconds, d, W); else if (sim.time === null) sim.time = seconds;
  };
  me.draw = (month, tex, near) => {
    if (!me.on || !R0) return; M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); for (const b of all) b.n = 0; const ex = cam.position.x + C0, ey = cam.position.y + C0, ez = cam.position.z, T = COATS[month < 2 || month > 10 ? 0 : month > 4 && month < 9 ? 2 : 1], warm = month > 4 && month < 9, w = weather(), share = w === 'rain' ? .72 : w === 'snow' ? .16 : 0;
    for (const c of roads.carts.folk.length ? sim.all.concat(roads.carts.folk) : sim.all) {
      const d2 = (c.x - ex) ** 2 + (c.y - ey) ** 2 + (c.z - ez) ** 2; if (d2 < .8 || !seen(c.x, c.y, c.z + 1) || !c.still && blocked(c.x, c.y)) continue; if (d2 < 40000 && !c.still) { const q = roads.carts.around(c.x, c.y), k = .12; c.ox = (c.ox || 0) + ((q ? q[0] : 0) - (c.ox || 0)) * k; c.oy = (c.oy || 0) + ((q ? q[1] : 0) - (c.oy || 0)) * k; } const k = c.k * 9973, a = k % 1, b = k * 7.31 % 1, e = k * 3.77 % 1, g = k * 11.9 % 1, child = b < .07, tall = child ? .62 + .3 * e : .92 + .15 * e;
      const skin = Math.floor(a * 6), hair = g > .9 ? 4 : g > .84 ? 5 : Math.min(3, Math.floor(g * 5)), legs = warm && e < .38 ? 7 : Math.floor(e * 7), bare = warm && b > .25 ? 1 : 0;
      put(d2 < (small ? 900 : 3600) ? close : far, c, T[Math.floor(b * T.length)], legs + skin * 8 + hair * 64 + bare * 512, c.go ? c.ph % 6.2832 : -1, tall);
      if (share && g * 1.7 % 1 < share && !child && d2 < 62500) put(cover, c, [0x15171b, 0x15171b, 0x20304a, 0x5b1f28, 0xb7bdc2, 0x2f5d50, 0xc9a23a][Math.floor(a * 7)], 0, -1, tall);
    }
    depth.value = tex; nf.value = near; me.drawn = close.n + far.n; for (const b of all) { b.mesh.visible = b.n > 0; if (!b.n) continue; b.g.instanceCount = b.n; for (const q of b.a) { q.clearUpdateRanges(); q.addUpdateRange(0, b.n * 4); q.needsUpdate = true; } } R.render(scene, cam);
  };
  me.shadows = () => { if (!me.on || !R0) return; const ex = cam.position.x + C0, ey = cam.position.y + C0, ez = cam.position.z; for (const c of sim.all) if ((c.x - ex) ** 2 + (c.y - ey) ** 2 + (c.z - ez) ** 2 < 4900) roads.soft.push(c); for (const c of roads.carts.folk) roads.soft.push(c); };
  // people an hour passing the nearest walkway, at this hour
  // the closest spot on a sidewalk (or a path, a little farther off counting as equal) within r meters. Reads its own map square, so it works with walkers switched off
  me.spot = async (x, y, r, ok) => { if (!me.ready) return null; const sq = new Set(); for (const a of [-r, r]) for (const b of [-r, r]) { const q = Math.floor((x + a) / 500) + '-' + Math.floor((y + b) / 500); if (tiles.has(q)) sq.add(q); } let best = null, bd = r;
    for (const q of sq) { let d = cache.get(q); if (!d) { try { d = unpackWalks(await work({ t: 'json', url: 'walk/' + q + '.bin' })); if (!cache.has(q)) cache.set(q, d); } catch { continue; } } for (const g of d) { if (g.kind === 1 || Math.hypot(g.x - x, g.y - y) > g.L + r) continue; const p = g.p; for (let j = 3; j < p.length; j += 3) { const dx = p[j] - p[j - 3], dy = p[j + 1] - p[j - 2], u = clamp(((x - p[j - 3]) * dx + (y - p[j - 2]) * dy) / (dx * dx + dy * dy || 1), 0, 1), X = p[j - 3] + dx * u, Y = p[j - 2] + dy * u, e = Math.hypot(x - X, y - Y) + (g.kind === 2 ? 6 : 0); if (e < bd && ok(X, Y)) { bd = e; best = { x: X, y: Y, a: Math.atan2(dy, dx) }; } } } }
    return best; };
  me.about = (x, y, weekend, seconds) => { if (!me.ready) return null; const W = mix(weekend, seconds); let best = null, bd = 9; for (const g of sim.segs.size ? sim.segs : []) { const D = Math.hypot(g.x - x, g.y - y); if (D > g.L + 12) continue; const p = g.p; for (let j = 3; j < p.length; j += 3) { const dx = p[j] - p[j - 3], dy = p[j + 1] - p[j - 2], u = clamp(((x - p[j - 3]) * dx + (y - p[j - 2]) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.max(0, Math.hypot(x - p[j - 3] - dx * u, y - p[j - 2] - dy * u) - g.hw); if (d < bd) { bd = d; best = g; } } } if (!best) return null; const v = best.v.slice(W[0] * 3, W[0] * 3 + 3); return { now: v[0] * W[1] + v[1] * W[2] + v[2] * W[3], peaks: v, kind: best.kind, peak: Math.max(W[1], W[2], W[3]) > .98 && [510, 780, 1050].some(m => Math.abs(m - seconds / 60) < 45) }; };
  me.flood = over => { sim.wet = over; sim.flood(); };
  return me;
}
