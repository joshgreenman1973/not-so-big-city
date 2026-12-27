// What stands still along the railroads: outdoor platforms, and the Roosevelt Island tram's towers and cables.
// The laser scan measured the towers' places and heights and the sag of the cables. The towers' shape is simplified.
import * as THREE from './vendor/three.module.min.js';
import { kit } from './fleet.js';
const C0 = 24000;
export function railFixtures(tram, plats, mat) {
  const K = kit(), [ax, ay] = tram.a, [ux, uy] = tram.u, X0 = 25492, Y0 = 29523, at = (s, v, z) => [ax + ux * s - uy * v - X0, ay + uy * s + ux * v - Y0, z];
  for (const lane of [0, 1]) for (const off of [-2.3, 2.3]) { const R = tram.rope[lane], v = tram.lanes[lane] + off; for (let i = 0; i + 1 < R.length; i++) K.rod(at(i * tram.step, v, R[i]), at((i + 1) * tram.step, v, R[i + 1]), .05, 24, 4); }
  for (const [, , g, top, s] of tram.towers) {
    const hi = top - 2.6, H = hi - g, beam = (a, b, r) => K.rod(a, b, r, 25, 4), leg = (p, q, k) => { const f = t => at(s + p * (6.2 - 4.6 * t), q * (8.2 - 2.6 * t), g - .5 + (H + .5) * t); return f(k); };
    for (const p of [-1, 1]) for (const q of [-1, 1]) for (let i = 0; i < 6; i++) beam(leg(p, q, i / 6), leg(p, q, (i + 1) / 6), .62 - i * .045);
    for (const k of [.3, .55, .78, 1]) for (const [a, b] of [[[-1, -1], [1, -1]], [[-1, 1], [1, 1]], [[-1, -1], [-1, 1]], [[1, -1], [1, 1]]]) beam(leg(...a, k), leg(...b, k), .26);
    for (const p of [-1.7, 1.7]) beam(at(s + p, -9.2, hi + .5), at(s + p, 9.2, hi + .5), .75);
    for (const v of [-6.8, -2.2, 2.2, 6.8]) { beam(at(s - 5.5, v, hi + 1.5), at(s + 5.5, v, hi + 1.5), .34); for (const e of [-3.5, 0, 3.5]) K.rod(at(s + e, v, hi + .5), at(s + e, v, hi + 2.2), .1, 13, 4); }
    for (const v of [-4.5, 0, 4.5]) K.rod(at(s, v, hi + .5), at(s, v, top + .4), .09, 13, 4);
  }
  for (const [xy, z] of plats) {
    const P = []; for (let i = 0; i < xy.length; i += 2) P.push(new THREE.Vector2(xy[i] - X0, xy[i + 1] - Y0)); if (THREE.ShapeUtils.isClockWise(P)) P.reverse();
    for (const t of THREE.ShapeUtils.triangulateShape(P, [])) { const [a, b, c] = t.map(i => [P[i].x, P[i].y, z]); K.tri(a, b, c, [0, 0, 1], 34); }
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], q = [[a.x, a.y, z - 1.5], [b.x, b.y, z - 1.5], [b.x, b.y, z], [a.x, a.y, z]], L = Math.hypot(b.x - a.x, b.y - a.y); K.face(q, 13); if (L > 12) { const nx = -(b.y - a.y) / L * .6, ny = (b.x - a.x) / L * .6; K.face([[a.x, a.y, z + .02], [b.x, b.y, z + .02], [b.x + nx, b.y + ny, z + .02], [a.x + nx, a.y + ny, z + .02]], 35); } }
  }
  const G = K.done(); G.setAttribute('pose', new THREE.InstancedBufferAttribute(new Float32Array([X0 - C0, Y0 - C0, 0, 0]), 4)); G.setAttribute('paint', new THREE.InstancedBufferAttribute(new Float32Array([200, 0, -1, 1]), 4)); G.instanceCount = 1;
  const m = new THREE.Mesh(G, mat); m.frustumCulled = false; return m;
}
