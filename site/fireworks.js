// Fireworks: New Year's Eve at midnight, where the Fire Department permitted them for Dec. 31, 2026, and the Macy's show on July 4, from the Coast Guard's chart for 2026.
// The places are real unless marked; the shells, their timing and how long the New Year's shows last are made up.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, HID } from './shaders.js';
// x and y in the model's meters, how high the shells go, and how big they open
export const SHOWS = [
  { month: 0, date: 1, from: 0, lasts: 20, sites: [
    ['Cherry Hill, Central Park', 24276, 31227, 150, 46],
    ['Grand Army Plaza, Brooklyn', 24584, 20011, 130, 40],
    ['Off Liberty Island', 18683, 21532, 170, 54]] },
  { month: 6, date: 4, from: 21 * 60 + 25, lasts: 25, sites: [
    ['East River barge', 21910, 23278, 230, 78], ['East River barge', 21700, 23060, 230, 78], ['East River barge', 21431, 22803, 230, 78], ['East River barge', 21121, 22706, 230, 78],
    ['Hudson River barge, spot estimated', 19952, 24786, 220, 72], ['Hudson River barge, spot estimated', 19926, 24153, 220, 72]],
    // gold falling from the Brooklyn Bridge, tower to tower
    falls: [22106, 23797, 22461, 23475, 38] }
];
const RISE = 1.3, LIFE = 4.6, DIRS = 84, LAG = 6, MAX = 170, CURTAIN = 14;
const COLORS = [[1, .16, .10], [1, .72, .25], [.25, .5, 1], [.22, 1, .38], [1, .95, .85], [.85, .3, 1], [1, .42, .08]];
const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export function fireworks({ R, U, cam, ground, poke }) {
  let scene, mesh, mat, A, B, C, open = null, T = 0, was = 0; const me = { on: false, shells: 0 };
  function build() {
    const P = []; for (let i = 0; i < DIRS; i++) { const z = 1 - 2 * (i + .5) / DIRS, a = i * 2.39996, h = Math.sqrt(1 - z * z); for (let k = 0; k < LAG; k++) P.push(Math.cos(a) * h, Math.sin(a) * h, z, k / LAG); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 4)); const at = (n, s) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; }; A = at('spot', 4); B = at('shell', 4); C = at('tint', 3);
    mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uD: { value: null }, uNF: { value: null }, uTall: { value: 800 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: COMMON + `
in vec4 position,spot,shell; in vec3 tint; uniform float uTall; out vec3 vC;
float h(float a){ return fract(sin(a*91.7+shell.y*47.3)*43758.5); }
void main(){
  float age=shell.x, lag=position.w, kind=shell.y, i=float(gl_VertexID/${LAG}); vec3 p=vec3(0.); float glow;
  if(kind>1.5){ float u=(i+h(i))/84.-.5, t=fract(age*.34+h(i+9.)+kind*.37)*3.2-lag*.5; p=vec3(tint.xy*(u+shell.w)/14.,-max(0.,t)*(4.+3.4*t)*.9); p.z=max(p.z,1.-spot.z); glow=step(0.,t)*(1.-smoothstep(1.4,2.7,t))*(1.-lag*.7)*shell.z*(.6+.4*step(.4,h(i+floor(age*11.)*.31))); vC=vec3(1.,.68,.24)*glow*1.1; }
  else   if(age<${RISE}){ float t=max(0.,age-lag*.16-h(i)*.12)/${RISE}; p.z=spot.w*(1.-(1.-t)*(1.-t)); p.xy=vec2(h(1.)-.5,h(2.)-.5)*spot.w*.18*t; glow=i<7.?.55*(1.-lag):0.; vC=vec3(1.,.72,.40)*glow; }
  else { bool willow=kind>.72, ring=kind<.16; float b=max(0.,age-${RISE}-lag*(willow?.55:.26)), end=willow?3.2:2.1; vec3 d=position.xyz; if(ring){ float a=i*.0748; d=vec3(cos(a),sin(a)*.5,sin(a)*.86); }
    p=vec3((h(1.)-.5)*spot.w*.18,(h(2.)-.5)*spot.w*.18,spot.w)+d*shell.z*(.86+.2*h(i+3.))*(1.-exp(-2.3*b))*(willow?1.15:1.); p.z-=(willow?5.2:3.4)*b*b*.5+.6*b;
    float twinkle=b>1.1&&kind>.4?.45+.55*step(.45,h(i+floor(age*14.)*.37)):1.; glow=(1.-smoothstep(end*.45,end,b))*(1.-lag*.86)*twinkle; vC=mix(willow?vec3(1.,.66,.24):tint,vec3(1.,.96,.88),exp(-5.*b)*.85)*glow*(1.+2.2*exp(-7.*b)); }
  vec4 q=projectionMatrix*viewMatrix*vec4(spot.xyz+p,1.); gl_Position=glow<.004?vec4(2.,2.,2.,1.):q; float px=1.5*projectionMatrix[1][1]*uTall*.5/max(q.w,1.); gl_PointSize=clamp(px,1.7,9.); vC*=mix(.55,1.5,smoothstep(.2,2.5,px));
}`, fragmentShader: COMMON + HID + `
in vec3 vC; layout(location=0) out vec4 o; void main(){ if(hid()) discard; float d=length(gl_PointCoord-.5)*2.; o=vec4(vC*(1.-smoothstep(.25,1.,d)),0.); }` });
    mesh = new THREE.Points(g, mat); mesh.frustumCulled = false; scene = new THREE.Scene(); scene.add(mesh);
  }
  // month from 0, the date, minutes past midnight, and whether the clock is moving
  me.draw = (month, date, min, moving, depth, nf) => {
    const show = SHOWS.find(q => q.month === month && q.date === date && min >= q.from && min < q.from + q.lasts); me.on = !!show; if (!show) { open = null; return; } if (!mesh) build();
    const now = performance.now() / 1000; if (open !== show) { open = show; T = (min - show.from) * 60; } else if (moving) T += Math.min(.1, now - was); was = now; let n = 0; const last = (min - show.from) > show.lasts - 1, z = show.z ||= [];
    show.sites.forEach(([, x, y, high, wide], s) => { const gap = last ? .24 : .62; for (let k = Math.floor(T / gap); k >= 0 && k * gap > T - LIFE - .5 && n < MAX - CURTAIN; k--) { const age = T - k * gap - rnd(k, s) * .5; if (age < 0 || age > LIFE) continue; const c = COLORS[Math.floor(rnd(k, s + 5) * COLORS.length)]; A.setXYZW(n, x - 24000, y - 24000, z[s] ??= ground(x, y) || 3, high * (.72 + .5 * rnd(k, s + 9))); B.setXYZW(n, age, rnd(k, s + 13), wide * (.7 + .6 * rnd(k, s + 17)), 0); C.setXYZ(n, ...c); n++; } });
    // the bridge pours for 40 seconds out of every 90, and all through the last minute
    if (show.falls) { const [x, y, a, b, h] = show.falls, t = T % 90, on = last ? 1 : Math.min(1, t / 3, Math.max(0, 40 - t) / 5); if (on > 0) for (let k = 0; k < CURTAIN; k++) { A.setXYZW(n, x - 24000, y - 24000, h, 0); B.setXYZW(n, T % 600, 2 + k, on, k + .5); C.setXYZ(n, a - x, b - y, 0); n++; } }
    me.shells = n; mesh.geometry.instanceCount = n; for (const q of [A, B, C]) q.needsUpdate = true; mat.uniforms.uD.value = depth; mat.uniforms.uNF.value = nf; mat.uniforms.uTall.value = R.domElement.height; if (n) R.render(scene, cam); if (moving) poke();
  };
  return me;
}
