// What the city has on paper and nobody can see on the street: proposals in public review, and floor area the zoning allows that hasn't been built.
// bake/review.py and bake/rights.py say where each comes from. Loaded only when someone turns a layer on.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, HID } from './shaders.js';
const C0 = 24000, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), CELL = 2000;
export { day, inside, short, stage, facts, page, area } from './paper.js';
import { inside, short } from './paper.js';
export function plans({ R, U, cam, groundZ, work, small, poke, flags, open }) {
  const uniforms = { ...U, uD: { value: null }, uNF: { value: null } }, raw = o => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, ...o }), me = { review: false, rights: false, list: null, lots: null, boxes: [] }, q = new THREE.Vector3();
  // ---- proposals: a low curtain around each site, a wash over the ground and a name
  let sites = null;
  me.loadReview = async () => {
    if (me.list) return; const d = await work({ t: 'json', url: 'review.bin' }); me.read = d.read; const V = [], K = [];
    for (const p of d.p) for (const r of p.r) {
      const P = []; for (let i = 0; i < r.length; i += 2) P.push(new THREE.Vector2(r[i] / 10 - C0, r[i + 1] / 10 - C0)); const z = P.map(a => groundZ(a.x + C0, a.y + C0)), top = p.area > 2e5 ? 14 : 7, k = p.s ? 1 : .55;
      for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, a = P[i], b = P[j]; for (const [c, e, h] of [[a, z[i], 0], [b, z[j], 0], [b, z[j], 1], [a, z[i], 0], [b, z[j], 1], [a, z[i], 1]]) { V.push(c.x, c.y, e + h * top); K.push(h, k); } }
      for (const t of THREE.ShapeUtils.triangulateShape(P, [])) for (const i of t) { V.push(P[i].x, P[i].y, z[i] + .35); K.push(-1, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2));
    sites = new THREE.Mesh(g, raw({ vertexShader: COMMON + 'in vec3 position; in vec2 aK; out vec2 vK; void main(){ vK=aK; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: COMMON + HID + 'in vec2 vK; layout(location=0) out vec4 o; void main(){ if(hid()) discard; float e=max(fwidth(vK.x),.001), line=1.-smoothstep(.05+e,.05+e*2.,1.-vK.x); float a=vK.x<-.5?.30:mix(.62,.16,clamp(vK.x,0.,1.))+.7*line; o=vec4(vec3(1.,.44,.72),min(a,.95)*vK.y); }', side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false })); sites.frustumCulled = false;
    me.list = d.p.map(p => { const el = document.createElement('button'); el.className = 'pl' + (p.s ? '' : ' soon'); el.textContent = short(p); el.hidden = true; el.onclick = () => open(p); flags.append(el); return Object.assign(p, { el, wide: 0 }); }); poke();
  };
  me.at = (x, y) => me.list?.find(p => p.a[0] !== 'a business improvement district' && p.r.some(r => inside(x, y, r)));
  function names(w, h) {
    const used = []; me.boxes = []; for (const p of me.list) {
      let show = false; if (me.review && flags.dataset.off !== '1') {
        const z = groundZ(p.x, p.y), d = Math.hypot(p.x - C0 - cam.position.x, p.y - C0 - cam.position.y, z - cam.position.z);
        if (d > 50) { q.set(p.x - C0, p.y - C0, z + clamp(d * .05, 12, 150)).project(cam); const X = (q.x + 1) / 2 * w, Y = (1 - q.y) / 2 * h, L = (p.wide ||= p.el.textContent.length * 6.9 + 18) / 2;
          if (q.z < 1 && X > L && X < w - L && Y > 64 && Y < h - 76 && !used.some(u => Math.abs(u[0] - X) < u[2] + L + 2 && Math.abs(u[1] - Y) < 27)) { show = true; used.push([X, Y, L]); me.boxes.push([X - L, Y - 24, X + L, Y]); q.set(p.x - C0, p.y - C0, z).project(cam); p.el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`; p.el.style.setProperty('--pole', clamp((1 - q.y) / 2 * h - Y, 0, 400).toFixed(0) + 'px'); } }
      }
      if (p.shown !== show) { p.shown = show; p.el.hidden = !show; }
    }
  }
  // ---- unused floor area: a see-through block over each lot, with a line for every floor
  const cells = new Map(); let byBin = null, air = null, solid = null;
  me.loadRights = async () => {
    if (me.lots) return; const d = await work({ t: 'json', url: 'rights.bin?v=9cb1a5a2' }); d.at = []; d.mid = new Float32Array(d.n * 3); byBin = new Map(); let k = 0;
    for (let i = 0; i < d.n; i++) { const n = d.c[i], P = new Float32Array(n * 2); let x = 0, y = 0, sx = 0, sy = 0; for (let j = 0; j < n; j++) { x += d.xy[k++]; y += d.xy[k++]; P[j * 2] = x / 10 - C0; P[j * 2 + 1] = y / 10 - C0; sx += P[j * 2] / n; sy += P[j * 2 + 1] / n; } let r = 0; for (let j = 0; j < n; j++) r = Math.max(r, Math.hypot(P[j * 2] - sx, P[j * 2 + 1] - sy)); d.at.push(P); d.mid.set([sx, sy, r], i * 3); if (d.bin[i]) byBin.set(d.bin[i], i);
      const key = Math.floor((sx + C0) / CELL) + '_' + Math.floor((sy + C0) / CELL); let c = cells.get(key); if (!c) cells.set(key, c = { x: (Math.floor((sx + C0) / CELL) + .5) * CELL - C0, y: (Math.floor((sy + C0) / CELL) + .5) * CELL - C0, I: [], m: null }); c.I.push(i); }
    delete d.xy; me.lots = d; const vs = COMMON + 'in vec3 position; in vec2 aE,aZ; out vec3 vW; out vec2 vE; flat out vec2 vZ; void main(){ vW=position; vE=aE; vZ=aZ; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }';
    solid = raw({ vertexShader: vs, fragmentShader: COMMON + HID + 'layout(location=0) out vec4 o; void main(){ if(hid()) discard; o=vec4(0.); }', colorWrite: false });
    air = raw({ vertexShader: vs, fragmentShader: COMMON + HID + `in vec3 vW; in vec2 vE; flat in vec2 vZ; layout(location=0) out vec4 o;
void main(){ if(hid()) discard; vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); bool top=vE.y<0.; float px=max(length(fwidth(vW)),.001), z=vW.z-vZ.x, H=vZ.y-vZ.x;
  float s=top?1.:.62+.3*abs(dot(n.xy,vec2(.5,.866))), f=fract(z/3.2), ln=top?0.:(1.-smoothstep(.04+px*.3,.05+px*.8,min(f,1.-f)*3.2))*(1.-smoothstep(.5,1.6,px));
  float e=top?1e3:min(min(vE.x,vE.y-vE.x),min(z,H-z)), rim=1.-smoothstep(.12+px*.5,.16+px*1.3,e); vec3 c=vec3(.30,.78,1.)*s; o=vec4(mix(c,vec3(.80,.95,1.),max(rim,ln*.35)),mix(top?.50:.40,.95,max(rim*.8,ln*.25))); }`, transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth }); poke();
  };
  function build(c) { const V = [], E = [], Z = [], d = me.lots;
    for (const i of c.I) { const P = d.at[i], n = P.length / 2, lo = d.b[i] / 10, hi = lo + d.h[i] / 10, put = (x, y, z, u, L) => { V.push(x, y, z); E.push(u, L); Z.push(lo, hi); }, v = [];
      for (let j = 0; j < n; j++) { const a = P[j * 2], b = P[j * 2 + 1], k = (j + 1) % n, e = P[k * 2], f = P[k * 2 + 1], L = Math.hypot(e - a, f - b); v.push(new THREE.Vector2(a, b)); put(a, b, lo, 0, L); put(e, f, lo, L, L); put(e, f, hi, L, L); put(a, b, lo, 0, L); put(e, f, hi, L, L); put(a, b, hi, 0, L); }
      for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const j of t) put(v[j].x, v[j].y, hi, 0, -1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2)); g.setAttribute('aZ', new THREE.Float32BufferAttribute(Z, 2)); g.computeBoundingSphere(); c.m = new THREE.Mesh(g, air); }
  me.lot = bin => me.lots && byBin.has(bin) ? me.about(byBin.get(bin)) : null;
  me.about = i => { const d = me.lots; return { i, address: d.a[i], bbl: d.bbl[i], free: d.free[i], allow: d.allow[i], built: d.built[i], zone: d.zones[d.z[i]], split: !!(d.f[i] & 1), district: !!(d.f[i] & 2) }; };
  // the block a tap lands on, nearer than whatever the city has there
  me.hit = (px, py, W, H, far) => {
    if (!me.rights || !me.lots) return null; const o = cam.position, r = q.set(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(o).normalize().clone(), f = Math.hypot(r.x, r.y) || 1e-6, d = me.lots; let best = far, at = null;
    for (let i = 0; i < d.n; i++) { const mx = d.mid[i * 3] - o.x, my = d.mid[i * 3 + 1] - o.y, rad = d.mid[i * 3 + 2]; if (Math.abs(mx * r.y - my * r.x) / f > rad || mx * r.x + my * r.y < -rad * f) continue; const lo = d.b[i] / 10, hi = lo + d.h[i] / 10, P = d.at[i], n = P.length / 2;
      for (let j = 0; j < n; j++) { const a = P[j * 2] - o.x, b = P[j * 2 + 1] - o.y, k = (j + 1) % n, ex = P[k * 2] - o.x - a, ey = P[k * 2 + 1] - o.y - b, D = r.x * ey - r.y * ex; if (Math.abs(D) < 1e-9) continue; const t = (a * ey - b * ex) / D, s = (a * r.y - b * r.x) / D, z = o.z + r.z * t; if (t > 1 && t < best && s >= 0 && s <= 1 && z > lo && z < hi) { best = t; at = i; } }
      const t = (hi - o.z) / r.z; if (t > 1 && t < best) { const R_ = []; for (const v of P) R_.push(v * 10); if (inside(o.x + r.x * t, o.y + r.y * t, R_)) { best = t; at = i; } } }
    return at === null ? null : me.about(at);
  };
  me.hush = () => { me.boxes = []; if (me.list) for (const p of me.list) if (p.shown) { p.shown = false; p.el.hidden = true; } };
  const pass = new THREE.Scene();
  me.draw = (depth, nf, W, H) => {
    uniforms.uD.value = depth; uniforms.uNF.value = nf;
    if (me.rights && me.lots) { const reach = small ? 4500 : 16000; pass.clear(); for (const c of cells.values()) { const d = Math.hypot(c.x - cam.position.x, c.y - cam.position.y) - 1500; if (d > Math.max(reach, cam.position.z * 1.6)) continue; if (!c.m) build(c); pass.add(c.m); } pass.overrideMaterial = solid; R.render(pass, cam); pass.overrideMaterial = null; R.render(pass, cam); }
    if (me.review && sites) { pass.clear(); pass.add(sites); R.render(pass, cam); }
    if (me.list) names(W, H);
  };
  return me;
}
