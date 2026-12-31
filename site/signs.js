// Which street you're on and the next cross street, from the city's street centerlines. The nearest street's direction also lines up the sidewalk joints.
import * as THREE from './vendor/three.module.min.js';
export const frameTexture = () => { const t = new THREE.DataTexture(new Float32Array(256 * 256 * 4).fill(-99), 256, 256, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
const W = 2000, C0 = 24000, RURAL = /Highway|Expressway|Parkway|Path|Trail|Greenway/;
export function signs({ U, poke, near, streetsReady }) {
  const G = new Map(), $ = q => document.querySelector(q); let have = null, last = 0, want = null, line = '', X = null;
  fetch('./names/index.json').then(r => r.json()).then(a => { have = new Set(a); streetsReady?.(); }).catch(() => { have = new Set(); });
  const load = (i, j) => { const k = i + '_' + j; if (G.has(k) || !have?.has(k)) return G.get(k); G.set(k, null); fetch('./names/' + k + '.json').then(r => r.json()).then(d => { const S = d.s.map(s => { const p = new Float64Array(s.length - 2); let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (let q = 2; q < s.length; q += 2) { const x = p[q - 2] = i * W + s[q] / 10, y = p[q - 1] = j * W + s[q + 1] / 10; a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); } return { n: d.n[s[0]], r: s[1], p, b: [a, b, c, e] }; }); G.set(k, S); last = 0; streetsReady?.(); }).catch(() => { G.delete(k); }); return null; };
  // every named piece within r meters: the nearest point on it, and which way it runs there
  function around(x, y, r) { const o = []; let ready = have !== null; for (let i = Math.floor((x - r) / W); i <= Math.floor((x + r) / W); i++) for (let j = Math.floor((y - r) / W); j <= Math.floor((y + r) / W); j++) { const S = load(i, j); if (S === null) ready = false; if (!S) continue; for (const s of S) { if (x < s.b[0] - r || y < s.b[1] - r || x > s.b[2] + r || y > s.b[3] + r) continue; let d = 1e9, a = 0; const p = s.p; for (let q = 0; q + 3 < p.length; q += 2) { const dx = p[q + 2] - p[q], dy = p[q + 3] - p[q + 1], u = Math.max(0, Math.min(1, ((x - p[q]) * dx + (y - p[q + 1]) * dy) / (dx * dx + dy * dy || 1))), e = Math.hypot(x - p[q] - u * dx, y - p[q + 1] - u * dy); if (e < d) { d = e; a = Math.atan2(dy, dx); } } if (d < r) o.push({ n: s.n, d, a, r: s.r, p }); } } o.ready = ready; return o; }
  // the closest point on an ordinary city street, looking farther out until one turns up
  async function nearest(x, y, ok = () => true) { for (const r of [120, 450, 1500, 5000, 12000]) { let A; for (let i = 0; i < 80 && !(A = around(x, y, r)).ready; i++) await new Promise(q => setTimeout(q, 60)); let best = null;
      for (const s of A) { if (s.r >= 1 || RURAL.test(s.n) || /Bridge|Tunnel|Approach|Ramp|Ferry/i.test(s.n)) continue; const p = s.p; for (let q = 0; q + 3 < p.length; q += 2) { const dx = p[q + 2] - p[q], dy = p[q + 3] - p[q + 1], l2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - p[q]) * dx + (y - p[q + 1]) * dy) / l2)), px = p[q] + u * dx, py = p[q + 1] + u * dy, d = Math.hypot(x - px, y - py); if (d < r && (!best || d < best.d) && ok(px, py)) best = { x: px, y: py, d, a: Math.atan2(dy, dx), n: s.n }; } }
      if (best) return best; } return null; }
  // For each 2-meter square near the camera: which way the nearest street runs, a point on it and how likely old bluestone is there. The ground shader lays its sidewalk slabs from this.
  const FN = 256, FC = 2, F = { x: 1e9, y: 1e9, ok: false, t: 0 }, D = new Float32Array(FN * FN); let stone = null;
  { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const q = g.getImageData(0, 0, c.width, c.height).data, o = new Uint8Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = Math.round(q[i * 4] / 100); stone = { o, w: c.width, h: c.height }; F.ok = false; }; im.src = './stone.png'; }
  // The fourth channel has room for 24 exact bits. Keep the paving code in
  // the low two, then Scorecard's street and sidewalk weights, then the nearby
  // deciduous crown with the most cover (strength, kind and seasonal offset).
  // Use the existing street grid so the terrain needs no additional sampler.
  let grades, requested = false, treeTiles = [];
  function ratings() {
    if (requested) return;
    requested = true;
    fetch('./scorecard.bin?v=01b3a084').then(async res => {
      if (!res.ok) throw Error('Scorecard');
      const bytes = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      if (bytes.byteLength !== 1500*1500) return;
      grades = new Uint8Array(bytes); F.ok = false; poke();
    }).catch(() => {}); // Keep the citywide mean offline.
  }
  function nearby(x,y) {
    const a = [];
    for (const t of near.values()) if (t.trp && Math.abs(x-t.x)<370 && Math.abs(y-t.y)<370) a.push(t);
    return a;
  }
  function crowns(q,x0,y0) {
    for (const {x:tx,y:ty,trp:{p,q:info}} of treeTiles) for (let i=0; i<p.length; i+=4) {
      const kind = info[i+1] >> 3;
      if (kind===15 || kind>16) continue;
      const a = (p[i] + tx - x0)/FC-.5, b = (p[i+1] + ty - y0)/FC-.5;
      if (Math.abs(a-128)>60 || Math.abs(b-128)>60) continue;
      const radius = Math.min(11, 4.2 + info[i]*.11)/FC;
      const seed = Math.floor((info[i+3]*53.3/255%1)*16);
      for (let j=Math.ceil(b-radius); j<=b+radius; j++) for (let k=Math.ceil(a-radius); k<=a+radius; k++) {
        const n = (j*FN+k)*4+3, d = ((a-k)**2 + (b-j)**2)/(radius*radius);
        if (d>=1) continue;
        const weight = Math.ceil(31*(1-d)**2);
        if (weight > ((q[n]>>10)&31)) q[n] = (q[n]&1023) | weight<<10 | kind<<15 | seed<<20;
      }
    }
  }
  function lay(x, y) {
    ratings();
    treeTiles = nearby(x,y);
    const R = FN * FC / 2, A = around(x, y, R * 1.42), T = U.uWay.value, q = T.image.data, x0 = Math.round((x - R) / FC) * FC, y0 = Math.round((y - R) / FC) * FC; D.fill(3600); q.fill(-99);
    for (const s of A) { const p = s.p; if (s.r === 2) continue; for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i], ay = p[i + 1], dx = p[i + 2] - ax, dy = p[i + 3] - ay, l2 = dx * dx + dy * dy; if (l2 < 1) continue; const an = Math.atan2(dy, dx), M = 40;
      const i0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - M - x0) / FC)), i1 = Math.min(FN - 1, Math.ceil((Math.max(ax, ax + dx) + M - x0) / FC)), j0 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - M - y0) / FC)), j1 = Math.min(FN - 1, Math.ceil((Math.max(ay, ay + dy) + M - y0) / FC));
      for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const wx = x0 + (k + .5) * FC, wy = y0 + (j + .5) * FC, u = Math.max(0, Math.min(1, ((wx - ax) * dx + (wy - ay) * dy) / l2)), ex = wx - ax - u * dx, ey = wy - ay - u * dy, e = ex * ex + ey * ey, n = j * FN + k; if (e < D[n]) { D[n] = e; q[n * 4] = an; q[n * 4 + 1] = ax - C0; q[n * 4 + 2] = ay - C0; } } } }
    // the odds are read once for every 176 feet of each side of a street, so a stretch never changes halfway along
    if (stone) for (let j = 0; j < FN; j++) for (let k = 0; k < FN; k++) { const n = (j * FN + k) * 4, an = q[n]; if (an < -9) continue; const c = Math.cos(an), b = Math.sin(an), ax = q[n + 1] + C0, ay = q[n + 2] + C0, ex = x0 + (k + .5) * FC - ax, ey = y0 + (j + .5) * FC - ay, t = (Math.floor((ex * c + ey * b) / 53.6) + .5) * 53.6, sd = ey * c - ex * b < 0 ? -15 : 15, u = Math.floor((ax + c * t - b * sd) / 24), v = Math.floor((ay + b * t + c * sd) / 24); q[n + 3] = u < 0 || v < 0 || u >= stone.w || v >= stone.h ? 0 : stone.o[v * stone.w + u]; }
    else for (let n = 3; n < q.length; n += 4) q[n] = 0;
    // Only the central 240 m can contribute before the next refresh.
    for (let j=68; j<188; j++) for (let k=68; k<188; k++) {
      const n=(j*FN+k)*4, a=Math.floor((x0+(k+.5)*FC)/32), b=Math.floor((y0+(j+.5)*FC)/32);
      if (q[n]>-9) q[n+3] += 4*(grades?.[b*1500+a] ?? 52);
    }
    crowns(q,x0,y0);
    T.needsUpdate = true; U.uWayC.value.set(x0 + R - C0, y0 + R - C0, R * 2, 1); F.x = x; F.y = y; F.ok = A.ready && !!stone; poke(); return A.ready; }
  // where another street meets the line ahead
  function ahead(x, y, a, street, far) { const c = Math.cos(a), s = Math.sin(a); let best = null; for (const o of around(x + c * far / 2, y + s * far / 2, far / 2 + 25)) { if (o.n === street || o.r === 2 || RURAL.test(o.n)) continue; const p = o.p; for (let q = 0; q + 3 < p.length; q += 2) { const ax = (p[q] - x) * c + (p[q + 1] - y) * s, ay = (p[q + 1] - y) * c - (p[q] - x) * s, bx = (p[q + 2] - x) * c + (p[q + 3] - y) * s, by = (p[q + 3] - y) * c - (p[q + 2] - x) * s, L = Math.hypot(bx - ax, by - ay) || 1; if (Math.abs(by - ay) / L < .42) continue; const lo = Math.min(ay, by), hi = Math.max(ay, by); if (lo > 16 || hi < -16) continue; const u = Math.max(0, Math.min(1, -ay / ((by - ay) || 1e-9))), t = ax + (bx - ax) * u; if (t > -7 && t < far && (!best || t < best.t)) best = { n: o.n, t }; } } return best; }
  const api = { tick(t, el, f, walk, az) { // f: the spot on the ground; az: which way you face, in degrees clockwise from north
      const pv = U.uPav.value; if (want !== null) { pv.z = Math.max(0, pv.z - el * 4); if (pv.z === 0) { pv.x = Math.cos(want); pv.y = Math.sin(want); want = null; } poke(); } else if (X !== null && pv.z < 1) { pv.z = Math.min(1, pv.z + el * 4); poke(); }
      if (t - last < 280 || !have) return; last = t; { const cx = U.uCam.value.x + C0, cy = U.uCam.value.y + C0, g = Math.hypot(f.x - cx, f.y - cy), m = walk ? 0 : Math.min(1, 90 / (g || 1)), x = cx + (f.x - cx) * m, y = cy + (f.y - cy) * m; if (f.d < 420 && U.uMode.value < .5 && t-F.t>900) {
        const tiles=nearby(F.x,F.y);
        if (tiles.length!==treeTiles.length || tiles.some((v,i)=>v!==treeTiles[i])) F.ok=false;
      }
      if (f.d < 420 && U.uMode.value < .5 && (Math.hypot(x - F.x, y - F.y) > 45 || (!F.ok && t - F.t > 900))) { F.t = t; lay(x, y); } } if (f.d > 420 && !walk) { $('#sign').hidden = true; return; }
      const A = around(f.x, f.y, 90), S = A.filter(s => s.r < 1).sort((a, b) => a.d - b.d), s = S[0] || A.sort((a, b) => a.d - b.d)[0];
      if (s) { const q = Math.PI / 2, a = ((s.a % q) + q) % q; if (X === null) { X = a; pv.x = Math.cos(a); pv.y = Math.sin(a); } else { const d = Math.abs(a - X); if (Math.min(d, q - d) > .07) { X = a; want = a; } } }
      if (!walk) { $('#sign').hidden = true; return; } if (!A.ready && !s) return;
      let on = s && s.d < (s.r < 1 ? 42 : 25) ? s : null, x = null; if (on) { const h = Math.PI / 2 - az * Math.PI / 180, dir = Math.cos(h - on.a) >= 0 ? on.a : on.a + Math.PI; x = Math.abs(Math.cos(h - on.a)) > .5 ? ahead(f.x, f.y, dir, on.n, 330) : null; }
      const w = on ? `<b>${on.n}</b>${x ? `<i>${x.t < 14 ? 'at' : 'next'} <b>${x.n}</b></i>` : ''}` : ''; if (w !== line) { line = w; $('#sign').innerHTML = w; } $('#sign').hidden = !w; }, around, nearest, get line() { return line; } };
  return api;
}
