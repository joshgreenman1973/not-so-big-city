// One recorded day in the harbor: tugs, barges, container ships, sightseeing boats and the rest, where each reported itself. bake/ships.py packs the record.
import * as THREE from './vendor/three.module.min.js';
import { normalize } from './search.js';
import { recordTime, replayMinute } from './voyage.js';
import { kit } from './fleet.js';
import { shipVS, shipFS } from './shaders.js';
const C0 = 24000, MAX = 90, SUMMER = ['sail', 'motor'];
// Shapes are one unit long and wide, bow forward; heights are metres for a vessel of the length beside each, and grow with it. Parts: 0 hull paint, 1 white, 2 windows, 3 deck, 4 containers, 5 black, 6 buff, 7 pipes and steel, 8 sailcloth, 9 red below the waterline
const TALL = { box: 300, bulk: 185, tank: 185, cruise: 230, tow: 130, tug: 28, tour: 45, boat: 27, fish: 20, work: 26, motor: 11, sail: 12 };
function hull(K, d, { x0 = -.5, x1 = .5, blunt = .8, up = .35, part = 0, deck = 3, low = -1.2 } = {}) {
  const L = x1 - x0, S = [[0, blunt], [.06, .94], [.18, 1], [.7, 1], [.84, .84], [.94, .46], [1, .06]].map(([f, q]) => { const y = q * .5, z = d * (1 + up * Math.max(0, f - .7) / .3); return { x: x0 + f * L, o: [[0, low], [y * .86, low], [y * .96, .5], [y, z], [y * .94, z], [0, z - d * .04]] }; });
  K.loft(S, (i, j) => j < 2 ? 9 : j > 2 ? deck : part, { caps: [part, part], crease: 20 });
}
function shape(t) {
  const K = kit(), B = (x, y, z0, z1, l, w, p) => K.box(x, y, (z0 + z1) / 2, l, w, z1 - z0, p), house = (x, z, n, l, w, h = 2.8) => { for (let i = 0; i < n; i++) { B(x, 0, z + i * h, z + i * h + h, l * (1 - i * .03), w, 1); B(x, 0, z + i * h + h * .45, z + i * h + h * .78, l * (1 - i * .03) + .002, w * .96, 2); B(x, 0, z + i * h + h * .47, z + i * h + h * .76, l * .9, w * 1.012, 2); } };
  if (t === 'box') { hull(K, 13, { up: .25 }); for (let i = 0; i < 15; i++) { const x = -.44 + i * .058; if (i === 4) continue; const h = i > 13 ? 3 : 5 + (i * 7 % 3); for (let r = 0; r < 7; r++) for (let q = 0; q < h - (r * 5 + i) % 3 * (r % 2); q++) B(x, (r - 3) * .134, 13 + q * 2.6, 13 + q * 2.6 + 2.45, .05, .125, 4); } house(-.208, 13, 9, .035, .92); B(-.208, 0, 38.2, 40.4, .03, 1.02, 1); B(-.262, 0, 13, 40, .02, .3, 6); K.rod([-.208, 0, 40], [-.208, 0, 48], .004, 5); }
  else if (t === 'bulk') { hull(K, 9.5); for (let i = 0; i < 5; i++) B(-.2 + i * .13, 0, 9.4, 11, .095, .62, 6); for (let i = 0; i < 4; i++) { const x = -.135 + i * .13; B(x, 0, 9.5, 21, .012, .07, 7); B(x + .045, 0, 20, 21, .1, .035, 7); } house(-.39, 9.5, 5, .075, .82); B(-.45, 0, 9.5, 25, .03, .25, 0); }
  else if (t === 'tank') { hull(K, 7.5); B(.04, 0, 7.4, 8.3, .72, .07, 7); for (const y of [-.14, .14]) B(.04, y, 7.5, 7.9, .7, .02, 7); for (let i = 0; i < 7; i++) B(-.24 + i * .1, 0, 7.4, 7.9, .012, .9, 7); B(.02, 0, 7.5, 12, .02, .5, 7); house(-.39, 7.5, 5, .08, .84); B(-.455, 0, 7.5, 24, .03, .28, 0); }
  else if (t === 'cruise') { hull(K, 9, { part: 0, deck: 1, up: .3 }); house(-.03, 9, 6, .78, .94, 3); house(-.05, 27, 1, .5, .7, 3); B(-.18, 0, 29, 38, .07, .35, 0); B(.17, 0, 30, 34, .04, .4, 1); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) B(-.27 + i * .06, s * .5, 10.2, 12.4, .035, .05, 6); }
  else if (t === 'tow') { hull(K, 6, { x0: -.24, blunt: .97, up: .12, part: 5, deck: 3 }); for (let i = 0; i < 6; i++) B(-.14 + i * .1, 0, 5.8, 6.7, .04, .3, 7); B(.36, 0, 6, 7.6, .03, .7, 5); const T = [-.5, -.2]; hull(K, 4.2, { x0: T[0], x1: T[1], blunt: .8, up: .5 }); B(-.35, 0, 4, 7.4, .13, .42, 1); B(-.33, 0, 7.4, 12.6, .05, .24, 6); B(-.33, 0, 12.6, 15.2, .055, .32, 1); B(-.33, 0, 13.4, 14.6, .057, .33, 2); B(-.41, 0, 7, 11, .03, .16, 5); }
  else if (t === 'tug') { hull(K, 2.6, { up: .75, blunt: .85 }); B(.02, 0, 2.4, 5, .42, .56, 1); B(.02, 0, 3.4, 4.3, .425, .57, 2); B(.13, 0, 5, 7.4, .17, .42, 1); B(.13, 0, 5.9, 6.9, .175, .43, 2); B(-.1, 0, 5, 8, .07, .2, 0); K.rod([.08, 0, 7.4], [.08, 0, 11], .006, 5); B(-.33, 0, 2.4, 3.4, .06, .2, 5); B(.5, 0, 1.6, 3.7, .03, .4, 5); }
  else if (t === 'tour') { hull(K, 2.3, { up: .5 }); B(-.06, 0, 2.2, 4.8, .76, .9, 1); B(-.06, 0, 3, 4.2, .765, .91, 2); B(-.1, 0, 4.8, 5, .74, .92, 1); B(.17, 0, 5, 7.3, .2, .8, 1); B(.17, 0, 5.8, 6.8, .205, .81, 2); for (const s of [-1, 1]) B(-.18, s * .45, 5.9, 6, .5, .01, 7); for (let i = 0; i < 9; i++) B(-.4 + i * .05, 0, 5, 5.7, .02, .7, 0); B(-.05, 0, 7.2, 8.6, .05, .22, 0); }
  else if (t === 'boat') { hull(K, 1.9, { up: .45 }); B(-.05, 0, 1.8, 4.3, .78, .9, 1); B(-.05, 0, 2.6, 3.7, .785, .91, 2); B(.2, 0, 4.3, 6.4, .14, .5, 1); B(.2, 0, 5.1, 6, .145, .51, 2); B(-.05, 0, 4.28, 4.4, .8, .93, 0); }
  else if (t === 'fish') { hull(K, 1.7, { up: .8 }); B(.14, 0, 1.6, 4.4, .26, .6, 1); B(.14, 0, 3, 4, .265, .61, 2); K.rod([-.12, 0, 1.6], [-.12, 0, 7], .01, 7); K.rod([-.12, 0, 6.5], [-.42, 0, 4], .008, 7); K.rod([.05, .3, 4], [-.1, 1.1, 7], .006, 7); K.rod([.05, -.3, 4], [-.1, -1.1, 7], .006, 7); }
  else if (t === 'work') { hull(K, 1.9, { up: .5 }); B(.12, 0, 1.8, 4.2, .32, .7, 1); B(.12, 0, 2.8, 3.8, .325, .71, 2); B(.14, 0, 4.2, 6, .16, .5, 1); B(.14, 0, 4.8, 5.7, .165, .51, 2); K.rod([-.2, 0, 1.8], [-.2, 0, 6.5], .012, 6); }
  else if (t === 'motor') { hull(K, 1.15, { up: .35, deck: 1 }); B(.02, 0, 1.1, 2, .42, .66, 1); B(.03, 0, 1.4, 1.9, .43, .67, 2); B(-.02, 0, 2.9, 3, .3, .66, 1); for (const s of [-1, 1]) K.rod([-.1, s * .3, 2], [-.1, s * .3, 2.9], .008, 7); }
  else { hull(K, .95, { up: .3, deck: 6 }); B(.02, 0, .9, 1.4, .3, .4, 1); K.rod([.08, 0, .9], [.08, 0, 14.5], .006, 7); K.rod([.08, 0, 1.9], [-.36, 0, 1.9], .005, 7); for (const s of [1, -1]) { K.face([[.075, .01 * s, 2.1], [-.35, .06 * s, 2.1], [-.02, .03 * s, 9], [.075, .01 * s, 14.2]], 8); K.face([[.48, .01 * s, 1.2], [.1, .1 * s, 1.6], [.09, .02 * s, 7], [.09, .01 * s, 12.5]], 8); } }
  return K.done();
}
export function harbor({ R, U, cam, poke, small, sea, closed }) {
  const D = { uD: { value: null }, uNF: { value: new THREE.Vector2() } }, m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...D }, vertexShader: shipVS, fragmentShader: shipFS, side: THREE.DoubleSide }), scene = new THREE.Scene(), kinds = {}, me = { on: true, ready: false, vis: [], wakes: [], info: null, n: 0 }, M = new THREE.Matrix4();
  let list = [], loading;
  for (const t in TALL) { const g = shape(t), a = ['pose', 'size', 'tint'].map(k => { const q = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q; }), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); kinds[t] = { g, a, mesh, n: 0 }; }
  const HULL = { box: [[.10, .17, .33], [.05, .22, .42], [.12, .13, .15], [.42, .08, .10]], bulk: [[.13, .15, .18], [.40, .10, .09], [.10, .24, .20]], tank: [[.12, .13, .15], [.40, .10, .09]], cruise: [[.10, .17, .30], [.90, .91, .91]], tow: [[.45, .09, .08], [.10, .20, .15], [.12, .13, .15]], tug: [[.45, .09, .08], [.10, .24, .18], [.13, .14, .16], [.55, .30, .10]], tour: [[.10, .22, .42], [.10, .38, .30], [.60, .10, .11]], boat: [[.10, .22, .42], [.55, .12, .12], [.12, .32, .38]], fish: [[.10, .28, .40], [.38, .10, .10], [.88, .89, .87]], work: [[.13, .15, .18], [.55, .28, .08], [.12, .24, .40]], motor: [[.90, .91, .90], [.90, .91, .90], [.11, .18, .30]], sail: [[.90, .91, .90], [.12, .18, .30]] };
  async function load() {
    const r = await fetch('ships.json'); if (!r.ok) throw Error('ships'); const d = await r.json(); me.info = d.info;
    list = d.ships.map((s, id) => { const runs = []; for (let i = 0; i < s.g.length; i += 2) { const a = s.g[i], h = s.g[i + 1], n = h.length, t = new Float32Array(n), x = new Float32Array(n), y = new Float32Array(n); t[0] = a[0]; x[0] = a[1]; y[0] = a[2]; for (let k = 1; k < n; k++) { t[k] = t[k - 1] + a[k * 3]; x[k] = x[k - 1] + a[k * 3 + 1]; y[k] = y[k - 1] + a[k * 3 + 2]; } runs.push({ t, x, y, h, n }); } return { id, n: s.n, k: s.k, w: s.w, L: s.L, W: s.W, q: s.q, runs, match: normalize([s.n, s.w].filter(Boolean).join(' ')), point: {}, tint: HULL[s.k][id * 7 % HULL[s.k].length] }; }); me.ready = true; poke();
  }
  // where a ship is t seconds into the record, or null while it is out of range or silent
  function at(s, t, w = {}) {
    for (const r of s.runs) {
      if (t < r.t[0] || t > r.t[r.n-1]) continue;
      let a = 0, b = r.n - 1;
      while (b-a > 1) {
        const c = (a+b) >> 1;
        if (r.t[c] <= t) a = c; else b = c;
      }
      const seconds = Math.max(1, r.t[b]-r.t[a]), f = (t-r.t[a])/seconds;
      const dx = r.x[b]-r.x[a], dy = r.y[b]-r.y[a];
      const turn = ((r.h[b]-r.h[a])*2+540)%360-180, c = r.h[a]*2+turn*f;
      w.x = r.x[a]+dx*f; w.y = r.y[a]+dy*f;
      w.h = (90-c)*Math.PI/180; w.c = (c+360)%360; w.v = Math.hypot(dx,dy)/seconds;
      w.run = r; w.time = t;
      return w;
    }
    return null;
  }
  let T = 0, warm = true;
  const out = s => warm || !SUMMER.includes(s.k);
  const ensure = () => loading ??= load().catch(() => {
    setTimeout(() => { loading = null; if (me.on) poke(); },30000);
  });
  me.where = (s, seconds) => {
    const w = out(s) && at(s, seconds == null ? T : recordTime(seconds));
    if (!w) return null;
    w.z = sea(w.x, w.y);
    return w;
  };
  me.find = (term, seconds, hm) => {
    const time = recordTime(seconds), results = [];
    for (const ship of list) {
      if (!out(ship) || !ship.match.includes(term)) continue;
      let w = at(ship,time), replay;
      // Outside coverage, offer a clearly labelled jump into the longest
      // continuous run. Never invent a present position between runs.
      if (!w) {
        const length = r => r.t[r.n-1]-r.t[0];
        const run = ship.runs.reduce((a,b)=>length(a)>length(b)?a:b);
        if (length(run)<30) continue;
        const t = Math.round((run.t[0]+run.t[run.n-1])/2);
        w = at(ship,t);
        replay = replayMinute(t);
      }
      const name = ship.n || ship.w, speed = Math.round(w.v * 2.23694);
      const detail = replay!=null ? 'Replay at '+hm(replay) : speed ? speed+' mph' : 'Stopped';
      results.push({ name, ship, replay, meta: [ship.n && ship.w,detail].filter(Boolean).join(' · '),
        rank: normalize(name)===term ? 0 : ship.match.startsWith(term) ? 1 : 2, speed });
    }
    return results.sort((a,b)=>a.rank-b.rank || (a.replay!=null)-(b.replay!=null) || b.speed-a.speed || b.ship.L-a.ship.L).slice(0,4);
  };
  me.place = (seconds, month) => {
    me.vis.length = me.wakes.length = 0;
    me.n = 0;
    T = recordTime(seconds);
    warm = month > 3 && month < 10;
    if (!me.on || closed()) return;
    if (!me.ready) { ensure(); return; }
    const e = cam.position, px = U.uPx.value;
    M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const m = M.elements;
    for (const q of Object.values(kinds)) q.n = 0;
    for (const s of list) { if (!out(s)) continue; const w = at(s, T, s.point); if (!w) continue; me.n++; w.z = sea(w.x, w.y); const X = w.x - C0, Y = w.y - C0, d = Math.hypot(X - e.x, Y - e.y, w.z - e.z), W = m[3] * X + m[7] * Y + m[11] * w.z + m[15]; if (W < -s.L) continue; const lim = Math.abs(W) * 1.05 + s.L * 3; if (Math.abs(m[0] * X + m[4] * Y + m[8] * w.z + m[12]) > lim || Math.abs(m[1] * X + m[5] * Y + m[9] * w.z + m[13]) > lim) continue;
      const big = Math.min(3, Math.max(1, (small ? 5 : 6) * d / (px * s.L))), q = kinds[s.k]; if (s.L * big * px / d < 1.2 || q.n >= MAX) continue; const i = q.n++ * 4, a = q.a[0].array, b = q.a[1].array, c = q.a[2].array, tall = Math.min(1.35, Math.max(.6, (s.L / TALL[s.k]) ** (s.L > 60 ? .7 : .9))); a[i] = X; a[i + 1] = Y; a[i + 2] = w.z; a[i + 3] = w.h; b[i] = s.L * big; b[i + 1] = s.W * big; b[i + 2] = tall * big; b[i + 3] = s.id % 97; c[i] = s.tint[0]; c[i + 1] = s.tint[1]; c[i + 2] = s.tint[2]; c[i + 3] = 0; me.vis.push({ s, w, big }); me.wakes.push([w.x, w.y, w.z, w.h, s.L * .5, s.W * .5, w.v]); }
  };
  me.draw = (tex, nf) => { if (!me.vis.length) return; D.uD.value = tex; D.uNF.value.copy(nf); for (const q of Object.values(kinds)) { q.mesh.visible = q.n > 0; if (!q.n) continue; q.g.instanceCount = q.n; for (const a of q.a) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * 4); a.needsUpdate = true; } } R.render(scene, cam); };
  me.hit = (px, py, W, H, far) => { let b = null, bd = 9; const m = M.elements, at2 = (x, y, z) => { const X = x - C0, Y = y - C0, w = m[3] * X + m[7] * Y + m[11] * z + m[15]; return w < 1 ? null : [((m[0] * X + m[4] * Y + m[8] * z + m[12]) / w * .5 + .5) * W, (.5 - (m[1] * X + m[5] * Y + m[9] * z + m[13]) / w * .5) * H, w]; };
    for (const v of me.vis) { const { w, s, big } = v, l = s.L * big / 2, z = w.z + 3, p = at2(w.x - Math.cos(w.h) * l, w.y - Math.sin(w.h) * l, z), q = at2(w.x + Math.cos(w.h) * l, w.y + Math.sin(w.h) * l, z); if (!p || !q || Math.min(p[2], q[2]) > far * 1.03 + 40) continue; const dx = q[0] - p[0], dy = q[1] - p[1], u = Math.max(0, Math.min(1, ((px - p[0]) * dx + (py - p[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.max(0, Math.hypot(px - p[0] - dx * u, py - p[1] - dy * u) - Math.max(s.W * big * .6, s.L * .06) * U.uPx.value / p[2]); if (d < bd) { bd = d; b = s; } } return b; };
  return me;
}
