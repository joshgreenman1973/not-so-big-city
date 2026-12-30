// Midtown at the holidays. Two things: how much busier the sidewalks around Rockefeller Center get, and the tree.
// Fifth Avenue: the city counted up to 12,000 people an hour on a block's sidewalks on holiday weekdays and more than 23,000 on weekends.
// The walking model has about 4,600 and 1,330 there, so FIFTH is the ratio. The blocks by the tree are assumed to be as crowded.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT, HID } from './shaders.js';
const O = [23857, 29312], A = [.5283, .8491], FIFTH = [2.6, 17.2], TREE = [2.7, 12];
export function crowdAt(x, y) { // meters up Fifth Avenue from 48th Street, and across toward Sixth
  const dx = x - O[0], dy = y - O[1], u = dx * A[0] + dy * A[1], v = -dx * A[1] + dy * A[0];
  if (u > -12 && u < 692 && Math.abs(v) < 28) return FIFTH; return u > -85 && u < 315 && v > 0 && v < 322 ? TREE : null;
}
// Tree lighting to the last day of police screening. The build from morning to noon and the fall after 10 p.m. are assumed.
export function festive(month, date, seconds) { const h = seconds / 3600; if (!(month === 11 && date >= 2 || month === 0 && date <= 3)) return 0; const k = Math.min(1, Math.max(0, (h - 9) / 3)) * Math.min(1, Math.max(0, (24 - h) / 2)); return Math.round(k * 20) / 20; }
export const treeUp = (month, date) => month === 11 && date >= 2 || month === 0 && date <= 9;
export const SPOT = [23825.9, 29474.6, 20.5];
const TALL = 23.2, WIDE = 7.6; // 76 feet, 50 across
export function spruce({ R, U, cam }) {
  let scene, mat, mesh; const me = {};
  function build() {
    let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, P = [], N = [], K = [], tri = (a, b, c, n, k) => { P.push(...a, ...b, ...c); for (const q of n) N.push(...q); K.push(k, k, k); };
    const ring = (z, r, z1, r1, n, k) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, R, Z) => [Math.cos(t) * R, Math.sin(t) * R, Z], q = t => [Math.cos(t), Math.sin(t), 0]; tri(p(a, r, z), p(b, r, z), p(b, r1, z1), [q(a), q(b), q(b)], k); tri(p(a, r, z), p(b, r1, z1), p(a, r1, z1), [q(a), q(b), q(a)], k); } };
    ring(0, .42, 2, .4, 10, 1);
    // boughs in overlapping whorls, each one a drooping leaf-shaped blade
    for (let z = 1.5; z < TALL - 1.1; z += .42) { const f = 1 - (z - 1.5) / (TALL - 1.5), r = WIDE * Math.pow(f, .86) + .22, n = Math.max(7, Math.round(r * 5.2)), t0 = rnd() * 6.28; ring(z, r * .62, z + 1.3, r * .5, 14, 0);
      for (let i = 0; i < n; i++) { const a = t0 + (i + rnd() * .5) / n * 6.2832, L = r * (.84 + .24 * rnd()), w = .34 + .2 * f + .12 * rnd(), c = Math.cos(a), q = Math.sin(a), zi = z + 1.05 + .3 * rnd(), zo = z + .1 * rnd(), tip = [c * L, q * L, zo + .12], in_ = [c * r * .22, q * r * .22, zi], m = L * .68, zm = zi * .4 + zo * .6 - .06, a1 = [c * m - q * w, q * m + c * w, zm - .12], a2 = [c * m + q * w, q * m - c * w, zm - .12], mid = [c * m, q * m, zm + .1], nn = [c * .62, q * .62, .78], l = [nn[0] - q * .5, nn[1] + c * .5, .6], rr = [nn[0] + q * .5, nn[1] - c * .5, .6];
        tri(in_, a1, mid, [nn, l, nn], 0); tri(in_, mid, a2, [nn, nn, rr], 0); tri(a1, tip, mid, [l, nn, nn], 0); tri(mid, tip, a2, [nn, nn, rr], 0); } }
    for (let i = 0; i < 70; i++) { const z = 1 - 2 * (i + .5) / 70, a = i * 2.39996, h = Math.sqrt(1 - z * z), d = [Math.cos(a) * h, Math.sin(a) * h, z], e = Math.abs(d[2]) < .9 ? [0, 0, 1] : [1, 0, 0], u = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], l = Math.hypot(...u), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], at = (k, p, q) => [0, 1, 2].map(j => d[j] * k + u[j] / l * p + v[j] / l * q + (j === 2 ? TALL + .55 : 0)), L = 1.05 + .3 * rnd(), b = .11; for (let k = 0; k < 3; k++) { const t = k * 2.0944, t1 = t + 2.0944; tri(at(.12, Math.cos(t) * b, Math.sin(t) * b), at(.12, Math.cos(t1) * b, Math.sin(t1) * b), at(L, 0, 0), [d, d, d], 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1));
    const vs = COMMON + `
in vec3 position,normal; in float part; out vec3 vW,vN,vP; flat out float vK;
void main(){ vP=position; vK=part; vN=normal; vW=position+vec3(${(SPOT[0] - 24000).toFixed(1)},${(SPOT[1] - 24000).toFixed(1)},${SPOT[2]}); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, fs = COMMON + LIGHT + HID + `
uniform float uOn; in vec3 vW,vN,vP; flat in float vK; layout(location=0) out vec4 o;
float h1(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453); }
void main(){ if(hid()) discard; vec3 n=normalize(vN); if(vK<.5&&!gl_FrontFacing) n.z=abs(n.z); float r=length(vP.xy), full=${WIDE}*pow(max(0.,1.-(vP.z-1.5)/${(TALL - 1.5).toFixed(1)}),.86)+.22, deep=clamp(r/full,0.,1.);
  vec3 c=vK>1.5?vec3(.9,.92,.96):vK>.5?vec3(.27,.19,.13):vec3(.055,.15,.085)*(.55+.75*h1(floor(vP*7.)))*(.35+.75*deep); if(vK<.5) c=wx(c,vec3(0,0,1),.75*deep);
  vec3 L=lit(c,n,vW,vK>1.5?1.:shadow(vW,n));
  // 50,000 colored lights: one to a cell, and their average glow once they are too small to see
  if(vK<.5){ vec3 q=vP*3.4,i=floor(q),f=fract(q)-.5; float a=h1(i),px=max(length(dFdx(q)),length(dFdy(q))),keep=step(.45,a),sz=.2+.5*px,d=length(f-(vec3(h1(i+3.),h1(i+7.),h1(i+13.))-.5)*.5),dot_=keep*smoothstep(sz,sz*.45,d); float t=h1(i+21.); vec3 w=t<.22?vec3(1.,.10,.06):t<.42?vec3(.08,.35,1.):t<.62?vec3(.06,.85,.2):t<.82?vec3(1.,.55,.06):vec3(1.,.9,.7); float far_=smoothstep(.35,1.1,px);
    vec3 glow=mix(vec3(.95,.42,.12),w,.45)*(.10+.34*uNight)*(.5+a); L+=uOn*(w*w*dot_*(.8+.9*uNight)*(1.-far_)+glow*mix(.13*uNight,1.,far_))*(.35+.65*deep); }
  if(vK>1.5) L+=uOn*vec3(1.,.97,.9)*(.2+1.7*uNight);
  o=finish(L,vW); }`;
    mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...U, uD: { value: null }, uNF: { value: null }, uOn: { value: 0 } }, side: THREE.DoubleSide }); mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; scene = new THREE.Scene(); scene.add(mesh);
  }
  me.draw = (hour, depth, nf) => { const d = Math.hypot(cam.position.x + 24000 - SPOT[0], cam.position.y + 24000 - SPOT[1], cam.position.z); if (d > 6000) return; if (!mesh) build(); mat.uniforms.uOn.value = hour >= 5 ? 1 : 0; mat.uniforms.uD.value = depth; mat.uniforms.uNF.value = nf; R.render(scene, cam); };
  return me;
}
