import * as THREE from './vendor/three.module.min.js';
import * as S from './shaders.js';
import { movers } from './move.js';

const $ = s => document.querySelector(s), C0 = 24000, RAD = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const touch = matchMedia('(pointer:coarse)').matches, small = Math.min(innerWidth, innerHeight) < 620;
const Q = small || touch ? { near: 1150, keep: 34, clip: 1536, sh: 2048, dpr: 2, msaa: 4, box: .5, img: 5200, ao: .5 } : { near: 2300, keep: 130, clip: 2048, sh: 4096, dpr: 2, msaa: 4, box: 1, img: 9000, ao: .5 };
const canvas = $('#c');
const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
if (!gl) { $('#load').textContent = 'This model needs a browser with WebGL 2.'; throw new Error('no webgl2'); }
// per-building values are the same at every corner, so let the browser read them from the first one; on Apple chips the default rewrites every index list each frame
{ const x = gl.getExtension('WEBGL_provoking_vertex'); if (x) x.provokingVertexWEBGL(x.FIRST_VERTEX_CONVENTION_WEBGL); }
const R = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false }); R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.sortObjects = false;
R.debug.checkShaderErrors = location.hash.includes('debug');
const hex = h => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

// a dropped download is tried again, up to four times
async function get(u, n = 0) { try { const r = await fetch(u); if (r.status >= 500) throw new Error(r.status + ' ' + u); return r; } catch (e) { if (n > 3) throw e; await new Promise(q => setTimeout(q, 250 * 2 ** n)); return get(u, n + 1); } }
const man = await (await get('manifest.json')).json();
// ---------- workers
const W = [...Array(clamp((navigator.hardwareConcurrency || 4) - 2, 2, small ? 2 : 5))].map(() => { const w = new Worker('./worker.js', { type: 'module' }); w.n = 0; w.onmessage = e => { const j = jobs.get(e.data.id); jobs.delete(e.data.id); w.n--; e.data.e ? j.no(new Error(e.data.e)) : j.ok(e.data.r); }; return w; });
const jobs = new Map(); let jid = 0;
const work = (m, tr = []) => new Promise((ok, no) => { const w = W.reduce((a, b) => b.n < a.n ? b : a); w.n++; m.id = ++jid; jobs.set(m.id, { ok, no }); w.postMessage(m, tr); });

// ---------- shared uniforms
const v3 = (a, b, c) => new THREE.Vector3(a, b, c), P = man.palette;
const EV = ['#e9e9e6', '#ffd23f', '#3cc8d8', '#ff6a45', '#e9e9e6'];
const MATC = ['#eeeeec', '#c9998a', '#ab8778', '#ddd6c6', '#c3c0b9', '#d2cfc3', '#e2ddd1', '#b6bbbd', '#c4c3bf', '#a9bac3', '#dac7a6', '#b3aba5', '#f3f2ee', '#d4a98e'];
const U = {
  uCam: { value: v3() }, uSunDir: { value: v3(0, 0, 1) }, uSunCol: { value: v3() }, uSky: { value: v3() }, uGnd: { value: v3() }, uBg: { value: v3() }, uFog: { value: 0 }, uMode: { value: 0 }, uPx: { value: 1 }, uSel: { value: -9 }, uNight: { value: 0 }, uDusk: { value: 0 }, uClk: { value: 12 }, uSeed: { value: 0 }, uHome: { value: new THREE.Vector4() }, uWork: { value: new THREE.Vector4() }, uGlow: { value: null },
  uMask: { value: null }, uSh0: { value: null }, uSh1: { value: null }, uSM0: { value: new THREE.Matrix4() }, uSM1: { value: new THREE.Matrix4() }, uSI: { value: new THREE.Vector4(1, 1, Q.sh, Q.sh) },
  uBld: { value: hex(P.building) }, uDeckC: { value: hex('#b3b6b6') }, uMatC: { value: MATC.map(hex) }, uEv: { value: EV.map(hex) }, uFloors: { value: 0 }, uShal: { value: hex(P.shallow) }, uDeep: { value: hex(P.deep) }, uDepthK: { value: P.depth },
  uTree: { value: ['#8b9d7d', '#6f8571', '#8b9d7d', '#8b9d7d'].map(hex) }, uAll: { value: null }, uC0: { value: null }, uC1: { value: null }, uC2: { value: null }, uCB0: { value: new THREE.Vector4(0, 0, 1, 0) }, uCB1: { value: new THREE.Vector4(0, 0, 1, 0) }, uCB2: { value: new THREE.Vector4(0, 0, 1, 0) }, uPtW: { value: 0 }
};
const L = () => ({ uTab: { value: null }, uS: { value: .02 }, uDeck: { value: 0 }, uBlock: { value: new THREE.Vector2() }, uFade: { value: 1 }, uPickTile: { value: 0 }, uPickWhat: Lw, uImg: { value: null }, uImgB: { value: v3() }, uHas: { value: 0 } });
const Lw = { value: 0 };
const mat = (vs, fs, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...L() }, ...o });
const sh = { side: THREE.DoubleSide, colorWrite: false };
const kinds = {
  near: { color: mat(S.solidVS(false), S.solidFS(false)), depth: mat(S.solidVS(false), S.depthFS, sh), pick: mat(S.solidVS(false), S.pickFS) },
  far: { color: mat(S.solidVS(true), S.solidFS(true)), depth: mat(S.solidVS(true), S.depthFadeFS, sh), pick: mat(S.solidVS(true), S.pickFS) },
  box: { color: mat(S.boxVS, S.solidFS(true)), depth: mat(S.boxVS, S.depthFadeFS, sh), pick: mat(S.boxVS, S.pickFS) },
  land: { color: mat(S.terrainVS, S.terrainFS(false)), pick: mat(S.terrainVS, S.pickFS) },
  farland: { color: mat(S.terrainVS, S.terrainFS(true), { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), pick: mat(S.terrainVS, S.pickFS) },
  tree: { color: mat(S.treeVS(false), S.solidFS(false)), depth: mat(S.treeVS(false), S.depthFS, sh), pick: mat(S.treeVS(false), S.pickFS) },
  trunk: { color: mat(S.treeVS(true), S.solidFS(false)), depth: mat(S.treeVS(true), S.depthFS, sh) },
  fix: { color: mat(S.fixVS, S.solidFS(false)), depth: mat(S.fixVS, S.depthFS, sh) },
  pts: { color: mat(S.ptVS, S.ptFS), depth: mat(S.ptVS, S.depthFS, sh), pick: mat(S.ptVS, S.pickFS) },
  tank: { color: mat(S.tankVS, S.solidFS(false)), depth: mat(S.tankVS, S.depthFS, sh), pick: mat(S.tankVS, S.pickFS) },
  edge: { color: mat(S.edgeVS, S.edgeFS, { side: THREE.DoubleSide }) }
};
// The dithered fade needs "discard", which stops the graphics chip from skipping hidden surfaces. Once every tile has faded in, plain versions are used.
let fadeOn = true; const FADES = ['if(ign(gl_FragCoord.xy)<vFade) discard;', 'if(ign(gl_FragCoord.xy)>=uFade) discard;', 'if(vFade>.5) discard;', 'if(ign(gl_FragCoord.xy)<m) discard;'];
for (const k in kinds) for (const p of ['color', 'depth']) { const a = kinds[k][p]; if (!a) continue; const f = FADES.reduce((t, d) => t.replace(d, ''), a.fragmentShader); if (f !== a.fragmentShader) kinds[k][p + '0'] = mat(a.vertexShader, f, { side: a.side, colorWrite: a.colorWrite, polygonOffset: a.polygonOffset, polygonOffsetFactor: a.polygonOffsetFactor, polygonOffsetUnits: a.polygonOffsetUnits }); }
const scene = new THREE.Scene(); scene.matrixAutoUpdate = false; const objs = new Set();
function add(kind, geo, x, y, set, z0, z1, r, order = 0) {
  geo.boundingSphere = new THREE.Sphere(v3(0, 0, (z0 + z1) / 2), Math.hypot(r * Math.SQRT2, (z1 - z0) / 2));
  const m = kind === 'pts' ? new THREE.Points(geo, kinds[kind].color) : new THREE.Mesh(geo, kinds[kind].color); m.position.set(x - C0, y - C0, 0); m.updateMatrix(); m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.kind = kind; m.renderOrder = order;
  m.onBeforeRender = (a, b, c, g, mt) => { const u = mt.uniforms; for (const k in set) { const v = set[k]; if (u[k].value && u[k].value.copy && v && v.isVector) u[k].value.copy(v); else u[k].value = v; } mt.uniformsNeedUpdate = true; };
  m.set = set; scene.add(m); objs.add(m); return m;
}
THREE.Vector2.prototype.isVector = THREE.Vector3.prototype.isVector = true;
const drop = m => { if (!m) return; scene.remove(m); objs.delete(m); const g = m.geometry; if (g.isInstancedBufferGeometry) { g.deleteAttribute('position'); g.deleteAttribute('normal'); g.setIndex(null); } if (g.index === G125 || g.index === G63) g.setIndex(null); g.dispose(); };
function pass(p) { for (const m of objs) { const q = kinds[m.kind], k = q[p + '0'] && (m.kind === 'farland' ? m.clear : !fadeOn) ? q[p + '0'] : q[p]; m.layers.mask = k ? 1 : 0; if (k) m.material = k; } }
const attr = (a, n, norm = false) => new THREE.BufferAttribute(a, n, norm), iattr = (a, n) => new THREE.InstancedBufferAttribute(a, n);
function geom(o) { const g = new THREE.BufferGeometry(); g.setAttribute('aPos', attr(o.pos, 4)); g.setAttribute('aNrm', attr(o.nrm, 4)); if (o.wal) g.setAttribute('aWal', attr(o.wal, 2)); if (o.idx) g.setIndex(attr(o.idx, 1)); return g; }
const tabTex = (d, h) => { const t = new THREE.DataTexture(d, 512, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
const gridIdx = n => { const a = new Uint32Array(n * n * 6), w = n + 1; let k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * w + i; a[k++] = q; a[k++] = q + 1; a[k++] = q + w + 1; a[k++] = q; a[k++] = q + w + 1; a[k++] = q + w; } return attr(a, 1); };
const G125 = gridIdx(125), G32 = gridIdx(32), G63 = (() => { const c = [...Array(63).keys()].map(i => i * 2).concat(125), a = []; for (let j = 0; j < 63; j++) for (let i = 0; i < 63; i++) { const p = c[j] * 126 + c[i], q = c[j] * 126 + c[i + 1], r = c[j + 1] * 126 + c[i], s = c[j + 1] * 126 + c[i + 1]; a.push(p, q, s, p, s, r); } return attr(new Uint16Array(a), 1); })();
const boxGeo = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0, .5); const i = [...g.index.array].filter((_, q) => !(q >= 30)); return { p: g.attributes.position, n: g.attributes.normal, i: attr(new Uint16Array(i), 1) }; })();
// BoxGeometry side order: +x -x +y -y +z -z; the last (underside) is dropped
const crown = d => { const g = new THREE.IcosahedronGeometry(1, d); return { p: g.attributes.position, n: d ? g.attributes.position : g.attributes.position }; }, CR = [crown(1), crown(0)];
const TK = (() => { const g = new THREE.CylinderGeometry(.8, 1, 1, 5, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, .5); return { p: g.attributes.position, n: g.attributes.normal, i: g.index }; })();
function inst(base, attrs, n) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', base.p); g.setAttribute('normal', base.n); if (base.i) g.setIndex(base.i); for (const k in attrs) g.setAttribute(k, attrs[k]); g.instanceCount = n; return g; }

