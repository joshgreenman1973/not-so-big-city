// Billboards and advertising signs. bake/boards.py says where, how big and how high; the ads themselves are invented and drawn here. Digital ones change every few seconds.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT, HID } from './shaders.js';
const vs = COMMON + `
in vec3 position,normal; in vec4 pose,face; out vec3 vW,vN; out vec2 vP; flat out vec4 vF; flat out float vS;
void main(){
  vec2 t=vec2(cos(pose.w),sin(pose.w)); vec3 q=position;
#ifdef POST
  float dx=normal.x; vN=vec3(vec2(-t.y,t.x)*normal.x+t*normal.y,normal.z);
#else
  vN=vec3(t*normal.z+vec2(-t.y,t.x)*normal.x,normal.y);
#endif
  vW=pose.xyz+vec3(vec2(-t.y,t.x)*q.x*face.x+t*q.z,q.y*face.y); vP=vec2(q.x+.5,q.y); vF=vec4(face.xy,face.z,abs(normal.z)>.5?sign(normal.z):0.); vS=face.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`, fs = COMMON + LIGHT + HID + `
uniform highp sampler2DArray uAds; uniform float uBeat; in vec3 vW,vN; in vec2 vP; flat in vec4 vF; flat in float vS; layout(location=0) out vec4 o;
void main(){
  if(hid()) discard; vec3 n=normalize(vN); int k=int(vF.z+.5); bool dig=(k&2)>0,lamp=(k&4)>0,pole=(k&8)>0; vec3 c=vec3(.10,.105,.11); float self=0.;
  if(vS>0.&&(vF.w>0.||(pole&&vF.w<0.))){
    vec2 p=vP; if(vF.w<0.) p.x=1.-p.x; vec2 m=min(p,1.-p)*vF.xy;
    if(min(m.x,m.y)>.16){
      float set=vF.x/vF.y>1.45?0.:vF.x/vF.y>.7?1.:2., t=dig?uBeat/(7.+fract(vS*7.3)*5.)+vS*31.:vS*31., b=floor(t), w=smoothstep(0.,.09,fract(t)), h0=fract(sin(b*12.99+vS*78.2)*43758.5), h1=fract(sin((b-1.)*12.99+vS*78.2)*43758.5);
      float a=set*12.+floor(h0*12.), z=set*12.+floor(h1*12.); bool now_=!dig||(fract(vS*3.7)<.5?p.x:1.-p.y)<w; vec2 u=vec2(p.x,1.-p.y);
      if(dig&&now_){ float s=1.+.035*sin(uBeat*.7+vS*20.); u=(u-.5)/s*.965+.5; }
      c=texture(uAds,vec3(u,now_?a:z)).rgb; self=dig?mix(.34,1.35,uNight):lamp?.62*uNight:0.;
      if(!dig) c=mix(c,vec3(dot(c,vec3(.33))),.12)*.94;
    }
  }
  o=finish(lit(c,n,vW,shadow(vW,n))*(dig&&self>0.?.55:1.)+lin(c)*(.04+self),vW);
}`;
const R = '#e4301f', Y = '#ffc91c', B = '#1746c7', K = '#121314', W = '#fbf8f0', P = '#ff7fae', G = '#0d8a55', T = '#12a5a8', O = '#ff7a1a', V = '#5b2a86';
// twelve made-up ads, each drawn wide, square and tall
const ADS = [
  (g, w, h, q) => { q.fill(R); q.say('SOUP', .5, .5, .82, .62, W); },
  (g, w, h, q) => { q.fill(Y); q.disc(.5, .40, .30, K); q.disc(.5, .40, .12, Y); q.say('BAGEL. AGAIN.', .5, .86, .86, .15, K); },
  (g, w, h, q) => { q.fill(B); q.say('LOOK', .5, .33, .8, .36, W); q.say('UP', .5, .71, .8, .36, Y); },
  (g, w, h, q) => { q.fill(P); q.say('MOSTLY', .5, .22, .8, .2, K); q.say('DOGS', .5, .52, .88, .36, W); q.say('A NEW MUSICAL', .5, .86, .7, .1, K); },
  (g, w, h, q) => { q.fill(W); q.wave(R, .62, .1); q.wave(O, .76, .1); q.say('FIZZ', .5, .32, .8, .42, R); },
  (g, w, h, q) => { q.fill(K); for (let i = 0; i < 6; i++) q.disc(.12 + i * .152, .5, .34 - i * .03, [R, O, Y, G, B, V][i]); q.say('PAINT', .5, .9, .6, .13, W); },
  (g, w, h, q) => { q.fill(G); q.say('CALL YOUR', .5, .3, .84, .24, W); q.say('MOTHER', .5, .64, .84, .32, Y); },
  (g, w, h, q) => { q.fill(O); q.tri(Y, .5, .52, .4); q.disc(.44, .42, .05, R); q.disc(.56, .44, .05, R); q.disc(.5, .6, .05, R); q.say('SLICE', .5, .9, .7, .15, K); },
  (g, w, h, q) => { q.fill(T); q.bars(W, 7); q.say('GOOD SOCKS', .5, .5, .84, .26, K, W); },
  (g, w, h, q) => { q.fill(V); q.disc(.5, .46, .34, Y); q.disc(.62, .38, .30, V); q.say('THE BIG NAP', .5, .88, .84, .15, W); },
  (g, w, h, q) => { q.fill(W); q.half(R); q.say('SHOES', .5, .5, .8, .4, K); },
  (g, w, h, q) => { q.fill(Y); q.bars(R, 5); q.say('UMBRELLAS', .5, .4, .86, .24, W, B); q.say('WHEN IT RAINS', .5, .72, .7, .12, W, K); }];
