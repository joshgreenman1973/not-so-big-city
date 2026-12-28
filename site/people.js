// People on foot near the camera, drawn from the simulation in walkers.js. What they look like is invented.
import * as THREE from './vendor/three.module.min.js';
import { folkVS, folkFS } from './shaders.js';
import { walkers, unpackWalks } from './walkers.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// coat colors for cold, mild and warm months
const COATS = [[0x17191d, 0x17191d, 0x22262e, 0x1f2a3d, 0x3b3f45, 0x5c5f63, 0x46503a, 0x9a7b55, 0x5e2230, 0x7f1d1d, 0x2c4a63, 0xb9b3a6], [0x1d2127, 0x2b3a4d, 0x4c6178, 0x6f7a80, 0x8a8f86, 0x5b6b4a, 0x9c5a3c, 0xb08d57, 0xd8d3c6, 0x7a2f36, 0x34566b, 0xc9b9a0], [0xf1efe9, 0xe8e6e0, 0xc9d8e4, 0x8fb2cc, 0x2a2f36, 0x3f5f86, 0xd98a76, 0xc0563f, 0xe2c26a, 0x7fa086, 0xb7a3c4, 0x9aa0a6]];
// Rings share their vertices, including at knees and elbows. The vertex shader
// bends the lower limbs. X points forward and Z points up, in metres.
function figure(near) {
  const P = [], I = [], K = [];
  function form(part, y, rings, n = 6) {
    const start = K.length;
    for (const [z, rx, ry, x = 0] of rings) {
      const row = K.length;
      for (let j = 0; j < n; j++) {
        const a = (j + .5) * Math.PI * 2 / n;
        P.push(x + rx * Math.cos(a), y + ry * Math.sin(a), z);
        K.push(part);
        if (row === start) continue;
        const i = row + j, k = row + (j + 1) % n;
        I.push(i - n, k - n, k, i - n, k, i);
      }
    }
    const end = K.length - n;
    for (let j = 1; j < n - 1; j++) I.push(start, start + j + 1, start + j, end, end + j, end + j + 1);
  }
  // Units digit: left/right leg (1/2), left/right arm (3/4) or torso (0).
  // Tens: shirt, trousers, skin, hair, shoes, sleeves, shorts, bag, sole, cap.
  if (!near) {
    for (const s of [-1, 1]) form(s < 0 ? 11 : 12, s * .09, [[0,.08,.07],[.89,.14,.12]], 4);
    form(0, 0, [[.81,.18,.31],[1.38,.18,.36],[1.49,.11,.16,.03]], 4);
    form(20, 0, [[1.47,.12,.11,.05],[1.73,.13,.12,.04]], 4);
  } else {
    for (const s of [-1, 1]) {
      const leg = s < 0 ? 1 : 2, arm = leg + 2, y = s * .09, a = s * .214;
      form(10 + leg, y, [[.07,.052,.053],[.29,.069,.064,-.012],[.47,.068,.067,.012],[.56,.079,.077],[.86,.094,.083]]);
      form(60 + leg, y, [[.53,.081,.08],[.858,.099,.086]]);
      form(40 + leg, y, [[.025,.152,.061,.053],[.067,.14,.06,.05],[.124,.077,.056,-.004]]);
      form(80 + leg, y, [[.002,.149,.062,.052],[.032,.155,.064,.053]]);
      form(50 + arm, a, [[.831,.035,.033],[1.01,.051,.048],[1.105,.048,.048],[1.345,.067,.065],[1.416,.036,.045]]);
      form(arm, a, [[1.185,.065,.063],[1.36,.078,.066],[1.422,.035,.042]]);
      form(20 + arm, a, [[.711,.028,.022],[.782,.049,.033],[.843,.033,.03]]);
      form(70, s * .122, [[1.115,.028,.021,.101],[1.33,.024,.023,.122],[1.46,.096,.021,.038]], 4);
    }
    form(0, 0, [[.788,.15,.201],[.88,.146,.198],[1.035,.118,.16],[1.30,.143,.197,.021],[1.398,.12,.21,.021],[1.463,.081,.09,.032]], 10);
    form(20, 0, [[1.422,.063,.062,.04],[1.567,.061,.064,.043]]);
    form(20, 0, [[1.483,.046,.052,.09],[1.54,.095,.08,.064],[1.626,.111,.092,.05],[1.699,.083,.077,.044],[1.727,.044,.048,.04]], 10);
    form(20, 0, [[1.563,.026,.018,.146],[1.583,.034,.019,.146],[1.615,.019,.012,.142]], 4);
    form(30, 0, [[1.532,.071,.083,-.007],[1.625,.108,.104,.024],[1.664,.12,.104,.042],[1.727,.087,.08,.038],[1.75,.043,.041,.031]], 10);
    form(70, 0, [[.918,.071,.134,-.185],[.978,.112,.168,-.176],[1.287,.099,.16,-.148],[1.387,.063,.127,-.119]], 8);
    form(70, 0, [[.982,.051,.124,-.262],[1.125,.051,.134,-.255]], 6);
    form(90, 0, [[1.646,.129,.115,.036],[1.737,.119,.108,.034],[1.77,.066,.068,.03]], 8);
    form(90, 0, [[1.637,.082,.099,.154],[1.655,.084,.10,.154]]);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1)); g.computeVertexNormals();
  return g;
}
function brolly() { const c = new THREE.ConeGeometry(.55, .24, 8, 1, true).rotateX(Math.PI / 2).toNonIndexed(), s = new THREE.CylinderGeometry(.012, .012, .95, 4).rotateX(Math.PI / 2).toNonIndexed(); c.computeVertexNormals(); c.translate(.06, .12, 2.12); s.translate(.06, .12, 1.7); const g = new THREE.InstancedBufferGeometry(), j = n => new THREE.Float32BufferAttribute([...c.attributes[n].array, ...s.attributes[n].array], 3); g.setAttribute('position', j('position')); g.setAttribute('normal', j('normal')); g.setAttribute('part', new THREE.Float32BufferAttribute([...Array(c.attributes.position.count).fill(0), ...Array(s.attributes.position.count).fill(40)], 1)); return g; }
export function people({ R, U, work, cam, poke, small, blocked, roads, on, weather, wet = () => .6 }) {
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
  // Give nearby walkers a little shoulder room. Solve in screen-visible
  // neighbourhoods only. Never move the traffic simulation's crossing points
  // or change its measured flows. Shadows get the same offsets as shoes.
  const grid = new Map(), local = [];
  function spacing(dt) {
    grid.clear(); local.length = 0;
    const x = C0 + cam.position.x, y = C0 + cam.position.y;
    for (const p of sim.all) {
      if ((p.x-x)**2 + (p.y-y)**2 + (p.z-cam.position.z)**2 > 3600) { if (p.dx || p.dy) { p.ox -= p.dx; p.oy -= p.dy; p.dx = p.dy = 0; } continue; }
      const q = roads.carts.around(p.x, p.y);
      const f = dt <= 0 ? 0 : Math.min(1, dt * 7);
      p.ox = ((p.ox || 0) - (p.dx || 0)) * (1-f) + (q ? q[0] : 0) * f;
      p.oy = ((p.oy || 0) - (p.dy || 0)) * (1-f) + (q ? q[1] : 0) * f;
      p.dx = (p.dx || 0) * (1-f*.4); p.dy = (p.dy || 0) * (1-f*.4);
      local.push(p);
    }
    // Two short passes through metre squares, not all pairs on the block.
    for (let pass=0; pass<2; pass++) {
      grid.clear();
      for (const p of local) {
        const x = p.x+p.ox+p.dx, y = p.y+p.oy+p.dy, cell = Math.floor(x)*65536 + Math.floor(y);
        for (let a=cell-65536; a<=cell+65536; a+=65536) for (let b=a-1; b<=a+1; b++) {
          for (let q=grid.get(b); q; q=q.nextInCell) {
            let dx = x-q.x-q.ox-q.dx, dy = y-q.y-q.oy-q.dy;
            if (dx*dx+dy*dy >= .36 || Math.abs(p.z-q.z) > .8) continue;
            // While passing, favour the right, instead of pushing each other backwards.
            if (p.go && q.go && Math.cos(p.h-q.h)<-.5) {
              dx += .24*Math.sin(p.h); dy -= .24*Math.cos(p.h);
            }
            let d = Math.hypot(dx,dy);
            if (d < .001) { dx = .01; d = .01; }
            const k = Math.max(0,.60-d)*.49/d;
            p.dx += dx*k; p.dy += dy*k; q.dx -= dx*k; q.dy -= dy*k;
          }
        }
        p.nextInCell = grid.get(cell); grid.set(cell,p);
      }
    }
    for (const p of local) {
      p.nextInCell = null;
      const d2 = p.dx*p.dx+p.dy*p.dy;
      if (d2 > .25) { const k=.5/Math.sqrt(d2); p.dx*=k; p.dy*=k; }
      if (d2 > .001 && blocked(p.x+p.ox+p.dx,p.y+p.oy+p.dy)) p.dx = p.dy = 0;
      p.ox += p.dx; p.oy += p.dy;
    }
    grid.clear(); local.length = 0;
  }
  // move everyone up to the clock. Runs before the traffic is drawn, so shadows underfoot go down with the cars'.
  me.move = (f, seconds, weekend) => {
    roads.soft.length = 0; me.on = me.ready && on(); if (!me.on) { if (sim.time !== null) { sim.clear(); last = ''; } return; }
    const W = mix(weekend, seconds); plan(f, W); if (!R0) { if (sim.time !== null) sim.clear(); return; }
    let d = sim.time === null ? 1e9 : seconds - sim.time; if (d < -43200) d += 86400; if (d < 0 || d > 90) { sim.clear(); stale = true; } const changed = stale; if (stale) { sim.time ??= seconds; sim.load(list, W); stale = false; }
    sim.cars = roads.moving; sim.held = roads.sim.held; if (d > 0 && d <= 90) sim.step(seconds, d, W); else if (sim.time === null) sim.time = seconds;
    if (d > 0 || changed) spacing(d > 0 ? d : 1);
  };
  me.draw = (month, tex, near) => {
    if (!me.on || !R0) return; M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); for (const b of all) b.n = 0; const ex = cam.position.x + C0, ey = cam.position.y + C0, ez = cam.position.z, T = COATS[month < 2 || month > 10 ? 0 : month > 4 && month < 9 ? 2 : 1], warm = month > 4 && month < 9, w = weather(), share = w === 'rain' ? .2 + .65 * Math.min(1, wet() * 1.25) : w === 'snow' ? .16 : 0;
    for (const c of roads.carts.folk.length ? sim.all.concat(roads.carts.folk) : sim.all) {
      const d2 = (c.x - ex) ** 2 + (c.y - ey) ** 2 + (c.z - ez) ** 2; if (d2 < .8 || !seen(c.x, c.y, c.z + 1) || !c.still && blocked(c.x, c.y)) continue; if (!c.still && me.bot?.(c, d2)) continue; if (d2 >= 3600 && d2 < 40000 && !c.still) { const q = roads.carts.around(c.x, c.y), k = .12; c.ox = (c.ox || 0) + ((q ? q[0] : 0) - (c.ox || 0)) * k; c.oy = (c.oy || 0) + ((q ? q[1] : 0) - (c.oy || 0)) * k; } const k = c.k * 9973, a = k % 1, b = k * 7.31 % 1, e = k * 3.77 % 1, g = k * 11.9 % 1, child = b < .07, tall = child ? .62 + .3 * e : .92 + .15 * e;
      const skin = Math.floor(a * 6), hair = g > .9 ? 4 : g > .84 ? 5 : Math.min(3, Math.floor(g * 5)), legs = warm && e < .38 ? 7 : Math.floor(e * 7), bare = warm && b > .25 ? 1 : 0;
      const style = Math.floor(k * 5.71 % 1 * 4), bag = k * 2.17 % 1 < (child ? .58 : .23), cap = style !== 2 && k * 8.93 % 1 < .18;
      const outfit = style * 1024 + bag * 4096 + cap * 8192 + Math.floor(k * 7.97 % 1 * 9) * 16384;
      put(d2 < (small ? 900 : 3600) ? close : far, c, T[Math.floor(b * T.length)], legs + skin * 8 + hair * 64 + bare * 512 + outfit, c.go ? c.ph % 6.2832 : -1, tall);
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
