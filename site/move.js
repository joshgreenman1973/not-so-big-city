// Trains, buses and ferries: where each one is at a given moment, and drawing them over the finished picture of the city.
import * as THREE from './vendor/three.module.min.js';
import * as S from './shaders.js';
import { shape } from './fleet.js';
import { railFixtures } from './railfix.js';
import { crossings, DOOR } from './crossings.js';
import { busDriver } from './busdrive.js';
const C0 = 24000, MAX = 18000, hexv = h => { const n = parseInt(h, 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, lift = c => c.map(v => v + (1 - v) * .1);
// metres run t seconds after leaving a station, for a trip of D metres in T seconds: it speeds up, holds its speed and brakes, at about 1.1 metres a second each second
export function glide(t, T, D, a = 1.1) {
  if (t >= T) return D; if (t <= 0) return 0; const q = T * T - 4 * D / a, v = q > 0 ? a * (T - Math.sqrt(q)) / 2 : 2 * D / T, r = q > 0 ? v / a : T / 2;
  return t < r ? .5 * v / r * t * t : t > T - r ? D - .5 * v / r * (T - t) ** 2 : v * (t - r / 2);
}
export function movers({ R, U, work, cam, small }) {
  const mv = { bus: null, sub: null, fer: null, rail: null, showBus: true, showSub: true, x: 0, xt: 0, n: 0, vis: [], note: '' }, scene = new THREE.Scene(), lines = new THREE.Scene(), C = [];
  scene.matrixAutoUpdate = lines.matrixAutoUpdate = false;
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0, .5); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal); g.setIndex(box.index);
  const A = [0, 1, 2].map(() => new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); A.forEach((a, i) => { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a' + 'ABC'[i], a); });
  const D = { uD: { value: null }, uNF: { value: new THREE.Vector2() } }, u = { ...U, ...D, uMinPx: { value: 1.9 }, uX: { value: 0 } }, m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.moveVS, fragmentShader: S.moveFS, uniforms: u })); m.frustumCulled = false; scene.add(m);
  // full shapes for whatever is near; plain boxes, never thinner than a pixel or two, for everything else and for the subway view
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const sym = new THREE.CanvasTexture(cv); sym.flipY = false; sym.premultiplyAlpha = true; sym.anisotropy = 4; sym.minFilter = THREE.LinearMipmapLinearFilter; sym.generateMipmaps = true;
  const symbols = routes => { // the MTA's line symbols, in the colors its own timetable file gives: circles, or diamonds for peak express runs
    const c = cv.getContext('2d'); c.textAlign = 'center'; routes.forEach((r, i) => { const x = (i % 8) * 128 + 64, y = (i >> 3) * 128 + 64, dia = /^.X$/.test(r[0]), t = { GS: 'S', FS: 'S', H: 'S', SI: 'SIR' }[r[0]] || r[0][0]; c.fillStyle = '#' + r[1]; c.beginPath(); if (dia) { c.moveTo(x, y - 62); c.lineTo(x + 62, y); c.lineTo(x, y + 62); c.lineTo(x - 62, y); } else c.arc(x, y, 58, 0, 7); c.fill();
      c.fillStyle = /[NQRW]/.test(r[0]) ? '#000' : '#fff'; c.font = `700 ${t.length > 1 ? 46 : dia ? 70 : 84}px "Helvetica Neue",Helvetica,Arial,sans-serif`; const m = c.measureText(t); c.fillText(t, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      const Y = y + 512; c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 8; c.beginPath(); if (dia) { c.moveTo(x, Y - 56); c.lineTo(x + 56, Y); c.lineTo(x, Y + 56); c.lineTo(x - 56, Y); c.closePath(); } else c.ellipse(x, Y, 46, 56, 0, 0, 7); c.stroke(); c.font = `500 ${t.length > 1 ? 40 : dia ? 58 : 76}px "Helvetica Neue",Helvetica,Arial,sans-serif`; const q = c.measureText(t); c.fillText(t, x, Y + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2); }); // below: the same signs as rings of small lights
      sym.needsUpdate = true; };
  const TAGS = 900, tg = new THREE.InstancedBufferGeometry(), ta = new THREE.InstancedBufferAttribute(new Float32Array(TAGS * 4), 4); let tn = 0; ta.setUsage(THREE.DynamicDrawUsage); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); tg.setIndex([0, 1, 2, 0, 2, 3]); tg.setAttribute('aT', ta);
  const tu = { ...D, uCam: U.uCam, uView: { value: new THREE.Vector2() }, uR: { value: 1 }, uX: u.uX, uSym: { value: sym } }, tags = new THREE.Mesh(tg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.tagVS, fragmentShader: S.tagFS, uniforms: tu, transparent: true, depthTest: false, depthWrite: false })); tags.frustumCulled = false; const over = new THREE.Scene(); over.matrixAutoUpdate = false; over.add(tags);
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.streetVS, fragmentShader: S.streetFS, defines: { TRAIN: 1 }, uniforms: { ...U, ...D, uBlink: { value: 0 }, uSym: { value: sym }, uBus: { value: null } } }), near = new THREE.Scene(), full = {}; near.matrixAutoUpdate = false;
  for (const [t, max] of Object.entries({ bus: 160, r142: 260, 'r142+': 80, r62: 260, 'r62+': 80, r160: 260, 'r160+': 80, r211: 260, 'r211+': 80, r68: 220, 'r68+': 80, emu: 160, 'emu+': 50, amt: 60, 'amt+': 16, air: 8, 'air+': 40, tram: 4, sif: 8, nycf: 24 })) { const G = shape(t), v = ['pose', 'paint'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); G.setAttribute(k, a); return a; }), q = new THREE.Mesh(G, mat); q.frustumCulled = false; near.add(q); full[t] = { G, q, v, max, n: 0 }; }
  const reach = small ? { bus: 170, rail: 260, tram: 700, sif: 1500, nycf: 600 } : { bus: 360, rail: 520, tram: 1500, sif: 4200, nycf: 1500 };
  // Each bus's own signs: the route and where it's going on the front and curb side, the route alone on the back.
  // One sheet holds the 64 signs used most recently; a bus's paint carries its place on the sheet
  const signs = new Map(), SW = 528, SH = 48, sheet = document.createElement('canvas'); sheet.width = SW * 2; sheet.height = SH * 32; const sc = sheet.getContext('2d'), signTex = new THREE.CanvasTexture(sheet); signTex.flipY = false; signTex.minFilter = THREE.LinearMipmapLinearFilter; signTex.anisotropy = 4; mat.uniforms.uBus.value = signTex; let turn = 0; mv.signs = sheet;
  const signOf = (route, to, bx, by, bz) => {
    if (Math.hypot(bx - C0 - cam.position.x, by - C0 - cam.position.y, bz - cam.position.z) > reach.bus) return 999;
    const key = route + '|' + to; let e = signs.get(key); if (e) { e.t = turn; return 1000 + e.i; }
    let i = signs.size; if (i > 63) { let old = null; for (const [k, v] of signs) if (v.t < turn && (!old || v.t < old[1].t)) old = [k, v]; if (!old) return 999; i = old[1].i; signs.delete(old[0]); } signs.set(key, { i, t: turn });
    const x = (i % 2) * SW, y = (i >> 1) * SH, r = route.replace(/-SBS$|\+$/, ' SBS'), font = '700 41px "Helvetica Neue",Helvetica,Arial,sans-serif'; sc.fillStyle = '#000'; sc.fillRect(x, y, SW, SH); sc.fillStyle = '#fff'; sc.font = font; sc.textBaseline = 'middle';
    const words = (to || '').replace(/^(select bus( service)?|limited|ltd)\s+/i, '').replace(/[\s-]+via\s.*$/i, '').trim().toUpperCase().split(/\s+/); const line = () => words.length && words[0] ? `${r}  ${words.join(' ')}` : r; while (words.length > 1 && sc.measureText(line()).width > 324 / .56) words.pop();
    sc.textAlign = 'left'; sc.fillText(line(), x + 6, y + 26, 324); sc.textAlign = 'center'; sc.fillText(r, x + 336 + 96, y + 26, 180); signTex.needsUpdate = true; return 1000 + i;
  };
  const place = (t, x, y, z, h, slope, c) => { const F = full[t]; if (mv.x > .5 || F.n >= F.max || Math.hypot(x - C0 - cam.position.x, y - C0 - cam.position.y, z - cam.position.z) > (reach[t] || reach.rail)) return false; const i = F.n++ * 4; F.v[0].array.set([x - C0, y - C0, z, h], i); F.v[1].array.set([c[0], c[1], c[2], 1 + Math.max(-.3, Math.min(.3, slope))], i); return true; };
  const lu = { ...U, ...D, uView: { value: new THREE.Vector2() }, uW: { value: 1.3 }, uA: { value: 0 } }, lm = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.lineVS, fragmentShader: S.lineFS, uniforms: lu, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const lineMesh = (a, col) => { const n = a.length / 8, q = new THREE.InstancedBufferGeometry(), p = new Float32Array(n * 3), e = new Float32Array(n * 3), k = new Float32Array(n * 4), o = [...Array(n).keys()].sort((i, j) => (a[j * 8 + 6] === 255) - (a[i * 8 + 6] === 255)); o.forEach((i, w) => { for (let c = 0; c < 3; c++) { p[w * 3 + c] = a[i * 8 + c] - (c < 2 ? C0 : 0); e[w * 3 + c] = a[i * 8 + 3 + c] - (c < 2 ? C0 : 0); } const v = a[i * 8 + 6]; k.set([...(v === 255 ? [.55, .57, .56] : v === 254 ? [1, 1, 1] : col[v]), v === 255 ? 4 : v === 254 ? 6 : a[i * 8 + 7]], w * 4); });
    q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 3)); q.setAttribute('aQ', new THREE.InstancedBufferAttribute(e, 3)); q.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 4)); q.instanceCount = n; const x = new THREE.Mesh(q, lm); x.frustumCulled = false; lines.add(x); };
  // the kind of car each line mostly runs, one of five looks; several lines share more than one kind
  const CAR = {}; for (const [k, L] of Object.entries({ r62: '1 3 6 6X GS', r142: '2 4 5 7 7X', r68: 'B D N Q W FS', r160: 'E F FX R L J Z M', r211: 'A C G H SI' })) for (const r of L.split(' ')) CAR[r] = k;
  const STEEL = [.60, .63, .66], KIN = { lirr: 'emu', mnr: 'emu', amtrak: 'amt', airtrain: 'air' }, BAND = { lirr: 0, mnr: 1, amtrak: 2, airtrain: 3, nh: 4 };
  const rails = a => { // one pair for each stretch of open track, however many lines share it
    const p = [], q = [], had = new Set(); for (let i = 0; i < a.length; i += 8) { if (!a[i + 7]) continue; const f = a[i] + a[i + 1] * 7 <= a[i + 3] + a[i + 4] * 7 ? 0 : 3, k = [0, 1, 3, 4].map(j => Math.round(a[i + (j + f) % 6] * 2)).join(); if (had.has(k)) continue; had.add(k); p.push(a[i + f] - C0, a[i + 1 + f] - C0, a[i + 2 + f], a[i + 7]); q.push(a[i + 3 - f] - C0, a[i + 4 - f] - C0, a[i + 5 - f]); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(p), 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(new Float32Array(q), 3)); g.instanceCount = p.length / 4;
    const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.railVS, fragmentShader: S.railFS, uniforms: { ...U, ...D }, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; near.add(m);
  };
  const BLU = [.10, .36, .74], ORA = [.96, .50, .17];
  mv.load = async () => {
    const prep = (s, kind) => { s.kind = kind; s.act = new Int32Array(9000 * 2); s.na = 0; s.at = -1e9; s.key = -1; s.heads = s.h.heads; return s; };
    await Promise.allSettled([
      work({ t: 'svc', url: 'sub.bin' }).then(s => { const col = s.h.colors.map(c => lift(hexv(c))); s.col = s.h.routes.map(r => lift(hexv(r[1]))); rails(s.seg); lineMesh(s.seg, col); lineMesh(s.out, col); s.seg = s.out = null; symbols(s.h.routes); mv.sub = prep(s, 1); }),
      work({ t: 'svc', url: 'rail.bin' }).then(s => { const col = s.h.colors.map(c => lift(hexv(c))), id = ['lirr', 'mnr', 'amtrak', 'njt', 'path', 'airtrain', 'tram']; s.col = s.h.routes.map(r => col[id.indexOf(r[0])]); rails(s.seg); lineMesh(s.seg, col); lineMesh(s.out, col); s.seg = s.out = null; mv.rail = prep(s, 2); }).catch(() => { }),
      Promise.all(['tram.json', 'platforms.json'].map(f => fetch(f).then(r => r.json()))).then(([t, p]) => near.add(mv.fixed = railFixtures(t, p, mat))).catch(() => { }),
      work({ t: 'svc', url: 'bus.bin' }).then(s => { mv.bus = prep(s, 0); return work({ t: 'json', url: 'crossings.bin' }).then(X => { mv.cross = crossings(X, s); }).catch(() => { }); }), work({ t: 'svc', url: 'ferry.bin' }).then(s => { mv.fer = prep(s, 3); }).catch(() => { })]); mv.ready = true;
  };
  // trips under way between T and T + win. day: 0 weekday, 1 Saturday, 2 Sunday; after midnight yesterday's late trips are still running
  function active(s, T, day, yest, win) {
    const key = day * 3 + yest; if (key === s.key && T >= s.at && T <= s.at + s.win * .9) return; s.key = key; s.at = T; s.win = win; let n = 0; const { ts, td, tk } = s, N = ts.length, E = T + win, Y = T + 86400;
    for (let i = 0; i < N; i++) { const a = ts[i], b = a + td[i]; if (tk[i] === day && a <= E && b >= T) { s.act[n++] = i; s.act[n++] = 0; } else if (tk[i] === yest && b >= Y && a <= Y + win) { s.act[n++] = i; s.act[n++] = 86400; } if (n > 17990) break; } s.na = n;
  }
  function along(s, p, u, du = 0) { // metres along the path when a share u of the running time du has passed. Trains pull out and brake; the subway's timetable has no time for stops, so they wait up to 25 seconds of it at each
    const a = s.po[p], n = s.pn[p]; let l = 0, h = n - 1; while (l < h) { const c = (l + h + 1) >> 1; if (s.pa[a + c] <= u) l = c; else h = c - 1; } s.k = l; if (l === n - 1 || u <= s.pb[a + l]) return s.pd[a + l]; if (du && (s.kind === 1 || s.kind === 2)) { const T = (s.pa[a + l + 1] - s.pb[a + l]) * du, w = l && (s.pb[a + l] - s.pa[a + l]) * du < 5 ? Math.min(25, T * .3) : 0; return s.pd[a + l] + glide((u - s.pb[a + l]) * du - w, T - w, s.pd[a + l + 1] - s.pd[a + l]); }
    const f = (u - s.pb[a + l]) / Math.max(1e-6, s.pa[a + l + 1] - s.pb[a + l]); return s.pd[a + l] + (s.pd[a + l + 1] - s.pd[a + l]) * (f * f * (3 - 2 * f) * .5 + f * .5);
  }
  const speedOf = (s, p, u, du) => Math.max(0, (along(s, p, Math.min(1, u + 1 / du), du) - along(s, p, Math.max(0, u - 1 / du), du)) / 2); // metres a second
  const P = [0, 0, 0, 0];
  // ---- buses: front door at the pole, never at rest on a crosswalk, and in no hurry where people get on or off
  const done = new Set(), best = new Map(); let poles = null;
  function settle(s, p) { if (!mv.cross || done.has(p)) return; done.add(p); s.p0 ||= s.pd.slice(); const a = s.po[p], n = s.pn[p], q = s.pp[p]; let last = 0; for (let i = 0; i < n; i++) last = s.pd[a + i] = Math.max(last, mv.cross.clear(q, i && i < n - 1 ? Math.max(0, s.p0[a + i] - DOOR) : s.p0[a + i])); }
  mv.close = (x, y, r = 500) => Math.abs(x - C0 - cam.position.x) < r && Math.abs(y - C0 - cam.position.y) < r && cam.position.z < r + 200;
  // who gets on and off trip `id` at stop i of pattern p. Null away from the camera, and where no pole matches
  mv.need = (s, p, i, id) => { if (!mv.riders || !mv.riders.on || !mv.cross || i < 1 || i > s.pn[p] - 1) return null; settle(s, p); const k = s.po[p] + i, q = s.pp[p]; poles ||= new Map(); let o = poles.get(k); if (o === undefined) { at(s, q, s.p0[k] + 4); const x1 = P[0], y1 = P[1]; at(s, q, Math.max(0, s.p0[k] - 4)); const x0 = P[0], y0 = P[1]; at(s, q, s.p0[k]); if (!mv.close(P[0], P[1])) return null; o = mv.riders.pole(P[0], P[1], Math.atan2(y1 - y0, x1 - x0), s.h.routes[s.pr[p]][0]); if (o === undefined) return null; poles.set(k, o); } if (!o) return null; const r = mv.riders.need(o, id, i); r.pole = o; if (i === s.pn[p] - 1) r.on = 0; return r; };
  // the fullest list of stops along route line q
  mv.stops = (s, q) => { let p = best.get(q); if (p === undefined) { if (!best.size) for (let i = 0; i < s.pp.length; i++) { const o = best.get(s.pp[i]); if (o === undefined || s.pn[i] > s.pn[o]) best.set(s.pp[i], i); } p = best.get(q) ?? -1; } if (p >= 0) settle(s, p); return p; };
  mv.pose = (s, q, d) => { at(s, q, d + 4); const x = P[0], y = P[1]; at(s, q, Math.max(0, d - 4)); const h = Math.atan2(y - P[1], x - P[0]); at(s, q, d); return { x: P[0], y: P[1], z: P[2], h }; };
  // A bus making a stop pulls over to the curb. Returns how far it has moved over by now, and hands the stop to the riders
  const N0 = { x: 0, y: 0 }; function call(o, r, t, nd, out) { const X = o.x + (nd ? nd.dx : 0), Y = o.y + (nd ? nd.dy : 0), c = Math.cos(o.h), n = Math.sin(o.h), k = Math.max(0, Math.min(3.4, (r.pole.x - X) * n - (r.pole.y - Y) * c - 2.2)), e = Math.max(0, Math.min(1, Math.min((t + 5) / 4.5, (r.w + 4 - t) / 3.5))), f = e * e * (3 - 2 * e) * k; mv.riders.add(X + n * k, Y - c * k, o.z, o.h, r.pole, t, r); if (f > Math.hypot(out.x, out.y)) { out.x = n * f; out.y = -c * f; } return out; }
  const B = [null, null];
  // near the camera, where there are lights and traffic, buses drive for themselves
  let ds = null; const drv = busDriver({ pose: (q, d) => mv.pose(ds, q, d), end: q => ds.cl[ds.fo[q + 1] - 1], stops: p => { settle(ds, p); return ds.pd.subarray(ds.po[p], ds.po[p] + ds.pn[p]); }, need: (p, i, n) => mv.need(ds, p, i, n), zone: (q, d) => mv.cross.zones(q).find(z => z[1] > d) || null, ahead: (x, y, z, h, id, t) => mv.ahead(x, y, z, h, id, t) }); mv.drivers = drv.all;
  const drive = (s, o, goal, T) => { if (!mv.cross || !mv.inside || mv.only) return null; at(s, o.q, goal); if (P[3] > 1 || !mv.inside(P[0], P[1])) return null; ds = s; return drv.drive(o, goal, T); }, serve = (s, b, nd, over) => drv.calls(b, (i, r, t) => { if (r.pole) call(mv.pose(s, b.q, s.pd[s.po[b.p] + i]), r, t, nd, over); });
  // a reported bus, where it is drawn
  mv.told = b => { const w = mv.live.where(b), e = w && drv.all.get(b.id); if (!e || e.q !== b.p) return w; const o = mv.pose(mv.bus, b.p, e.d); return { ...w, x: o.x, y: o.y, z: o.z, h: o.h, d: e.d }; };
  // A route with more than six inches of water over it anywhere near the camera stops running, so that no bus turns up on the dry stretches in between. Checked again as more of the flood map loads
  const under = new Map(); let mapV = -1, mapId = ''; function awash(s, q) {
    if (q < 0) return false; if (mv.wetId !== mapId) { mapId = mv.wetId; under.clear(); } if (mv.wetV !== mapV) { mapV = mv.wetV; for (const [k, v] of under) if (!v) under.delete(k); } let w = under.get(q); if (w !== undefined) return w; w = false; const F = s.F, X = cam.position.x + C0, Y = cam.position.y + C0, wet = (x, y, z) => mv.wet(x, y, z) > .15;
    for (let i = s.fo[q]; i < s.fo[q + 1] - 1 && !w; i++) { const j = i * 3, x = F[j], y = F[j + 1]; if (s.fk[i] > 1 || Math.abs(x - X) > 2200 || Math.abs(y - Y) > 2200) continue; const dx = F[j + 3] - x, dy = F[j + 4] - y, dz = F[j + 5] - F[j + 2], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12)); for (let k = 0; k < n && !w; k++) w = wet(x + dx * k / n, y + dy * k / n, F[j + 2] + dz * k / n); }
    under.set(q, w); return w;
  }
  function ride(s, q, p, t, du) { // where a scheduled bus is t seconds into its trip. Leaves the stop it last made and the next one in B
    settle(s, p); const a = s.po[p], n = s.pn[p], u = t / du; let l = 0, h = n - 1; while (l < h) { const c = (l + h + 1) >> 1; if (s.pa[a + c] <= u) l = c; else h = c - 1; } s.k = l;
    const stop = i => { if (i >= n) return null; const r = mv.need(s, p, i, q); if (!r) return null; const T = i < n - 1 ? (s.pa[a + i + 1] - s.pa[a + i]) * du : 1e3; r.w = Math.max(Math.min(r.w, T * .45), r.w && (s.pb[a + i] - s.pa[a + i]) * du); r.t = t - s.pa[a + i] * du; r.d = s.pd[a + i]; return r; };
    const r = B[0] = stop(l); B[1] = stop(l + 1); const go = Math.max(s.pb[a + l] * du, r ? s.pa[a + l] * du + r.w : 0), d0 = s.pd[a + l]; if (l === n - 1 || t <= go) return d0;
    const T = Math.max(1, s.pa[a + l + 1] * du - go), f = Math.min(1, (t - go) / T), D = s.pd[a + l + 1] - d0, d = d0 + D * (f * f * (3 - 2 * f) * .5 + f * .5); return mv.cross ? mv.cross.pass(s.pp[p], d, D / T) : d;
  }
  function at(s, q, d) { const o = s.fo[q], e = s.fo[q + 1] - 1; let l = o, h = e; while (h - l > 1) { const c = (l + h) >> 1; if (s.cl[c] <= d) l = c; else h = c; } const L = s.cl[h] - s.cl[l], f = L > 0 ? (d - s.cl[l]) / L : 0, F = s.F, i = l * 3, j = h * 3; P[0] = F[i] + (F[j] - F[i]) * f; P[1] = F[i + 1] + (F[j + 1] - F[i + 1]) * f; P[2] = F[i + 2] + (F[j + 2] - F[i + 2]) * f; P[3] = s.fk[l]; return P; }
  let n = 0; const push = (x, y, z, hd, l, w, h, pt, c, k) => { if (n >= MAX) return; const o = n * 4; A[0].array[o] = x - C0; A[0].array[o + 1] = y - C0; A[0].array[o + 2] = z; A[0].array[o + 3] = hd; A[1].array[o] = l; A[1].array[o + 1] = w; A[1].array[o + 2] = h; A[1].array[o + 3] = pt; A[2].array[o] = c[0]; A[2].array[o + 1] = c[1]; A[2].array[o + 2] = c[2]; A[2].array[o + 3] = k; n++; };
  const PV = new THREE.Matrix4(), seen = (x, y, z, r) => { const e = PV.elements, X = x - C0, Y = y - C0, w = e[3] * X + e[7] * Y + e[11] * z + e[15]; if (w < -r) return false; const a = e[0] * X + e[4] * Y + e[8] * z + e[12], b = e[1] * X + e[5] * Y + e[9] * z + e[13], k = Math.abs(w) * 1.05 + r * 3; return Math.abs(a) < k && Math.abs(b) < k; };
  // everything's place at T seconds after midnight
  mv.place = (T, day, yest, rate) => {
    n = tn = 0; turn++; for (const t in full) full[t].n = 0; mv.boats = []; const V = mv.vis; V.length = 0; PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const win = Math.max(20, rate * .5), X = mv.x > .5 || !!mv.all || mv.onlyTrains; mv.count = [0, 0, 0]; mv.riders?.clock(T / 60, !day);
    for (const s of mv.only ? [mv.onlyTrains && mv.sub, mv.onlyTrains && mv.rail, mv.onlyBuses && mv.bus] : [mv.sub, mv.rail, (!X || mv.all) && mv.showBus && mv.bus, (!X || mv.all) && mv.showBus && mv.fer]) {
      if (!s || (s.kind === 1 || s.kind === 2) && !mv.showSub && !X) continue;
      const kept = mv.keep?.s === s ? mv.keep : null, told = s.kind === 0 && !!mv.live?.good(); // the trip someone is being followed on is drawn even where live reports replace the timetable
      if (told) { // reported positions stand in for the timetable
        for (const b of mv.live.buses.values()) { let w = mv.live.where(b); if (!w) continue; const dr = b.free || !(b.p >= 0) ? null : drive(s, { id: b.id, q: b.p, p: mv.stops(s, b.p), n: +String(b.id).replace(/\D/g, '') || 1 }, w.d, T); if (dr) w = mv.told(b); mv.count[1]++; if (w.kd > 1 || !seen(w.x, w.y, w.z, 30)) continue; const nd = w.kd < 2 && mv.nudge ? mv.nudge(b.id, w.x, w.y, w.z, w.h) : null, over = N0; over.x = over.y = 0; if (dr) { if (mv.riders && mv.close(w.x, w.y, 240)) serve(s, dr, nd, over); } else if (b.ev && mv.riders && mv.close(w.x, w.y, 240)) mv.live.calls(b, (o, r, t) => call(o, r, t, nd, over)); const x = (nd ? w.x + nd.dx : w.x) + over.x, y = (nd ? w.y + nd.dy : w.y) + over.y; if (mv.wet && (awash(s, b.free ? -1 : b.p) || mv.wet(x, y, w.z) > .3)) continue; V.push({ s, live: b, x, y, z: w.z, d: w.d, kd: w.kd }); if (!place('bus', x, y, w.z + .04, w.h, w.grade || 0, [BLU[0], BLU[1], signOf(b.route, b.to, x, y, w.z)])) push(x, y, w.z + .3, w.h, 12.2, 2.6, 2.9, Math.atan(w.grade), BLU, 0); } if (!kept) continue;
      }
      active(s, T, day, yest, win); const LV = (s.kind === 1 || s.kind === 2) && mv.rt ? mv.rt.list(s) : [];
      for (let i = 0; i < s.na + LV.length * 2; i += 2) {
        let q = -1, t = 0, du = 1, p, d, rt = null, off = 0; if (i >= s.na) { rt = LV[(i - s.na) / 2]; const w = mv.rt.where(rt); if (!w) continue; p = rt.p; d = w.d; } else { q = s.act[i]; off = s.act[i + 1]; t = T + off - s.ts[q]; du = s.td[q]; if (t < 0 || t > du) continue; p = s.tp[q]; if (q !== kept?.q && (told || LV.length && mv.rt.covers(s, s.pr[p]))) continue; d = s.kind ? along(s, p, t / du, du) : ride(s, q, p, t, du); }
        const dr = s.kind || rt || q === kept?.q ? null : drive(s, { id: q * 2 + (off ? 1 : 0), q: s.pp[p], p, n: q }, d, T); if (dr) d = dr.d;
        const path = s.pp[p], ri = rt ? rt.r : s.pr[p]; at(s, path, d); const kd = P[3], x = P[0], y = P[1], z = P[2]; if (s.kind === 1 || s.kind === 2) { if (kd !== 3) mv.count[0]++; } else if (kd !== 3) mv.count[s.kind ? 2 : 1]++;
        if (s.kind === 2) { // railroads, AirTrain and the tram
          const r = s.h.routes[ri], L = r[4], half = r[3] * L / 2; if (kd === 0 && !X && at(s, path, d + half)[3] === 0 && at(s, path, Math.max(0, d - half))[3] === 0 || !seen(x, y, z, half + 30)) continue;
          if (r[0] === 'tram') { at(s, path, d + 4); const x1 = P[0], y1 = P[1]; at(s, path, Math.max(0, d - 4)); const a = Math.atan2(y1 - P[1], x1 - P[0]); V.push({ s, q, p, x, y, z: z - 9, d, off: s.act[i + 1], kd }); if (!place('tram', x, y, z, a, 0, [0, 0, 0])) push(x, y, z - 10.6, a, 7.2, 3.9, 3.1, 0, [.72, .12, .14], X ? 2 : 0); continue; }
          if (kd !== 3) V.push({ s, rt, q, p, x, y, z, d, off, kd }); const kind = KIN[r[0]], eng = kind === 'amt', c = s.col[ri].map(v => v + (1 - v) * .5), band = 100 + BAND[/New Haven|New Canaan|Danbury|Waterbury/.test(r[2]) ? 'nh' : r[0]];
          for (let k = 0; k < r[3]; k++) { const dd = d + (k - (r[3] - 1) / 2) * L; at(s, path, dd + L * .34); const X1 = P[0], Y1 = P[1], Z1 = P[2]; at(s, path, dd - L * .34); if (P[3] === 3 || P[3] === 0 && !X) continue; const dx = X1 - P[0], dy = Y1 - P[1], dz = Z1 - P[2], h = Math.hypot(dx, dy); if (h < L * .3) continue; const mx = (X1 + P[0]) / 2, my = (Y1 + P[1]) / 2, mz = (Z1 + P[2]) / 2, a = Math.atan2(dy, dx), head = k === r[3] - 1, tail = !k && !eng;
            if (P[3] === 0 || !kind || !(head ? place(kind + '+', mx, my, mz + .05, a, dz / h, [band, 0, -1]) : tail ? place(kind + '+', mx, my, mz + .05, a + Math.PI, -dz / h, [band, 1, -1]) : place(kind, mx, my, mz + .05, a, dz / h, [band, 0, -1]))) push(mx, my, mz + .35, a, L - .6, L < 16 ? 2.8 : 3.2, 3.6, Math.atan2(dz, h), X ? c : kind === 'air' ? [.86, .88, .9] : STEEL, P[3] === 0 ? 2 : 1); }
        } else if (s.kind === 1) {
          if (kd === 0 && !X && at(s, path, d + 90)[3] === 0 && at(s, path, Math.max(0, d - 90))[3] === 0 || !seen(x, y, z, 190)) continue; const r = s.h.routes[ri], c = s.col[ri], kind = CAR[r[0]] || 'r160', long = kind === 'r68', L = long ? 22.9 : r[4], nc = long && r[4] < 20 ? Math.round(r[3] * .8) : r[3], W = L < 16 ? 2.68 : 3.05; V.push({ s, rt, q, p, x, y, z, d, off, kd }); if (tn < TAGS && X) ta.array.set([x - C0, y - C0, z + 1.5, ri], tn++ * 4);
          for (let k = 0; k < nc; k++) { const dd = d + (k - (nc - 1) / 2) * L; at(s, path, dd + L * .34); const X1 = P[0], Y1 = P[1], Z1 = P[2]; at(s, path, dd - L * .34); if (P[3] === 0 && !X) continue; const dx = X1 - P[0], dy = Y1 - P[1], dz = Z1 - P[2], h = Math.hypot(dx, dy) || 1; const mx = (X1 + P[0]) / 2, my = (Y1 + P[1]) / 2, mz = (Z1 + P[2]) / 2, a = Math.atan2(dy, dx); if (P[3] === 0 || !(k === nc - 1 ? place(kind + '+', mx, my, mz + .05, a, dz / h, [ri, 0, -1]) : k ? place(kind, mx, my, mz + .05, a, dz / h, [ri, 0, -1]) : place(kind + '+', mx, my, mz + .05, a + Math.PI, -dz / h, [ri, 1, -1]))) push(mx, my, mz + .35, a, L - .5, W, 3.3, Math.atan2(dz, h), X ? c : STEEL, P[3] === 0 ? 2 : 1); }
        } else {
          if (kd > 1 && s.kind === 0 || !seen(x, y, z, 30)) continue; const big = s.kind && s.h.routes[s.pr[p]][0] === 'SIF', L = big ? 80 : s.kind ? 26 : 12.2; at(s, path, d + L * .3); const X1 = P[0], Y1 = P[1], Z1 = P[2]; at(s, path, d - L * .3); const dx = X1 - P[0], dy = Y1 - P[1], dz = Z1 - P[2], h = Math.hypot(dx, dy); let hd = Math.atan2(dy, dx); if (h < .5) hd = 0; const nd = !s.kind && h > .5 && kd < 2 && mv.nudge ? mv.nudge(q * 2 + (s.act[i + 1] ? 1 : 0), x, y, z, hd) : null, over = N0; over.x = over.y = 0; if (dr) { if (mv.riders && mv.close(x, y, 240)) serve(s, dr, nd, over); } else if (!s.kind && mv.riders && mv.close(x, y, 240)) for (const r of B) if (r && r.w) call(mv.pose(s, path, r.d), r, r.t, nd, over); const bx = (nd ? x + nd.dx : x) + over.x, by = (nd ? y + nd.dy : y) + over.y; if (!s.kind && mv.wet && (awash(s, path) || mv.wet(bx, by, z) > .3)) continue; const up = s.kind ? mv.sea ? mv.sea(x, y) : mv.tide || 0 : 0; V.push({ s, q, p, x: bx, y: by, z, d, off: s.act[i + 1], kd });
          if (s.kind) mv.boats.push([x, y, up, hd, big ? 48.6 : 13, big ? 10.5 : 4, at(s, path, Math.max(0, d - 12)) && Math.hypot(P[0] - x, P[1] - y) > 6 ? speedOf(s, p, t / du, du) : 0]);
          if (big) { if (!place('sif', x, y, up, hd, 0, ORA)) { push(x, y, up, hd, 94, 21, 5.5, 0, ORA, 3); push(x, y, up + 5.5, hd, 86, 20, 7.5, 0, ORA, 3); push(x, y, up + 13, hd, 40, 9, 4, 0, ORA, 3); } } else if (s.kind) { if (!place('nycf', x, y, up, hd, 0, ORA)) { push(x, y, up + .1, hd, 26, 8, 3, 0, [.93, .94, .95], 3); push(x, y, up + 3, hd, 17, 6.4, 2.6, 0, [.93, .94, .95], 3); } } else if (!place('bus', bx, by, z + .04, hd, h > .5 ? dz / h : 0, [BLU[0], BLU[1], signOf(s.h.routes[s.pr[p]][0], s.heads[s.ph[p]], bx, by, z)])) push(bx, by, z + .3, hd, 12.2, 2.6, 2.9, h > .5 ? Math.atan2(dz, h) : 0, BLU, 0);
        }
      }
    }
    drv.sweep(T); tg.instanceCount = tn; ta.clearUpdateRanges(); if (tn) ta.addUpdateRange(0, tn * 4); ta.needsUpdate = true; mv.n = n; g.instanceCount = n; for (const a of A) { a.clearUpdateRanges(); if (n) a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    for (const t in full) { const F = full[t]; F.q.visible = F.n > 0; if (!F.n) continue; F.G.instanceCount = F.n; for (const a of F.v) { a.clearUpdateRanges(); a.addUpdateRange(0, F.n * 4); a.needsUpdate = true; } }
  };
  mv.at = at; mv.full = full; mv.car = CAR;
  mv.where = (s, q, off, T) => {
    const p = s.tp[q], t = T + off - s.ts[q], du = s.td[q], n = s.pn[p];
    if (t < 0 || t > du) return null;
    const v = s.kind === 1 || s.kind === 2 ? speedOf(s, p, t / du, du) : 0;
    const bus = !s.kind && drv.all.get(q * 2 + (off ? 1 : 0));
    let d, k;
    if (bus && bus.p === p) {
      // A bus in traffic may be ahead of or behind its timetable. Its cached
      // position bypasses ride(), so s.k here could belong to any other bus.
      d = bus.d;
      settle(s, p);
      const a = s.po[p];
      let hi = n - 1;
      k = 0;
      while (k < hi) {
        const mid = (k + hi + 1) >> 1;
        if (s.pd[a + mid] <= d + .5) k = mid;
        else hi = mid - 1;
      }
    } else {
      d = s.kind ? along(s, p, t / du, du) : ride(s, q, p, t, du);
      k = s.k;
    }
    at(s, s.pp[p], d);
    return { v, x: P[0], y: P[1], z: P[2], kd: P[3], d, k, p, t, du, n };
  };
  mv.heading = (s, p, d) => { at(s, s.pp[p], d + 8); const a = P[0], b = P[1]; at(s, s.pp[p], d - 8); return Math.atan2(a - P[0], b - P[1]); };
  mv.draw = (depth, nf, W, H, dt) => { const goal = mv.xOn ? 1 : 0; mv.x += Math.sign(goal - mv.x) * Math.min(Math.abs(goal - mv.x), dt * 2.6); D.uD.value = depth; D.uNF.value.copy(nf); u.uX.value = mv.x > .5 || mv.onlyTrains ? 1 : 0; const hi = Math.min(1, cam.position.z / 26000); u.uMinPx.value = mv.only ? 3.5 : mv.x > .5 ? 2.6 : (small ? 1.6 : 1.8) - .75 * hi; lu.uView.value.set(W / 2, H / 2); lu.uA.value = mv.onlyTrains ? 1 : mv.x; if ((mv.onlyTrains || mv.x > .01) && mv.sub) R.render(lines, cam); if (n) R.render(scene, cam); if (mv.x < .5) R.render(near, cam); if (tn) { tu.uView.value.set(W / 2, H / 2); tu.uR.value = R.getPixelRatio(); R.render(over, cam); } };
  // nearest vehicle to a tap
  mv.hit = (px, py, W, H, far) => { let b = null, bd = 15; const e = PV.elements; for (const v of mv.vis) { const X = v.x - C0, Y = v.y - C0, z = v.z + 1.5, w = e[3] * X + e[7] * Y + e[11] * z + e[15]; if (w < .5) continue; const a = ((e[0] * X + e[4] * Y + e[8] * z + e[12]) / w * .5 + .5) * W, c = (.5 - (e[1] * X + e[5] * Y + e[9] * z + e[13]) / w * .5) * H, r = Math.min(40, (v.s.kind === 1 || v.s.kind === 2 ? 26 : 6) * U.uPx.value / w), d = Math.max(0, Math.hypot(a - px, c - py) - r); if (mv.x < .5 && w > far * 1.03 + 25) continue; if (d < bd) { bd = d; b = v; } } return b; };
  mv.project = (x, y, z, W, H) => { const e = PV.elements, X = x - C0, Y = y - C0, w = e[3] * X + e[7] * Y + e[11] * z + e[15]; return w < 1 ? null : [((e[0] * X + e[4] * Y + e[8] * z + e[12]) / w * .5 + .5) * W, (.5 - (e[1] * X + e[5] * Y + e[9] * z + e[13]) / w * .5) * H, w]; };
  return mv;
}