function art(side) {
  const c = document.createElement('canvas'); c.width = c.height = side; const g = c.getContext('2d', { willReadFrequently: true }), size = side * side * 4, data = new Uint8Array(size * 36);
  [[2.1, 1], [1, 1], [1, 2.1]].forEach(([w, h], s) => ADS.forEach((ad, i) => {
    g.setTransform(side / w, 0, 0, side / h, 0, 0); const m = Math.min(w, h), q = {
      fill: a => { g.fillStyle = a; g.fillRect(0, 0, w, h); }, half: a => { g.fillStyle = a; g.beginPath(); g.moveTo(0, h); g.lineTo(w, h); g.lineTo(w, 0); g.fill(); },
      disc: (x, y, r, a) => { g.fillStyle = a; g.beginPath(); g.arc((x - .5) * (w > h ? Math.max(1, w * .75) : w) + w / 2, y * h, r * m, 0, 7); g.fill(); },
      tri: (a, x, y, r) => { g.fillStyle = a; g.beginPath(); g.moveTo(x * w - r * m * .8, y * h - r * m * .7); g.lineTo(x * w + r * m * .8, y * h - r * m * .7); g.lineTo(x * w, y * h + r * m * .75); g.fill(); },
      bars: (a, n) => { g.fillStyle = a; const u = w > h ? w : h; for (let i = 0; i < n; i++) w > h ? g.fillRect(u * (i + .25) / n, 0, u / n / 2, h) : g.fillRect(0, u * (i + .25) / n, w, u / n / 2); },
      wave: (a, y, t) => { g.fillStyle = a; g.beginPath(); for (let x = 0; x <= 40; x++) g.lineTo(x / 40 * w, (y + .04 * Math.sin(x / 40 * w * 7)) * h); for (let x = 40; x >= 0; x--) g.lineTo(x / 40 * w, (y + t + .04 * Math.sin(x / 40 * w * 7)) * h); g.fill(); },
      say: (t, x, y, wide, tall, a, back) => { const lines = h > w && t.includes(' ') ? t.split(' ') : [t], z = Math.min(tall * h * 1.25 / lines.length * (h > w ? 1.7 : 1), 9); g.font = '900 1px "Helvetica Neue",Helvetica,Arial,sans-serif'; let f = z; for (const l of lines) f = Math.min(f, wide * w / g.measureText(l).width); g.save(); g.scale(.01, .01); g.font = `900 ${f * 100}px "Helvetica Neue",Helvetica,Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const H = f * .86; lines.forEach((l, k) => { const yy = y * h + (k - (lines.length - 1) / 2) * H; if (back) { const b = g.measureText(l).width / 200 + .04; g.fillStyle = back; g.fillRect((x * w - b) * 100, (yy - f * .43) * 100, b * 200, f * 86); } g.fillStyle = a; g.fillText(l, x * w * 100, (yy + f * .36) * 100); }); g.restore(); } };
    ad(g, w, h, q); data.set(g.getImageData(0, 0, side, side).data, (s * 12 + i) * size);
  }));
  const t = new THREE.DataArrayTexture(data, side, side, 36); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const HOW = [
  'Its size and height come from an application still in process in the city’s sign permit file, last updated in January 2024, so it may differ from what was built.',
  'Its size and height come from an approved application in the city’s sign permit file, last updated in January 2024.',
  'Its size and height come from a sign permit the city issued, in a file last updated in January 2024.',
  'Its place was mapped by OpenStreetMap contributors. Unless they gave a size, it is drawn at a common one.',
  'This building is known for its screens. Their sizes here are estimates.'];
export function billboards({ R, U, cam, poke, small }) {
  const scene = new THREE.Scene(), uniforms = { ...U, uD: { value: null }, uNF: { value: null } }, ray = new THREE.Vector3(); let rows, asked = false, mesh, legs; const beat = { value: 0 }, me = { on: true, drawn: 0 };
  function build() {
    const u = { ...uniforms, uAds: { value: art(small ? 192 : 320) }, uBeat: beat }, make = (geo, L, defines) => { const G = new THREE.InstancedBufferGeometry().copy(geo), a = new Float32Array(L.length * 4), b = new Float32Array(L.length * 4); L.forEach((r, i) => { a.set(r.slice(0, 4), i * 4); b.set(r.slice(4), i * 4); }); G.setAttribute('pose', new THREE.InstancedBufferAttribute(a, 4)); G.setAttribute('face', new THREE.InstancedBufferAttribute(b, 4)); G.instanceCount = L.length; const m = new THREE.Mesh(G, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, defines, uniforms: u })); m.frustumCulled = false; scene.add(m); return m; };
    const seed = (r, i) => (Math.sin(r[0] * 1.7 + r[2] * 3.1 + i) * 43758.5 % 1 + 1) % 1; mesh = make(new THREE.BoxGeometry(1, 1, .5).translate(0, .5, .1), rows.map((r, i) => [r[0] - 24000, r[1] - 24000, r[2], r[3], r[4], r[5], r[6], seed(r, i)]), {});
    // On a stepped roof two posts can meet the building at different
    // heights. Continue behind the roof, which already occludes the legs.
    const L = [];
    for (const r of rows) if (r[6] & 9) {
      const pole = r[6] & 8, dn = Math.max(pole ? 9 : 2.4, r[2] - (r[11] ?? r[2]) + 1);
      for (const s of r[4] > 8 ? [-.3, .3] : [0]) {
        L.push([r[0] - 24000 - Math.sin(r[3]) * s * r[4], r[1] - 24000 + Math.cos(r[3]) * s * r[4], r[2] - dn, r[3], pole ? .55 : .23, dn, 0, 0]);
      }
    }
    legs = make(new THREE.BoxGeometry(1, 1, .5).translate(0, .5, .1), L, {});
  }
  me.draw = (d, depth, nf) => {
    me.seen = me.on && d < 5200 * (small ? .7 : 1); if (!me.seen) return;
    if (!rows) { if (!asked) { asked = true; fetch('boards.json?v=94fa91c8').then(r => r.json()).then(d => { rows = d.b; me.count = rows.length; poke(); }).catch(() => setTimeout(() => { asked = false; poke(); }, 15000)); } return; }
    if (!mesh) build(); beat.value = performance.now() / 1000 % 36000; uniforms.uD.value = depth; uniforms.uNF.value = nf; for (const m of [mesh, legs]) { m.material.uniforms.uD.value = depth; m.material.uniforms.uNF.value = nf; } R.render(scene, cam); me.drawn = rows.length;
  };
  // the nearest billboard under a tap
  me.hit = (px, py, W, H, far) => {
    if (!me.seen || !rows) return null; const e = cam.position; ray.set(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(e).normalize(); let best = null, bt = far * 1.02 + 4;
    for (const r of rows) { const c = Math.cos(r[3]), s = Math.sin(r[3]), k = ray.x * c + ray.y * s; if (k > -.02 && !(r[6] & 8) || Math.abs(k) < .02) continue; const t = ((r[0] - 24000 - e.x) * c + (r[1] - 24000 - e.y) * s) / k; if (t < 0 || t > bt) continue; const X = e.x + ray.x * t - r[0] + 24000, Y = e.y + ray.y * t - r[1] + 24000, Z = e.z + ray.z * t - r[2], g = Math.max(.5, 5 * t / U.uPx.value); if (Math.abs(-X * s + Y * c) > r[4] / 2 + g || Z < -g || Z > r[5] + g) continue; bt = t; best = r; }
    if (!best) return null; const r = best;
      const ft = r[8] ? `${r[8].toLocaleString()} square feet` : '', ad = r[9] ? r[9].toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/(\d)(St|Nd|Rd|Th)\b/g, (m, a, b) => a + b.toLowerCase()) : ''; return { x: r[0], y: r[1], z: r[2], info: [r[6] & 2 ? 'Digital billboard' : 'Billboard', [ad && ft ? `${ad}, ${ft}.` : ad ? `${ad}.` : '', HOW[r[7]], 'Its shape is assumed, and the ad on it is made up.'].filter(Boolean).join(' ')] };
  };
  return me;
}