// ---------- tile mask: which 500 m tiles are drawn in full
const maskA = new Uint8Array(96 * 96), maskT = new THREE.DataTexture(maskA, 96, 96, THREE.RedFormat, THREE.UnsignedByteType); maskT.needsUpdate = true; U.uMask.value = maskT;

// ---------- camera state. x, y in model metres; az = compass bearing we look along; tilt = degrees below the horizon
const cam = new THREE.PerspectiveCamera(36, 1, 1, 1e5); cam.up.set(0, 0, 1); cam.matrixAutoUpdate = true;
const st = { x: 21800, y: 24300, z: 0, d: 5200, az: 20, tilt: 34, walk: false, ex: 0, ey: 0, look: 0, mode: 0, day: 264, min: 930, rate: 1, now: true, fol: null };
let dirty = true, W_ = 1, H_ = 1, dpr = 1; const poke = () => { dirty = true; };
const near = new Map(), blocks = new Map(), have = new Set(man.tiles);

// ground height anywhere: full tile if loaded, else the coarse block grid
function groundZ(x, y) {
  const t = near.get((x / 500 | 0) + '-' + (y / 500 | 0)); let A, n, c, ox, oy;
  if (t && t.dem) { A = t.dem; n = 126; c = 4; ox = t.i * 500; oy = t.j * 500; } else { const b = blocks.get(Math.floor(x / 2000) + '_' + Math.floor(y / 2000)); if (!b || !b.dem) return 0; A = b.dem; n = 33; c = 62.5; ox = b.i * 2000; oy = b.j * 2000; }
  const u = clamp((x - ox) / c, 0, n - 1.001), v = clamp((y - oy) / c, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (A[k] * (1 - a) * (1 - b) + A[k + 1] * a * (1 - b) + A[k + n] * (1 - a) * b + A[k + n + 1] * a * b) / 20;
}
function applyCam() {
  const a = st.az * RAD;
  if (st.walk) { const z = groundZ(st.ex, st.ey) + 1.68, p = st.look * RAD; st.wz = st.wz === undefined ? z : mix(st.wz, z, .35); if (Math.abs(st.wz - z) > .02) poke(); cam.fov = W_ < H_ ? 72 : 58; cam.position.set(st.ex - C0, st.ey - C0, st.wz); cam.up.set(0, 0, 1); cam.lookAt(cam.position.x + Math.sin(a) * Math.cos(p), cam.position.y + Math.cos(a) * Math.cos(p), st.wz + Math.sin(p)); cam.near = .25; cam.far = 14000; }
  else { const t = clamp(st.tilt, 3, 89.9) * RAD; cam.fov = W_ < H_ ? 46 : 34; cam.position.set(st.x - C0 - Math.sin(a) * Math.cos(t) * st.d, st.y - C0 - Math.cos(a) * Math.cos(t) * st.d, st.z + Math.sin(t) * st.d); if (st.tilt > 89) cam.up.set(Math.sin(a), Math.cos(a), 0); else cam.up.set(0, 0, 1); cam.lookAt(st.x - C0, st.y - C0, st.z); const h = cam.position.z; cam.near = clamp(Math.min(st.d * .08, h * .35), .6, 900); cam.far = clamp(st.d * 6 + 22000, 9000, 160000); }
  cam.aspect = W_ / H_; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); U.uPx.value = H_ / (2 * Math.tan(cam.fov * RAD / 2));
}
const focus = () => st.walk ? { x: st.ex, y: st.ey, d: 60 } : { x: st.x, y: st.y, d: st.d };

// ---------- sun
function nyNow() { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date()).map(q => [q.type, +q.value])); return { year: p.year, day: Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(p.year, 0, 1)) / 864e5) + 1, min: p.hour * 60 + p.minute + p.second / 60 + (Date.now() % 1000) / 6e4 }; }
const dow = k => new Date(YEAR, 0, st.day + k).getDay();
function sun() { // low-precision solar position for City Hall
  const lat = 40.7128 * RAD, lon = -74.006, dst = st.day >= 67 && st.day < 305, h = st.min / 60 - (dst ? -4 : -5) * 1, n = st.day - 1 + (h) / 24, g = 2 * Math.PI / 365 * (n), dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g), eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const ha = ((h * 60 + eq + 4 * lon) / 4 - 180) * RAD, alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)), az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha)); return { alt, az };
}
const curve = (T, h) => { for (let i = 1; i < T.length; i++) if (h <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (h - a) / (b - a); } return T[T.length - 1][1]; };
// share of people asleep, by hour: American Time Use Survey, 2015-19, table A-3. The rest are working assumptions; the method page says so.
const ASLEEP = [[12, .05], [18.5, .027], [19.5, .031], [20.5, .061], [21.5, .172], [22.5, .421], [23.5, .692], [24.5, .851], [25.5, .916], [26.5, .942], [27.5, .95], [28.5, .91], [29.5, .843], [30.5, .65], [31.5, .418], [32.5, .243], [33.5, .136], [34.5, .073], [36, .05]],
  HOME = [[12, .3], [15, .36], [16, .43], [17, .53], [18, .65], [19, .76], [20, .84], [21, .9], [22, .95], [24, 1], [29, 1], [30, .97], [31, .87], [32, .67], [33, .5], [36, .3]], OFFICE = [[12, .9], [16, .92], [17, .86], [18, .63], [19, .43], [20, .31], [21, .23], [22, .17], [24, .09], [27, .06], [29, .08], [30, .16], [31, .42], [32, .72], [33, .9], [36, .9]],
  STORE = [[12, .92], [19, .9], [20, .76], [21, .54], [22, .36], [24, .17], [27, .1], [30, .16], [32, .45], [34, .88], [36, .92]], PUBLIC = [[12, .7], [16, .5], [18, .3], [20, .2], [22, .1], [24, .06], [29, .06], [30, .15], [32, .55], [36, .7]];
