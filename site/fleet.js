// Close-up shapes for vehicles: cars, vans, buses, subway cars and ferries. Sizes are real; the styling is simplified.
// x points forward, y to the left, z up. Part codes are the colours listed in streetFS.
import * as THREE from './vendor/three.module.min.js';
const FONT = { S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', A: '01110 10001 10001 11111 10001 10001 10001', E: '11111 10000 10000 11110 10000 10000 11111', N: '10001 11001 10101 10101 10011 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110', L: '10000 10000 10000 10000 10000 10000 11111', D: '11110 10001 10001 10001 10001 10001 11110', F: '11111 10000 10000 11110 10000 10000 10000', R: '11110 10001 10001 11110 10100 10010 10001', Y: '10001 10001 01010 00100 00100 00100 00100', C: '01110 10001 10000 10000 10000 10001 01110' };
// a smooth curve through rows of numbers, [position, value, value...], that never overshoots them
export function curve(R) {
  const n = R.length, h = [], D = [], M = R.map(r => r.map(() => 0));
  for (let i = 0; i + 1 < n; i++) { h.push(R[i + 1][0] - R[i][0] || 1e-6); D.push(R[i].map((v, k) => (R[i + 1][k] - v) / h[i])); }
  for (let i = 0; i < n; i++) for (let k = 1; k < R[0].length; k++) { const a = D[i - 1]?.[k], b = D[i]?.[k]; M[i][k] = a === undefined ? b : b === undefined ? a : a * b <= 0 ? 0 : 2 * a * b / (a + b); }
  return x => { let i = 0; while (i < n - 2 && x > R[i + 1][0]) i++; const t = Math.max(0, Math.min(1, (x - R[i][0]) / h[i])), u = 1 - t; return R[i].map((v, k) => k ? v * (1 + 2 * t) * u * u + R[i + 1][k] * (3 - 2 * t) * t * t + h[i] * t * u * (u * M[i][k] - t * M[i + 1][k]) : x); };
}
export function kit(lite) {
  const V = [], N = [], P = [], K = { lite };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  K.add = (geo, x, y, z, p) => { geo.translate(x, y, z); const g = geo.index ? geo.toNonIndexed() : geo; for (const v of g.attributes.position.array) V.push(v); for (const v of g.attributes.normal.array) N.push(v); for (let i = 0; i < g.attributes.normal.count; i++) P.push(p); };
  K.box = (x, y, z, l, w, h, p = 0, ry = 0) => { if (lite && p !== 3 && p !== 4 && p !== 31 && Math.max(l, w, h) < .8 && ![14, 15, 16].includes(p)) return; const g = new THREE.BoxGeometry(l, w, h); if (ry) g.rotateY(ry); K.add(g, x, y, z, p); };
  K.pair = (x, y, z, l, w, h, p = 0, ry = 0) => { K.box(x, y, z, l, w, h, p, ry); K.box(x, -y, z, l, w, h, p, ry); };
  K.face = (q, p, both) => { // flat four-cornered panel, counter-clockwise seen from outside; both adds its mirror image
    const n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))); for (const i of [0, 1, 2, 0, 2, 3]) { V.push(...q[i]); N.push(...n); P.push(p); } if (both) K.face(q.map(a => [a[0], -a[1], a[2]]).reverse(), p); };
  K.pane = (x0, x1, z0, z1, y0, y1, p, both = true) => K.face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z1], [x1, y1, z1]], p, both);
  // skin stretched over cross-sections. Each section is half an outline, from the bottom middle around to the top middle
  K.loft = (S, part, { caps, crease = 38 } = {}) => {
    const T = [], f = typeof part === 'function' ? part : () => part; caps ||= [0, 0].map(() => typeof part === 'function' ? 0 : part); const put = (a, b, c, p) => { const n = cross(sub(b, a), sub(c, a)); if (Math.hypot(...n) > 1e-7) T.push({ v: [a, b, c], n, u: unit(n), p }); };
    for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < S[i].o.length; j++) { const at = (s, q) => [s.x + (q[2] || 0), q[0], q[1]], A = at(S[i], S[i].o[j]), B = at(S[i], S[i].o[j + 1]), C = at(S[i + 1], S[i + 1].o[j + 1]), D = at(S[i + 1], S[i + 1].o[j]), p = f(i, j); if (p < 0) continue; put(A, B, C, p); put(A, C, D, p); const m = q => [q[0], -q[1], q[2]]; put(m(A), m(C), m(B), p); put(m(A), m(D), m(C), p); }
    [[S[0], -1, caps[0]], [S[S.length - 1], 1, caps[1]]].forEach(([s, d, p]) => { if (p < 0) return; const r = [...s.o.map(q => [s.x, ...q]), ...s.o.slice().reverse().map(q => [s.x, -q[0], q[1]])], c = [s.x, 0, (s.o[0][1] + s.o[s.o.length - 1][1]) / 2]; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], n = cross(sub(a, c), sub(b, c)); n[0] * d > 0 ? put(c, a, b, p) : put(c, b, a, p); } });
    const at = new Map(), key = v => v.map(q => Math.round(q * 500)).join(), cos = Math.cos(crease * Math.PI / 180); for (const t of T) for (const v of t.v) { const k = key(v); at.has(k) ? at.get(k).push(t) : at.set(k, [t]); }
    for (const t of T) for (const v of t.v) { const n = [0, 0, 0]; for (const o of at.get(key(v))) if (o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] > cos) { n[0] += o.n[0]; n[1] += o.n[1]; n[2] += o.n[2]; } V.push(...v); N.push(...unit(n)); P.push(t.p); }
  };
  K.tyre = (x, y, r, w, { arch = 0, side = Math.sign(y), spokes = 5, rim = 20 } = {}) => {
    if (lite) { K.add(new THREE.CylinderGeometry(r * 1.06, r * 1.06, w + .06, 9, 1, true), x, y, r, 2); const o = y + side * (w / 2 + .034); for (const [rr, d, p] of [[r * 1.06, 0, 2], [r * .66, .006, rim]]) K.add(new THREE.CircleGeometry(rr, 9).rotateX(side > 0 ? -Math.PI / 2 : Math.PI / 2), x, o + side * d, r, p); return; }
    // The outer wheel face below already closes the cylinder.
    K.add(new THREE.CylinderGeometry(r,r,w-.07,28,1,true),x,y,r,2);
    for (const k of [-1,1]) K.add(new THREE.CylinderGeometry(k>0?r*.93:r,k>0?r:r*.93,.035,28,1,true),x,y+k*(w/2-.0175),r,2);
    K.add(new THREE.CircleGeometry(r,12).rotateX(side>0?Math.PI/2:-Math.PI/2),x,y-side*w/2,r,2);
    const o = side * Math.max(Math.abs(y) + w/2 + .006, arch+.005), disc = (rr, d, p, n = 14) => K.add(new THREE.CircleGeometry(rr, n).rotateX(side > 0 ? -Math.PI / 2 : Math.PI / 2), x, o + side * d, r, p);
    if (arch) K.add(new THREE.CircleGeometry(r * 1.2, 14, side > 0 ? Math.PI : 0, Math.PI).rotateX(side > 0 ? -Math.PI / 2 : Math.PI / 2), x, arch * side, r * .9, 24);
    // On the close model the wheel face must clear the black arch, including
    // at grazing angles. A tapered pair of blades replaces each box spoke.
    disc(r*.935,.001,2,28);
    disc(r*.68,.004,rim,28);
    if (spokes) {
      disc(r*.57,.007,13,24);
      for (let i=0; i<spokes; i++) {
        const angle = i*2*Math.PI/spokes+.3, C=Math.cos(angle)*r, S=Math.sin(angle)*r;
        const at = (u,v) => [x+C*u-S*v, o+side*.011, r+S*u+C*v];
        for (const k of [-1,1]) {
          const q=[at(.12,0),at(.12,k*.076),at(.61,k*.166),at(.61,k*.081)];
          K.face(k===side?q:q.reverse(),rim);
        }
      }
      disc(r*.19,.014,rim,10);
      disc(r*.087,.016,13,8);
    }
  };
  // A narrow top band, state-color footer and seven strokes. Deliberately
  // no real registration numbers. Part of the existing close-up mesh.
  K.plate = (x,y,z) => {
    if (lite) return;
    const f=Math.sign(x);
    const stripe=(a,b,w,h,p)=> {
      const X=x+f*.011, Y=y+f*a;
      K.face([[X,Y-f*w/2,z+b-h/2],[X,Y+f*w/2,z+b-h/2],
              [X,Y+f*w/2,z+b+h/2],[X,Y-f*w/2,z+b+h/2]],p);
    };
    K.box(x,y,z,.014,.31,.155,30);
    stripe(0,.059,.122,.013,18);
    stripe(0,-.063,.298,.017,26);
    for(let j=-3;j<=3;j++) stripe(.038*j,-.002,j===0?.012:.022,j===0?.019:.069,18);
  };
  K.rod = (a, b, r, p, n = 5) => { if (lite) return; const s = new THREE.Vector3(...a), e = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, s.distanceTo(e), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.clone().sub(s).normalize())); K.add(g, ...s.lerp(e, .5).toArray(), p); };
  K.letters = (s, mid, z, h, y, p) => { const u = h / 7, W = s.length * 6 * u - u; for (const d of [1, -1]) { let x = mid + d * W / 2; for (const c of s) { if (FONT[c]) FONT[c].split(' ').forEach((row, r) => { for (let i = 0; i < 5; i++) if (row[i] === '1') { let k = i; while (row[k + 1] === '1') k++; const a = x - d * i * u, b = x - d * (k + 1) * u, t = z + h - r * u, q = d > 0 ? [[a, y, t - u], [b, y, t - u], [b, y, t], [a, y, t]] : [[a, -y, t - u], [b, -y, t - u], [b, -y, t], [a, -y, t]]; K.face(q, p); i = k; } }); x -= d * 6 * u; } } };
  K.tri = (a, b, c, n, p) => { V.push(...a, ...b, ...c); N.push(...n, ...n, ...n); P.push(p, p, p); };
  K.raw = (v, n, p, dy) => { for (let i = 0; i < v.length; i++) V.push(v[i] + (i % 3 === 1 ? dy : 0)); for (const q of n) N.push(q); for (const q of p) P.push(q); };
  K.done = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(P, 1)); return g; };
  return K;
}
// body: [x, share of full width, bottom, height of the shoulder line], tail to nose. cabin: [x, height above the shoulder, width share]
// The same car up close: rounded flanks, hood and corners, open wheel wells and a bowed windshield
const FLANK = curve([[0, .955], [.12, .984], [.3, .997], [.5, 1], [.66, 1], [.74, .993], [.84, .984], [.93, .968], [1, .95]]), CROWN = [[.935, -.006], [.895, .008], [.8, .018], [.5, .031], [0, .038]];
function bodywork(K, w, body, wheels, r) {
  const at = curve(body), R = r * 1.17, x0 = body[0][0], x1 = body[body.length - 1][0], X = new Set([x0, x1]);
  for (let i = 0; i + 1 < body.length; i++) { const n = Math.max(2, Math.ceil((body[i + 1][0] - body[i][0]) / .22)); for (let k = 0; k <= n; k++) { const x = body[i][0] + (body[i + 1][0] - body[i][0]) * k / n; if (!wheels.some(c => Math.abs(x - c) < R + .03)) X.add(x); } }
  for (const c of wheels) { X.add(c - R - .006); X.add(c + R + .006); for (let k = 0; k <= 14; k++) X.add(c - R * Math.cos(Math.PI * k / 14)); }
  const well = x => { let z = 0; for (const c of wheels) { const d = R * R - (x - c) ** 2; if (d > -1e-6) z = Math.max(z, r + Math.sqrt(Math.max(0, d))); } return z; };
  const side = (x, z) => { const [, k, a, b] = at(x); return w * k * FLANK(Math.max(0, Math.min(1, (z - a) / (b - a))))[1]; };
  K.loft([...X].sort((a, b) => a - b).map(x => { const [, k, a, b] = at(x), y = w * k, lo = Math.max(a, Math.min(well(x), b - .05)), p = t => { const z = Math.max(lo, a + (b - a) * t); return [side(x, z), z]; }; return { x, o: [[0, lo], [y * .8, lo], ...[0, .12, .3, .5, .66, .74, .84, .93].map(p), ...CROWN.map(([q, d]) => [y * q, b + d])] }; }), (i, j) => j < 2 ? 13 : 0, { crease: 40 });
  for (const c of wheels) K.box(c, 0, r + R * .46, R * 1.9, w * 1.5, R * 1.0, 24); // the works between the wheels, so nothing shows through
  // lamps follow the corner of the body around from the nose, or the tail, to the side
  const lamp = (front, z, h, inner, back, part) => { const e = front ? x1 : x0, d = front ? 1 : -1, P = []; for (let i = 0; i <= 6; i++) { const x = e - d * back * (1 - i / 6) ** 1.6; P.push([x + d * .006, side(x, z) + .007]); } P.push([e + d * .009, inner]); for (const s of [-1, 1]) for (let i = 0; i + 1 < P.length; i++) { const [a, y] = P[i], [b, v] = P[i + 1], hi = z + h / 2, lo = z - h / 2 * (.55 + .45 * i / 6), l2 = z - h / 2 * (.55 + .45 * Math.min(1, (i + 1) / 6)), q = [[a, s * y, lo], [b, s * v, l2], [b, s * v, hi], [a, s * y, hi]]; K.face(d * s > 0 ? q.reverse() : q, part); } };
  return { at, side, lamp };
}
function cabinwork(K, w, cabin, roof, belt, pillars, glass) {
  const at = curve(cabin), n = cabin.length - 1, S = [], from = [];
  for (let i = 0; i < n; i++) { const a = cabin[i], b = cabin[i + 1], slope = i === 0 || i === n - 1, m = Math.max(1, Math.ceil((b[0] - a[0]) / .2)); for (let k = i ? 1 : 0; k <= m; k++) { const t = k / m, x = a[0] + (b[0] - a[0]) * t, [, h, q] = slope ? a.map((v, j) => v + (b[j] - v) * t) : at(x), bow = i === 0 ? -(1 - t) * .05 : i === n - 1 ? t * .09 + .015 : 0; if (k) from.push(i); S.push({ x, h, k: q, bow }); } }
  const T = S.map(({ x, h, k, bow }) => { const y = w * k, b = belt(x) - .03, t = belt(x) + h, f = Math.min(1, h / roof); return { x, o: [[0, b, bow], [y, b], [y * .985, b + .05 * f], [y * (1 - .17 * f), t - .07 * f], [y * (1 - .20 * f), t - .034 * f], [y * (1 - .28 * f), t - .006 * f], [y * .58, t + .01 * f, bow * .5], [y * .32, t + .021 * f, bow * .87], [0, t + .026 * f, bow]] }; });
  K.loft(T, (i, j) => { const c = from[i], x = (cabin[c][0] + cabin[c + 1][0]) / 2, slope = c === 0 || c === n - 1; if (j === 2) return pillars.some(p => Math.abs(p - x) < .06) ? 0 : glass; if (j > 4) return slope ? glass : 0; return 0; }, { caps: [-1, -1], crease: 32 });
  const e = (i, k, u = 0) => { const a = T[i].o[2], b = T[i].o[3]; return [T[i].x, a[0] + (b[0] - a[0]) * (k + u) + .005, a[1] + (b[1] - a[1]) * (k + u)]; }, mix = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
  for (let i = 0; i + 1 < T.length; i++) { K.face([e(i + 1, 0), e(i, 0), e(i, .07), e(i + 1, .07)], 24, true); K.face([e(i + 1, .93), e(i, .93), e(i, 1), e(i + 1, 1)], 24, true); }
  for (const [i, j] of [[0, 1], [T.length - 1, T.length - 2]]) { const a = e(i, 0), c = e(i, 1), q = [a, mix(a, e(j, 0), .22), mix(c, e(j, 1), .22), c]; K.face(i ? q.reverse() : q, 24, true); }
}
function car(K, { W, body, cabin, roof, wheels, r, pillars = [], glass = 1, light, tail, rack }) {
  const near = !K.lite, w = W / 2, B = near ? bodywork(K, w, body, wheels, r) : null, belt = near ? x => B.at(Math.max(body[0][0], Math.min(body[body.length - 1][0], x)))[3] : x => { for (let i = 0; i + 1 < body.length; i++) if (x <= body[i + 1][0]) { const a = body[i], b = body[i + 1], t = (x - a[0]) / (b[0] - a[0]); return a[3] + (b[3] - a[3]) * Math.max(0, t); } return body[body.length - 1][3]; };
  if (!near) K.loft(body.map(([x, k, a, b]) => { const y = w * k, m = a + (b - a) * .55; return { x, o: [[0, a], [y * .82, a], [y * .965, a + .07], [y, m], [y * .985, b - .07], [y * .93, b - .01], [y * .6, b + .025], [0, b + .035]] }; }), (i, j) => j < 1 ? 13 : 0);
  const S = cabin.map(([x, h, k]) => { const y = w * k, b = belt(x) - .03, t = belt(x) + h, f = Math.min(1, h / roof); return { x, o: [[0, b], [y, b], [y * .985, b + .05 * f], [y * (1 - .17 * f), t - .07 * f], [y * (1 - .27 * f), t - .012 * f], [y * .4, t + .02 * f], [0, t + .025 * f]] }; });
  const n = S.length - 1; if (near) cabinwork(K, w, cabin, roof, belt, pillars, glass); else K.loft(S, (i, j) => { const x = (S[i].x + S[i + 1].x) / 2, slopes = i === 0 || i === n - 1; if (j === 2) return pillars.some(p => Math.abs(p - x) < .06) ? 0 : glass; if (j > 3) return slopes ? glass : 0; return 0; }, { caps: [-1, -1], crease: 30 });
  for (const x of wheels) for (const s of [-1, 1]) K.tyre(x, s * (w - .115), r, .22, { arch: near ? 0 : w + .004 });
  if (near && r > .36) for (const x of wheels) for (const s of [-1, 1]) K.add(new THREE.RingGeometry(r * 1.165, r * 1.165 + .035, 22, 1, s > 0 ? Math.PI : 0, Math.PI).rotateX(s > 0 ? -Math.PI / 2 : Math.PI / 2), x, s * (w + .003), r, 24); // black trim around a taller car's wheels
  if (near) { B.lamp(true, light, .11, w * .42, .34, 3); B.lamp(false, tail, .16, w * .5, .26, 4); }
  K.pair(-1.04,w*.995,belt(-1)-.16,.165,.027,.031,5);
  K.pair(0,w*.968,body[3][2]+.076,1.86,.038,.08,13);
  const f = body[body.length - 1], b = body[0], fx = f[0], bx = b[0];
  for (const s of [-1, 1]) { if (!near) K.box(fx - .115, s * w * .7, light, .24, .33, .085, 3); K.box(fx + .005, s * w * .5, f[2] + .1, .04, .3, .1, 24); if (near) K.add(new THREE.SphereGeometry(.5, 12, 8).scale(.125, .21, .15), cabin[n][0] - .42, s * (w + .07), belt(.6) + .1, 0); else { K.box(bx + .07, s * w * .76, tail, .2, .3, .15, 4); K.box(cabin[n][0] - .42, s * (w + .07), belt(.6) + .1, .13, .2, .14, 0); } for (const p of pillars) K.box(p - .02, s * w * .998, .66, .012, .012, .56, 2); K.box((pillars[0] ?? 0) + .22, s * (w * .992 + .012), belt(0) - .16, .17, .025, .03, 5); }
  if (!K.lite) {
    // Viewed from the sidewalk: mirror glass, rear reflectors, a trunk lip,
    // reverse lamps and a narrow chrome edge along the grille.
    const panel=(x,y,z,width,h,part) => {
      const d=Math.sign(x)*width/2;
      K.face([[x,y-d,z-h/2],[x,y+d,z-h/2],[x,y+d,z+h/2],[x,y-d,z+h/2]],part,y!==0);
    };
    panel(cabin[n][0]-.489,w+.07,belt(.6)+.1,.154,.092,5);
    panel(bx-.016,w*.62,tail-.03,.13,.045,25);
    panel(bx-.031,w*.55,b[2]+.026,.155,.032,4);
    panel(bx-.006,0,Math.min(b[3]-.026,tail+.068),w*.99,.026,5);
    panel(fx+.035,0,light+.035,W*.44,.018,5);
    for(const off of [-.042,0]) panel(fx+.032,0,light+off,W*.39,.012,13);
  }
  K.box(fx + .004, 0, light - .02, .05, W * .42, .12, 24); K.box(fx + .015, 0, f[2] + .09, .05, W * .5, .13, 24); K.plate(fx+.045,0,f[2]+.1); K.plate(bx-.012,0,tail-.06); K.box(bx + .02, 0, b[2] + .03, .09, W * .7, .1, 24); if (rack) K.pair(-.55, w * .66, rack, 1.9, .04, .05, 24);
}
const sedan = { W: 1.84, roof: .47, r: .335, light: .66, tail: .87, wheels: [-1.42, 1.42], pillars: [-.28], body: [[-2.4, .78, .4, .9], [-2.33, .9, .3, .99], [-2.05, .97, .24, 1.02], [-1, 1, .2, .97], [.8, 1, .2, .93], [1.35, .99, .2, .885], [1.95, .95, .22, .78], [2.24, .86, .27, .745], [2.36, .7, .34, .72]], cabin: [[-1.86, .02, .8], [-1.05, .455, .9], [-.31, .485, .91], [-.24, .485, .91], [.18, .47, .9], [1.1, .01, .84]] };
const suv = { W: 1.9, roof: .6, r: .37, light: .86, tail: 1.02, wheels: [-1.42, 1.44], pillars: [-.32, -1.28], rack: 1.735, body: [[-2.34, .84, .46, 1.1], [-2.28, .94, .36, 1.115], [-1.9, .99, .3, 1.12], [-1, 1, .27, 1.1], [.8, 1, .27, 1.07], [1.3, .99, .27, 1.05], [1.95, .96, .29, .97], [2.24, .89, .34, .95], [2.36, .74, .42, .92]], cabin: [[-2.26, .03, .86], [-1.86, .56, .9], [-1.31, .6, .91], [-1.24, .6, .91], [-.35, .62, .915], [-.28, .62, .915], [.3, .6, .91], [1.14, .02, .85]] };
export const DETAIL = ['car', 'suv', 'van', 'pickup', 'taxi', 'police', 'sweeper', 'plow'];
export function shape(type, lite) {
  const K = kit(lite);
  switch (type) {
    case 'car': car(K, sedan); break;
    case 'suv': car(K, suv); break;
    case 'taxi': car(K, suv); K.box(-.25, 0, 1.86, .2, .52, .15, 31); K.pair(.25, .953, .93, .62, .012, .1, 24); break;
    case 'police': car(K, { ...suv, rack: 0 }); K.pair(-.1, .952, .89, 3.4, .012, .15, 18); K.pair(0, .953, .69, 1.9, .012, .05, 18); for (const s of [-1, 1]) { K.box(-.38, s * .33, 1.83, .3, .6, .12, s < 0 ? 14 : 16); K.box(2.37, s * .3, .86, .03, .2, .07, s < 0 ? 16 : 14); K.box(-2.32, s * .3, 1.16, .03, .2, .07, s < 0 ? 14 : 16); } K.box(2.42, 0, .62, .1, .9, .4, 24); break;
    case 'sweeper': { // a Sanitation Department mechanical broom, after photographs: white cab and hopper, dark chassis, round gutter brooms ahead of the back wheels
      K.box(.15, 0, .78, 5.1, 2.1, .34, 24); K.box(1.55, 0, 1.75, 1.5, 2.3, 1.6, 0); K.box(1.55, 0, 2.58, 1.4, 2.2, .1, 25); K.box(2.315, 0, 2.02, .03, 2.02, .8, 1); K.pair(1.72, 1.155, 2.02, .95, .02, .74, 1); K.box(2.33, 0, 1.22, .05, 2.2, .5, 25); K.box(2.36, 0, .78, .2, 2.3, .3, 24);
      K.box(-.15, 0, 1.85, 1.85, 2.3, 1.75, 0); K.box(-1.02, 0, 2.86, 1.7, 2.1, .1, 5, .16); K.box(-1.75, 0, 1.55, 1.35, 2.05, 1.1, 24); K.box(-2.44, 0, 1.75, .05, 1.5, .8, 0); K.box(-2.47, 0, 1.75, .03, 1.2, .55, 24); K.box(-1.65, 0, .85, 1.7, 2.28, .5, 24); K.pair(-.1, 1.06, .97, 4.4, .03, .09, 4);
      K.add(new THREE.CylinderGeometry(.24, .24, .95, lite ? 7 : 12).rotateZ(Math.PI / 2), -1.35, .82, 2.35, 5); K.rod([-1.35, .82, 1.6], [-1.35, .82, 2.3], .09, 24); K.add(new THREE.CylinderGeometry(.1, .1, .16, 8).rotateX(Math.PI / 2), -.7, .5, 2.98, 19); K.box(-2.47, 0, 2.2, .05, 1.7, .16, 19);
      for (const s of [-1, 1]) { K.tyre(1.62, s * .98, .5, .3, { arch: 0, spokes: 0 }); K.tyre(-1.25, s * .96, .52, .32, { arch: 0, spokes: 0 }); K.add(new THREE.CylinderGeometry(.3, .62, .24, lite ? 9 : 16).rotateX(Math.PI / 2), .25, s * 1.02, .14, 13); K.rod([.25, s * 1.02, .26], [.25, s * .8, .75], .05, 24); K.box(2.45, s * .85, 1, .04, .26, .2, 3); K.box(-2.52, s * 1, 1.05, .04, .2, .14, 4); K.box(2.2, s * 1.32, 1.95, .1, .2, .42, 24); }
      K.add(new THREE.CylinderGeometry(.33, .33, 1.9, lite ? 8 : 14), -2.02, 0, .33, 13); if (!lite) { K.box(-2.5, 0, .62, .03, 2.1, .16, 25); for (let i = 0; i < 5; i++) K.box(-2.52, -.84 + i * .42, .62, .02, .16, .16, 24); K.pair(-.1, 1.156, 2.35, .95, .012, .1, 24); K.pair(-.25, 1.156, 1.9, .34, .012, .34, 28); } K.plate(-2.53, 0, .95); break;
    }
    case 'plow': { // a salt spreader with a plow on the front, after photographs: white cab, gray body heaped with salt, blue blade
      K.box(-.6, 0, .92, 7, 1.1, .32, 24); K.box(2.1, 0, 1.95, 1.7, 2.35, 1.9, 0); K.box(2.96, 0, 2.3, .03, 2.1, .95, 1); K.pair(2.3, 1.18, 2.3, .95, .02, .8, 1); K.box(2.98, 0, 1.4, .06, 2.2, .5, 24); K.box(2.1, 0, 2.95, .3, 1.7, .14, 19); K.box(3.05, 0, .85, .25, 2.35, .35, 24);
      const y0 = .62, y1 = 1.2; for (const s of [-1, 1]) K.face(s > 0 ? [[1.1, y0, 1.15], [-3.9, y0, 1.15], [-3.9, y1, 2.45], [1.1, y1, 2.45]] : [[-3.9, -y0, 1.15], [1.1, -y0, 1.15], [1.1, -y1, 2.45], [-3.9, -y1, 2.45]], 13); K.face([[1.1, -y0, 1.15], [1.1, y0, 1.15], [1.1, y1, 2.45], [1.1, -y1, 2.45]], 13); K.face([[-3.9, y0, 1.15], [-3.9, -y0, 1.15], [-3.9, -y1, 2.45], [-3.9, y1, 2.45]], 13); K.pair(-1.4, y1, 2.45, 5, .08, .08, 5);
      K.face([[1.1, -1.17, 2.4], [1.1, 0, 2.85], [-3.9, 0, 2.85], [-3.9, -1.17, 2.4]], 6); K.face([[1.1, 0, 2.85], [1.1, 1.17, 2.4], [-3.9, 1.17, 2.4], [-3.9, 0, 2.85]], 6); K.box(-4.1, 0, .95, .35, .8, .7, 24); K.add(new THREE.CylinderGeometry(.3, .3, .08, 10).rotateX(Math.PI / 2), -4.15, 0, .5, 5);
      for (const [x, d] of [[2.2, 1], [-1.9, 1.02], [-3.1, 1.02]]) for (const s of [-1, 1]) K.tyre(x, s * d, .52, .34, { arch: 0, spokes: 0 }); for (const s of [-1, 1]) { K.box(3.1, s * .9, 1.2, .05, .3, .22, 3); K.box(-3.93, s * .98, 2.15, .04, .22, .16, 4); K.box(2.95, s * 1.36, 2.2, .1, .2, .5, 24); K.rod([4.1, s * 1.3, 1.1], [4.1, s * 1.36, 1.9], .02, 19); K.rod([3.05, s * .5, .7], [3.85, s * .5, .5], .07, 24); }
      for (const [x0, z0, x1, z1] of [[4.12, .1, 3.92, .42], [3.92, .42, 3.92, .8], [3.92, .8, 4.16, 1.12]]) { K.face([[x0, -1.38, z0], [x0, 1.38, z0], [x1, 1.38, z1], [x1, -1.38, z1]], 26); K.face([[x0 - .03, 1.38, z0], [x0 - .03, -1.38, z0], [x1 - .03, -1.38, z1], [x1 - .03, 1.38, z1]], 24); } K.plate(-4.29, 0, 1.1); break;
    }
    case 'pickup': {
      const p = { ...suv, W: 1.98, wheels: [-1.75, 1.8], r: .4, light: .98, tail: 1.02, rack: 0, pillars: [-.05], body: [[-2.82, .95, .5, 1.12], [-2.74, .98, .42, 1.14], [-1, 1, .36, 1.14], [.9, 1, .36, 1.12], [1.5, .99, .36, 1.1], [2.35, .97, .38, 1.04], [2.7, .9, .44, 1.05], [2.8, .8, .5, 1.03]], cabin: [[-.95, .03, .92], [-.86, .6, .92], [-.08, .63, .92], [-.01, .63, .92], [.55, .6, .91], [1.35, .02, .87]] }; car(K, p); K.box(-1.88, 0, 1.166, 1.72, 1.66, .02, 24); K.pair(-1.88, .87, 1.2, 1.76, .1, .07, 0); K.box(-2.76, 0, 1.2, .08, 1.8, .07, 0); break;
    }
    case 'van': {
      const w = 1.02, o = (k, a, b, r = .16) => [[0, a], [w * k * .92, a], [w * k, a + .1], [w * k, (a + b) / 2], [w * k * .96, b - r], [w * k * .86, b - .03], [0, b + .02]];
      if (!lite) {
        const at = curve([[-2.96, .97, .5, 2.42], [-2.9, 1, .42, 2.5], [-1, 1, .35, 2.53], [1.0, 1, .34, 2.5], [1.42, .985, .34, 2.38], [2.18, .965, .34, 1.34], [2.5, .95, .36, 1.2], [2.72, .91, .38, 1.1], [2.86, .84, .43, .98], [2.91, .76, .48, .88]]), X = [-2.96, -2.93, -2.9, -2.4, -1, 0, .8]; for (let x = 1; x < 2.9; x += .1) X.push(x); X.push(2.88, 2.91);
        K.loft(X.map(x => { const [, k, a, b] = at(x), y = w * k, h = b - a; return { x, o: [[0, a], [y * .9, a], [y * .975, a + .05], [y, a + .2], [y, a + h * .5], [y * .985, b - h * .22], [y * .965, b - h * .1], [y * .93, b - h * .045], [y * .86, b - h * .015], [y * .7, b + .005], [0, b + .035]] }; }), (i, j) => j < 2 ? 13 : j > 6 && X[i] > 1.45 && X[i] < 2.05 ? 1 : 0, { crease: 40 });
        for (const s of [-1, 1]) K.add(new THREE.SphereGeometry(.5, 14, 8).scale(.34, .3, .19), 2.745, s * .8, .92, 3);
      } else K.loft([[-2.96, .97, .5, 2.42], [-2.9, 1, .42, 2.5], [1.0, 1, .34, 2.52], [1.42, .985, .34, 2.4], [2.18, .96, .34, 1.32], [2.72, .92, .38, 1.12], [2.9, .8, .46, .92]].map(([x, k, a, b]) => ({ x, o: o(k, a, b) })), (i, j) => j < 1 ? 13 : i === 3 && j > 3 ? 1 : 0);
      for (const x of [-1.9, 1.95]) for (const s of [-1, 1]) K.tyre(x, s * .9, .36, .24, { arch: w + .006, spokes: 0 }); K.face([[1.42, 1.03, 1.45], [.55, 1.03, 1.45], [.55, 1.03, 2.12], [1.02, 1.03, 2.12]], 1, true); K.pair(1.55, 1.1, 1.55, .12, .2, .3, 24); K.pair(-.6, 1.024, 1.2, .012, .012, 1.5, 2); K.pair(.46, 1.024, 1.3, .012, .012, 1.6, 2);
      for (const s of [-1, 1]) { if (lite) K.box(2.8, s * .74, .92, .2, .34, .22, 3); K.box(-2.97, s * .93, 1.35, .04, .12, .52, 4); K.box(-2.965, s * .42, 1.98, .015, .7, .56, 1); } K.box(2.9, 0, .8, .05, 1, .2, 24); K.box(-2.97, 0, 1.4, .02, .012, 1.8, 2); K.plate(2.93,0,.56); K.plate(-2.975,.3,.84); K.box(-2.98, 0, .5, .12, 1.9, .14, 24); break;
    }
    case 'bus': { // a standard 40-foot bus in the MTA's blue and gold
      const w = 1.295, H = 3.12, o = (k, a, b, f = 0) => [[0, a], [w * k, a], [w * k, 1.28], [w * k, 1.36], [w * k * .985, b - .42], [w * k * .93, b - .1], [w * k * .74, b], [0, b + .03]];
      K.loft([[-6.1, .96, .42, H - .1], [-6.04, 1, .36, H], [-5.2, 1, .34, H], [4.5, 1, .34, H], [5.55, 1, .34, H], [6.0, .975, .36, H - .05], [6.1, .93, .42, H - .22]].map(([x, k, a, b]) => ({ x, o: o(k, a, b) })), (i, j) => j < 1 ? 13 : j < 2 ? i < 1 ? 27 : i > 3 ? 27 : 26 : j < 3 ? 28 : j === 3 && i > 0 && i < 4 ? 24 : j > 4 ? 25 : 26, { caps: [26, 26] });
      const front = 6.115; K.box(front, 0, 1.98, .03, 2.2, 1.36, 1); K.box(front, 0, 2.84, .03, 1.9, .3, 24); K.box(front + .012, 0, 2.84, .02, 1.75, .25, 21); K.box(front, 0, .98, .03, 2.3, .5, 26); K.box(front + .01, 0, .74, .04, 2.36, .12, 27); K.box(front + .04, 0, .5, .16, 2.4, .26, 24); for (const s of [-1, 1]) { K.box(front + .02, s * .95, .96, .04, .34, .2, 3); K.box(-6.11, s * 1.08, 1.1, .03, .16, .5, 4); K.box(-6.11, s * 1.1, 2.75, .03, .14, .14, 4); K.rod([6.0, s * 1.2, 2.7], [6.35, s * 1.45, 2.45], .03, 24); K.box(6.33, s * 1.47, 2.2, .1, .2, .42, 24); }
      for (let i = 0; i < 7; i++) K.pane(-4.9 + i * 1.32, -3.7 + i * 1.32, 1.42, 2.58, w + .006, w * .985 + .006, 23); // windows
      for (const [a, b] of [[4.62, 5.72], [-.35, .95]]) { K.face([[b, -w - .012, .42], [b, -w - .004, 2.72], [a, -w - .004, 2.72], [a, -w - .012, .42]], 24); for (const x of [a + .06, (a + b) / 2 + .03]) K.face([[x + .46, -w - .02, .62], [x + .46, -w - .012, 2.6], [x, -w - .012, 2.6], [x, -w - .02, .62]], 23); } // doors, curb side
      K.pane(4.6, 5.75, 1.42, 2.58, w + .008, w * .985 + .008, 23, false); K.face([[3.9, -w - .008, 2.62], [3.9, -w * .985 - .008, 2.86], [2.2, -w * .985 - .008, 2.86], [2.2, -w - .008, 2.62]], 21);
      for (const x of [-2.95, 3.72]) for (const s of [-1, 1]) K.tyre(x, s * (w - .15), .48, .28, { arch: w + .008, spokes: 0 }); K.box(-3.6, 0, H + .15, 3.4, 1.7, .26, 25); K.box(1.6, 0, H + .1, 1.6, 1.5, .16, 25); K.box(-6.115, 0, 2.35, .03, 1.5, .7, 24); K.box(-6.12, 0, 1.05, .03, 1.5, .6, 24); K.box(-6.13, 0, .5, .12, 2.4, .22, 24); K.box(-6.12, 0, 2.86, .03, 1.02, .28, 24); K.box(-6.135, 0, 2.86, .02, .92, .23, 21); break;
    }
    case 'r142': case 'r142+': case 'r62': case 'r62+': case 'r160': case 'r160+': case 'r211': case 'r211+': case 'r68': case 'r68+': {
      // Subway cars. The numbered lines' cars are shorter and narrower. A plus sign is the car at either end of a train, with its cab facing +x. Fronts follow photographs of each type
      const lead = type.endsWith('+'), k = type.slice(0, 4).replace('+', ''), A = k === 'r142' || k === 'r62', L = A ? 15.65 : k === 'r68' ? 22.9 : 18.44, w = (A ? 2.67 : 3.05) / 2, H = 3.62, h = L / 2 - .12, old = k === 'r62' || k === 'r68';
      const roof = [[w, 2.0], [w * .985, H - .52], [w * .9, H - .22], [w * .62, H - .04], [0, H]], o = q => [[0, 1], [w * q, 1], [w * q, 1.18], ...roof.map(([y, z]) => [y * q, z])];
      K.loft([[-h, .97], [-h + .15, 1], [h - .22, 1], [h, .95]].map(([x, q]) => ({ x, o: o(q) })), (i, j) => j < 1 ? 13 : j > 4 ? 5 : 22, { caps: [13, lead ? 22 : 13] });
      const doors = A ? [-5.2, 0, 5.2] : k === 'r68' ? [-8.6, -2.9, 2.9, 8.6] : [-6.75, -2.25, 2.25, 6.75], Y = d => [w + d, w * .99 + d], pane = (a, b, c, e, d, m) => K.pane(a, b, c, e, ...Y(d), m);
      for (const x of doors) { pane(x - .68, x + .68, 1.03, 3.0, .012, 5); pane(x - .56, x - .08, 1.9, 2.8, .02, 23); pane(x + .08, x + .56, 1.9, 2.8, .02, 23); pane(x - .015, x + .015, 1.03, 3.0, .022, 24); }
      const sign = A ? 2.6 : 0; for (let i = 0; i + 1 < doors.length; i++) { const a = doors[i] + .95, b = doors[i + 1] - .95, n = b - a > 3 ? 3 : 2, q = (b - a) / n; for (let c = 0; c < n; c++) pane(a + c * q + .07, a + (c + 1) * q - .07, 1.9, 2.8, .01, 23); if (k === 'r142') pane(doors[i] + .7, doors[i + 1] - .7, 1.5, 1.62, .008, 32); }
      for (const s of [-1, 1]) { // the side sign, in the top of a window: the line, then where the train is going
        const x = s * sign, y = s * (w + .03), box = (a, b, m, d) => K.face(s > 0 ? [[b, y + s * d, 2.6], [a, y + s * d, 2.6], [a, y + s * d, 2.82], [b, y + s * d, 2.82]] : [[a, y + s * d, 2.6], [b, y + s * d, 2.6], [b, y + s * d, 2.82], [a, y + s * d, 2.82]], m); box(x - .62, x + .62, 24, 0); box(x + s * .47 - .11, x + s * .47 + .11, (old || k === 'r211' ? 47 : 45) + (A ? 1 : 0), .01); if (!old) { const a = x - s * .56, b = x + s * .3; box(Math.min(a, b), Math.max(a, b), 21, .008); } }
      for (const e of [-h + .1, h - .1]) if (!lead || e < 0) K.box(e, 0, 2, .3, .8, 1.95, 13);
      for (const d of [-1, 1]) { K.box(d * (L / 2 - 2.6), 0, .45, 2.9, 1.9, .4, 13); for (const x of [-1, 1]) for (const s of [-1, 1]) K.add(new THREE.CylinderGeometry(.43, .43, .12, 12), d * (L / 2 - 2.6) + x, s * .76, .43, 5); }
      K.box(0, 0, .72, L - 7.5, 2.2, .5, 13); for (const x of [-L / 4, L / 4]) K.box(x, 0, H + .03, 3, 1.5, .16, 5);
      if (lead) {
        const plate = (x, P, m) => { for (let i = 0; i + 1 < P.length; i++) { const [a, z] = P[i], [b, t] = P[i + 1]; K.face([[x, -a, z], [x, a, z], [x, b, t], [x, -b, t]], m); } }, panel = (x, y, z, a, b, m) => K.face([[x, y - a, z - b], [x, y + a, z - b], [x, y + a, z + b], [x, y - a, z + b]], m), lamp = (y, z, r, m) => { K.add(new THREE.CircleGeometry(r * 1.3, 16).rotateY(Math.PI / 2), f + .035, y, z, 24); K.add(new THREE.CircleGeometry(r, 16).rotateY(Math.PI / 2), f + .045, y, z, m); };
        const f = h + .01, top = (z, q, v = 0) => { const R = roof.map(([y, t]) => [y * q, t - v]), i = R.findIndex(r => r[1] > z), a = i ? R[i - 1] : R[0], b = R[i], u = i ? (z - a[1]) / (b[1] - a[1]) : 0; return [[a[0] + (b[0] - a[0]) * u, z], ...R.slice(i)]; };
        if (k === 'r142') { plate(f, top(1.98, .945, .02), 24); for (const s of [-1, 1]) { panel(f + .01, s * .87, 2.42, .33, .4, 5); panel(f + .02, s * .87, 2.42, .29, .36, 23); panel(f + .02, s * .92, 1.6, .3, .34, 32); lamp(s * .92, 1.76, .1, 4); lamp(s * .92, 1.46, .1, 3); } panel(f + .012, 0, 3.24, .27, .23, 13); panel(f + .02, 0, 3.24, .2, .2, 40); }
        else if (k === 'r160') { plate(f, [[w * .62, 1.22], [w * .9, 1.42], [w * .93, 2], ...top(2, .945, .02)], 24); panel(f + .01, -.98, 2.32, .38, .46, 13); panel(f + .02, -.98, 2.32, .34, .42, 23); K.add(new THREE.CircleGeometry(.17, 20).rotateY(Math.PI / 2), f + .02, 1.0, 2.3, 5); panel(f + .02, 1.0, 2.68, .2, .12, 25); for (const s of [-1, 1]) { lamp(s * 1.12, 1.55, .1, 4); lamp(s * .82, 1.52, .1, 3); } panel(f + .02, .24, 3.25, .2, .2, 41); }
        else if (k === 'r211') { plate(f, [[w * .55, 1.12], [w * .88, 1.3], [w * .92, 2], ...top(2, .93, .06)], 16); for (const s of [-1, 1]) { panel(f + .01, s * .98, 2.42, .37, .5, 24); const q = [[s * .8, 1.42], [s * .93, 1.36], [s * 1.3, 1.78], [s * 1.2, 1.86]].map(([y, z]) => [f + .03, y, z]); K.face(s > 0 ? q : q.reverse(), 3); const r = [[s * .74, 1.36], [s * .8, 1.28], [s * 1.0, 1.36], [s * .93, 1.33]].map(([y, z]) => [f + .03, y, z]); K.face(s > 0 ? r : r.reverse(), 4); K.pane(h - 1.7, h - .24, 1.04, 1.86, ...Y(.009), 16); K.pane(h - 1.95, h - 1.75, 1.04, 2.98, ...Y(.009), 27); } panel(f + .02, .98, 2.46, .27, .27, 44); panel(f + .02, 0, 3.26, .3, .09, 21); }
        else { const y = A ? .9 : 1.04; for (const s of [-1, 1]) { panel(f + .01, s * y, 2.42, A ? .33 : .36, .45, 5); panel(f + .02, s * y, 2.42, A ? .29 : .32, .41, s > 0 ? 24 : 23); lamp(s * (y - .16), 1.74, .095, 4); lamp(s * (y - .16), 1.46, .095, 3); } panel(f + .03, y, 2.44, A ? .28 : .3, A ? .28 : .3, A ? 42 : 43); }
        { const m = k === 'r211' ? 16 : 22; K.box(f + .01, 0, 1.99, .06, .86, 1.96, m); panel(f + .05, 0, 2.42, .25, .38, 24); panel(f + .055, 0, 2.42, .22, .35, 23); K.box(f + .02, 0, 1.02, .24, w * 1.8, .1, 13); if (k !== 'r211') for (const z of [1.45, 1.7, 1.95]) { K.rod([f + .08, -.42, z + .14], [f + .12, 0, z - .06], .014, 13, 4); K.rod([f + .12, 0, z - .06], [f + .08, .42, z + .14], .014, 13, 4); } }
      } break;
    }
    case 'emu': case 'emu+': case 'amt': case 'amt+': case 'air': case 'air+': {
      // Railroad cars. emu: the 85-foot electric cars of the Long Island Rail Road and Metro-North. amt: Amtrak's long-distance coaches, with an electric locomotive at the + end. air: AirTrain JFK
      const lead = type.endsWith('+'), k = type.slice(0, 3), a = k === 'air', eng = k === 'amt' && lead, L = a ? 17.6 : 25.9, w = (a ? 3.2 : 3.2) / 2, H = a ? 3.6 : eng ? 3.85 : 3.95, z0 = a ? .75 : 1.0, h = L / 2 - .18, nose = eng ? 1.5 : a ? 1.0 : .5;
      const o = (q, d = 0) => [[0, z0], [w * .97 * q, z0], [w * q, z0 + .5], [w * q, 1.9], [w * (k === 'amt' && !eng ? .97 : .99) * q, H - .85 - d * .3], [w * .9 * q, H - .33 - d * .6], [w * .6 * q, H - .07 - d], [0, H - d]];
      const S = [[-h, lead && !eng ? 1 : .96, 0], [-h + .15, 1, 0], [h - nose, 1, 0], [h, lead ? eng ? .84 : a ? .8 : .93 : .96, lead ? eng ? .9 : a ? .7 : .12 : 0]]; if (eng) S.splice(0, 2, [-h, .84, .9], [-h + nose, 1, 0]);
      K.loft(S.map(([x, q, d]) => ({ x, o: o(q, d) })), (i, j) => j < 1 ? 13 : j > 4 ? a ? 25 : 5 : a ? j === 3 ? 24 : 25 : eng ? j < 2 ? 0 : 20 : 22, { caps: [lead && !eng ? 13 : eng ? 20 : 13, lead ? eng ? 20 : a ? 24 : 24 : 13] });
      const pane = (x0, x1, a0, b0, d, m) => K.pane(x0, x1, a0, b0, w + d, w * .992 + d, m), f = h + .012, panel = (x, y, z, p, q, m, t = 0) => K.face([[x + t, y - p, z - q], [x + t, y + p, z - q], [x - t, y + p, z + q], [x - t, y - p, z + q]], m), lamp = (y, z, r, m) => { K.add(new THREE.CircleGeometry(r * 1.3, 14).rotateY(Math.PI / 2), f + .02, y, z, 13); K.add(new THREE.CircleGeometry(r, 14).rotateY(Math.PI / 2), f + .03, y, z, m); };
      if (k === 'emu') {
        for (const x of [-6.6, 6.6]) { pane(x - .72, x + .72, 1.25, 3.2, .012, 5); pane(x - .58, x - .1, 1.95, 2.95, .02, 23); pane(x + .1, x + .58, 1.95, 2.95, .02, 23); pane(x - .015, x + .015, 1.25, 3.2, .022, 24); }
        for (const [p, q, n] of [[-12.2, -7.6, 3], [-5.6, 5.6, 7], [7.6, lead ? 10.6 : 12.2, lead ? 2 : 3]]) for (let i = 0; i < n; i++) { const u = (q - p) / n; pane(p + i * u + .14, p + (i + 1) * u - .14, 2.0, 2.9, .01, 23); } pane(-h + .3, h - .6, 1.42, 1.56, .008, 0);
        if (lead) { pane(11.4, 12.1, 2.0, 2.85, .012, 23); for (const s of [-1, 1]) { panel(f, s * .93, 2.55, .42, .5, 23); lamp(s * 1.1, 1.62, .11, 3); lamp(s * .8, 1.62, .09, 4); } panel(f, 0, 2.1, .4, 1.0, 22); panel(f + .01, 0, 2.6, .24, .4, 23); panel(f, 0, 3.42, .62, .13, 21); panel(f, 0, 1.36, 1.4, .09, 0); K.box(h + .1, 0, .75, .5, 1.6, .35, 13); }
      } else if (k === 'amt' && !eng) { for (let i = 0; i < 11; i++) pane(-9.6 + i * 1.75, -8.3 + i * 1.75, 2.05, 2.75, .01, 23); pane(-h + .2, h - .2, 1.72, 1.92, .006, 16); pane(-h + .2, h - .2, 1.62, 1.7, .006, 14); for (const x of [-11.6, 11.6]) { pane(x - .42, x + .42, 1.2, 3.2, .012, 5); pane(x - .2, x + .2, 2.1, 2.8, .02, 23); } }
      else if (eng) { for (const d of [-1, 1]) { const x = d * (h + .015), p = [[x, -1.08, 2.18], [x, 1.08, 2.18], [x, 1.0, 2.82], [x, -1.0, 2.82]]; K.face(d > 0 ? p : p.slice().reverse(), 23); K.box(x, 0, 2.5, .03, .05, .64, 20); K.pane(d > 0 ? h - 2.7 : -h + 1.7, d > 0 ? h - 1.7 : -h + 2.7, 2.15, 2.85, w + .012, w * .99 + .012, 23); } for (const s of [-1, 1]) { lamp(s * .85, 1.95, .13, 3); lamp(s * .55, 1.95, .1, 4); } panel(f, 0, 1.5, 1.2, .2, 16); pane(-h + 1.8, h - 1.8, 1.55, 2.0, .01, 16); pane(-h + 1.8, h - 1.8, 1.42, 1.52, .01, 14); for (let i = 0; i < 5; i++) pane(-6 + i * 2.6, -4.4 + i * 2.6, 2.35, 2.95, .008, 13); K.box(0, 0, H + .1, 13, 1.7, .3, 5); K.rod([-5.4, 0, H + .3], [-3.9, 0, H + 1.05], .05, 13); K.rod([-3.9, 0, H + 1.05], [-5.2, 0, H + 1.7], .04, 13); K.box(-5.2, 0, H + 1.72, .35, 1.7, .05, 13); }
      else { for (const x of [-4.4, 4.4]) { pane(x - .85, x + .85, 1.0, 3.02, .012, 28); pane(x - .74, x - .06, 1.6, 2.85, .02, 23); pane(x + .06, x + .74, 1.6, 2.85, .02, 23); } for (const [p, q, n] of [[-8, -5.6, 1], [-3.2, 3.2, 3], [5.6, 7.7, 1]]) for (let i = 0; i < n; i++) { const u = (q - p) / n; pane(p + i * u + .06, p + (i + 1) * u - .06, 1.75, 2.8, .01, 23); } pane(-h + .2, h - 1.1, 1.18, 1.42, .008, 18); if (lead) { panel(f - .1, 0, 2.2, 1.05, .55, 23, .1); for (const s of [-1, 1]) { lamp(s * .95, 1.35, .1, 3); lamp(s * .7, 1.35, .08, 4); } } }
      for (const d of [-1, 1]) { const x0 = d * (L / 2 - (a ? 3 : 4)); K.box(x0, 0, .5, a ? 2.4 : 3.2, 2, .42, 13); for (const x of [-1, 1]) for (const s of [-1, 1]) K.add(new THREE.CylinderGeometry(.44, .44, .12, 12), x0 + x * (a ? .8 : 1.2), s * .76, .44, 5); } K.box(0, 0, .78, L - 11, 2.3, .5, 13); if (k === 'emu') for (const x of [-7, 7]) K.box(x, 0, H + .08, 4.2, 1.7, .22, 5);
      for (const e of [-h - .05, h + .05]) if (!lead || (!eng && e < 0)) K.box(e, 0, 2, .3, .85, 2, 13); break;
    }
    case 'tram': { // a cabin of the Roosevelt Island tram. z = 0 is the height of its cables
      const T = -10.6, Hh = 3.1; K.loft([[-3.6, .86], [-3.3, 1], [3.3, 1], [3.6, .86]].map(([x, q]) => ({ x, o: [[0, T], [1.72 * q, T], [1.95 * q, T + .35], [1.98 * q, T + 1.05], [1.98 * q, T + 2.62], [1.86 * q, T + Hh - .12], [0, T + Hh]] })), (i, j) => j === 3 ? 23 : j > 4 ? 25 : j < 1 ? 13 : 32, { caps: [32, 32] });
      for (const s of [-1, 1]) { K.face([[s * 3.62, -1.4 * s, T + 1.05], [s * 3.62, 1.4 * s, T + 1.05], [s * 3.62, 1.4 * s, T + 2.6], [s * 3.62, -1.4 * s, T + 2.6]], 23); for (const x of [-2.2, 0, 2.2]) K.box(x, s * 1.99, T + 1.85, .1, .03, 1.6, 32); K.rod([s * 1.1, 0, T + Hh], [s * .5, 0, -1.1], .11, 25, 6); K.box(0, s * 2.3, -.12, 5.2, .22, .5, 13); for (const x of [-2, -1, 1, 2]) K.add(new THREE.CylinderGeometry(.24, .24, .14, 10), x, s * 2.3, .02, 5); K.box(3.55, s * 1.2, T + .7, .12, .3, .14, 3); } K.box(0, 0, -1.0, 1.5, 4.7, .3, 25); K.box(0, 0, -.5, .5, 4.6, .8, 13); K.box(0, 0, T + Hh + .12, 1.8, 1.6, .22, 5); break;
    }
    case 'sif': { // Staten Island Ferry: about 320 feet long and 70 wide, the same at both ends
      const plan = [[-48.6, .2], [-47.4, .42], [-44.5, .62], [-40, .8], [-33, .95], [-26, 1], [26, 1], [33, .95], [40, .8], [44.5, .62], [47.4, .42], [48.6, .2]], hull = (k, a, b, y, y0 = y) => plan.map(([x, q]) => ({ x: x * k, o: [[0, a], [y0 * q, a], [y * q, a + (b - a) * .3], [y * q, b], [0, b]] }));
      K.loft(hull(1, -1, 1, 9.9, 8.8), 13); K.loft(hull(1, 1, 4.6, 10.6, 9.9), 19); K.loft(hull(1.004, 4.3, 4.75, 10.75), 24); K.loft(hull(.93, 4.6, 8.7, 10.2), 19); K.loft(hull(.945, 8.6, 8.95, 10.6), 25); K.loft(hull(.86, 8.9, 12.9, 9.9), 19); K.loft(hull(.885, 12.85, 13.15, 10.3), 25); K.loft(hull(.56, 13.1, 16.1, 7), 19); K.loft(hull(.58, 16.05, 16.3, 7.3), 25);
      for (let i = 0; i < 22; i++) { const x = -23.6 + i * 2.15; K.pane(x, x + 1.55, 5.9, 7.6, 10.22, 10.22, 23); } for (let i = 0; i < 20; i++) { const x = -21.4 + i * 2.15; K.pane(x, x + 1.6, 9.7, 11.2, 9.92, 9.92, 23); } for (let i = 0; i < 12; i++) { const x = -12.8 + i * 2.15; K.pane(x, x + 1.55, 14, 15.4, 7.02, 7.02, 23); }
      const slant = (k, y, z0, z1) => { for (const d of [-1, 1]) for (const [a, b] of [[6, 7], [7, 8], [8, 9]]) { const p = plan[a], q = plan[b], n = 3; for (let i = 0; i < n; i++) { const t0 = (i + .16) / n, t1 = (i + .84) / n, m = t => [d * (p[0] + (q[0] - p[0]) * t) * k, (p[1] + (q[1] - p[1]) * t) * y + .06], A = m(t0), B = m(t1); K.face(d > 0 ? [[B[0], B[1], z0], [A[0], A[1], z0], [A[0], A[1], z1], [B[0], B[1], z1]] : [[A[0], A[1], z0], [B[0], B[1], z0], [B[0], B[1], z1], [A[0], A[1], z1]], 23, true); } } }; slant(.93, 10.2, 5.9, 7.6); slant(.86, 9.9, 9.7, 11.2);
      K.letters('STATEN ISLAND FERRY', 0, 11.35, 1.35, 9.95, 18); for (const d of [-1, 1]) { K.box(d * 45.4, 0, 6.6, .3, 7, 3, 24); K.loft([[-3.4, .82], [-2.6, 1], [2.2, 1], [3.6, .7]].map(([x, q]) => ({ x: d * 33 + d * x, o: [[0, 13.1], [4.6 * q, 13.1], [4.6 * q, 14.6], [4.9 * q, 16.2], [4.7 * q, 16.5], [0, 16.6]] })).sort((a, b) => a.x - b.x), (i, j) => j === 2 ? 23 : 25, { caps: d > 0 ? [25, 23] : [23, 25] }); K.rod([d * 32, 0, 16.5], [d * 32, 0, 21.5], .12, 5); K.box(d * 32, 0, 18.6, .3, 2.6, .25, 25); for (const s of [-1, 1]) K.box(d * 17, s * 8.9, 14.1, 6.5, 1.7, 1.7, 17); }
      for (const s of [-1, 1]) { K.box(0, s * 3.4, 18.4, 5.4, 2.3, 4.3, 19); K.box(0, s * 3.4, 20.9, 5.5, 2.4, .9, 24); K.rod([-24, s * 9.9, 14.2], [24, s * 9.9, 14.2], .05, 25, 4); K.rod([-24, s * 9.9, 13.7], [24, s * 9.9, 13.7], .04, 25, 4); } K.box(8.5, 0, 17, 4, 6, 1.4, 5); K.box(-8.5, 0, 17, 4, 6, 1.4, 5); break;
    }
    case 'nycf': { // NYC Ferry: an 85-foot catamaran, 26 feet wide
      for (const s of [-1, 1]) { const S = [[-12.9, .9, -.5, 1.9], [-8, 1, -.7, 1.9], [4, 1, -.7, 2.0], [9, .74, -.6, 2.35], [12, .34, -.2, 2.75], [13, .06, .5, 2.95]]; const T = kit(); T.loft(S.map(([x, k, a, b]) => ({ x, o: [[0, a], [.6 * k, a + .1], [1.12 * k, .75], [1.12 * k, 1.05], [1.15 * k, b], [0, b]] })), (i, j) => j < 2 ? 18 : j === 2 ? 28 : 25, { caps: [25, 25] }); const g = T.done(), p = g.attributes.position, n = g.attributes.normal, q = g.attributes.part; K.raw(p.array, n.array, q.array, s * 2.85); }
      const o = (w, a, b, r = .25) => [[0, a], [w, a], [w, (a + b) / 2], [w * .985, b - r], [w * .94, b], [0, b + .05]];
      K.box(-.8, 0, 1.75, 23.6, 6.2, .5, 25); K.loft([[-12.4, 1], [6, 1], [10, .9], [11.6, .7]].map(([x, k]) => ({ x, o: [[0, 1.95], [3.95 * k, 1.95], [4 * k, 2.1], [3.95 * k, 2.2], [0, 2.2]] })), 29); K.loft([[-9.4, 1, 4.75], [6.4, 1, 4.75], [8.4, .92, 4.2], [9.6, .82, 2.7]].map(([x, k, b]) => ({ x, o: o(3.7 * k, 2.15, b) })), (i, j) => i === 2 && j > 2 ? 23 : 25, { caps: [25, 25] });
      for (let i = 0; i < 8; i++) K.pane(-8.9 + i * 1.88, -7.25 + i * 1.88, 3.02, 4.15, 3.72, 3.7, 23); K.letters('NYC FERRY', -6.3, 2.28, .62, 3.73, 29); K.box(-1.9, 0, 4.86, 19.4, 7.5, .12, 25); K.box(-1.9, 0, 4.79, 19.5, 7.56, .06, 29);
      K.loft([[2.6, 1, 7.05], [5.2, 1, 7.1], [6.5, .94, 7.0], [7.5, .86, 5.4]].map(([x, k, b]) => ({ x, o: o(2.15 * k, 4.9, b, .3) })), (i, j) => j === 2 && i < 2 || i === 2 && j > 1 ? 23 : 25, { caps: [25, 25] }); K.box(4.2, 0, 7.18, 4.4, 4.5, .12, 29);
      for (const s of [-1, 1]) { K.rod([-11.5, s * 3.65, 5.95], [2.4, s * 3.65, 5.95], .035, 5, 4); K.rod([-11.5, s * 3.65, 5.45], [2.4, s * 3.65, 5.45], .025, 5, 4); for (let i = 0; i < 9; i++) K.rod([-11.5 + i * 1.73, s * 3.65, 4.9], [-11.5 + i * 1.73, s * 3.65, 5.95], .03, 5, 4); K.rod([10, s * 2.4, 2.2], [12.6, s * .9, 3.6], .03, 5, 4); K.box(-12.2, s * 2.9, 2.7, .9, 1.3, .8, 5); K.box(-3.4, s * 3.9, 5.5, 1.1, .32, .6, 17); }
      K.rod([-11.5, -3.65, 5.95], [-11.5, 3.65, 5.95], .035, 5, 4); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) K.box(-10.4 + i * 1.9, s * 1.75, 5.3, .5, 2.5, .75, 29); K.rod([3.4, 0, 7.2], [3, 0, 9.6], .07, 25); K.box(3.2, 0, 8.6, .2, 1.8, .14, 25); break;
    }
  }
  return K.done();
}
