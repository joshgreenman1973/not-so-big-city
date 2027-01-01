// People on foot near the camera, drawn from the simulation in walkers.js. What they look like is invented.
import * as THREE from './vendor/three.module.min.js';
import { crowdAt } from './holiday.js';
import { folkVS, folkFS, dogVS } from './shaders.js';
import { walkers, unpackWalks } from './walkers.js';
import { curve } from './fleet.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// coat colors for cold, mild and warm months
const COATS = [[0x17191d, 0x17191d, 0x22262e, 0x1f2a3d, 0x3b3f45, 0x5c5f63, 0x46503a, 0x9a7b55, 0x5e2230, 0x7f1d1d, 0x2c4a63, 0xb9b3a6], [0x1d2127, 0x2b3a4d, 0x4c6178, 0x6f7a80, 0x8a8f86, 0x5b6b4a, 0x9c5a3c, 0xb08d57, 0xd8d3c6, 0x7a2f36, 0x34566b, 0xc9b9a0], [0xf1efe9, 0xe8e6e0, 0xc9d8e4, 0x8fb2cc, 0x2a2f36, 0x3f5f86, 0xd98a76, 0xc0563f, 0xe2c26a, 0x7fa086, 0xb7a3c4, 0x9aa0a6]];
// Rings share their vertices, including at knees and elbows. The vertex shader
// bends the lower limbs. X points forward and Z points up, in metres.
export function figure(near) {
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
  // Tens: shirt, trousers, skin, hair, shoes, sleeves, shorts, bag, sole, cap, busy arm.
  if (!near) {
    for (const s of [-1, 1]) form(s < 0 ? 11 : 12, s * .09, [[0,.08,.07],[.89,.14,.12]], 4);
    form(0, 0, [[.81,.18,.31],[1.38,.18,.36],[1.49,.11,.16,.03]], 4);
    form(20, 0, [[1.47,.12,.11,.05],[1.73,.13,.12,.04]], 4);
    for (const s of [-1, 1]) form(s < 0 ? 103 : 104, s * .214, [[.76,.035,.035],[1.105,.05,.05],[1.4,.06,.06]], 4), s < 0 && form(123, -.214, [[.73,.014,.04,.045],[.88,.014,.04,.045]], 4); // drawn only when the arm is holding something
  } else if (near > 1) { // within a few steps: rounder limbs, sloping shoulders, hands with thumbs
    const soft = (part, y, rings, n = 12, sub = 3) => { const f = curve(rings.map(([z, rx, ry, x = 0, dy = 0]) => [z, rx, ry, x, dy])), R = []; for (let i = 0; i < rings.length; i++) for (let k = i ? 1 : sub; k <= sub; k++) R.push(f(i ? rings[i - 1][0] + (rings[i][0] - rings[i - 1][0]) * k / sub : rings[0][0])); const a = P.length; form(part, 0, R, n); const c = P.length - a; for (let j = 0; j < c; j += 3) P[a + j + 1] += y + R[Math.floor(j / 3 / n)][4]; };
    for (const s of [-1, 1]) {
      const leg = s < 0 ? 1 : 2, arm = leg + 2, y = s * .09, a = s * .214, q = -s;
      soft(10 + leg, y, [[.07,.048,.05],[.14,.05,.052,-.004],[.31,.069,.063,-.014],[.45,.06,.061,.008],[.52,.066,.067,.013],[.66,.083,.08,.004],[.80,.096,.087],[.88,.092,.08]]);
      soft(60 + leg, y, [[.53,.087,.086],[.60,.088,.086],[.858,.1,.088]], 12, 2);
      soft(40 + leg, y, [[.022,.15,.058,.053],[.045,.152,.061,.053],[.075,.135,.058,.046],[.10,.10,.054,.018],[.135,.066,.055,-.008]], 16, 2);
      soft(80 + leg, y, [[.002,.15,.06,.052],[.03,.156,.064,.053]], 16, 1);
      soft(50 + arm, a, [[.831,.027,.026],[.90,.034,.031],[1.01,.043,.041],[1.105,.041,.041],[1.20,.048,.046,0,q*.001],[1.27,.046,.043,0,q*.004],[1.335,.03,.028,.002,q*.01]]);
      soft(arm, a, [[1.185,.060,.056],[1.20,.062,.058,0,q*.001],[1.28,.061,.056,0,q*.004],[1.34,.061,.055,.002,q*.010],[1.385,.056,.05,.004,q*.020],[1.418,.045,.042,.007,q*.034],[1.442,.014,.016,.012,q*.056]], 16);
      if (s < 0) form(120 + arm, a, [[.735,.012,.038,.045],[.875,.012,.038,.045]], 4);
      soft(20 + arm, a, [[.684,.011,.009,.006],[.70,.026,.014,.004],[.745,.036,.018],[.785,.042,.021],[.815,.034,.023],[.85,.027,.026]], 10, 2);
      soft(20 + arm, a, [[.737,.006,.007,.056],[.752,.011,.011,.055],[.785,.012,.012,.046],[.812,.012,.013,.028]], 7, 1);
      form(70, s * .122, [[1.115,.028,.021,.101],[1.33,.024,.023,.122],[1.46,.096,.021,.038]], 6);
    }
    soft(0, 0, [[.788,.146,.196],[.80,.15,.20],[.89,.143,.194],[1.035,.12,.163],[1.18,.134,.177,.012],[1.30,.14,.188,.019],[1.375,.122,.196,.018],[1.42,.10,.168,.016],[1.447,.082,.118,.018],[1.478,.066,.076,.03]], 22);
    soft(20, 0, [[1.422,.066,.068,.034],[1.47,.055,.057,.038],[1.567,.057,.06,.043]], 14);
    soft(20, 0, [[1.476,.03,.036,.092],[1.492,.06,.056,.082],[1.54,.094,.079,.064],[1.585,.105,.088,.055],[1.626,.111,.092,.05],[1.67,.101,.087,.046],[1.699,.083,.077,.044],[1.727,.044,.048,.04]], 22);
    soft(20, 0, [[1.560,.008,.008,.146],[1.568,.020,.015,.146],[1.580,.024,.015,.147],[1.602,.016,.010,.146],[1.632,.008,.008,.143]], 8, 2);
    soft(30, 0, [[1.532,.071,.083,-.007],[1.58,.092,.097,.008],[1.625,.108,.104,.024],[1.664,.12,.104,.042],[1.70,.112,.098,.042],[1.727,.09,.082,.038],[1.744,.058,.055,.033],[1.752,.02,.02,.031]], 24);
    soft(70, 0, [[.918,.071,.134,-.185],[.978,.112,.168,-.176],[1.287,.099,.16,-.148],[1.387,.063,.127,-.119]], 14);
    soft(70, 0, [[.982,.051,.124,-.262],[1.125,.051,.134,-.255]], 10, 1);
    soft(90, 0, [[1.646,.129,.115,.036],[1.70,.127,.113,.035],[1.737,.113,.102,.034],[1.762,.08,.075,.031],[1.775,.02,.02,.03]], 20);
    form(90, 0, [[1.637,.082,.099,.154],[1.655,.084,.10,.154]], 14);
  } else {
    for (const s of [-1, 1]) {
      const leg = s < 0 ? 1 : 2, arm = leg + 2, y = s * .09, a = s * .214;
      form(10 + leg, y, [[.07,.052,.053],[.29,.069,.064,-.012],[.47,.068,.067,.012],[.56,.079,.077],[.86,.094,.083]]);
      form(60 + leg, y, [[.53,.081,.08],[.858,.099,.086]]);
      form(40 + leg, y, [[.025,.152,.061,.053],[.067,.14,.06,.05],[.124,.077,.056,-.004]]);
      form(80 + leg, y, [[.002,.149,.062,.052],[.032,.155,.064,.053]]);
      form(50 + arm, a, [[.831,.035,.033],[1.01,.051,.048],[1.105,.048,.048],[1.345,.067,.065],[1.416,.036,.045]]);
      form(arm, a, [[1.185,.065,.063],[1.36,.078,.066],[1.422,.035,.042]]);
      if (s < 0) form(120 + arm, a, [[.735,.012,.038,.045],[.875,.012,.038,.045]], 4); // a phone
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
// loose triangles, flat shaded: panels, tubes between two points, wheels
function kit() {
  const P = [], N = [], K = [], tri = (k, a, b, c) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { N.push(n[0] / l, n[1] / l, n[2] / l || +(l === 1)); K.push(k.length ? k[i] : k); } }, quad = (k, a, b, c, d) => { tri(k, a, b, c); tri(k.length ? [k[0], k[2], k[3]] : k, a, c, d); };
  const tube = (k, a, b, r, n = 4) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), t = d.map(v => v / l), o = Math.abs(t[2]) > .8 ? [1, 0, 0] : [0, 0, 1], u = [t[1] * o[2] - t[2] * o[1], t[2] * o[0] - t[0] * o[2], t[0] * o[1] - t[1] * o[0]], m = Math.hypot(...u), U = u.map(v => v / m), V = [t[1] * U[2] - t[2] * U[1], t[2] * U[0] - t[0] * U[2], t[0] * U[1] - t[1] * U[0]], at = (p, j) => { const q = (j + .5) * 6.28319 / n, c = Math.cos(q) * r, s = Math.sin(q) * r; return p.map((v, i) => v + U[i] * c + V[i] * s); }; for (let j = 0; j < n; j++) quad(k, at(a, j), at(a, j + 1), at(b, j + 1), at(b, j)); for (let j = 1; j < n - 1; j++) { tri(k, at(a, 0), at(a, j + 1), at(a, j)); tri(k, at(b, 0), at(b, j), at(b, j + 1)); } };
  return { tri, quad, tube, done() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1)); return g; } };
}
// An umbrella whose shaft runs through the raised left hand, leaning back so the canopy is over the head
function brolly() {
  const g = kit(), hand = [.233, .15, 1.36], top = [.09, .07, 2.12], d = top.map((v, i) => v - hand[i]), l = Math.hypot(...d), t = d.map(v => v / l), U = [t[2], 0, -t[0]], m = Math.hypot(...U), u = U.map(v => v / m), v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
  const at = (r, z, a) => top.map((q, i) => q + t[i] * z + (u[i] * Math.cos(a) + v[i] * Math.sin(a)) * r), S = Math.PI / 4;
  for (let j = 0; j < 8; j++) { const a = j * S, b = a + S, c = a + S / 2; g.tri(0, at(0, 0, 0), at(.3, -.055, a), at(.3, -.055, b)); g.quad(0, at(.3, -.055, a), at(.52, -.2, a), at(.47, -.175, c), at(.3, -.055, b)); g.tri(0, at(.3, -.055, b), at(.47, -.175, c), at(.52, -.2, b)); }
  g.tube(80, hand.map((q, i) => q - t[i] * .05), at(0, .05, 0), .008); g.tube(40, hand.map((q, i) => q - t[i] * .13), hand.map((q, i) => q + t[i] * .06), .016); return g.done();
}
// A stroller, measured from the feet of whoever pushes it, with the handle where their hands are
function stroller() {
  const g = kit(), Q = [-1, 1];
  for (const s of Q) { // wheels, then the frame
    g.tube(40, [.68, s * .25, .12], [.68, s * .29, .12], .12, 8); g.tube(40, [1.24, s * .17, .09], [1.24, s * .21, .09], .09, 8);
    g.tube(80, [.39, s * .22, 1.0], [1.24, s * .19, .11], .013); g.tube(80, [.68, s * .25, .12], [.92, s * .22, .47], .013);
  }
  g.tube(40, [.39, -.24, 1.0], [.39, .24, 1.0], .019, 5); g.tube(80, [.68, -.25, .12], [.68, .25, .12], .01);
  // seat: a tapered tub, then the basket beneath
  const box = (k, a, b, c, e, w, W, z0, z1) => { const L = [[a, -w, z0], [b, -w, z0], [b, w, z0], [a, w, z0]], H = [[c, -W, z1], [e, -W, z1], [e, W, z1], [c, W, z1]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(k, L[i], L[j], H[j], H[i]); } g.quad(k, L[3], L[2], L[1], L[0]); return H; };
  const T = box(0, .74, 1.08, .64, 1.16, .15, .19, .42, .64); g.quad(10, ...T.map(p => [p[0], p[1], .6])); box(40, .74, 1.08, .7, 1.12, .15, .17, .2, .3);
  // hood over the back of the seat
  const n = 5, h = (i, y) => { const a = Math.PI * (1.02 - .56 * i / n); return [.86 + Math.cos(a) * .25, y, .66 + Math.sin(a) * .32]; };
  for (let i = 0; i < n; i++) { g.quad(0, h(i, -.19), h(i, .19), h(i + 1, .19), h(i + 1, -.19)); for (const s of Q) g.tri(0, [.86, s * .19, .64], h(i, s * .19), h(i + 1, s * .19)); }
  // the child: blanket, face, hat
  box(50, .84, 1.12, .84, 1.06, .12, .1, .6, .7); g.tube(20, [.80, 0, .69], [.87, 0, .83], .068, 7); g.tube(10, [.79, 0, .77], [.83, 0, .875], .075, 7);
  // a rain cover from hood to foot, only in the wet
  const F = [h(n, 0), [1.12, 0, .84], [1.2, 0, .6]]; for (let i = 0; i < 2; i++) { const a = F[i], b = F[i + 1]; g.quad(110, [a[0], -.2, a[2]], [a[0], .2, a[2]], [b[0], .2, b[2]], [b[0], -.2, b[2]]); for (const s of Q) g.tri(110, [.86, s * .2, .62], [a[0], s * .2, a[2]], [b[0], s * .2, b[2]]); }
  return g.done();
}
// A dog, .6 m at the shoulder before scaling, x forward, and its leash. Digits as for people: 1-4 legs, 5 tail, 6 the leash, whose x runs from 0 at the hand to 1 at the collar. dogVS hangs it between the two.
const FUR = [0x1d1a18, 0x3b2a1e, 0x8a5f38, 0xb98d57, 0xd9c19a, 0xe9e4d8, 0x5e5b58, 0x9b6a3c, 0x2b2624];
function dog() {
  const g = kit(), sweep = (k, R, n = 7) => { const at = ([x, z, ry, rz], j) => { const a = (j + .5) * 6.28319 / n; return [x, Math.cos(a) * ry, z + Math.sin(a) * rz]; }; for (let i = 1; i < R.length; i++) for (let j = 0; j < n; j++) g.quad(k, at(R[i - 1], j), at(R[i - 1], j + 1), at(R[i], j + 1), at(R[i], j)); for (const q of [0, R.length - 1]) for (let j = 1; j < n - 1; j++) g.tri(k, at(R[q], 0), at(R[q], q ? j : j + 1), at(R[q], q ? j + 1 : j)); };
  sweep(0, [[-.40, .50, .05, .06], [-.34, .49, .10, .11], [-.12, .47, .105, .115], [.12, .455, .12, .145], [.27, .48, .105, .14], [.36, .53, .07, .10]]); // body
  g.tube(0, [.26, 0, .52], [.42, 0, .72], .072, 7); sweep(0, [[.33, .76, .05, .06], [.40, .765, .078, .075], [.50, .755, .066, .062], [.53, .74, .042, .042]]); sweep(10, [[.49, .735, .056, .055], [.57, .728, .049, .047], [.625, .722, .038, .038]], 7); g.tube(40, [.615, 0, .752], [.64, 0, .748], .02, 5);
  for (const s of [-1, 1]) { g.tri(50, [.37, s * .035, .825], [.40, s * .085, .80], [.36, s * .085, .885]); g.tri(50, [.40, s * .085, .80], [.43, s * .04, .82], [.36, s * .085, .885]); g.tube(40, [.50, s * .044, .785], [.512, s * .05, .787], .011, 4);
    const f = s < 0 ? 1 : 2, b = s < 0 ? 4 : 3; g.tube(f, [.24, s * .075, .46], [.23, s * .075, .22], .038, 5); g.tube(10 + f, [.23, s * .075, .22], [.24, s * .075, .02], .025, 5); g.tube(10 + f, [.225, s * .075, .02], [.285, s * .075, .02], .024, 5);
    g.tube(b, [-.28, s * .075, .48], [-.25, s * .08, .27], .058, 5); g.tube(b, [-.25, s * .08, .27], [-.345, s * .08, .17], .03, 5); g.tube(10 + b, [-.345, s * .08, .17], [-.32, s * .08, .02], .024, 5); g.tube(10 + b, [-.335, s * .08, .02], [-.27, s * .08, .02], .024, 5); }
  g.tube(5, [-.38, 0, .54], [-.52, 0, .62], .03, 5); g.tube(5, [-.52, 0, .62], [-.60, 0, .74], .019, 5);
  g.tube(120, [.335, 0, .60], [.355, 0, .625], .082, 8); // collar
  const cord = (t, j) => [t, Math.cos(j * 2.0944), Math.sin(j * 2.0944)]; for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) g.quad(126, cord(i / 12, j), cord((i + 1) / 12, j), cord((i + 1) / 12, j + 1), cord(i / 12, j + 1)); // leash
  // round the shading, so a fluffy coat can swell without opening seams
  const o = g.done(), P = o.attributes.position.array, N = o.attributes.normal.array, K = o.attributes.part.array, at = new Map(), key = i => [K[i], ...[0, 1, 2].map(q => Math.round(P[i * 3 + q] * 2000))].join();
  for (let i = 0; i < K.length; i++) { const k = key(i), v = at.get(k) || [0, 0, 0]; for (let q = 0; q < 3; q++) v[q] += N[i * 3 + q]; at.set(k, v); }
  for (let i = 0; i < K.length; i++) { const v = at.get(key(i)), l = Math.hypot(...v); if (l > .01) for (let q = 0; q < 3; q++) N[i * 3 + q] = v[q] / l; }
  return o;
}
export function people({ R, U, work, cam, poke, small, blocked, roads, on, weather, wet = () => .6 }) {
  const C0 = 24000, scene = new THREE.Scene(), depth = { value: null }, nf = { value: null }, mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uD: depth, uNF: nf }, vertexShader: folkVS, fragmentShader: folkFS, side: THREE.DoubleSide }), sim = walkers(), cache = new Map(), loading = new Map(), bad = new Map(), MAX = small ? 2600 : 11000;
  const batch = (g, max) => { const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; const a = ['pose', 'look'].map(n => { const q = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; }); scene.add(mesh); return { g, mesh, a, max, n: 0 }; };
  const fine = batch(figure(2), small ? 60 : 130), close = batch(figure(1), small ? 260 : 900), far = batch(figure(false), MAX), cover = batch(brolly(), small ? 500 : 2200), prams = batch(stroller(), small ? 90 : 360), dogs = batch(dog(), small ? 90 : 360), all = [fine, close, far, cover, prams, dogs]; let near_ = null; dogs.mesh.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: mat.uniforms, vertexShader: dogVS, fragmentShader: folkFS, side: THREE.DoubleSide }); let meta = null, tiles = null, last = '', list = [], stale = false, R0 = 0;
  const me = { sim, ready: false, drawn: 0, all, mat };
  let startup;
  me.load = () => startup ??= init();
  async function init() { const r = await fetch('walk/index.json'); if (!r.ok) throw Error('walks'); meta = await r.json(); tiles = new Set(meta.blocks); me.ready = true; poke(); work({ t: 'json', url: 'walkwith.bin' }).then(k => { near_ = k; poke(); }).catch(() => { }); }
  // the share of people on foot by day who push a stroller or walk a dog here, from bake/walkwith.py
  const local_ = (w, x, y) => { const i = Math.floor(x / near_.s), j = Math.floor(y / near_.s), n = near_.n; return i < 0 || j < 0 || i >= n || j >= n ? 0 : (near_[w].q.charCodeAt(j * n + i) - 35) / 1000 * near_[w].k; };
  // how much each modeled hour counts at this time of day
  const mix = (weekend, seconds) => { const T = meta.hours[weekend ? 1 : 0], h = seconds / 3600 - .5, i = Math.floor(h), u = h - i, a = T[(i + 24) % 24], b = T[(i + 25) % 24]; return [weekend ? 1 : 0, ...a.map((v, k) => Math.round((v * (1 - u) + b[k] * u) * 50) / 50)]; };
  me.range = f => f.d > 1500 ? 0 : clamp(f.d * .5 + 270, 300, small ? 340 : 720);
  // Walk and the crowd simulation share the same 1 km tiles, even during a flight in.
  function loadWalk(q) {
    if (!loading.has(q)) loading.set(q, work({ t: 'json', url: 'walk/' + q + '.bin' }).then(r => {
      const d = unpackWalks(r, crowdAt); cache.set(q, d); return d;
    }).catch(() => { bad.set(q, (bad.get(q) || 0) + 1); return []; })
      .finally(() => { loading.delete(q); last = ''; poke(); }));
    return loading.get(q);
  }
  function plan(f, W) {
    const range = me.range(f), key = [Math.round(f.x / 35), Math.round(f.y / 35), Math.round(range / 60), cache.size].join(); if (key === last) return; last = key; R0 = range; list = []; stale = true; if (!range) return;
    const want = []; for (let i = Math.floor((f.x - range) / 1000); i <= (f.x + range) / 1000; i++) for (let j = Math.floor((f.y - range) / 1000); j <= (f.y + range) / 1000; j++) if (tiles.has(i + '_' + j)) want.push(i + '_' + j);
    for (const q of cache.keys()) if (cache.size > 16 && !want.includes(q)) cache.delete(q);
    for (const q of want) { const d = cache.get(q); if (!d) { if (loading.has(q) || bad.get(q) > 2) continue; loadWalk(q); continue; } for (const g of d) { const m = (g.x - f.x) ** 2 + (g.y - f.y) ** 2; if (m < range * range) { g.m = m; list.push(g); } } }
    // busy places: keep the nearest blocks if everyone wouldn't fit
    let t = 0; const n = g => sim.count(g, W); for (const g of list) t += n(g); if (t > MAX * .9) { list.sort((a, b) => a.m - b.m); t = 0; let k = 0; while (k < list.length && (t += n(list[k])) < MAX * .9) k++; list.length = k; }
  }
  const M = new THREE.Matrix4(); function seen(x, y, z) { const m = M.elements; x -= C0; y -= C0; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return w > -1 && Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) < w + 6 && Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) < w + 6; }
  const put = (b, c, x, y, z, w) => { if (b.n >= b.max) return; const i = b.n++ * 4, p = b.a[0].array, q = b.a[1].array; p[i] = c.x - C0 + (c.ox || 0); p[i + 1] = c.y - C0 + (c.oy || 0); p[i + 2] = c.z + .02; p[i + 3] = c.h; q[i] = x; q[i + 1] = y; q[i + 2] = z; q[i + 3] = w; };
  // Give nearby walkers a little shoulder room. Solve in screen-visible
  // neighbourhoods only. Never move the traffic simulation's crossing points
  // or change its measured flows. Shadows get the same offsets as shoes.
  const grid = new Map(), local = [];
  // What someone walking sees coming. Tree beds and sidewalk tables are noticed 7 meters off and passed on a long, shallow line; posts and hydrants 4 meters off.
  const soft_ = t => { t = Math.max(0, Math.min(1, t)); return t*t*(3-2*t); }, W2 = [0,0], B = new Map(); let bedsAt = null, tablesAt = null;
  function strips(x, y) {
    const beds = roads.beds?.(x, y) || [], tables = roads.tables?.(x, y) || []; if (beds === bedsAt && tables === tablesAt) return; bedsAt = beds; tablesAt = tables; B.clear();
    for (const b of [...beds, ...tables]) { const o = { x: b[0], y: b[1], z: b[2], ux: b[3], uy: b[4], vx: b[5], vy: b[6], L: b[7], D: b[8], to: 0 }, free = m => ![-1, 0, 1].some(k => blocked(o.x+o.ux*o.L*k+o.vx*m, o.y+o.uy*o.L*k+o.vy*m)); o.to = free(o.D+.65) ? .38 : free(o.D+.4) ? .2 : -1; const i = Math.floor(o.x/8), j = Math.floor(o.y/8); for (let a=i-1; a<=i+1; a++) for (let c=j-1; c<=j+1; c++) { const k = a*65536+c, l = B.get(k); if (l) l.push(o); else B.set(k,[o]); } }
  }
  function ahead(p, cx, cy) {
    const x = p.x+cx, y = p.y+cy, ux = p.ux ?? Math.cos(p.h), uy = p.uy ?? Math.sin(p.h); let most = 0, sx = 0, sy = 0;
    for (const b of B.get(Math.floor(x/8)*65536+Math.floor(y/8)) || []) { if (b.to < 0 || Math.abs(p.z-b.z) > 1.5) continue; const ex = x-b.x, ey = y-b.y, v = ex*b.vx+ey*b.vy, to = b.D+b.to+(p.pram ? .16 : 0); if (v >= to || v < -b.D-.3) continue; const end = Math.abs(ex*b.ux+ey*b.uy)-b.L, far = Math.abs(ux*b.ux+uy*b.uy) > .8 ? 7 : 1.6; if (end > far) continue; const k = (to-v)*soft_((far-end)/(far-.4)); if (k > most) { most = k; sx = b.vx*k; sy = b.vy*k; } }
    if (!p.wait) { const X = x+sx, Y = y+sy; let best = 0, m = 0, seen = null; for (let s=0; s<=4; s+=2) { const i = Math.floor((X+ux*s)/2), j = Math.floor((Y+uy*s)/2); for (let a=i-1; a<=i+1; a++) for (let c=j-1; c<=j+1; c++) for (const q of roads.obstacles.get(a*32768+c) || []) {
        const dx = q.x-X, dy = q.y-Y, a_ = dx*ux+dy*uy; if (a_ > 4.2 || a_ < -1.4 || Math.abs(p.z-q.z) > 1.2) continue; const l = dy*ux-dx*uy, r = q.clearance+.06; if (Math.abs(l) >= r) continue; const k = soft_(a_ > 0 ? (4.2-a_)/3.4 : (1.4+a_)/1.2); let d = l > 0 ? l-r : l+r; if (d*(sy*ux-sx*uy) < -.02) d = d > 0 ? d-2*r : d+2*r; if (blocked(X-uy*d*1.4, Y+ux*d*1.4)) d = d > 0 ? d-2*r : d+2*r; if (Math.abs(d*k) > best) { best = Math.abs(d*k); m = d*k; } } } sx -= uy*m; sy += ux*m; }
    W2[0] = cx+sx; W2[1] = cy+sy;
    roads.lanes.sidewalk(p,ux,uy,W2,blocked);
    return W2;
  }
  // someone looking around in Walk takes up room on the sidewalk too, so people step around them
  let guest = null, cellOf = 0;
  function visitor() {
    const v = me.visitor?.(), O = roads.obstacles, l = guest && O.get(cellOf);
    if (l) { const i = l.indexOf(guest); if (i >= 0) l.splice(i, 1); }
    guest = v && { x: v[0], y: v[1], z: v[2], clearance: .8, visitor: true }; if (!guest) return;
    cellOf = Math.floor(v[0]/2)*32768+Math.floor(v[1]/2); const c = O.get(cellOf); if (c) c.push(guest); else O.set(cellOf, [guest]);
  }
  // everyone near a spot, as circles: [x, y, z, radius]. A stroller is a second circle out in front
  me.bodies = (x, y, r) => {
    const out = []; if (!me.on || !R0) return out;
    for (const c of roads.carts.folk.length || roads.fares.length ? sim.folks.concat(roads.carts.folk, roads.fares) : sim.folks) {
      const X = c.x+(c.ox||0), Y = c.y+(c.oy||0); if (Math.abs(X-x) > r || Math.abs(Y-y) > r) continue;
      out.push([X, Y, c.z, c.kid ? .42 : .52]); if (c.pram) out.push([X+Math.cos(c.h)*.85, Y+Math.sin(c.h)*.85, c.z, .6]);
    }
    return out;
  };
  function spacing(dt) {
    grid.clear(); local.length = 0; visitor();
    const x = C0 + cam.position.x, y = C0 + cam.position.y; strips(x, y);
    for (const p of sim.folks) {
      if ((p.x-x)**2 + (p.y-y)**2 + (p.z-cam.position.z)**2 > 3600) { if (p.own) { p.own = false; p.rx = null; p.dx = p.dy = 0; } continue; }
      const q = roads.carts.around(p.x, p.y);
      const f = dt <= 0 ? 0 : Math.min(1, dt * 7);
      const w = ahead(p, q ? q[0] : 0, q ? q[1] : 0); p.px = p.ox || 0; p.py = p.oy || 0; p.first = !p.own; p.own = true;
      p.ox = p.first ? w[0] : (p.px - (p.dx || 0)) * (1-f) + w[0] * f;
      p.oy = p.first ? w[1] : (p.py - (p.dy || 0)) * (1-f) + w[1] * f;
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
            const clearance=p.wait && q.wait ? .70 : .60;
            if (dx*dx+dy*dy >= clearance*clearance || Math.abs(p.z-q.z) > .8) continue;
            // While passing, favour the right, instead of pushing each other backwards.
            if (p.go && q.go && Math.cos(p.h-q.h)<-.5) {
              dx += .24*Math.sin(p.h); dy -= .24*Math.cos(p.h);
            }
            let d = Math.hypot(dx,dy);
            if (d < .001) { dx = .01; d = .01; }
            const k = Math.max(0,clearance-d)*.49/d;
            p.dx += dx*k; p.dy += dy*k; q.dx -= dx*k; q.dy -= dy*k;
          }
        }
        p.nextInCell = grid.get(cell); grid.set(cell,p);
      }
      for (const p of local) {
        const x=p.x+p.ox+p.dx, y=p.y+p.oy+p.dy;
        const cell=Math.floor(x/2)*32768+Math.floor(y/2);
        for(let i=cell-32768;i<=cell+32768;i+=32768) for(let j=i-1;j<=i+1;j++) {
          const obstacles=roads.obstacles.get(j);
          if(!obstacles) continue;
          for(const q of obstacles){
            const dx=x-q.x, dy=y-q.y, d2=dx*dx+dy*dy;
            if(d2>=q.clearance*q.clearance || Math.abs(p.z-q.z)>1.2) continue;
            const d=Math.sqrt(d2);
            if(d<.001) { p.dx+=q.clearance; continue; }
            const amount=(q.clearance-d)*.94/d;
            p.dx+=dx*amount; p.dy+=dy*amount;
          }
        }
      }
      for (const p of local) if (p.pram || p.dog) {
        // Room along the whole stroller, from the hands to the front wheels, or around the dog. The pusher gives a little ground too.
        const C = Math.cos(p.h), S = Math.sin(p.h), l = p.dog ? .5 * (p.ds || -1) : 0, from = p.dog ? .9 : .3, to = p.dog ? .9 : 1.2, room = p.dog ? .62 : .68, X = p.x+p.ox+p.dx-l*S, Y = p.y+p.oy+p.dy+l*C, i0 = Math.floor(X+.7*C), j0 = Math.floor(Y+.7*S);
        for (let i=i0-2; i<=i0+2; i++) for (let j=j0-2; j<=j0+2; j++) for (let q=grid.get(i*65536+j); q; q=q.nextInCell) {
          if (q === p || Math.abs(p.z-q.z) > .8) continue; const dx = q.x+q.ox+q.dx-X, dy = q.y+q.oy+q.dy-Y, a = dx*C+dy*S, b = dy*C-dx*S, e = a - Math.max(from, Math.min(to, a)), d2 = e*e+b*b; if (d2 >= room*room) continue;
          const side = b >= 0 ? 1 : -1, k = Math.sqrt(room*room-e*e)-Math.abs(b), give = q.pram ? .5 : p.wait ? .85 : 1; q.dx -= side*k*give*S; q.dy += side*k*give*C; q.shy = 1; p.dx += side*k*(1-give)*S; p.dy -= side*k*(1-give)*C;
        }
      }
    }
    for (const p of local) {
      p.nextInCell = null;
      const d2 = p.dx*p.dx+p.dy*p.dy, most = p.shy ? 1.1 : .7; p.shy = 0; if (d2 > most*most) { const k=most/Math.sqrt(d2); p.dx*=k; p.dy*=k; }
      const bx = p.ox, by = p.oy, ux = p.ux ?? Math.cos(p.h), uy = p.uy ?? Math.sin(p.h); let X = p.ox+p.dx, Y = p.oy+p.dy;
      if (!p.first) { // nobody slides: drift sideways at under half of walking pace, and never fast enough backward to undo a step
        const ex = X-p.px, ey = Y-p.py, side = (p.wait ? .55 : .42*p.v)*dt, on = (p.wait ? .55 : .3*p.v)*dt, a = Math.max(-on, Math.min(on, ex*ux+ey*uy)), c = Math.max(-side, Math.min(side, ey*ux-ex*uy)); X = p.px+a*ux-c*uy; Y = p.py+a*uy+c*ux; }
      if (blocked(p.x+X,p.y+Y) && !blocked(p.x,p.y)) { const k = p.first || blocked(p.x+p.px,p.y+p.py) ? 0 : 1; X = p.px*k; Y = p.py*k; }
      { // whatever else happened, nobody ends up standing in a tree bed, a table or a post
        const x = p.x+X, y = p.y+Y; let sx = 0, sy = 0; for (const b of B.get(Math.floor(x/8)*65536+Math.floor(y/8)) || []) { if (Math.abs(p.z-b.z) > 1.5) continue; const ex = x-b.x, ey = y-b.y, u = ex*b.ux+ey*b.uy, v = ex*b.vx+ey*b.vy, a = b.L+.2-Math.abs(u), c = b.D+.2-v, e = b.D+.2+v; if (a <= 0 || c <= 0 || e <= 0) continue; const W = [[a, b.ux*Math.sign(u||1), b.uy*Math.sign(u||1)], [c, b.vx, b.vy], [e, -b.vx, -b.vy]].sort((m, n) => m[0]+(m[1]*ux+m[2]*uy < -.5 ? 1.2 : 0)-n[0]-(n[1]*ux+n[2]*uy < -.5 ? 1.2 : 0)).find(w => !blocked(x+w[1]*(w[0]+.1), y+w[2]*(w[0]+.1))); if (W) { sx = W[1]*W[0]; sy = W[2]*W[0]; break; } }
        if (!sx && !sy) for (let i = Math.floor(x/2)-1, a = i; a < i+3; a++) for (let j = Math.floor(y/2)-1, c = j; c < j+3; c++) for (const q of roads.obstacles.get(a*32768+c) || []) { const ex = x-q.x, ey = y-q.y, d = Math.hypot(ex, ey) || .01, r = q.clearance-.08; if (d < r && Math.abs(p.z-q.z) < 1.2) { sx = ex/d*(r-d); sy = ey/d*(r-d); } }
        const m = Math.hypot(sx, sy); if (m) { const k = p.first ? 1 : Math.min(1, 1.5*dt/m); if (!p.first && p.rx != null && Math.hypot(p.rx-x, p.ry-y) < .5 && Math.hypot(p.rx-p.x, p.ry-p.y) < 3) { X = p.rx-p.x; Y = p.ry-p.y; } /* no farther in: step around from where they are */ X += sx*k; Y += sy*k; if (p.wait && p.wx != null) { p.wx += sx*k; p.wy += sy*k; } } }
      p.ox = X; p.oy = Y; p.dx = X-bx; p.dy = Y-by;
      // the body turns toward where it's going, and the feet cover the ground it covers
      const x1 = p.x+X, y1 = p.y+Y; if (p.rx == null || dt <= 0) { if (p.rx == null) p.h = Math.atan2(uy, ux); } else { const mx = x1-p.rx, my = y1-p.ry, m = Math.hypot(mx,my), turn = (to, k) => { const d = Math.atan2(Math.sin(to-p.h), Math.cos(to-p.h)); p.h += d*Math.min(1,dt*k); }; if (m < 6*dt+.3) { p.go = m > (p.wait ? .35 : .2)*p.v*dt ? 1 : 0; if (p.go) { p.ph += m*4.3; turn(Math.atan2(my,mx), 7); } else if (p.wait) turn(Math.atan2(uy,ux), 3); } } p.rx = x1; p.ry = y1;
    }
    grid.clear(); local.length = 0;
  }
  // move everyone up to the clock. Runs before the traffic is drawn, so shadows underfoot go down with the cars'.
  // Out together: about a third of people at the start of a workday, half through the day and up to two thirds in the evening and on weekends. More with small children where more live and while they're up
  sim.mixer = (x, y) => { const h = me.hour, off = me.weekend, s = h < 6 ? .35 : h < 10 ? off ? .5 : .32 : h < 17 ? off ? .64 : .48 : h < 23 ? .62 : .5, up = h < 7 || h > 21 ? .02 : h > 19.5 ? .1 : !off && h > 9 && h < 14.5 ? .14 : .26; return [s, near_ ? up * clamp(local_('kids', x, y) / .022, .35, 1.8) : up]; };
  sim.room = (x, y, z) => { if (blocked(x, y)) return false; for (const b of B.get(Math.floor(x/8)*65536+Math.floor(y/8)) || []) if (Math.abs(b.z-z) < 1.5 && Math.abs((x-b.x)*b.ux+(y-b.y)*b.uy) < b.L+.3 && Math.abs((x-b.x)*b.vx+(y-b.y)*b.vy) < b.D+.2) return false; return true; };
  me.hour = 12; me.move = (f, seconds, weekend, fest = 0) => {
    const was = Math.floor(me.hour); me.hour = seconds / 3600; me.weekend = !!weekend; if (was !== Math.floor(me.hour)) for (const g of sim.segs) g.mix = null;
    roads.soft.length = 0; me.on = me.ready && on(); if (!me.on) { if (sim.time !== null) { sim.clear(); last = ''; } return; }
    const W = [...mix(weekend, seconds), fest]; if (fest !== me.fest) { me.fest = fest; last = ''; } plan(f, W); if (!R0) { if (sim.time !== null) sim.clear(); return; }
    let d = sim.time === null ? 1e9 : seconds - sim.time; if (d < -43200) d += 86400; if (d < 0 || d > 90) { sim.clear(); stale = true; } const changed = stale; if (stale) { sim.time ??= seconds; sim.load(list, W); stale = false; }
    sim.cars = roads.moving; sim.held = roads.sim.heldWalk; if (d > 0 && d <= 90) sim.step(seconds, d, W); else if (sim.time === null) sim.time = seconds;
    if (me.guests) { const F = sim.folks; let n = 0; for (const c of F) if (!c.guest) F[n++] = c; F.length = n; me.guests(d > 0 && d <= 90 ? d : changed ? 9 : 0); } // the 50 people with names
    // The road tile can arrive after the walking tile, including while paused.
    const lanesChanged=roads.lanes.refresh(roads.bikePaths(),cam.position.x+C0,cam.position.y+C0);
    if (d > 0 || changed || lanesChanged) spacing(d > 0 ? d : 1);
  };
  me.draw = (month, tex, near) => {
    if (!me.on || !R0) return; M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); for (const b of all) b.n = 0; const ex = cam.position.x + C0, ey = cam.position.y + C0, ez = cam.position.z, T = COATS[month < 2 || month > 10 ? 0 : month > 4 && month < 9 ? 2 : 1], warm = month > 4 && month < 9, w = weather(), share = w === 'rain' ? .2 + .65 * Math.min(1, wet() * 1.25) : w === 'snow' ? .16 : 0, hr = me.hour, out = (hr < 6 ? .02 : hr < 8 ? .02 + .49 * (hr - 6) : hr < 18.5 ? 1 : hr < 21.5 ? 1 - .32 * (hr - 18.5) : .04) * (share ? .45 : 1), walkies = (hr < 5 ? .5 : hr < 6 ? .5 + 1.1 * (hr - 5) : hr < 9 ? 1.6 : hr < 10 ? 1.6 - .8 * (hr - 9) : hr < 16 ? .8 : hr < 18 ? .8 + .3 * (hr - 16) : hr < 23 ? 1.4 : 1.4 - .9 * (hr - 23)) * (share ? .6 : 1);
    for (const c of roads.carts.folk.length || roads.fares.length ? sim.folks.concat(roads.carts.folk, roads.fares) : sim.folks) {
      const d2 = (c.x - ex) ** 2 + (c.y - ey) ** 2 + (c.z - ez) ** 2;
      // Use the head's actual position. Distance to the shoes never gets below
      // 1.68 m at eye level, even when the camera is inside someone's coat.
      if (d2 < 16 && ez - c.z > -.2 && ez - c.z < 2.35 && (c.x + (c.ox || 0) - ex) ** 2 + (c.y + (c.oy || 0) - ey) ** 2 < .16) continue;
      if (!seen(c.x, c.y, c.z + 1) || !c.still && blocked(c.x, c.y)) continue; if (!c.still && !c.lead && !c.with && !c.guest && me.bot?.(c, d2)) continue; if (d2 >= 3600 && d2 < 40000 && !c.still) { const q = roads.carts.around(c.x, c.y), k = .12; c.ox = (c.ox || 0) + ((q ? q[0] : 0) - (c.ox || 0)) * k; c.oy = (c.oy || 0) + ((q ? q[1] : 0) - (c.oy || 0)) * k; } const k = c.k * 9973, a = k % 1, b = k * 7.31 % 1, e = k * 3.77 % 1, g = k * 11.9 % 1, child = !!c.kid, tall = c.tall ? c.tall : child ? .5 + .2 * e : b < .05 ? .84 + .08 * e : .92 + .15 * e;
      // who has a stroller or a dog is settled out of view, so nobody's vanishes as the hour changes
      if (near_ && !c.still && !c.lead && (c.pr === undefined || d2 > 90000)) { if (c.pr === undefined) { c.pr = k * 5.13 % 1 / Math.max(1e-6, local_('kids', c.x, c.y)); c.dr = k * 6.37 % 1 / Math.max(1e-6, local_('dogs', c.x, c.y)); } c.pram = !child && c.pr < out; c.dog = !child && !c.pram && c.dr < walkies; }
      const pram = c.pram && d2 < 62500, pup = c.dog && d2 < 62500, held = !pram && share && g * 1.7 % 1 < share && !child && d2 < 62500 && !c.still;
      const skin = Math.floor(a * 6), hair = c.gray ? 4 + (g > .5) : g > .9 ? 4 : g > .84 ? 5 : Math.min(3, Math.floor(g * 5)), legs = warm && e < .38 ? 7 : Math.floor(e * 7), bare = warm && b > .25 ? 1 : 0;
      const style = Math.floor(k * 5.71 % 1 * 4), bag = k * 2.17 % 1 < (child ? .58 : .23), cap = style !== 2 && k * 8.93 % 1 < (pram && share ? .9 : .18);
      // Eyes on a phone: more of those standing at a light than of those walking, fewer of those with company
      const alone = !c.with && !c.lead, p = k * 3.31 % 1, free = !child && !pup && !pram && d2 < 62500 && !c.still, hand = d2 < 62500 && (child ? c.slot === 1 && c.aside && !c.lead.pram : !pram && c.with?.[0].kid && c.with[0].aside), phone = free && p < (alone ? c.wait ? .4 : .18 : c.with?.[0].kid ? .03 : c.wait ? .16 : .06), call = free && !phone && alone && p > .96;
      const outfit = style * 1024 + bag * 4096 + cap * 8192 + Math.floor(k * 7.97 % 1 * 9) * 16384 + (held ? 262144 : 0) + (pram ? 524288 : 0) + (pup ? 1048576 : 0) + (phone ? 2097152 : 0) + (call ? 4194304 : 0) + (hand ? 8388608 : 0), tone = legs + skin * 8 + hair * 64 + bare * 512 + outfit, step = c.go ? c.ph % 6.2832 : -1;
      put(d2 < (small ? 64 : 200) && fine.n < fine.max ? fine : d2 < (small ? 900 : 3600) ? close : far, c, T[Math.floor(b * T.length)], tone, step, tall);
      if (held) put(cover, c, [0x15171b, 0x15171b, 0x20304a, 0x5b1f28, 0xb7bdc2, 0x2f5d50, 0xc9a23a][Math.floor(a * 7)], tone, step, tall);
      if (pram) put(prams, c, [0x1b1d21, 0x24282e, 0x2b3a52, 0x55595c, 0x7d2b30, 0x3f5a4c, 0x8c7a5c][Math.floor(e * 7)], (Math.floor(b * 5) + 1) % 7 + skin * 8 + 4 * 16384 + (share ? 262144 : 0), -1, tall);
      if (pup) { // a leash length ahead and to one side, or the other side where a wall is in the way
        const u = k * 4.41 % 1, v = k * 9.17 % 1, [S, Q] = near_.dogs.mix, big = u < S ? 0 : u < S + Q ? 1 : 2, on = .42 + Math.floor(v * 8) * .1, side = (q, m) => [on - .3, on + .45].some(f => !sim.room(c.x + (c.ox || 0) + Math.cos(c.h) * f - Math.sin(c.h) * q * m, c.y + (c.oy || 0) + Math.sin(c.h) * f + Math.cos(c.h) * q * m, c.z)); c.ds ??= -1; if (d2 < 10000 && side(c.ds, .55) && !side(-c.ds, .55)) c.ds = -c.ds; const now = performance.now(); c.dw = c.dw === undefined ? c.ds : c.dw + Math.max(-1, Math.min(1, (c.ds - c.dw) / Math.max(1e-6, .0016 * Math.min(200, now - c.dt)))) * .0016 * Math.min(200, now - c.dt); c.dt = now;
        const fluff = big === 0 ? (e < .75 ? 1 : 0) : big === 1 ? (e < .3 ? 1 : 0) : e < .25 ? 1 : 0; put(dogs, c, FUR[Math.floor(b * FUR.length)], Math.min(7, Math.max(0, Math.round((tall - .92) / .022))) + Math.floor(v * 8) * 8 + Math.floor(g * 4) * 128 + fluff * 512 + (big === 0 ? 1024 : 0) + Math.floor(a * 4) * 2048 + (e * 13.7 % 1 < .65 ? 8192 : 0) + Math.round((c.dw + 1) * 31) * 16384, c.go ? c.ph * 2 % 6.2832 : -1, c.dl = big === 0 ? .56 + .14 * e : big === 1 ? .74 + .12 * e : .98 + .14 * e); c.da = on;
      }
    }
    depth.value = tex; nf.value = near; me.drawn = fine.n + close.n + far.n; for (const b of all) { b.mesh.visible = b.n > 0; if (!b.n) continue; b.g.instanceCount = b.n; for (const q of b.a) { q.clearUpdateRanges(); q.addUpdateRange(0, b.n * 4); q.needsUpdate = true; } } R.render(scene, cam);
  };
  me.shadows = () => { if (!me.on || !R0) return; const ex = cam.position.x + C0, ey = cam.position.y + C0, ez = cam.position.z; for (const c of sim.folks) if ((c.x - ex) ** 2 + (c.y - ey) ** 2 + (c.z - ez) ** 2 < 4900) { roads.soft.push(c); if (c.dog && c.dl) { const C = Math.cos(c.h), S = Math.sin(c.h), l = .55 * c.dw, a = c.da + .05; roads.soft.push({ x: c.x + (c.ox || 0) + C * a - S * l, y: c.y + (c.oy || 0) + S * a + C * l, z: c.z, h: c.h, sl: 1.05 * c.dl, sw: .5 * c.dl, beast: 1 }); } } for (const c of roads.carts.folk) roads.soft.push(c); };
  // Walk can be requested before the first crowd has loaded, or with people off.
  // Segments live in the kilometre square of their midpoint, including at a seam.
  me.spot = async (x, y, r, ok, az = 0) => {
    if (!me.ready) { try { await me.load(); } catch { return null; } }
    const sq = [], pad = r + 70;
    for (let i = Math.floor((x - pad) / 1000); i <= (x + pad) / 1000; i++)
      for (let j = Math.floor((y - pad) / 1000); j <= (y + pad) / 1000; j++) {
        const q = i + '_' + j;
        if (tiles.has(q)) sq.push(cache.get(q) || loadWalk(q));
      }
    const paths = [];
    for (const d of await Promise.all(sq)) for (const g of d) {
      if (g.kind === 1 || Math.hypot(g.x - x, g.y - y) > g.L + r) continue;
      const p = g.p;
      for (let j = 3; j < p.length; j += 3) {
        const X = p[j-3], Y = p[j-2], dx = p[j]-X, dy = p[j+1]-Y, L = Math.hypot(dx,dy);
        if (!L) continue;
        const u = dx/L, v = dy/L, t = clamp((x-X)*u + (y-Y)*v, 0, L);
        const dist = Math.hypot(x-X-u*t, y-Y-v*t);
        if (dist < r) paths.push({ X, Y, u, v, t, L, dist, g });
      }
    }
    paths.sort((a,b) => a.dist - b.dist);
    let best = null, score = Infinity;
    const hx = Math.sin(az*Math.PI/180), hy = Math.cos(az*Math.PI/180);
    const crowd = me.on ? sim.folks.filter(p => Math.abs(p.x-x) < r+5 && Math.abs(p.y-y) < r+5) : [];
    const clear = (a,b) => {
      if (!ok(a,b) || blocked(a,b) || roads.sim.solid(a,b) || roads.carts.around(a,b)) return false;
      for (const o of B.get(Math.floor(a/8)*65536+Math.floor(b/8)) || []) {
        const dx = a-o.x, dy = b-o.y;
        if (Math.abs(dx*o.ux+dy*o.uy) < o.L+.3 && Math.abs(dx*o.vx+dy*o.vy) < o.D+.3) return false;
      }
      return true;
    };
    // Try a few steps either way on the same pavement. Prefer a long view down
    // the block, with room for shoulders and no one right in front of the lens.
    if (paths.length) strips(paths[0].X + paths[0].t*paths[0].u, paths[0].Y + paths[0].t*paths[0].v);
    for (const { X,Y,u,v,t,L,dist,g } of paths) {
      if (dist > score + 1) break;
      const facing = u*hx+v*hy, f = facing < 0 ? -1 : 1, w = Math.min(.8,g.hw*.64);
      for (const move of [0,2,-2,5,-5]) {
        const h = t + move;
        if (h < 0 || h > L) continue;
        for (const side of [0,w,-w]) {
          const a = X + u*h - v*side, b = Y + v*h + u*side, d = Math.hypot(a-x,b-y);
          if (d > r) continue;
          let cost = d + Math.abs(side)*1.35 + (g.kind === 2 ? 6 : 0) + 2*(1-Math.abs(facing));
          if (cost >= score || !clear(a,b)) continue;
          // A one-metre footprint mask can miss a diagonal facade on a single
          // ray. Check both sides of the route, especially at a dogleg.
          if (L < 5) cost += 5-L;
          for (const k of [0,1,2,3,4,5,7]) {
            const A = a+u*k*f, D = b+v*k*f;
            if (!clear(A,D) || !clear(A-v*.46,D+u*.46) || !clear(A+v*.46,D-u*.46)) { cost += 19 - k*2.35; break; }
          }
          if (!ok(a-v*1.25,b+u*1.25) || !ok(a+v*1.25,b-u*1.25)) cost += 3;
          if (cost >= score) continue;
          for (const p of crowd) {
            const dx = p.x+(p.ox||0)-a, dy = p.y+(p.oy||0)-b, ahead = (dx*u+dy*v)*f;
            if (ahead > -.6 && ahead < 2.6 && Math.abs(dx*v-dy*u) < .72) { cost += 6 - 1.8*ahead; break; }
          }
          if (cost < score) { score = cost; best = { x:a, y:b, a:Math.atan2(v,u) }; }
        }
      }
    }
    return best;
  };
  // People an hour passing the nearest walkway, at this hour.
  me.about = (x, y, weekend, seconds) => { if (!me.ready) return null; const W = mix(weekend, seconds); let best = null, bd = 9; for (const g of sim.segs.size ? sim.segs : []) { const D = Math.hypot(g.x - x, g.y - y); if (D > g.L + 12) continue; const p = g.p; for (let j = 3; j < p.length; j += 3) { const dx = p[j] - p[j - 3], dy = p[j + 1] - p[j - 2], u = clamp(((x - p[j - 3]) * dx + (y - p[j - 2]) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.max(0, Math.hypot(x - p[j - 3] - dx * u, y - p[j - 2] - dy * u) - g.hw); if (d < bd) { bd = d; best = g; } } } if (!best) return null; const v = best.v.slice(W[0] * 3, W[0] * 3 + 3); return { now: v[0] * W[1] + v[1] * W[2] + v[2] * W[3], peaks: v, kind: best.kind, peak: Math.max(W[1], W[2], W[3]) > .98 && [510, 780, 1050].some(m => Math.abs(m - seconds / 60) < 45) }; };
  me.flood = over => { sim.wet = over; sim.flood(); };
  return me;
}