function light() {
  const s = sun(); st.sun = s; const al = s.alt / RAD, a = Math.max(s.alt, 2.5 * RAD), up = Math.pow(clamp((al + .8) / 8, 0, 1), .6), w = clamp(al / 28, 0, 1), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, nt = 1 - sm(-8, 3, al), h = st.min / 60, hh = h < 12 ? h + 24 : h, wk = [0, 6].includes(dow(h < 12 && h > 4 ? 0 : h < 12 ? -1 : 0));
  U.uNight.value = nt; U.uDusk.value = clamp((4 - al) / 10, 0, 1); U.uClk.value = hh; U.uSeed.value = h < 12 ? st.day - 1 : st.day; U.uHome.value.set(1 - curve(ASLEEP, hh), curve(HOME, hh), 0, .035); U.uWork.value.set(curve(OFFICE, hh) * (wk ? .22 : 1), curve(STORE, hh), .5, curve(PUBLIC, hh) * (wk ? .3 : 1));
  U.uSunDir.value.set(Math.sin(s.az) * Math.cos(a), Math.cos(s.az) * Math.cos(a), Math.sin(a)); U.uSunCol.value.set(1.02, mix(.68, .97, w), mix(.42, .88, w)).multiplyScalar(up * mix(.75, 1.0, w)); const n = mix(.42, 1, up), k = st.mode ? 0 : nt;
  U.uSky.value.set(mix(.36 * n, .022, k), mix(.40 * n, .029, k), mix(.46 * n, .050, k)); U.uGnd.value.set(mix(.15 * n, .012, k), mix(.15 * n, .013, k), mix(.155 * n, .019, k)); if (al > -2.2 || st.lit !== 0) shDirty = [2, 2]; st.lit = al > -2.2 ? 1 : 0; st.lm = st.min; st.ld = st.day;
}
// ---------- shadows: two maps, one tight to the view and one wide
const shRT = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(Q.sh, Q.sh, { depthTexture: new THREE.DepthTexture(Q.sh, Q.sh, THREE.UnsignedIntType), generateMipmaps: false }); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t; });
U.uSh0.value = shRT[0].depthTexture; U.uSh1.value = shRT[1].depthTexture;
const shCam = [0, 1].map(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10)), shAt = [{ h: 0, x: 0, y: 0 }, { h: 0, x: 0, y: 0 }]; let shDirty = [1, 1];
const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
function shadows() { if (st.lit === 0 && shAt[1].h) return;
  const f = focus(), hs = st.walk ? [70, 700] : [clamp(st.d * .42, 60, 2600), clamp(st.d * 1.9, 500, 25000)];
  for (let i = 0; i < 2; i++) {
    const h = hs[i], a = shAt[i]; let fx = f.x, fy = f.y; if (!i && st.walk) { fx += Math.sin(st.az * RAD) * 45; fy += Math.cos(st.az * RAD) * 45; } if (!shDirty[i] && h < a.h * 1.001 && h > a.h * .62 && Math.hypot(fx - a.x, fy - a.y) < a.h * .17) continue;
    // while the map is still arriving, redraw at most about once a second
    if (shDirty[i] === 1 && a.h && h < a.h * 1.001 && h > a.h * .62 && Math.hypot(fx - a.x, fy - a.y) < a.h * .17 && performance.now() - a.t < 900) { clearTimeout(a.w); a.w = setTimeout(poke, 920); continue; } a.t = performance.now();
    const H = h * 1.25; a.h = H; a.x = fx; a.y = fy; shDirty[i] = 0; const c = shCam[i], d = U.uSunDir.value, z = groundZ(fx, fy), D = H * 1.5 + 900, k = Math.min(D, 700 / Math.max(d.z, .05) + H * 1.5);
    c.left = c.bottom = -H; c.right = c.top = H; c.near = 1; c.far = k * 2; c.position.set(fx - C0 + d.x * k, fy - C0 + d.y * k, z + d.z * k); c.up.set(0, 0, 1); c.lookAt(fx - C0, fy - C0, z); c.updateMatrixWorld();
    // hold still on the texel grid so edges don't shimmer as the view moves
    const tx = 2 * H / Q.sh, o = v3(0, 0, 0).applyMatrix4(c.matrixWorldInverse), e = c.matrixWorld.elements, sx = Math.round(o.x / tx) * tx - o.x, sy = Math.round(o.y / tx) * tx - o.y; c.position.x -= e[0] * sx + e[4] * sy; c.position.y -= e[1] * sx + e[5] * sy; c.position.z -= e[2] * sx + e[6] * sy; c.updateMatrixWorld(); c.updateProjectionMatrix();
    (i ? U.uSM1 : U.uSM0).value.multiplyMatrices(BIAS, c.projectionMatrix).multiply(c.matrixWorldInverse); if (i) U.uSI.value.y = tx; else U.uSI.value.x = tx;
    pass('depth'); U.uPtW.value = 1.1 / tx; lodBoxes(i ? .6 : 1); R.setRenderTarget(shRT[i]); R.clear(); R.render(scene, c); U.uPtW.value = 0; stats.sh++;
  }
}
// ---------- ground paint: vector polygons drawn from above into three nested images around the view
const gScene = new THREE.Scene(), gCam = new THREE.Camera(), gMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.groundVS, fragmentShader: S.groundFS, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uView: { value: v3() }, uOff: { value: new THREE.Vector2() }, uPal: { value: [...Array(28)].map((_, i) => hex(P.ground[i])) } } });
const clipRT = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(Q.clip, Q.clip, { samples: 4, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }));
[U.uC0, U.uC1, U.uC2].forEach((u, i) => { u.value = clipRT[i].texture; }); const clipAt = [0, 1, 2].map(() => ({ h: 0, x: 0, y: 0, dirty: 1 }));
function clips() {
  const f = focus(), s = st.walk ? 48 : clamp(st.d * .36, 48, 420), hs = [s, s * 4.4, Math.min(Q.near + 700, s * 22)]; if (!near.size) return;
  for (let i = 0; i < 3; i++) {
    const h = hs[i], a = clipAt[i]; if (!a.dirty && h < a.h * 1.001 && h > a.h * .7 && Math.hypot(f.x - a.x, f.y - a.y) < a.h * .16) continue; const H = h * 1.2; a.h = H; a.x = f.x; a.y = f.y; a.dirty = 0; gMat.uniforms.uView.value.set(f.x, f.y, H); [U.uCB0, U.uCB1, U.uCB2][i].value.set(f.x - C0, f.y - C0, H, 0);
    for (const m of gScene.children) m.visible = Math.abs(m.cx - f.x) < H + 260 && Math.abs(m.cy - f.y) < H + 260; R.setRenderTarget(clipRT[i]); R.setClearColor(0, 0); R.clear(); R.render(gScene, gCam);
  }
}
// ---------- near tiles
const want = []; let loading = 0;
async function loadTile(k) {
  const [i, j] = k.split('-').map(Number), t = { k, i, j, x: i * 500 + 250, y: j * 500 + 250, m: [], state: 0, fade: 0, used: performance.now() }; near.set(k, t); loading++;
  try {
    const r = await work({ t: 'near', url: `t/${k}.bin` }); if (near.get(k) !== t) return; const cx = t.x, cy = t.y, base = { uFade: 0, uS: .02, uDeck: 0, uPickTile: i * 96 + j }; t.set = []; const A = (kind, g, set, z0, z1, r_) => { const s = { ...base, ...set }; t.set.push(s); const m = add(kind, g, cx, cy, s, z0, z1, r_ || 262); t.m.push(m); return m; };
    t.dem = r.dem; t.info = r.info; t.hi = r.hi; const lo = (r.t ? r.t.lo : 0) - 4;
    if (r.b) { t.tab = tabTex(r.b.tab, r.b.tabh); t.b = A('near', geom(r.b), { uTab: t.tab, uSel: -9 }, lo, r.hi, 330); }
    if (r.t) { const g = geom(r.t); if (!r.t.idx) g.setIndex(G125); const m = A('land', g, {}, lo, r.t.hi + 1); if (!r.t.idx) t.land = m; }
    if (r.s) A('near', geom(r.s), { uDeck: 1, uTab: null, uSel: -9 }, lo, r.hi);
    if (r.tr) { const n = r.tr.p.length / 4, a = { aA: iattr(r.tr.p, 4), aB: iattr(r.tr.q, 4) }; t.tree = [A('tree', inst(CR[0], a, n), {}, lo, r.hi), A('tree', inst(CR[1], a, n), {}, lo, r.hi), A('trunk', inst(TK, a, n), {}, lo, r.hi)]; t.tree.forEach(m => { m.userData.n = n; }); }
    if (r.p && r.p.length) { const n = r.p.length / 4, k3 = new Float32Array(n); if (r.pr) k3.set(r.pr); t.fix = A('fix', inst(boxGeo, { aA: iattr(r.p, 4), aR: iattr(k3, 1) }, n), {}, lo, r.hi); }
    if (r.g) { const g = new THREE.BufferGeometry(); g.setAttribute('aPos', attr(r.g.pos, 2)); g.setAttribute('aCls', attr(r.g.cls, 4)); g.setIndex(attr(r.g.idx, 1)); const m = new THREE.Mesh(g, gMat); m.frustumCulled = false; m.cx = cx; m.cy = cy; m.onBeforeRender = () => { gMat.uniforms.uOff.value.set(cx, cy); gMat.uniformsNeedUpdate = true; }; gScene.add(m); t.g = m; }
    t.state = 1; touched(t); if (pendBin) trySelectBin(); stats.tiles++;
  } catch (e) { near.delete(k); if (++fails > 40) return; console.warn(e); } finally { loading--; plan(); poke(); }
}
let fails = 0; const stats = { sh: 0, tiles: 0, frames: 0 };
function touched(t) { if (st.walk && !st.go && occ(st.ex, st.ey)) { [st.ex, st.ey] = outdoors(st.ex, st.ey); hashSoon(); poke(); } for (const a of clipAt) if (Math.abs(t.x - a.x) < a.h + 260 && Math.abs(t.y - a.y) < a.h + 260) a.dirty = 1; shAt.forEach((a, i) => { if (Math.hypot(t.x - a.x, t.y - a.y) < a.h * 1.5 + 400) shDirty[i] = shDirty[i] || 1; }); }
function unload(t) { t.m.forEach(drop); if (t.tab) t.tab.dispose(); if (t.g) { gScene.remove(t.g); t.g.geometry.dispose(); } near.delete(t.k); maskA[t.j * 96 + t.i] = 0; maskT.needsUpdate = true; if (sel && sel.t === t) sel.m = null; }
function nearR() { return st.walk ? Math.min(Q.near, 1500) : st.d > 7500 ? 0 : clamp(st.d * .62 + 520, 600, Q.near) * (st.d > 5200 ? .8 : 1); }
function plan() {
  const f = focus(), r = nearR(); want.length = 0; const a = st.az * RAD, now = performance.now(); let px = f.x, py = f.y; if (st.walk) { px += Math.sin(a) * 260; py += Math.cos(a) * 260; }
  if (r) for (let i = Math.max(0, (px - r) / 500 | 0); i <= (px + r) / 500; i++) for (let j = Math.max(0, (py - r) / 500 | 0); j <= (py + r) / 500; j++) { const k = i + '-' + j; if (!have.has(k)) continue; const dx = i * 500 + 250 - px, dy = j * 500 + 250 - py, d = Math.hypot(dx, dy); if (d > r + 200) continue; const t = near.get(k); if (t) { t.used = now; continue; } want.push([d + (dx * Math.sin(a) + dy * Math.cos(a) < -400 ? 500 : 0), k]); }
  want.sort((a, b) => a[0] - b[0]); while (loading < (small ? 3 : 7) && want.length) loadTile(want.shift()[1]);
  if (near.size > Q.keep || (r === 0 && near.size > 24)) { const L_ = [...near.values()].filter(t => t.state && t.used < now - 400).sort((a, b) => a.used - b.used); let n = near.size - (r === 0 ? 24 : Q.keep); while (n-- > 0 && L_.length) unload(L_.shift()); }
}
// ---------- far blocks
let cityReady = 0;
async function loadCity() {
  const res = await get('city0.bin'); if (!res.ok) throw new Error('city0'); const buf = await res.arrayBuffer(); const f = focus(), L_ = man.blocks.slice().sort((a, b) => Math.hypot(a[0] * 2000 + 1000 - f.x, a[1] * 2000 + 1000 - f.y) - Math.hypot(b[0] * 2000 + 1000 - f.x, b[1] * 2000 + 1000 - f.y));
  await Promise.all(L_.map(async ([i, j, o, n, sb, z0, z1]) => {
    const r = await work({ t: 'far', buf: buf.slice(o, o + n) }), x = i * 2000 + 1000, y = j * 2000 + 1000, b = { i, j, x, y, dem: r.dem, m: [], sb, z0, z1, boxes: [] }; blocks.set(i + '_' + j, b); const B = new THREE.Vector2(i * 4, j * 4 + 0), set = { uS: .05, uDeck: 0, uBlock: B };
    if (r.b) add('far', geom(r.b), x, y, { ...set, uTab: tabTex(r.b.tab, r.b.tabh) }, z0 - 5, z1 + 5, 1100);
    if (r.t) { const g = geom(r.t); if (!r.t.idx) g.setIndex(G32); b.land = add('farland', g, x, y, { ...set, uImg: null, uHas: 0, uImgB: v3(i * 2000 - C0, j * 2000 - C0, 0) }, z0 - 5, z1 + 5, 1010, 5); }
    if (r.s) add('far', geom(r.s), x, y, { ...set, uDeck: 1, uTab: null }, z0 - 5, Math.max(z1, r.s.hi) + 5, 1100); if (r.x) addBox(b, r.x, 0); cityReady++; if (cityReady % 12 === 0) poke();
  })); shDirty = shDirty.map(v => v || 1); poke();
}
function addBox(b, x, lv) { const m = add('box', inst(boxGeo, { aA: iattr(x.a, 4), aB: iattr(x.b, 4), aC: iattr(x.c, 4) }, x.n), b.x, b.y, { uS: .05, uBlock: new THREE.Vector2(b.i * 4, b.j * 4) }, b.z0 - 5, Math.max(b.z1, b.z0 + 40), 1050); m.userData.n = x.n; m.userData.lv = lv; b.boxes.push(m); shDirty = shDirty.map(v => v || 1); }
let boxLoads = 0, imgLoads = 0;
const tex = async (u, aniso = 8) => { const i = await get(u).then(r => { if (!r.ok) throw new Error(r.status + ' ' + u); return r.blob(); }).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })), t = new THREE.Texture(i); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t; };
function farPlan() { // finer ground image and the small buildings, for blocks close enough to show them
  const f = focus(), e = cam.position; for (const b of blocks.values()) { b.dist = Math.max(0, Math.hypot(b.x - C0 - e.x, b.y - C0 - e.y, e.z) - 900); }
  const L_ = [...blocks.values()].sort((a, b) => a.dist - b.dist);
  for (const b of L_) {
    if (b.dist < Q.img && !b.img && imgLoads < 4) { b.img = 1; imgLoads++; tex(`far/${b.i}_${b.j}.webp`).then(t => { b.img = t; if (b.land) { b.land.set.uImg = t; b.land.set.uHas = 1; } }).catch(() => { b.bad = (b.bad || 0) + 1; if (b.bad < 5) b.img = 0; }).finally(() => { imgLoads--; poke(); }); }
    else if (b.dist > Q.img * 1.6 && b.img && b.img.dispose) { b.img.dispose(); b.img = 0; if (b.land) { b.land.set.uImg = null; b.land.set.uHas = 0; } }
    if (b.sb && !b.sl && b.dist < (small ? 9000 : 19000) && boxLoads < 4) { b.sl = 1; boxLoads++; work({ t: 'box', url: `far/${b.i}_${b.j}.bin` }).then(x => addBox(b, x, 1)).catch(() => { b.sl = 0; }).finally(() => { boxLoads--; poke(); }); }
  }
}
function lodBoxes(q) { const k = U.uPx.value; for (const b of blocks.values()) for (const m of b.boxes) { const p = 11 * k / Math.max(b.dist || 1e5, 50) * Q.box * q * (m.userData.lv ? 1 : 3); m.geometry.instanceCount = Math.round(m.userData.n * clamp(p < 1 ? p * p * .9 : 1, .02, 1)); } }
// ---------- laser points on the big bridges
const PB = man.bridges.map(b => ({ n: b[0], x: b[1], y: b[2], r: b[3], z: b[4], c: b[5], f: b[6] }));
function bridges() { const e = cam.position; for (const b of PB) { const d = Math.hypot(b.x - C0 - e.x, b.y - C0 - e.y, e.z) - b.r; if (!b.s && d < (small ? 5000 : 15000) && bl < 3) { b.s = 1; bl++; work({ t: 'pts', url: `br/${b.f}.bin` }).then(r => { const g = new THREE.BufferGeometry(); g.setAttribute('aPos', attr(r.p, 4)); b.m = add('pts', g, b.x, b.y, {}, 0, b.z, b.r); b.N = r.n; shDirty = shDirty.map(v => v || 1); }).catch(() => { }).finally(() => { bl--; poke(); }); } if (b.m) b.m.geometry.setDrawRange(0, Math.round(b.N * clamp(2600 / Math.max(d, 1), .06, small ? .6 : 1))); } }
let bl = 0;
// ---------- rooftop water tanks
let tankM = null; async function tanks() {
  const r = await work({ t: 'tanks', url: 'tanks.bin' }), p = [], nr = [], N = 14, tri = (...q) => q.forEach(([x, y, z, a, b, c]) => { p.push(x, y, z); nr.push(a, b, c); }), c = i => Math.cos(i / N * 2 * Math.PI), s = i => Math.sin(i / N * 2 * Math.PI);
  for (let i = 0; i < N; i++) { const a = c(i), b = s(i), d = c(i + 1), e = s(i + 1), m = c(i + .5), n = s(i + .5); tri([a * 1.05, b * 1.05, 2, a, b, 1], [d * 1.05, e * 1.05, 2, d, e, 1], [0, 0, 3, m, n, 1]); tri([a, b, 1, a, b, 0], [d, e, 1, d, e, 0], [d, e, 2, d, e, 0], [a, b, 1, a, b, 0], [d, e, 2, d, e, 0], [a, b, 2, a, b, 0]); }
  for (const [x, y] of [[.6, .6], [-.6, .6], [-.6, -.6], [.6, -.6]]) for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const w = .07, A = [x + (u - v) * w, y + (v + u) * w], B = [x + (u + v) * w, y + (v - u) * w]; tri([...B, 0, u, v, 0], [...A, 0, u, v, 0], [...A, 1, u, v, 0], [...B, 0, u, v, 0], [...A, 1, u, v, 0], [...B, 1, u, v, 0]); }
  for (let i = 0; i < r.n; i++) { r.a[i * 4] -= C0; r.a[i * 4 + 1] -= C0; } return add('tank', inst({ p: attr(new Float32Array(p), 3), n: attr(new Float32Array(nr), 3) }, { aA: iattr(r.a, 4), aB: iattr(r.b, 2) }, r.n), C0, C0, { uFade: 1, uSel: -9 }, 0, 400, 30000);
}
// ---------- the cut edge of the model
async function edge() {
  const e = await work({ t: 'edge', url: 'edge.bin' }), n = e.z.length, p = new Float32Array(n * 6), a = new Float32Array(n * 6), I = []; let s = 0; for (const c0 of e.n) { const c = c0 & 65535; for (let i = 0; i < c; i++) { const k = s + i, q = s + (i + 1) % c; I.push(k * 2, q * 2, q * 2 + 1, k * 2, q * 2 + 1, k * 2 + 1); } s += c; }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const o = (i * 2 + j) * 3; p[o] = e.xy[i * 2]; p[o + 1] = e.xy[i * 2 + 1]; p[o + 2] = j ? e.z[i] / 20 : -260; a[o] = e.z[i] / 20; a[o + 1] = e.d[i] / 20; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', attr(p, 3)); g.setAttribute('aE', attr(a, 3)); g.setIndex(attr(new Uint32Array(I), 1)); add('edge', g, C0, C0, {}, -300, 200, 40000);
}
// ---------- final image
const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', attr(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); quad.frustumCulled = false; const qS = new THREE.Scene(); qS.add(quad);
const qm = (fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.quadVS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false }), NF = { value: new THREE.Vector2() }, sz2 = { value: new THREE.Vector2() };
let rt, ao; const aoM = qm(S.aoFS, { uD: { value: null }, uProj: { value: new THREE.Vector4() }, uNF: NF, uSz: sz2, uFull: { value: new THREE.Vector2() }, uR: { value: .03 } }), fM = qm(S.finalFS, { uC: { value: null }, uA: { value: null }, uD: { value: null }, uSz: sz2, uNF: NF, uAo: { value: 1 }, uDim: { value: 0 } });
let rs = 1, slow = 0, still = 0, camKey = '';
function pace(el) { // called every frame
  const k = [st.x, st.y, st.d, st.az, st.tilt, st.ex, st.ey, st.look, st.walk].join(); if (k !== camKey) { camKey = k; still = 0; slow = el > .042 ? slow + 1 : Math.max(0, slow - 2); if (slow > 5 && rs > .5) { rs = rs > .7 ? .62 : .42; slow = 0; size(); } } else { still += el; slow = 0; if (rs < 1 && still > .35 && !pts.size) { rs = 1; size(); } }
}
function size() {
  W_ = innerWidth; H_ = innerHeight; dpr = Math.min(devicePixelRatio || 1, Q.dpr) * rs; while (W_ * H_ * dpr * dpr > (small ? 1.9e6 : 5.2e6)) dpr *= .93; R.setPixelRatio(1); R.setSize(Math.round(W_ * dpr), Math.round(H_ * dpr), false); canvas.style.width = W_ + 'px'; canvas.style.height = H_ + 'px'; const w = canvas.width, h = canvas.height;
  if (rt) { rt.dispose(); ao.dispose(); } rt = new THREE.WebGLRenderTarget(w, h, { samples: Q.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); ao = new THREE.WebGLRenderTarget(Math.round(w * Q.ao), Math.round(h * Q.ao), { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  aoM.uniforms.uD.value = fM.uniforms.uD.value = rt.depthTexture; fM.uniforms.uC.value = rt.texture; fM.uniforms.uA.value = ao.texture; poke();
}
let lastPlan = 0, tPrev = 0, lastMv = 0; const mv = movers({ R, U, work, cam, small }), dayType = k => { const d = dow(k); return d === 0 ? 2 : d === 6 ? 1 : 0; };
function tick(el) { // the clock
  if (st.now) { const n = nyNow(); st.day = n.day; st.min = n.min; } else if (st.rate) { st.min += el * st.rate / 60; while (st.min >= 1440) { st.min -= 1440; st.day = st.day % 365 + 1; } }
  const gap = Math.max(1, st.rate / 60 * .45); if (st.ld !== st.day || Math.abs(st.min - st.lm) >= gap) { light(); poke(); } if (Math.floor(st.min) !== st.shown) sunUI(1);
}
function frame(t) {
  requestAnimationFrame(frame); const el = Math.min(1.5, (t - tPrev) / 1000), dt = Math.min(.05, el); tPrev = t; pace(el); tick(el); if (st.fol) ride(el); move(dt, t);
  let fading = false, mk = false; for (const k of near.values()) if (k.state && k.fade < 1) { k.fade = Math.min(1, k.fade + el * 3.2); for (const s of k.set) s.uFade = k.fade; maskA[k.j * 96 + k.i] = Math.round(k.fade * 255); mk = fading = true; if (k.fade >= 1) touched(k); } if (mk) maskT.needsUpdate = true; if (fading) poke(); fadeOn = false; for (const k of near.values()) if (k.state && k.fade < 1) fadeOn = true;
  const pps = 11 * (st.now ? 1 : st.rate) * U.uPx.value / Math.max(60, focus().d), gap = clamp(420 / Math.max(pps, .01), small ? 30 : 0, 320), go = mv.ready && (st.rate || st.now) && t - lastMv >= gap || mv.x !== (mv.xOn ? 1 : 0);
  if (!dirty) { if (go) { lastMv = t; show(dt); } return; } dirty = false; applyCam(); if (t - lastPlan > 180) { lastPlan = t; plan(); farPlan(); bridges(); } else setTimeout(poke, 200 - (t - lastPlan));
  const h = st.walk ? 2 : cam.position.z, k = clamp((h - 60) / 900, 0, 1), bg = U.uBg.value; bg.set(mix(.17, .067, k), mix(.18, .075, k), mix(.19, .067, k)).multiplyScalar(st.mode ? 1 : mix(1, .5, U.uNight.value)); U.uFog.value = st.walk ? 1 / 9000 : 1 / Math.max(16000, st.d * 7);
  { const busy = new Set(); for (const k of near.values()) if (k.state) busy.add((k.i >> 2) + '_' + (k.j >> 2)); for (const [q, b] of blocks) if (b.land) b.land.clear = !busy.has(q); } U.uMode.value = st.mode; shadows(); clips(); lodBoxes(1); const e = cam.position; for (const k of near.values()) if (k.state) { const d = Math.hypot(k.x - C0 - e.x, k.y - C0 - e.y, st.walk ? 0 : e.z), px = 6 * U.uPx.value / Math.max(d, 1); if (k.tree) { k.tree[0].visible = d < 520; k.tree[1].visible = d >= 520; k.tree[2].visible = d < 750; k.tree[1].geometry.instanceCount = Math.round(k.tree[1].userData.n * clamp(px / 2.2, .25, 1)); } if (k.fix) k.fix.visible = d < 900; if (k.land) { const w = d > 1000 ? G63 : G125; if (k.land.geometry.index !== w) k.land.geometry.setIndex(w); } } if (tankM) tankM.visible = st.walk || st.d < 7000;
  pass('color'); R.setRenderTarget(rt); R.setClearColor(new THREE.Color(bg.x, bg.y, bg.z), 1); R.clear(); R.render(scene, cam); stats.tri = R.info.render.triangles; stats.calls = R.info.render.calls;
  NF.value.set(cam.near, cam.far); sz2.value.set(ao.width, ao.height); const th = Math.tan(cam.fov * RAD / 2); aoM.uniforms.uProj.value.set(th * cam.aspect, th, 0, 0); aoM.uniforms.uFull.value.set(rt.width, rt.height); aoM.uniforms.uR.value = st.walk ? .09 : .03; quad.material = aoM; R.setRenderTarget(ao); R.render(qS, gCam); stats.frames++; lastMv = t; show(dt); label(); names();
}
function show(dt) { // the finished city, then everything that moves
  fM.uniforms.uDim.value = mv.x; quad.material = fM; R.setRenderTarget(null); R.clear(); R.render(qS, gCam); if (mv.ready) { mv.place(st.min * 60, dayType(0), dayType(-1), st.now ? 1 : st.rate); mv.draw(rt.depthTexture, NF.value, W_, H_, dt); if (vsel) vtick(); if (mv.x > 0 && mv.x < 1) names(); } stats.shows = (stats.shows || 0) + 1;
}
const bench = n => { const q = window.requestAnimationFrame, b = new Uint8Array(4), g = R.getContext(), T = []; window.requestAnimationFrame = () => 0; for (let i = 0; i < n * 2; i++) { const t = performance.now(); if (i < n) dirty = true; else { dirty = false; lastMv = 0; } if (i < n) frame(t); else show(.016); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); T.push(performance.now() - t); } window.requestAnimationFrame = q; const md = a => a.sort((x, y) => x - y)[a.length >> 1]; return { full: +md(T.slice(0, n)).toFixed(1), moving: +md(T.slice(n)).toFixed(1), size: [canvas.width, canvas.height] }; };
// ---------- picking
const pk = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), pb = new Uint8Array(4);
function pick(px, py) {
  applyCam(); lodBoxes(1); cam.setViewOffset(W_, H_, px, py, 1, 1); pass('pick'); const out = []; for (let w = 0; w < 2; w++) { Lw.value = w; R.setRenderTarget(pk); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(pk, 0, 0, 1, 1, pb); out.push(pb[0] + pb[1] * 256 + pb[2] * 65536 + pb[3] * 16777216); } cam.clearViewOffset(); poke(); if (!out[1]) return null;
  const v = v3((px + .5) / W_ * 2 - 1, 1 - (py + .5) / H_ * 2, .5).unproject(cam).sub(cam.position).normalize().multiplyScalar(out[1] / 50).add(cam.position); const c = out[0]; const r = { x: v.x + C0, y: v.y + C0, z: v.z }; if (c) { const t = Math.floor((c - 1) / 32768); r.tile = near.get(Math.floor(t / 96) + '-' + t % 96); r.id = (c - 1) % 32768; } return r;
}
function planeHit(px, py, z) { const v = v3((px + .5) / W_ * 2 - 1, 1 - (py + .5) / H_ * 2, .5).unproject(cam).sub(cam.position).normalize(); if (v.z > -.004) return null; const t = (z - cam.position.z) / v.z; if (t < 0 || t > st.d * 9 + 3000) return null; return { x: cam.position.x + v.x * t + C0, y: cam.position.y + v.y * t + C0 }; }
// ---------- moving about
const lim = () => { st.x = clamp(st.x, 200, 47600); st.y = clamp(st.y, -1200, 47000); st.d = clamp(st.d, 45, 92000); st.tilt = clamp(st.tilt, 4, 90); st.az = (st.az % 360 + 360) % 360; const z = groundZ(st.x, st.y); st.z += (z - st.z) * (st.d < 400 ? .5 : 1); hashSoon(); poke(); };
let fly = null; const keys = new Set();
function flyTo(o, ms) { const a = { ...st }; const dx = (o.x ?? st.x) - st.x, dy = (o.y ?? st.y) - st.y, far_ = Math.hypot(dx, dy), d1 = o.d ?? st.d; let da = (o.az ?? st.az) - st.az; da = ((da + 540) % 360) - 180; const up = Math.max(Math.max(st.d, d1), Math.min(26000, far_ * .9)); fly = { a, dx, dy, da, d1, t1: o.tilt ?? st.tilt, up, t0: performance.now(), ms: matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : ms ?? clamp(900 + far_ * .12, 900, 3400), then: o.then }; }
function occ(x, y) { const t = near.get((x / 500 | 0) + '-' + (y / 500 | 0)); if (!t || !t.info || !t.info.occ) return false; const i = Math.floor(x - t.i * 500), j = Math.floor(y - t.j * 500), k = j * 500 + i; return (t.info.occ[k >> 3] >> (k & 7)) & 1; }
function step(dx, dy) { const n = Math.ceil(Math.hypot(dx, dy) / .5) || 1; for (let i = 0; i < n; i++) { const x = dx / n, y = dy / n, inn = occ(st.ex, st.ey); if (inn || !occ(st.ex + x * 1.6, st.ey + y * 1.6)) { st.ex += x; st.ey += y; } else if (!occ(st.ex + x * 1.6, st.ey)) st.ex += x; else if (!occ(st.ex, st.ey + y * 1.6)) st.ey += y; } hashSoon(); poke(); }
function move(dt, t) {
  if (fly) { const u = clamp((t - fly.t0) / fly.ms, 0, 1), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, a = fly.a; st.x = a.x + fly.dx * e; st.y = a.y + fly.dy * e; const l = mix(Math.log(a.d), Math.log(fly.d1), e), hump = Math.sin(Math.PI * u) ** 2 * Math.max(0, Math.log(fly.up) - Math.max(Math.log(a.d), Math.log(fly.d1))); st.d = Math.exp(l + hump); st.az = a.az + fly.da * e; st.tilt = mix(a.tilt, fly.t1, e); lim(); if (u >= 1) { const f = fly.then; fly = null; f && f(); } }
  if (st.go) { const dx = st.go.x - st.ex, dy = st.go.y - st.ey, l = Math.hypot(dx, dy), s = Math.min(l, dt * clamp(l * 1.6, 3, 40)), x = st.ex, y = st.ey; if (l < .4) st.go = null; else { step(dx / l * s, dy / l * s); if (Math.hypot(st.ex - x, st.ey - y) < s * .2) st.go = null; } }
  if (!keys.size) return; const k = c => keys.has(c), f = (k('ArrowUp') || k('KeyW') ? 1 : 0) - (k('ArrowDown') || k('KeyS') ? 1 : 0), s = (k('ArrowRight') || k('KeyD') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') ? 1 : 0), r = (k('KeyE') ? 1 : 0) - (k('KeyQ') ? 1 : 0), a = st.az * RAD;
  if (st.walk) { const v = (k('ShiftLeft') || k('ShiftRight') ? 22 : 6) * dt; if (r) { st.az += r * 80 * dt; poke(); } if (f || s) { st.go = null; step((Math.sin(a) * f + Math.cos(a) * s) * v, (Math.cos(a) * f - Math.sin(a) * s) * v); } }
  else { const v = st.d * .75 * dt; if (f || s || r) { fly = null; if (f || s) st.fol = null; st.x += (Math.sin(a) * f + Math.cos(a) * s) * v; st.y += (Math.cos(a) * f - Math.sin(a) * s) * v; st.az += r * 60 * dt; } if (k('Equal') || k('Minus')) st.d *= Math.exp((k('Minus') ? 1 : -1) * dt * 1.4); lim(); }
}
const pts = new Map(); let g0 = null, moved = 0, lastTap = 0;
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); canvas.focus({ preventScroll: true }); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); fly = null; if (pts.size === 1) { moved = 0; g0 = { rot: e.button === 2 || e.ctrlKey || e.shiftKey || e.metaKey || e.button === 1, t: performance.now() }; if (!st.walk && !g0.rot) { applyCam(); g0.w = planeHit(e.clientX, e.clientY, st.z); } } else g0 = null; closeMenus(); });
canvas.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) { if (meas) hoverMeas(e); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 5 && g0) { if (st.walk) { st.az -= dx * .16; st.look = clamp(st.look + dy * .14, -80, 80); st.az = (st.az + 360) % 360; hashSoon(); poke(); } else if (g0.rot) { st.az += dx * .28; st.tilt += dy * .22; lim(); } else { if (st.fol) { st.fol = null; vbtn(); } applyCam(); const h = g0.w && planeHit(e.clientX, e.clientY, st.z); if (h) { const mx = clamp(g0.w.x - h.x, -st.d, st.d), my = clamp(g0.w.y - h.y, -st.d, st.d); st.x += mx; st.y += my; } else { const a = st.az * RAD, k = st.d / U.uPx.value; st.x -= (Math.cos(a) * dx + Math.sin(a) * -dy * 1.5) * k; st.y -= (-Math.sin(a) * dx + Math.cos(a) * -dy * 1.5) * k; } const z = st.z; lim(); st.z = z; } } p.x = e.clientX; p.y = e.clientY; }
  else if (pts.size === 2) { const o = [...pts.entries()].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(p.x - o.x, p.y - o.y), a0 = Math.atan2(p.y - o.y, p.x - o.x), my0 = (p.y + o.y) / 2, mx0 = (p.x + o.x) / 2; p.x = e.clientX; p.y = e.clientY; const d1 = Math.hypot(p.x - o.x, p.y - o.y), a1 = Math.atan2(p.y - o.y, p.x - o.x), my = (p.y + o.y) / 2; moved += 9; let da = a1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; if (st.walk) { st.az -= (((p.x + o.x) / 2) - mx0) * .2; poke(); return; } st.d *= clamp(d0 / Math.max(d1, 1), .8, 1.25); st.az -= da / RAD; st.tilt += (my - my0) * .34; lim(); }
});
const up = e => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (p && !pts.size && moved <= 6 && e.type === 'pointerup' && g0 && !g0.rot) tap(e.clientX, e.clientY); if (!pts.size) g0 = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (st.walk) { const a = st.az * RAD, v = -clamp(e.deltaY, -120, 120) * .04; step(Math.sin(a) * v, Math.cos(a) * v); return; } fly = null; applyCam(); const k = Math.exp(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -240, 240) * (e.ctrlKey ? .009 : .0016)), h = planeHit(e.clientX, e.clientY, st.z), d = st.d; st.d = clamp(d * k, 45, 92000); const q = 1 - st.d / d; if (h) { st.x += (h.x - st.x) * q; st.y += (h.y - st.y) * q; } lim(); }, { passive: false });
addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== 'range') return; if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.code === 'Escape') { if (meas) setMeas(false); else if (st.walk) setWalk(false); else select(null); return; } if (document.activeElement.type === 'range' && e.code.startsWith('Arrow')) return; if (/^(Arrow|Key[WASDQE]$|Shift|Equal|Minus)/.test(e.code)) { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
function tap(x, y) {
  const now = performance.now(), dbl = now - lastTap < 330; lastTap = now; const h = pick(x, y); if (!meas) { const l = mv.xOn && LB.find(b => x > b[0] && x < b[2] && y > b[1] - 5 && y < b[3] + 5); if (l) return scard(l[4]); const v = mv.hit(x, y, W_, H_, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (v) return vcard(v); const s = stationAt(x, y); if (s) return scard(s); } if (meas) { if (h) addMeas(h); return; } if (!h) return select(null);
  if (dbl && !st.walk) { flyTo({ x: h.x, y: h.y, d: Math.max(120, st.d * .4) }, 800); return; }
  if (h.tile && h.tile.info) select(h.tile, h.id, h); else if (st.walk) { st.go = h; } else { select(null); if (st.d > 5200 || !near.size) flyTo({ x: h.x, y: h.y, d: Math.max(1500, st.d * .3) }, 1300); }
}
// ---------- a building's record
let sel = null, pendBin = 0, pendAt = null, vsel = null; const det = new Map();
const CL = { A: 'One-family house', B: 'Two-family house', C: 'Walk-up apartments', D: 'Elevator apartments', E: 'Warehouse', F: 'Factory or industrial', G: 'Garage or gas station', H: 'Hotel', I: 'Hospital or health', J: 'Theater', K: 'Store', L: 'Loft building', M: 'House of worship', N: 'Asylum or home', O: 'Office building', P: 'Indoor public assembly', Q: 'Outdoor recreation', R: 'Condominium', S: 'Homes with stores', T: 'Transportation', U: 'Utility', V: 'Vacant land', W: 'School or college', Y: 'Government', Z: 'Miscellaneous' };
const ft = m => Math.round(m * 3.28084).toLocaleString(), tc = s => s && s.toLowerCase().replace(/(^|[\s\-/.(])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/(\d)(St|Nd|Rd|Th)\b/g, (m, a, b) => a + b.toLowerCase()), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), ord = s => s.replace(/\b(\d+)(?= (Street|Avenue|Road|Drive|Place|Lane|Terrace|Court)\b)/g, (m, n) => +n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'));
const BAD = new Set([1023728, 1025451, 1090495, 4003487, 3329438, 1043902, 1028714, 1082634, 1000811, 1016046, 1085493, 1022577, 1043853, 1035406, 1023455, 1085588, 1081693, 1085695, 3000250, 3392981, 1087080, 1013572]);
let SHED = null; const sheds = () => SHED ??= fetch('https://joshgreenman1973.github.io/nyc-sidewalk-sheds/data/sheds.json').then(r => r.ok ? r.json() : []).then(a => new Map(a.map(x => [+x.bin, x]))).catch(() => new Map()), apd = s => { const [y, m, d] = s.split('-').map(Number); return `${MO[m - 1]} ${d}, ${y}`; };
function LL(x, y) { let o = -73.95, a = 40.7; for (let i = 0; i < 6; i++) { const p = PJ(o, a), k = 111120; o += (x - p.x) / (k * Math.cos(a * RAD)); a += (y - p.y) / k; } return [a.toFixed(6), o.toFixed(6)]; } // model metres to latitude and longitude
async function select(t, id, at) {
  vsel = null; if (sel && sel.t.b) sel.t.b.set.uSel = -9; poke(); if (!t) { sel = null; $('#card').hidden = true; return; } sel = { t, id }; if (t.b) t.b.set.uSel = id; const I = t.info, i = id; let D = det.get(t.k); if (!D) { D = await work({ t: 'json', url: `d/${t.k}.bin` }).catch(() => []); det.set(t.k, D); } if (!sel || sel.t !== t || sel.id !== id) return;
  const [addr, nm, mt, arch, style, ld, hd, bbl, units] = D[i] || [], src = I.src[i] & 3, ev = I.src[i] >> 2 & 3, main = I.src[i] >> 4 & 1, top = I.top[i], gr = I.gr[i] / 20, base = I.base[i] / 20, hgt = top - gr, err = I.err[i], cls = man.classes[I.cls[i]] || '', yr = I.year[i], fl = (I.fl[i] & 65535) / 10, T = nm ? tc(nm) : addr ? ord(tc(addr)) : 'Building ' + I.bin[i], rows = [];
  const kind = I.fc[i] === 1 ? 'Garage or outbuilding' : CL[cls[0]]; const sub = [nm && addr ? ord(tc(addr)) : '', kind, yr > 1700 ? (main ? 'built ' : 'lot built ') + yr : ''].filter(Boolean).join('. ').replace(/\. built/, ', built').replace(/\. lot built/, ', lot built');
  rows.push(['Height', `${ft(hgt)} feet (${hgt.toFixed(1)} m) to its ${src === 2 ? 'highest surveyed point, spires and masts included' : 'highest roof'}`]); rows.push(['Ground', `${ft(base + gr)} feet above sea level`]); if (fl) rows.push(['Floors', String(fl)]); if (mt && !/determin/i.test(mt)) rows.push(['Material', mt.replace(/;.*/, '').toLowerCase().replace(/^./, c => c.toUpperCase()) + ', per the city’s landmarks file']); if (arch && !/determin/i.test(arch)) rows.push(['Architect', arch]); if (I.tank[i]) rows.push(['Water tanks', `${I.tank[i]} on file with the city. The model draws a tank only where the laser scan shows one`]); if (BAD.has(I.bin[i])) rows.push(['Year built', 'Not shown. The recorded year can’t be right']);
  const how = src === 1 ? 'Outline from the city’s current building file. It was built or altered after the 2014 survey, so it has a single height, not roof tiers.' : src === 2 ? 'Free-form shape from the city’s 2014 aerial survey.' : 'Roof tiers and walls from the city’s 2014 aerial survey.', how2 = ev === 2 ? ' Roof slope recovered from the 2017 laser scan.' : ev === 1 ? ' Roof height corrected from the 2017 laser scan, which disagreed with the survey.' : '';
  const chk = err === 127 ? 'The laser scan has too few clean readings here to check it.' : Math.abs(err / 20) < .1 ? 'Survey and laser agree within 10 cm.' : `The 2014 survey reads ${Math.abs(err / 20).toFixed(1)} m ${err > 0 ? 'higher' : 'lower'} than the 2017 laser.`;
  const q = encodeURIComponent, url = `https://github.com/joshgreenman1973/measured-new-york/issues/new?title=${q('Correction: ' + T)}&body=${q(`Building number (BIN): ${I.bin[i]}\nLot (BBL): ${bbl}\n\nWhat is wrong, and how do you know?\n`)}`;
  const g = at && LL(at.x, at.y), more = g ? `<a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${g[0]},${g[1]}" target="_blank" rel="noopener">Street View</a><a href="https://joshgreenman1973.github.io/nyc-everything-map/#${g[0]},${g[1]}" target="_blank" rel="noopener">What’s around it</a>` : '';
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(T)}</h2><p class="sub">${esc(sub)}</p><dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl><p class="how">${how}${how2} ${chk}</p><p class="links"><a href="https://zola.planning.nyc.gov/bbl/${bbl}" target="_blank" rel="noopener">City property record</a>${more}<a href="${url}" target="_blank" rel="noopener">Report an error</a></p>`; $('#card').hidden = false; $('#card .x').onclick = () => select(null);
  const sh = (await sheds()).get(I.bin[i]); if (sh && sel && sel.t === t && sel.id === id) $('#card dl').insertAdjacentHTML('beforeend', `<dt>Sidewalk shed</dt><dd>${esc(`Under permit since ${apd(sh.first)}. The current permit runs to ${apd(sh.exp)}`)}</dd>`);
}
function trySelectBin() { for (const t of near.values()) if (t.info) { const i = t.info.bin.indexOf(pendBin); if (i >= 0) { pendBin = 0; select(t, i, pendAt); return; } } }
// ---------- ruler
let meas = null; function setMeas(on) { meas = on ? [] : null; $('#bMeas').setAttribute('aria-pressed', !!on); $('#ruler').hidden = !on; if (on) { select(null); $('#rt').textContent = 'Click two points.'; } drawMeas(); }
function addMeas(h) { if (meas.length === 2) meas = []; meas.push(h); drawMeas(); if (meas.length === 2) { const [a, b] = meas, dh = Math.hypot(a.x - b.x, a.y - b.y), dz = b.z - a.z; $('#rt').textContent = `${ft(Math.hypot(dh, dz))} feet (${Math.hypot(dh, dz).toFixed(1)} m). ${ft(dh)} across, ${ft(Math.abs(dz))} ${dz < 0 ? 'down' : 'up'}.`; } else $('#rt').textContent = 'Click the second point.'; }
const hoverMeas = () => { }; const proj = h => { const v = v3(h.x - C0, h.y - C0, h.z).project(cam); return v.z > 1 ? null : [(v.x * .5 + .5) * W_, (.5 - v.y * .5) * H_]; };
function drawMeas() { const s = $('#ov'); if (!meas || !meas.length) { s.innerHTML = ''; return; } const p = meas.map(proj); s.innerHTML = p.filter(Boolean).map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="4"/>`).join('') + (p[0] && p[1] ? `<line x1="${p[0][0]}" y1="${p[0][1]}" x2="${p[1][0]}" y2="${p[1][1]}"/>` : ''); }
const label = () => { if (meas) drawMeas(); };
// ---------- walking
function outdoors(x, y) { if (!occ(x, y)) return [x, y]; for (let r = 2; r < 90; r += 1.5) for (let a = 0; a < 6.28; a += .3) { const p = x + Math.cos(a) * r, q = y + Math.sin(a) * r; if (!occ(p, q) && !occ(p + 1.5, q) && !occ(p - 1.5, q) && !occ(p, q + 1.5) && !occ(p, q - 1.5)) return faceOpen(p, q), [p, q]; } return [x, y]; }
// moved out of a building: turn toward the longest clear view
function faceOpen(x, y) { let best = 0, az = st.az; for (let i = 0; i < 36; i++) { const a = (st.az + i * 10) * RAD; let r = 2; while (r < 160 && !occ(x + Math.sin(a) * r, y + Math.cos(a) * r)) r += 2; if (r > best + 6) { best = r; az = (st.az + i * 10) % 360; } } st.az = az; }
function setWalk(on, at) { if (on === st.walk) return; if (on) { const h = at || { x: st.x, y: st.y }; [st.ex, st.ey] = outdoors(h.x, h.y); st.look = 6; st.wz = undefined; st.walk = true; } else { st.x = st.ex; st.y = st.ey; st.d = Math.max(st.d > 900 ? 420 : st.d, 200); st.tilt = Math.max(st.tilt, 28); st.walk = false; st.go = null; lim(); } $('#bWalk').setAttribute('aria-pressed', on); $('#bWalk').textContent = on ? 'Fly' : 'Walk'; $('#wh').hidden = !on; shDirty = [2, 2]; clipAt.forEach(a => { a.dirty = 1; }); hashSoon(); poke(); }
$('#bWalk').onclick = () => { if (st.walk) return setWalk(false); if (st.d > 420) flyTo({ d: 260, tilt: 32, then: () => setWalk(true) }, 1300); else setWalk(true); };
$('#bMeas').onclick = () => setMeas(!meas); $('#rx').onclick = () => setMeas(false);
// ---------- views
const LEG = [
  () => `<p>White is unrecorded. Color marks the main material of landmarked buildings, where the city’s landmarks survey names one.</p>`,
  () => key([[EV[0], '2014 aerial survey, unchanged'], [EV[2], 'Roof slope or deck height from the 2017 laser'], [EV[1], 'Roof height corrected by the laser'], [EV[3], 'Newer than the survey: outline and one height only']]),
  () => `<div class="bar" style="background:linear-gradient(90deg,#4780ff,#ededed 46%,#ededed 54%,#ff5c33)"></div><div class="ends"><span>Survey 3 m lower</span><span>3 m higher</span></div><p>The 2014 survey against the 2017 laser. Dark gray: too few readings to check. ${man.acc.line}</p>`,
  () => `<div class="bar" style="background:linear-gradient(90deg,#5c4d9e,#339ebd 40%,#fad45c 78%,#fafaf2)"></div><div class="ends"><span>1870</span><span>2025</span></div><p>Year built, from city tax records. Reliable to the decade, not always the year.</p>`];
const key = a => a.map(([c, t]) => `<div class="k"><i style="background:${c}"></i>${t}</div>`).join('');
function setMode(m) { st.mode = m; light(); document.querySelectorAll('#modes button').forEach((b, i) => b.setAttribute('aria-pressed', i === m)); $('#leg').innerHTML = LEG[m](); hashSoon(); poke(); }
document.querySelectorAll('#modes button').forEach((b, i) => { b.onclick = () => setMode(i); });
$('#fl').onchange = e => { U.uFloors.value = +e.target.checked; poke(); };
// ---------- sun controls
const MO = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
const YEAR = nyNow().year, hm = m => { m = Math.floor(m + 1e-6); const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`; }, WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function sunUI(q) { const d = new Date(YEAR, 0, st.day); st.shown = Math.floor(st.min); if (document.activeElement !== $('#sd') || !q) $('#sd').value = st.day; if (!pts.size || !q) $('#sm').value = st.shown; $('#sl').textContent = `${WD[d.getDay()]}, ${MO[d.getMonth()]} ${d.getDate()}, ${hm(st.min)}`; $('#bSun').textContent = hm(st.min).replace(/ ([ap])\.m\./, ' $1.m.'); if (q) return; light(); $('#nw').setAttribute('aria-pressed', st.now); $('#pp').textContent = st.rate || st.now ? 'Pause' : 'Play'; $('#sp').value = st.now ? '1' : String(st.rate || st.was || 60); poke(); }
const setT = () => { st.now = false; sunUI(); hashSoon(); };
$('#sd').oninput = e => { st.day = +e.target.value; setT(); }; $('#sm').oninput = e => { st.min = +e.target.value; setT(); };
$('#pp').onclick = () => { if (st.now || st.rate) { st.was = st.now ? 1 : st.rate; st.rate = 0; } else st.rate = st.was || 60; setT(); }; $('#sp').onchange = e => { st.rate = +e.target.value; setT(); }; $('#nw').onclick = () => { st.now = true; st.rate = 1; tick(0); sunUI(); hashSoon(); };
$('#ck').onchange = e => { mv.showBus = mv.showSub = e.target.checked; poke(); };
$('#bSub').onclick = () => { mv.xOn = !mv.xOn; $('#bSub').setAttribute('aria-pressed', mv.xOn); if (!mv.xOn && st.fol && vsel && vsel.v.s.kind === 1 && vsel.w && vsel.w.kd === 0) st.fol = null; hashSoon(); poke(); };
// ---------- a train, bus or boat
const cap = x => x[0].toUpperCase() + x.slice(1);
const stopName = (s, i) => s.kind === 1 ? s.h.stopname[s.h.stops[i]] : s.h.stops[i];
function vcard(v) { select(null); vsel = { v, key: '' }; vtick(); poke(); }
function vtick() {
  const { v } = vsel, s = v.s, w = mv.where(s, v.q, v.off, st.min * 60 + (vsel.wrap || 0)); if (!w) { vsel = null; st.fol = null; $('#card').hidden = true; return; } vsel.w = w; const a = s.po[w.p], last = w.k >= w.n - 1, nx = Math.min(w.k + 1, w.n - 1), T0 = (s.ts[v.q] - v.off) / 60, r = s.h.routes[s.pr[w.p]], key = [w.k, w.kd, Math.round(w.z), !!st.fol].join(); if (key === vsel.key) return; vsel.key = key;
  const when = m => hm(((m % 1440) + 1440) % 1440), name = s.kind === 1 ? (r[0] === 'SI' ? 'Staten Island Railway train' : /S$|^H$/.test(r[0]) ? cap(r[2]) : r[0].replace('X', '') + (r[0].endsWith('X') ? ' express' : '') + ' train') : s.kind ? r[1].replace(/ ferry$/i, '') + (r[0] === 'SIF' ? ' Ferry' : ' ferry') : r[0].replace('-SBS', ' Select Bus') + ' bus', g = groundZ(w.x, w.y), up = ft(Math.abs(w.z - g)), rows = [['Next stop', last ? 'Last stop' : `${stopName(s, s.ps[a + nx])}, ${when(T0 + s.pa[a + nx] * w.du / 60)}`], ['Started', `${stopName(s, s.ps[a])}, ${when(T0)}`], ['Ends', `${stopName(s, s.ps[a + w.n - 1])}, ${when(T0 + w.du / 60)}`]];
  if (s.kind === 1) rows.push(['Track', w.kd === 0 ? `In a tunnel, drawn ${up} feet below the ground. That depth is an estimate` : w.kd === 2 ? `On a structure, ${up} feet above the ground` : 'In the open, at ground level']); else if (!s.kind && w.kd === 1) rows.push(['Road', `On a bridge or ramp, ${up} feet above what’s below`]);
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(name)}</h2><p class="sub">To ${esc(s.heads[s.ph[w.p]])}</p><dl>${rows.map(q => `<dt>${q[0]}</dt><dd>${esc(q[1])}</dd>`).join('')}</dl><p class="how">${s.kind === 3 ? 'The ferry’s published timetable and route line set its place.' : 'The MTA timetable sets its place'}${s.kind === 3 ? '' : s.kind ? ', on the MTA’s own track map.' : ', on the MTA’s route line, moved to the right side of the street.'} It isn’t a live report.</p><p class="links"><button id="fo">${st.fol ? 'Stop following' : 'Follow it'}</button></p>`; $('#card').hidden = false; $('#card .x').onclick = () => { st.fol = null; select(null); }; $('#fo').onclick = () => { if (st.fol) st.fol = null; else follow(); vsel.key = ''; vtick(); poke(); };
}
const vbtn = () => { if (vsel) { vsel.key = ''; vtick(); } };
function follow() { if (st.walk) setWalk(false); const { v, w } = vsel; if (v.s.kind === 1 && w.kd === 0 && !mv.xOn) $('#bSub').click(); if (st.rate > 10) { st.rate = 10; st.now = false; sunUI(); } const tr = v.s.kind === 1, hd = mv.heading(v.s, w.p, w.d) / RAD, off = tr ? 24 : 6; flyTo({ x: w.x, y: w.y, d: tr ? 420 : 170, az: hd + off, tilt: tr ? 26 : 34, then: () => { st.fol = v; st.fz = st.az; st.fo = off; } }, 1200); }
function ride(el) { if (!vsel || !st.fol) { st.fol = null; return; } const w = mv.where(st.fol.s, st.fol.q, st.fol.off, st.min * 60); if (!w) { st.fol = null; return; } st.x = w.x; st.y = w.y; st.z += (w.z - st.z) * .2; if (st.fz !== null) { if (Math.abs(((st.az - st.fz + 540) % 360) - 180) > .01) st.fz = null; else { const g = mv.heading(st.fol.s, w.p, w.d) / RAD + st.fo; st.az += (((g - st.az + 900) % 360) - 180) * Math.min(1, el * 1.4); st.fz = st.az; } } poke(); }
// ---------- stations, named while the subway shows
let STA = null, LB = []; const labS = $('#lab'), pool = [];
function stations() { if (STA || !mv.sub) return STA; STA = []; for (const x of mv.sub.h.stations) { const m = STA.find(q => q.n === x[0] && Math.hypot(q.x - x[1], q.y - x[2]) < 260); if (m) { m.r += ' ' + x[6]; m.all.push(x); } else STA.push({ n: x[0], x: x[1], y: x[2], z: x[3], r: x[6], all: [x] }); } for (const s of STA) s.r = [...new Set(s.r.split(' '))].join(' '); return STA; }
function names() {
  LB = [];
  const on = mv.xOn && mv.x > .4 && st.d < 26000 && stations(); let k = 0; if (on) { const L_ = []; for (const s of STA) { const p = mv.project(s.x, s.y, s.z + 2, W_, H_); s.p = null; if (p && p[0] > 4 && p[0] < W_ - 20 && p[1] > 60 && p[1] < H_ - 60) { s.p = p; L_.push(s); } } L_.sort((a, b) => (a.p[2] - b.p[2]) - (a.r.length - b.r.length) * st.d * .02); const B = [], max = small ? 16 : 46; for (const s of L_) { if (k >= max) break; const w = (s.n.length + s.r.length * .9 + 2) * 6.6 + 8, x = s.p[0] + 7, y = s.p[1]; if (x + w > W_ || B.some(b => x < b[2] && x + w > b[0] && y - 9 < b[3] && y + 9 > b[1])) continue; B.push([x - 8, y - 9, x + w, y + 9]); LB.push([x - 2, y - 9, x + w, y + 9, s]); let e = pool[k]; if (!e) { e = document.createElementNS('http://www.w3.org/2000/svg', 'text'); e.innerHTML = '<tspan></tspan><tspan class="r" dx="6"></tspan>'; labS.append(e); pool.push(e); } e.setAttribute('x', x.toFixed(1)); e.setAttribute('y', (y + 4).toFixed(1)); e.children[0].textContent = s.n; e.children[1].textContent = s.r; e.style.display = ''; k++; } }
  for (; k < pool.length; k++) pool[k].style.display = 'none';
}
function stationAt(x, y) { if (!mv.xOn || !stations()) return null; let b = null, d = 16; for (const s of STA) { const p = mv.project(s.x, s.y, s.z + 2, W_, H_); if (!p) continue; const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; b = s; } } return b; }
function scard(s) { select(null); const T = { Subway: 'Underground', 'Open Cut': 'Open cut' }, G = new Map(); for (const x of s.all) { const dz = x[3] - x[4], k = [T[x[8]] || x[8], x[5] === 0 ? (x[9] ? `Platform ${x[9]} feet below the street, as published` : `Drawn ${ft(-dz)} feet below the street. No measured depth is published`) : dz > 2 ? `${ft(dz)} feet above the street, from the laser scan` : dz < -2 ? `${ft(-dz)} feet below the street, in the open` : 'At street level'].join('|'); G.set(k, [...(G.get(k) || []), ...x[6].split(' ')]); }
  const blocks = [...G].map(([k, l]) => { const [a, b] = k.split('|'); return `<dl>${G.size > 1 ? `<dt>Lines</dt><dd>${esc(l.join(', '))}</dd>` : ''}<dt>Type</dt><dd>${esc(a)}</dd><dt>Tracks</dt><dd>${esc(b)}</dd></dl>`; }).join('');
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(s.n)}</h2><p class="sub">Station for the ${esc(s.r.split(' ').join(', '))}</p>${blocks}<p class="how">The white outline is the MTA’s own drawing of the station’s extent.</p>`; $('#card').hidden = false; $('#card .x').onclick = () => select(null); }
const menus = { bSun: '#sun', bView: '#view' }; function closeMenus(x) { for (const b in menus) if (b !== x) { $(menus[b]).classList.remove('on'); $('#' + b).setAttribute('aria-expanded', false); } } for (const b in menus) $('#' + b).onclick = () => { closeMenus(b); const on = $(menus[b]).classList.toggle('on'); $('#' + b).setAttribute('aria-expanded', on); };
// ---------- places and search
const PJ = (() => { const a = 6378137, f = 1 / 298.257222101, e = Math.sqrt(2 * f - f * f), m = p => Math.cos(p) / Math.sqrt(1 - e * e * Math.sin(p) ** 2), t = p => Math.tan(Math.PI / 4 - p / 2) / Math.pow((1 - e * Math.sin(p)) / (1 + e * Math.sin(p)), e / 2), p1 = (41 + 2 / 60) * RAD, p2 = (40 + 40 / 60) * RAD, p0 = (40 + 10 / 60) * RAD, n = Math.log(m(p1) / m(p2)) / Math.log(t(p1) / t(p2)), F = m(p1) / (n * t(p1) ** n), r = p => a * F * t(p) ** n; return (lon, lat) => { const th = n * (lon + 74) * RAD, q = r(lat * RAD); return { x: 300000 + q * Math.sin(th) - 912000 * .3048006096, y: r(p0) - q * Math.cos(th) - 119000 * .3048006096 }; }; })();
const PL = man.places; $('#places').innerHTML = PL.map((p, i) => `<button data-i="${i}">${p.n}</button>`).join(''); $('#places').onclick = e => { const p = PL[e.target.dataset.i]; if (!p) return; if (st.walk) setWalk(false); select(null); $('#q').blur(); $('#find').classList.remove('on'); flyTo({ x: p.x, y: p.y, d: p.d, az: p.az, tilt: p.t }); };
let qt, hits = []; const q = $('#q'); q.onfocus = () => { closeMenus(); $('#find').classList.add('on'); }; document.addEventListener('pointerdown', e => { if (!e.target.closest('#find')) $('#find').classList.remove('on'); });
q.oninput = () => { clearTimeout(qt); const v = q.value.trim(); $('#places').hidden = v.length > 2; if (v.length < 3) { $('#res').innerHTML = ''; return; } qt = setTimeout(async () => { try { const j = await (await fetch('https://geosearch.planninglabs.nyc/v2/autocomplete?size=6&text=' + encodeURIComponent(v))).json(); hits = j.features; $('#res').innerHTML = hits.map((f, i) => `<button data-i="${i}">${esc(f.properties.name)}<span>${esc(f.properties.borough || '')}</span></button>`).join('') || '<p>No match in the city’s address file.</p>'; } catch { $('#res').innerHTML = '<p>The city’s address service isn’t answering.</p>'; } }, 220); };
const goHit = f => { const c = PJ(...f.geometry.coordinates); if (st.walk) setWalk(false); $('#find').classList.remove('on'); q.blur(); q.value = f.properties.name; pendBin = +(f.properties.addendum?.pad?.bin || 0); pendAt = c; flyTo({ x: c.x, y: c.y, d: 420, tilt: 38, then: () => { if (pendBin) trySelectBin(); } }); };
$('#res').onclick = e => { const b = e.target.closest('button'); if (b) goHit(hits[b.dataset.i]); }; $('#find').onsubmit = e => { e.preventDefault(); if (hits[0]) goHit(hits[0]); };
// ---------- address bar keeps the view
let ht; function hashSoon() { clearTimeout(ht); ht = setTimeout(() => { const f = n => n.toFixed(0); history.replaceState(null, '', '#' + [f(st.walk ? st.ex : st.x), f(st.walk ? st.ey : st.y), f(st.d), f(st.az), f(st.walk ? st.look : st.tilt), st.mode, st.now ? 'now' : st.day, st.now ? 0 : Math.floor(st.min), (st.walk ? 'w' : 'f') + (mv.xOn ? 's' : '')].join(',')); }, 400); }
function fromHash() { const a = location.hash.slice(1).split(','); if (a.length < 9 || a.slice(0, 6).some(v => !isFinite(+v))) return false; [st.x, st.y, st.d, st.az, st.tilt, st.mode] = a.slice(0, 6).map(Number); st.now = !(isFinite(+a[6]) && isFinite(+a[7])); if (!st.now) { st.day = clamp(+a[6] | 0, 1, 365); st.min = clamp(+a[7], 0, 1439); } if (a[8][1] === 's') { mv.xOn = true; $('#bSub').setAttribute('aria-pressed', true); } st.mode = clamp(st.mode | 0, 0, 3); if (a[8][0] === 'w') { st.ex = st.x; st.ey = st.y; st.look = st.tilt; st.tilt = 30; st.walk = true; $('#bWalk').textContent = 'Fly'; $('#bWalk').setAttribute('aria-pressed', true); $('#wh').hidden = false; } return true; }
// ---------- go
addEventListener('resize', size); if (!fromHash()) Object.assign(st, man.start, W_ < H_ || innerWidth < innerHeight ? man.startTall : {}); size(); if (st.now) { const n = nyNow(); st.day = n.day; st.min = n.min; } sunUI(); setMode(st.mode); applyCam(); window.__m = { st, near, blocks, stats, pick, flyTo, setWalk, U, R, THREE, scene, kinds, mv, bench, sunUI, poke, select, clipAt, shAt, cam };
U.uAll.value = await tex('far/all.webp'); U.uGlow.value = await tex('glow.png'); U.uGlow.value.generateMipmaps = false; U.uGlow.value.minFilter = THREE.LinearFilter; requestAnimationFrame(frame); plan(); edge(); await loadCity(); $('#load').remove(); if (st.walk) lim(); else st.z = groundZ(st.x, st.y); poke(); await mv.load(); poke(); tankM = await tanks(); shDirty = shDirty.map(v => v || 1); poke();
