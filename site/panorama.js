// A hidden opening. The city turns out to be the Panorama, the model in the Queens Museum; the view backs out of that room,
// through the roof and away over the full-size city. The building is the model's own, from the city's survey, with its roof drawn back. The room and its visitors are made up.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT } from './shaders.js';
const C0 = 24000, RAD = Math.PI / 180, K = 1200, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
export const MUSEUM = 4458851;
// outline of the building, from the city's footprint file, in model metres
const RING = [[34963.1, 28126.2], [34965.5, 28120.4], [34974.1, 28124], [34976.3, 28118.8], [34974.5, 28116], [34974.8, 28112.6], [34976.6, 28110.4], [34979.9, 28109.4], [34982.3, 28103.7], [34976.9, 28101.4], [35004.7, 28034.9], [35009.9, 28037.1], [35012.2, 28031.8], [35010.6, 28028.7], [35010.9, 28025.9], [35012.7, 28023.6], [35015.9, 28022.5], [35018.2, 28017], [35009.9, 28013.5], [35012.3, 28007.7], [34966.5, 27988.5], [34964, 27994.5], [34957.6, 27991.9], [34955.5, 27997.1], [34956.8, 27999.7], [34956.4, 28003.2], [34954.4, 28005.5], [34951.6, 28006.4], [34949.3, 28012], [34954.7, 28014.2], [34926.8, 28080.7], [34921.9, 28078.7], [34919.6, 28084.1], [34920.9, 28086.7], [34920.7, 28089.7], [34918.5, 28092.4], [34915.7, 28093.3], [34913.4, 28098.9], [34919.5, 28101.5], [34917.2, 28107.1]];
const MX = 34965.9, MY = 28057.8, TURN = -67.557 * RAD; // the little city's north points across the building, so the building's long side runs east to west on it
const PIT = 21.6, RAIL = 25, SLAB = 1.45, WALL = 6.2; // half-widths and heights in metres
const VS = COMMON + `in vec3 position, normal, aC; in vec2 aK; out vec3 vL,vW,vN,vC; out vec2 vK; void main(){ vL=position; vC=aC; vK=aK; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = COMMON + LIGHT + `in vec3 vL,vW,vN,vC; in vec2 vK; layout(location=0) out vec4 o;
void main(){ vec3 n=normalize(vN), c=vC; int k=int(vK.x+.5);
  if(k==0){ float d=max(abs(vL.x),abs(vL.y)); float l=.40+.42*max(n.z,0.)+.16*n.x*n.x+.07*n.y; l*=vL.z<${SLAB.toFixed(2)}-.05?1.:mix(1.12,.86,smoothstep(${PIT.toFixed(1)},40.,d)); o=vec4(srgb(lin(c)*l*1.15),1.); return; } // indoors, under the museum's own lights
  o=finish(lit(wx(c,n,1.),n,vW,shadow(vW,n)),vW); }`;
// the little city: a picture taken from where the camera stood at the change of scale, laid back on the table
const BFS = COMMON + `in vec3 vL,vW,vN,vC; in vec2 vK; uniform mat4 uCap; uniform sampler2D uPic, uPicD; layout(location=0) out vec4 o; void main(){ vec4 q=uCap*vec4(vL,1.); vec2 u=q.xy/q.w*.5+.5; if(min(u.x,u.y)<0.||max(u.x,u.y)>1.||texture(uPicD,u).r>.99999) discard; o=vec4(texture(uPic,u).rgb,1.); }`;

function build() {
  const P = [], N = [], C = [], A = [], hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255), v = (p, n, c, k, u = 0) => { P.push(...p); N.push(...n); C.push(...c); A.push(k, u); };
  const quad = (a, b, c, d, n, col, k = 0, u0 = 0, u1 = 0) => { v(a, n, col, k, u0); v(b, n, col, k, u1); v(c, n, col, k, u1); v(a, n, col, k, u0); v(c, n, col, k, u1); v(d, n, col, k, u0); };
  const box = (x, y, z, sx, sy, sz, col, a = 0, k = 0, lean = 0) => { const c = Math.cos(a), s = Math.sin(a), q = (i, j, h) => { const X = i * sx / 2, Y = j * sy / 2 + (h ? lean : 0); return [x + X * c - Y * s, y + X * s + Y * c, z + h * sz]; }, r = (i, j) => [i * c - j * s, i * s + j * c, 0];
    quad(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1), [0, 0, 1], col, k); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = [-j, i], e = (m, h) => q(i + t[0] * m, j + t[1] * m, h); quad(e(-1, 0), e(1, 0), e(1, 1), e(-1, 1), r(i, j), col, k); } };
  const c = Math.cos(-TURN), s = Math.sin(-TURN), ring = RING.map(([x, y]) => [(x - MX) * c - (y - MY) * s, (x - MX) * s + (y - MY) * c]), V2 = a => a.map(p => new THREE.Vector2(...p));
  const flat = (poly, holes, z, col, k) => { const all = [...poly, ...holes.flat()]; for (const t of THREE.ShapeUtils.triangulateShape(V2(poly), holes.map(V2))) for (const i of t) v([...all[i], z], [0, 0, 1], col, k); }, sq = r => [[-r, -r], [r, -r], [r, r], [-r, r]];
  const black = hex(0x0a1219), skirt = hex(0x18232e), walk = hex(0x3c454e), navy = hex(0x2c4054), pale = hex(0xa39c8f), white = hex(0xcfcabf), rail = hex(0xc9b27c), stone = hex(0xd9d5cb);
  quad([-PIT, -PIT, -.226], [PIT, -PIT, -.226], [PIT, PIT, -.226], [-PIT, PIT, -.226], [0, 0, 1], black);
  flat(sq(RAIL), [sq(PIT)], SLAB, walk, 0); const inner = ring.map(([x, y]) => [x * .985, y * .97]); flat(inner, [sq(RAIL + .3)], SLAB, pale, 0);
  for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = (r, m, z) => [i * r - j * m * r, j * r + i * m * r, z];
    quad(e(PIT, -1, -.226), e(PIT, 1, -.226), e(PIT, 1, SLAB), e(PIT, -1, SLAB), [-i, -j, 0], skirt); // the drop from the walkway to the model
    const L = 2 * RAIL, a = i ? Math.PI / 2 : 0, X = i * (RAIL + .15), Y = j * (RAIL + .15); if (i < 1) box(X, Y, SLAB, L + .6, .3, WALL - SLAB, navy, a); else for (const m of [-1, 1]) box(X, Y + m * (RAIL / 2 + 1.6), SLAB, RAIL - 3, .3, WALL - SLAB, navy, a); // a doorway on the east side
    box(i * (PIT + .12), j * (PIT + .12), SLAB + 1.02, 2 * PIT + .3, .09, .07, rail, a); for (let m = -PIT; m <= PIT + .1; m += 2.4) box(i * (PIT + .12) - j * m, j * (PIT + .12) + i * m, SLAB, .05, .05, 1.02, rail, a); }
  // other galleries
  for (const [x, y, l, a] of [[-38, 8, 18, 0], [-38, -9, 18, 0], [-47, 0, 17, 1], [40, 10, 20, 0], [40, -11, 20, 0], [50, 0, 13, 1], [-32, 22, 13, 1], [33, -24, 11, 1]]) box(x, y, SLAB, l, .35, 4.6, white, a * Math.PI / 2); for (const [x, y] of [[-40, 0], [34, 0], [44, 18], [-52, -18]]) box(x, y, SLAB, 2.4, .6, .45, hex(0x7b5a3c), x);
  // the inside of the outer walls, stopping under the roof
  const TOP = 9.8; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], a = inner[i], b = inner[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); quad([...a, 0], [...b, 0], [...b, TOP], [...a, TOP], [(q[1] - p[1]) / l, -(q[0] - p[0]) / l, 0], white); quad([...p, TOP], [...q, TOP], [...b, TOP], [...a, TOP], [0, 0, 1], stone, 3); });
  // visitors
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, coat = [0xc8553d, 0x2f6f8f, 0xe0b84c, 0x5b7f5a, 0xe6e1d6, 0x7a4e7e, 0x33415c, 0xd98880, 0x4a4f57, 0x9bbbd0], legs = [0x263040, 0x4b4038, 0x6b7280, 0x1f2430], skin = [0x5a3825, 0x8d5a3a, 0xc68c63, 0xe5b793, 0xf0cdb0], hair = [0x17130f, 0x3b2a1c, 0x7a5a36, 0x9b9b98, 0x17130f];
  const ico = new THREE.IcosahedronGeometry(1, 1).attributes.position.array, ball = (x, y, z, r, rz, col, cut = -2) => { for (let i = 0; i < ico.length; i += 9) { const m = (ico[i + 2] + ico[i + 5] + ico[i + 8]) / 3; if (m < cut) continue; for (let j = 0; j < 9; j += 3) v([x + ico[i + j] * r, y + ico[i + j + 1] * r, z + ico[i + j + 2] * rz], [ico[i + j], ico[i + j + 1], ico[i + j + 2]], col, 0); } };
  const person = (x, y, a, h) => { // a: the way they face, as the turn from north
    const f = [-Math.sin(a), Math.cos(a)], z = SLAB, C1 = hex(coat[rnd() * coat.length | 0]), C2 = hex(legs[rnd() * 4 | 0]), i = rnd() * 5 | 0, S = hex(skin[i]), H = hex(hair[rnd() * 5 | 0]), at = (r, u) => [x + Math.cos(a) * r + f[0] * u, y + Math.sin(a) * r + f[1] * u];
    for (const m of [-1, 1]) { box(...at(m * .1 * h, 0), z, .15 * h, .2 * h, .85 * h, C2, a); box(...at(m * .27 * h, .06 * h), z + .95 * h, .1 * h, .13 * h, .5 * h, C1, a, 0, .02); box(...at(m * .25 * h, .27 * h), z + 1.0 * h, .09 * h, .42 * h, .1 * h, C1, a); }
    box(...at(0, 0), z + .82 * h, .44 * h, .25 * h, .66 * h, C1, a, 0, .07 * h); const [hx, hy] = at(0, .11 * h); ball(hx, hy, z + 1.63 * h, .115 * h, .145 * h, S); const [kx, ky] = at(0, .08 * h); ball(kx, ky, z + 1.66 * h, .125 * h, .14 * h, H, .05); };
  for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let m = -19; m < 19; m += 1.4 + rnd() * 5) { const y = rnd() < .8 ? PIT + .5 : PIT + 1.5 + rnd(), a = Math.atan2(i, -j) + (rnd() - .5) * .5, h = rnd() < .22 ? .68 : .94 + rnd() * .12; person(i * y - j * m, j * y + i * m, a, h); if (rnd() < .3) { const w = m + .62; person(i * y - j * w, j * y + i * w, a + (rnd() - .5) * .6, .62 + rnd() * .4); } }
  for (let q = 0; q < 14; q++) { const x = (q % 2 ? 1 : -1) * (29 + rnd() * 24), y = (rnd() - .5) * 34; person(x, y, rnd() * 6.28, .95); }
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', P, 3], ['normal', N, 3], ['aC', C, 3], ['aK', A, 2]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
  return g;
}
// a smooth path through numbers given at certain times
const track = (T, V) => { const n = T.length, m = V.map((_, i) => { if (!i || i === n - 1) return 0; const a = (V[i] - V[i - 1]) / (T[i] - T[i - 1]), b = (V[i + 1] - V[i]) / (T[i + 1] - T[i]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }); return t => { t = clamp(t, T[0], T[n - 1]); let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], u = (t - T[i]) / h, w = u * u, q = w * u; return V[i] * (2 * q - 3 * w + 1) + m[i] * h * (q - 2 * w + u) + V[i + 1] * (3 * w - 2 * q) + m[i + 1] * h * (q - w); }; };

export function panorama(X) {
  const { R, U, st, scene, cam, near, groundZ, small, shot, redraw, poke, done, quiet } = X, me = { on: false, keys: [] }, o = {};
  for (let i = Math.floor((MX - 650) / 500); i <= (MX + 650) / 500; i++) for (let j = Math.floor((MY - 650) / 500); j <= (MY + 650) / 500; j++) me.keys.push(i + '-' + j);
  const cap = document.createElement('div'); cap.id = 'film'; cap.innerHTML = '<i></i><p role="status" aria-live="polite"></p><button>Stop</button>'; cap.hidden = true; document.body.append(cap); const line = cap.querySelector('p'); cap.querySelector('button').onclick = () => me.stop();
  let said = ''; const say = (t = '') => { if (t === said) return; said = t; line.classList.toggle('in', !!t); if (t) line.innerHTML = t; };
  const SWITCH = 11, calm = matchMedia('(prefers-reduced-motion:reduce)').matches; const roof = new THREE.Vector2(-9, 0); let t = 0, wait = 0, path = null, inside = true, hid = null, zb = 0;
  const cut = on => { me.open = false; if (!on) { if (hid?.b) hid.b.set.uCut = X.shut; hid = null; return true; } for (const k of near.values()) { const i = k.info?.bin?.indexOf(MUSEUM) ?? -1; if (i >= 0 && k.b) { roof.set(i, 66); k.b.set.uCut = roof; hid = k; return me.open = true; } } return false; };
  const ready = () => me.keys.every(k => { const t = near.get(k); return !X.have.has(k) || t && t.state; });
  function make() {
    const g = build(), un = { ...U, uCap: { value: new THREE.Matrix4() }, uPic: { value: null }, uPicD: { value: null } }, mat = f => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: f, uniforms: un, side: THREE.DoubleSide });
    o.un = un; o.g = new THREE.Group(); o.g.matrixAutoUpdate = false; o.room = new THREE.Mesh(g, mat(FS)); const q = new THREE.PlaneGeometry(2 * PIT, 2 * PIT), n = q.attributes.position.count; q.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    o.board = new THREE.Mesh(q, mat(BFS)); o.board.visible = false; for (const m of [o.room, o.board]) { m.layers.set(2); m.frustumCulled = false; m.matrixAutoUpdate = false; o.g.add(m); }
    scene.add(o.g); cam.layers.enable(2); place();
  }
  function place() { if (inside) o.g.matrix.makeScale(K, K, K); else o.g.matrix.makeRotationZ(TURN).setPosition(MX - C0, MY - C0, zb); o.g.updateMatrixWorld(true); }
  // where the camera is at time t. Distances up to the change of scale are the city's; after it, they are the museum's, 1,200 times smaller
  function pose() {
    const v = Math.exp(path.d(t)), d = inside ? v : v / K, f = path.f(t), px = path.x(t), py = path.y(t); st.d = d; st.tilt = path.tilt(t); const az = path.az(t);
    if (inside) { st.x = px; st.y = py; st.az = (az + 360) % 360; st.z = groundZ(px, py) * (1 - ease((t - 1) / 5)); return; }
    const x = (px - C0) / K, y = (py - C0) / K, c = Math.cos(TURN), s = Math.sin(TURN), q = 1 - f, wx = MX + (x * c - y * s), wy = MY + (x * s + y * c); st.x = mix(wx, 24000, 1 - q); st.y = mix(wy, 23400, 1 - q); st.z = mix(zb, Math.max(0, groundZ(st.x, st.y)), ease((d - 150) / 900)); st.az = ((az - TURN / RAD) % 360 + 360) % 360;
  }
  me.run = async (from = 0) => {
    if (me.on) return; const s = X.start(), wide = innerWidth > innerHeight; t = from; wait = 0; inside = true; const T = [0, .8, 5.6, 9.2, SWITCH, 14, 18, 21.5, 26.5];
    path = { d: track(T, [s.d, s.d * 1.03, 26000, 70000, 90000, 142 * K, (wide ? 430 : 560) * K, 3400 * K, (wide ? 64000 : 88000) * K].map(Math.log)), tilt: track(T, [s.tilt, s.tilt, 50, 69, 75, 66, 42, 40, 62]), az: track(T, [s.az > 180 ? s.az - 360 : s.az, s.az, 7, 0, 0, -3, -24, -46, -67.56]), x: track([0, .8, 8, SWITCH], [s.x, s.x, 24000, 24000]), y: track([0, .8, 8, SWITCH], [s.y, s.y, 23500, 23500]), f: track([0, 18.6, 25.5, 27], [0, 0, 1, 1]) };
    make(); me.on = me.held = true; for (const k of me.keys) X.fade(near.get(k), 0); quiet(true); document.body.classList.add('filming'); cap.hidden = false; if (calm) { t = SWITCH - .01; window.addEventListener('resize', fitStill); } pose(); redraw(); poke();
  };
  function change() { // from inside the model to standing over it
    const p = shot(small ? 1536 : R.domElement.height > 1300 ? 2560 : 2048, 21); me.held = false; for (const k of me.keys) X.fade(near.get(k), 1); X.wake(); o.pic = p; o.un.uCap.value.copy(p.matrix).multiply(o.g.matrix); o.un.uPic.value = p.color.texture; o.un.uPicD.value = p.depth; zb = -99; for (const [x, y] of RING) zb = Math.max(zb, groundZ(x, y)); zb = Math.max(zb, groundZ(MX, MY)) + .4; inside = false; o.board.visible = true; place(); redraw();
  }
  // A narrow screen would hold the still frame cropped through Queens
  // and Staten Island. Allow room for the railing and the near edge.
  function fitStill() {
    if (!calm || !me.on || inside) return;
    const aspect = innerWidth / Math.max(1, innerHeight);
    const halfWidth = aspect * Math.tan((aspect < 1 ? 23 : 17) * RAD);
    st.d = Math.max(Math.exp(path.d(t)) / K, 7 + (PIT + 2) / halfWidth);
    poke();
  }
  function freePicture() {
    if (!o.pic) return;
    o.un.uPic.value = o.un.uPicD.value = null;
    o.pic.color.dispose();
    o.pic.free.dispose();
    o.pic = null;
  }
  me.step = el => {
    if (!me.on) return;
    // The still view is redrawn by normal tile, lighting and resize events.
    if (calm && !inside) return;
    const was = t; t += Math.min(el, .05);
    if (was < SWITCH && t >= SWITCH) { if (ready() && cut(true)) { t = SWITCH; pose(); X.applyCam(); change(); } else { t = was; wait += el; if (wait > 15) { me.stop(); X.notify('The museum couldn’t load.'); return; } } }
    pose(); if (!inside) { if (calm) fitStill(); if (hid) roof.y = mix(66, -1, ease((t - 13.2) / 3.2)); if (hid && t > 16.4) { cut(false); o.g.visible = false; freePicture(); X.roof(); } }
    say(t < 7.2 && !calm ? '' : t < 13.4 ? '<b>The Panorama of the City of New York</b> Built for the 1964 World’s Fair and still at the Queens Museum' : t < 19 ? '<b>The Queens Museum</b> The building comes from the city’s survey. The room and its visitors are made up' : ''); poke(); if (t > 26.6) me.stop();
  };
  me.stop = () => {
    if (!me.on) return; me.on = me.held = false; window.removeEventListener('resize', fitStill); cut(false); scene.remove(o.g); for (const m of [o.room, o.board]) { m.geometry.dispose(); m.material.dispose(); } freePicture(); o.g = o.room = o.board = o.un = null; cam.layers.disable(2); say(); cap.hidden = true; document.body.classList.remove('filming'); quiet(false); st.d = clamp(st.d, 45, 92000); redraw(); done(); poke(); if (!inside && st.d < 420) { const v = { x: MX, y: MY, d: 420, az: 67.6, tilt: 38 }; if (calm) Object.assign(st, v); else X.flyTo(v, 1100); } // stopped low over the roof: back off to where the building fits
  };
  me.wake = X.wake; me.roof = X.roof; me.time = () => t; return me;
}
