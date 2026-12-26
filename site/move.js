// Trains, buses and ferries: where each one is at a given moment, and drawing them over the finished picture of the city.
import * as THREE from './vendor/three.module.min.js';
import * as S from './shaders.js';
const C0 = 24000, MAX = 18000, hexv = h => { const n = parseInt(h, 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, lift = c => c.map(v => v + (1 - v) * .1);
export function movers({ R, U, work, cam, small }) {
  const mv = { bus: null, sub: null, fer: null, showBus: true, showSub: true, x: 0, xt: 0, n: 0, vis: [], note: '' }, scene = new THREE.Scene(), lines = new THREE.Scene(), C = [];
  scene.matrixAutoUpdate = lines.matrixAutoUpdate = false;
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0, .5); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal); g.setIndex(box.index);
  const A = [0, 1, 2].map(() => new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); A.forEach((a, i) => { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a' + 'ABC'[i], a); });
  const D = { uD: { value: null }, uNF: { value: new THREE.Vector2() } }, u = { ...U, ...D, uMinPx: { value: 1.9 }, uX: { value: 0 } }, m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.moveVS, fragmentShader: S.moveFS, uniforms: u })); m.frustumCulled = false; scene.add(m);
  const lu = { ...U, ...D, uView: { value: new THREE.Vector2() }, uW: { value: 1.3 }, uA: { value: 0 } }, lm = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.lineVS, fragmentShader: S.lineFS, uniforms: lu, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const lineMesh = (a, col) => { const n = a.length / 8, q = new THREE.InstancedBufferGeometry(), p = new Float32Array(n * 3), e = new Float32Array(n * 3), k = new Float32Array(n * 4), o = [...Array(n).keys()].sort((i, j) => (a[j * 8 + 6] === 255) - (a[i * 8 + 6] === 255)); o.forEach((i, w) => { for (let c = 0; c < 3; c++) { p[w * 3 + c] = a[i * 8 + c] - (c < 2 ? C0 : 0); e[w * 3 + c] = a[i * 8 + 3 + c] - (c < 2 ? C0 : 0); } const v = a[i * 8 + 6]; k.set([...(v === 255 ? [.55, .57, .56] : v === 254 ? [1, 1, 1] : col[v]), v === 255 ? 4 : v === 254 ? 6 : a[i * 8 + 7]], w * 4); });
    q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 3)); q.setAttribute('aQ', new THREE.InstancedBufferAttribute(e, 3)); q.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 4)); q.instanceCount = n; const x = new THREE.Mesh(q, lm); x.frustumCulled = false; lines.add(x); };
  const YEL = [1, .824, .247], ORA = [.96, .50, .17];
  mv.load = async () => {
    const prep = (s, kind) => { s.kind = kind; s.act = new Int32Array(9000 * 2); s.na = 0; s.at = -1e9; s.key = -1; s.heads = s.h.heads; return s; };
    await Promise.allSettled([
      work({ t: 'svc', url: 'sub.bin' }).then(s => { const col = s.h.colors.map(c => lift(hexv(c))); s.col = s.h.routes.map(r => lift(hexv(r[1]))); lineMesh(s.seg, col); lineMesh(s.out, col); s.seg = s.out = null; mv.sub = prep(s, 1); }),
      work({ t: 'svc', url: 'bus.bin' }).then(s => { mv.bus = prep(s, 0); }), work({ t: 'svc', url: 'ferry.bin' }).then(s => { mv.fer = prep(s, 3); }).catch(() => { })]); mv.ready = true;
  };
  // trips under way between T and T + win. day: 0 weekday, 1 Saturday, 2 Sunday; after midnight yesterday's late trips are still running
  function active(s, T, day, yest, win) {
    const key = day * 3 + yest; if (key === s.key && T >= s.at && T <= s.at + s.win * .9) return; s.key = key; s.at = T; s.win = win; let n = 0; const { ts, td, tk } = s, N = ts.length, E = T + win, Y = T + 86400;
    for (let i = 0; i < N; i++) { const a = ts[i], b = a + td[i]; if (tk[i] === day && a <= E && b >= T) { s.act[n++] = i; s.act[n++] = 0; } else if (tk[i] === yest && b >= Y && a <= Y + win) { s.act[n++] = i; s.act[n++] = 86400; } if (n > 17990) break; } s.na = n;
  }
  function along(s, p, u) { // metres along the path when a share u of the running time has passed; half eased between stops
    const a = s.po[p], n = s.pn[p]; let l = 0, h = n - 1; while (l < h) { const c = (l + h + 1) >> 1; if (s.pa[a + c] <= u) l = c; else h = c - 1; } s.k = l; if (l === n - 1 || u <= s.pb[a + l]) return s.pd[a + l]; const f = (u - s.pb[a + l]) / Math.max(1e-6, s.pa[a + l + 1] - s.pb[a + l]); return s.pd[a + l] + (s.pd[a + l + 1] - s.pd[a + l]) * (f * f * (3 - 2 * f) * .5 + f * .5);
  }
  const P = [0, 0, 0, 0];
  function at(s, q, d) { const o = s.fo[q], e = s.fo[q + 1] - 1; let l = o, h = e; while (h - l > 1) { const c = (l + h) >> 1; if (s.cl[c] <= d) l = c; else h = c; } const L = s.cl[h] - s.cl[l], f = L > 0 ? (d - s.cl[l]) / L : 0, F = s.F, i = l * 3, j = h * 3; P[0] = F[i] + (F[j] - F[i]) * f; P[1] = F[i + 1] + (F[j + 1] - F[i + 1]) * f; P[2] = F[i + 2] + (F[j + 2] - F[i + 2]) * f; P[3] = s.fk[l]; return P; }
  let n = 0; const push = (x, y, z, hd, l, w, h, pt, c, k) => { if (n >= MAX) return; const o = n * 4; A[0].array[o] = x - C0; A[0].array[o + 1] = y - C0; A[0].array[o + 2] = z; A[0].array[o + 3] = hd; A[1].array[o] = l; A[1].array[o + 1] = w; A[1].array[o + 2] = h; A[1].array[o + 3] = pt; A[2].array[o] = c[0]; A[2].array[o + 1] = c[1]; A[2].array[o + 2] = c[2]; A[2].array[o + 3] = k; n++; };
  const PV = new THREE.Matrix4(), seen = (x, y, z, r) => { const e = PV.elements, X = x - C0, Y = y - C0, w = e[3] * X + e[7] * Y + e[11] * z + e[15]; if (w < -r) return false; const a = e[0] * X + e[4] * Y + e[8] * z + e[12], b = e[1] * X + e[5] * Y + e[9] * z + e[13], k = Math.abs(w) * 1.05 + r * 3; return Math.abs(a) < k && Math.abs(b) < k; };
  // everything's place at T seconds after midnight
  mv.place = (T, day, yest, rate) => {
    n = 0; const V = mv.vis; V.length = 0; PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const win = Math.max(20, rate * .5), X = mv.x > .5; mv.count = [0, 0, 0];
    for (const s of [mv.sub, !X && mv.showBus && mv.bus, !X && mv.showBus && mv.fer]) {
      if (!s || s.kind === 1 && !mv.showSub && !X) continue;
      if (s.kind === 0 && mv.live?.good()) { // reported positions stand in for the timetable
        for (const b of mv.live.buses.values()) { const w = mv.live.where(b); if (!w) continue; mv.count[1]++; if (w.kd > 1 || !seen(w.x, w.y, w.z, 30)) continue; const nd = w.kd < 2 && mv.nudge ? mv.nudge(b.id, w.x, w.y, w.z, w.h) : null, x = nd ? w.x + nd.dx : w.x, y = nd ? w.y + nd.dy : w.y; if (mv.wet && mv.wet(x, y, w.z) > .3) continue; V.push({ s, live: b, x, y, z: w.z, d: w.d, kd: w.kd }); push(x, y, w.z + .3, w.h, 12.2, 2.6, 2.9, Math.atan(w.grade), YEL, 0); } continue;
      }
      active(s, T, day, yest, win);
      for (let i = 0; i < s.na; i += 2) {
        const q = s.act[i], t = T + s.act[i + 1] - s.ts[q], du = s.td[q]; if (t < 0 || t > du) continue; const p = s.tp[q], path = s.pp[p], d = along(s, p, t / du); at(s, path, d); const kd = P[3], x = P[0], y = P[1], z = P[2]; if (s.kind === 1) mv.count[0]++; else if (kd !== 3) mv.count[s.kind ? 2 : 1]++;
        if (s.kind === 1) {
          if (kd === 0 && !X && at(s, path, d + 90)[3] === 0 && at(s, path, Math.max(0, d - 90))[3] === 0 || !seen(x, y, z, 190)) continue; const r = s.h.routes[s.pr[p]], c = s.col[s.pr[p]], nc = r[3], L = r[4], W = L < 16 ? 2.68 : 3.05; V.push({ s, q, p, x, y, z, d, off: s.act[i + 1], kd });
          for (let k = 0; k < nc; k++) { const dd = d + (k - (nc - 1) / 2) * L; at(s, path, dd + L * .34); const X1 = P[0], Y1 = P[1], Z1 = P[2]; at(s, path, dd - L * .34); if (P[3] === 0 && !X) continue; const dx = X1 - P[0], dy = Y1 - P[1], dz = Z1 - P[2], h = Math.hypot(dx, dy) || 1; push((X1 + P[0]) / 2, (Y1 + P[1]) / 2, (Z1 + P[2]) / 2 + .35, Math.atan2(dy, dx), L - .5, W, 3.3, Math.atan2(dz, h), c, P[3] === 0 ? 2 : 1); }
        } else {
          if (kd > 1 && s.kind === 0 || !seen(x, y, z, 30)) continue; const big = s.kind && s.h.routes[s.pr[p]][0] === 'SIF', L = big ? 80 : s.kind ? 26 : 12.2; at(s, path, d + L * .3); const X1 = P[0], Y1 = P[1], Z1 = P[2]; at(s, path, d - L * .3); const dx = X1 - P[0], dy = Y1 - P[1], dz = Z1 - P[2], h = Math.hypot(dx, dy); let hd = Math.atan2(dy, dx); if (h < .5) hd = 0; const nd = !s.kind && h > .5 && kd < 2 && mv.nudge ? mv.nudge(q * 2 + (s.act[i + 1] ? 1 : 0), x, y, z, hd) : null, bx = nd ? x + nd.dx : x, by = nd ? y + nd.dy : y; if (!s.kind && mv.wet && mv.wet(bx, by, z) > .3) continue; const up = s.kind && mv.sea ? mv.sea(x, y) : 0; V.push({ s, q, p, x: bx, y: by, z, d, off: s.act[i + 1], kd });
          if (big) { push(x, y, up, hd, 94, 21, 5.5, 0, ORA, 3); push(x, y, up + 5.5, hd, 86, 20, 7.5, 0, ORA, 3); push(x, y, up + 13, hd, 40, 9, 4, 0, ORA, 3); } else if (s.kind) { push(x, y, up + .1, hd, 26, 8, 3, 0, [.93, .94, .95], 3); push(x, y, up + 3, hd, 17, 6.4, 2.6, 0, [.93, .94, .95], 3); } else push(bx, by, z + .3, hd, 12.2, 2.6, 2.9, h > .5 ? Math.atan2(dz, h) : 0, YEL, 0);
        }
      }
    }
    mv.n = n; g.instanceCount = n; for (const a of A) { a.clearUpdateRanges(); if (n) a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  };
  mv.at = at; mv.where = (s, q, off, T) => { const p = s.tp[q], t = T + off - s.ts[q]; if (t < 0 || t > s.td[q]) return null; const d = along(s, p, t / s.td[q]), k = s.k; at(s, s.pp[p], d); return { x: P[0], y: P[1], z: P[2], kd: P[3], d, k, p, t, du: s.td[q], n: s.pn[p] }; };
  mv.heading = (s, p, d) => { at(s, s.pp[p], d + 8); const a = P[0], b = P[1]; at(s, s.pp[p], d - 8); return Math.atan2(a - P[0], b - P[1]); };
  mv.draw = (depth, nf, W, H, dt) => { const goal = mv.xOn ? 1 : 0; mv.x += Math.sign(goal - mv.x) * Math.min(Math.abs(goal - mv.x), dt * 2.6); D.uD.value = depth; D.uNF.value.copy(nf); u.uX.value = mv.x > .5 ? 1 : 0; const hi = Math.min(1, cam.position.z / 26000); u.uMinPx.value = mv.x > .5 ? 2.6 : (small ? 1.6 : 1.8) - .75 * hi; lu.uView.value.set(W / 2, H / 2); lu.uA.value = mv.x; if (mv.x > .01 && mv.sub) R.render(lines, cam); if (n) R.render(scene, cam); };
  // nearest vehicle to a tap
  mv.hit = (px, py, W, H, far) => { let b = null, bd = 15; const e = PV.elements; for (const v of mv.vis) { const X = v.x - C0, Y = v.y - C0, z = v.z + 1.5, w = e[3] * X + e[7] * Y + e[11] * z + e[15]; if (w < .5) continue; const a = ((e[0] * X + e[4] * Y + e[8] * z + e[12]) / w * .5 + .5) * W, c = (.5 - (e[1] * X + e[5] * Y + e[9] * z + e[13]) / w * .5) * H, r = Math.min(40, (v.s.kind === 1 ? 26 : 6) * U.uPx.value / w), d = Math.max(0, Math.hypot(a - px, c - py) - r); if (mv.x < .5 && w > far * 1.03 + 25) continue; if (d < bd) { bd = d; b = v; } } return b; };
  mv.project = (x, y, z, W, H) => { const e = PV.elements, X = x - C0, Y = y - C0, w = e[3] * X + e[7] * Y + e[11] * z + e[15]; return w < 1 ? null : [((e[0] * X + e[4] * Y + e[8] * z + e[12]) / w * .5 + .5) * W, (.5 - (e[1] * X + e[5] * Y + e[9] * z + e[13]) / w * .5) * H, w]; };
  return mv;
}
