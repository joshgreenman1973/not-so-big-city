import { floodRow } from './floods.js';
import { setCourts, courtLight, courtRow } from './nightplay.js';
import { towerNotes, towerAddresses } from './towers.js';
import { WALLSET } from './walls.js';
import { placeRows, designated, CL, ft, tc, esc, ord } from './names.js';
import { sound } from './sound.js';
import { restriction } from './curbs.js';
import { aircraft, PORTS } from './air.js';
import { billboards } from './boards.js';
import { marquees } from './marquee.js';
import { spires, ESB } from './spires.js';
import { beaches } from './beaches.js';
import { rebuildRide, attractions } from './coney3d.js';
import { ridesOpen } from './coney.js';
import { rideGuide } from './midway.js';
import { midway } from './midway3d.js';
import { life } from './life.js';
import { festive, treeUp, spruce } from './holiday.js';
import { doorsteps, occasion } from './doorstep.js';
import { fireworks } from './fireworks.js';
import { traffic } from './traffic.js';
import { canopy, crown, stick, pit, spray, sprayTexture, foliageTexture, treeBatch } from './trees.js';
import * as THREE from './vendor/three.module.min.js';
import * as S from './shaders.js';
import * as F from './shopfront.js';
import { shops } from './shops.js';
import * as Y from './yards.js';
import * as FR from './fronts.js';
import { boogie } from './boogie.js';
import { icon, controlsReady } from './start.js';
import { nyNow, daysIn, crossing, utcOffset, dateValue, clockValue, dayNumber } from './time.js';
import { bicycle, bikeStart } from './cycle.js';
import { rooftops } from './roofs.js';
import { search, normalize, PJ } from './search.js';
import { mapMatches } from './mapplaces.js';
import { labels } from './labels.js';
import { liveBuses } from './live.js';
import { liveRail } from './liverail.js';
import { nowcast } from './nowcast.js';
import { places as gardens } from './places.js';
import { voyage, recordTime, replayMinute } from './voyage.js';
import { harbor } from './ships.js';
import { blockView } from './blocks.js';
import { weather, WX, RAINS } from './weather.js';
import { heavens, julian } from './sky.js';
import { people } from './people.js';
import { bumps, railings, off } from './bump.js';
import { wild } from './wild.js';
import { sea, seaUniforms } from './sea.js';
import { tools } from './tools.js';
import { signs, frameTexture } from './signs.js';
import { YEAR_OF, SPECIES } from './seasons.js';
import { water, wetUniforms, TINT, SENSOR } from './water.js';
import { only, setupOnly } from './only.js';
import { graveAt, graveNear, graveCard } from './graves.js';
import { busriders } from './busriders.js';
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
const man = await (await get('manifest.json?v=3863b68b')).json();
// ---------- workers
const W = [...Array(clamp((navigator.hardwareConcurrency || 4) - 2, 2, small ? 2 : 5))].map(() => {
  const w = { n: 0, up: false, tries: 0 }, start = () => { // a worker whose code didn't arrive is started again with its jobs
    const k = w.k = new Worker('./worker.js?v=31376e25', { type: 'module' });
    k.onmessage = e => { if (e.data.up) { w.up = true; return; } const j = jobs.get(e.data.id); if (!j) return; jobs.delete(e.data.id); w.n--; e.data.e ? j.no(new Error(e.data.e)) : j.ok(e.data.r); };
    k.onerror = () => { if (w.up) return; k.terminate(); const mine = [...jobs.values()].filter(j => j.w === w); if (++w.tries > 5) { for (const j of mine) { jobs.delete(j.m.id); w.n--; j.no(new Error('worker')); } w.n = 1e6; return; } setTimeout(() => { start(); for (const j of [...jobs.values()].filter(j => j.w === w)) w.k.postMessage(j.m); }, 200 * 2 ** w.tries); };
  }; start(); return w;
});
const jobs = new Map(); let jid = 0;
const work = (m, tr = []) => new Promise((ok, no) => { const w = W.reduce((a, b) => b.n < a.n ? b : a); w.n++; m.id = ++jid; jobs.set(m.id, { ok, no, w, m: w.up ? null : m }); w.k.postMessage(m, w.up ? tr : []); });

// ---------- shared uniforms
const v3 = (a, b, c) => new THREE.Vector3(a, b, c), P = man.palette;
const USES = ['Outbuildings & garages','Houses','Apartments & mixed housing','Offices','Shops & other workplaces','Hotels & hospitals','Public & cultural'];
const useColors = ['#9ba2ac','#f5c762','#ee846a','#70b6ff','#ba91ec','#ee92c2','#53d2b0'];
const EV = ['#e9e9e6', '#ffd23f', '#3cc8d8', '#ff6a45', '#e9e9e6', '#4fd18b', '#b592ff', '#ff8fcf', '#f0a35e'];
const MATC = ['#eeeeec', '#bf8774', '#a17767', '#ddd6c6', '#c3c0b9', '#d2cfc3', '#e2ddd1', '#b6bbbd', '#c4c3bf', '#a9bac3', '#dac7a6', '#b3aba5', '#f3f2ee', '#d4a98e', '#4a4448'];
// wall colors by code, from bake/facades.py: brick (red, tan, white, gray), stone, concrete, brownstone, glass, siding, stucco, metal
const WALLS = '#9b5d49 #8a4d3e #a96c55 #7c4a3d #b17a63 #94664f #704438 #a35844 #c0a27e #b5956f #ccb492 #a88c6a #d2c0a0 #bca98c #dbd7cb #cdc9be #8c857b #6b655e #4a4643 #cfc4ac #d9d0ba #c2b69e #b6ac98 #a9a399 #a7a39a #b8b3a9 #969289 #c5c0b5 #7d5848 #8b6655 #6d4c40 #5f7d8a #7f99a4 #496370 #6d8b86 #39464e #92a8b1 #2c3136 #5a4a3f #e5e3da #e0d7bf #cfc2a6 #c3c5c3 #aab7bf #decf9f #a9b19c #8a7662 #9b9d9b #8d5449 #75838c #d7cdb9 #cab99e #e2dbcd #c6aa8d #8b9094 #a9adaf #5e5f60'.split(' ');
const WALLK = [[8, 'red or brown brick', 'brick'], [14, 'tan brick', 'brick'], [16, 'white brick', 'brick'], [19, 'gray brick', 'brick'], [24, 'stone', 'stone'], [28, 'concrete', 'concrete'], [31, 'brownstone', 'stone'], [39, 'glass', 'glass'], [50, 'siding', 'siding'], [54, 'stucco', 'stucco'], [60, 'metal', 'metal']];
const wallText = m => { const q = m - 16, how = Math.floor(q / 60), [, a, b] = WALLK.find(w => q % 60 < w[0]), up = s => s[0].toUpperCase() + s.slice(1); return how === 2 ? 'Color mapped by an OpenStreetMap contributor' : how === 1 ? `${up(b)}, on record. The shade is an estimate` : `Drawn as ${a}. This is an estimate; no record was found`; };
// the color-block view: other, houses, apartments, offices, shops, hotels, public; water shallow to deep; planted ground, streets, other ground, sand
const BLOCKS = ['#8f8a80','#ffc629','#ff5533','#474a5c','#8b3df0','#ff8fc0','#00a6a6','#2f6bff','#1c4fe0','#133bb8','#2fb457','#fffaf0','#e6d9bd','#ffe59a'];
const STRIPE = 'repeating-linear-gradient(135deg,#8b3df0 0 3px,#ff5533 3px 9px)'; // apartments over shops
const FLOODS = ['#a8f3ff','#19cfff','#5fe3ff']; // floodwater, brighter than any building or river color
const data = () => st.mode > 0 && st.mode < 6, blocky = () => st.mode === 6 || st.mode === 7 && turning, painted = () => st.mode === 7 && !turning; let turning = false; // turning: the model is swinging overhead before the painting fades in
const U = {
  uFac: { value: Object.assign(new THREE.DataTexture(Float32Array.from(WALLSET.flat(2)), 5, WALLSET.length, THREE.RGBAFormat, THREE.FloatType), { needsUpdate: true }) },
  uFl: { value: BLOCKS.map(hex) }, uBk: { value: 0 }, uUse: { value: Object.assign(new THREE.DataTexture(new Uint8Array(4), 1, 1), { needsUpdate: true }) },
  uZen: { value: v3() }, uHor: { value: v3() }, uAft: { value: v3() }, uSunT: { value: v3(0, 0, 1) }, uSkyOn: { value: 1 }, uYr: { value: 9999 }, uOld: { value: 0 }, uFut: { value: 0 }, uGn0: { value: null }, uGn1: { value: null }, uGb0: { value: v3(0, 0, 1) }, uGb1: { value: v3(0, 0, 1) }, uPool: { value: 0 }, uSwim: { value: new THREE.Vector2() }, uShut: { value: [v3(11574, 18321, 29), v3(-2460, 2252, 27), v3(-2307, -4068, 67)] }, // Haffen and Tony Dapolito, closed in 2026, and Red Hook, which opened late
  uReach: { value: 0 }, uWin: { value: 1 }, uDay: { value: 172 },
  uPh: { value: YEAR_OF.map(k => new THREE.Vector4(k[0], k[1], k[2] || -99, k[3] || -90)) }, uFc: { value: YEAR_OF.map(k => hex(k[4])) }, uBc: { value: YEAR_OF.map(k => hex(k[5])) },
  uSeaAmp: { value: 1 }, uBlow: { value: new THREE.Vector2(.07, .03) }, uTide: { value: 0 }, uShed: { value: 1 }, uRain: { value: 0 }, uSnow: { value: 0 }, ...wetUniforms(),
  uCourt: { value: courtLight }, uCourtOn: { value: 0 }, uCam: { value: v3() }, uSunDir: { value: v3(0, 0, 1) }, uSunCol: { value: v3() }, uSky: { value: v3() }, uGnd: { value: v3() }, uBg: { value: v3() }, uFog: { value: 0 }, uMode: { value: 0 }, uPx: { value: 1 }, uSel: { value: -9 }, uNight: { value: 0 }, uDusk: { value: 0 }, uClk: { value: 12 }, uChr: { value: 0 }, uEsb: { value: new THREE.Vector4() }, uEsbC: { value: [0, 1, 2, 3].map(() => v3(1, 1, 1)) }, uSeed: { value: 0 }, uHome: { value: new THREE.Vector4() }, uWork: { value: new THREE.Vector4() }, uGlow: { value: null },
  uMask: { value: null }, uSh0: { value: null }, uSh1: { value: null }, uSM0: { value: new THREE.Matrix4() }, uSM1: { value: new THREE.Matrix4() }, uSI: { value: new THREE.Vector4(1, 1, Q.sh, Q.sh) },
  uBld: { value: hex(P.building) }, uDeckC: { value: hex('#b3b6b6') }, uMatC: { value: MATC.map(hex) }, uWall: { value: [...WALLS, ...Array(60 - WALLS.length).fill('#cccccc')].map(hex) }, uEv: { value: EV.map(hex) }, uUses: { value: useColors.map(hex) }, uFloors: { value: 0 }, uPav: { value: v3(.87, .49, 0) }, uWay: { value: frameTexture() }, uWayC: { value: new THREE.Vector4(0, 0, 0, 0) }, uShal: { value: hex(P.shallow) }, uDeep: { value: hex(P.deep) }, uDepthK: { value: P.depth },
  uRoofs: {value:null}, uAerial: {value:new THREE.Vector4(0,0,0,0)}, uRoofMap: {value:new THREE.Vector4()},
  uPic: { value: null }, uRect: { value: new THREE.Vector4(0, 0, 1, 1) }, ...seaUniforms(), uLeaves: { value: foliageTexture() }, uSpray: { value: sprayTexture() }, uAll: { value: null }, uC0: { value: null }, uC1: { value: null }, uC2: { value: null }, uCB0: { value: new THREE.Vector4(0, 0, 1, 0) }, uCB1: { value: new THREE.Vector4(0, 0, 1, 0) }, uCB2: { value: new THREE.Vector4(0, 0, 1, 0) }, uPtW: { value: 0 }
};
const L = () => ({ uLift: { value: 0 }, uCut: { value: new THREE.Vector2(-9, 0) }, uTab: { value: null }, uS: { value: .02 }, uDeck: { value: 0 }, uBlock: { value: new THREE.Vector2() }, uFade: { value: 1 }, uPickTile: { value: 0 }, uPickWhat: Lw, uImg: { value: null }, uImgB: { value: v3() }, uHas: { value: 0 } });
const Lw = { value: 0 };
const mat = (vs, fs, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...L() }, ...o });
const sh = { side: THREE.DoubleSide, colorWrite: false };
// New Jersey's buildings are scenery with no records behind them, so every view that colors buildings by a record leaves them gray
function nj(m) { const g = n => ({ value: Array.from({ length: n }, () => hex('#7d7c78')) }); m.uniforms = Object.assign({}, m.uniforms, { uBk: { value: 0 }, uEv: g(9), uUses: g(7), uFl: { value: BLOCKS.map((c, i) => hex(i < 7 ? '#b9b2a3' : c)) } }); return m; }
const kinds = {
  tower: { color: mat(S.solidVS(false), S.towerFS) },
  near: { color: mat(S.solidVS(false), S.solidFS(false)), depth: mat(S.solidVS(false), S.depthFS, sh), pick: mat(S.solidVS(false), S.pickFS), tv: mat(S.solidVS(false), S.tvFS) },
  far: { color: mat(S.solidVS(true), S.solidFS(true)), depth: mat(S.solidVS(true), S.depthFadeFS, sh), pick: mat(S.solidVS(true), S.pickFS) },
  box: { color: mat(S.boxVS, S.solidFS(true)), depth: mat(S.boxVS, S.depthFadeFS, sh), pick: mat(S.boxVS, S.pickFS) },
  land: { color: mat(S.terrainVS, S.terrainFS(false)), pick: mat(S.terrainVS, S.pickFS) },
  farland: { color: mat(S.terrainVS, S.terrainFS(true), { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), pick: mat(S.terrainVS, S.pickFS) },
  tree: { color: mat(S.treeVS(false), S.treeFS(false)), depth: mat(S.treeVS(false), S.leafDepth, sh), pick: mat(S.treeVS(false), S.leafPick) },
  spray: { color: mat(S.treeVS(false,false,true), S.treeFS(false,false,true), { side: THREE.DoubleSide }), depth: mat(S.treeVS(false,false,true), S.sprayDepth, sh), pick: mat(S.treeVS(false,false,true), S.sprayPick, { side: THREE.DoubleSide }) },
  // blended over the finished ground. The alpha there is a code for the later passes, so it stays
  twigs: { color: mat(S.twigVS, S.twigFS, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }) },
  grove: { color: mat(S.treeVS(false,true), S.treeFS(false,true)), depth: mat(S.treeVS(false,true), S.depthFS, sh), pick: mat(S.treeVS(false,true), S.pickFS) },
  bush: { color: mat(S.treeVS(false,true), S.treeFS(false)), depth: mat(S.treeVS(false,true), S.depthFS, sh), pick: mat(S.treeVS(false,true), S.pickFS) },
  pit: { color: mat(S.pitVS, S.pitFS, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }) },
  trunk: { color: mat(S.treeVS(true), S.treeFS(true)), depth: mat(S.treeVS(true), S.depthFS, sh), pick: mat(S.treeVS(true), S.trunkPick) },
  place: { color: mat(S.placeVS, S.placeFS, { side: THREE.DoubleSide }), depth: mat(S.placeVS, S.depthFS, sh) },
  fix: { color: mat(S.fixVS, S.solidFS(false)), depth: mat(S.fixVS, S.depthFS, sh) },
  fence: { color: mat(Y.fenceVS, Y.fenceFS, { side: THREE.DoubleSide }), depth: mat(Y.fenceVS, Y.fenceDepth, sh) }, escape: { color: mat(Y.escapeVS, Y.escapeFS, { side: THREE.DoubleSide }), depth: mat(Y.escapeVS, Y.escapeDepth, sh) },
  unit: { color: mat(FR.unitVS, FR.unitFS, { side: THREE.DoubleSide }), depth: mat(FR.unitVS, S.depthFS, sh) },
  stoop: { color: mat(FR.stoopVS, FR.stoopFS, { side: THREE.DoubleSide }), depth: mat(FR.stoopVS, FR.stoopDepth, sh) },
  door: { color: mat(FR.doorVS, FR.doorFS, { side: THREE.DoubleSide }), depth: mat(FR.doorVS, S.depthFS, sh) }, cornice: { color: mat(FR.corniceVS, FR.corniceFS, { side: THREE.DoubleSide }), depth: mat(FR.corniceVS, S.depthFS, sh) },
  span: { color: mat(S.spanVS, S.spanFS, { side: THREE.DoubleSide }), depth: mat(S.spanVS, S.depthFS, sh), pick: mat(S.spanVS, S.pickFS) },
  bar: { color: mat(S.barVS, S.spanFS), depth: mat(S.barVS, S.depthFS, sh), pick: mat(S.barVS, S.pickFS) },
  pts: { color: mat(S.ptVS, S.ptFS), depth: mat(S.ptVS, S.depthFS, sh), pick: mat(S.ptVS, S.pickFS) },
  tank: { color: mat(S.tankVS, S.solidFS(false)), depth: mat(S.tankVS, S.depthFS, sh), pick: mat(S.tankVS, S.pickFS) },
  njland: { color: mat(S.njVS, S.njFS) }, nj: { color: nj(mat(S.solidVS(true), S.solidFS(true))), depth: mat(S.solidVS(true), S.depthFadeFS, sh) }, njbox: { color: nj(mat(S.boxVS, S.solidFS(true))), depth: mat(S.boxVS, S.depthFadeFS, sh) },
  edge: { color: mat(S.edgeVS, S.edgeFS, { side: THREE.DoubleSide }) }, apron: { color: mat(S.apronVS, S.apronFS) },
  shop: { color: mat(F.frontVS, F.frontFS, { side: THREE.DoubleSide }), depth: mat(F.frontVS, S.depthFS, sh), pick: mat(F.frontVS, S.pickFS, { side: THREE.DoubleSide }) },
  glow: { color: mat(F.glowVS, F.glowFS, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }) },
  sign: { color: mat(F.signVS, F.signFS, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }) }
};
kinds.door.color.uniforms.uDigits = {value:FR.digits()};
// The dithered fade needs "discard", which stops the graphics chip from skipping hidden surfaces. Once every tile has faded in, plain versions are used.
let fadeOn = true; const FADES = ['if(ign(gl_FragCoord.xy)<vFade) discard;', 'if(ign(gl_FragCoord.xy)>=uFade) discard;', 'if(vFade>.5) discard;', 'if(ign(gl_FragCoord.xy)<m) discard;', S.OPENED];
for (const k in kinds) for (const p of ['color', 'depth']) { const a = kinds[k][p]; if (!a) continue; const f = FADES.reduce((t, d) => t.replace(d, ''), a.fragmentShader); if (f !== a.fragmentShader) kinds[k][p + '0'] = (k.startsWith('nj') && p === 'color' && k !== 'njland' ? nj : m => m)(mat(a.vertexShader, f, { side: a.side, colorWrite: a.colorWrite, polygonOffset: a.polygonOffset, polygonOffsetFactor: a.polygonOffsetFactor, polygonOffsetUnits: a.polygonOffsetUnits })); }
const scene = new THREE.Scene(); scene.matrixAutoUpdate = false; const objs = new Set();
function add(kind, geo, x, y, set, z0, z1, r, order = 0) {
  geo.boundingSphere = new THREE.Sphere(v3(0, 0, (z0 + z1) / 2), Math.hypot(r * Math.SQRT2, (z1 - z0) / 2));
  const m = kind === 'pts' ? new THREE.Points(geo, kinds[kind].color) : new THREE.Mesh(geo, kinds[kind].color); m.position.set(x - C0, y - C0, 0); m.updateMatrix(); m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.kind = kind; m.renderOrder = order;
  m.onBeforeRender = (a, b, c, g, mt) => { const u = mt.uniforms; if (u.uStart) u.uStart.value = only.offset(m); for (const k in set) { const v = set[k]; if (u[k].value && u[k].value.copy && v && v.isVector) u[k].value.copy(v); else u[k].value = v; } mt.uniformsNeedUpdate = true; };
  m.set = set; scene.add(m); objs.add(m); return m;
}
THREE.Vector2.prototype.isVector = THREE.Vector3.prototype.isVector = true;
const drop = m => { if (!m) return; scene.remove(m); objs.delete(m); const g = m.geometry; if (g.isInstancedBufferGeometry) { for (const k of ['position', 'normal', 'aCard', 'aK', 'aS', 'aQ']) g.deleteAttribute(k); g.setIndex(null); } if (g.index === G125 || g.index === G63) g.setIndex(null); g.dispose(); };
const visibleCity = new THREE.Frustum(), cityMatrix = new THREE.Matrix4();
function pass(p, grouped = false, view = null) {
  for (const m of objs) {
    if ((only.on && !only.visible(m)) || (m.fut && !newTrees)) { m.layers.mask = 0; continue; }
    // Test the main camera only. Picks, exports and shadow cameras have their own views.
    if (view && m.userData.worldBounds && !view.intersectsBox(m.userData.worldBounds)) {
      m.layers.mask = 0;
      continue;
    }
    // Beyond the end of the 1700–1750 m blend the fragment shader would
    // discard every building pixel. Keep decks, picking and shadows intact.
    if (grouped && (m.kind === 'box' || (m.kind === 'near' || m.kind === 'far') && !m.set.uDeck)) {
      const b = m.geometry.boundingSphere, e = cam.position;
      const dx = m.position.x-e.x, dy = m.position.y-e.y, dz = b.center.z-e.z;
      if (dx*dx+dy*dy+dz*dz > (b.radius+1750)**2) { m.layers.mask = 0; continue; }
    }
    const q = kinds[m.kind], k = q[p+'0'] && (m.kind === 'farland' ? m.clear : !fadeOn) ? q[p+'0'] : q[p];
    m.layers.mask = k ? 1 : 0;
    if (k && m.userData.glass && p==='color' && !only.on && U.uMode.value<.5) {
      const pair=m.userData.glass, cut=U.uFut.value>.5 && cuts(m);
      pair[0]=cut?cutMat(m.kind,p):k;
      pair[1]=cut?cutMat('tower',p):fadeOn?kinds.tower.color:kinds.tower.color0;
      m.material=pair;
    } else if (k) m.material = only.on ? only.style(m, k) : U.uFut.value > .5 && cuts(m) ? cutMat(m.kind, p) : k;
  }
}
const attr = (a, n, norm = false) => new THREE.BufferAttribute(a, n, norm), iattr = (a, n) => new THREE.InstancedBufferAttribute(a, n);
// ---------- what the 20-year view changes in the city itself: buildings that would be replaced, older trees, roofs
const CUTS = new Set(['near', 'far', 'box', 'tank', 'shop', 'sign', 'unit', 'stoop', 'door', 'cornice', 'escape']), cutMats = {};
function cuts(m) { if (!CUTS.has(m.kind) || m.set.uDeck) return false; if (m.cutAt === ahead.spots) return m.cut; m.cutAt = ahead.spots; const b = m.geometry.boundingSphere, r = Math.min(b.radius, m.kind === 'far' || m.kind === 'box' ? 1100 : 420); return m.cut = ahead.spots.some(p => Math.abs(p[0] - m.position.x) < r && Math.abs(p[1] - m.position.y) < r); }
function cutMat(kind, p) { return cutMats[kind + p] ||= (a => { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: a.vertexShader, fragmentShader: S.goneFS(a.fragmentShader, kind), uniforms: a.uniforms, side: a.side, colorWrite: a.colorWrite, transparent: a.transparent, depthWrite: a.depthWrite }); for (const k of ['blending', 'blendSrc', 'blendDst', 'blendSrcAlpha', 'blendDstAlpha']) m[k] = a[k]; return m; })(kinds[kind][p]); }
let goneRT = null, goneM = null, aheadKey = '';
function goneMask() {
  if (!goneRT) { goneRT = [0, 1].map(() => new THREE.WebGLRenderTarget(small ? 1024 : 2048, small ? 1024 : 2048, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); goneM = new THREE.Group(); const M = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.goneMaskVS, fragmentShader: S.goneMaskFS, side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { uAt: { value: v3() } } }); for (const g of ahead.gone) { const m = new THREE.Mesh(g, M); m.frustumCulled = false; goneM.add(m); } goneM.at = M.uniforms.uAt.value; goneM.touch = () => { M.uniformsNeedUpdate = true; }; U.uGn0.value = goneRT[0].texture; U.uGn1.value = goneRT[1].texture; }
  goneM.children.forEach((m, i) => { m.visible = ahead.lv[i]; });
  const f = focus(), h = st.walk ? 500 : clamp(st.d * .7, 250, 1500); [h, h * 6].forEach((H, i) => { const a = [U.uGb0, U.uGb1][i].value.set(f.x - C0, f.y - C0, H); goneM.at.copy(a); goneM.touch(); R.setRenderTarget(goneRT[i]); R.setClearColor(0, 0); R.clear(); R.render(goneM, gCam); });
}
// is the city itself drawn as it might be, rather than as it is
const aheadCity = () => !only.on && !!ahead?.on && ahead.ready && U.uYr.value > 2500 && !mv.xOn && mv.x < .5 && !data() && !film?.on, setFut = on => { const f = on && aheadCity(); U.uFut.value = f && ahead.show.towers && ahead.lv[0] + ahead.lv[1] + ahead.lv[2] ? 1 : 0; U.uOld.value = f && ahead.live('aging') ? 1 : 0; newTrees = f && ahead.planted(); };
let newTrees = false;
// trees in the street spaces the city lists as empty, made one map square at a time as squares come near
function plant(t) { t.tree2 = 1; const L = ahead.data2.trees[t.k]; if (!L) return; const n = L.length / 2, p = new Float32Array(n * 4), q = new Uint8Array(n * 4); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const x = t.i * 500 + L[i * 2] / 2, y = t.j * 500 + L[i * 2 + 1] / 2, z = groundZ(x, y), r = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1, h = 5.6 + 2.6 * r; p.set([x - t.x, y - t.y, z, h], i * 4); q.set([24 + 9 * r, 1 | (1 + Math.floor(r * 977) % 6) << 3, 8, Math.floor(r * 255)], i * 4); lo = Math.min(lo, z); hi = Math.max(hi, z); }
  t.tree2 = treeBatch({ p, q }, (kind, mesh, attrs, c) => { const s = { uFade: t.fade, uS: .02, uDeck: 0, uPickTile: 0 }, m = add(kind, inst(mesh, attrs, c), t.x, t.y, s, lo - 2, hi + 16, 262); m.fut = true; t.set.push(s); t.m.push(m); return m; }, trees, small || touch); }
function geom(o) { const g = new THREE.BufferGeometry(); g.setAttribute('aPos', attr(o.pos, 4)); g.setAttribute('aNrm', attr(o.nrm, 4)); if (o.wal) g.setAttribute('aWal', attr(o.wal, 2)); if (o.tb) g.setAttribute('aTB', attr(o.tb, 2)); if (o.idx) g.setIndex(attr(o.idx, 1)); return g; }
const tabTex = (d, h) => { const t = new THREE.DataTexture(d, 512, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
const gridIdx = n => { const a = new Uint32Array(n * n * 6), w = n + 1; let k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * w + i; a[k++] = q; a[k++] = q + 1; a[k++] = q + w + 1; a[k++] = q; a[k++] = q + w + 1; a[k++] = q + w; } return attr(a, 1); };
const G125 = gridIdx(125), G32 = gridIdx(32), G63 = (() => { const c = [...Array(63).keys()].map(i => i * 2).concat(125), a = []; for (let j = 0; j < 63; j++) for (let i = 0; i < 63; i++) { const p = c[j] * 126 + c[i], q = c[j] * 126 + c[i + 1], r = c[j + 1] * 126 + c[i], s = c[j + 1] * 126 + c[i + 1]; a.push(p, q, s, p, s, r); } return attr(new Uint16Array(a), 1); })();
const boxGeo = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0, .5); const i = [...g.index.array].filter((_, q) => !(q >= 30)); return { p: g.attributes.position, n: g.attributes.normal, i: attr(new Uint16Array(i), 1) }; })();
// BoxGeometry side order: +x -x +y -y +z -z; the last (underside) is dropped
const [CR,TK] = canopy();
const trees = {close:canopy(true)[0], mid:CR, soft:crown(2), stick:stick(), far:crown(1), wood:TK, pit:pit(), ...spray(small || touch ? 52 : 74)};
function inst(base, attrs, n) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', base.p); g.setAttribute('normal', base.n); if (base.c) g.setAttribute('aCard', base.c); if (base.i) g.setIndex(base.i); for (const k in attrs) g.setAttribute(k, attrs[k]); g.instanceCount = n; return g; }

// ---------- tile mask: which 500 m tiles are drawn in full
const maskA = new Uint8Array(96 * 96), maskT = new THREE.DataTexture(maskA, 96, 96, THREE.RedFormat, THREE.UnsignedByteType); maskT.needsUpdate = true; U.uMask.value = maskT;

// ---------- camera state. x, y in model metres; az = compass bearing we look along; tilt = degrees below the horizon
const cam = new THREE.PerspectiveCamera(36, 1, 1, 1e5); cam.up.set(0, 0, 1); cam.matrixAutoUpdate = true;
const st = { x: 21800, y: 24300, z: 0, d: 5200, az: 20, tilt: 34, walk: false, ex: 0, ey: 0, look: 0, mode: 0, day: 264, min: 930, rate: 1, now: true, fol: null };
const dome = heavens({ R, U, cam }), sky = weather({ R, U, cam, small: small || touch });
let dirty = true, W_ = 1, H_ = 1, dpr = 1; const poke = () => { dirty = true; };
const roofs = rooftops(U,poke,$('#roofPhoto'));
$('#roofPhoto').onchange = () => { poke(); hashSoon(); };
const near = new Map(), blocks = new Map(), have = new Set(man.tiles);

// ground height anywhere: full tile if loaded, else the coarse block grid
function groundZ(x, y) {
  const t = near.get((x / 500 | 0) + '-' + (y / 500 | 0)); let A, n, c, ox, oy;
  if (t && t.dem) { A = t.dem; n = 126; c = 4; ox = t.i * 500; oy = t.j * 500; } else { const b = blocks.get(Math.floor(x / 2000) + '_' + Math.floor(y / 2000)); if (!b || !b.dem) return 0; A = b.dem; n = 33; c = 62.5; ox = b.i * 2000; oy = b.j * 2000; }
  const u = clamp((x - ox) / c, 0, n - 1.001), v = clamp((y - oy) / c, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (A[k] * (1 - a) * (1 - b) + A[k + 1] * a * (1 - b) + A[k + n] * (1 - a) * b + A[k + n + 1] * a * b) / 20;
}
function applyCam() {
  const a = st.az * RAD;
  if (st.walk) { const z = st.bus?.z ?? st.pz ?? groundZ(st.ex, st.ey) + (st.bike ? 1.54 : 1.68), p = st.look * RAD; st.wz = st.wz === undefined || st.bus ? z : mix(st.wz, z, .35); if (Math.abs(st.wz - z) > .02) poke(); cam.fov = W_ < H_ ? 72 : 58; cam.position.set(st.ex - C0, st.ey - C0, st.wz); cam.up.set(0, 0, 1); cam.lookAt(cam.position.x + Math.sin(a) * Math.cos(p), cam.position.y + Math.cos(a) * Math.cos(p), st.wz + Math.sin(p)); if(st.bike) cam.rotateZ(bike.bank); cam.near = st.pz == null ? .25 : .5; cam.far = st.pz == null ? 14000 : 60000; }
  else { const t = clamp(st.tilt, 3, 89.9) * RAD; cam.fov = W_ < H_ ? 46 : 34;
    if (only.on && W_<H_ && st.d>60000) {
      const fit = 2*Math.atan(26000*H_/(92000*W_))/RAD;
      cam.fov = mix(46,clamp(fit,46,84),clamp((st.d-60000)/32000,0,1));
    }
    cam.position.set(st.x - C0 - Math.sin(a) * Math.cos(t) * st.d, st.y - C0 - Math.cos(a) * Math.cos(t) * st.d, st.z + Math.sin(t) * st.d); if (st.tilt > 89) cam.up.set(Math.sin(a), Math.cos(a), 0); else cam.up.set(0, 0, 1); cam.lookAt(st.x - C0, st.y - C0, st.z); const h = cam.position.z; cam.near = clamp(Math.min(st.d * .08, h * .35), .6, 900); cam.far = clamp(st.d * 6 + 22000, 9000, 160000); }
  cam.aspect = W_ / H_; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); U.uPx.value = H_ / (2 * Math.tan(cam.fov * RAD / 2));
}
const focus = () => st.walk ? { x: st.ex, y: st.ey, d: st.pz == null ? 60 : clamp((st.pz - groundZ(st.ex, st.ey)) * 3, 60, 1100) } : { x: st.x, y: st.y, d: st.d };

// ---------- sun
let spires_;
// Swimming pools are filled June 27 to Sept. 13, the city's dates in 2026. The one in Central Park is a rink from mid-November to March 8, last winter's dates, and a lawn in between.
const season = d => d >= 178 && d <= 256 ? 1 : d >= 319 || d <= 67 ? 2 : 3;
const dow = k => new Date(YEAR, 0, st.day + k).getDay();
function sun(minutes = st.min, day = st.day) { // low-precision solar position for City Hall
  const lat = 40.7128 * RAD, lon = -74.006, h = minutes / 60 - utcOffset(YEAR, day, minutes), n = day - 1 + h / 24, g = 2 * Math.PI / daysIn(YEAR) * n, dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g), eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const ha = ((h * 60 + eq + 4 * lon) / 4 - 180) * RAD, alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)), az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha)); return { alt, az };
}
const curve = (T, h) => { for (let i = 1; i < T.length; i++) if (h <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (h - a) / (b - a); } return T[T.length - 1][1]; };
// share of people asleep, by hour: American Time Use Survey, 2015-19, table A-3. The rest are working assumptions; the method page says so.
const ASLEEP = [[12, .05], [18.5, .027], [19.5, .031], [20.5, .061], [21.5, .172], [22.5, .421], [23.5, .692], [24.5, .851], [25.5, .916], [26.5, .942], [27.5, .95], [28.5, .91], [29.5, .843], [30.5, .65], [31.5, .418], [32.5, .243], [33.5, .136], [34.5, .073], [36, .05]],
  HOME = [[12, .3], [15, .36], [16, .43], [17, .53], [18, .65], [19, .76], [20, .84], [21, .9], [22, .95], [24, 1], [29, 1], [30, .97], [31, .87], [32, .67], [33, .5], [36, .3]], OFFICE = [[12, .9], [16, .92], [17, .86], [18, .63], [19, .43], [20, .31], [21, .23], [22, .17], [24, .09], [27, .06], [29, .08], [30, .16], [31, .42], [32, .72], [33, .9], [36, .9]],
  TV = [[12, .07], [17, .08], [19, .13], [20.5, .18], [22.5, .2], [24, .18], [26, .14], [30, .07], [36, .07]], // of lit rooms at home, the share with a television on: assumed
  STORE = [[12, .92], [19, .9], [20, .76], [21, .54], [22, .36], [24, .17], [27, .1], [30, .16], [32, .45], [34, .88], [36, .92]], PUBLIC = [[12, .7], [16, .5], [18, .3], [20, .2], [22, .1], [24, .06], [29, .06], [30, .15], [32, .55], [36, .7]];
// direct sunlight by its height in degrees: through more air it is redder and weaker
const SUNLIGHT = al => { const T = [[0, 1.00, .36, .10], [4, 1.18, .58, .24], [9, 1.34, .82, .46], [16, 1.42, 1.00, .68], [28, 1.42, 1.12, .88], [45, 1.40, 1.19, 1.00], [74, 1.38, 1.21, 1.05]]; let i = 1; while (i < T.length - 1 && al > T[i][0]) i++; const a = T[i - 1], b = T[i], k = clamp((al - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3].map(j => mix(a[j], b[j], k)); };
function light() {
  const s = sun(); st.sun = s; dome.light(s, julian(YEAR, st.day, st.min, utcOffset(YEAR, st.day, st.min))); U.uSkyOn.value = st.mode ? 0 : 1; U.uDay.value = st.day; { const S = season(st.day); U.uSwim.value.set(S === 1 ? 1 : 0, S); U.uShut.value[2].z = st.day < 199 ? 67 : 0; } if (shop.clock(st.min, dow(0))) { refreshShops(); poke(); } const al = s.alt / RAD, a = Math.max(s.alt, 2.5 * RAD), up = Math.pow(clamp((al + .8) / 8, 0, 1), .6), w = clamp(al / 28, 0, 1), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, nt = 1 - sm(-8, 3, al), h = st.min / 60, hh = h < 12 ? h + 24 : h, wk = [0, 6].includes(dow(h < 12 && h > 4 ? 0 : h < 12 ? -1 : 0));
  U.uNight.value = nt; U.uDusk.value = clamp((4 - al) / 10, 0, 1); U.uClk.value = hh; U.uSeed.value = h < 12 ? st.day - 1 : st.day; spires_?.set(new Date(Date.UTC(YEAR, 0, U.uSeed.value)).toISOString().slice(0, 10), hh, al); U.uHome.value.set(1 - curve(ASLEEP, hh), curve(HOME, hh), curve(TV, hh), .035); U.uWork.value.set(curve(OFFICE, hh) * (wk ? .22 : 1), curve(STORE, hh), .5, curve(PUBLIC, hh) * (wk ? .3 : 1));
  U.uSunDir.value.set(Math.sin(s.az) * Math.cos(a), Math.cos(s.az) * Math.cos(a), Math.sin(a)); U.uSunCol.value.set(1.02, mix(.68, .97, w), mix(.42, .88, w)).multiplyScalar(up * mix(.75, 1.0, w)); const fair = data() ? 0 : sky.w.sun; if (fair) { const t = SUNLIGHT(al), q = U.uSunCol.value; q.set(...['x', 'y', 'z'].map((f, i) => mix(q[f], t[i] * up, fair))); } const n = mix(.42, 1, up), k = data() ? 0 : nt;
  U.uSky.value.set(mix(.39 * n, .036, k), mix(.455 * n, .051, k), mix(.56 * n, .093, k)); if (fair) { const g = fair * (1 - nt); U.uSky.value.set(U.uSky.value.x * (1 - .20 * g), U.uSky.value.y * (1 - .21 * g), U.uSky.value.z * (1 - .25 * g)); } U.uGnd.value.set(mix(.15 * n, .012, k), mix(.15 * n, .013, k), mix(.155 * n, .019, k)); sky.light(data()); if (al > -2.2 || st.lit !== 0) shDirty = [2, 2]; st.lit = al > -2.2 ? 1 : 0; st.lm = st.min; st.ld = st.day;
}
// ---------- shadows: two maps, one tight to the view and one wide
const shRT = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(Q.sh, Q.sh, { depthTexture: new THREE.DepthTexture(Q.sh, Q.sh, THREE.UnsignedIntType), generateMipmaps: false }); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t; });
U.uSh0.value = shRT[0].depthTexture; U.uSh1.value = shRT[1].depthTexture;
const shCam = [0, 1].map(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10)), shAt = [{ h: 0, x: 0, y: 0 }, { h: 0, x: 0, y: 0 }]; let shDirty = [1, 1];
const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
function shadows() { if (st.lit === 0 && shAt[1].h) return;
  const f = focus(), hs = st.walk ? st.pz == null ? [70, 700] : [clamp(f.d * .5, 70, 300), clamp(f.d * 5, 700, 4000)] : [clamp(st.d * .42, 60, 2600), clamp(st.d * 1.9, 500, 25000)];
  for (let i = 0; i < 2; i++) {
    const h = hs[i], a = shAt[i]; let fx = f.x, fy = f.y; if (!i && st.walk) { fx += Math.sin(st.az * RAD) * 45; fy += Math.cos(st.az * RAD) * 45; } if (!shDirty[i] && h < a.h * 1.001 && h > a.h * .62 && Math.hypot(fx - a.x, fy - a.y) < a.h * .17) continue;
    // while the map is still arriving, redraw at most about once a second
    if (shDirty[i] === 1 && a.h && h < a.h * 1.001 && h > a.h * .62 && Math.hypot(fx - a.x, fy - a.y) < a.h * .17 && performance.now() - a.t < 900) { clearTimeout(a.w); a.w = setTimeout(poke, 920); continue; } a.t = performance.now();
    const H = h * 1.25; a.h = H; a.x = fx; a.y = fy; shDirty[i] = 0; const c = shCam[i], d = U.uSunDir.value, z = groundZ(fx, fy), D = H * 1.5 + 900, k = Math.min(D, 700 / Math.max(d.z, .05) + H * 1.5);
    c.left = c.bottom = -H; c.right = c.top = H; c.near = 1; c.far = k * 2; c.position.set(fx - C0 + d.x * k, fy - C0 + d.y * k, z + d.z * k); c.up.set(0, 0, 1); c.lookAt(fx - C0, fy - C0, z); c.updateMatrixWorld();
    // hold still on the texel grid so edges don't shimmer as the view moves
    const tx = 2 * H / Q.sh, o = v3(0, 0, 0).applyMatrix4(c.matrixWorldInverse), e = c.matrixWorld.elements, sx = Math.round(o.x / tx) * tx - o.x, sy = Math.round(o.y / tx) * tx - o.y; c.position.x -= e[0] * sx + e[4] * sy; c.position.y -= e[1] * sx + e[5] * sy; c.position.z -= e[2] * sx + e[6] * sy; c.updateMatrixWorld(); c.updateProjectionMatrix();
    (i ? U.uSM1 : U.uSM0).value.multiplyMatrices(BIAS, c.projectionMatrix).multiply(c.matrixWorldInverse); if (i) U.uSI.value.y = tx; else U.uSI.value.x = tx;
    pass('depth'); U.uPtW.value = 1.1 / tx; lodBoxes(i ? .6 : 1); R.setRenderTarget(shRT[i]); R.clear(); R.render(scene, c); if (U.uFut.value > .5) ahead.cast(c); U.uPtW.value = 0; stats.sh++;
  }
}
// ---------- ground paint: vector polygons drawn from above into three nested images around the view
const gScene = new THREE.Scene(), gCam = new THREE.Camera(), gMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.groundVS, fragmentShader: S.groundFS, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uView: { value: v3() }, uOff: { value: new THREE.Vector2() }, uPal: { value: [...Array(29)].map((_, i) => hex(P.ground[i === 28 ? 27 : i])) } } });
const cMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.coverVS, fragmentShader: S.coverFS, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uView: gMat.uniforms.uView, uOff: { value: new THREE.Vector2() }, uMpp: { value: 1 }, uCls: { value: null }, uCol: { value: null }, uSoil: { value: 0 }, uCov: { value: P.cover.map(hex) } } });
gMat.transparent = true; // drawn in the order given, with the land cover between parks and streets
const covRGB = P.cover.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))); covRGB[8] = covRGB[2];
function coverTex(o) { // the classes themselves, and half-size color pictures for distant views: everything, then just the bare soil on courts and fields
  const c = new THREE.DataTexture(o, 500, 500, THREE.RedFormat, THREE.UnsignedByteType); c.unpackAlignment = 1; c.needsUpdate = true; return [c, coverFar(o, 0), ...(o.includes(8) ? [coverFar(o, 8)] : [])];
}
function coverFar(o, only) {
  const p = new Uint8Array(250 * 250 * 4);
  for (let y = 0; y < 250; y++) for (let x = 0; x < 250; x++) { const k = y * 1000 + x * 2, q = (y * 250 + x) * 4; for (const e of [o[k], o[k + 1], o[k + 500], o[k + 501]]) if (only ? e === only : e) { const r = covRGB[e]; p[q] += r[0] >> 2; p[q + 1] += r[1] >> 2; p[q + 2] += r[2] >> 2; p[q + 3] += 63; } if (p[q + 3] === 252) p[q + 3] = 255; }
  const m = new THREE.DataTexture(p, 250, 250, THREE.RGBAFormat, THREE.UnsignedByteType); m.minFilter = THREE.LinearMipmapLinearFilter; m.magFilter = THREE.LinearFilter; m.generateMipmaps = true; m.anisotropy = 4; m.needsUpdate = true; return m;
}
const clipRT = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(Q.clip, Q.clip, { samples: 4, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }));
[U.uC0, U.uC1, U.uC2].forEach((u, i) => { u.value = clipRT[i].texture; }); const clipAt = [0, 1, 2].map(() => ({ h: 0, x: 0, y: 0, dirty: 1 }));
function clips() {
  const f = focus(), s = st.walk ? 48 : clamp(st.d * .36, 48, 420), hs = [s, s * 4.4, Math.min(Q.near + 700, s * 22)]; if (!near.size) return;
  for (let i = 0; i < 3; i++) {
    const h = hs[i], a = clipAt[i]; if (!a.dirty && h < a.h * 1.001 && h > a.h * .7 && Math.hypot(f.x - a.x, f.y - a.y) < a.h * .16) continue; const H = h * 1.2; a.h = H; a.x = f.x; a.y = f.y; a.dirty = 0; gMat.uniforms.uView.value.set(f.x, f.y, H); cMat.uniforms.uMpp.value = 2 * H / Q.clip; [U.uCB0, U.uCB1, U.uCB2][i].value.set(f.x - C0, f.y - C0, H, 0);
    for (const m of gScene.children) m.visible = Math.abs(m.cx - f.x) < H + 260 && Math.abs(m.cy - f.y) < H + 260; R.setRenderTarget(clipRT[i]); R.setClearColor(0, 0); R.clear(); R.render(gScene, gCam);
  }
}
// ---------- near tiles
const want = []; let loading = 0;
const SHUT = new THREE.Vector2(-9, 0);
// the Unisphere, built by bake/unisphere.py
async function globe() {
  const r = await fetch('globe.bin'); if (!r.ok) throw Error('globe'); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), [n, m] = new Uint32Array(b, 0, 2);
  return geom({ pos: new Int16Array(b, 8, n * 4), nrm: new Int8Array(b, 8 + n * 8, n * 4), wal: new Int16Array(n * 2), idx: new Uint16Array(b, 8 + n * 12, m) });
}
async function loadTile(k) {
  const [i, j] = k.split('-').map(Number), t = { k, i, j, x: i * 500 + 250, y: j * 500 + 250, m: [], state: 0, fade: 0, used: performance.now() }; near.set(k, t); loading++;
  try {
    const r = await work({ t: 'near', url: `t/${k}.bin` }); if (near.get(k) !== t) return; const cx = t.x, cy = t.y, base = { uFade: 0, uS: .02, uDeck: 0, uPickTile: i * 96 + j }; t.set = []; const A = (kind, g, set, z0, z1, r_) => { const s = { ...base, ...set }; t.set.push(s); const m = add(kind, g, cx, cy, s, z0, z1, r_ || 262); t.m.push(m); return m; };
    t.dem = r.dem; t.info = r.info; t.hi = r.hi; const lo = (r.t ? r.t.lo : 0) - 4;
    if (r.b) {
      if(k==='47-17'||k==='47-18')rebuildRide(t,r);
      const b=r.b, split=FR.facadeTable(b.tab,r.info) ? FR.towerGroups(b) : b.idx.length;
      t.tab = tabTex(b.tab,b.tabh);
      t.b = A('near', geom(b), { uTab: t.tab, uSel: -9, uCut: SHUT }, lo, r.hi, 330);
      t.b.userData.only=k;
      if(split<b.idx.length){
        const g=t.b.geometry;
        g.addGroup(0,split,0); g.addGroup(split,b.idx.length-split,1);
        t.b.userData.glass=[null,null];
      }
    }
    if (r.t) { const g = geom(r.t); if (!r.t.idx) g.setIndex(G125); const m = A('land', g, {}, lo, r.t.hi + 1); if (!r.t.idx) t.land = m; }
    if (r.s) A('near', geom(r.s), { uDeck: 1, uTab: null, uSel: -9, uCut: SHUT }, lo, r.hi);
    if (k === '70-56') { const g = await globe().catch(() => null); if (near.get(k) !== t) return; if (g) { r.hi = t.hi = Math.max(r.hi, 53); A('near', g, { uDeck: 1, uTab: null, uSel: -9, uCut: SHUT }, lo, r.hi); } }
    if (r.tr) t.trp = r.tr, t.tree=treeBatch(r.tr,(kind,mesh,attrs,n)=>
      A(kind,inst(mesh,attrs,n),{},lo,r.hi),trees,small||touch);
    if (r.p && r.p.length) { const n = r.p.length / 4, k3 = new Float32Array(n); if (r.pr) k3.set(r.pr); t.fix = A('fix', inst(boxGeo, { aA: iattr(r.p, 4), aR: iattr(k3, 1) }, n), {}, lo, r.hi); }
    if (r.g) { const g = new THREE.BufferGeometry(); g.setAttribute('aPos', attr(r.g.pos, 2)); g.setAttribute('aCls', attr(r.g.cls, 4)); g.setIndex(attr(r.g.idx, 1)); t.g = []; const paint = (g, M, o, f) => { const m = new THREE.Mesh(g, M); m.frustumCulled = false; m.renderOrder = o; m.cx = cx; m.cy = cy; m.onBeforeRender = () => { M.uniforms.uOff.value.set(cx, cy); f?.(M.uniforms); M.uniformsNeedUpdate = true; }; gScene.add(m); t.g.push(m); };
      const part = (a, n) => { const q = new THREE.BufferGeometry(); q.setAttribute('aPos', g.attributes.aPos); q.setAttribute('aCls', g.attributes.aCls); q.setIndex(g.index); q.setDrawRange(a, n); return q; }; paint(part(0, r.g.na), gMat, 0);
      if (r.cov) { const [c, m, s] = t.cov = coverTex(r.cov); paint(part(0, 6), cMat, 1, u => { u.uCls.value = c; u.uCol.value = m; u.uSoil.value = 0; }); if (s) paint(part(0, 6), cMat, 3, u => { u.uCls.value = c; u.uCol.value = s; u.uSoil.value = 1; }); } paint(part(r.g.na, r.g.idx.length - r.g.na), gMat, 2); }
    t.state = 1; touched(t); if (pendBin) trySelectBin(); stats.tiles++;
  } catch (e) { near.delete(k); const count = (failedTiles.get(k) || 0) + 1;
    failedTiles.set(k, count);
    if (count === 3) notify('Some building details couldn’t load. Reload to retry.');
    console.warn(e); } finally { loading--; plan(); poke(); }
}
const failedTiles = new Map(); const stats = { sh: 0, tiles: 0, frames: 0 };
function touched(t) { coast.refresh(t.x,t.y); if (st.walk && st.pz == null && !st.bus && !st.go && occ(st.ex, st.ey)) { [st.ex, st.ey] = outdoors(st.ex, st.ey); hashSoon(); poke(); } for (const a of clipAt) if (Math.abs(t.x - a.x) < a.h + 260 && Math.abs(t.y - a.y) < a.h + 260) a.dirty = 1; shAt.forEach((a, i) => { if (Math.hypot(t.x - a.x, t.y - a.y) < a.h * 1.5 + 400) shDirty[i] = shDirty[i] || 1; }); }
// storefronts, for the tiles close enough to read them
async function shopTile(t) {
  t.shop = 1; try { const D = await work({ t: 'json', url: `shops/${t.k}.bin` }); if (near.get(t.k) !== t || !t.set) return; const ids = new Map(); t.info.bin.forEach((b, i) => { if (!ids.has(b)) ids.set(b, i); }); const T = shop.add(D, t, ids, st.min, dow(0)), z = D.z.map(v => v / 50), lo = Math.min(...z) - 1, hi = Math.max(...z) + 6, set = { uFade: t.fade, uSel: sel && sel.t === t ? sel.id : -9, uPickTile: t.i * 96 + t.j }; T.uni = set; t.set.push(set); t.shop = T; T.m = [];
    for (const k of ['front', 'glow', 'sign']) if (T[k]) { const m = add(k === 'front' ? 'shop' : k, T[k], t.x, t.y, k === 'front' ? set : { uFade: 1 }, lo, hi, 262); t.m.push(m); T.m.push(m); } shopSee(t); if(sel?.t===t) refreshShops(); touched(t); poke(); } catch { t.shop = (t.tries = (t.tries || 0) + 1) < 3 ? 0 : 2; }
}
function shopSee(t, d = 0) { const T = t.shop; if (!T?.m) return; const on = shopOn && !data() && U.uYr.value > 2500 && !film?.on, far = small ? .6 : 1; T.m.forEach(m => { m.visible = on && t.fade >= 1 && (m.kind === 'shop' ? d < 1300 * far : m.kind === 'sign' ? d < 620 * far : d < 950 * far && U.uDusk.value > .01); }); }
let shopOn = true;
// fences and fire escapes, for the tiles close enough to see them
const yard = Y.yards(); yard.ready.then(() => poke());
async function yardTile(t) {
  t.yard = 1; try { const T = await yard.load(t.k); if (near.get(t.k) !== t || !t.set) { T.fence?.dispose(); T.escape?.dispose(); return; } T.m = [];
    for (const k of ['fence', 'escape']) if (T[k]) { const m = add(k, T[k], t.x, t.y, { uFade: 1 }, T.lo, T.hi, 262); t.m.push(m); T.m.push(m); } t.yard = T; yardSee(t, 0); touched(t); poke(); } catch { t.yard = (t.yries = (t.yries || 0) + 1) < 3 ? 0 : 2; }
}
function yardSee(t, d = 0) { if (!t.yard?.m) return; const on = yard.on && U.uYr.value > 2500 && t.fade >= 1; for (const m of t.yard.m) m.visible = on && d < (m.kind === 'fence' ? 800 : 900) * (small ? .55 : 1); }
// front doors, stoops and cornices
const fronts = FR.fronts(); fronts.ready.then(() => poke());
async function frontTile(t) {
  t.front = 1;
  try {
    const T = await fronts.load(t.k);
    if (near.get(t.k)!==t || !t.set) return;
    T.m=[];
    const attach=(kind,g)=>{
      const m=add(kind,g,t.x,t.y,{uFade:1},T.lo,T.hi,262);
      t.m.push(m);
      T.m.push(m);
    };
    for (const g of T.doors) attach('door',g); if (T.stoops) attach('stoop',T.stoops);
    if (T.cornice) attach('cornice',T.cornice);
    t.front=T;
    frontSee(t);
    touched(t); poke();
  } catch { t.front=(t.ftries=(t.ftries||0)+1)<3?0:2; }
}
function frontSee(t,d=Math.hypot(cam.position.x+C0-t.x,cam.position.y+C0-t.y,st.walk?0:cam.position.z)) {
  const T=t.front;
  if(!T?.m) return;
  const on=fronts.on && st.mode===0 && U.uYr.value>2500 && t.fade>=1;
  const ex=cam.position.x+C0-t.x, ey=cam.position.y+C0-t.y;
  const units=on && t.b && d<510 && cam.position.z<210 &&
    Math.max(0,Math.abs(ex)-250)**2+Math.max(0,Math.abs(ey)-250)**2<150**2;
  if(units && !T.unitsBuilt) {
    T.unitsBuilt=true;
    for(const g of FR.windowUnits(t,small || touch)) {
      const m=add('unit',g,t.x,t.y,{uReach:g.range},T.lo,t.hi,262);
      t.m.push(m); T.m.push(m); shDirty.fill(1);
    }
  }
  for(const m of T.m) {
    if(m.kind==='unit') m.visible=!!units && m.geometry.nearby(ex,ey,cam.position.z,st.day);
    else m.visible=on && d<(m.kind==='door'||m.kind==='stoop'?650:1400)*(small ? .55 : 1);
  }
  if(!on || !t.b || !T.doors.length || T.numbering || T.entrances) return;
  const atDoor=st.walk && d<450 && Math.abs(cam.position.x+C0-t.x)<326 && Math.abs(cam.position.y+C0-t.y)<326;
  if(atDoor || sel?.t===t) loadNumbers(t);
}
async function loadNumbers(t) {
  const T=t.front;
  if(T.numbering || T.entrances || performance.now()<T.retry) return;
  T.numbering=true;
  try {
    const rows=await details(t);
    if(near.get(t.k)!==t || t.front!==T) return;
    T.entrances=FR.numberDoors(t,rows);
    if(sel?.t===t) entranceLink();
    poke();
  } catch { T.retry=performance.now()+30000; }
  finally { T.numbering=false; }
}
function entranceLink() {
  if(!sel?.cardReady || !fronts.on || past() || st.mode || mv.xOn) return;
  const {t,id}=sel, d=t.front?.entrances?.get(id), a=$('#card .one');
  if(!a || !d || $('#frontDoor')) return;
  const button=document.createElement('button');
  button.id='frontDoor'; button.textContent='See the front door';
  button.title='The entrance is estimated from the building and street. The number comes from the tax lot.';
  button.onclick=()=>{
    const nx=Math.cos(d.angle), ny=Math.sin(d.angle);
    const dist=(W_<H_?4.25:4.65)+d.rise*.76;
    let eye;
    for(const offset of [0,-.85,.85,-1.5,1.5]) {
      const x=d.x+dist*nx-offset*ny, y=d.y+dist*ny+offset*nx;
      if(!occ(x,y)){eye={x,y,exact:true};break;}
    }
    if(!eye) return notify('No clear spot in front of this entrance.');
    leaveTools();
    setWalk(true,eye);
    st.az=(Math.atan2(d.x-eye.x,d.y-eye.y)/RAD+360)%360;
    st.look=Math.atan2(1.32+.76*d.rise-1.68,dist)/RAD+(W_<H_?4:0);
    hashSoon(); poke();
    notify('Estimated entrance · Number from the tax lot');
  };
  a.append(button);
}
function unload(t) { steps_.drop(t.front); if (t.shop?.m) shop.remove(t.shop); t.m.forEach(drop); if (t.tab) t.tab.dispose(); t.g?.forEach(m => { gScene.remove(m); m.geometry.dispose(); }); t.cov?.forEach(x => x.dispose()); near.delete(t.k); maskA[t.j * 96 + t.i] = 0; maskT.needsUpdate = true; if (sel && sel.t === t) sel.m = null; }
function nearR() { return st.walk ? Math.min(Q.near, 1500) : st.d > 7500 ? 0 : clamp(st.d * .62 + 520, 600, Q.near) * (st.d > 5200 ? .8 : 1); }
function plan() {
  const f = focus(), r = nearR(); want.length = 0; const a = st.az * RAD, now = performance.now(); let px = f.x, py = f.y; if (st.walk) { px += Math.sin(a) * 260; py += Math.cos(a) * 260; }
  if (r) for (let i = Math.max(0, (px - r) / 500 | 0); i <= (px + r) / 500; i++) for (let j = Math.max(0, (py - r) / 500 | 0); j <= (py + r) / 500; j++) { const k = i + '-' + j; if (!have.has(k) || failedTiles.get(k) >= 3) continue; const dx = i * 500 + 250 - px, dy = j * 500 + 250 - py, d = Math.hypot(dx, dy); if (d > r + 200) continue; const t = near.get(k); if (t) { t.used = now; continue; } want.push([d + (dx * Math.sin(a) + dy * Math.cos(a) < -400 ? 500 : 0), k]); }
  if (film?.on) for (const k of film.keys) { const t = near.get(k); if (t) t.used = now; else if (have.has(k) && !(failedTiles.get(k) >= 3) && !want.some(w => w[1] === k)) want.push([600, k]); }
  want.sort((a, b) => a[0] - b[0]); while (loading < (small ? 3 : 7) && want.length) loadTile(want.shift()[1]);
  if (near.size > Q.keep || (r === 0 && near.size > 24)) { const L_ = [...near.values()].filter(t => t.state && t.used < now - 400).sort((a, b) => a.used - b.used); let n = near.size - (r === 0 ? 24 : Q.keep); while (n-- > 0 && L_.length) unload(L_.shift()); }
}
// ---------- far blocks
let cityReady = 0, shown = false, drawn = false;
// The opening picture fades once the blocks around the view are in and a frame has been drawn.
function reveal() { shown = true; if (!drawn) return; const p = $('#still'); if (p && !p.classList.contains('off')) { poke(); setTimeout(() => p.classList.add('off'), 250); setTimeout(() => p.remove(), 1300); } }
async function loadCity() {
  const res = await get('city0.bin?v=33d67be5'); if (!res.ok || !res.body) throw new Error('city0'); const f = focus(), size = man.blocks.reduce((n, b) => Math.max(n, b[2] + b[3]), 0), buf = new Uint8Array(size), rd = res.body.getReader(), jobs = [];
  // The blocks are stored nearest the opening view first and drawn as they arrive.
  const away = b => Math.hypot(b[0] * 2000 + 1000 - f.x, b[1] * 2000 + 1000 - f.y), near_ = man.blocks.filter(b => away(b) < 5500).length; let have = 0, next = 0, got = 0;
  const one = async ([i, j, o, n, sb, z0, z1]) => {
    const chunk = buf.slice(o, o + n).buffer;
    const r = await work({ t: 'far', buf: chunk }, [chunk]), x = i * 2000 + 1000, y = j * 2000 + 1000, b = { i, j, x, y, dem: r.dem, m: [], sb, z0, z1, boxes: [] }; blocks.set(i + '_' + j, b); const B = new THREE.Vector2(i * 4, j * 4 + 0), set = { uS: .05, uDeck: 0, uBlock: B };
    if (r.b) add('far', geom(r.b), x, y, { ...set, uTab: tabTex(r.b.tab, r.b.tabh) }, z0 - 5, z1 + 5, 1100).userData.only = i + '_' + j;
    if (r.t) { const g = geom(r.t); if (!r.t.idx) g.setIndex(G32); b.land = add('farland', g, x, y, { ...set, uImg: null, uHas: 0, uImgB: v3(i * 2000 - C0, j * 2000 - C0, 0) }, z0 - 5, z1 + 5, 1010, 5); }
    if (r.s) add('far', geom(r.s), x, y, { ...set, uDeck: 1, uTab: null }, z0 - 5, Math.max(z1, r.s.hi) + 5, 1100); if (r.x) addBox(b, r.x, 0); cityReady++; if (cityReady % 12 === 0) {
      $('#load').textContent = 'Loading New York · ' + Math.round(cityReady * 100 / man.blocks.length) + '%';
      poke();
    }
    if (away([i, j]) < 5500 && ++got === near_) reveal();
  };
  for (;;) { const { done, value } = await rd.read(); if (done) break; if (have + value.length > size) throw new Error('city0'); buf.set(value, have); have += value.length; while (next < man.blocks.length && man.blocks[next][2] + man.blocks[next][3] <= have) jobs.push(one(man.blocks[next++])); }
  if (next < man.blocks.length) throw new Error('city0'); await Promise.all(jobs); reveal(); jersey().catch(e => console.error('New Jersey', e)); shDirty = shDirty.map(v => v || 1); poke();
}
function boxMesh(kind,x,cx,cy,set,lo,hi) {
  const g=inst(boxGeo, {aA:iattr(x.a,4),aB:iattr(x.b,4),aC:iattr(x.c,4)}, x.n);
  const m=add(kind,g,cx,cy,set,lo,hi,1050);
  if (x.bounds) {
    const [a,b,c,d,e,f]=x.bounds;
    m.userData.worldBounds=new THREE.Box3(v3(a,b,c),v3(d,e,f)).translate(m.position);
  }
  return m;
}
function addBox(b, x, lv) { const m = boxMesh('box', x, b.x, b.y, { uS: .05, uBlock: new THREE.Vector2(b.i * 4, b.j * 4) }, b.z0 - 5, Math.max(b.z1, b.z0 + 40)); m.userData.n = x.n; m.userData.lv = lv; m.userData.only = b.i + '_' + b.j + ':' + lv; b.boxes.push(m); shDirty = shDirty.map(v => v || 1); }
let boxLoads = 0, imgLoads = 0;
// Refill vacant download slots independently of the 180 ms camera planner.
// Keep the concurrency caps and nearest-first order, and combine completions
// into one redraw. The final batch must still paint when the clock is paused.
let refillPending = false, paintAt = 0, finalPaint = 0;
function detailArrived() {
  if (refillPending) return;
  refillPending = true;
  requestAnimationFrame(t => {
    refillPending = false;
    farPlan();
    bridges(); spans();
    clearTimeout(finalPaint);
    if (t >= paintAt || !(boxLoads || imgLoads || bl)) {
      paintAt = t + 90;
      poke();
    } else finalPaint = setTimeout(poke, paintAt - t);
  });
}
const tex = async (u, aniso = 8) => { const i = await get(u).then(r => { if (!r.ok) throw new Error(r.status + ' ' + u); return r.blob(); }).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })), t = new THREE.Texture(i); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t; };
// Blocks are only added during the initial decode. Reuse the priority order
// when downloads finish without the camera moving or a new block arriving.
const blockEye = new THREE.Vector3();
let nearestBlocks = [];
function farPlan() { // finer ground image and the small buildings, for blocks close enough to show them
  const e = cam.position;
  if (nearestBlocks.length !== blocks.size || !blockEye.equals(e)) {
    blockEye.copy(e);
    nearestBlocks = [...blocks.values()];
    for (const b of nearestBlocks) b.dist = Math.max(0, Math.hypot(b.x - C0 - e.x, b.y - C0 - e.y, e.z) - 900);
    nearestBlocks.sort((a, b) => a.dist - b.dist);
  }
  for (const b of nearestBlocks) {
    if (b.dist < Q.img && !b.img && imgLoads < 4) { b.img = 1; imgLoads++; tex(`far/${b.i}_${b.j}.webp`).then(t => { b.img = t; if (b.land) { b.land.set.uImg = t; b.land.set.uHas = 1; } }).catch(() => { b.bad = (b.bad || 0) + 1; if (b.bad < 5) b.img = 0; }).finally(() => { imgLoads--; detailArrived(); }); }
    else if (b.dist > Q.img * 1.6 && b.img && b.img.dispose) { b.img.dispose(); b.img.image.close(); b.img = 0; if (b.land) { b.land.set.uImg = null; b.land.set.uHas = 0; } }
    if (b.sb && !b.sl && b.dist < (small ? 9000 : 19000) && boxLoads < 4) { b.sl = 1; boxLoads++; work({ t: 'box', url: `far/${b.i}_${b.j}.bin` }).then(x => addBox(b, x, 1)).catch(() => { b.retries = (b.retries || 0) + 1; if (b.retries < 3) b.sl = 0; }).finally(() => { boxLoads--; detailArrived(); }); }
  }
}
function lodBoxes(q) { const k = U.uPx.value; for (const b of blocks.values()) for (const m of b.boxes) { const p = 11 * k / Math.max(b.dist || 1e5, 50) * Q.box * q * (m.userData.lv ? 1 : 3); m.geometry.instanceCount = Math.round(m.userData.n * clamp(p < 1 ? p * p * .9 : 1, .02, 1)); } }
// ---------- laser points on the big bridges
const PB = man.bridges.map(b => ({ n: b[0], x: b[1], y: b[2], r: b[3], z: b[4], c: b[5], f: b[6] }));
function bridges() { const e = cam.position; for (const b of PB) { const d = Math.hypot(b.x - C0 - e.x, b.y - C0 - e.y, e.z) - b.r; if (!b.s && d < (small ? 5000 : 15000) && bl < 3) { b.s = 1; bl++; work({ t: 'pts', url: `br/${b.f}.bin` }).then(r => { const g = new THREE.BufferGeometry(); g.setAttribute('aPos', attr(r.p, 4)); b.m = add('pts', g, b.x, b.y, {}, 0, b.z, b.r); b.N = r.n; shDirty = shDirty.map(v => v || 1); }).catch(() => { }).finally(() => { bl--; detailArrived(); }); } if (b.m) b.m.geometry.setDrawRange(0, Math.round(b.N * clamp(2600 / Math.max(d, 1), .06, small ? .6 : 1))); } }
let bl = 0;
// ---------- the suspension bridges, as solid shapes
const SPANS = (man.spans || []).map(b => ({ x: b[1], y: b[2], r: b[3], z: b[4], f: b[5] }));
function spans() { const e = cam.position; for (const b of SPANS) { if (b.s || bl > 4) continue; const d = Math.hypot(b.x - C0 - e.x, b.y - C0 - e.y, e.z) - b.r; if (d > (small ? 9000 : 20000)) continue; b.s = 1; bl++;
  work({ t: 'span', url: `br/span-${b.f}.bin` }).then(r => { const g = new THREE.BufferGeometry(); g.setAttribute('position', attr(r.pos, 3)); g.setAttribute('normal', attr(r.nrm, 3, true)); g.setAttribute('aM', attr(r.m, 1)); add('span', g, b.x, b.y, {}, -6, b.z, b.r);
    const h = new THREE.InstancedBufferGeometry(), p = [], ix = [], at = (n, q, k, o) => h.setAttribute(n, new THREE.InterleavedBufferAttribute(q, k, o)); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * Math.PI; p.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1); const j = i * 2, k = (i + 1) % 6 * 2; ix.push(j, k, k + 1, j, k + 1, j + 1); }
    h.setAttribute('position', attr(new Float32Array(p), 3)); h.setIndex(ix); const q = new THREE.InstancedInterleavedBuffer(r.bar, 7); at('aA', q, 3, 0); at('aB', q, 3, 3); at('aR', q, 1, 6); h.setAttribute('aK', new THREE.InstancedBufferAttribute(r.k, 3)); h.instanceCount = r.n; add('bar', h, b.x, b.y, {}, -6, b.z, b.r); shDirty = shDirty.map(v => v || 1); poke(); }).catch(() => { b.t = (b.t || 0) + 1; if (b.t < 3) b.s = 0; }).finally(() => { bl--; detailArrived(); }); } }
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
  const g = new THREE.BufferGeometry(); g.setAttribute('position', attr(p, 3)); g.setAttribute('aE', attr(a, 3)); g.setIndex(attr(new Uint32Array(I), 1)); add('edge', g, C0, C0, { uLift: 0 }, -300, 200, 40000);
}
// New Jersey's stretch of harbor around Liberty and Ellis Islands. It rises with the rest of the harbor in a flood.
// New Jersey across the water, in simple shapes. bake/nj.py. Loaded once the city itself is up
async function jersey() {
  const [J, pic, r, buf] = await Promise.all([fetch('nj.json').then(r => r.json()), new THREE.TextureLoader().loadAsync('nj.webp'), work({ t: 'nj', url: 'njland.bin' }), fetch('nj.bin').then(r => r.arrayBuffer())]);
  pic.colorSpace = THREE.NoColorSpace; pic.anisotropy = 8; pic.generateMipmaps = true; pic.minFilter = THREE.LinearMipmapLinearFilter; U.uPic.value = pic; U.uRect.value.set(...J.rect);
  const n = r.z.length, p = new Float32Array(n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) p.set([r.xy[i * 2], r.xy[i * 2 + 1], r.z[i] / 10], i * 3); g.setAttribute('position', attr(p, 3)); g.setAttribute('aD', attr(Float32Array.from(r.d, v => v / 10), 1)); g.setIndex(attr(Uint32Array.from(r.ih, (h, i) => h * 65536 + (r.i[i] & 65535)), 1)); g.computeVertexNormals(); add('njland', g, C0, C0, lift, -5, 210, 26000);
  const m = r.ez.length / 2, q = new Float32Array(m * 12), e = new Float32Array(m * 12), I = []; for (let i = 0; i < m; i++) { const o = i * 4; I.push(o, o + 1, o + 3, o, o + 3, o + 2); for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) { const z = r.ez[i * 2 + j] / 10; q.set([r.e[i * 4 + j * 2], r.e[i * 4 + j * 2 + 1], k ? z : -260], (o + j * 2 + k) * 3); e.set([z, z < .2 ? 6 : 0, 0], (o + j * 2 + k) * 3); } }
  const w = new THREE.BufferGeometry(); w.setAttribute('position', attr(q, 3)); w.setAttribute('aE', attr(e, 3)); w.setIndex(attr(new Uint32Array(I), 1)); add('edge', w, C0, C0, lift, -300, 210, 26000);
  await Promise.all(J.blocks.map(async ([i, j, o, len, z0, z1]) => { const c = buf.slice(o, o + len), b = await work({ t: 'far', buf: c }, [c]), x = i * 2000 + 1000, y = j * 2000 + 1000, set = { uS: .05, uDeck: 0, uBlock: new THREE.Vector2(-9, -9) };
    if (b.b) add('nj', geom(b.b), x, y, { ...set, uTab: tabTex(b.b.tab, b.b.tabh) }, z0 - 5, z1 + 5, 1100); if (b.s) add('far', geom(b.s), x, y, { ...set, uDeck: 1, uTab: null }, z0 - 5, Math.max(z1, b.s.hi) + 5, 1100); if (b.x) boxMesh('njbox', b.x, x, y, set, z0 - 5, Math.max(z1, z0 + 40)); }));
  shDirty = shDirty.map(v => v || 1); poke();
}
const lift = { uLift: 0 }; async function apron() {
  const r = await work({ t: 'apron', url: 'apron.bin' }), n = r.d.length, p = new Float32Array(n * 3), m = r.ed.length, q = new Float32Array(m * 6), e = new Float32Array(m * 6), I = []; for (let i = 0; i < n; i++) p.set([r.xy[i * 2] / 4, r.xy[i * 2 + 1] / 4, r.d[i] / 20], i * 3);
  for (let i = 0; i < m; i++) { const k = (i + 1) % m; I.push(i * 2, k * 2, k * 2 + 1, i * 2, k * 2 + 1, i * 2 + 1); for (let j = 0; j < 2; j++) { q.set([r.ex[i * 2] / 4, r.ex[i * 2 + 1] / 4, j ? -.03 : -260], (i * 2 + j) * 3); e[(i * 2 + j) * 3 + 1] = r.ed[i] / 20; } }
  const g = new THREE.BufferGeometry(), w = new THREE.BufferGeometry(); g.setAttribute('position', attr(p, 3)); g.setIndex(attr(new Uint32Array(r.i), 1)); w.setAttribute('position', attr(q, 3)); w.setAttribute('aE', attr(e, 3)); w.setIndex(attr(new Uint32Array(I), 1)); add('apron', g, C0, C0, lift, -5, 10, 9000); add('edge', w, C0, C0, lift, -300, 10, 9000);
}
// ---------- final image
const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', attr(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); quad.frustumCulled = false; const qS = new THREE.Scene(); qS.add(quad);
const qm = (fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.quadVS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false }), NF = { value: new THREE.Vector2() }, sz2 = { value: new THREE.Vector2() };
Object.assign(kinds.near.tv.uniforms, { uD: { value: null }, uNF: NF });
const meterM=qm(S.meterFS,{uC:{value:null}}),lens=new THREE.Vector4(0,0,0,0);
const AO1 = 1; let rt, ao, meter; const aoM = qm(S.aoFS, { uD: { value: null }, uProj: { value: new THREE.Vector4() }, uNF: NF, uSz: sz2, uFull: { value: new THREE.Vector2() }, uR: { value: .03 } }), fM = qm(S.finalFS, { uLens:{value:lens},uMeter:{value:null}, uC: { value: null }, uA: { value: null }, uD: { value: null }, uSz: sz2, uNF: NF, uAo: { value: 1 }, uHue: { value: 0 }, uDim: { value: 0 }, uG: { value: null }, uGt: { value: new THREE.Vector2() } });
let rs = 1, slow = 0, still = 0, camKey = '';
function pace(el) { // called every frame
  const k = [st.x, st.y, st.d, st.az, st.tilt, st.ex, st.ey, st.look, st.walk].join(); if (k !== camKey) { camKey = k; still = 0; slow = el > .042 ? slow + 1 : Math.max(0, slow - 2); if (slow > 5 && rs > .5) { rs = rs > .7 ? .62 : .42; slow = 0; size(); } } else { still += el; slow = 0; if (rs < 1 && still > .35 && !pts.size) { rs = 1; size(); } }
}
function size() {
  W_ = innerWidth; H_ = innerHeight; dpr = Math.min(devicePixelRatio || 1, Q.dpr) * rs; while (W_ * H_ * dpr * dpr > (small ? 1.9e6 : 5.2e6)) dpr *= .93; R.setPixelRatio(1); R.setSize(Math.round(W_ * dpr), Math.round(H_ * dpr), false); canvas.style.width = W_ + 'px'; canvas.style.height = H_ + 'px'; const w = canvas.width, h = canvas.height;
  if (rt) { rt.dispose(); ao.dispose(); meter.dispose(); }
  meter=new THREE.WebGLRenderTarget(Math.ceil(w/6),Math.ceil(h/6),{depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  fM.uniforms.uMeter.value=meter.texture;
  rt = new THREE.WebGLRenderTarget(w, h, { samples: Q.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); ao = new THREE.WebGLRenderTarget(Math.round(w * Q.ao), Math.round(h * Q.ao), { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  aoM.uniforms.uD.value = fM.uniforms.uD.value = rt.depthTexture; fM.uniforms.uC.value = rt.texture; fM.uniforms.uA.value = ao.texture; poke();
}
let planTimer, lastPlan = 0, tPrev = 0, lastMv = 0; const mv = movers({ R, U, work, cam, small }), dayType = k => { const d = dow(k); return d === 0 ? 2 : d === 6 ? 1 : 0; };
// the feed is large, so it stops when nobody has touched the page for a while, and on phones it runs only close in
let seenAt = performance.now(); for (const q of ['pointerdown', 'wheel', 'keydown']) addEventListener(q, () => { seenAt = performance.now(); }, { passive: true, capture: true });
mv.riders = busriders({ blocked: (x, y) => occ(x, y), ground: (x, y) => groundZ(x, y), poke: () => poke(), small });
const live = mv.live = liveBuses({ mv, PJ: (a, b) => PJ(a, b), groundZ, small, wanted: () => st.now && (only.on ? only.buses : mv.showBus) && !mv.xOn && performance.now() - seenAt < (small ? 180000 : 900000) && !(small && (st.d > 6000 || navigator.connection?.saveData)), changed: () => { busNote(); if (vsel && !vsel.v.live && vsel.v.s?.kind === 0 && live.good()) select(null); poke(); } });
const lr = mv.rt = liveRail({ mv, small, wanted: () => st.now && (only.on ? only.trains : mv.showSub || mv.xOn) && performance.now() - seenAt < (small ? 180000 : 900000) && !(small && (st.d > 9000 && !mv.xOn || navigator.connection?.saveData)), changed: () => { railNote(); if (vsel && (vsel.v.rt ? !lr.trains.has(vsel.v.rt.id) : vsel.v.s && vsel.v.q >= 0 && lr.covers(vsel.v.s, vsel.v.s.pr[vsel.v.p]))) select(null); poke(); } });
function railNote() { const all = lr.good('sub') && lr.good('lirr') && lr.good('mnr'); $('#railNote').textContent = lr.state === 'live' && lr.good() ? `${all ? 'Subway, Long Island Rail Road and Metro-North trains' : 'Most subway and commuter trains'} are where the MTA’s live arrival times put them. Updated at ${hm(nyNow(new Date(lr.at * 1000)).min)} Other trains and ferries follow published schedules.` : lr.state === 'loading' ? 'Getting live train times from the MTA.' : lr.state === 'failed' ? 'Live train times aren’t coming through, so trains and ferries follow published schedules.' : 'Trains and ferries follow published schedules.' + (st.now ? '' : ' Set the clock to now for live trains.'); }
const fleet_ = harbor({ R, U, cam, poke, small: small || touch, sea: (x, y) => mv.sea ? mv.sea(x, y) : mv.tide || 0, closed: () => mv.xOn || U.uYr.value < 2500 });
const city_ = blockView({ U, scene, poke, work });
const air = aircraft({ R, U, cam, work, groundZ, PJ: (a, b) => PJ(a, b), poke, small, wanted: () => st.now && !mv.xOn && performance.now() - seenAt < (small ? 180000 : 900000), changed: () => { airNote(); if (vsel?.v.air && !air.where(vsel.v.air)) select(null); } });
function airNote() { $('#airNote').innerHTML = air.state === 'live' ? 'Real planes and helicopters, where they reported being about half a minute ago. Data from <a href="https://adsb.fi" target="_blank" rel="noopener">adsb.fi</a>.' : air.state === 'loading' ? 'Getting live aircraft positions.' : (air.state === 'failed' ? 'Live aircraft positions aren’t coming through, so these flights' : 'These flights') + ' replay a real day: Dec. 16 and 17, 2026.' + (st.now ? '' : ' Set the clock to now for live ones.'); }
function busNote() { const n = live.good() ? `Buses are near where the MTA last reported them, and obey the model’s traffic lights. Updated at ${hm(nyNow(new Date(live.at)).min)}` : live.state === 'loading' ? 'Getting live bus positions from the MTA.' : live.state === 'failed' ? 'Live bus positions aren’t coming through, so buses follow the timetable.' : st.now ? 'Buses follow the timetable. Live positions start when you zoom in or move the map.' : 'Buses follow the timetable. Set the clock to now for live positions.'; $('#busNote').textContent = $('#busNote2').textContent = n; }
let wetSeen = 0; const wet = water({ R, U, cam, work, tex: (u, a) => tex(u, a), poke, small: small || touch, changed: () => waterUI() });
const tide = sea({ R, U, cam, small: small || touch });
const boards_ = billboards({ R, U, cam, poke, small: small || touch });
const coast=beaches({R,U,cam,groundZ,poke,small});
const rides=attractions({R,U,cam,near}),midway_=midway({R,U,cam,near,groundZ,small:small||touch});
const sparks_ = fireworks({ R, U, cam, ground: groundZ }), spruce_ = spruce({ R, U, cam }), steps_ = doorsteps({ R, U, cam }), today_ = () => { const d = new Date(YEAR, 0, st.day); return [d.getMonth(), d.getDate()]; }; spires_ = spires({ R, U, cam, poke }); spires_.changed = light;
const signs_ = marquees({ R, U, cam, poke, small: small || touch, today: () => { const d = new Date(Date.UTC(YEAR, 0, st.day)); return d.toISOString().slice(0, 10); } });
const roads=traffic({R,U,work,cam,poke,small:small||touch,notify,groundZ,busBatch:mv.full.bus}); mv.nudge=roads.nudge; mv.inside=roads.inside; mv.ahead=roads.ahead; roads.boarders=near=>mv.riders.list(near);
// the soil beds under nearby street trees, for walkers to go around: the same sizes and places the ground shader gives them (pitVS). [x, y, z, along the street, away from it, half length, half depth]
roads.skirt = q => { for (const b of roads.beds(q.x, q.y, true)) { const X = q.x - b[0], Y = q.y - b[1], end = Math.abs(X * b[3] + Y * b[4]) - b[7], v = X * b[5] + Y * b[6], to = b[8] + .34; if (end > 1.5 || v >= to || v < -b[8] - .1) continue; const k = (to - v) * Math.min(1, (1.5 - end) / 1.1); q.x += b[5] * k; q.y += b[6] * k; } };
{ let bx = 1e9, by = 1e9, bn = -1, bw = null, beds = []; roads.beds = (x, y, kept) => { if (kept) return beds; const W = U.uWay.value, C = U.uWayC.value; if (Math.hypot(x - bx, y - by) < 12 && bn === near.size && bw === C.x + C.y * 7 + stats.tiles) return beds; bx = x; by = y; bn = near.size; bw = C.x + C.y * 7 + stats.tiles; beds = []; if (!C.w) return beds; const q = W.image.data, fr = v => v - Math.floor(v);
  for (const t of near.values()) { if (!t.trp || Math.abs(t.i * 500 + 250 - x) > 340 || Math.abs(t.j * 500 + 250 - y) > 340) continue; const P = t.trp.p, Q = t.trp.q; for (let i = 0; i < P.length; i += 4) { const tx = P[i] + t.x, ty = P[i + 1] + t.y; if (Math.abs(tx - x) > 90 || Math.abs(ty - y) > 90 || (Q[i + 1] & 3) === 2 && Q[i + 2] > 254) continue; const c = Math.floor(((tx - C0 - C.x) / C.z + .5) * 256), d = Math.floor(((ty - C0 - C.y) / C.z + .5) * 256); if (c < 0 || d < 0 || c > 255 || d > 255) continue; const n = (d * 256 + c) * 4, a = q[n]; if (a < -9) continue;
    const ux = Math.cos(a), uy = Math.sin(a), g = (tx - C0 - q[n + 1]) * -uy + (ty - C0 - q[n + 2]) * ux < 0 ? -1 : 1, vx = -uy * g, vy = ux * g, r = fr(Q[i + 3] / 255 * 57.3), L = r < .25 ? 1.5 : r < .6 ? 1.9 : r < .85 ? 2.4 : 3.1, D = r < .4 ? 1.2 : 1.5, m = D / 2 - .32; beds.push([tx + vx * m, ty + vy * m, P[i + 2], ux, uy, vx, vy, L / 2, D / 2, fr(Q[i + 3] / 255 * 31.83 + .13) <= .78 && P[i + 3] >= 2]); } } return beds; }; }
const shop = shops({ U, R, inst }); kinds.sign.color.uniforms.uGlyph = U.uGlyph; shop.ready.then(() => poke()).catch(() => { $('#shopOn').disabled = true; });
const folk = people({ R, U, work, cam, poke, small: small || touch, roads, blocked: (x, y) => occ(x, y) || $('#statues').checked && roads.statues.at(x, y), on: () => $('#walkers').checked && !mv.xOn && !mv.x && U.uYr.value > 2500, weather: () => sky.id, wet: () => sky.amt }); roads.sim.walkers = folk.sim.busy; roads.occ = (x, y) => occ(x, y); roads.tables = (x, y) => roads.sim.life?.tables(x, y, occ) || []; roads.weather = () => sky.id;
const parks_ = gardens({ add, inst, trees, treeBatch, small: small || touch, poke, dirty: () => { shDirty = [2, 2]; } }); roads.more = parks_.draw;
const fauna = wild({ R, U, cam, poke, small: small || touch, roads, folk, groundZ, blocked: (x, y) => occ(x, y), walking: () => st.walk, on: () => $('#wild').checked && !mv.xOn && !mv.x && !data() && U.uYr.value > 2500, weather: () => sky.id }); roads.wild = fauna.about;
const past = () => U.uYr.value < 2500;
// ---------- a hidden opening: the city as the Panorama in the Queens Museum
let film = null; const QM = 4458851;
// place names over the map, away from the introduction, walking, the subway view, the two abstract views and the past
const names_ = labels({ R, cam, groundZ, only, reserved:()=>paper?.boxes.length ? LB.concat(paper.boxes) : LB, small: small || touch, streets: (x, y, r) => sign.around(x, y, r), on: () => $('#names1').checked && $('#intro').hidden && !st.walk && !film?.on && !mv.xOn && mv.x < .5 && !data() && !painted() && U.uYr.value > 2500 });
// a square picture of the city from where the camera is, wide enough to take in everything within r room metres (1:1,200) of its middle
function shot(n, r) {
  const c = cam.clone(false); c.layers.set(0); let th = 0; for (const x of [-r, r]) for (const y of [-r, r]) { const p = v3(x * 1200, y * 1200, 0).applyMatrix4(cam.matrixWorldInverse); th = Math.max(th, Math.abs(p.x / p.z), Math.abs(p.y / p.z)); } c.fov = Math.atan(th) * 2 / RAD; c.aspect = 1; c.updateProjectionMatrix();
  const o = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, a = new THREE.WebGLRenderTarget(n, n, { ...o, samples: 4, depthTexture: new THREE.DepthTexture(n, n, THREE.UnsignedIntType) }), b = new THREE.WebGLRenderTarget(n * Q.ao, n * Q.ao, { ...o, depthBuffer: false }), color = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }), A = aoM.uniforms, F = fM.uniforms, keep = [A.uD.value, F.uD.value, F.uC.value, F.uA.value, A.uR.value, F.uDim.value];
  shadows(); lodBoxes(1); pass('color'); R.setRenderTarget(a); R.setClearColor(0, 1); R.clear(); R.render(scene, c); NF.value.set(c.near, c.far); sz2.value.set(b.width, b.height); A.uProj.value.set(th, th, 0, 0); A.uFull.value.set(n, n); A.uD.value = F.uD.value = a.depthTexture; quad.material = aoM; R.setRenderTarget(b); R.render(qS, gCam); F.uC.value = a.texture; F.uA.value = b.texture; F.uDim.value = F.uGt.value.y = 0; quad.material = fM; R.setRenderTarget(color); R.render(qS, gCam); R.setRenderTarget(null);
  [A.uD.value, F.uD.value, F.uC.value, F.uA.value, A.uR.value, F.uDim.value] = keep; b.dispose();
  // The table needs only the finished picture and its resolved depth mask.
  // Detach the depth texture before freeing the large multisample target.
  const depth = a.depthTexture;
  a.depthTexture = null;
  a.dispose();
  return { color, depth, matrix: c.projectionMatrix.clone().multiply(c.matrixWorldInverse), free: depth };
}
const setFade = (t, v) => { if (!t?.state) return; t.fade = v; for (const s of t.set) s.uFade = v; maskA[t.j * 96 + t.i] = v * 255; maskT.needsUpdate = true; touched(t); };
async function backOut(from = 0, open) {
  only.clear();
  try { if (!film) { let had = null, wx = '', wash = ''; const { panorama } = await import('./panorama.js'); film = panorama({ R, U, st, scene, cam, near, have, groundZ, small: small || touch, shot, flyTo, shut: SHUT, applyCam, poke, notify, start, redraw: () => { shDirty = [2, 2]; }, done: () => hashSoon(), menu: introOpen, fade: setFade,
    // the little city holds still under museum lights: no weather, no floods, no trains. All of it comes back outside
    quiet: on => { if (on) { if (st.mode) setMode(0); had = [mv.showBus, mv.showSub, air.on]; wx = sky.id; wash = wet.want; mv.showBus = mv.showSub = air.on = false; if (wx !== 'clear') setWeather('clear'); if (wash) wet.set('').catch(() => {}); } else { film.wake(); film.roof(); if (wash) { wet.set(wash).then(waterUI).catch(() => {}); wash = ''; } } },
    wake: () => { if (had) { [mv.showBus, mv.showSub, air.on] = had; had = null; } if (wx && wx !== 'clear') { sky.hold = true; setWeather(wx); } wx = ''; }, roof: () => { if (sky.hold) { sky.hold = false; poke(); } } }); __m.film = film; } } catch { return notify('That view couldn’t load.'); }
  leaveTools(); finder.clear(); if (mv.xOn) $('#bSub').click(); tool.year(0); setMode(0); await film.run(typeof from === 'number' ? from : 0, open);
}
const sign = signs({ U, poke, near, streetsReady: () => { if (!only.on && st.d<1500) names_.shift(); } });
const tool = tools({ R, U, st, scene, objs, Lw, pass, lodBoxes, applyCam, groundZ, setWalk: (a, b) => setWalk(a, b), select: (...a) => select(...a), notify, hashSoon: () => hashSoon(), closeMenus: () => closeMenus(), poke, esc: s => esc(s), ft: m => ft(m), hm: m => hm(m), sunOn: (d, m) => sun(m, d), YEAR: () => YEAR, clock: { today: () => st.now }, canvas, small, go: h => go(h), film: () => backOut(), leave: () => { leaveTools(); if (mv.xOn) $('#bSub').click(); }, show: dt => show(dt), redraw: () => { shDirty = [2, 2]; }, pastMode: on => { U.uShed.value = on ? 0 : +$('#shedOn').checked; if (vsel) select(null); } });
const lives = life({ work, mv, roads, folk, groundZ: (x, y) => groundZ(x, y), poke });
function streetNote() { $('#wildNote').textContent = fauna.on ? fauna.note(focus()) : ''; const f = focus(), r = folk.on ? folk.range(f) : 0, n = r ? folk.sim.expect() : 0, k = n < 100 ? Math.round(n) : n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100; $('#walkNote').textContent = !r ? 'Zoom in to see people on the sidewalks.' : `About ${k.toLocaleString()} people are on foot around here at this hour, by an estimate built on MIT’s model.`; { const D = roads.delivery, n = D.info && D.on && roads.range(f) ? Math.round(D.want) : 0; $('#riderNote').textContent = n > 1 ? `About ${n < 20 ? n : Math.round(n / 10) * 10} delivery riders are out near here, going by the city’s count of app orders.` : ''; } $('#sirenNote').textContent = !roads.sim.urgent || !roads.range(f) ? '' : roads.sirens ? `${roads.sirens} emergency ${roads.sirens === 1 ? 'vehicle is' : 'vehicles are'} on an urgent call nearby.` : 'No emergency vehicles are on an urgent call nearby.'; }
setInterval(() => { if (!$('#traffic').hidden && !document.hidden) streetNote(); }, 1000);
function updateTraffic() {
  $('#trafficTime').textContent=hm(st.min);
  roads.chart(dayType(0),new Date(YEAR,0,st.day).getMonth(),Math.floor(st.min/60));
}
let evening = null;
function tick(el) { // the clock
  if (evening) return evening.step(el);
  if (vsel?.playing) {
    const { run } = vsel, time = recordTime(st.min * 60), end = run.t[run.n-1];
    // Respect a manual time change. Otherwise finish on the last report,
    // even when a slow frame would have carried us past it or past midnight.
    if (st.now || st.rate !== 60 || time < run.t[0] || time > end) vsel.playing = false;
    else if (time + el * st.rate >= end) {
      if (st.min > replayMinute(end)) {
        st.day++;
        if (st.day > daysIn(YEAR)) { st.day = 1; YEAR++; }
      }
      pauseAt(replayMinute(end));
      if (st.fol) ride(0);
      return;
    }
  }
  if (st.now) { const n = nyNow(); YEAR = n.year; st.day = n.day; st.min = n.min; } else if (st.rate) { st.min += el * st.rate / 60; while (st.min >= 1440) { st.min -= 1440; if (++st.day > daysIn(YEAR)) { st.day = 1; YEAR++; } } }
  const gap = Math.max(st.mode || U.uDusk.value <= 0 || !st.walk && st.d > 2500 ? 1 : st.sun.alt < -2.2 * RAD ? .1 : .25, st.rate / 60 * .45); /* after dark and close in, look often, so lights don't all change on the minute */ if (st.ld !== st.day || Math.abs(st.min - st.lm) >= gap) { light(); poke(); } if (Math.floor(st.min) !== st.shown) sunUI(1);
}
function drawNames(t,dt,rendered) {
  names_.draw({ ...focus(),d:st.d,az:st.az,tilt:st.tilt },rt.depthTexture,NF.value,W_,H_,t,dt,rendered);
}
let courtKey = '';
const inside=$('#inside'), venues=[...$('#venue').options];
let interior, entering=false;
async function enterRoom(id) {
  if (entering || inside.open || !venues.some(v=>v.value===id)) return;
  entering=true;
  try {
    const { createRooms }=await import('./rooms.js');
    if(rideOn() || film?.on || $('dialog[open]'))return;
    closeMenus(); $('#intro').hidden=true; finder.clear();
    keys.clear(); stopStroll(); st.go=null; fly=null;
    interior ??= createRooms(R,inside,drawRoom,()=>{keys.clear(); tPrev=performance.now(); poke()});
    interior.open(id,st.min);
  } catch(e) {
    console.warn('Interior unavailable',e);
    notify('Couldn’t open this interior. Please try again.');
  } finally { entering=false }
}
function frame(t) {
  requestAnimationFrame(frame);
  if (inside.open) {tPrev=t; interior.frame(t); return}
  const el = Math.min(1.5, (t - tPrev) / 1000), dt = Math.min(.05, el); tPrev = t; pace(el); tick(el); if (rideOn()) return rideDraw(el); wet.tick(el); if (!evening) tool.tick(el); sign.tick(t, el, st.walk ? { x: st.ex, y: st.ey, d: 0 } : focus(), st.walk && st.pz == null && !mv.xOn, st.az); if (st.bus && !st.fol) busOff('That bus has finished its trip.'); if (!evening && st.fol && (st.rate || st.now)) ride(el); aheadRide(); if (film?.on) film.step(el); else if (!evening) move(dt, t);
  fadeOn = !!film?.open;
  let fading = false;
  for (const k of near.values()) if (k.state && k.fade < 1) {
    if (film?.held && film.keys.includes(k.k)) { fadeOn = true; continue; }
    k.fade = Math.min(1, k.fade + el * 3.2);
    for (const s of k.set) s.uFade = k.fade;
    maskA[k.j * 96 + k.i] = Math.round(k.fade * 255);
    fading = true;
    if (k.fade >= 1) touched(k);
    else fadeOn = true;
  }
  if (fading) { maskT.needsUpdate = true; poke(); }
  const pps = 11 * (st.now ? 1 : st.rate) * U.uPx.value / Math.max(60, focus().d), gap = clamp(420 / Math.max(pps, .01), small ? 30 : 0, 320), wetSky = !only.on && sky.falling() && !mv.xOn, go = (wetSky || sparks_.on && (st.now||st.rate) && !mv.xOn && !data()) && t - lastMv >= (small ? 30 : 15) || (mv.ready || roads.ready || air.ready) && ((st.rate || st.now) && t - lastMv >= gap || mv.ready && mv.x !== (mv.xOn ? 1 : 0));
  if (!dirty) {
    if (go && (!only.on || only.trains || only.buses)) { lastMv=t; show(dt); }
    if (names_.pending) drawNames(t,dt,false);
    return;
  }
  dirty = false; applyCam(); if (painted() && !st.walk && !film?.on && stats.frames) { lastMv = t; show(dt); names_.clear(); updateCameraUI(); return; } if (t - lastPlan > 180) {
    clearTimeout(planTimer); planTimer = 0;
    lastPlan = t; plan(); farPlan(); bridges(); spans();
  } else if (!planTimer) {
    planTimer = setTimeout(() => { planTimer = 0; poke(); }, 200 - (t - lastPlan));
  }
  const h = st.walk ? st.pz ?? 2 : cam.position.z, k = clamp((h - 60) / 900, 0, 1), bg = U.uBg.value; bg.set(mix(.26, .046, k), mix(.345, .102, k), mix(.44, .15, k)); if (blocky()) (st.walk ? bg.set(.66, .86, 1) : bg.set(.05, .11, .36)).multiplyScalar(mix(1, st.walk ? .14 : .4, U.uNight.value)); else bg.multiplyScalar(st.mode ? 1 : mix(1, .5, U.uNight.value)); U.uFog.value = st.walk ? st.pz == null ? 1 / 9000 : 1 / 20000 : 1 / Math.max(16000, st.d * 7); dome.light(st.sun, dome.jd || 0); dome.air(st.mode ? null : sky.w.air); sky.air(st.walk ? 60 : st.d, data());
  { const off = !!st.mode || past(), wet_ = sky.id === 'rain' || sky.id === 'snow', q = [U.uSeed.value, Math.floor(U.uClk.value * 30), wet_, off].join(); if (q !== courtKey) { courtKey = q; U.uCourtOn.value = U.uDusk.value > 0 && setCourts(Math.floor(Date.UTC(YEAR, 0, U.uSeed.value) / 864e5), U.uClk.value, wet_, off) ? 1 : 0; } }
  { const busy = new Set(); for (const k of near.values()) if (k.state) busy.add((k.i >> 2) + '_' + (k.j >> 2)); for (const [q, b] of blocks) if (b.land) b.land.clear = !busy.has(q); } U.uMode.value = turning ? 6 : st.mode; clips(); const e = cam.position; parks_.near(st.x, st.y, st.d); for (const g of parks_.groves) { const x = e.x + C0 - g.x, y = e.y + C0 - g.y; g.see(x, y, e.z, Math.hypot(x, y, e.z), 1); } { const now = U.uYr.value > 2500; for (const m of parks_.parts) m.visible = now; } for (const k of near.values()) if (k.state) { const d = Math.hypot(k.x - C0 - e.x, k.y - C0 - e.y, st.walk ? 0 : e.z), px = 6 * U.uPx.value / Math.max(d, 1); if (k.tree) k.tree(e.x + C0 - k.x,e.y + C0 - k.y,e.z,d,clamp(px/2.2,.25,1)); if (ahead?.on && ahead.ready && ahead.planted()) { if (!k.tree2 && k.dem) plant(k); if (k.tree2?.call) k.tree2(e.x + C0 - k.x, e.y + C0 - k.y, e.z, d, clamp(px / 2.2, .25, 1)); }
    if (!k.shop && shop.on && shopOn && !data() && k.fade >= 1 && d < (small ? 520 : 1000) && shop.has(k.k)) shopTile(k); shopSee(k, d); if (!k.yard && yard.on && k.fade >= 1 && d < (small ? 480 : 850) && yard.has(k.k)) yardTile(k); yardSee(k, d); if (!k.front && fronts.on && st.mode === 0 && k.fade >= 1 && d < (small ? 700 : 1300) && fronts.has(k.k)) frontTile(k); frontSee(k, d); if (k.fix) k.fix.visible = d < 900; if (k.land) { const w = d > 1000 ? G63 : G125; if (k.land.geometry.index !== w) k.land.geometry.setIndex(w); } } if (tankM) tankM.visible = (st.walk || st.d < 7000) && U.uYr.value > 2500;
  roofs(st,!st.mode && !only.on && !mv.xOn && !past() && !film?.on && !turning && !wet.id && !ahead?.on);
  // Terrain, harbor apron and ships must all see the same tide in this frame.
  U.uTide.value = mv.tide = st.now && cast.tide && !wet.now ? cast.tide.z : 0;
  if (!wet.now?.sea) lift.uLift = mv.tide;
  { const on = aheadCity(), cmp = on && ahead.side !== null; if (on) goneMask(); setFut(on && !cmp); const k = `${U.uFut.value}${U.uOld.value}${newTrees}${on ? ahead.lv : ''}${on && ahead.show.climate}`; if (k !== aheadKey) { aheadKey = k; shDirty = [2, 2]; } }
  if (!shAt[1].h || (!only.on && !blocky())) shadows(); lodBoxes(1); city_.set(blocky() && U.uYr.value > 2500 && !film?.on);
  const view = visibleCity.setFromProjectionMatrix(cityMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  city_.show(true, view);
  pass('color', U.uBk.value > .5, view); R.setRenderTarget(rt);
  R.setClearColor(only.on ? new THREE.Color(.042,.09,.15) : new THREE.Color(bg.x, bg.y, bg.z),1);
  R.clear();
  if (!only.on) dome.draw();
  if (aheadCity() && ahead.side !== null) { // today to the left of the line, the future to the right
    const x = Math.round(ahead.side * rt.width); rt.scissorTest = true; rt.scissor.set(0, 0, x, rt.height); R.setRenderTarget(rt); if (x > 0) R.render(scene, cam); setFut(true); pass('color', U.uBk.value > .5, view); rt.scissor.set(x, 0, rt.width - x, rt.height); R.setRenderTarget(rt); if (x < rt.width) R.render(scene, cam); setFut(false); rt.scissorTest = false; R.setRenderTarget(rt);
  } else R.render(scene, cam); stats.tri = R.info.render.triangles; stats.calls = R.info.render.calls; city_.show(false); fM.uniforms.uAo.value = blocky() ? 0 : AO1; fM.uniforms.uHue.value = blocky() ? 1 : 0;
  ambientPass(cam,st.walk?.09:.03);
  lens.x=0;
  if(!st.mode && !film?.on && !turning && !only.on && !mv.xOn && !wet.id && !past() && !ahead?.on && !U.uElev.value){
    const alt=U.uSunDir.value.z;
    lens.set(st.walk?1:clamp(1.08-st.d/5000,0,1),U.uNight.value,
      clamp((.5-alt)*3,0,1)*clamp((alt+.05)*10,0,1)*sky.w.sun,0);
    if(lens.x>0) meterPass();
  }
  tvOld = true; stats.frames++; lastMv = t; show(dt); label(); names(); updateCameraUI(); drawNames(t,dt,true);
}
function ambientPass(camera,radius) {
  NF.value.set(camera.near,camera.far); sz2.value.set(ao.width,ao.height);
  if(!fM.uniforms.uAo.value)return;
  const th=Math.tan(camera.fov*RAD/2);
  aoM.uniforms.uProj.value.set(th*camera.aspect,th,0,0);
  aoM.uniforms.uFull.value.set(rt.width,rt.height);
  aoM.uniforms.uR.value=radius; quad.material=aoM;
  R.setRenderTarget(ao); R.render(qS,gCam);
}
function meterPass(){
  meterM.uniforms.uC.value=rt.texture; quad.material=meterM;
  R.setRenderTarget(meter); R.render(qS,gCam);
}
// Reuse the same depth, multisample and post-processing buffers indoors.
// The city is redrawn in full on exit before any of these are sampled again.
function drawRoom(room,camera){
  R.setRenderTarget(rt); R.clear(); R.render(room,camera);
  const f=fM.uniforms;
  f.uAo.value=1; f.uDim.value=0; f.uGt.value.y=0;
  ambientPass(camera,.115); meterPass();
  lens.set(.86,.38,0,1);
  quad.material=fM; R.setRenderTarget(null); R.clear(); R.render(qS,gCam);
  lens.set(0,0,0,0);
}
// Televisions flicker in the finished picture. Which spots do is worked out once the camera stops; while it moves they glow steadily.
let tvs = null, tvOld = true;
function telly() {
  const G = fM.uniforms.uGt.value; G.y = 0; if (st.mode || turning || U.uDusk.value <= 0 || U.uYr.value < 2500 || film?.on || evening || mv.xOn || mv.x > 0 || still < .2 || rs < 1 || st.rate > 600 || !st.walk && st.d > 1500) return;
  if (tvOld || !tvs) { tvOld = false; if (!tvs || tvs.width !== rt.width || tvs.height !== rt.height) { tvs?.dispose(); tvs = new THREE.WebGLRenderTarget(rt.width, rt.height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); fM.uniforms.uG.value = tvs.texture; } kinds.near.tv.uniforms.uD.value = rt.depthTexture; pass('tv'); R.setRenderTarget(tvs); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); stats.tvs = (stats.tvs || 0) + 1; }
  G.set(performance.now() / 1000 % 36000, Math.min(1, (still - .2) * 1.5));
}
function show(dt) {
  roads.year = YEAR;
  if (painted() && !st.walk && !film?.on && stats.frames) { // the painting needs only the places of things, not the 3D picture
    mv.all = true; if (mv.ready) mv.place(st.min * 60, dayType(0), dayType(-1), st.now ? 1 : st.rate); mv.all = false; if (st.d < 5500) { folk.move(focus(), st.min * 60, dayType(0) > 0, festive(...today_(), st.min * 60)); roads.dow = dow(0); roads.day = st.day; roads.clock = st.min * 60; roads.draw(focus(), st.min * 60, dayType(0), new Date(YEAR, 0, st.day).getMonth(), null, null, true); } paint_.draw(performance.now()); stats.shows = (stats.shows || 0) + 1; return; }
  const past = U.uYr.value < 2500; // the city by year shows buildings, not today's traffic
  const soon = !only.on && ahead?.on && !past && !mv.xOn && mv.x < .5 && !data(); roads.future = soon ? ahead : null; folk.bot = soon ? ahead.bot : null; if (soon) ahead.begin(); else ahead?.hush();
  // the finished city, then everything that moves
  if (!only.on) telly(); fM.uniforms.uDim.value = only.on ? 0 : mv.x; quad.material = fM; R.setRenderTarget(null); R.clear(); R.render(qS, gCam);
  if (only.on) {
    if (mv.ready && (only.stations || only.buses)) {
      mv.place(st.min * 60, dayType(0), dayType(-1), st.now ? 1 : st.rate);
      mv.draw(rt.depthTexture, NF.value, W_, H_, dt);
      if (!evening && vsel) vtick();
    }
    stats.shows = (stats.shows || 0) + 1;
    return;
  }
  if (lives.ready) { lives.view = focus(); lives.on = !past; lives.clock(st.min * 60, dayType(0), new Date(YEAR, 0, st.day)); }
  fleet_.place(st.min * 60, new Date(YEAR, 0, st.day).getMonth()); roads.clock = st.min * 60; if (past) mv.vis.length = 0; else if (mv.ready) mv.place(st.min * 60, dayType(0), dayType(-1), st.now ? 1 : st.rate);
  U.uBeachBox.value.z=0;
  const beach=!past && !st.mode && !mv.xOn && mv.x<.5 && !wet.id && coast(focus(),st,sky.falling()||U.uSnow.value>.05,$('#walkers').checked);
  // Fireworks and their reflection share one deterministic set of shells.
  sparks_.prepare(...today_(),st.min,!past && !mv.xOn && mv.x<.5 && !data());
  if (!st.mode && mv.x < .5) tide.draw(rt, NF.value, past ? [] : (mv.boats || []).concat(fleet_.wakes));
  if (beach) coast.draw(rt.depthTexture,NF.value);
  if (!past && !mv.xOn && mv.x<.5) { folk.move(focus(), st.min * 60, dayType(0) > 0, festive(...today_(), st.min * 60)); folk.shadows(); fauna.move(focus(), st.sun.alt, new Date(YEAR,0,st.day).getMonth(), st.day, st.min); }
  if (!past && !mv.xOn && mv.x<.5 && !data()) { boards_.draw(st.walk ? 0 : st.d, rt.depthTexture, NF.value); signs_.draw(st.walk ? 0 : st.d, rt.depthTexture, NF.value); } else boards_.seen = signs_.seen = false; if (!past && !mv.xOn && mv.x < .5 && !data() && !painted()) spires_.draw(rt.depthTexture, NF.value);
  if (!past && !mv.xOn && mv.x<.5) roads.dow=dow(0), roads.day=st.day, roads.draw(focus(),st.min*60,dayType(0),new Date(YEAR,0,st.day).getMonth(),rt.depthTexture,NF.value);
  if (!past && !mv.xOn && mv.x<.5 && !data()) {
    rides(rt.depthTexture,NF.value,st.now||st.rate,st.day);
    midway_(rt.depthTexture,NF.value,st.now||st.rate,st.day,st.min,sky.falling(),$('#walkers').checked);
  } else midway_.on=false;
  if (!past && !mv.xOn && mv.x<.5 && !data() && treeUp(...today_())) spruce_.draw(st.min / 60, rt.depthTexture, NF.value);
  if (!past && !mv.xOn && mv.x<.5 && !st.mode) { if (steps_.draw(near.values(), occasion(...today_()), st.min / 60, rt.depthTexture, NF.value, small)) poke(); }
  sparks_.draw(rt.depthTexture,NF.value,rt.texture);
  if (!past && !mv.xOn && mv.x<.5) folk.draw(new Date(YEAR,0,st.day).getMonth(), rt.depthTexture, NF.value);
  if (!past && !mv.xOn && mv.x<.5) fauna.draw(focus(), rt.depthTexture, NF.value);
  if (!past && !mv.xOn && mv.x < .5 && !data()) fleet_.draw(rt.depthTexture, NF.value);
  if (paperShown()) paper.draw(rt.depthTexture, NF.value, W_, H_); else paper?.hush();
  lifeTags(); if (mv.ready && !past) { mv.draw(rt.depthTexture, NF.value, W_, H_, dt); if (!evening && vsel && !vsel.v.air && !vsel.v.ship) vtick(); if (mv.x > 0 && mv.x < 1) names(); }
  if (!evening && vsel?.v.ship) vtick();
  if (!mv.xOn && mv.x < .5) { const f = focus(), r = roads.ready ? roads.range(f) : 0; wet.draw(f, r, rt.depthTexture, NF.value); if (wet.version !== wetSeen) { wetSeen = wet.version; const on = !!wet.id; roads.flood(on ? wet.over : null); folk.flood(on ? wet.over : null); fauna.flood(on ? wet.over : null); mv.wet = on ? wet.over : null; mv.wetV = wet.version; mv.wetId = wet.id; mv.sea = wet.now?.sea ? wet.level : null; lift.uLift = wet.now?.sea ? wet.level(18200, 22000) : mv.tide; nowUI(); poke(); } } if (!mv.xOn && mv.x < .5) { if (!past) { air.draw(st.min * 60, rt.depthTexture, NF.value, vsel?.v.air); if (!evening && vsel?.v.air) vtick(); } if (soon) ahead.draw(focus(), st.min * 60, dow(0), rt.depthTexture, NF.value, W_, H_, st.mode === 6); if (!data()) sky.draw(st.walk ? 45 : st.d, rt.depthTexture, NF.value); } stats.shows = (stats.shows || 0) + 1;
}
const bench = n => { const q = window.requestAnimationFrame, b = new Uint8Array(4), g = R.getContext(), T = []; window.requestAnimationFrame = () => 0; for (let i = 0; i < n * 2; i++) { const t = performance.now(); if (i < n) dirty = true; else { dirty = false; lastMv = 0; } if (i < n) frame(t); else show(.016); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); T.push(performance.now() - t); } window.requestAnimationFrame = q; const md = a => a.sort((x, y) => x - y)[a.length >> 1]; return { full: +md(T.slice(0, n)).toFixed(1), moving: +md(T.slice(n)).toFixed(1), size: [canvas.width, canvas.height] }; };
// ---------- picking
const paperShown = () => !!paper && (paper.review || paper.rights) && !past() && !mv.xOn && mv.x < .5 && !painted() && !only.on && $('#intro').hidden;
const pk = new THREE.WebGLRenderTarget(9, 9, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), pb = new Uint8Array(324);
function pick(px, py) {
  setFut(!!ahead && (ahead.side === null || px > ahead.side * W_)); applyCam(); lodBoxes(1); cam.setViewOffset(W_, H_, px - 4, py - 4, 9, 9); pass('pick'); const out = [], D = i => (pb[i * 4] + pb[i * 4 + 1] * 256 + pb[i * 4 + 2] * 65536 + pb[i * 4 + 3] * 16777216); for (let w = 0; w < 2; w++) { Lw.value = w; R.setRenderTarget(pk); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(pk, 0, 0, 9, 9, pb); out.push(D(40)); } cam.clearViewOffset(); poke(); if (!out[1]) return null;
  const at = (i, j) => { const d = D((4 + j) * 9 + 4 + i); return d ? v3((px + i + .5) / W_ * 2 - 1, 1 - (py - j + .5) / H_ * 2, .5).unproject(cam).sub(cam.position).normalize().multiplyScalar(d / 50).add(cam.position) : null; }, v = at(0, 0), c = out[0], r = { x: v.x + C0, y: v.y + C0, z: v.z };
  { // which way the surface faces, from the pixels around it
    const side = (a, b) => { const p = at(...a), q = at(...b), A = p && v.clone().sub(p), B = q && q.clone().sub(v); return !A ? B : !B ? A : A.length() < B.length() ? A : B; }, a = side([-4, 0], [4, 0]), b = side([0, -4], [0, 4]); if (a && b) { const n = a.cross(b).normalize(); r.n = n.dot(v.clone().sub(cam.position)) > 0 ? n.negate() : n; } }
  if (c) {
    // A city tile fits in 14 bits. The next two bits distinguish the
    // three tree batches from buildings, which use slot zero.
    const code=Math.floor((c-1)/32768), slot=code>>14, t=code&16383;
    const tile=near.get(Math.floor(t/96)+'-'+t%96), id=(c-1)%32768;
    if(slot) r.tree=tile?.tree?.lookup(slot,id);
    else { r.tile=tile; r.id=id; }
  }
  return r;
}
function planeHit(px, py, z) { const v = v3((px + .5) / W_ * 2 - 1, 1 - (py + .5) / H_ * 2, .5).unproject(cam).sub(cam.position).normalize(); if (v.z > -.004) return null; const t = (z - cam.position.z) / v.z; if (t < 0 || t > st.d * 9 + 3000) return null; return { x: cam.position.x + v.x * t + C0, y: cam.position.y + v.y * t + C0 }; }
// ---------- moving about
const lim = () => { st.x = clamp(st.x, 200, 47600); st.y = clamp(st.y, -1200, 47000); st.d = clamp(st.d, 45, 92000); st.tilt = clamp(st.tilt, 4, 90); st.az = (st.az % 360 + 360) % 360; const z = groundZ(st.x, st.y); st.z += (z - st.z) * (st.d < 400 ? .5 : 1); hashSoon(); poke(); };
let fly = null; const keys = new Set();
function flyTo(o, ms) { const a = { ...st }; const dx = (o.x ?? st.x) - st.x, dy = (o.y ?? st.y) - st.y, far_ = Math.hypot(dx, dy), d1 = o.d ?? st.d; let da = (o.az ?? st.az) - st.az; da = ((da + 540) % 360) - 180; const up = Math.max(Math.max(st.d, d1), Math.min(26000, far_ * .9)); fly = { a, dx, dy, da, d1, t1: o.tilt ?? st.tilt, up, t0: performance.now(), ms: matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : ms ?? clamp(900 + far_ * .12, 900, 3400), then: o.then, bin: o.bin }; }
function occ(x, y) { const t = near.get((x / 500 | 0) + '-' + (y / 500 | 0)); if (!t || !t.info || !t.info.occ) return false; const i = Math.floor(x - t.i * 500), j = Math.floor(y - t.j * 500), k = j * 500 + i; return (t.info.occ[k >> 3] >> (k & 7)) & 1; }
folk.visitor = () => st.walk && !st.bus && st.pz == null ? [st.ex, st.ey, groundZ(st.ex, st.ey)] : null;
const bump = bumps({ near, ground: groundZ, beds: (x, y) => roads.beds(x, y), tables: (x, y) => $('#carts').checked ? roads.tables(x, y) : [], street: (x, y, r) => roads.solids(x, y, r), folk: (x, y, r) => folk.bodies(x, y, r), shows: () => { const now = U.uYr.value > 2500; return { trees: true, fences: now && yard.on, stoops: now && fronts.on }; } });
function step(dx, dy) {
  if (st.pz != null || st.bus) return;
  const n = Math.ceil(Math.hypot(dx, dy) / .25) || 1, shut = (a, b) => occ(a, b) || wetFoot(a, b);
  for (let i = 0; i < n; i++) { const [x, y] = bump.move(st.ex, st.ey, dx / n, dy / n, shut); if (x === st.ex && y === st.ey) break; st.ex = x; st.ey = y; }
  hashSoon(); poke();
}
// Hold to take a continuous, pedestrian-paced walk without needing a keyboard.
// Pointer capture keeps steering local to the button when a finger slides off it.
const stride = $('#stride');
let stroll = null;
const bike=bicycle(st,step,poke,hashSoon,(x,y,a)=>roads.lanes.heading(x,y,groundZ(x,y),a));
$('#bikeMode').onclick=()=>{
  if(!onFoot()) return;
  stopStroll(); keys.clear();
  if(!st.bike){
    const z=groundZ(st.ex,st.ey);
    const start=bikeStart(roads.bikePaths(),st.ex,st.ey,st.az,z,(x,y)=>occ(x,y)||wetFoot(x,y)||roads.sim.solid(x,y));
    if(start){st.ex=start.x; st.ey=start.y; st.az=start.az;}
    st.look=-3;
  }
  bike.set(!st.bike);
  hashSoon(); poke();
};
const onFoot = () => st.walk && !st.bus && st.pz == null;
function walkAhead(d) {
  const a = st.az * RAD;
  st.go = null;
  step(Math.sin(a)*d, Math.cos(a)*d);
}
function stopStroll() {
  if(st.bike) bike.brake();
  if (!stroll) return;
  stroll = null;
  stride.classList.remove('moving');
}
stride.addEventListener('pointerdown', e => {
  if (!onFoot() || e.button !== 0 || stroll) return;
  stride.setPointerCapture(e.pointerId);
  st.go = null;
  stroll = { id:e.pointerId, start:e.clientX, turn:0, since:performance.now() };
  stride.classList.add('moving');
});
stride.addEventListener('pointermove', e => {
  if (stroll?.id !== e.pointerId) return;
  const dx = e.clientX-stroll.start;
  stroll.turn = Math.sign(dx)*clamp((Math.abs(dx)-9)/48,0,1);
});
stride.addEventListener('pointerup', e => {
  if (stroll?.id !== e.pointerId) return;
  if (onFoot() && performance.now()-stroll.since < 180) walkAhead(.82);
  stopStroll();
});
for (const type of ['pointercancel','lostpointercapture']) stride.addEventListener(type, e => {
  if (stroll?.id === e.pointerId) stopStroll();
});
stride.addEventListener('contextmenu', e => e.preventDefault());
stride.addEventListener('click', e => { if (e.detail===0 && onFoot()) walkAhead(.82); });
addEventListener('blur', stopStroll);
document.addEventListener('visibilitychange', stopStroll);
function move(dt, t) {
  twoFingers();
  // Panning or zooming can cancel the camera flight before its callback runs.
  if (turnFlight && fly !== turnFlight) turnFlight.then();
  if (fly) { const u = clamp((t - fly.t0) / fly.ms, 0, 1), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, a = fly.a; st.x = a.x + fly.dx * e; st.y = a.y + fly.dy * e; const l = mix(Math.log(a.d), Math.log(fly.d1), e), hump = Math.sin(Math.PI * u) ** 2 * Math.max(0, Math.log(fly.up) - Math.max(Math.log(a.d), Math.log(fly.d1))); st.d = Math.exp(l + hump); st.az = a.az + fly.da * e; st.tilt = mix(a.tilt, fly.t1, e); lim(); if (u >= 1) { const f = fly.then; fly = null; f && f(); } }
  if (st.bike && onFoot()) {
    if(stroll && !stride.getClientRects().length) stopStroll();
    bike.move(dt,keys,stroll && t-stroll.since>=180 ? stroll.turn : null);
    return;
  }
  if (stroll) {
    if (!onFoot() || !stride.getClientRects().length || keys.size) stopStroll();
    else if (t-stroll.since >= 180) {
      st.az = (st.az+stroll.turn*65*dt+360)%360;
      walkAhead(dt*1.55);
    }
  }
  if (st.go) { const dx = st.go.x - st.ex, dy = st.go.y - st.ey, l = Math.hypot(dx, dy), s = Math.min(l, dt * clamp(l * 1.18, 1.7, 24)), x = st.ex, y = st.ey; if (l < .4) st.go = null; else { step(dx / l * s, dy / l * s); if (Math.hypot(st.ex - x, st.ey - y) < s * .2) st.go = null; } }
  if (!keys.size) return; const k = c => keys.has(c), f = (k('ArrowUp') || k('KeyW') ? 1 : 0) - (k('ArrowDown') || k('KeyS') ? 1 : 0), s = (k('ArrowRight') || k('KeyD') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') ? 1 : 0), r = (k('KeyE') ? 1 : 0) - (k('KeyQ') ? 1 : 0), a = st.az * RAD;
  if (st.walk) { const v = (k('ShiftLeft') || k('ShiftRight') ? 22 : 6) * dt / Math.max(1,Math.hypot(f,s)); if (r) { st.az = (st.az + r * 80 * dt + 360) % 360; hashSoon(); poke(); } if (f || s) { st.go = null; step((Math.sin(a) * f + Math.cos(a) * s) * v, (Math.cos(a) * f - Math.sin(a) * s) * v); } }
  else { const v = st.d * .75 * dt; if (f || s || r) { fly = null; if (f || s) st.fol = null; st.x += (Math.sin(a) * f + Math.cos(a) * s) * v; st.y += (Math.cos(a) * f - Math.sin(a) * s) * v; st.az += r * 60 * dt; } if (k('Equal') || k('Minus')) st.d *= Math.exp((k('Minus') ? 1 : -1) * dt * 1.4); lim(); }
}
const pts = new Map(); let g0 = null, moved = 0, lastTap = null;
// Two fingers, read once a frame so both have moved. Sliding them together turns and tilts the view. Twisting turns the city about the fingers, and pinching zooms.
let pair = null;
function twoFingers() {
  if (pts.size !== 2) { pair = null; return; }
  const [p, q] = [...pts.values()], now = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, l: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)), a: Math.atan2(p.y - q.y, p.x - q.x) };
  if (!pair) { pair = { from: [{ ...p }, { ...q }], was: now, start: now, kind: '', turned: 0, spin: false }; return; }
  const was = pair.was, twist = ((now.a - was.a) / RAD + 540) % 360 - 180; if (now.x === was.x && now.y === was.y && now.l === was.l && !twist) return;
  pair.was = now; pair.turned += twist; const dx = now.x - was.x, dy = now.y - was.y;
  if (st.walk) { st.az = (st.az - dx * .2 + 360) % 360; st.look = clamp(st.look + dy * .14, -80, 80); hashSoon(); poke(); return; }
  if (!pair.kind) {
    const [a, b] = pair.from.map((f, i) => { const g = [p, q][i]; return [g.x - f.x, g.y - f.y]; }), far = Math.max(Math.hypot(...a), Math.hypot(...b)); if (far < 9) return;
    pair.kind = Math.hypot(a[0] - b[0], a[1] - b[1]) < .55 * Math.hypot(a[0] + b[0], a[1] + b[1]) ? 'slide' : 'twist'; if (pair.kind === 'twist') pair.turned = 0;
  } else if (pair.kind === 'slide' && (Math.abs(Math.log(now.l / pair.start.l)) > .2 || Math.abs(pair.turned) > 14)) { pair.kind = 'twist'; pair.turned = 0; }
  if (pair.kind === 'slide') { st.az += dx * .3; st.tilt += dy * .34; lim(); return; }
  if (!pair.spin && Math.abs(pair.turned) > 5) pair.spin = true; about(was, now, was.l / now.l, pair.spin ? twist : 0);
}
// zoom by k and turn the city by some degrees clockwise, keeping the ground under one screen point beneath another
function about(from, to, k, turn) {
  applyCam(); const a = planeHit(from.x, from.y, st.z); st.d = clamp(st.d * clamp(k, .5, 2), 45, 92000); st.az -= turn; applyCam(); const b = a && planeHit(to.x, to.y, st.z);
  if (b) { st.x += clamp(a.x - b.x, -st.d, st.d); st.y += clamp(a.y - b.y, -st.d, st.d); } const z = st.z; lim(); if (b) st.z = z;
}
// A trackpad: slide two fingers sideways to turn, up or down to zoom. Each slide keeps to one or the other.
const pad = { t: 0, x: 0, y: 0, kind: '' };
function sideways(e) {
  const n = performance.now(), u = e.deltaMode ? 18 : 1; if (n - pad.t > 170) Object.assign(pad, { x: 0, y: 0, kind: '' }); pad.t = n; if (e.ctrlKey) return false;
  pad.x += Math.abs(e.deltaX) * u; pad.y += Math.abs(e.deltaY) * u; if (!pad.kind && pad.x + pad.y > 4) pad.kind = pad.x > pad.y * 1.3 ? 'turn' : 'zoom'; if (pad.kind !== 'turn') return false;
  st.az = (st.az - clamp(e.deltaX * u, -160, 160) * .2 + 360) % 360; fly = null; if (st.walk) { hashSoon(); poke(); } else lim(); return true;
}
// Safari reports a trackpad pinch or twist this way. Chrome and Firefox report a pinch as scrolling and don't report a twist.
let twist = null;
canvas.addEventListener('gesturestart', e => { e.preventDefault(); twist = { s: 1, r: 0, on: false }; });
canvas.addEventListener('gestureend', e => { e.preventDefault(); twist = null; });
canvas.addEventListener('gesturechange', e => { e.preventDefault(); if (!twist || pts.size || film?.on) return; if (!twist.on && Math.abs(e.rotation) > 5) { twist.on = true; twist.r = e.rotation; } const turn = twist.on ? e.rotation - twist.r : 0, k = twist.s / e.scale; if (twist.on) twist.r = e.rotation; twist.s = e.scale; fly = null; if (st.walk) { st.az = (st.az - turn + 360) % 360; hashSoon(); poke(); } else about({ x: e.clientX, y: e.clientY }, { x: e.clientX, y: e.clientY }, k, turn); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => { if (film?.on) return film.stop(); if (st.walk) { st.go = null; stopStroll(); } canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); canvas.focus({ preventScroll: true }); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); fly = null; pendBin = 0; if (pts.size === 1) { moved = 0; g0 = { rot: e.button === 2 || e.ctrlKey || e.shiftKey || e.metaKey || e.button === 1, t: performance.now() }; if (!st.walk && !g0.rot) { applyCam(); g0.w = planeHit(e.clientX, e.clientY, st.z); } } else g0 = null; closeMenus(); });
canvas.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) { if (meas) hoverMeas(e); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 5 && g0) { if (st.walk) { st.az -= dx * .16; st.look = clamp(st.look + dy * .14, -80, 80); st.az = (st.az + 360) % 360; hashSoon(); poke(); } else if (g0.rot) { st.az += dx * .28; st.tilt += dy * .22; lim(); } else { if (st.fol) { st.fol = null; vbtn(); } applyCam(); const h = g0.w && planeHit(e.clientX, e.clientY, st.z); if (h) { const mx = clamp(g0.w.x - h.x, -st.d, st.d), my = clamp(g0.w.y - h.y, -st.d, st.d); st.x += mx; st.y += my; } else { const a = st.az * RAD, k = st.d / U.uPx.value; st.x -= (Math.cos(a) * dx + Math.sin(a) * -dy * 1.5) * k; st.y -= (-Math.sin(a) * dx + Math.cos(a) * -dy * 1.5) * k; } const z = st.z; lim(); st.z = z; } } p.x = e.clientX; p.y = e.clientY; }
  else if (pts.size === 2) { p.x = e.clientX; p.y = e.clientY; moved += 9; }
});
const up = e => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (p && !pts.size && moved <= 6 && e.type === 'pointerup' && g0 && !g0.rot) tap(e.clientX, e.clientY); if (!pts.size) g0 = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (film?.on) return; if (sideways(e)) return; if (st.walk && st.pz != null) { const n = performance.now(); if (n - (st.pt || 0) > 160 && Math.abs(e.deltaY) > 3) { st.pt = n; tool.height(e.deltaY < 0 ? 1 : -1); } return; } if (st.walk) { st.go = null; const a = st.az * RAD, v = -clamp(e.deltaY, -120, 120) * .04; step(Math.sin(a) * v, Math.cos(a) * v); return; } fly = null; applyCam(); const k = Math.exp(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -240, 240) * (e.ctrlKey ? .009 : .0016)), h = planeHit(e.clientX, e.clientY, st.z), d = st.d; st.d = clamp(d * k, 45, 92000); const q = 1 - st.d / d; if (h) { st.x += (h.x - st.x) * q; st.y += (h.y - st.y) * q; } lim(); }, { passive: false });
addEventListener('keydown', () => canvas.classList.remove('held'), true);
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || $('dialog[open]')) return;
  if (film?.on) { if (e.key === 'Escape') film.stop(); return; }
  if (e.key === 'Escape') {
    if (st.bus) busOff();
    else if ($('.pan.on')) $('.pan.on .x').click();
    else if (meas) setMeas(false);
    else if (!$('#card').hidden) select(null);
    else if (st.walk) setWalk(false);
    else if (mv.xOn) $('#bSub').click();
    return;
  }
  if (e.target.matches('input,select,textarea,[role=slider]') || e.target.closest('.pan,#card') && e.key.startsWith('Arrow')) return;
  if (st.bus || rideOn()) return;
  if (st.bike && e.code==='Space' && !e.target.closest('button,a')) { e.preventDefault(); keys.add(e.code); return; }
  if (e.key === '/') { e.preventDefault(); $('#q').focus(); return; }
  if (e.key === '?') return $('#help').click();
  if (e.code === 'KeyH') return $('#home').click();
  if (e.code === 'KeyN') return $('#north').click();
  if (/^(Arrow|Key[WASDQE]$|Shift|Equal|Minus)/.test(e.code)) {
    keys.add(e.code);
    if (e.code.startsWith('Arrow')) e.preventDefault();
  }
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
function tap(x, y) {
  if (st.bus) return;
  asks++;
  if (!meas && !painted()) {
    const spot=names_.hit(x,y);
    if (spot) {
      lastTap=null;
      return visit(spot);
    }
  }
  const now = performance.now(), dbl = lastTap && now - lastTap.now < 330 && Math.hypot(x-lastTap.x,y-lastTap.y)<20; lastTap = dbl ? null : {x,y,now}; const h = painted() ? null : pick(x, y); if (!meas) { const l = !painted() && LB.find(b => x > b[0] && x < b[2] && y > b[1] - 5 && y < b[3] + 5); if (l) return l[4].pen ? pcard(l[4]) : scard(l[4]); const lp = !painted() && lifeHit(x, y, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (lp) return vcard({ life: lp }); const v = mv.hit(x, y, W_, H_, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (v) return vcard(v); if (painted()) return select(null); if (only.on) {
    const dot=only.hit(x,y);
    if (dot) {
      select(null);
      if (!dot.bin) return void graveNear(dot.x,dot.y).then(g=>{ if (g) flyTo({x:g.x,y:g.y,d:g.d,tilt:52,then:()=>showGrave(g)}); }).catch(()=>notify('This cemetery’s details couldn’t load.'));
      return flyTo({x:dot.x,y:dot.y,tilt:45,d:780,then:()=>{
        pendAt={x:dot.x,y:dot.y}; pendBin=dot.bin; trySelectBin();
      }});
    }
    const station = stationAt(x,y); if (station) return scard(station);
  } else { const un = paper?.rights && paperShown() && paper.hit(x, y, W_, H_, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (un) return rightsCard(un); const fu = ahead?.on && !mv.xOn && !data() && !past() && ahead.hit(x, y, W_, H_, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (fu) return futureCard(fu); const a = !mv.xOn && air.on && air.hit(x, y, W_, H_, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (a) return vcard({ air: a }); const sh_ = !data() && !mv.xOn && mv.x < .5 && fleet_.on && fleet_.hit(x, y, W_, H_, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (sh_) return vcard({ ship: sh_ }); const mq = !mv.xOn && signs_.hit(x, y, W_, H_, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (mq) return ocard(mq); const s = stationAt(x, y); if (s) return scard(s); const bo = !mv.xOn && boards_.hit(x, y, W_, H_, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (bo) return ocard(bo); const o = !mv.xOn && roads.hit(x, y, W_, H_, h ? Math.hypot(h.x - C0 - cam.position.x, h.y - C0 - cam.position.y, h.z - cam.position.z) : 1e9); if (o) return o.rider ? vcard({ rider: o.rider }) : ocard(o); const q = wet.showSensors && !mv.xOn && wet.hit(x, y, W_, H_); if (q) return qcard(q); } } if (meas) { if (h) addMeas(h); return; } if (!h) return select(null);
  if (dbl && !st.walk) { flyTo({ x: h.x, y: h.y, d: Math.max(120, st.d * .4) }, 800); return; }
  // The trees in a cemetery cover much of it, so they answer only up close, and closer still in a small churchyard.
  if (!st.walk && !mv.xOn && !wet.id && !U.uElev.value && st.d<14000 && (h.tree || !(h.tile?.info && h.id<h.tile.info.bin.length))) {
    const asked=asks;
    return void graveAt(h.x,h.y).then(g=>{ if (asked===asks) g && !(h.tree && st.d<Math.min(300,g.d*.4)) && (!past() || !g.f || g.f<=U.uYr.value) ? showGrave(g) : land(h); });
  }
  land(h);
}
let asks=0;
function showGrave(g) { select(null); graveCard(g,$('#card'),esc,()=>select(null)); }
// A tap on one of Coney Island's rides. Only when nothing nearer was hit.
function rideCard(r) {
  select(null);
  const open=ridesOpen(st.day),card=$('#card'),entry=rideGuide.find(o=>o.name===r.n);
  card.innerHTML='<button class="x" aria-label="Close">Close</button><h2>'+esc(r.n)+'</h2><p class="sub">Coney Island ride</p>'+(r.note?'<p>'+esc(r.note)+'</p>':'')+
    (open?'':'<dl><dt>Season</dt><dd>Closed for the season. The model runs the rides from late March to late October</dd></dl>')+
    '<p class="how">Placed from the city’s 2024 aerial photo and <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>. Its details, colors and motion are approximate.</p>';
  if(entry){
    const link=document.createElement('a');
    link.textContent='See this ride in 16 bits';link.href=pixelURL('coney',entry.id);
    card.append(link)
  }
  card.hidden=false; card.scrollTop=0; $('#card .x').onclick=()=>select(null);
}
function land(h) {
  if (midway_.on && !st.mode) { const o=cam.position,v=v3(h.x-C0,h.y-C0,h.z).sub(o),l=v.length(),r=midway_.pick(o,v.normalize()); if (r && r.t<l+4) return rideCard(r); }
  if (h.tree && !st.mode && !mv.xOn && !past() && !wet.id && !U.uElev.value) return treeCard(h.tree);
  if (h.tile?.info && h.id < h.tile.info.bin.length) select(h.tile, h.id, h); else if (st.walk) { if (st.bike) { st.az=(360+Math.atan2(h.x-st.ex,h.y-st.ey)/RAD)%360; hashSoon(); poke(); } else if (st.pz == null) st.go = h; } else if ((U.uElev.value || wet.id || st.d < 1700) && st.d < 9000 && (groundZ(h.x, h.y) > .2 || wet.id && wet.at(h.x, h.y))) gcard(h); else { select(null); if (st.d > 5200 || !near.size || Math.hypot(h.x-st.x,h.y-st.y)>nearR()) flyTo({ x: h.x, y: h.y, d: Math.max(1500, st.d * .3) }, 1300); }
}
// ---------- a building's record
let sel = null, pendBin = 0, pendAt = null, vsel = null; const det = new Map();
function details(t) {
  if(!t.details) t.details=work({t:'json',url:'d/'+t.k+'.bin'}).catch(e=>{t.details=null;throw e;});
  return t.details;
}
// opened after the city's records of its lot were written: year, walls
const OPENED_IN = { 4615049: [2018, 'Terra cotta louvers and panels, drawn from photographs'], 4595628: [2016, 'Fabric strips on steel, drawn from photographs'] };
// the outer courts of the national tennis center: a plain title, and what the drawing stands on
const COURTS = Object.fromEntries([...[4620016, 4557971, 4557997, 4558007, 4593843, 4619997, 4619991, 4619993, 4619994, 4619995, 4619996, 4595627, 4619992].map(b => [b, ['Tennis court and stands', 'Metal bleachers, drawn from an aerial photograph']]), [4595629, ['Practice courts', 'Fence, drawn from an aerial photograph']], [4595626, ['Court 17', 'Round stands, drawn from an aerial photograph']], [4558027, ['Food stand', 'Brick, estimated. The tables and tents around it are drawn from an aerial photograph']], [4539544, ['Indoor tennis center', 'Light panels, estimated']]]);
const BAD = new Set([4558027, 1023728, 1025451, 1090495, 4003487, 3329438, 1043902, 1028714, 1082634, 1000811, 1016046, 1085493, 1022577, 1043853, 1035406, 1023455, 1085588, 1081693, 1085695, 3000250, 3392981, 1087080, 1013572]);
let SHED = null; const sheds = () => SHED ??= fetch('https://joshgreenman1973.github.io/nyc-sidewalk-sheds/data/sheds.json').then(r => r.ok ? r.json() : []).then(a => new Map(a.map(x => [+x.bin, x]))).catch(() => new Map()), apd = s => { const [y, m, d] = s.split('-').map(Number); return `${MO[m - 1]} ${d}, ${y}`; };
function LL(x, y) { let o = -73.95, a = 40.7; for (let i = 0; i < 6; i++) { const p = PJ(o, a), k = 111120; o += (x - p.x) / (k * Math.cos(a * RAD)); a += (y - p.y) / k; } return [a.toFixed(6), o.toFixed(6)]; } // model metres to latitude and longitude
let expandCard;
async function select(t, id, at) {
  if (vsel?.playing && !st.now && st.rate === 60) pauseAt(st.min);
  if ($('#card').classList.contains('folded')) expandCard();
  vsel = null; st.fol = null; pendBin = 0; wet.pick = null; hashSoon(); if (sel && sel.t.b) sel.t.b.set.uSel = -9; if (sel?.t.shop?.uni) sel.t.shop.uni.uSel = -9; poke(); if (!t) { sel = null; $('#card').hidden = true; return; } sel = { t, id, at }; if (t.b) t.b.set.uSel = id; if (t.shop?.uni) t.shop.uni.uSel = id; const I = t.info, i = id; let D = det.get(t.k); if (!D) { try {
    const near = work({ t: 'json', url: `about/${t.k}.bin` }).catch(() => null); D = await details(t); D.about = await near;
    if(det.size >= 24) det.delete(det.keys().next().value);
    det.set(t.k,D);
  } catch { D=[]; notify('Only survey details are available for this building.'); } } if (!sel || sel.t !== t || sel.id !== id) return;
  const [addr, nm, mt, arch, style, ld, hd, bbl, units, folks, fk] = D[i] || [], src = I.src[i] & 3, ev = I.src[i] >> 2 & 3, main = I.src[i] >> 4 & 1, top = I.top[i], gr = I.gr[i] / 20, base = I.base[i] / 20, hgt = top - gr, err = I.err[i], cls = man.classes[I.cls[i]] || '', yr = I.year[i], fl = (I.fl[i] & 65535) / 10, tower = towerNotes[I.bin[i]], T = tower ? tower[0] : COURTS[I.bin[i]] ? COURTS[I.bin[i]][0] : I.bin[i] === QM ? 'Queens Museum' : nm ? tc(nm) : addr ? ord(tc(addr)) : 'Building ' + I.bin[i], rows = [];
  const kind = I.fc[i] === 1 ? 'Garage or outbuilding' : cls === 'H8' ? 'Dormitory' : cls === 'I6' ? 'Nursing home' : nm && cls[0] === 'V' ? '' : CL[cls[0]]; const sub = [(nm || tower || I.bin[i] === QM) && addr && (!tower || tc(addr) !== T) ? ord(tc(addr)) : '', kind, yr >= 1950 ? (main ? 'built ' : 'lot built ') + yr : ''].filter(Boolean).join('. ').replace(/\. built/, ', built').replace(/\. lot built/, ', lot built');
  // about how many people live here, from the 2020 census; see the method page
  const live = fk === 5 ? ['People living here', 'The 2020 census counted about 3,400 people on Rikers Island, nearly all of them in jail. It gives no figures by building'] : folks ? ['People living here', `About ${folks.toLocaleString()}${fk === 1 ? ' when full. It was built after the 2020 census' : fk === 2 ? ', counting student housing' : fk === 3 ? ', counting a nursing home' : fk === 4 ? ', nearly all of them in jail' : fk === 6 ? ', going by homes on this block' : ''}`] : null; if (live) rows.push(live);
  if (units > 0) rows.push(['Homes on lot', units.toLocaleString()]);
  rows.push(['Height', `${ft(hgt)} feet (${hgt.toFixed(1)} m) to its ${COURTS[I.bin[i]] && I.bin[i] !== 4539544 && I.bin[i] !== 4595629 && I.bin[i] !== 4558027 ? 'tallest light pole. That height is an estimate' : src === 2 ? 'highest surveyed point, spires and masts included' : src === 3 ? 'highest point' : 'highest roof'}`]); rows.push(['Ground', `${ft(base + gr)} feet above sea level`]); if (wet.id) { const w = await wetWalls(t, i); if (!sel || sel.t !== t || sel.id !== id) return; if (w) rows.push(w); } if (fl) rows.push(['Floors', String(fl)]); if (mt && !/determin/i.test(mt)) rows.push(['Material', mt.replace(/;.*/, '').toLowerCase().replace(/^./, c => c.toUpperCase()) + ', per the city’s landmarks file']); if (arch && !/determin/i.test(arch)) rows.push(['Architect', arch]); if (towerAddresses[I.bin[i]]) rows.push(['Also known as',towerAddresses[I.bin[i]].map(a=>ord(tc(a))).join(', ')]); if (OPENED_IN[I.bin[i]]) rows.push(['Walls', OPENED_IN[I.bin[i]][1]]); else if (COURTS[I.bin[i]]) rows.push(['Walls', COURTS[I.bin[i]][1]]); else if (tower) rows.push(['Walls', tower[1] + ' (illustrated)']); else if (t.info.mat[i] > 15 && !mt) rows.push(['Walls', wallText(t.info.mat[i])]); if (style && !/determin/i.test(style)) rows.push(['Style',style]);
  const lms = D.about?.l[i] || []; if (lms.length) rows.push(['Landmark', `${lms[0][0]}, designated ${designated(lms[0][1])}${hd && !/individual/i.test(hd) ? '. ' + hd : ''}`]); else if (hd) rows.push(['Landmark',hd]); if (lms[0]?.[3] && !(arch && !/determin/i.test(arch))) rows.push(['Architect and style', lms[0][3].replace(' · ', '. ')]); rows.unshift(...placeRows(D.about?.p[i]));
  { const l = !past() && spires_.row(I.bin[i]); if (l) rows.push(l); const q = !past() && (floodRow(I.bin[i]) || (COURTS[I.bin[i]] && ![4558027, 4539544].includes(I.bin[i]) || [4467715, 4615049, 4595628].includes(I.bin[i])) && courtRow(I.bin[i])); if (q) rows.push(q); }
  if (I.bin[i] < 6e6) rows.push(['Building ID',String(I.bin[i])]);
  { const e = main ? t.yard?.known?.get(I.bin[i]) : null; if (e != null) rows.push(['Fire escape', e ? 'Mentioned in a city housing violation. Its position is approximate' : 'Estimated from the building’s type, height and age']); }
  if (I.tank[i]) rows.push(['Water tanks', `${I.tank[i]} on file with the city. The model draws a tank only where the laser scan shows one`]); if ((I.bin[i] === 3347224 || I.bin[i] === 3326898) && !ridesOpen(st.day)) rows.push(['Season', 'Closed for the season. The model runs the ride from late March to late October']); if (OPENED_IN[I.bin[i]]) rows.push(['Opened', String(OPENED_IN[I.bin[i]][0])]); else if (BAD.has(I.bin[i])) rows.push(['Year built', 'Not shown. The recorded year can’t be right']); else if (yr > 1700 && yr < 1950 && +bbl !== 2026050040) rows.push(['Year on file', `${yr}${main ? '' : ' for the whole lot'}. City records are very unreliable before the mid-20th century`]); if (bbl === '2026050040' || +bbl === 2026050040) rows.push(['Year built', yr > 1700 ? String(yr) : 'Not shown. The city’s file dates nearly every building on Rikers Island to 1933, but its jails opened over decades, starting in 1932']);
  if (paper && paperShown()) { const r = paper.rights && rightsRow(paper.lot(I.bin[i])); if (r) rows.push(r); const p = at && paper.review && paper.at(at.x, at.y); if (p) rows.unshift(['Proposal here', `${paperLib.short(p)}. ${paperLib.stage(p)}. Tap the pink label for more`]); }
  const how = I.bin[i] === 3429697 ? 'The steps toward the canal follow published images of 450 Union Street. The city lists this lot at 307 Bond Street.' : src === 3 ? ['Shape rebuilt from the readings of the 2017 laser scan.', 'Shape assembled from the pieces of this building that OpenStreetMap contributors have mapped.', 'Shape drawn from published dimensions or photographs, on the city’s outline.', 'No map had this building at its full height, so its height comes from the plans its builder filed with the Department of Buildings. Its outline comes from the city or OpenStreetMap or, where neither has one, is estimated from the tax lot and the floor area filed.'][ev] : src === 1 ? 'Outline from the city’s current building file. It was built or altered after the 2014 survey, so it has a single height, not roof tiers.' : src === 2 ? 'Free-form shape from the city’s 2014 aerial survey.' : 'Roof tiers and walls from the city’s 2014 aerial survey.', how2 = src === 3 ? '' : ev === 2 ? ' Roof slope recovered from the 2017 laser scan.' : ev === 1 ? ' Roof height corrected from the 2017 laser scan, which disagreed with the survey.' : '';
  const chk = I.bin[i] === 3429697 ? 'The base and setbacks are approximate.' : src === 3 ? err <= 100 ? `As a test, some laser readings were left out of the work: ${err} percent of those on the roof fall within 1 m of this shape.` : err === 126 ? 'The 2017 laser scan couldn’t be used to check it. ' + (ev === 2 ? 'The heights where its sides step back were read from photographs, and the height of its base is a guess.' : 'The height of its lowest floors is estimated from the lot’s floor area.') : ev ? 'The 2017 laser scan couldn’t be used to check it.' : 'Sculpture, latticework and railings are simplified.' : err === 127 ? 'The laser scan has too few clean readings here to check it.' : Math.abs(err / 20) < .1 ? 'Survey and laser agree within 10 cm.' : `The 2014 survey reads ${Math.abs(err / 20).toFixed(1)} m ${err > 0 ? 'higher' : 'lower'} than the 2017 laser.`;
  const q = encodeURIComponent, url = `https://github.com/joshgreenman1973/not-so-big-city/issues/new?title=${q('Correction: ' + T)}&body=${q(`Building number (BIN): ${I.bin[i]}\nLot (BBL): ${bbl || 'Unknown'}\n\nWhat is wrong, and how do you know?\n`)}`;
  const g = at && LL(at.x, at.y), more = g ? `<a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${g[0]},${g[1]}" target="_blank" rel="noopener">Street View</a><a href="https://joshgreenman1973.github.io/nyc-everything-map/#${g[0]},${g[1]}" target="_blank" rel="noopener">What’s around it</a><a href="https://nyc-building-age.vercel.app/#c=${(+g[1]).toFixed(5)},${(+g[0]).toFixed(5)}&z=17" target="_blank" rel="noopener">See it in Every Building</a>` : '';
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(T)}</h2><p class="sub">${esc(sub)}</p>${addr && I.fc[i] !== 1 ? `<p class="one"><a class="ap" href="address.html?t=${t.k}&b=${I.bin[i]}">Sun, flooding, people and districts at this address</a></p>` : ''}<dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl><p class="how">${how}${how2} ${chk}</p>${I.bin[i] === ESB ? '<p class="one"><a href="https://www.esbnyc.com/about/tower-lights/calendar" target="_blank" rel="noopener">See the building’s light calendar ↗</a></p>' : ''}${tower ? `<p class="one"><a href="${esc(tower[2])}" target="_blank" rel="noopener">See construction photos on New York YIMBY ↗</a></p>` : ''}${folks ? `<p class="how">The number of people is an estimate. ${fk === 1 ? 'It multiplies the building’s homes by the people per home nearby in the 2020 census.' : 'The 2020 census counts people by block, and this model shares each block’s count among its buildings, mostly by number of homes.'} <a href="method.html#residents">How it works</a></p>` : ''}<p class="links">${bbl ? `<a href="https://zola.planning.nyc.gov/bbl/${bbl}" target="_blank" rel="noopener">City property record</a>` : ''}${lms[0]?.[2] ? `<a href="${esc(lms[0][2])}" target="_blank" rel="noopener">Landmark designation report</a>` : ''}${g && yr > 1700 && yr <= 1940 ? `<a href="https://1940s.nyc/map#18/${(+g[0]).toFixed(5)}/${(+g[1]).toFixed(5)}" target="_blank" rel="noopener">This block in 1940s tax photos</a>` : ''}${more}<a href="${url}" target="_blank" rel="noopener">Report an error</a></p>`; if (at?.n) { $('#card dl').insertAdjacentHTML('beforebegin', `<p class="acts"><button>${at.n.z > .6 ? 'View from this roof' : 'View from this window'}</button></p>`); $('#card .acts button').onclick = () => tool.perch(at, { tile: t, id }); } if (I.bin[i] === QM) { let p = $('#card .acts'); if (!p) { $('#card dl').insertAdjacentHTML('beforebegin', '<p class="acts"></p>'); p = $('#card .acts'); } const b = document.createElement('button'); b.textContent = 'Look inside'; b.onclick = () => backOut(5.6); p.append(b); } $('#card').hidden = false; $('#card').scrollTop=0; $('#card .x').onclick = () => select(null);
  const room=({1035381:'grand-central',1046946:'guggenheim',1034194:'library',1022633:'lyceum'})[I.bin[i]];
  if(room) {
    const button=document.createElement('button');
    button.className='doorway'; button.textContent='Go inside →';
    button.onclick=()=>enterRoom(room);
    $('#card .sub').after(button);
  }
  sel.cardReady=true;
  addressTime();
  if(t.front?.doors?.length && t.b && fronts.on && !st.mode) loadNumbers(t);
  entranceLink();
  refreshShops();
  const bk = I.shed?.[i], iso = d => new Date(Date.UTC(2000, 0, 1 + d)).toISOString().slice(0, 10), sh = (await sheds()).get(I.bin[i]) || bk && { first: iso(bk[0]), exp: iso(bk[1]) }; if (sh && sel && sel.t === t && sel.id === id && !$('#card .shed')) $('#card dl').insertAdjacentHTML('beforeend', `<dt class="shed">Sidewalk shed</dt><dd>${esc(`Under permit since ${apd(sh.first)}. The current permit runs to ${apd(sh.exp)}${bk ? '. The permit names the building, not the walls, so where the model puts it is an estimate' : ''}`)}</dd>`);
}
function refreshShops() {
  if(!sel?.cardReady || $('#card').hidden) return;
  const {t,id:i}=sel;
  $('#shopDetails')?.remove();
  const S = (t.shop?.list || []).filter(s => s.bin === t.info.bin[i]); if (S.length && shopOn && !past()) {
    const today = dow(0), seen = new Set(), named = S.filter(s => s.name && !seen.has(s.name) && seen.add(s.name)), empty = S.filter(s => s.kind === 'vacant' && !s.name), rest = S.filter(s => !s.name && s.kind !== 'vacant' && !s.corner), when = m => { const q = ((m % 1440) + 1440) % 1440; return q === 0 ? 'midnight' : q === 720 ? 'noon' : hm(q); };
    const line = (s,index) => { const a = s.t && shop.span(s, today), k = shop.kind(s); return `<li><button type="button" data-shop="${index}" title="See this storefront">${esc(s.name)}</button><span>${esc([k && k[0].toUpperCase() + k.slice(1), s.kind==='vacant'?'vacant':s.open?'open in model':'closed in model', s.t ? !a ? s.open ? 'open from yesterday' : 'closed today' : a[1] - a[0] >= 1440 ? 'posted hours: open all day' : `posted hours today: ${when(a[0])} to ${when(a[1])}${a[1]>1440?' next day':''}` : ''].filter(Boolean).join(', '))}</span></li>`; };
    const n = empty.length + rest.length, more = [named.length > 8 && `${named.length - 8} more with names`, empty.length && `${empty.length} vacant at the end of 2025`, rest.length && `${rest.length} with no name on record`].filter(Boolean).join(', '), from = [...new Set(S.filter(s => s.kind !== 'vacant' || s.name).map(s => s.src))].sort((a, b) => a - b).map(q => shop.SRC[q]);
    $('#card dl').insertAdjacentHTML('afterend', `<section id="shopDetails"><h3>At street level</h3><ul class="shops">${named.slice(0, 8).map(line).join('')}${more ? `<li><span>${esc(more[0].toUpperCase() + more.slice(1))}</span></li>` : ''}</ul><p class="how">From ${esc((from.length ? from : ['the storefront registry']).join(', ').replace(/, ([^,]*)$/, ' and $1'))}. Listings can be out of date. The signs, colors and window displays are invented to suit each kind of shop. <a href="method.html#storefronts">How it works</a></p></section>`);
    for(const b of document.querySelectorAll('#shopDetails [data-shop]')) {
      const item=named[+b.dataset.shop];
      b.onclick=()=>visit(item);
    }
  }
}
// ---------- the ground, flooding and flood sensors
const BAND = [, '4 inches to a foot', 'A foot or more', 'Under water'], rain = () => wet.now?.kind === 'rain', FLOOD = {
  r1: ['Rain at 1.77 inches an hour, today’s sea level', 'The city calls this a limited flood.'], r2: ['Rain at 2.13 inches an hour, today’s sea level', 'The city calls this a moderate flood.'], r3: ['Rain at 2.13 inches an hour, 2050s sea level', 'The city calls this a moderate flood. It adds high tides with the sea 30 inches higher, a high estimate for the 2050s.'], r4: ['Rain at 3.66 inches an hour, 2080s sea level', 'The city calls this an extreme flood. It adds high tides with the sea 58 inches higher, a high estimate for the 2080s.'],
  t50: ['A normal high tide in the 2050s', 'No storm. It assumes the sea rises 23 inches, near the top of the range the city’s climate panel gave in 2024.'], t80: ['A normal high tide in the 2080s', 'No storm. It assumes the sea rises 45 inches, near the top of the range the city’s climate panel gave in 2024.'], t100: ['A normal high tide in 2100', 'No storm. It assumes the sea rises 65 inches, near the top of the range the city’s climate panel gave in 2024.'], sandy: ['Hurricane Sandy, Oct. 29, 2012', 'The area the storm surge covered, mapped after the storm.'] };
const inch = m => { const i = m / .0254; return i < 11.5 ? `about ${Math.max(1, Math.round(i))} inches` : `about ${(Math.round(i / 6) / 2).toString().replace('.5', '½').replace(/^0½/, '½')} ${i < 15 ? 'foot' : 'feet'}`; };
function wetRow(q, z) { if (!q) return ['Flooding', 'None mapped here']; const d = q.z - z; return ['Flooding', q.band === 3 ? `Under water, ${inch(Math.max(.03, d))} by this model’s estimate` : `${BAND[q.band]}, by the city’s model`]; }
async function wetWalls(t, id) {
  const R = t.info.rim, X = [], x0 = t.i * 500, y0 = t.j * 500; let a = 1e9, b = 1e9, c = -1e9, d = -1e9, band = 0, deep = 0; for (let i = 0; i < R.length; i += 3) if (R[i] === id) { const x = R[i + 1] / 20 + x0, y = R[i + 2] / 20 + y0; X.push([x, y]); a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } if (!X.length) return null;
  await wet.whole(a, b, c, d); for (const [x, y] of X) { const w = wet.at(x, y); if (!w) continue; band = Math.max(band, w.band); deep = Math.max(deep, w.z - groundZ(x, y)); } return ['Flooding', !band ? 'None mapped at its walls' : band === 3 ? `Water at its walls, up to ${inch(Math.max(.03, deep))} by this model’s estimate` : `Water at its walls, ${band === 2 ? 'a foot or more' : BAND[1]} by the city’s model`];
}
let POOLS = null; // the city's outdoor pools
const pools = () => POOLS ??= fetch('pools.json').then(r => r.json()).catch(() => []);
async function poolAt(x, y) {
  const inside = (r, a, b) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > b !== r[j + 1] > b && a < (r[j] - r[i]) * (b - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  return (await pools()).find(p => p[3].some(r => inside(r, x * 10, y * 10)));
}
function poolRows([name, type, area]) {
  const S = season(st.day), cp = name === 'Gottesman Pool', size = { Mini: 'Mini', Intermediate: 'Intermediate', Large: 'Large', Olympic: 'Olympic', Wading: 'Wading pool', Diving: 'Diving pool' }[type.split(' &')[0]] + (type.includes('&') ? ', with a diving pool' : '');
  const shut = /Haffen/.test(name) ? 'Closed for reconstruction that began in April' : /Dapolito/.test(name) ? 'Closed because of the building’s condition' : '', late = /^Red Hook/.test(name);
  return [['Type', size.replace(/^(Mini|Intermediate|Large|Olympic)/, '$1 outdoor pool').replace(/^(Wading|Diving) pool/, 'Outdoor $1 pool').replace(/Outdoor (W|D)/, (m, c) => 'Outdoor ' + c.toLowerCase())], ['Size', `About ${(Math.round(area * 10.764 / 50) * 50).toLocaleString('en-US')} square feet`], cp ? ['Through the year', 'A pool in summer, an ice rink in winter and a lawn in between'] : ['Season', shut ? shut + ', so it didn’t open in 2026' : late ? 'July 18 to Sept. 13 in 2026. Repairs delayed it.' : `June 27 to ${type === 'Mini' ? 'Sept. 7' : 'Sept. 13'} in 2026`], ...(cp ? [] : [['Now', shut || late && S === 1 && st.day < 199 ? 'Shown empty' : S === 1 ? 'Shown filled' : 'Shown empty, which is a guess: the city doesn’t say how it leaves each pool in the off-season']])];
}
// Picking yields a row of the tree inventory, even through the separate
// canopy and trunk draws. A laser return alone cannot tell us the species.
function treeCard(tree) {
  select(null);
  const recorded = tree.source < 2, name = recorded && SPECIES[tree.species];
  const title = name ? name.charAt(0).toUpperCase()+name.slice(1) : 'Tree canopy';
  const rows = [
    ['Height', 'About '+Math.round(tree.height*3.28084)+' ft ('+tree.height.toFixed(1)+' m)'],
    ['Crown width', 'About '+Math.round(tree.radius*6.56168)+' ft across']
  ];
  if (recorded && tree.diameter) rows.push(['Trunk diameter', tree.diameter+' in']);
  if (!name) rows.push(['Species','Unknown']);
  const source = recorded ?
    'Tree record from the <a href="https://data.cityofnewyork.us/d/hn5i-inap" target="_blank" rel="noopener">NYC Parks tree inventory</a>. '+
    (tree.source===1?'Height estimated from trunk size.':'Height from the 2017 laser survey.') :
    tree.source===3 ? 'Young tree drawn from photographs of a park built since the city’s last count. Its exact place and size are guesses.' :
    'This canopy appears in the 2017 laser survey. It could be a tree, part of a larger crown or a tall shrub.';
  const card=$('#card');
  card.innerHTML='<button class="x" aria-label="Close">Close</button><h2>'+esc(title)+'</h2>'+
    '<p class="sub">'+(recorded?'NYC Parks inventory':tree.source===3?'Newly planted':'Laser survey only')+'</p>'+
    '<dl>'+rows.map(([a,b])=>'<dt>'+a+'</dt><dd>'+esc(b)+'</dd>').join('')+'</dl>'+
    '<p class="how">'+source+' Crown shape and width are approximate.</p>';
  card.hidden=false; card.scrollTop=0; $('#card .x').onclick=()=>select(null);
}
async function gcard(h) {
  select(null); const pl = await poolAt(h.x, h.y); await wet.whole(h.x, h.y, h.x, h.y); const z = groundZ(h.x, h.y), q = wet.id && wet.at(h.x, h.y), rows = [...(pl ? poolRows(pl) : []), ['Height', `${ft(z)} feet above sea level (${z.toFixed(1)}\u00a0m)`]]; if (wet.id) rows.push(wetRow(q, z)); const w = !past() && folk.about(h.x, h.y, dayType(0) > 0, st.min * 60), tidy = n => n < 20 ? 'fewer than 20' : 'about ' + (n < 200 ? Math.round(n / 10) * 10 : n < 1000 ? Math.round(n / 50) * 50 : Math.round(n / 100) * 100).toLocaleString(); if (w) rows.push([w.kind === 1 ? 'People crossing' : 'People walking by', `${tidy(w.now)} an hour now`], [dayType(0) > 0 ? 'Weekend peaks' : 'Weekday peaks', `${['8 a.m.', '12:30 p.m.', '5 p.m.'].map((n, i) => `${n}: ${tidy(w.peaks[i]).replace('about ', '')}`).join(', ')}`]);
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${pl ? esc(pl[0]) : 'The ground here'}</h2>${wet.id ? `<p class="sub">${esc(FLOOD[wet.id][0])}</p>` : ''}<dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl><p class="how">${pl ? 'Outline and size class from the Parks Department’s <a href="https://data.cityofnewyork.us/d/y5rm-wagw" target="_blank" rel="noopener">map of its pools</a>. ' : ''}Height from the 2017 laser survey, measured from the national sea-level datum.${wet.id ? rain() ? ' The city’s flood map covers ponds of about a quarter acre or more and doesn’t give an exact depth for any spot.' : ' The map gives the flooded area. The depth is this model’s estimate from the ground and the water’s edge.' : ''}${w ? ' Foot traffic is an estimate, not a count: hourly volumes from the <a href="https://cityform.mit.edu/projects/nycwalks" target="_blank" rel="noopener">City Form Lab at MIT</a>, built on 2018 and 2019 counts. Other hours are this model’s guess.' : ''}</p>`; $('#card dl').insertAdjacentHTML('beforebegin', '<p class="acts"><button>Sun here</button><button>Stand here</button></p>'); { const [a, b] = $('#card').querySelectorAll('.acts button'); a.onclick = () => tool.sunCard({ x: h.x, y: h.y, z: z + 1.5 }, 'here'); b.onclick = () => { select(null); setWalk(true, { x: h.x, y: h.y }); }; }
  $('#card').hidden = false; $('#card').scrollTop = 0; $('#card .x').onclick = () => select(null);
}
function qcard(s) {
  select(null); wet.pick = s; const day = d => new Date(d.length > 10 ? d + ':00' : d + 'T12:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), inches = v => v < 24 ? `${v.toFixed(1)} inches` : `${(v / 12).toFixed(1)} feet`, rows = [['Working since', day(s.from)], ['Floods measured', `${s.n.toLocaleString()} through ${day(wet.asof.latest)}`]]; if (s.n) rows.push(['At 4 inches or more', String(s.n4)], ['Deepest', `${inches(s.most)}, ${day(s.when)}`]); if (s.tidal) rows.push(['Tides', 'High tides can reach this spot']);
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(s.name)}</h2><p class="sub">Street flood sensor, ${esc(s.boro)}</p><dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl><p class="how">Past floods measured by <a href="https://www.floodnet.nyc" target="_blank" rel="noopener">FloodNet</a>, not a live reading. Sensors have run for different lengths of time, so their counts can’t be compared directly.</p>`; $('#card').hidden = false; $('#card').scrollTop = 0; $('#card .x').onclick = () => select(null); poke();
}
function waterUI() {
  const n = wet.now, L = $('#floodLeg'); $('#dry').hidden = !n; $('#bWater').classList.toggle('lit', !!n); if (!n) { L.innerHTML = '<p>Pick a storm or a tide to see where water would stand.</p>'; return; }
  const T = blocky() ? FLOODS : TINT, mi = k => k / 2.589988, say = k => { const v = mi(k); return v < 10 ? v.toFixed(1) : String(Math.round(v)); }, [a, b, c] = n.km2, keys = []; if (n.kind === 'rain') keys.push([T[0], '4 inches to a foot of water'], [T[1], 'A foot or more']); if (c) keys.push([T[2], n.kind === 'surge' ? 'Covered by the surge' : n.kind === 'tide' ? 'Under water at high tide' : 'High tide']);
  L.innerHTML = key(keys) + `<p>${esc(FLOOD[n.id][1])}</p><p>${n.kind === 'rain' ? `Rain puts about ${say(a + b)} square miles outside buildings under 4 inches or more.${c ? ` High tide covers another ${say(c)}.` : ''}` : `About ${say(c)} square miles outside buildings.`}</p>`;
}
function trySelectBin() {
  if (!pendBin) return;
  const candidates = [...near.values()].filter(t=>t.info).sort((a,b)=>
    Math.hypot(a.x-pendAt.x,a.y-pendAt.y)-Math.hypot(b.x-pendAt.x,b.y-pendAt.y));
  for (const t of candidates) {
    if(Math.hypot(t.x-pendAt.x,t.y-pendAt.y)>1000) continue;
    const i = t.info.bin.indexOf(pendBin);
    if(i>=0) { select(t,i,pendAt); return; }
  }
}
// ---------- ruler
let meas = null; function setMeas(on) { meas = on ? [] : null; $('#bMeas').setAttribute('aria-pressed', !!on); $('#ruler').hidden = !on; if (on) { select(null); $('#rt').textContent = 'Select two points.'; } drawMeas(); }
function addMeas(h) { if (meas.length === 2) meas = []; meas.push(h); drawMeas(); if (meas.length === 2) { const [a, b] = meas, dh = Math.hypot(a.x - b.x, a.y - b.y), dz = b.z - a.z; $('#rt').textContent = `${ft(Math.hypot(dh, dz))} feet (${Math.hypot(dh, dz).toFixed(1)} m). ${ft(dh)} across, ${ft(Math.abs(dz))} ${dz < 0 ? 'down' : 'up'}.`; } else $('#rt').textContent = 'Select the second point.'; }
$('#undo').onclick = () => {
  if (!meas?.length) return;
  meas.pop(); drawMeas();
  $('#rt').textContent = meas.length ? 'Select the second point.' : 'Select two points.';
};
const hoverMeas = e => {
  if (meas.length !== 1) return;
  const line=$('#ov .preview');
  if (line) {line.setAttribute('x2',e.clientX);line.setAttribute('y2',e.clientY);}
};
 const proj = h => { const v = v3(h.x - C0, h.y - C0, h.z).project(cam); return v.z > 1 ? null : [(v.x * .5 + .5) * W_, (.5 - v.y * .5) * H_]; };
function drawMeas() { $('#undo').disabled=!meas?.length; const s = $('#ov'); if (!meas || !meas.length) { s.innerHTML = ''; return; } const p = meas.map(proj); s.innerHTML = (p.length===1 && p[0] ? `<line class="preview" x1="${p[0][0]}" y1="${p[0][1]}" x2="${p[0][0]}" y2="${p[0][1]}"/>` : '') + p.filter(Boolean).map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="4"/>`).join('') + (p[0] && p[1] ? `<line x1="${p[0][0]}" y1="${p[0][1]}" x2="${p[1][0]}" y2="${p[1][1]}"/>` : ''); }
const label = () => { if (meas) drawMeas(); };
// ---------- walking
// Where Walk may set someone down, in 8-meter squares: first water and everything past the city limits, then parks. bake/drymask.py. Fetched the first time it's needed.
let damp = null, shore = null; const PLANE = 4500000, sq8 = (x, y, o) => { const k = (y / 8 | 0) * 6000 + (x / 8 | 0); return !!(damp[o + (k >> 3)] >> (k & 7) & 1); };
const wetFoot = (x, y) => !!damp && (x < 0 || y < 0 || x >= 48000 || y >= 48000 || sq8(x, y, 0)), inPark = (x, y) => !!damp && !wetFoot(x, y) && sq8(x, y, PLANE);
const getShore = () => shore ??= fetch('./drymask.bin').then(r => { if (!r.ok) throw new Error('drymask'); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then(b => { damp = new Uint8Array(b); }).catch(() => { shore = null; });
const along = a => { const q = (90 - a / RAD + 360) % 360; return Math.abs(((q - st.az + 540) % 360) - 180) > 90 ? (q + 180) % 360 : q; }; // face the way the street runs, whichever end is closer to the current view
// The building mask stops at the wall. Include the front yards and railings
// drawn in the loaded street tiles when picking a clear place to enter Walk.
function entryRoom(x, y, radius) {
  const edges = U.uYr.value > 2500 ? railings(near.values(), x, y, radius + 10, yard.on, fronts.on) : [];
  return (a,b) => !wetFoot(a,b) && !occ(a,b) && !edges.some(e => off(e,a,b) < .424);
}
// the nearest dry sidewalk, or null when the spot itself will do
async function landing(x, y) {
  await getShore(); const wet_ = wetFoot(x, y); if (!wet_ && inPark(x, y) && !occ(x, y)) return null;
  let p = wet_ ? null : await folk.spot(x, y, 120, entryRoom(x,y,120), st.az); if (p) return { x: p.x, y: p.y, az: along(p.a) };
  const s = await sign.nearest(x, y, (a, b) => !wetFoot(a, b)); if (!s || !wet_ && s.d > 250) return null;
  p = await folk.spot(s.x, s.y, 45, entryRoom(s.x,s.y,45), st.az); const q = p || s; return { x: q.x, y: q.y, az: along(q.a), n: wet_ ? s.n : '' };
}
async function ashore() { await getShore(); if (!st.walk || st.bus || st.pz != null || !wetFoot(st.ex, st.ey)) return; const s = await landing(st.ex, st.ey); if (!s || !st.walk || st.pz != null || !wetFoot(st.ex, st.ey)) return; [st.ex, st.ey] = [s.x, s.y]; st.az = s.az; st.go = null; st.wz = undefined; clipAt.forEach(a => { a.dirty = 1; }); shDirty = [2, 2]; hashSoon(); poke(); }
function outdoors(x, y) { if (!occ(x, y)) return [x, y]; for (let r = 2; r < 90; r += 1.5) for (let a = 0; a < 6.28; a += .3) { const p = x + Math.cos(a) * r, q = y + Math.sin(a) * r; if (!occ(p, q) && !occ(p + 1.5, q) && !occ(p - 1.5, q) && !occ(p, q + 1.5) && !occ(p, q - 1.5)) return faceOpen(p, q), [p, q]; } return [x, y]; }
// moved out of a building: turn toward the longest clear view
function faceOpen(x, y) { let best = 0, az = st.az; for (let i = 0; i < 36; i++) { const a = (st.az + i * 10) * RAD; let r = 2; while (r < 160 && !occ(x + Math.sin(a) * r, y + Math.cos(a) * r)) r += 2; if (r > best + 6) { best = r; az = (st.az + i * 10) % 360; } } st.az = az; }
let walkHeader = false;
function setWalk(on, at) { if (on === st.walk) return; stopStroll(); if(st.bike) bike.set(false); busGone(); if (on) { st.fol=null; const h = at || { x: st.x, y: st.y }; st.pz = at?.z ?? null; [st.ex, st.ey] = st.pz != null || at?.exact ? [h.x, h.y] : outdoors(h.x, h.y); if (st.pz == null && !at?.exact) [st.ex, st.ey] = bump.clear(st.ex, st.ey, (a, b) => occ(a, b) || wetFoot(a, b)); st.look = 6; st.wz = undefined; st.walk = true; } else { st.x = st.ex; st.y = st.ey; st.d = Math.max(st.d > 900 ? 420 : st.d, 200); st.tilt = Math.max(st.tilt, 28); if (st.pz != null) { st.d = clamp((st.pz - groundZ(st.ex, st.ey)) * 3.2, 220, 1500); st.tilt = 38; } st.pz = null; st.pinfo = null; st.walk = false; st.go = null; if (walkHeader) { walkHeader=false; slim(false); } lim(); } $('#bWalk').setAttribute('aria-pressed', on); $('#bWalk span').textContent = on ? 'Fly' : 'Walk'; $('#wh').hidden = !on; document.body.classList.toggle('walking',on); tool.say(); shDirty = [2, 2]; clipAt.forEach(a => { a.dirty = 1; }); hashSoon(); poke(); }
let stepping = false;
$('#bWalk').onclick = () => {
  closeMenus(); setMeas(false); select(null);
  if (st.walk) return setWalk(false);
  if (stepping) return;
  stepping = true;
  const request = ++seeing, { x, y } = st;
  landing(x, y).catch(() => null).then(s => { stepping = false; if (request !== seeing || st.walk || Math.hypot(st.x - x, st.y - y) > 30) return; const on = () => { if (request !== seeing) return; if (W_ <= 760 && !$('#head').classList.contains('slim')) { walkHeader=true; slim(true); } setWalk(true, s ? { x: s.x, y: s.y, exact: true } : undefined); if (s?.n) notify(`Nothing to walk on there. This is the nearest street: ${s.n}`); };
    if (s && (Math.hypot(s.x - x, s.y - y) > 150 || st.d > 420)) flyTo({ x: s.x, y: s.y, az: s.az, d: 200, tilt: 32, then: on }, Math.hypot(s.x - x, s.y - y) > 600 ? undefined : 1300); else if (st.d > 420) flyTo({ d: 260, tilt: 32, then: on }, 1300); else { if (s) st.az = s.az; on(); } }); };
$('#bMeas').onclick = () => { closeMenus(); if(st.walk) setWalk(false); fly=null; setMeas(!meas); }; $('#rx').onclick = () => setMeas(false);
// ---------- views
const LEG = [
  () => `<p>Wall colors are on record for about 1 building in 22. The rest are estimated from type, age and height. Tap a building to see which. Roof colors are drawn, not recorded.</p>`,
  () => key([[EV[0], '2014 aerial survey, unchanged'], [EV[2], 'Roof slope or deck height from the 2017 laser'], [EV[1], 'Roof height corrected by the laser'], [EV[3], 'Newer than the survey: outline and one height only'], [EV[5], 'Shape rebuilt from the laser'], [EV[6], 'Shape from pieces mapped by OpenStreetMap contributors'], [EV[7], 'Drawn from published dimensions'], [EV[8], 'Height from the builder’s filed plans']]),
  () => `<div class="bar" style="background:linear-gradient(90deg,#4780ff,#ededed 46%,#ededed 54%,#ff5c33)"></div><div class="ends"><span>Survey 3 m lower</span><span>3 m higher</span></div><p>The 2014 survey against the 2017 laser. Dark gray: too few readings to check, or a shape rebuilt since. ${man.acc.line}</p>`,
  () => `<div class="bar" style="background:linear-gradient(90deg,#5c4d9e,#339ebd 40%,#fad45c 78%,#fafaf2)"></div><div class="ends"><span>1870</span><span>2025</span></div><p>Year built, from city records. They’re very unreliable before the mid-20th century: 79 percent of the years before 1950 end in 0 or 5. Gray means unknown.</p>`,
  () => `<div class="bar" style="background:linear-gradient(90deg,#3d6e96,#3dc7c4 10%,#ffd455 40%,#ff5238)"></div><div class="ends"><span>0 ft</span><span>200 ft</span><span>500+ ft</span></div><p>Approximate height above the base. Distant buildings use simplified roofs.</p>`,
  () => key(useColors.map((color,i)=>[color,USES[i]]))+'<p>Estimated from lot classes. Unclassified buildings default to apartments.</p>',
  () => key([1,2,3,4,5,6,0].map(i=>[BLOCKS[i],USES[i]]).concat([[STRIPE,'Stripes: shops at street level'],[BLOCKS[8],'Water, darker where deeper'],[BLOCKS[10],'Grass and plants'],[BLOCKS[11],'Streets']]))+'<p>The same city in solid colors, by how each building is used. From farther away, buildings with the same use on a block join into one shape at their average height. At night, a building is brighter when more of its lights would be on.</p>',
  () => '<p>On the streets</p>'+key([['#cc261c','Cars. A small red square is a red light'],['#1c3ea0','SUVs, vans, trucks and buses'],['#f6c919','Streets, and taxis passing through'],['#707070','People walking and bikes (small squares)'],['#181816','Trains, with the subway line’s number or letter']])+'<p>Between them</p>'+key([['#cc261c','Apartments'],['#1c3ea0','Offices'],['#f6c919','Houses and shops'],['#c4c4bc','Hotels, hospitals and public buildings'],['#b2cde2','Water'],['#c4d9aa','Parks']])+'<p>After Piet Mondrian’s “Broadway Boogie Woogie.” Streets are squared off to a grid, and everything that moves lights up the square it is in. Only the bigger buildings are drawn, at roughly their size, and a lighter center marks one taller than about 90 feet. From far away, the bands are main roads and subway lines.</p>'];

const key = a => a.map(([c, t]) => `<div class="k"><i style="background:${c}"></i>${t}</div>`).join('');
const paint_ = boogie({ canvas: $('#paint'), st, roads, folk, mv, size: () => [W_, H_], poke });
let before = null, turnFlight = null;
async function painting(on, live) {
  const P = $('#paint');
  if (!on) {
    const mid = turning;
    turning = false;
    turnFlight = null;
    P.hidden = true;
    document.body.classList.remove('painting');
    if (before && (mid || st.tilt > 89)) flyTo({ tilt: before.tilt, az: before.az }, 900);
    before = null;
    return;
  }
  if (st.walk) setWalk(false);
  if (mv.xOn) $('#bSub').click();
  tool.year(0);
  select(null);
  const origin = before = { tilt: st.tilt > 89 ? 46 : st.tilt, az: st.az };
  turning = true;
  const ready = await paint_.want();
  if (before !== origin || st.mode !== 7) return;
  if (!ready) {
    setMode(6);
    notify('Boogie woogie couldn’t load. Try again in a moment.');
    return;
  }
  const reveal = () => {
    if (before !== origin || st.mode !== 7) return;
    turnFlight = null;
    turning = false;
    st.tilt = 90;
    P.hidden = false;
    P.classList.toggle('fade', live);
    document.body.classList.add('painting');
    poke();
  };
  // Preserve the exact rotation in a saved overhead view.
  if (!live && st.tilt === 90) return reveal();
  const b = paint_.bearing(st.x, st.y, clamp(st.d * .5, 180, 1500)) ?? st.az;
  const d = ((b - st.az) % 90 + 135) % 90 - 45;
  flyTo({ tilt: 90, az: st.az + d, then: reveal }, 1100);
  turnFlight = fly;
}
function setMode(m) { const was = st.mode; st.mode = m; if (was === 7 && m !== 7) painting(false); else if (m === 7 && (was !== 7 || $('#paint').hidden && !turning)) painting(true, was !== 7 && stats.frames > 2); U.uWc.value = (m === 6 ? FLOODS : TINT).map(hex); waterUI(); light(); $('#cb').setAttribute('aria-pressed', m > 5); $('#cb').title = m === 6 ? 'See the city as a painting' : m === 7 ? 'Back to the model' : 'See the city as blocks of color'; document.querySelectorAll('#modes button').forEach((b, i) => b.setAttribute('aria-pressed', i === m)); $('#leg').innerHTML = LEG[m]();
  const legend=$('#key');
  legend.hidden=!m; document.body.classList.toggle('keyed',m>0);
  const summary=['','Survey sources','Survey vs. laser','Year built','Height','Building use','Color blocks','Boogie woogie'][m];
  const shortLabels=['Survey','Laser','Correction','New outline','Rebuilt','Mapped','Drawn','Filed plans'];
  const short=m===7 ? '<span class="row">Streets '+key([['#cc261c','Cars'],['#1c3ea0','Trucks, buses'],['#707070','People, bikes'],['#181816','Trains']])+'</span><span class="row">Blocks '+key([['#cc261c','Apartments'],['#1c3ea0','Offices'],['#f6c919','Houses, shops'],['#c4c4bc','Public']])+'</span>' : m===1 ? key([0,2,1,3,5,6,7,8].map((i,j)=>[EV[i],shortLabels[j]])) :
    m===6 ? key([1,2,3,4,5,6].map(i=>[BLOCKS[i],['','Houses','Apartments','Offices','Shops, work','Hotels, hospitals','Public'][i]]).concat([[STRIPE,'Shops below']])) :
    m===5 ? key(['Other','Houses','Apartments','Offices','Shops','Hotels','Public'].map((v,i)=>[useColors[i],v])) :
    $('#leg').innerHTML.split('<p>')[0];
  legend.innerHTML='<b>'+summary+'</b>'+short; hashSoon(); poke(); }
$('#cb').onclick = () => { setMode(st.mode === 6 ? 7 : st.mode === 7 ? 0 : 6); if (st.mode === 6) paint_.want(); };
document.addEventListener('click', e => { if (painted() && e.target.closest('#bWalk,#bSub,#bWater,#ruler,#bMeas,#cam2d')) setMode(0); }, true); // these need the model
document.querySelectorAll('#modes button').forEach((b, i) => { b.onclick = () => setMode(i); });
$('#fl').onchange = e => { U.uFloors.value = +e.target.checked; hashSoon(); poke(); };
// ---------- sun controls
const MO = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
let YEAR = nyNow().year; const hm = m => { m = Math.floor(m + 1e-6); const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`; }, WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Carry a chosen daytime view to the nearest sample in the address chart.
function addressTime() {
  const link = $('#card .ap');
  if (!link) return;
  const url = new URL(link.href);
  const sample = Math.round(st.min/3)*3;
  if (st.now || sample<285 || sample>1272) url.searchParams.delete('light');
  else url.searchParams.set('light',dateValue(YEAR,st.day)+'T'+clockValue(sample));
  if (link.href!==url.href) link.href=url.href;
}
let skyDay = '';
function sunUI(ticking) {
  const d = new Date(YEAR, 0, st.day);
  st.shown = Math.floor(st.min);
  $('#sd').max = daysIn(YEAR); $('#sd').value = st.day; $('#sm').value = st.shown;
  const date = `${WD[d.getDay()]}, ${MO[d.getMonth()]} ${d.getDate()}, ${YEAR}`;
  $('#sm').setAttribute('aria-valuetext',hm(st.min));
  $('#sd').setAttribute('aria-valuetext',date);
  if (sel?.cardReady) addressTime();
  const changedDay = skyDay !== date;
  if (document.activeElement !== $('#clockDate')) $('#clockDate').value = dateValue(YEAR, st.day);
  if (document.activeElement !== $('#clockTime')) $('#clockTime').value = clockValue(st.shown);
  if (changedDay) {
    $('#clockWeekday').textContent = WD[d.getDay()];
    const note = $('#dateNote');
    note.hidden = YEAR === nyNow().year;
    if (!note.hidden) note.textContent = 'This date sets the light and day of the week. Buildings and transit use the model’s usual data.';
    skyDay = date;
    for (const [id, pm] of [['dawn',false],['dusk',true]]) {
      const m = crossing(m=>sun(m).alt, pm);
      $('#sm').style.setProperty('--'+id, (100*m/1440)+'%');
      $('#'+id).title = hm(m);
      $('#'+id+' small').textContent = hm(m).replaceAll('.', '');
    }
  }
  const time = hm(st.min);
  $('#time').textContent = time;
  $('#time').dataset.short = time.replace(/ ([ap])\.m\./,'$1');
  updateTraffic();
  $('#date').dataset.short = MO[d.getMonth()].slice(0,3)+' '+d.getDate();
  $('#date').textContent = WD[d.getDay()].slice(0,3)+', '+MO[d.getMonth()].slice(0,3)+' '+d.getDate();
  const paused = !st.now && !st.rate;
  const summary = date+' · '+time+' · '+sky.w.name+(paused?' · Paused':'');
  $('#bSun').setAttribute('aria-label','Time and weather, '+summary);
  $('#bSun').title = summary;
  $('#bSun').classList.toggle('paused',paused);
  if (!ticking) light();
  icon($('#sky'), sky.w.icon || (st.sun.alt < 0 ? 'moon':'sun'));
  if (ticking && !changedDay) return;
  $('#nw').setAttribute('aria-pressed', st.now);
  for (const b of $('#seasons').children) b.setAttribute('aria-pressed', !st.now && st.day === dayOf(b));
  $('#pp').textContent = st.rate || st.now ? 'Pause' : 'Play';
  $('#sp').value = st.now ? '1' : String(st.rate || st.was || 1);
  poke();
}
for (const [id, value] of [['dawn',false],['noon',720],['dusk',true],['night',1320]]) {
  $('#'+id).onclick = () => {
    st.min = typeof value === 'number' ? value : crossing(m=>sun(m).alt,value);
    setT();
  };
}
$('#watchSunset').onclick = async e => {
  const button = e.currentTarget;
  button.disabled = true;
  try {
    const { watchSunset } = await import('./sunset.js');
    if (evening || film?.on || !$('#sun').classList.contains('on')) return;
    const set = crossing(m => sun(m).alt, true), d = new Date(YEAR, 0, st.day);
    const date = MO[d.getMonth()] + ' ' + d.getDate();
    const azimuth = (sun(set).az / RAD + 360) % 360;
    const began = performance.now();
    clearTimeout(ht);
    keys.clear();
    closeMenus();
    evening = watchSunset({ st, mv, set, date, azimuth, hm, light, poke, icon, save: () => $('#snap').click(), done() {
      evening = null;
      if (fly) fly.t0 += performance.now() - began;
      if (st.now) tick(0);
      sunUI(); hashSoon();
      $('#bSun').focus({ preventScroll: true });
    }});
  } catch { notify('The sunset view couldn’t load.'); }
  finally { button.disabled = false; }
};
const setT = () => {
  if (st.now) {
    // Keep the scene when pausing, but stop attributing it to a live report.
    if (sky.auto) wxPick = true;
    st.now = false;
    nowUI();
  }
  sunUI(); hashSoon();
};
const clockDate = $('#clockDate'), clockTime = $('#clockTime');
clockDate.onchange = () => {
  if (!clockDate.validity.valid) return;
  const [year,month,day] = clockDate.value.split('-').map(Number);
  YEAR = year;
  st.day = dayNumber(year,month,day);
  pauseAt(Math.floor(st.min));
};
clockTime.onchange = () => {
  if (!clockTime.validity.valid) return;
  const [h,m] = clockTime.value.split(':').map(Number);
  pauseAt(h*60+m);
};
clockDate.onblur = () => { clockDate.value = dateValue(YEAR,st.day); };
clockTime.onblur = () => { clockTime.value = clockValue(st.min); };
// a sample day in each season, at the same place and hour. Snow doesn't follow you out of winter
const dayOf = b => { const [m, d] = b.dataset.md.split('-'); return dayNumber(YEAR,+m,+d); };
$('#seasons').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  st.day = dayOf(b); setT();
  if (sky.id === 'snow' && b.dataset.md !== '1-20') { wxPick = true; setWeather('clear'); nowUI(); sunUI(); hashSoon(); }
};
$('#sd').oninput = e => { st.day = +e.target.value; setT(); }; $('#sm').oninput = e => { st.min = +e.target.value; setT(); };
$('#pp').onclick = () => { if (st.now || st.rate) { st.was = st.now ? 1 : st.rate; st.rate = 0; } else st.rate = st.was || 1; setT(); }; $('#sp').onchange = e => { st.rate = +e.target.value; setT(); }; $('#nw').onclick = () => { st.now = true; wxPick = false; st.rate = 1; tick(0); nowUI(); sunUI(); hashSoon(); };
$('#ck').onchange = e => { mv.showBus = mv.showSub = e.target.checked; if (!e.target.checked && vsel) select(null); hashSoon(); poke(); };
// the weather and tide as they are, while the clock is on now. Picking another kind of weather by hand turns the weather part off
const cast = nowcast({ wanted: () => st.now && performance.now() - seenAt < 18e5, changed: () => nowUI() }); let wxPick = false;
function nowUI() {
  const w = st.now && !wxPick && cast.wx, t = st.now && cast.tide, k = w ? sky.kind(w.p) : '', amt = w ? sky.level(w.p) : .6; if (w) { if ((sky.id !== k || (k === 'rain' || k === 'snow') && Math.abs(sky.amt - amt) > .01) && !film?.on) { setWeather(k, amt); sunUI(); } } else if (sky.auto) { sky.auto = false; if (!wxPick) { setWeather('clear'); sunUI(); } } sky.auto = !!w; sky.wind(w ? w.wind : null, w ? w.from : null); 
  for (const b of $('#wxs').children) b.setAttribute('aria-pressed', b.id === 'wxNow' ? !!w : !w && lit(b)); const say = [], at = x => hm(nyNow(new Date(x)).min);
  if (w) say.push(`${w.place} at ${at(w.at)}: ${[(w.text || sky.w.name).toLowerCase(), w.temp === null ? '' : Math.round(w.temp * 1.8 + 32) + ' degrees', w.wind === null ? '' : w.wind < .5 ? 'no wind' : `wind ${Math.round(w.wind * 2.23694)} mph${w.from === null ? '' : ' from the ' + ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(w.from / 45) % 8]}`].filter(Boolean).join(', ')}, ${w.copy ? 'the station’s report by way of Iowa State University, because the National Weather Service’s server isn’t answering' : 'from the National Weather Service'}.${k === 'rain' && sky.hour(w.p) ? ` ${inches(sky.hour(w.p))} of rain fell in the hour before.` : ''}${k === 'rain' ? ' Rain here is as light or heavy as the report says.' : ''} Waves follow the wind.`);
  if (t && !wet.now) { const f = t.z / .3048, up = cast.was && Math.abs(t.z - cast.was.z) > .004 ? t.z > cast.was.z ? ' and rising' : ' and falling' : ''; say.push(`Tidal water is drawn ${Math.abs(f) < .1 ? 'at' : `${Math.abs(f).toFixed(1)} feet ${f < 0 ? 'below' : 'above'}`} its usual level in this model${up}, from NOAA’s gauge at the Battery at ${at(t.at)} The same level is used all over the city.`); }
  const temp = w && w.temp != null ? Math.round(w.temp*1.8+32)+'°F' : '';
  $('#introWeather').textContent = temp;
  const obs = $('#observation');
  obs.hidden = !w;
  if (w) obs.textContent = [temp,w.text || sky.w.name,w.place+' at '+at(w.at)].filter(Boolean).join(' · ');
  const n = $('#wxNote'); n.hidden = !say.length; n.textContent = say.join(' '); poke();
}
$('#wxNow').onclick = () => { wxPick = false; if (!st.now) $('#nw').click(); nowUI(); hashSoon(); };
const lit = b => b.dataset.w === sky.id && (!b.dataset.a || Math.abs(RAINS[b.dataset.a] - sky.amt) < .05), inches = mm => mm < .4 ? 'A trace' : mm < 1.3 ? 'Less than a twentieth of an inch' : `About ${(mm / 25.4).toFixed(1).replace('0.0', '0.1')} inches`;
function setWeather(id, amt) { sky.set(id, amt); for (const b of $('#wxs').children) b.setAttribute('aria-pressed', !sky.auto && lit(b)); light(); if (st.sun) icon($('#sky'), sky.w.icon || (st.sun.alt < 0 ? 'moon' : 'sun')); poke(); }
$('#wxs').onclick = e => { const { w, a } = e.target.dataset; if (!w) return; wxPick = true; sky.auto = false; sky.wind(null); setWeather(w, RAINS[a] ?? .6); nowUI(); sunUI(); hashSoon(); };
$('#boards').onchange = e => { boards_.on = signs_.on = e.target.checked; poke(); };
$('#yards').onchange = e => { yard.on = e.target.checked; for (const t of near.values()) yardSee(t); shDirty.fill(1); poke(); };
$('#fronts').onchange = e => { fronts.on = e.target.checked; for (const t of near.values()) frontSee(t); shDirty.fill(1); poke(); };
$('#shopOn').onchange = e => { shopOn = e.target.checked; for (const t of near.values()) shopSee(t); refreshShops(); hashSoon(); poke(); };
$('#shedOn').onchange = e => { U.uShed.value = +e.target.checked; shDirty.fill(1); hashSoon(); poke(); };
$('#elev').onchange = e => { U.uElev.value = +e.target.checked; $('#elevLeg').hidden = !e.target.checked; hashSoon(); poke(); };
$('#flood').onchange = e => { wet.want = e.target.value; if (mv.xOn) $('#bSub').click(); if (!$('#card').hidden && !sel) select(null); wet.set(wet.want).catch(() => notify('That flood map couldn’t load.')); hashSoon(); };
$('#dry').onclick = () => { $('#flood').value = ''; $('#flood').onchange({ target: $('#flood') }); };
$('#sensors').onchange = e => { wet.showSensors = e.target.checked; $('#sensorLeg').hidden = !e.target.checked; $('#sensorLeg').innerHTML = '<p>Deepest water each sensor has measured. These are past floods, not live readings.</p>' + key(SENSOR.map(q => [q[0], q[2]])) + '<p id="asof"></p>'; wet.loadSensors(groundZ).then(() => { const a = $('#asof'); if (a) a.textContent = `The record runs through ${new Date(wet.asof.latest + 'T12:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}.`; }).catch(() => notify('Flood sensors couldn’t load.')); if (!e.target.checked && wet.pick) select(null); hashSoon(); poke(); };
// The top box gives way to the map: moving it leaves the search field and a button that brings the rest back.
const slim = on => { const h = $('#head'), m = $('#more'); if (on && (!$('#intro').hidden || $('#find').classList.contains('on'))) return; if (h.classList.contains('slim') === on && !m.hidden) return; h.classList.toggle('slim', on); m.hidden = !on; m.ariaExpanded = String(!on); names_.shift(); poke(); };
$('#more').onclick = e => { slim(false); if (!e.detail) $('#explore').focus({ preventScroll: true }); };
canvas.addEventListener('wheel', () => slim(true), { passive: true }); canvas.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (p && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 24) slim(true); });
$('#names1').onchange = () => { hashSoon(); poke(); };
$('#boats').onchange = e => { fleet_.on = e.target.checked; if (!fleet_.on && vsel?.v.ship) select(null); hashSoon(); poke(); };
$('#planes').onchange = e => { air.on = e.target.checked; if (!air.on && vsel?.v.air) select(null); hashSoon(); poke(); }; airNote();
$('#bSub').onclick = () => { closeMenus(); setMeas(false); mv.xOn = !mv.xOn; $('#bSub').setAttribute('aria-pressed', mv.xOn); if (mv.xOn && (vsel?.v.air || vsel?.v.ship)) select(null); if (!mv.xOn && st.fol && vsel && (vsel.v.s?.kind === 1 || vsel.v.s?.kind === 2) && vsel.w && vsel.w.kd === 0) st.fol = null; hashSoon(); poke(); };
// ---------- a train, bus or boat
const cap = x => x[0].toUpperCase() + x.slice(1);
const PATHS = { JSQ_HOB_33: 'Journal Square–33rd Street via Hoboken', JSQ_33: 'Journal Square–33rd Street', HOB_33: 'Hoboken–33rd Street', HOB_WTC: 'Hoboken–World Trade Center', NWK_WTC: 'Newark–World Trade Center' };
const RAILCO = { lirr: 'Long Island Rail Road', mnr: 'Metro-North', njt: 'NJ Transit', path: 'PATH' }, CHECKED = { lirr: 'the MTA’s', mnr: 'the MTA’s', amtrak: 'Amtrak’s', njt: 'NJ Transit’s', path: 'PATH’s' };
const stopName = (s, i) => s.kind === 1 ? s.h.stopname[s.h.stops[i]] : s.h.stops[i];
function ocard(o) {
  select(null);
  const [name,how,extra] = roads.about(o);
  let detail='';
  if(extra?.rules) {
    const items=extra.rules.map(rule=>{
      const [heading,hours]=restriction(rule);
      return `<li><b>${esc(heading)}</b>${esc(hours)}</li>`;
    });
    detail=`<ul class="curb-rules">${items.join('')}</ul>`;
  }
  if(extra?.routes) detail=`<ul class="stop-routes" aria-label="Scheduled routes">${extra.routes.map((r,i)=>`<li>${esc(r)}${extra.to ? ` <small>${esc(extra.to[i])}</small>` : ''}</li>`).join('')}</ul>`;
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(name)}</h2>${detail}<p class="how">${esc(how)}</p>`;
  $('#card').hidden=false;
  $('#card').scrollTop=0;
  $('#card .x').onclick=()=>select(null);
}
function vcard(v) { select(null); vsel = { v, key: '' }; vtick(); poke(); }
const vwhere = v => v.life ? lives.where(v.life) : v.ship ? fleet_.where(v.ship,st.min*60) : v.rider ? roads.rider(v.rider) : v.air ? air.where(v.air) : v.rt ? (lr.trains.has(v.rt.id) ? lr.where(v.rt) : null) : v.live ? (live.good() ? mv.told(v.live) : null) : mv.where(v.s, v.q, v.off, st.min * 60), vhead = (v, w) => (v.live || v.ship || v.air || v.rider || v.life ? Math.PI / 2 - w.h : mv.heading(v.s, w.p, w.d)) / RAD;
const KEEP = { gw: 'GW', lga: 'LGA', jfk: 'JFK', wtc: 'WTC', les: 'LES', si: 'SI', nypd: 'NYPD', qns: 'Queens', bklyn: 'Brooklyn' }, tidy = s => String(s).toLowerCase().replace(/^select bus /, '').replace(/[a-z0-9']+/g, (q, i) => KEEP[q] || (i && /^(via|to|and|of|at|the)$/.test(q) ? q : q[0].toUpperCase() + q.slice(1))), busName = r => /-SBS$/.test(r) ? r.replace('-SBS', ' Select Bus') : r + ' bus';
function lcard(v) { // a bus from the MTA's live feed
  const b = v.live, w = vwhere(v); if (!w) { vsel = null; st.fol = null; $('#card').hidden = true; return; } vsel.w = w; const ago = Math.max(0, Math.round((Date.now() - b.stamp) / 10000) * 10), key = [b.stamp, ago, b.stop, !!st.fol].join(); if (key === vsel.key) return; vsel.key = key; const due = Date.parse(b.when), rows = [];
  if (b.stop) rows.push(['Next stop', tidy(b.stop) + (due ? ', ' + hm(nyNow(new Date(due)).min) : '')]); if (b.riders !== undefined) rows.push(['Aboard', `About ${b.riders} ${b.riders === 1 ? 'rider' : 'riders'}, by the bus’s own counter`]); rows.push(['Reported', ago < 100 ? `${ago} seconds ago` : `${Math.round(ago / 60)} minutes ago`]);
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(busName(b.route))}</h2><p class="sub">To ${esc(tidy(b.to))}</p><dl>${rows.map(q => `<dt>${q[0]}</dt><dd>${esc(q[1])}</dd>`).join('')}</dl><p class="how">A live position from the MTA. ${b.free ? 'It’s off its usual route line, so it’s drawn where it was reported.' : 'It’s moved onto its route line and glides between reports, so it runs a little behind the real bus.'}</p><p class="links"><button id="goOn">Ride this bus</button><button id="fo">${st.fol ? 'Stop following' : 'Follow from above'}</button></p>`; $('#goOn').onclick = () => busOn(v); $('#card').hidden = false; $('#card .x').onclick = () => { st.fol = null; select(null); }; $('#fo').onclick = () => { if (st.fol) st.fol = null; else follow(); vsel.key = ''; vtick(); poke(); };
}
function rcard(v) { // a simulated delivery rider
  const c = v.rider, w = vwhere(v); if (!w) { vsel = null; st.fol = null; $('#card').hidden = true; return; } vsel.w = w; const T = c.trip, at = c.off, food = c.home?.name, out = !T || T.out, key = [at, out, food, T?.o.name, !!st.fol].join(); if (key === vsel.key) return; vsel.key = key; const miles = T && T.d / 1609.34, far = miles ? `, about ${miles < .15 ? '0.1 mile' : miles.toFixed(1) + ' miles'} by street` : '';
  const atHome = at && T && T.out, sub = at ? atHome ? 'Dropping off an order' : 'Waiting for an order' : out ? 'Out with an order' : 'Heading back for another order', rows = at ? atHome ? [['Order from', food], ['At', 'A home nearby']] : [['Waiting at', T?.o.name || food]] : out ? [['Order from', food], ['Going to', 'A home nearby' + far]] : [['Going to', T.o.name + far]];
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>Delivery rider</h2><p class="sub">${sub}, by ${c.type === 14 ? 'moped' : 'e-bike'}</p><dl>${rows.map(q => `<dt>${q[0]}</dt><dd>${esc(q[1])}</dd>`).join('')}</dl><p class="how">The restaurant is real. The rider and the trip are made up. City figures set how many riders are out at each hour. <a href="method.html#delivery-riders">How it works</a></p><p class="links"><button id="fo">${st.fol ? 'Stop following' : 'Follow it'}</button></p>`; $('#card').hidden = false; $('#card .x').onclick = () => { st.fol = null; select(null); }; $('#fo').onclick = () => { if (st.fol) st.fol = null; else follow(); vsel.key = ''; vtick(); poke(); };
}
function acard(v) { // a plane or helicopter
  const k = v.air, w = vwhere(v); if (!w) { vsel = null; st.fol = null; $('#card').hidden = true; return; } vsel.w = w; const { form, line, model } = air.name(k), up = Math.round((w.z - w.g) / .3048), msl = Math.round(w.z / .3048 / 50) * 50, climb = w.up / .3048 * 60, mph = Math.round(w.v * 2.23694 / 5) * 5, key = [w.ground, msl, mph, Math.round(climb / 300), k.type[0], !!st.fol].join(); if (key === vsel.key) return; vsel.key = key;
  const what = form === 'heli' ? 'Helicopter' : form === 'prop' || form === 'twin' ? 'Propeller plane' : form === 'rear' && !line ? 'Private or charter jet' : 'Jet', rows = []; if (model) rows.push(['Type', maker(model)]); if (k.call) rows.push(['Call sign', k.call]); if (k.from || k.to) rows.push(['On this trip', k.from && k.to ? `${PORTS[k.from]} to ${PORTS[k.to]}` : k.from ? `Took off from ${PORTS[k.from]}` : `Lands at ${PORTS[k.to]}`]);
  rows.push(['Height', w.ground ? 'On the ground' : `About ${msl.toLocaleString('en-US')} feet above sea level${Math.abs(climb) > 300 ? climb > 0 ? ', climbing' : ', descending' : ''}`]); if (!w.ground || mph > 5) rows.push(['Speed', `About ${mph} mph over the ground`]);
  const src = k.hex ? 'The aircraft’s own transmitter reported this, about half a minute ago. Data from <a href="https://adsb.fi" target="_blank" rel="noopener">adsb.fi</a>.' : 'Recorded from the aircraft’s own transmitter on Dec. 16 or 17, 2026. Data from <a href="https://www.adsb.lol" target="_blank" rel="noopener">adsb.lol</a>.';
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(line ? line + (/^(UPS|FedEx|Kalitta|Atlas)/.test(line) ? ' cargo plane' : ' flight') : what)}</h2>${line ? `<p class="sub">${what}</p>` : ''}<dl>${rows.map(q => `<dt>${q[0]}</dt><dd>${esc(q[1])}</dd>`).join('')}</dl><p class="how">${src} The paint is generic.${!w.ground && st.d > 5000 ? ' It’s drawn larger than life from this far away.' : ''}</p><p class="links"><button id="fo">${st.fol ? 'Stop following' : 'Follow it'}</button></p>`; $('#card').hidden = false; $('#card .x').onclick = () => { st.fol = null; select(null); }; $('#fo').onclick = () => { if (st.fol) st.fol = null; else follow(); vsel.key = ''; vtick(); poke(); };
}
function pauseAt(min) {
  if (vsel) vsel.playing = false;
  if (st.now || st.rate) st.was = st.now ? 1 : st.rate;
  st.rate = 0;
  st.min = min;
  setT();
  poke();
}
// Leave room for the stern above the bottom sheet on a phone, and for
// the bow beside the information panel on narrower desktop screens.
function shipRange(ship, following = false) {
  const bottom = W_ <= 760 || H_ <= 540;
  const room = Math.max(85, W_/2 - (W_ <= 900 ? 400 : 430));
  const factor = bottom ? 4.25 : following ? 3.85 : clamp(.82 * H_ / room, 3.65, 6);
  return Math.max(following ? 120 : 150, ship.L * factor);
}
function shipcard(v) {
  const s = v.ship, w = vwhere(v);
  if (!w) return select(null);
  vsel.w = w;
  // Keep the range control mounted while moving, even as speed changes.
  if (vsel.run !== w.run) {
    vsel.run = w.run;
    const card = $('#card');
    card.innerHTML = `<button class="x" aria-label="Close">Close</button>
      <h2>${esc(s.n || s.w)}</h2>${s.n ? `<p class="sub">${esc(s.w)}</p>` : ''}
      <p class="links"><button id="fo"></button><button id="playTrip" title="Follow this vessel at one minute per second on the city clock"></button></p>
      <div class="voyage"></div>
      <dl><dt>Speed</dt><dd id="shipSpeed"></dd><dt>Length</dt><dd>${ft(s.L)} feet, ${s.q ? 'an estimate. It reports the length of its whole tow' : 'as reported'}</dd></dl>
      <p class="how">Recorded June 21–22, 2024. The model replays this vessel’s reports at the same time of day on any date. Its look is generic. <a href="method.html#ships-in-the-harbor">How it works</a></p>`;
    card.hidden = false;
    card.scrollTop = 0;
    $('#card .x').onclick = () => select(null);
    $('#fo').onclick = () => { if (st.fol) st.fol = null; else follow(); vbtn(); poke(); };
    const chart = card.querySelector('.voyage');
    vsel.chart = voyage(chart, w.run, hm, min => {
      const point = fleet_.where(s,min*60);
      if (!point) return;
      if (st.walk) setWalk(false);
      fly = null;
      st.x = point.x; st.y = point.y; st.z = point.z;
      pauseAt(min);
    });
    const play = $('#playTrip');
    play.hidden = chart.hidden;
    play.onclick = () => {
      if (vsel.playing) return pauseAt(st.min);
      const run = vsel.run;
      if (recordTime(st.min * 60) >= run.t[run.n-1] - .5) st.min = replayMinute(run.t[0]);
      if (st.walk) setWalk(false);
      fly = null;
      st.fol = v;
      st.fz = null;
      st.rate = 60;
      vsel.playing = true;
      setT();
      ride(0);
      poke();
    };
    vsel.key = '';
  }
  vsel.chart(w);
  const mph = Math.round(w.v * 2.23694), key = [mph, !!st.fol, !!vsel.playing].join();
  if (key === vsel.key) return;
  vsel.key = key;
  $('#playTrip').textContent = vsel.playing ? 'Pause trip' : 'Play trip at 60×';
  $('#shipSpeed').textContent = mph ? `About ${mph} mph` : 'Not moving';
  $('#fo').textContent = st.fol ? 'Stop following' : 'Follow it';
}
// the speed on a train's card changes in place, so its buttons stay put
const mphOf = w => { const v = Math.round(w.v * 2.23694); return v ? `About ${v} mph` : 'Stopped'; }, gauge = w => { const e = [...$('#card').querySelectorAll('dt')].find(q => q.textContent === 'Speed')?.nextElementSibling, t = mphOf(w); if (e && e.textContent !== t) e.textContent = t; };
function rtcard(v) { // a subway or commuter train from the MTA's live feeds
  const b = v.rt, s = b.s, w = vwhere(v); if (!w || w.kd === 3) { vsel = null; st.fol = null; $('#card').hidden = true; return; } vsel.w = w; gauge(w); const ago = Math.max(0, Math.round((Date.now() - b.stamp) / 10000) * 10), nx = lr.next(b), key = [w.k, w.kd, Math.round(w.z), nx?.name, nx?.at, ago, !!st.fol].join(); if (key === vsel.key) return; vsel.key = key;
  const r = s.h.routes[b.r], when = t => hm(nyNow(new Date(t * 1000)).min), g = groundZ(w.x, w.y), up = ft(Math.abs(w.z - g)), rows = [['Next stop', nx ? `${nx.name || 'Outside the city'}, ${when(nx.at)}` : 'Last stop']]; if (b.to && nx && nx.name !== b.to) rows.push(['Ends', `${b.to}, ${when(b.end)}`]); rows.push(['Track', w.kd === 0 ? `In a tunnel, drawn ${up} feet below the ground. That depth is an estimate` : w.kd === 2 ? `On a structure, ${up} feet above the ground` : 'In the open, at ground level'], ['Speed', mphOf(w)], ['Reported', ago < 100 ? `${ago} seconds ago` : `${Math.round(ago / 60)} minutes ago`]);
  const name = s.kind === 2 ? RAILCO[r[0]] : r[0] === 'SI' ? 'Staten Island Railway train' : /S$|^H$/.test(r[0]) ? cap(r[2]) : r[0].replace('X', '') + (r[0].endsWith('X') ? ' express' : '') + ' train';
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(name)}</h2><p class="sub">${esc(s.kind === 2 ? [b.name, b.to && 'to ' + b.to].filter(Boolean).join(', ') : 'To ' + b.to)}</p><dl>${rows.map(q => `<dt>${q[0]}</dt><dd>${esc(q[1])}</dd>`).join('')}</dl><p class="how">A live report from the MTA. It gives the time this train reaches each station, so its spot and speed between stations are worked out from those times.${s.kind === 2 ? ' Which track it’s on is a guess.' : ''} <a href="method.html#live-trains">How it works</a></p><p class="links"><button id="fo">${st.fol ? 'Stop following' : 'Follow it'}</button>${s.kind === 1 ? '<button id="goIn">See inside</button>' : ''}</p>`; $('#card').hidden = false; $('#card .x').onclick = () => { st.fol = null; select(null); }; $('#fo').onclick = () => { if (st.fol) st.fol = null; else follow(); vsel.key = ''; vtick(); poke(); }; if ($('#goIn')) $('#goIn').onclick = () => rideIn({ v });
}
const maker = s => String(s).replace(/[A-Z]{4,}/g, q => q[0] + q.slice(1).toLowerCase()).replace(/\bA-(?=\d)/, 'A');
function tcard(v) { // a railroad train, AirTrain or the tram
  const s = v.s, w = mv.where(s, v.q, v.off, st.min * 60 + (vsel.wrap || 0)); if (!w || w.kd === 3) { vsel = null; st.fol = null; $('#card').hidden = true; return; } vsel.w = w; if (s.h.routes[s.pr[w.p]][0] !== 'tram') gauge(w); const a = s.po[w.p], T0 = (s.ts[v.q] - v.off) / 60, r = s.h.routes[s.pr[w.p]], [to, from] = s.heads[s.ph[w.p]].split('|'); let nx = Math.min(w.k + 1, w.n - 1); const key = [w.k, w.kd, Math.round(w.z), !!st.fol].join(); if (key === vsel.key) return; vsel.key = key;
  const when = m => hm(((m % 1440) + 1440) % 1440), tram = r[0] === 'tram', air = r[0] === 'airtrain', next = s.ps[a + nx], name = stopName(s, next), g = groundZ(w.x, w.y), up = ft(Math.abs(w.z - g)), rows = [], up_ = m => m[0].toUpperCase() + m.slice(1);
  const t = when(T0 + s.pa[a + nx] * w.du / 60); if (w.k >= w.n - 1) rows.push(['Next stop', 'Last stop']); else rows.push(name ? ['Next stop', tram ? name : `${name}, ${t}`] : ['Next', `Leaves the city, ${t}`]); if (!tram) { if (from && !air) rows.push(['From', from]); if (!air) rows.push(['To', to]); }
  rows.push([tram ? 'Height' : 'Track', tram ? `The cabin’s floor is about ${ft(Math.max(0, w.z - 10.6 - g))} feet above what’s below` : w.kd === 0 ? `In a tunnel, drawn ${up} feet below the ground. That depth is an estimate` : w.kd === 2 ? `On a structure, ${up} feet above the ground` : 'In the open, at ground level']);
  if (!tram) rows.push(['Speed', mphOf(w)]);
  const title = tram ? 'Roosevelt Island tram' : air ? 'AirTrain JFK' : r[0] === 'amtrak' ? (/^Amtrak/.test(r[2]) ? r[2] : 'Amtrak ' + r[2]) : RAILCO[r[0]] + (r[0] === 'path' ? ' train' : ''), sub = tram ? `To ${to}` : air ? r[2] === 'All terminals' ? 'Loop around the terminals' : `${r[2]} and the terminals` : r[0] === 'amtrak' ? `To ${to}` : r[0] === 'path' ? PATHS[r[2]] || r[2] : r[2];
  const how = tram ? 'The laser scan measured the cables and towers. How often it runs comes from its operator. The exact minutes are made up.' : air ? 'The airport says trains come every 5 to 15 minutes. These come every 10, or every 15 overnight, at made-up minutes. Travel times come from an old timetable.' : `${up_(CHECKED[r[0]])} timetable sets its place. The timetable doesn’t say which track a train uses, so that’s a guess, and so are the number and kind of cars. It isn’t a live report.`;
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(title)}</h2><p class="sub">${esc(sub)}</p><dl>${rows.map(q => `<dt>${q[0]}</dt><dd>${esc(q[1])}</dd>`).join('')}</dl><p class="how">${how} <a href="method.html#railroads">How it works</a></p><p class="links"><button id="fo">${st.fol ? 'Stop following' : 'Follow it'}</button></p>`; $('#card').hidden = false; $('#card .x').onclick = () => { st.fol = null; select(null); }; $('#fo').onclick = () => { if (st.fol) st.fol = null; else follow(); vsel.key = ''; vtick(); poke(); };
}
function vtick() {
  if (vsel.v.life) return lifecard(vsel.v);
  if (vsel.v.ship) return shipcard(vsel.v); if (vsel.v.air) return acard(vsel.v); if (vsel.v.rider) return rcard(vsel.v); if (vsel.v.live) return lcard(vsel.v); if (vsel.v.rt) return rtcard(vsel.v); if (vsel.v.s?.kind === 2) return tcard(vsel.v); const { v } = vsel, s = v.s, w = mv.where(s, v.q, v.off, st.min * 60 + (vsel.wrap || 0)); if (!w) { vsel = null; st.fol = null; $('#card').hidden = true; return; } vsel.w = w; if (s.kind === 1) gauge(w); const a = s.po[w.p], last = w.k >= w.n - 1, nx = Math.min(w.k + 1, w.n - 1), T0 = (s.ts[v.q] - v.off) / 60, r = s.h.routes[s.pr[w.p]], key = [w.k, w.kd, Math.round(w.z), !!st.fol].join(); if (key === vsel.key) return; vsel.key = key;
  const when = m => hm(((m % 1440) + 1440) % 1440), name = s.kind === 1 ? (r[0] === 'SI' ? 'Staten Island Railway train' : /S$|^H$/.test(r[0]) ? cap(r[2]) : r[0].replace('X', '') + (r[0].endsWith('X') ? ' express' : '') + ' train') : s.kind ? r[1].replace(/ ferry$/i, '') + (r[0] === 'SIF' ? ' Ferry' : ' ferry') : busName(r[0]), g = groundZ(w.x, w.y), up = ft(Math.abs(w.z - g)), rows = [['Next stop', last ? 'Last stop' : `${stopName(s, s.ps[a + nx])}, ${when(T0 + s.pa[a + nx] * w.du / 60)}`], ['Started', `${stopName(s, s.ps[a])}, ${when(T0)}`], ['Ends', `${stopName(s, s.ps[a + w.n - 1])}, ${when(T0 + w.du / 60)}`]];
  if (s.kind === 1) rows.push(['Speed', mphOf(w)], ['Track', w.kd === 0 ? `In a tunnel, drawn ${up} feet below the ground. That depth is an estimate` : w.kd === 2 ? `On a structure, ${up} feet above the ground` : 'In the open, at ground level']); else if (!s.kind && w.kd === 1) rows.push(['Road', `On a bridge or ramp, ${up} feet above what’s below`]);
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(name)}</h2><p class="sub">To ${esc(s.heads[s.ph[w.p]].replace(/^Select Bus /, ''))}</p><dl>${rows.map(q => `<dt>${q[0]}</dt><dd>${esc(q[1])}</dd>`).join('')}</dl><p class="how">${s.kind === 3 ? 'The ferry’s published timetable and route line set its place.' : 'The MTA timetable sets its place'}${s.kind === 3 ? '' : s.kind ? ', on the MTA’s own track map.' : ', on the MTA’s route line, moved to the right side of the street.'} It isn’t a live report.</p><p class="links">${s.kind ? '' : '<button id="goOn">Ride this bus</button>'}<button id="fo">${st.fol ? 'Stop following' : s.kind ? 'Follow it' : 'Follow from above'}</button>${s.kind === 1 ? '<button id="goIn">See inside</button>' : ''}</p>`; $('#card').hidden = false; if ($('#goOn')) $('#goOn').onclick = () => busOn(v); $('#card .x').onclick = () => { st.fol = null; select(null); }; $('#fo').onclick = () => { if (st.fol) st.fol = null; else follow(); vsel.key = ''; vtick(); poke(); }; if ($('#goIn')) $('#goIn').onclick = () => rideIn({ v });
}
// ---------- aboard a bus: the view through its front window, or from just behind it. It uses the street view's camera, carried along by the bus.
const sameBus = (a, v) => v.live ? a.live === v.live : !a.live && a.s === v.s && a.q === v.q && a.off === v.off;
function busOn(v) {
  if (vsel?.v !== v) vcard(v); const w = vsel && vwhere(v); if (!w) return notify('That bus has finished its trip.');
  closeMenus(); if (mv.xOn) $('#bSub').click(); if (st.rate !== 1 && !st.now) { st.rate = 1; sunUI(); } fly = null; if (st.walk) setWalk(false);
  setWalk(true, { x: w.x, y: w.y, exact: true }); const h = vhead(v, w); st.bus = { v, behind: false, h, x: 0, y: 0, z: w.z + 2.15, was: null, text: '' }; st.fol = v; st.az = h; st.look = -3; $('#board').hidden = false; document.body.classList.add('aboard'); busEye(0); $('#busOff').focus({ preventScroll: true });
}
function busEye(el) {
  const b = st.bus, w = vwhere(b.v); if (!w || !vsel) { st.fol = null; return; }
  // the bus is drawn in its lane and clear of the traffic, a little off the route line
  const e = b.was && mv.vis.find(q => sameBus(q, b.v)); if (e) { const ex = e.x - b.was.x, ey = e.y - b.was.y, k = b.set ? Math.min(1, el * 5) : 1; if (Math.hypot(ex, ey) < 9) { b.x += (ex - b.x) * k; b.y += (ey - b.y) * k; b.set = true; } } b.was = { x: w.x, y: w.y };
  const turn = ((vhead(b.v, w) - b.h + 540) % 360 + 360) % 360 - 180, t = turn * (el ? Math.min(1, el * 4) : 1); b.h += t; st.az = (st.az + t + 360) % 360;
  const a = b.h * RAD, f = b.behind ? -16 : 6.6; st.ex = w.x + b.x + Math.sin(a) * f; st.ey = w.y + b.y + Math.cos(a) * f; st.x = st.ex; st.y = st.ey; const z = Math.max(w.z, groundZ(w.x, w.y) - .5) + (b.behind ? 5.4 : 2.15); b.z = el ? mix(b.z, z, Math.min(1, el * 6)) : z;
  const key = vsel.key + '|' + b.behind;
  if (b.cardKey === key) { poke(); return; }
  b.cardKey = key;
  const dd = [...$('#card').querySelectorAll('dt')].find(q => q.textContent === 'Next stop')?.nextElementSibling?.textContent, text = [$('#card h2')?.textContent, $('#card .sub')?.textContent, dd, b.behind].join('|');
  if (text !== b.text) { b.text = text; $('#board h2').textContent = $('#card h2').textContent; $('#busTo').textContent = $('#card .sub').textContent; $('#busNext').textContent = dd ? (dd === 'Last stop' ? 'This is the last stop' : 'Next stop: ' + dd) : ''; $('#busLook').textContent = b.behind ? 'Front window' : 'See it from behind'; $('#busSrc').textContent = b.v.live ? 'A live position from the MTA.' : 'It runs on the MTA timetable.'; }
  poke();
}
function busGone() { if (!st.bus) return; st.bus = null; $('#board').hidden = true; document.body.classList.remove('aboard'); }
function busOff(why) { st.fol = null; if (st.walk) setWalk(false); st.az = (st.az + 360) % 360; vbtn(); if (why) notify(why); poke(); }
async function busAny() {
  const ask = ++trainRequest; leaveTools(); only.clear(); if (tool.past) tool.year(0); if (st.mode) setMode(0); if (!mv.showBus) $('#ck').click(); if (mv.xOn) $('#bSub').click(); if (st.walk) setWalk(false); if (!st.rate && !st.now) { st.rate = 1; sunUI(); }
  // the nearest one with a few minutes left to go
  const find = () => mv.vis.filter(v => v.s?.kind === 0 && v.kd < 2 && Math.hypot(v.x - st.x, v.y - st.y) < 2500 && (v.live || v.s.td[v.q] - (st.min * 60 + v.off - v.s.ts[v.q]) > 300)).sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y))[0];
  const wait = async () => { for (let i = 0; i < 12; i++) { const v = find(); if (v || ask !== trainRequest) return v; await new Promise(r => setTimeout(r, 500)); } };
  if (st.d > 1500) flyTo({ d: 900, tilt: 34 });
  const progress = loadingNotice(ask, 'Looking for a bus nearby…');
  let v = await wait();
  progress();
  if (ask !== trainRequest) return;
  if (!v) {
    const p = PJ(-73.9857, 40.7497);
    const midtown = loadingNotice(ask, 'Trying Midtown for a bus…');
    flyTo({ x: p.x, y: p.y, d: 800, tilt: 34 });
    v = await wait();
    midtown();
    if (ask !== trainRequest) return;
  }
  if (!v) return notify('No bus is close by right now. Try again in a minute.'); busOn(v);
}
$('#busOff').onclick = () => busOff(); $('#busLook').onclick = () => { const b = st.bus; if (!b) return; b.behind = !b.behind; st.az = b.h; st.look = b.behind ? -10 : -3; busEye(0); };
// ---------- inside the subway
let under_ = null; const rideOn = () => !!under_?.on;
async function rideIn(o) { // o: { v } a train's card, { at: gtfs ids, dir } a platform, { life } someone on their way
  if (!mv.sub) return notify('The subway is still loading. Try again in a moment.'); closeMenus(); for (const d of document.querySelectorAll('dialog[open]')) d.close();
  const request = ++trainRequest;
  const progress = loadingNotice(request, 'Opening the subway…');
  try {
    if (!under_) {
      const { subway } = await import('./subway.js');
      if (request !== trainRequest) return;
      under_ = subway({ R, mv, work, small });
    }
    await under_.load();
  } catch (e) {
    if (request === trainRequest) notify('The subway car couldn’t load. Try again in a minute.');
    return;
  } finally { progress(); }
  if (request !== trainRequest) return;
  const u = under_, T = st.min * 60, day = dayType(0), yest = dayType(-1); u.who = null; u.live = null; u.life = null; u.at = null; u.gap = 300; u.later = null; if (tool.past) tool.year(0); if (st.rate !== 1 && !st.now) { st.rate = 1; sunUI(); }
  if (o.life) { u.life = o.life; if (!rideLife(T)) { u.life = null; return notify(`${o.life.name} isn’t taking the subway right now.`); } }
  else if (o.v) { u.view = 'car'; if (o.v.rt) { u.live = o.v.rt; u.trip = u.reported(o.v.rt, T - Date.now() / 1000); } else u.trip = u.planned(o.v.s, o.v.q, o.v.off); if (!u.trip) return notify('There’s no report on that train right now.'); }
  else { u.view = 'plat'; u.at = o.at; u.dir = o.dir ?? 0; if (!ridePlat(T, day, yest)) { u.dir = 1 - u.dir; if (!ridePlat(T, day, yest)) return notify('No trains stop here at this hour.'); } }
  u.on = true; u.key = ''; u.panel = ''; u.look(); document.body.classList.add('riding'); $('#ride').hidden = $('#rideP').hidden = false; poke(); setTimeout(() => $('#rideL button')?.focus({ preventScroll: true }), 50);
}
function rideLife(T) { const u = under_, p = u.life, n = lives.now(p, T), s = n.stage; if (!s || !s.r || s.r.s !== mv.sub || s.how !== 'ride' && s.how !== 'wait') return false; const r = s.r; if (u.legOf !== r || !u.on) { u.legOf = r; u.trip = u.planned(r.s, r.q, r.off); u.who = { i: r.i, j: r.j, k: p.k, p, wait: 90 }; } const was = u.view; u.k = r.i; if (s.how === 'wait' && T < u.trip.arr[r.i] + 1) u.view = 'plat'; else if (was === 'plat' && T > u.trip.dep[r.i] + 1 || !u.on) u.view = 'car'; if (was !== u.view && u.on) u.look(); return true; }
function ridePlat(T, day, yest) { const u = under_, N = u.next(u.at, u.dir, T, day, yest); if (!N) return false; if (!u.trip || u.trip.seed !== N.t.seed || u.k !== N.k) { u.trip = N.t; u.k = N.k; } u.gap = N.gap; u.later = N.later; return true; }
function rideOut() { const u = under_; if (!u?.on) return; u.on = false; u.free(); document.body.classList.remove('riding'); $('#ride').hidden = $('#rideP').hidden = $('#rideW').hidden = true; dirty = true; shDirty = [2, 2]; lastPlan = 0; if (vsel) { vsel.key = ''; } poke(); }
function rideDraw(el) {
  const u = under_, T = st.min * 60, day = dayType(0), yest = dayType(-1); if (!u.on) return; const date = new Date(YEAR, 0, st.day); if (lives.ready) lives.clock(T, day, date);
  if (u.life) { if (!rideLife(T)) { const p = u.life; rideOut(); return lifeGo(p); } } else if (u.at && u.view === 'plat' && !u.stay) { if (!ridePlat(T, day, yest)) { rideOut(); return notify('That was the last train here for now.'); } } else if (u.live) { if (lr.trains.has(u.live.id) && u.stamp !== u.live.stamp) { u.stamp = u.live.stamp; const t = u.reported(u.live, T - Date.now() / 1000); if (t) { t.sims = u.trip.p === t.p ? u.trip.sims : t.sims; u.trip = t; } } }
  if (T > u.trip.dep[u.trip.n - 1] + 4 && !u.at && !u.life) { rideOut(); select(null); return notify('That was the last stop.'); }
  const wide = W_ > 760; u.draw(T, { W: W_, H: H_, dpr: Math.min(devicePixelRatio || 1, small ? 1.6 : 2), day, month: date.getMonth(), night: U.uNight.value, shift: wide ? [-Math.min(180, W_ * .16), 0] : [0, H_ * .13] }); if (!u.on) return;
  const t = u.trip, s = u.st, k = u.view === 'plat' ? u.k : s.k, nm = i => mv.sub.h.stopname[t.ids[i]], R0 = mv.sub.h.routes[t.r], left = t.arr[u.k] - T, c = u.crowds.car(t, u.n >> 1, day, u.who), leg = s.k, aboard = c.on[leg].length, h = Math.floor((T / 3600 % 24 + 24) % 24), nEnt = u.crowds.entries(t.ids[k], h, day);
  const where = u.view === 'plat' ? (left > 0 ? `Next train in ${left < 60 ? Math.ceil(left / 5) * 5 + ' seconds' : Math.round(left / 60) + (Math.round(left / 60) === 1 ? ' minute' : ' minutes')}` : T < t.dep[u.k] ? 'Train in the station' : 'Train leaving') : s.in ? (s.k === t.n - 1 ? `Last stop, ${nm(s.k)}` : `At ${nm(s.k)}`) : `Next stop: ${nm(s.k + 1)}, ${hm(((t.arr[s.k + 1] / 60) % 1440 + 1440) % 1440)}`;
  const note = u.view === 'plat' ? (nEnt ? `About ${nEnt.toLocaleString('en-US')} people an hour come into this station at this time on ${['an ordinary weekday', 'a Saturday', 'a Sunday'][day]}.` : 'The MTA doesn’t publish an hourly count for this station.') : `${aboard} ${aboard === 1 ? 'person' : 'people'} in this car.`;
  const name = R0[0] === 'SI' ? 'Staten Island Railway' : /S$|^H$/.test(R0[0]) ? cap(R0[2]) : `${R0[0].replace('X', '')}${R0[0].endsWith('X') ? ' express' : ''} train`, title = u.view === 'plat' ? nm(u.k) : `${name} to ${t.to}`, key = [t.r, title, where, note, u.view, u.at, u.life?.id, u.stay].join('|');
  if (key !== u.key) { const fresh = u.panel !== [t.r, u.view, u.life?.id, !!u.at].join(); u.key = key; $('#ride h2').textContent = title; $('#rideN').textContent = (u.life ? `${lifeNow(u.life)}. ${where}.` : u.view === 'plat' ? `${name} to ${t.to}. ${where}.` : where + '.').replace(/\.\./g, '.'); $('#rideC').textContent = note; if (fresh) { u.panel = [t.r, u.view, u.life?.id, !!u.at].join(); const g = $('#rideB').getContext('2d'); g.clearRect(0, 0, 96, 96); u.symbol(g, R0[0], 48, 48, 46); const B = []; if (u.view === 'plat') { if (!u.life) B.push(['Other direction', () => { const d = u.dir; u.dir = 1 - d; if (!ridePlat(st.min * 60, dayType(0), dayType(-1))) { u.dir = d; notify('Trains leave from here one way only.'); } }]); if (!u.life) B.push(['Get on this train', () => { const t = u.trip, T = st.min * 60; u.at = null; u.view = 'car'; u.look(); if (T < t.arr[u.k] - 45 && !st.now) { st.min = (t.arr[u.k] - 12) / 60; setT(); } }]); } else { B.push([u.view === 'car' ? 'Stand inside' : 'Cutaway view', () => { u.view = u.view === 'car' ? 'seat' : 'car'; u.look(); }]); if (!u.life) B.push(['Get off at the next stop', () => { const t = u.trip, q = u.st, i = q.in ? q.k : Math.min(t.n - 1, q.k + 1); const id = t.ids[i], w = u.way([id]); u.live = null; u.dir = 0; u.at = [id]; const dir = i < t.n - 1 ? w(t.p, i) : 0; u.dir = dir; u.view = 'plat'; if (!ridePlat(st.min * 60, dayType(0), dayType(-1))) { u.dir = 1 - dir; ridePlat(st.min * 60, dayType(0), dayType(-1)); } u.look(); }]); } B.push(['Back to the city', () => { const v = u.life; rideOut(); if (v) lifeGo(v); }]); const links = $('#rideL'), active = Array.from(links.children).indexOf(document.activeElement); links.replaceChildren(...B.map(([a, f]) => { const b = document.createElement('button'); b.textContent = a; b.onclick = () => { f(); u.key = ''; u.panel = ''; }; return b; })); if (active >= 0) links.children[Math.min(active, B.length - 1)]?.focus({preventScroll:true}); } }
  const W = $('#rideW'); W.hidden = !u.life || !u.tag; if (!W.hidden) { W.textContent = u.life.name; W.style.transform = `translate(${Math.round(u.tag[0])}px,${Math.round(u.tag[1])}px) translate(-50%,-100%)`; }
}
{ const P = new Map(), e = $('#rideP'); let gap = 0; e.onpointerdown = q => { e.setPointerCapture(q.pointerId); P.set(q.pointerId, [q.clientX, q.clientY]); gap = 0; }; e.onpointermove = q => { const a = P.get(q.pointerId), u = under_; if (!a) return; const dx = q.clientX - a[0], dy = q.clientY - a[1]; P.set(q.pointerId, [q.clientX, q.clientY]); if (P.size === 2) { const [m, n] = [...P.values()], g = Math.hypot(m[0] - n[0], m[1] - n[1]); if (gap) u.dist = clamp(u.dist * gap / g, 7, 70); gap = g; return; } const s = u.view === 'seat' ? .16 : -.28; u.az += dx * s; u.tilt = clamp(u.tilt + dy * (u.view === 'seat' ? -.12 : .22), u.view === 'seat' ? -35 : 3, u.view === 'seat' ? 50 : 82); }; e.onpointerup = e.onpointercancel = q => { P.delete(q.pointerId); gap = 0; }; e.addEventListener('wheel', q => { q.preventDefault(); under_.dist = clamp(under_.dist * Math.exp(q.deltaY * .0012), 7, 70); }, { passive: false });
  addEventListener('keydown', q => { if (!rideOn()) return; if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); const p = under_.life; rideOut(); if (p) lifeGo(p); } else if (/^Arrow/.test(q.key)) { q.preventDefault(); q.stopPropagation(); if (q.key === 'ArrowLeft') under_.az -= 4; if (q.key === 'ArrowRight') under_.az += 4; if (q.key === 'ArrowUp') under_.tilt = clamp(under_.tilt + 3, -35, 82); if (q.key === 'ArrowDown') under_.tilt = clamp(under_.tilt - 3, under_.view === 'seat' ? -35 : 3, 82); } }, { capture: true }); }
// a train under way to step into, one with some distance still to go
async function rideAny() {
  if (!mv.sub) {
    const request = ++trainRequest;
    const progress = loadingNotice(request, 'Loading subway schedules…');
    for (let i=0; i<40 && !mv.sub && request===trainRequest; i++)
      await new Promise(resolve=>setTimeout(resolve,200));
    progress();
    if (request !== trainRequest) return;
  }
  const s = mv.sub, T = st.min * 60, day = dayType(0), yest = dayType(-1), L = []; if (!s) return notify('The subway is still loading. Try again in a moment.'); for (let q = 0; q < s.ts.length; q++) for (const off of [0, 86400]) { if (s.tk[q] !== (off ? yest : day)) continue; const t = T + off - s.ts[q]; if (t > 240 && t < s.td[q] * .6 && s.td[q] > 1500 && s.h.routes[s.pr[s.tp[q]]][0] !== 'SI') L.push({ s, q, off }); } if (!L.length) return notify('No trains are running right now.'); rideIn({ v: L[Math.floor(Math.random() * L.length)] }); }
const idsAt = s => { const S = mv.sub, h = S.h, at = new Map(); for (let p = 0; p < S.pn.length; p++) for (let i = 0; i < S.pn[p]; i++) { const id = h.stops[S.ps[S.po[p] + i]]; if (h.stopname[id] === s.n && !at.has(id)) { const w = mv.pose(S, S.pp[p], S.pd[S.po[p] + i]); at.set(id, [w.x, w.y]); } } return [...at].filter(([, a]) => Math.hypot(a[0] - s.x, a[1] - s.y) < 420).map(a => a[0]); };
// ---------- the 50 made-up New Yorkers
const lifeView = w => w.how === 'ride' ? w.r.s.kind === 1 ? 420 : w.r.s.kind === 3 ? 380 : 190 : w.how === 'drive' || w.how === 'bike' ? 110 : w.how === 'in' && !w.out ? 170 : 46;
function lifeZoom(el) { const w = vsel?.w; if (!w) return; const k = w.how + (w.r?.q ?? '') + (w.out ? 1 : 0); if (vsel.how !== k) { if (vsel.how !== undefined) vsel.zoom = lifeView(w); vsel.how = k; vsel.had = st.d; } if (vsel.zoom) { if (Math.abs(st.d - vsel.had) > .5 || Math.abs(st.d - vsel.zoom) < 2) vsel.zoom = 0; else { st.d += (vsel.zoom - st.d) * Math.min(1, el * 1.6); vsel.had = st.d; } } }
const OPEN = q => q[0].toUpperCase() + q.slice(1), trainOf = r => { const R = r.s.h.routes[r.s.pr[r.p]], n = R[0]; return r.s.kind === 3 ? 'the Staten Island Ferry' : r.s.kind === 0 ? `the ${busName(n)}` : n === 'SI' ? 'the Staten Island Railway' : `${/^[8AFLMNRS]/.test(n) ? 'an' : 'a'} ${n.replace('X', '')} train`; }, rideStop = (r, i) => { const s = r.s; return (s.kind === 1 ? stopName(s, s.ps[s.po[r.p] + i]) : s.kind ? String(stopName(s, s.ps[s.po[r.p] + i])) : tidy(stopName(s, s.ps[s.po[r.p] + i]))); }, lifeMin = t => hm(((t / 60) % 1440 + 1440) % 1440), dest = q => q.t.to === 'home' ? 'home' : 'to ' + q.t.to;
const lifeHow = q => { const G = q.t.legs, r = [...new Set(q.S.filter(s => s.how === 'ride').map(s => s.r.s.kind === 3 ? 'ferry' : s.r.s.kind === 0 ? 'bus' : 'train'))]; return r.length ? r.map((x, i) => i ? x : OPEN(x)).join(' and ') : G.some(g => g.m === 'c') ? 'Drive' : G.some(g => g.m === 'b') ? 'Bike' : 'Walk'; };
function lifeNow(p) { // what they're up to, in a few words
  if (!lives.people.length) return ''; const n = lives.now(p), by = n.trip, s = n.stage; if (!by) { const w = n.place === 'home' ? 'At home' : 'At ' + n.place; return n.next ? `${w} until ${lifeMin(n.next.t0)}` : w; }
  const to = dest(by), lead = by.lead ? ` with ${by.lead.name}` : by.t.with ? ` with ${by.t.with.map(id => lives.people.find(q => q.id === id).name).join(' and ')}` : ''; if (s.how === 'ride') return `On ${trainOf(s.r)} to ${rideStop(s.r, s.r.j)}`; if (s.how === 'wait') return `Waiting for ${trainOf(s.r)}, due at ${lifeMin(s.r.dep)}`; if (s.how === 'exit') return `Leaving ${s.r.s.kind === 3 ? 'the ferry terminal' : 'the station'}`;
  const next = by.S[by.S.indexOf(s) + 1]; if (s.how === 'walk' && next?.how === 'wait') return `Walking to ${trainOf(next.r)}`; if (s.how === 'walk' && next?.how === 'drive') return 'Walking to the car'; return `${{ walk: p.age < 2 ? 'Rolling' : 'Walking', drive: 'Driving', bike: 'Biking' }[s.how]} ${to}${lead}`; }
function lifecard(v) {
  const p = v.life, w = vwhere(v); if (!w) return select(null); vsel.w = w; mv.keep = w.how === 'ride' ? w.r : null; const n = w.n, line = lifeNow(p), L = lives.today(p), key = [line, L.length, !!st.fol, mv.xOn, w.under].join(); if (key === vsel.key) return; vsel.key = key;
  const rows = L.map(q => `<li${n.trip === q ? ' aria-current="true"' : ''}><b>${lifeMin(q.t0)}</b> ${esc(`${lifeHow(q)} ${dest(q)}${q.lead ? ` with ${q.lead.name}` : q.t.with ? ` with ${q.t.with.map(id => lives.people.find(a => a.id === id).name).join(' and ')}` : ''}`)}</li>`).join(''), under = w.under && !mv.xOn ? ' The train is underground here, so the name marks the spot on the street above.' : '';
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(p.name)}, ${p.age}</h2><p class="sub">${esc(p.who)}, ${esc(p.area)}</p><p class="lifeNow">${esc(line.replace(/\.$/, ''))}.${under}</p>${rows ? `<h3>Today</h3><ol class="lifeDay">${rows}</ol>` : '<p>Staying in today.</p>'}<p class="links"><button id="fo">${st.fol ? 'Stop following' : 'Follow ' + esc(p.name)}</button>${n.trip ? '' : '<button id="lifeNext">Skip to the next trip</button>'}${n.stage?.r?.s === mv.sub && mv.sub && /ride|wait/.test(n.stage.how) ? `<button id="goIn">${n.stage.how === 'ride' ? 'See inside the train' : 'See the platform'}</button>` : ''}<button id="lifeElse">Someone else</button></p><p class="how">${esc(p.name)} is made up, and so is this schedule. The streets, buildings and timetables are real. <a href="method.html#fifty-new-yorkers">How it works</a></p>`;
  $('#card').hidden = false; $('#card .x').onclick = () => { st.fol = null; select(null); }; $('#fo').onclick = () => { if (st.fol) st.fol = null; else follow(); vsel.key = ''; vtick(); poke(); }; $('#lifeElse').onclick = lifeOpen; if ($('#goIn')) $('#goIn').onclick = () => rideIn({ life: p }); if ($('#lifeNext')) $('#lifeNext').onclick = () => lifeSkip(p); }
// Look ahead over weekends and holidays without moving the city clock on a miss.
function upcomingTrip(people) {
  try {
    for (let offset = 0; offset <= 7; offset++) {
      if (offset) lives.clock(0, dayType(offset), new Date(YEAR, 0, st.day + offset));
      let first;
      for (const p of people) {
        const q = offset ? lives.today(p)[0] : lives.now(p).next;
        if (q && (!first || q.t0 < first.q.t0)) first = { p, q, offset };
      }
      if (first) return first;
    }
  } finally {
    lives.clock(st.min * 60, dayType(0), new Date(YEAR, 0, st.day));
  }
}
function lifeSkip(p, trip = upcomingTrip([p])) {
  if (!trip) return notify(p.name + ' has no trips scheduled this week.');
  const {q, offset: ahead} = trip;
  const date = new Date(YEAR, 0, st.day + ahead);
  st.day += ahead;
  if (date.getFullYear() !== YEAR) { st.day -= daysIn(YEAR); YEAR = date.getFullYear(); }
  st.min = Math.max(0, q.t0 - 4) / 60;
  st.rate = 1;
  setT();
  lives.clock(st.min * 60, dayType(0), date);
  lifeGo(p);
}
function lifeGo(p) { if ($('#lives').open) $('#lives').close(); leaveTools(); if (only.on) only.clear(); if (tool.past) tool.year(0); if (st.mode) setMode(0); if (mv.xOn) $('#bSub').click(); vcard({ life: p }); if (!vsel) return; follow(); vsel.key = ''; vtick(); poke(); }
function lifePool() {
  const b = +$('#lifeB').value;
  return lives.people.filter(p => !b || p.boro === b).map(p => [p, lives.now(p)]);
}
function lifeRows() {
  const all = lifePool(), moving = all.filter(([, n]) => n.trip);
  const P = ($('#lifeMoving').checked ? moving : all).sort((a,c) =>
    !!c[1].trip - !!a[1].trip || a[0].name.localeCompare(c[0].name));
  $('#lifeCount').textContent = moving.length + ' of ' + all.length + ' traveling';
  $('#lifeAny').textContent = moving.length ? 'Pick someone who’s out now' : 'Jump to the next trip';
  $('#lifeList').innerHTML = P.map(([p, n]) => `<button data-life="${p.id}"><b>${esc(p.name)}, ${p.age}</b><span>${esc(p.who)}, ${esc(p.area)}</span><span class="${n.trip ? 'out' : ''}">${esc(lifeNow(p))}</span></button>`).join('');
  if (!P.length) $('#lifeList').innerHTML = '<p>Nobody here is traveling right now. Uncheck “On the move” to see everyone.</p>';
}
async function lifeOpen() {
  closeMenus();
  if (!lives.ready) {
    const request = ++trainRequest;
    const progress = loadingNotice(request, 'Loading New Yorkers and their routes…');
    try { await lives.load(); }
    catch {
      if (request === trainRequest) notify('The list couldn’t load. Try again in a minute.');
      return;
    } finally { progress(); }
    if (request !== trainRequest) return;
  }
  lives.clock(st.min * 60, dayType(0), new Date(YEAR, 0, st.day));
  lifeRows();
  $('#lives').showModal();
  $('#lives').scrollTop = 0;
}
$('#lifeB').onchange = $('#lifeMoving').onchange = lifeRows;
$('#lives .x').onclick = () => $('#lives').close();
$('#lifeList').onclick = e => {
  const id = e.target.closest('[data-life]')?.dataset.life;
  const p = lives.people.find(p => p.id === id);
  if (p) { rememberView(p.name); lifeGo(p); }
};
$('#lifeAny').onclick = () => {
  const all = lifePool(), moving = all.filter(([, n]) => n.trip);
  const longer = moving.filter(([, n]) => !n.lead && n.trip.t1 - lives.T > 90);
  const choices = longer.length ? longer : moving;
  if (choices.length) {
    const [p] = choices[Math.floor(Math.random() * choices.length)];
    rememberView(p.name);
    return lifeGo(p);
  }
  const soon = upcomingTrip(all.map(([p]) => p));
  if (!soon) {
    $('#lifeCount').textContent = 'No trips scheduled this week.';
    return;
  }
  rememberView(soon.p.name);
  lifeSkip(soon.p, soon);
};
// names over the ones in view
const tags = new Map(); function lifeTags() { const T = $('#lifeTags'), sel = vsel?.v.life; if (!sel) mv.keep = null; const show = lives.ready && lives.on && !tool.past && !painted() && !data() && (sel || st.d < 900 && !mv.xOn); T.hidden = !show; if (!show) return; for (const p of lives.people) { let t = tags.get(p); let at = null; if (p === sel || p.shown && Math.hypot(p.c.x - st.x, p.c.y - st.y) < 350 || p.run && p.at && Math.hypot(p.at.x - st.x, p.at.y - st.y) < 350) { const w = p === sel ? vsel.w || lives.where(p) : lives.where(p); at = w && mv.project(w.x, w.y, w.z + w.tall, W_, H_); p.xy = at && mv.project(w.x, w.y, w.z + w.tall * .5, W_, H_); } else p.xy = null; if (!at || at[0] < -80 || at[0] > W_ + 80 || at[1] < 0 || at[1] > H_ + 20) { if (t) t.hidden = true; continue; } if (!t) { t = document.createElement('b'); t.textContent = p.name; T.append(t); tags.set(p, t); } t.hidden = false; t.className = p === sel ? 'on' : ''; t.style.transform = `translate(${Math.round(at[0])}px,${Math.round(at[1])}px) translate(-50%,-100%)`; } }
const lifeHit = (x, y, far) => { if (!lives.ready || !lives.on || mv.xOn || tool.past) return null; let best = null, bd = 18; for (const p of lives.people) if (p.xy && p.xy[2] < far * 1.03 + 6) { const d = Math.min(Math.hypot(p.xy[0] - x, p.xy[1] - y), tags.get(p)?.hidden === false ? Math.hypot((p.xy[0] - x) * .5, p.xy[1] - y - 26) : 99); if (d < bd) { bd = d; best = p; } } return best; };
const vbtn = () => { if (vsel) { vsel.key = ''; vtick(); } };
function follow() { if (st.walk) setWalk(false); const { v, w } = vsel; if ((v.s?.kind === 1 || v.s?.kind === 2) && w.kd === 0 && !mv.xOn && !only.trains) $('#bSub').click(); if (st.rate > 10) { st.rate = 10; st.now = false; sunUI(); } const tr = v.air || v.s?.kind === 1 || v.s?.kind === 2, hd = vhead(v, w), off = tr ? 24 : 6; flyTo({ x: w.x, y: w.y, d: v.ship ? shipRange(v.ship, true) : v.rider ? 85 : v.life ? lifeView(w) : v.air ? clamp(air.span(v.air) * 9, 120, 480) : tr ? 300 : 170, az: hd + off, tilt: v.ship && w.v < .5 ? 58 : tr ? 26 : v.life ? 40 : 34, then: () => { if (vsel?.v !== v) return; st.fol = v; st.fz = st.az; st.fo = off; } }, 1200); }
function ride(el) { if (st.bus) return busEye(el); if (st.fol?.life) lifeZoom(el); if (!vsel || !st.fol) { st.fol = null; return; } const w = vwhere(st.fol); if (!w) { st.fol = null; return; } st.x = w.x; st.y = w.y; st.z += (w.z - st.z) * .2; if (st.fz !== null) { if (Math.abs(((st.az - st.fz + 540) % 360) - 180) > .01) st.fz = null; else { const g = vhead(st.fol, w) + st.fo; st.az += (((g - st.az + 900) % 360) - 180) * Math.min(1, el * 1.4); st.fz = st.az; } } poke(); }
// ---------- stations, named while the subway shows
const stationDots = document.createElementNS('http://www.w3.org/2000/svg','path');
$('#lab').prepend(stationDots);
let STA = null, LB = []; const labS = $('#lab'), pool = [];
function stations() { if (STA || !mv.sub) return STA; STA = []; const subway = new Set(mv.sub.h.stations); for (const x of [...mv.sub.h.stations, ...(mv.rail ? mv.rail.h.stations : [])]) { const m = STA.find(q => q.n === x[0] && Math.hypot(q.x - x[1], q.y - x[2]) < 260); if (m) { m.r += ' ' + x[6]; m.all.push(x); } else STA.push({ subway: subway.has(x), n: x[0], x: x[1], y: x[2], z: x[3], r: x[6], all: [x] }); } for (const s of STA) s.r = [...new Set(s.r.split(' '))].join(' '); return STA; }
function names() {
  LB = [];
  only.markers(cam,st.d,W_,H_);
  const on = (only.stations || mv.xOn && mv.x > .4 && st.d < 26000) && stations();
  if (only.stations && on) {
    let d = '';
    for (const s of STA) {
      if (!only.trains && !s.subway) continue;
      const p = mv.project(s.x,s.y,s.z+2,W_,H_);
      if (p && p[0]>=0 && p[1]>=0 && p[0]<=W_ && p[1]<=H_)
        d += 'M'+Math.round(p[0])+' '+Math.round(p[1])+'h.1';
    }
    stationDots.setAttribute('d',d);
    stationDots.style.strokeWidth = st.d>23000 ? '3px' : '6px';
  } else if (stationDots.hasAttribute('d')) stationDots.removeAttribute('d');
  let k = 0; if (on && st.d < 26000) { const L_ = []; for (const s of STA) { if (only.stations && !only.trains && !s.subway) continue; const p = mv.project(s.x, s.y, s.z + 2, W_, H_); s.p = null; if (p && p[0] > 4 && p[0] < W_ - 20 && p[1] > 60 && p[1] < H_ - 60) { s.p = p; L_.push(s); } } L_.sort((a, b) => (a.p[2] - b.p[2]) - (a.r.length - b.r.length) * st.d * .02); const B = [], max = small ? 16 : 46; for (const s of L_) { if (k >= max) break; const w = (s.n.length + s.r.length * .9 + 2) * 6.6 + 8, x = s.p[0] + 7, y = s.p[1]; if (x + w > W_ || B.some(b => x < b[2] && x + w > b[0] && y - 9 < b[3] && y + 9 > b[1])) continue; B.push([x - 8, y - 9, x + w, y + 9]); LB.push([x - 2, y - 9, x + w, y + 9, s]); let e = pool[k]; if (!e) { e = document.createElementNS('http://www.w3.org/2000/svg', 'text'); e.innerHTML = '<tspan></tspan><tspan class="r" dx="6"></tspan>'; labS.append(e); pool.push(e); } e.setAttribute('x', x.toFixed(1)); e.setAttribute('y', (y + 4).toFixed(1)); e.children[0].textContent = s.n; e.children[1].textContent = s.r.replace(/_/g, ' '); e.style.display = ''; k++; } }
  if (!on && !only.on) k = pens();
  for (; k < pool.length; k++) pool[k].style.display = 'none';
}
// Zoo yards by name, with a word on why one is empty
function pens() {
  if (!fauna.on || !fauna.zooNear || st.d > 900 || painted()) return 0;
  const L = [], B = []; let k = 0;
  for (const e of fauna.zoos.pens) {
    // At street level a distant pen can be hidden by a whole neighborhood.
    if(st.walk ? Math.hypot(e.x-st.ex,e.y-st.ey)>130 : Math.hypot(e.x-st.x,e.y-st.y)>1500) continue;
    const p = mv.project(e.x, e.y, e.z + 3, W_, H_); if (p && p[0] > 4 && p[0] < W_ - 20 && p[1] > 60 && p[1] < H_ - 60) L.push([e, p]); }
  L.sort((a, b) => a[1][2] - b[1][2]);
  for (const [e, p] of L) {
    if (k >= (small ? 7 : 16)) break;
    const why = !(e.m >> fauna.month & 1) ? 'indoors for the winter' : fauna.alt < -.1 && !e.swim && !e.night ? 'in for the night' : '', w = (e.name.length + why.length) * 7 + 14, x = p[0] - w / 2, y = p[1];
    if (x < 4 || x + w > W_ - 4 || B.some(b => x < b[2] && x + w > b[0] && y - 10 < b[3] && y + 10 > b[1])) continue;
    B.push([x, y - 10, x + w, y + 10]); LB.push([x, y - 10, x + w, y + 10, { pen: e, why }]);
    let t = pool[k]; if (!t) { t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.innerHTML = '<tspan></tspan><tspan class="r" dx="6"></tspan>'; labS.append(t); pool.push(t); }
    t.setAttribute('x', x.toFixed(1)); t.setAttribute('y', (y + 4).toFixed(1)); t.children[0].textContent = e.name; t.children[1].textContent = why; t.style.display = ''; k++;
  }
  return k;
}
function pcard({ pen: e, why }) {
  select(null); const [a, b, c, d] = e.box; flyTo({ x: e.x, y: e.y, d: clamp(Math.max(c - a, d - b) * .75 + 28, 45, 110), tilt: 40 });
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(e.name)}</h2>${why ? `<p class="sub">${why === 'in for the night' ? 'In for the night. Set the clock to daytime to see them' : 'Indoors for the winter. Pick a warmer month to see them'}</p>` : ''}<p class="how">${esc(e.note || '')}</p>`;
  $('#card').hidden = false; $('#card').scrollTop = 0; $('#card .x').onclick = () => select(null);
}
function stationAt(x, y) { if (!(mv.xOn || only.stations) || !stations()) return null; let b = null, d = 16; for (const s of STA) { if (only.stations && !only.trains && !s.subway) continue; const p = mv.project(s.x, s.y, s.z + 2, W_, H_); if (!p) continue; const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; b = s; } } return b; }
function scard(s) { select(null); const T = { Subway: 'Underground', 'Open Cut': 'Open cut' }, G = new Map(); for (const x of s.all) { const dz = x[3] - x[4], k = [T[x[8]] || x[8] || (x[5] === 0 ? 'Underground' : x[5] === 2 ? 'Elevated' : 'Open air'), x[5] === 0 ? (x[9] ? `${x[8] ? 'Platform' : 'Platforms about'} ${x[9]} feet below the street, as published` : x[8] ? `Drawn ${ft(-dz)} feet below the street. No measured depth is published` : `Drawn ${ft(-dz)} feet below the street. That depth is an estimate`) : dz > 2 ? `${ft(dz)} feet above the street, from the laser scan` : dz < -2 ? `${ft(-dz)} feet below the street, in the open` : 'At street level'].join('|'); G.set(k, [...(G.get(k) || []), ...x[6].split(' ').map(q => q.replace(/_/g, ' '))]); }
  const blocks = [...G].map(([k, l]) => { const [a, b] = k.split('|'); return `<dl>${G.size > 1 ? `<dt>Lines</dt><dd>${esc(l.join(', '))}</dd>` : ''}<dt>Type</dt><dd>${esc(a)}</dd><dt>Tracks</dt><dd>${esc(b)}</dd></dl>`; }).join('');
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(s.n)}</h2><p class="sub">Station for the ${esc(s.r.split(' ').join(', ').replace(/_/g, ' '))}</p>${blocks}<p class="how">${s.all.some(x => x[8]) ? 'The white outline is the MTA’s own drawing of the station’s extent.' : 'White outlines mark platforms mapped by OpenStreetMap contributors.'}</p>${s.subway ? '<p class="links"><button id="goIn">Stand on the platform</button></p>' : ''}`; $('#card').hidden = false; $('#card').scrollTop=0; if ($('#goIn')) $('#goIn').onclick = () => { const at = idsAt(s); if (at.length) rideIn({ at }); else notify('No subway trains stop here.'); }; $('#card .x').onclick = () => select(null); }
const menus = { bWater: '#water', bTraffic: '#traffic', bSun: '#sun', bView: '#view', bFuture: '#future' }; function closeMenus(x) { for (const b in menus) if (b !== x) { $(menus[b]).classList.remove('on'); $('#' + b).setAttribute('aria-expanded', false); } } for (const b in menus) $('#' + b).onclick = () => { closeMenus(b); const on = $(menus[b]).classList.toggle('on'); $('#' + b).setAttribute('aria-expanded', on); };
// ---------- what the future could bring: loaded the first time someone asks
let ahead = null, aheadWant = false, aheadLoad = null, aheadL = null, aheadSet = null;
async function setAhead(on) {
  aheadWant = on; $('#bFuture').setAttribute('aria-pressed', on); whenUI();
  if (on && !ahead) try {
    await (aheadLoad ||= import('./future.js').then(async q => { aheadL = [q.LEVELS, q.LEVEL]; const a = q.future({ R, U, cam, groundZ, work, small: small || touch, poke, flags: $('#flags'), open: a => futureCard(a) }); for (let i = 0; i < 80 && blocks.size < man.blocks.length; i++) await new Promise(r => setTimeout(r, 250)); // the ground has to be in before anything is set on it
      await a.load(); a.items = q.ITEMS; ahead = a; }));
  } catch (e) { console.warn(e); aheadLoad = null; aheadWant = false; $('#bFuture').setAttribute('aria-pressed', false); closeMenus(); return notify('The future couldn’t load. Try again.'); }
  if (ahead) { ahead.on = aheadWant; if (aheadSet) { aheadRead(aheadSet); aheadSet = null; } if (!aheadWant) ahead.side = null; } aheadBody(); splitUI(); poke();
}
function aheadBody() {
  if (!ahead) return; const on = ahead.on;
  $('#futureBody').innerHTML = `<p>Orange marks possible changes. Some are under construction. Others may never happen.</p><button id="ahGo" class="wide" aria-pressed="${on}">${on ? 'Back to today' : 'Show the future'}</button>${on ? `<button id="ahCmp" class="wide" aria-pressed="${ahead.side !== null}">${ahead.side !== null ? 'Stop comparing' : 'Compare with today'}</button>` : ''}<h3 id="ahl">Project status</h3><div class="presets" id="ahLv" role="group" aria-labelledby="ahl">${aheadL[0].map((n, i) => `<button data-lv="${i}" aria-pressed="${ahead.lv[i]}">${n}</button>`).join('')}</div>` +
    ['towers', 'works', 'climate', 'aging', ...Object.keys(ahead.items)].filter((k, i, a) => a.indexOf(k) === i).map(k => [k, ahead.items[k]]).map(([k, [n, f]]) => `<div class="ah"><label class="ck"><input type="checkbox" data-ah="${k}" ${ahead.show[k] ? 'checked' : ''}>${n}</label><button data-about aria-expanded="false" aria-label="About: ${n}">About</button><button data-see="${k}" aria-label="Show me: ${n}">Show me</button><p class="note" hidden>${f(ahead.count)}</p></div>`).join('') + '<p class="note">For one video maker’s vision of the city in 2040, watch <a href="https://www.youtube.com/watch?v=3reczGxjZZc" target="_blank" rel="noopener">MegaBuilds</a>. Nothing here is taken from it.</p><a class="method" href="method.html#what-the-city-could-look-like-in-20-years" target="_blank" rel="noopener">Sources</a>';
  $('#ahGo').onclick = () => { setAhead(!on); hashSoon(); if (on) closeMenus(); };
  if ($('#ahCmp')) $('#ahCmp').onclick = () => $('#ahBoth').click();
  for (const q of document.querySelectorAll('[data-ah]')) q.onchange = () => { ahead.show[q.dataset.ah] = q.checked; hashSoon(); poke(); };
  const status = document.createElement('p');
  status.className='note'; status.setAttribute('role','status');
  $('#ahLv').after(status);
  function explainLevels() {
    status.hidden = ahead.lv.some(Boolean);
    status.textContent = status.hidden ? '' : 'Every status is off. Choose one above or use Show me to restore a layer.';
    for (const q of document.querySelectorAll('[data-ah]')) {
      const k=q.dataset.ah, level=aheadL[1][k];
      const visible = k==='towers' ? ahead.lv.slice(0,3).some(Boolean) :
        k==='works' ? ahead.lv[0] || ahead.lv[1] :
        k==='climate' ? ahead.lv[2] || ahead.lv[3] : ahead.lv[level];
      q.closest('.ah').classList.toggle('filtered',!visible);
    }
  }
  explainLevels();
  for (const q of document.querySelectorAll('[data-lv]')) q.onclick = () => { const i = +q.dataset.lv; ahead.lv[i] = !ahead.lv[i]; q.setAttribute('aria-pressed', ahead.lv[i]); explainLevels(); hashSoon(); poke(); };
  for (const q of document.querySelectorAll('[data-about]')) q.onclick = () => { const n = q.parentNode.querySelector('.note'), on = n.hidden; n.hidden = !on; q.setAttribute('aria-expanded', on); };
  for (const q of document.querySelectorAll('[data-see]')) q.onclick = () => aheadSee(q.dataset.see);
}
// which kinds of things are showing, as one number for links, then the place of the line if comparing
const LVBIT = [0, 20, 1, 2]; // “has a permit” came later, so it keeps older links working from the end
function aheadCode() { if (aheadSet) return aheadSet === '0' ? '' : aheadSet; const k = Object.keys(ahead?.items || {}); if (!ahead) return ''; let n = 0; k.forEach((q, i) => { if (!ahead.show[q]) n |= 1 << i + 3; }); ahead.lv.forEach((q, i) => { if (!q) n |= 1 << LVBIT[i]; }); return n || ahead.side !== null ? n + (ahead.side === null ? '' : 's' + Math.round(ahead.side * 100)) : ''; }
function aheadRead(c) { const [n, s] = c.split('s'); ahead.lv = LVBIT.map(i => !(+n >> i & 1)); Object.keys(ahead.items).forEach((q, i) => { ahead.show[q] = !(+n >> i + 3 & 1); }); ahead.side = s === undefined ? null : clamp(+s / 100, 0, 1); }
// ---------- today on one side of a line, the future on the other
function splitUI() { const can = aheadWant && !!ahead?.on && aheadCity() && !document.body.classList.contains('intro'), s = can && ahead.side !== null, b = $('#ahBoth'); if (b.hidden === can) b.hidden = !can; if (b.ariaPressed !== String(s)) { b.setAttribute('aria-pressed', s); b.textContent = s ? 'Stop comparing' : 'Compare with today'; } const q = $('#split'); if (q.hidden === s) q.hidden = !s; if (s) { q.style.left = ahead.side * 100 + '%'; q.style.setProperty('--divider',ahead.side * 100 + 'vw'); const f = Math.round(ahead.side * 100), drag = $('#split button'); drag.setAttribute('aria-valuenow', f); drag.setAttribute('aria-valuetext', f+'% today, '+(100-f)+'% in 20 years'); } }
function sideTo(f) { if (!ahead || ahead.side === null) return; ahead.side = clamp(f, .02, .98); splitUI(); poke(); hashSoon(); }
$('#ahBoth').onclick = e => { ahead.side = ahead.side === null ? .5 : null; closeMenus(); aheadBody(); splitUI(); hashSoon(); poke();
  if (!e.detail) $(ahead.side === null ? '#ahBoth' : '#split button').focus({preventScroll:true});
};
{ const b = $('#split button'); let on = false; b.onpointerdown = e => { on = true; b.setPointerCapture(e.pointerId); e.preventDefault(); e.stopPropagation(); }; b.onpointermove = e => { if (on) sideTo(e.clientX / innerWidth); }; b.onpointerup = b.onpointercancel = () => { on = false; }; b.onkeydown = e => { const pos = { ArrowLeft: ahead.side-.03, ArrowRight: ahead.side+.03, Home: .02, End: .98 }[e.key]; if (Number.isFinite(pos)) { sideTo(pos); e.preventDefault(); e.stopPropagation(); } }; }
let seeing = 0, chase = null, trainRequest = 0;
for (const e of ['pointerdown','keydown','wheel']) addEventListener(e, event => {
  if (event.target === canvas || e !== 'wheel') { chase = null; seeing++; trainRequest++; }
}, {capture:true,passive:true});
function aheadRide() { if (!chase || fly) return; const p = ahead?.on && !st.walk && chase.at(st.min * 60, dow(0)); if (!p) { chase = null; return; } const up = Math.max(0, p[2] - groundZ(p[0], p[1])), was = chase.up ?? up, q = aimAt(p, st.az, st.tilt, Math.max(30, st.d - was / Math.sin(st.tilt * RAD))); chase.up = up; const g = up ? 1 : .15; st.x += (q.x - st.x) * g; st.y += (q.y - st.y) * g; if (!up) return lim(); st.x = q.x; st.y = q.y; st.d = q.d; lim(); }
async function aheadSee(k) {
  const me = ++seeing; if (!ahead?.on) await setAhead(true); if (me !== seeing || !aheadWant || !ahead?.on || !ahead.ready || !aheadL) return; { const L = k === 'climate' ? 3 : aheadL[1][k], off = L === undefined ? !ahead.lv[0] && !ahead.lv[1] && (k==='works' || !ahead.lv[2]) : !ahead.lv[L]; if (!ahead.show[k] || off) { ahead.show[k] = true; if (off) ahead.lv[L ?? 0] = true; aheadBody(); } } leaveTools(); if (st.mode && st.mode !== 6) setMode(0); if (mv.xOn) $('#bSub').click();
  if (tool.past) tool.year(0); for (const id of { cars: ['cars'], robots: ['walkers'], chargers: ['parked'], bins: ['parked'] }[k] || []) if (!$('#' + id).checked) $('#' + id).click();
  if ((k === 'drones' && (st.min < 545 || st.min > 1015 || dow(0) % 6 === 0)) || (k === 'taxis' && (st.min < 425 || st.min > 1195))) { st.min = 660; st.rate = 1; while (dow(0) % 6 === 0) st.day = st.day > 5 ? st.day - 1 : st.day + 3; setT(); notify('Set to a weekday at 11 a.m., when these would be flying.'); }
  const p = ahead.place(k, st.min * 60, dow(0));
  if (p.ride) { const q = p.ride(st.min * 60 + 1.5, dow(0)) || [p.x, p.y, 0], tilt = p.tilt; chase = { at: p.ride, z: q[2], me }; flyTo(aimAt(q, st.az, tilt, p.near), 1500); hashSoon(); return; }
  flyTo(p, 1500); hashSoon(); if (k === 'towers' || k === 'works') return;
  for (let i = 0; i < 24; i++) { // wait for the streets to load, then move in on one that nothing hides
    await new Promise(r => setTimeout(r, 500)); if (me !== seeing || !ahead?.on || st.walk) return; if (i < 4 || fly) continue;
    const a = ahead.near(k, st.x, st.y, k === 'rail' ? 4000 : 260).find(a => k === 'rail' || plain(a)); if (!a) continue;
    if (k === 'rail') { let az = 90 - a.h / RAD; if (Math.cos((az - st.az) * RAD) < 0) az += 180; flyTo({ x: a.x, y: a.y, d: 300, tilt: 26, az: az + 28 }, 900); } else flyTo({ x: a.x, y: a.y, d: k === 'robots' ? 45 : 55, tilt: st.tilt }, 900); if (a.who) chase = { at: ahead.track(a.who) }; return; }
}
const plain = a => { const v = new THREE.Vector3(a.x - C0, a.y - C0, a.z + a.tall / 2).project(cam); if (Math.abs(v.x) > .8 || Math.abs(v.y) > .7) return false; const h = pick((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight); return h && Math.hypot(h.x - a.x, h.y - a.y, h.z - a.z) < 4; };
// where to point the camera so something up in the air sits in the middle of the view
const aimAt = (q, az, tilt, near) => { const up = Math.max(0, q[2] - groundZ(q[0], q[1])), r = up / Math.tan(tilt * RAD); return { x: q[0] + Math.sin(az * RAD) * r, y: q[1] + Math.cos(az * RAD) * r, d: up / Math.sin(tilt * RAD) + near, tilt, az }; };
$('#bFuture').onclick = () => { const on = !$('#future').classList.contains('on'); closeMenus(on ? 'bFuture' : ''); $('#future').classList.toggle('on', on); $('#bFuture').setAttribute('aria-expanded', on); if (on && !aheadWant) { setAhead(true); if (st.mode && st.mode !== 6) setMode(0); if (mv.xOn) $('#bSub').click(); hashSoon(); } };
function futureCard(a) {
  select(null); const [name, sub, rows, how] = ahead.about(a);
  $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(name)}</h2><p class="sub">${sub}</p>${rows.length ? `<dl>${rows.map(q => `<dt>${q[0]}</dt><dd>${esc(String(q[1]))}</dd>`).join('')}</dl>` : ''}<p class="how">${how}</p>`;
  $('#card').hidden = false; $('#card').scrollTop = 0; $('#card .x').onclick = () => select(null);
}
// ---------- what is on paper: proposals in public review, and floor area the zoning allows that nobody has built
const PLAN = { review: '#reviewOn', rights: '#rightsOn' }; let paper = null, paperLoad = null, paperLib = null;
const paperOn = () => $('#reviewOn').checked || $('#rightsOn').checked;
async function paperSync() {
  hashSoon(); if (!paperOn()) { if (paper) { paper.review = paper.rights = false; paper.hush(); } return poke(); }
  try {
    await (paperLoad ||= import('./plans.js').then(async q => { paperLib = q; paper = q.plans({ R, U, cam, groundZ, work, small: small || touch, poke, flags: $('#flags'), open: p => proposalCard(p) }); for (let i = 0; i < 80 && blocks.size < man.blocks.length; i++) await new Promise(r => setTimeout(r, 100)); }));
    if ($('#reviewOn').checked) await paper.loadReview(); if ($('#rightsOn').checked) await paper.loadRights();
  } catch (e) { console.warn(e); if (!paper) paperLoad = null; for (const k in PLAN) $(PLAN[k]).checked = false; return notify('The planning records couldn’t load. Try again.'); }
  paper.review = $('#reviewOn').checked; paper.rights = $('#rightsOn').checked;
  if (paper.list) $('#reviewNote').innerHTML = `${paper.list.filter(p => p.s).length} proposals in public review and ${paper.list.filter(p => !p.s).length} about to begin, from <a href="https://zap.planning.nyc.gov/projects" target="_blank" rel="noopener">City Planning’s records</a> as of ${paperLib.day(paper.read)}. They ask for things like new zoning, a special permit or the sale of city land. Pink marks each site. Tap a name for its stage and next date.`;
  if (paper.lots) $('#rightsNote').innerHTML = `Each blue block holds the floor area the zoning allows on a lot and nobody has built, stacked above what’s there. A real building would take another shape. ${paper.lots.n.toLocaleString()} lots have room for 10,000 square feet or more. Public land, parks, landmarks, lots over five acres and sites with a big building already on the way are left out. Height limits, or rights already sold to a neighbor, can leave less. <a href="method.html#plans-and-zoning" target="_blank" rel="noopener">How it’s worked out</a>`;
  poke();
}
for (const k in PLAN) $(PLAN[k]).onchange = paperSync;
for (const q of document.querySelectorAll('#view [data-about]')) q.onclick = async () => { const n = q.parentNode.querySelector('.note'), on = n.hidden; if (on && !n.textContent) { n.textContent = 'Turn this layer on to load it.'; } n.hidden = !on; q.setAttribute('aria-expanded', on); };
for (const q of document.querySelectorAll('[data-plan]')) q.onclick = async () => { const k = q.dataset.plan; leaveTools(); only.clear(); if (st.mode) setMode(0); if (tool.past) tool.year(0); if (mv.xOn) $('#bSub').click(); $(PLAN[k]).checked = true; flyTo(k === 'review' ? { ...PJ(-73.9945, 40.7195), d: 2600, tilt: 42, az: 20 } : { ...PJ(-73.9905, 40.7440), d: 1500, tilt: 30, az: 29 }, 1500); await paperSync(); };
function paperCard(html) { select(null); $('#card').innerHTML = `<button class="x" aria-label="Close">Close</button>${html}`; $('#card').hidden = false; $('#card').scrollTop = 0; $('#card .x').onclick = () => select(null); }
function proposalCard(p) { paperCard(`<h2>${esc(paperLib.short(p))}</h2><p class="sub">${p.s ? 'Proposal in public review' : 'Proposal about to enter public review'}</p><dl>${paperLib.facts(p).map(q => `<dt>${q[0]}</dt><dd>${esc(q[1])}</dd>`).join('')}</dl><p class="how">From City Planning’s records on ${paperLib.day(paper.read)}. The pink outline is the lots in the application. The plan’s size is read from its description and can change during review.</p><p class="links"><a href="${paperLib.page(p)}" target="_blank" rel="noopener">Read the application and how to comment</a></p>`); }
const sqft = n => paperLib.area(n).toLocaleString() + ' square feet';
const rightsRow = a => a && ['Unused zoning', `About ${sqft(a.free)}. The zoning (${a.zone}) allows about ${sqft(a.allow)} on this lot, and ${a.built ? `about ${sqft(a.built)} is built` : 'nothing is built'}`];
function rightsCard(a) { paperCard(`<h2>${esc(a.address || 'Lot ' + a.bbl)}</h2><p class="sub">Zoning nobody has used</p><dl><dt>Unused</dt><dd>About ${sqft(a.free)}</dd><dt>Allowed</dt><dd>About ${sqft(a.allow)}</dd><dt>Built</dt><dd>${a.built ? 'About ' + sqft(a.built) : 'Nothing on file'}</dd><dt>Zoning</dt><dd>${esc(a.zone)}</dd></dl><p class="how">An estimate from the city’s tax-lot file, version ${esc(paper.lots.version)}: the lot’s area times the larger of its residential, commercial and manufacturing limits, less the floor area on file.${a.split ? ' More than one zoning district covers this lot, and only the largest is counted.' : ''}${a.district ? ' It’s in a historic district, where the Landmarks Preservation Commission would have to approve an addition.' : ''} Height limits, or rights already sold to a neighbor, can leave less.</p><p class="links"><a href="https://zola.planning.nyc.gov/bbl/${a.bbl}" target="_blank" rel="noopener">City property record</a></p>`); }
// ---------- three ways to pick a time: now, a moment that changes with each press, and 20 years on
const weekday = d => { while ([0, 6].includes(new Date(YEAR, 0, d).getDay())) d = d % daysIn(YEAR) + 1; return d; };
const dayOf_ = (m, d) => Math.round((Date.UTC(YEAR, m, d) - Date.UTC(YEAR, 0, 0)) / 864e5);
const THENS = [['Summer day', 'See a summer day', () => [196, 840, 'clear']], ['After midnight', 'See the city after midnight', d => [d, 75, 'clear']], ['Fall day', 'See a fall day', () => [303, 900, 'clear']], ['Halloween night', 'See Halloween night', () => [dayOf_(9, 31), 1125, 'clear']], ['Holiday lights', 'See holiday lights', () => [dayOf_(11, 20), 1080, 'clear']], ['Snowy day', 'See a snowy day', () => [20, 600, 'snow']], ['Rush hour', 'See rush hour', d => [weekday(d), 1050, 'clear']], ['Spring day', 'See a spring day', () => [120, 660, 'clear']], ['Rainy night', 'See a rainy night', d => [d, 1260, 'rain']]];
let then = 0, moment = null;
function whenUI() { splitUI(); if (moment && (st.now || !wxPick || st.day !== moment[0] || sky.id !== moment[1] || tool.past)) { moment = null; then = (then + 1) % THENS.length; } const now = st.now && !aheadWant && !tool.past, b = $('#wNow'); if (b.ariaPressed !== String(now)) b.setAttribute('aria-pressed', now); const t = THENS[then], next = THENS[(then + 1) % THENS.length], face = t[0] + (moment ? ' ›' : ''); if ($('#wThen').textContent !== face) { $('#wThen').textContent = face; $('#wThen').setAttribute('aria-pressed', !!moment); $('#wThen').title = moment ? `Next: ${next[0].toLowerCase()}` : t[1]; $('#wThen').setAttribute('aria-label', moment ? `${t[0]}, showing now. Press for the next one, ${next[0].toLowerCase()}` : t[1]); const q = $('[data-try=then]'); if (q) q.querySelector('span').textContent = t[1]; } }
function plainCity() { seeing++; chase = null; leaveTools(); if (tool.past) tool.year(0); if (st.mode && st.mode < 6) setMode(0); }
function cityNow() { plainCity(); closeMenus(); if (aheadWant) setAhead(false); if (wet.want) { $('#flood').value = ''; $('#flood').onchange({ target: $('#flood') }); } $('#nw').click(); whenUI(); }
function cityThen() { plainCity(); closeMenus(); if (moment) then = (then + 1) % THENS.length; const local = nyNow(); YEAR = local.year; const [name, , f] = THENS[then], [day, min, wx] = f(local.day); st.day = day; st.min = min; st.rate = 1; wxPick = true; sky.auto = false; sky.wind(null); setT(); setWeather(wx, .6); nowUI(); sunUI(); hashSoon(); moment = [st.day, sky.id]; whenUI(); notify(`${name}: ${new Date(YEAR, 0, day).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}, ${hm(min)} Press again for ${THENS[(then + 1) % THENS.length][0].toLowerCase()}, or Now to come back.`); }
$('#wNow').onclick = cityNow; $('#wThen').onclick = cityThen;
// ---------- places and search
const areas = ['Manhattan','Manhattan','East River','Manhattan','Brooklyn','Brooklyn','Queens','Queens','Bronx','Bronx','Staten Island','Brooklyn','The Narrows','New York Harbor'];
const places = man.places.map((p,i)=>({...p,name:p.n,meta:areas[i],match:normalize(p.n+' '+areas[i])}));
places.unshift({name:'All five boroughs',match:'all five boroughs new york city nyc',meta:'Overview',x:24000,y:23500,d:83000,az:0,t:90});
const start = () => ({...man.start,...(innerWidth<innerHeight ? man.startTall : {})});
function leaveTools() {
  closeMenus(); setMeas(false); select(null); fly=null;
  if(st.walk) setWalk(false);
}
function visit(hit) {
  if(hit.inside)return enterRoom(hit.inside);
  if(!hit.pix && !hit.film) rememberView(hit.name);
  if ((!hit.d || hit.seaside || hit.monument || hit.zoo || hit.film || hit.pix || hit.store || hit.ship) && !only.includes(hit)) only.clear();
  if (hit.moment) return tool.moment(hit.moment);
  if (hit.pix) return pixels();
  if (hit.film) return backOut();
  leaveTools();
  if (hit.ship) {
    if (past()) $('#yrx').click();
    if (mv.xOn) $('#bSub').click();
    if (data() || st.mode===7) setMode(0);
    fleet_.on=$('#boats').checked=true;
    const w=fleet_.where(hit.ship,(hit.replay ?? st.min)*60);
    if (!w) return notify('This vessel has left the recorded area.');
    if (hit.replay!=null) pauseAt(hit.replay);
    flyTo({x:w.x,y:w.y,d:shipRange(hit.ship),az:(w.c+64)%360,tilt:w.v<.5?58:29, // a docked boat can sit behind a pier shed

      then:()=>vcard({ship:hit.ship})});
    hashSoon();
  } else if (hit.store) {
    if (past()) $('#yrx').click();
    if (mv.xOn) $('#bSub').click();
    if (st.mode) setMode(0);
    shopOn=$('#shopOn').checked=true;
    // The two museum listings share the Fifth Avenue entrance.
    if (hit.bin===1046946) {
      setWalk(true,{x:25466,y:32188,exact:true});
      st.az=119; st.look=12;
      hashSoon(); poke(); return;
    }
    // A little room either side of the facade, with the sign above eye level.
    const fov=W_<H_?72:58;
    const d=clamp(hit.w*.59*H_/(W_*Math.tan(fov*RAD/2)),4.5,W_<H_?10:8);
    setWalk(true,{x:hit.x+Math.sin(hit.a)*d,y:hit.y-Math.cos(hit.a)*d,exact:true});
    st.az=(360-hit.a/RAD)%360;
    st.look=clamp(Math.atan2(hit.h*.57-1.68,d)/RAD,3,12);
    hashSoon(); poke();
  } else if (hit.station) {
    const s=hit.station;
    if (!mv.xOn && !only.stations) $('#bSub').click();
    flyTo({x:s.x,y:s.y,d:750,az:0,tilt:55,then:()=>scard(s)});
  } else if (hit.d) {
    if (hit.seaside || hit.monument) {
      if (past()) $('#yrx').click();
      if (mv.xOn) $('#bSub').click();
      if (st.mode) setMode(0);
      if (hit.monument) $('#statues').checked = true;
    }
    if (hit.zoo) { if (past()) $('#yrx').click(); if (mv.xOn) $('#bSub').click(); if (st.mode) setMode(0); $('#wild').checked = true; }
    const v = hit.warm && st.day > 95 && st.day < 300 ? hit.warm : hit;
    flyTo({x:v.x,y:v.y,d:v.seaside&&W_<H_?v.d*Math.min(1.85,H_/W_):v.d,az:v.az,tilt:v.t,then:hit.monument?()=>ocard({info:roads.statues.about(hit.monument)}):hit.ride?()=>rideCard(hit.ride):hit.k==='cem' ? ()=>graveNear(hit.x,hit.y).then(g=>g && showGrave(g)).catch(()=>{}) : undefined});
  } else {
    if (st.mode===7) setMode(0);
    const point=hit.coords ? PJ(...hit.coords) : hit.coordsXY || {x:hit.x,y:hit.y};
    const d=clamp((hit.h||0)*1.39,310,2400);
    flyTo({...point,d,tilt:38,bin:hit.bin,then:()=>{
      if(hit.bin) {pendBin=hit.bin;pendAt=point;trySelectBin();}
    }});
  }
}
// Each zoo opens on animals that are outdoors all year. In the warm months the Bronx Zoo opens on the giraffes.
places.push(...[['Bronx Zoo','Bronx',32347,39480,72,335,46],['Central Park Zoo','Manhattan',24407,30488,62,30,46],['Queens Zoo','Queens',34795,28004,72,20,46],['Prospect Park Zoo','Brooklyn',24987,19130,70,20,46],['New York Aquarium','Brooklyn',24160,8960,66,350,46],['Staten Island Zoo','Staten Island',12189,14606,58,20,46]].map(([name,meta,x,y,d,az,t],i)=>({name,meta,match:normalize(name+' '+meta+' animals'),x,y,d,az,t,zoo:1,secret:i>0,...(i?{}:{warm:{x:32153,y:39352,d:110,az:20,t:48}})})));
setTimeout(() => pools().then(L => { for (const [n, , a, r] of L) if (!/Wading|Diving/.test(n)) { const X = r[0].filter((_, i) => !(i % 2)), Y = r[0].filter((_, i) => i % 2), m = v => (Math.min(...v) + Math.max(...v)) / 20; places.push({ name: n, meta: 'Outdoor pool', match: normalize(n + ' swimming outdoor'), x: m(X), y: m(Y), d: a > 900 ? 230 : 120, az: 20, t: 50, secret: 1 }); } }), 6000);
for(const [name,terms,x,y,d,az,t,meta,bin] of [
  ['Coney Island Cyclone','cyclone roller coaster luna park the cyclone',23910,9027,219,90,19,'Brooklyn',3326898],
  ["Deno’s Wonder Wheel",'wonder wheel coney island ferris wheel the wonder wheel',23788,8966,174,354,17,'Brooklyn',3347224],
  ['Riegelmann Boardwalk','boardwalk coney island',23766,8868,107,255,19,'Brooklyn'],
  ['Coney Island Beach','',23770,8784,162,173,31,'Brooklyn'],
  ['Brighton Beach','',25221,8940,190,174,40,'Brooklyn'],
  ['Manhattan Beach','',26848,9196,195,180,34,'Brooklyn'],
  ['Rockaway Beach','',39415,10445,189,161,39,'Queens'],
  ['Orchard Beach','',39591,41628,204,107,36,'Bronx'],
  ['Midland Beach','',14702,8539,181,120,29,'Staten Island']
])places.push({name,meta,x,y,d,az,t,bin,match:normalize(terms+' '+name+' '+meta),seaside:true,secret:1});
for(const r of rideGuide)places.push({...r,meta:'Coney Island ride',match:normalize(r.name+' '+r.id.replaceAll('-',' ')+' coney island ride'),seaside:true,secret:1});
// Start on first search, or when the street layer needs them. The same
// records drive the camera, the name index and the card at the destination.
let monumentsIndexed=false;
async function indexMonuments(){
  const list=await roads.statues.load().catch(()=>null);
  if(!list||monumentsIndexed)return;
  monumentsIndexed=true;
  for(const o of list){
    const [d,az,t]=o.view||[Math.max(45,(o.F+o.ph)*5),(655-o.a*180/Math.PI)%360,28];
    const meta=o.k==='fountain'||o.extra===8?'Fountain':o.k==='flag'?'Memorial flagpole':o.k==='stele'?'Marker':'Statue or monument';
    places.push({name:o.name,meta,monument:o,match:normalize(o.name+' '+(o.who||'')+' '+meta+' monument'),x:o.x,y:o.y,d,az,t,secret:1})
  }
}
$('#find').addEventListener('focusin',indexMonuments,{once:true});
setTimeout(indexMonuments,5000);
places.push({name:'The city in 16 bits',meta:'Pixel art',match:'16 bit 16bit sixteen bit pixel art pixels retro arcade video game',pix:1,secret:1});
// the pixel city: found by searching, three quick taps on the title or an old cheat code. It opens in the nearest of its neighborhoods
function pixels(){location.href=pixelURL()}
function pixelURL(target,spot){
  const {x,y}=focus(),d=st.day;
  const places=[['slope',23905,20385],['midtown',24030,28716],['village',21842,26690],['jackson',31822,28249],['coney',23775,8910],['times',23231,29386],['flatiron',22906,27552],['harlem',26250,35130],['chinatown',22147,24690],['williamsburg',25570,24915],['belmont',31470,40185],['flushing',36375,29560],['stgeorge',15549,16550],['washsq',22267,26400],['wall',21084,23737],['rock',23850,29440],['dumbo',22913,23379],['bedstuy',26519,20844],['astoria',28658,30373],['stadium',28247,37213],['stapleton',15456,14849]];
  const place=target||places.sort((a,b)=>Math.hypot(a[1]-x,a[2]-y)-Math.hypot(b[1]-x,b[2]-y))[0][0];
  const season=sky.id==='snow'?'winter':d<60||d>=335?'winter':d<152?'spring':d<258?'summer':'fall';
  const params=new URLSearchParams({place,hour:(st.min/60).toFixed(4),season,day:d,year:YEAR});
  if(!st.now&&!st.rate)params.set('stop','1');
  if(spot)params.set('spot',spot);
  else if(place==='coney'){
    const closest=[['wheel',23788,8966],['cyclone',23910,9027],['boardwalk',23765,8870],['beach',23770,8790]]
      .sort((a,b)=>Math.hypot(a[1]-x,a[2]-y)-Math.hypot(b[1]-x,b[2]-y))[0];
    if(Math.hypot(closest[1]-x,closest[2]-y)<220)params.set('spot',closest[0]);
  }
  // From street level, start on the same block if the pixel map covers it.
  if(!target&&place!=='coney'&&(st.walk||st.d<200))params.set('city',x.toFixed(1)+','+y.toFixed(1));
  if(sky.id==='rain'||sky.id==='snow'){
    params.set('wet','1');params.set('strength',sky.amt.toFixed(2));
    params.set('precip',sky.id);
  }
  return '16-bit/#'+params;
}
{ let n=0,t=0; $('#head h1').addEventListener('click',()=>{ const k=performance.now(); n=k-t<700?n+1:1; t=k; if(n===3){ n=0; getSelection()?.removeAllRanges(); pixels(); } });
  const code=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a']; let i=0; addEventListener('keydown',e=>{ if(e.target.matches?.('input,textarea')) return; const k=e.key.length===1?e.key.toLowerCase():e.key; i=k===code[i]?i+1:k===code[0]?(i===2?2:1):0; if(i===code.length){ i=0; pixels(); } },true); }
for(const [moment,name,alias] of [
  ['july','July 4 fireworks','fourth of july july 4th east river brooklyn bridge macys fireworks'],
  ['newyear','New Year’s fireworks','new year new years eve nye midnight central park cherry hill'],
  ['showers','Rain on Sixth Avenue','rainy night jefferson market library 6th avenue'],
  ['rooftops','Park Slope rooftops','rooftop photos aerial photography brooklyn']
])places.push({name,moment,meta:'Explore',match:normalize(name+' '+alias),secret:1});
for(const v of venues)places.push({name:'Inside '+v.textContent,inside:v.value,meta:'Architectural sketch',
  match:normalize('inside '+v.textContent+' '+({library:'rose main reading room',lyceum:'broadway theater'}[v.value]||'')),secret:1});
places.push({name:'The Panorama',meta:'Queens Museum',match:'panorama of the city of new york queens museum',film:1,secret:1});
places.splice(3,0,
  {name:'Little Island',meta:'Manhattan',match:'little island hudson river park pier 55',x:21147,y:27615,d:246,az:65,t:38},
  {name:'The High Line',meta:'Manhattan',match:'the high line highline chelsea',x:21621,y:28252,d:175,az:25,t:54},
  {name:'New York Harbor',meta:'Upper Bay · Search for a ship by name or type',match:'new york harbor upper bay ships boats',x:18950,y:20050,d:5100,az:17,t:28},
  {name:'Central Park',meta:'Manhattan',match:'central park manhattan trees',x:24460,y:31100,d:290,az:345,t:36},
  {name:'Times Square',meta:'Manhattan',match:'times square times sq manhattan',...PJ(-73.98513,40.758),d:610,az:28,t:44},
  {name:'Rockefeller Center',meta:'Manhattan · The tree is up Dec. 2 to Jan. 9',match:'rockefeller center christmas tree 30 rock holiday manhattan',x:23830,y:29472,d:100,az:302,t:14},
  {name:'The Unisphere',meta:'Flushing Meadows Corona Park',match:'unisphere flushing meadows corona park worlds world’s fair globe queens',x:35115,y:28116,d:250,az:293,t:19},
  {name:'One World Trade Center',meta:'Manhattan',match:'one world trade center 1 world trade center freedom tower wtc',x:20909,y:24397,h:1408,bin:1088469},
  {name:'Prospect Park',meta:'Brooklyn',match:'prospect park brooklyn',...PJ(-73.968,40.66),d:1530,az:11,t:42});
// Mobile cards share a single fold button. Keep the map and the selection
// visible together, even when real-time updates rebuild a vehicle's card.
{
  const card = $('#card'), fold = document.createElement('button');
  const compact = matchMedia('(max-width:900px), (max-height:540px)');
  fold.id = 'cardFold';
  fold.innerHTML = '<svg class="icon" aria-hidden="true"></svg>';
  icon(fold.firstChild, 'chevron');
  let returnHeader = false;
  function details(open) {
    if (!open && innerHeight < 710 && !$('#head').classList.contains('slim')) {
      returnHeader = true;
      slim(true);
    } else if (open && returnHeader) {
      returnHeader = false;
      slim(false);
    }
    card.classList.toggle('folded', !open);
    fold.setAttribute('aria-expanded', open);
    fold.title = open ? 'Minimize details' : 'Show details';
    fold.setAttribute('aria-label', fold.title);
    card.scrollTop = 0;
  }
  expandCard = () => details(true);
  fold.onclick = () => details(card.classList.contains('folded'));
  card.addEventListener('click', e => {
    if (card.classList.contains('folded') && e.target.closest('h2')) details(true);
  });
  function placeFold() {
    if (card.hidden || !compact.matches) {
      if (card.classList.contains('folded')) details(true);
      return;
    }
    if (!fold.isConnected) card.querySelector('.x')?.after(fold);
  }
  details(true);
  compact.addEventListener('change', placeFold);
  new MutationObserver(placeFold).observe(card, {childList:true, attributes:true, attributeFilter:['hidden']});
  placeFold();
}
const finder = search({places,stations,work,focus,mapMatches,nearby:()=>only.nearby(focus,stations),vessels:term=>fleet_.find(term,st.min*60,hm),format:s=>ord(tc(s)),visit});
$('#q').addEventListener('focus',()=>{closeMenus();keys.clear();});
for(const [button, panel] of Object.entries(menus)) {
  $(panel+' .x').onclick=()=>{closeMenus();$('#'+button).focus();};
  const pane = $(panel), more = $(panel+' .expand');
  more.onclick=()=>{
    const large = pane.classList.toggle('expanded');
    more.setAttribute('aria-pressed',large);
    more.setAttribute('aria-label',large ? 'Shrink panel' : 'Expand panel');
  };
  $('#'+button).addEventListener('click',e=>{
    if(meas) setMeas(false);
    if (pane.classList.contains('expanded')) more.click();
    if (!e.detail && pane.classList.contains('on')) $(panel+' .x').focus({preventScroll:true});
  });
}
document.addEventListener('pointerdown', e=>{
  if(!e.target.closest('.pan,#bar,#bFuture,#onlyEdit,#showAll,#isolate')) closeMenus();
});

function streetMode() {
  if(mv.xOn) { $('#bSub').click(); $('#bTraffic').click(); }
}
for (const id of [...roads.options,'wild']) $('#'+id).onchange=()=>{streetMode();hashSoon();poke();};
$('#activity').onclick=e=>{
  const bar=e.target.closest('button');
  if(bar) { streetMode(); st.min=Number(bar.dataset.hour)*60; setT(); }
};
$('#streetDemo').onclick=()=>{
  leaveTools(); finder.clear();
  if(mv.xOn) $('#bSub').click();
  setMode(0); flyTo({...PJ(-73.98198,40.76445),d:148,tilt:46,az:28});
};
// ---------- camera controls and locator
let toastTimer;
function loadingNotice(request, message) {
  const timer = setTimeout(()=>{
    if (request === trainRequest) notify(message);
  }, 350);
  return () => {
    clearTimeout(timer);
    if ($('#toast').textContent === message) $('#toast').hidden = true;
  };
}
function notify(message) {
  clearTimeout(toastTimer);
  const toast = $('#evening output') || $('#toast');
  $('#toast').hidden = true;
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
}
$('#home').onclick=()=>{ slim(false);
  leaveTools(); finder.clear();
  if(mv.xOn) $('#bSub').click();
  setMode(0); flyTo(start());
};
$('#north').onclick=()=>{
  if(st.walk){st.az=0;hashSoon();poke();}
  else flyTo({az:0},460);
};
$('#plus').onclick=()=>flyTo({d:Math.max(45,st.d*.59)},320);
$('#minus').onclick=()=>flyTo({d:Math.min(92000,st.d*1.7)},320);
let priorTilt=34;
$('#flat').onclick=()=>{
  if (st.walk) setWalk(false);
  const flat = st.tilt>=89;
  if(!flat) priorTilt=st.tilt;
  flyTo({tilt:flat?priorTilt:90},620);
};
$('#full').hidden=!document.fullscreenEnabled;
$('#full').onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { notify('Full screen is unavailable in this browser.'); }
};
document.addEventListener('fullscreenchange',()=>{
  const b=$('#full');
  b.title=document.fullscreenElement?'Exit full screen':'Full screen'; b.setAttribute('aria-label',b.title);
});
$('#locator').onclick=e=>{
  finder.clear();
  if(e.detail===0) return only.on ? $('#onlyCity').click() : visit(places[0]);
  rememberView('Overview map');
  const rect=$('#locator').getBoundingClientRect();
  leaveTools();
  flyTo({x:(e.clientX-rect.left)/rect.width*48000,y:(rect.bottom-e.clientY)/rect.height*48000,d:3200,tilt:38});
};
let lastCamera='';
function updateCameraUI() {
  const f=focus(), key=[f.x,f.y,f.d,st.az,st.tilt,W_,H_,st.walk].join();
  if(key===lastCamera) return;
  lastCamera=key;
  $('#needle').style.transform='rotate('+(-st.az)+'deg)';
  const pin=$('#pin');
  pin.style.left=(f.x/480)+'%'; pin.style.top=(100-f.y/480)+'%';
  pin.style.setProperty('--az',st.az+'deg');
  const flat=$('#flat'), top=!st.walk&&st.tilt>=89;
  flat.textContent=top?'3D':'2D';
  flat.title=top?'Return to angled view':'Look straight down'; flat.setAttribute('aria-label',flat.title);
  $('#plus').disabled=st.d<=45; $('#minus').disabled=st.d>=92000;
  const scale=$('#scale'); scale.hidden=st.walk;
  if(st.walk) return;
  const pxPerFoot=U.uPx.value/st.d*.3048;
  const target=118/pxPerFoot, power=10**Math.floor(Math.log10(target));
  const feet=power*([5,2,1].find(v=>v*power<=target)||1);
  scale.style.width=(feet*pxPerFoot)+'px';
  scale.innerHTML='<span>'+feet.toLocaleString()+' ft</span>';
}

// ---------- URLs. The first nine fields retain the original link format.
let ht;
// Keep the original 0-9, v (carts) and d (parks) links readable.
const optKey=i=>'0123456789vdSM'[i];
function viewHash(snapshot=false, flight=null) {
  const f=flight ? {x:flight.a.x+flight.dx, y:flight.a.y+flight.dy, d:flight.d1,
                    az:flight.a.az+flight.da, tilt:flight.t1} : st.walk ? {x:st.ex, y:st.ey, d:st.d, az:st.az} : st;
  const live=st.now&&!snapshot;
  const flags=(st.walk?(st.bike?'wB':'w'):'f')+(mv.xOn?'s':'')+($('#fl').checked?'l':'')+($('#ck').checked?'':'h')+($('#planes').checked?'':'a')+(U.uShed.value?'':'k')+(shopOn?'':'b')+(live&&!wxPick?'':sky.id==='rain'||sky.id==='snow'?(sky.id==='snow'?'n':'')+(sky.amt<.42?'i':sky.amt>.8?'m':sky.id==='rain'?'r':''):sky.w.key||(live?'u':''))+(U.uElev.value?'e':'')+(wet.showSensors?'q':'')+(ahead?.on||aheadWant?'x':'')+
    roads.options.map((id,i)=>$('#'+id).checked?'':optKey(i)).join('')+($('#wild').checked?'':'z')+($('#boats').checked?'':'j')+($('#names1').checked?'':'N')+($('#roofPhoto').checked?'':'R')+($('#reviewOn').checked?'P':'')+($('#rightsOn').checked?'U':'')+(tool.past?'y'+Math.floor(tool.past):'')+(st.walk&&st.pz!=null?'p'+Math.round(st.pz*10):'')+(wet.want||(aheadWant&&aheadCode())?'~'+wet.want:'')+(aheadWant&&aheadCode()?'~'+aheadCode():'');
  const round=x=>Math.round(x*10)/10;
  const fields=[round(f.x),round(f.y),round(f.d),round(f.az),round(st.walk?st.look:f.tilt),st.mode,
    live?'now':st.day,live?0:Math.floor(st.min*1000)/1000,flags, YEAR, snapshot?0:st.rate];
  if (flight?.bin) fields.push(flight.bin,round(f.x),round(f.y));
  else if (sel?.at) fields.push(sel.t.info.bin[sel.id],round(sel.at.x),round(sel.at.y));
  else if(pendBin && pendAt) fields.push(pendBin,round(pendAt.x),round(pendAt.y));
  return '#'+fields.join(',')+only.code;
}
// Only deliberate jumps add a history entry. Dragging, zooming and changing
// the time update that entry so Back returns to the view the visitor left.
function navigationButtons() {
  const entry=history.state?.city;
  for (const [id, label, name] of [['previousView','Back',entry?.prev],['nextView','Forward',entry?.next]]) {
    const b=$('#'+id);
    b.hidden=!name;
    b.title=name ? label+' to '+name : label;
    b.setAttribute('aria-label',b.title);
  }
  $('#q').placeholder=entry?.prev||entry?.next?'Search New York':'Address, shop, place or station';
}
function rememberView(name) {
  clearTimeout(ht);
  if ($('#q').value !== name) finder.clear();
  const state=history.state||{}, prior=state.city||{name:'previous view'};
  const here=viewHash(), next=name||'next view';
  history.replaceState({...state,city:{...prior,next}},'',here);
  history.pushState({city:{name:next,prev:prior.name}},'',here);
  navigationButtons();
  // If Back interrupts a long flight, Forward should still reach the
  // destination. Save its endpoint once the click handler has set the camera.
  const priorFlight=fly, entry=history.state;
  setTimeout(()=>{
    if (history.state===entry && fly && fly!==priorFlight && !st.walk)
      history.replaceState(entry,'',viewHash(false,fly));
  },0);
  hashSoon();
}
$('#previousView').onclick=()=>history.back();
$('#nextView').onclick=()=>history.forward();
navigationButtons();
function hashSoon() {
  if (evening) return;
  clearTimeout(ht);
  ht=setTimeout(()=>history.replaceState(history.state,'',viewHash()),400);
}
$('#share').onclick=async()=>{
  const link=new URL(location.href);
  link.hash=viewHash(true);
  try {
    await navigator.clipboard.writeText(link.href);
    notify('Link copied with this view and time.');
  } catch {
    $('#copy input').value=link.href; $('#copy').showModal(); $('#copy input').select();
  }
};
let yearRequest=0;
function fromHash() {
  const [view, filter] = location.hash.slice(1).split('!');
  const a=view.split(',');
  if(a.length<9 || a.slice(0,6).some(v=>!v || !Number.isFinite(+v)) || !/^[wf][slhakbeqcrngvzdjuximNSMRBPU0-9]*(y\d{4})?(p-?\d+)?(~[a-z0-9]*)?(~\d+(s\d+)?)?$/.test(a[8])) return false;
  const [flags,flood,fut]=a[8].split('~'), year=flags.match(/y(\d{4})/), high=flags.match(/p(-?\d+)/); a[8]=flags.replace(/[yp].*/,'');
  st.x=clamp(+a[0],200,47600); st.y=clamp(+a[1],-1200,47000); st.d=clamp(+a[2],45,92000);
  st.az=((+a[3]%360)+360)%360; st.tilt=clamp(+a[4],4,90); st.mode=clamp(+a[5]|0,0,LEG.length-1);
  st.now=!(Number.isFinite(+a[6]) && Number.isFinite(+a[7]));
  if(!st.now) {
    if(Number.isInteger(+a[9]) && +a[9]>=2007 && +a[9]<=9999) YEAR=+a[9];
    st.day=clamp(+a[6]|0,1,daysIn(YEAR)); st.min=clamp(+a[7],0,1439.999);
    st.rate=[0,1,10,60,600].includes(+a[10])?+a[10]:1;
  }
  mv.xOn=a[8].includes('s'); $('#bSub').setAttribute('aria-pressed',mv.xOn);
  U.uFloors.value=+($('#fl').checked=a[8].includes('l'));
  mv.showBus=mv.showSub=$('#ck').checked=!a[8].includes('h');
  fleet_.on=$('#boats').checked=!a[8].includes('j'); air.on=$('#planes').checked=!a[8].includes('a'); U.uShed.value=+($('#shedOn').checked=!a[8].includes('k')); shopOn=$('#shopOn').checked=!a[8].includes('b'); { const lvl=a[8].includes('i')?.25:a[8].includes('m')?1:.6, k=lvl!==.6?(a[8].includes('n')?'snow':'rain'):Object.keys(WX).find(k=>WX[k].key&&a[8].includes(WX[k].key)); wxPick=!!k||a[8].includes('u'); sky.auto=false; setWeather(k||'clear',lvl); nowUI(); }
  U.uElev.value=+($('#elev').checked=a[8].includes('e')); $('#elevLeg').hidden=!U.uElev.value; if(a[8].includes('q')!==$('#sensors').checked) $('#sensors').click(); wet.want=flood||'';
  aheadSet=fut||'0'; setAhead(a[8].includes('x')); roads.options.forEach((id,i)=>$('#'+id).checked=!a[8].includes(optKey(i))); $('#wild').checked=!a[8].includes('z'); $('#names1').checked=!a[8].includes('N'); $('#roofPhoto').checked=!a[8].includes('R'); { const was=paperOn(); $('#reviewOn').checked=a[8].includes('P'); $('#rightsOn').checked=a[8].includes('U'); if(was||paperOn()) paperSync(); }
  if(a[8].startsWith('w')) {
    const az=st.az; st.tilt=30; setWalk(true,{x:st.x,y:st.y,exact:true,...(high?{z:+high[1]/10}:{})}); if(!high && flags.includes('B')) bike.set(true); st.az=az; st.look=clamp(+a[4],-80,80); if(!high) setTimeout(ashore);
  }
  if(Number.isInteger(+a[11]) && +a[11]>0 && Number.isFinite(+a[12]) && Number.isFinite(+a[13])) {
    pendBin=+a[11]; pendAt={x:+a[12],y:+a[13]};
  }
  only.read(/^\d{1,4}\.\d{1,3}$/.test(filter) ? filter : '');
  const request=++yearRequest;
  if(year) tool.loadYears().catch(()=>{}).then(()=>{if(request===yearRequest)tool.year(+year[1])});
  return true;
}
// open a saved view without reloading the page
function go(hash) {
  evening?.close(); rideOut(); trainRequest++; seeing++; chase=null; keys.clear();
  for(const d of document.querySelectorAll('dialog[open]')) d.close();
  $('#intro').hidden=true;
  leaveTools(); finder.clear(); tool.year(0); const old=location.href;
  if(location.hash!==hash) history.replaceState(history.state,'',hash);
  if(!fromHash()) { history.replaceState(history.state,'',old); return; }
  // A saved camera replaces both the painting and its return flight.
  if (before) { before = null; painting(false); }
  if(st.now) { st.rate=1; const local=nyNow(); YEAR=local.year; Object.assign(st,local); }
  st.z=groundZ(st.x,st.y); sunUI(); setMode(st.mode); applyCam(); shDirty=[2,2];
  trySelectBin();
  const f=$('#flood'); f.value=wet.want; if(f.value!==wet.want) f.value=wet.want=''; wet.set(wet.want).then(waterUI); poke();
}
// Popstate precedes hashchange on a traversal. A quick Back during a
// flight can also leave the hash unchanged, so handle that event directly.
let restoredURL;
addEventListener('popstate',()=>{
  navigationButtons();
  restoredURL=location.href;
  if(location.hash) go(location.hash);
});
addEventListener('hashchange',e=>{
  if(e.newURL!==restoredURL && location.hash) go(location.hash);
  restoredURL=null;
});
// ---------- a first visit: a line about the model and a few things to try
{
  const box=$('#intro'), done=()=>{ box.hidden=true; };
  box.querySelector('.x').onclick=done;
  for(const e of ['pointerdown','wheel']) $('#c').addEventListener(e,done,{passive:true});
  addEventListener('keydown',e=>{ if(e.target===$('#c')||e.key==='Escape') done(); });
  $('#find').addEventListener('focusin',done); $('#bar').addEventListener('click',done); $('#actions').addEventListener('click',done);
}
// the hidden opening ends on the whole city with the same menu a first visit gets
function introOpen() { closeMenus(); slim(false); select(); $('#intro').hidden = false; $('#bar').scrollTop = 0; names_.shift(); poke(); }
const train=()=>mv.vis.filter(v=>v.s?.kind===1 && v.z-groundZ(v.x,v.y)>4).map(v=>[Math.hypot(v.x-30600,v.y-28100),v]).filter(q=>q[0]<2600).sort((a,b)=>a[0]-b[0])[0]?.[1]; // along the 7 line in Queens
for(const source of [$('#intro'),$('#shortcuts')]) {
  source.onclick=async e=>{
    const what=e.target.closest('[data-try]')?.dataset.try; if(!what) return; if (what === 'subway') { $('#tour').close(); return rideAny(); } if (what === 'bus') { $('#intro').hidden = true; if ($('#tour').open) $('#tour').close(); return busAny(); }
    $('#intro').hidden = true;
    if ($('#tour').open) $('#tour').close();
    if(what==='inside')return enterRoom('grand-central');
    if(what==='bike') {
      rememberView('Ride a bike');
      const a=viewHash().slice(1).split(',');
      const options=a[8].split(/[yp~]/)[0].replace(/^[wf]B?/,'').replace(/[xs]/g,'');
      go('#22457.6,28559.1,215,29,-3,0,'+[a[6],a[7],'wB'+options,YEAR,st.rate].join(','));
      return;
    }
    if(what==='lives') return lifeOpen();
    if(what==='street') return $('#streetDemo').click();
    if(what==='find') $('#q').focus();
    if(what==='paint') { leaveTools(); only.clear(); setMode(7); }
    if(what==='now') cityNow();
    if(what==='then') cityThen();
    if(what==='future') {
      closeMenus(); $('#bFuture').click();
      const flight = aheadSee('towers'), request = seeing;
      await flight;
      if (request === seeing && ahead?.on) notify('Orange marks possible changes. Press In 20 years for the list, or Now to come back.');
    }
    if(what==='flood') go('#20900,20300,1000,25,26,0,303,1000,fc~sandy,2026,1');
    if(what==='train') {
      const request=++trainRequest;
      leaveTools(); if (!only.trains) only.clear();
      if (tool.past) tool.year(0);
      if (st.mode) setMode(0);
      if (!$('#ck').checked) $('#ck').click();
      let v=train();
      if(!v) { notify('Looking for an elevated train…'); flyTo({x:30400,y:28050,d:1300,az:284,tilt:24}); for(let i=0;i<14&&!v;i++) { await new Promise(r=>setTimeout(r,500)); if (request!==trainRequest) return; v=train(); } }
      if(!v) return notify('No train is above ground nearby right now. Try again in a minute.');
      vcard(v); follow(); vsel.key=''; vtick(); poke();
    }
  };
}
// ---------- start
addEventListener('resize', size);
// a link from Every Building carries the longitude, latitude and zoom of its map
function arrive() {
  const q=new URLSearchParams(location.search), a=(q.get('at')||'').split(',').map(Number); if(!q.has('at')) return {};
  q.delete('at'); history.replaceState(null,'',location.pathname+(q.size?'?'+q:'')+location.hash);
  if(a.length<2 || !a.every(Number.isFinite)) return {}; const {x,y}=PJ(a[0],a[1]), z=clamp(a[2]||16,11,19); if(x<0||x>48000||y<-1200||y>47500) return {};
  return {x,y,d:clamp(59300/2**z*innerHeight*1.9,260,40000),az:20,tilt:42};
}
$('#onlyNear').onclick = () => {
  closeMenus();
  finder.clear();
  $('#q').focus({preventScroll:true});
};
$('#onlyCity').onclick = () => {
  rememberView('All five boroughs');
  leaveTools();
  flyTo({x:24000,y:W_<H_ ? 30900 : 21000,d:92000,az:0,tilt:90});
};
$('#onlyAbove').onclick = () => {
  leaveTools();
  if (st.tilt<89) priorTilt=st.tilt;
  flyTo({az:0,tilt:90,d:Math.max(st.d,4800)});
};
setupOnly((error,restoring) => {
  if (error) return notify(error);
  if (only.on) {
    mv.x = 0;
    if (mv.xOn) { mv.xOn=false; $('#bSub').setAttribute('aria-pressed',false); }
    if (st.mode) setMode(0);
    if (tool.past) tool.year(0);
    if (st.walk) setWalk(false);
  }
  mv.only=only.on; mv.onlyTrains=only.trains; mv.onlyBuses=only.buses;
  mv.vis.length=0;
  if (!restoring) select(null);
  document.body.classList.toggle('isolating',only.on);
  names_.clear();
  only.refreshPlaces(finder.institutions,names_.shift);
  shDirty=[2,2]; splitUI(); hashSoon(); poke();
});
// Save the filters before the destination clears them.
for (const [id,label] of [['home','starting view'],['streetDemo','street view']]) {
  $('#'+id).addEventListener('click',()=>rememberView(label),true);
}
$('#stops').addEventListener('click',e=>{
  const b=e.target.closest('button[data-i]');
  if(b&&!b.classList.contains('wide1')) rememberView(b.querySelector('b').textContent);
},true);
for(const source of [$('#intro'),$('#shortcuts')]) source.addEventListener('click',e=>{
  const b=e.target.closest('[data-try]');
  if(b && ['flood','train','paint','future','bus'].includes(b.dataset.try)) rememberView(b.textContent.trim());
},true);
for (const button of document.querySelectorAll('#modes button,#bSub,#bWalk,#cb,#home,#yrGo,#bFuture,#bWater,#bTraffic,#streetDemo,#wNow,#stops')) {
  button.addEventListener('click',()=>only.clear(),true);
}
if(!fromHash()) Object.assign(st,start(),arrive());
size();
if(st.now) { const local=nyNow(); YEAR=local.year; Object.assign(st,local); }
sunUI(); setMode(st.mode); applyCam();
// ---------- sound, off until asked for: what is near the point being looked at, or near the walker
const quiet = sound({ button: $('#sound'), look: () => {
  const f = focus(), w = st.walk, ear = w ? { x: cam.position.x + C0, y: cam.position.y + C0, z: cam.position.z, az: st.az * Math.PI / 180 } : { x: f.x, y: f.y, z: Math.max(2, st.d * Math.sin(Math.max(5, st.tilt) * Math.PI / 180) * .45), az: st.az * Math.PI / 180 }, still = past() || mv.xOn || painted(), pick = q => still ? [] : q;
  const s = roads.near.find(q => q[4].siren), g = fauna.groups;
  return { ear, speed: st.now ? 1 : st.rate, busy: Math.min(1, (roads.level || .5) / 1.7), rain: sky.id === 'rain' ? .2 + sky.amt : 0, snow: sky.id === 'snow', cars: pick(roads.moving), siren: !still && s, gulls: !still && ear.z < 500 && g && [...g.values()].some(q => q && /gull/i.test(q.name || q.birds?.[0]?.name || '')),
    moving: pick(mv.vis).map(v => ({ id: v.s.kind + ':' + v.q, x: v.x, y: v.y, z: v.z, train: v.s.kind === 1 || v.s.kind === 2, boat: v.s.kind === 3 })), planes: pick(air.vis).map(v => v.s) };
} });
window.__m = { bump, lives, lr, rideIn, rideOut, rideAny, idsAt, stations, get under() { return under_; }, lifeGo, lifeOpen, get vsel() { return vsel; }, names: names_, cutMat, CUTS, sky, get ahead() { return ahead; }, setAhead, aheadSee,  quiet, wetWalls, gz: groundZ,  boards: boards_, signs: signs_, PJ, fleet: fleet_, roads, occ, fauna, shop, sign, tool, go, folk, wet, air, st, near, blocks, stats, pick, flyTo, setWalk, U, R, THREE, scene, kinds, mv, roads, bench, sunUI, poke, select, clipAt, shAt, cam };
// The base meshes can download and decode while the ground textures load.
// Start painting as soon as the textures are ready, as before.
async function startMap() {
  [U.uAll.value,U.uGlow.value]=await Promise.all([tex('far/all.webp'),tex('glow.png')]);
  U.uGlow.value.generateMipmaps=false; U.uGlow.value.minFilter=THREE.LinearFilter;
  requestAnimationFrame(frame); plan(); drawn = true; if (shown) reveal();
  const venue=new URLSearchParams(location.search).get('inside');
  if(venue)enterRoom(venue);
  edge().catch(()=>notify('City boundary unavailable.')); apron().catch(e => console.error("apron", e));
}
// Show only has its own button in the top box, and ?show-only opens straight to it
function showOnly(open = !$('#view').classList.contains('on') || !$('#onlyPanel').open) {
  if (!open) return closeMenus();
  if (!$('#view').classList.contains('on')) $('#bView').click();
  $('#onlyPanel').open = true; $('#view').scrollTop = 0; $('#intro').hidden = true;
}
$('#isolate').onclick = e => { showOnly(); if (!e.detail && $('#view').classList.contains('on')) $('#onlyPanel summary').focus({preventScroll:true}); };
{ const see = () => $('#isolate').setAttribute('aria-expanded', $('#view').classList.contains('on') && $('#onlyPanel').open); new MutationObserver(see).observe($('#view'), {attributes:true, attributeFilter:['class']}); $('#onlyPanel').addEventListener('toggle', see); }
{ const q = new URLSearchParams(location.search); if (q.has('show-only')) { q.delete('show-only'); history.replaceState(null,'',location.pathname+(q.size?'?'+q:'')+location.hash); showOnly(true); } }
whenUI(); setInterval(whenUI, 400);
controlsReady();
await Promise.all([loadCity(), startMap()]);
const schedules = mv.load();
$('#load').hidden=true; reveal();
st.z=groundZ(st.x,st.y); poke();
tanks().then(m=>{tankM=m;shDirty=shDirty.map(v=>v||1);poke();}).catch(()=>notify('Water tank details unavailable.'));
wet.load().then(()=>{ $('#flood').value=wet.want; if($('#flood').value!==wet.want) $('#flood').value=wet.want=''; return wet.set(wet.want); }).then(waterUI).catch(()=>{ notify('Flood maps couldn’t load.'); $('#flood').disabled=true; });
dome.load().then(poke).catch(()=>{});
setTimeout(() => lives.load().catch(() => {}), 6000);
folk.load().catch(() => { $('#walkers').disabled = true; });
roads.load().then(updateTraffic).catch(()=>{notify('Street details couldn’t load.');$('#bTraffic').disabled=true;});
await schedules;
if(!mv.sub) { $('#bSub').disabled=true; mv.xOn=false; $('#bSub').setAttribute('aria-pressed',false); }
if(!mv.sub || !mv.bus || !mv.fer) notify('Some transit schedules couldn’t load.');
{ const q=new URLSearchParams(location.search); if(q.has('panorama')) { q.delete('panorama'); history.replaceState(null,'',location.pathname+(q.size?'?'+q:'')+location.hash); const free=()=>document.documentElement.classList.remove('hold'); setTimeout(free,60000); backOut(0,free).then(()=>{ if(!film?.on) free(); }); } }
poke();
