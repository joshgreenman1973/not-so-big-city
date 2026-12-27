// Street signs other than parking: stop, one way, do not enter and some forty more. bake/signs.py says where; the faces are drawn here, once each,
// to the shapes and colors in the federal sign manual the city follows. Fronts are printed, backs are bare metal.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT, HID } from './shaders.js';
const vs = COMMON + `
in vec3 position,normal; in vec4 pose,face; out vec3 vW,vN,vUV;
void main(){
#ifdef POST
  vW=pose.xyz+position*vec3(1.,1.,face.y); vN=normal; vUV=vec3(0.);
#else
  vec2 t=vec2(cos(pose.w),sin(pose.w)); vN=vec3(t,0.); vW=pose.xyz+vec3(vec2(-t.y,t.x)*position.x*face.x,position.y*face.y)+vN*face.w; vUV=vec3(position.xy*.985+.5,face.z);
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`, fs = COMMON + LIGHT + HID + `
uniform highp sampler2DArray uFaces; in vec3 vW,vN,vUV; layout(location=0) out vec4 o;
void main(){
  if(hid()) discard; vec3 n=normalize(vN),c=vec3(.50,.53,.52); float self=0.;
#ifndef POST
  vec4 t=texture(uFaces,vec3(vUV.x,1.-vUV.y,vUV.z)); if(t.a<.5) discard; if(gl_FrontFacing){ c=t.rgb/max(t.a,.5); self=1.; } else { n=-n; c=vec3(.60,.62,.63); }
#endif
  o=finish(lit(c,n,vW,shadow(vW,n))+lin(c)*(.09+self*(.07+.13*uNight)),vW);
}`;
const RED = '#b5121b', WHITE = '#fbfbf6', BLACK = '#111315', YELLOW = '#fcc50a', LIME = '#c6e02b', GREEN = '#00693e';
function face(g, key, w, h) { // drawn in centimetres
  const font = '"Arial Narrow","Helvetica Neue",Arial,sans-serif', X = w / 2, Y = h / 2;
  const box = (x, y, a, b, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, a, b, r); g.fill(); }, poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }, disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const text = (s, y, size, c = BLACK, x = X, wide = w * .86) => { g.fillStyle = c; g.font = `bold ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y + size * .05, wide); }, path = (c, t, ...p) => { g.strokeStyle = c; g.lineWidth = t; g.lineJoin = 'round'; g.lineCap = 'butt'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  const plate = (c, edge, r = 3) => { box(0, 0, w, h, c, r); if (edge) { g.strokeStyle = edge; g.lineWidth = 1.5; g.beginPath(); g.roundRect(1.8, 1.8, w - 3.6, h - 3.6, r * .7); g.stroke(); } }, diamond = () => { poly(YELLOW, [X, 0], [w, Y], [X, h], [0, Y]); g.strokeStyle = BLACK; g.lineWidth = 1.7; g.beginPath(); [[X, 4], [w - 4, Y], [X, h - 4], [4, Y]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke(); };
  const octagon = (x, y, r, c) => poly(c, ...[...Array(8)].map((_, i) => [x + r * Math.cos((i + .5) * Math.PI / 4), y + r * Math.sin((i + .5) * Math.PI / 4)]));
  const arrow = (c, t, ...p) => { path(c, t, ...p); const [a, b] = p.slice(-2), d = Math.atan2(b[1] - a[1], b[0] - a[0]), C = Math.cos(d), S = Math.sin(d), k = t * 1.7; poly(c, [b[0] + C * k * 1.1, b[1] + S * k * 1.1], [b[0] - S * k - C * .3, b[1] + C * k - S * .3], [b[0] + S * k - C * .3, b[1] - C * k - S * .3]); };
  const ban = () => { g.strokeStyle = RED; g.lineWidth = w * .085; g.beginPath(); g.arc(X, Y, w * .39, 0, 7); g.stroke(); path(RED, w * .085, [X - w * .27, Y - w * .27], [X + w * .27, Y + w * .27]); }, walker = (x, y, k, c = BLACK) => { disc(x, y - 13 * k, 3.4 * k, c); path(c, 5.4 * k, [x, y - 8 * k], [x - .5 * k, y + 2 * k]); path(c, 3 * k, [x - .5 * k, y + 1 * k], [x + 4.5 * k, y + 8 * k], [x + 6 * k, y + 15 * k]); path(c, 3 * k, [x - .5 * k, y + 1 * k], [x - 4 * k, y + 8 * k], [x - 8 * k, y + 14 * k]); path(c, 2.4 * k, [x, y - 8 * k], [x + 6 * k, y - 3 * k], [x + 9 * k, y - 4 * k]); path(c, 2.4 * k, [x, y - 8 * k], [x - 6 * k, y - 3 * k], [x - 7 * k, y + 2 * k]); };
  const bike = (x, y, k, c) => { g.strokeStyle = c; g.lineWidth = 1.7 * k; for (const s of [-8.5, 8.5]) { g.beginPath(); g.arc(x + s * k, y + 4 * k, 6 * k, 0, 7); g.stroke(); } path(c, 1.8 * k, [x - 8.5 * k, y + 4 * k], [x - 3.5 * k, y - 5 * k], [x + 5.5 * k, y - 5 * k], [x + .2 * k, y + 4 * k], [x - 8.5 * k, y + 4 * k]); path(c, 1.8 * k, [x + 8.5 * k, y + 4 * k], [x + 4.6 * k, y - 9 * k], [x + 8 * k, y - 9 * k]); path(c, 1.8 * k, [x + .2 * k, y + 4 * k], [x - 4.4 * k, y - 8 * k]); path(c, 2 * k, [x - 7.4 * k, y - 8.4 * k], [x - 2 * k, y - 8.4 * k]); };
  const limit = (top, v, foot) => { plate(WHITE, BLACK); top.forEach((s, i) => text(s, 9.5 + i * 10.5, 10.5)); const y = 9.5 + top.length * 10.5; text(v, y + 15 - (top.length > 2 ? 4 : 0), top.length > 2 ? 28 : 36); foot?.forEach((s, i) => text(s, h - 13 + i * 7.5, 7.6)); }, truck = (x, y, k, c) => { box(x - 15 * k, y - 8 * k, 19 * k, 13 * k, c); poly(c, [x + 5.2 * k, y - 4 * k], [x + 11 * k, y - 4 * k], [x + 15 * k, y + .5 * k], [x + 15 * k, y + 5 * k], [x + 5.2 * k, y + 5 * k]); for (const s of [-10, 10]) disc(x + s * k, y + 6 * k, 3 * k, c); };
  if (key === 'stop') { octagon(X, Y, w * .541, RED); octagon(X, Y, w * .515, WHITE); octagon(X, Y, w * .488, RED); text('STOP', Y, 29, WHITE, X, w * .8); }
  else if (key === 'allway') { plate(RED, WHITE, 1.5); text('ALL WAY', Y, 10.5, WHITE); }
  else if (key === 'yield') { const tri = (c, k) => poly(c, [X - w * .5 * k, Y - h * .16 - h * .34 * k], [X + w * .5 * k, Y - h * .16 - h * .34 * k], [X, Y - h * .16 + h * .66 * k]); tri(RED, 1); tri(WHITE, .56); text('YIELD', h * .34, 10, RED, X, w * .4); }
  else if (key.startsWith('oneway')) { const s = key === 'onewayR' ? 1 : -1, q = x => X + s * x; plate(BLACK, null, 2); poly(WHITE, [q(-41), 8.5], [q(22), 8.5], [q(22), 3], [q(43), Y], [q(22), h - 3], [q(22), h - 8.5], [q(-41), h - 8.5]); text('ONE WAY', Y, 12.5, BLACK, q(-6), 58); }
  else if (key === 'dne') { plate(WHITE, null); disc(X, Y, w * .475, RED); box(X - 26, Y - 6.2, 52, 12.4, WHITE, 1); text('DO NOT', Y - 15.5, 11, WHITE, X, 40); text('ENTER', Y + 15.5, 11, WHITE, X, 36); }
  else if (key === 'stopahead') { diamond(); octagon(X, 59, 17, WHITE); octagon(X, 59, 15.6, RED); arrow(BLACK, 5, [X, 41], [X, 28]); }
  else if (key === 'signalahead') { diamond(); box(X - 9.5, 24, 19, 52, BLACK, 4); disc(X, 34, 6.2, '#d2202a'); disc(X, 50, 6.2, YELLOW); disc(X, 66, 6.2, '#1d9b5a'); }
  else if (key === 'bump') { diamond(); text('SPEED', 40, 17, BLACK, X, 56); text('BUMP', 60, 17, BLACK, X, 56); }
  else if (key === 'school') { poly(LIME, [X, 0], [w, h * .42], [w, h], [0, h], [0, h * .42]); g.strokeStyle = BLACK; g.lineWidth = 1.4; g.beginPath(); [[X, 3.2], [w - 2.4, h * .435], [w - 2.4, h - 2.4], [2.4, h - 2.4], [2.4, h * .435]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke(); walker(X + 12, 48, 1.4); walker(X - 12, 53, 1.1); }
  else if (key === 'schoolword') { plate(LIME, BLACK, 1.5); text('SCHOOL', Y, 13.5); }
  else if (key === 'deadend' || key === 'nooutlet' || key === 'low') { diamond(); const [a, b] = { deadend: ['DEAD', 'END'], nooutlet: ['NO', 'OUTLET'], low: ['LOW', 'CLEARANCE'] }[key]; text(a, 40, key === 'low' ? 14 : 18, BLACK, X, 58); text(b, 60, key === 'low' ? 14 : 18, BLACK, X, 62); }
  else if (key.startsWith('adv')) { plate(YELLOW, BLACK, 2); text(key.slice(3), 18, 26); text('MPH', 37, 11); }
  else if (key === 'sl25') limit(['CITY', 'SPEED', 'LIMIT'], '25', ['PHOTO', 'ENFORCED']);
  else if (key === 'sl30') limit(['SPEED', 'LIMIT'], '30'); else if (key === 'sl20') { plate(WHITE, BLACK); box(2.6, 2.6, w - 5.2, 20, '#2a62ae', 1); text('NEIGHBORHOOD', 8.5, 7.5, WHITE); text('SLOW ZONE', 17, 8, WHITE); text('SPEED LIMIT', 30, 9); text('20', 53, 38); }
  else if (key === 'sl15') { plate(WHITE, BLACK); box(2.6, 2.6, w - 5.2, 14, LIME, 1); text('SCHOOL', 10, 11); text('SPEED LIMIT', 23, 9); text('15', 43, 33); text('PHOTO ENFORCED', 68, 7); }
  else if (key === 'slend') { plate(WHITE, BLACK); ['END', 'SCHOOL', 'SPEED LIMIT'].forEach((s, i) => text(s, 14 + i * 16, 12.5)); }
  else if (['noleft', 'noright', 'nou', 'noleftu'].includes(key)) { plate(WHITE, BLACK); const s = key === 'noright' ? 1 : -1; if (key === 'nou' || key === 'noleftu') arrow(BLACK, 5, [X + 9, 47], [X + 9, 25], [X + 5, 20], [X - 3, 20], [X - 8, 25], [X - 8, 33]); if (key !== 'nou') arrow(BLACK, key === 'noleftu' ? 4 : 6, [X - s * 7, 47], [X - s * 7, 30], [X - s * 3, 26], [X + s * 9, 26]); ban(); }
  else if (key === 'noturns') { plate(WHITE, BLACK); text('NO', 20, 21); text('TURNS', 42, 19); }
  else if (key === 'leftmust' || key === 'rightmust') { plate(WHITE, BLACK); const s = key === 'leftmust' ? 'LEFT' : 'RIGHT'; [s + ' LANE', 'MUST', 'TURN ' + s].forEach((q, i) => text(q, 16 + i * 22, 17)); }
  else if (key === 'goright' || key === 'goleft') { const s = key === 'goright' ? 1 : -1; plate(WHITE, BLACK); text('ALL', 11, 12); text('TRAFFIC', 23, 12); arrow(BLACK, 6.5, [X - s * 19, 43], [X + s * 11, 43]); }
  else if (key === 'keepright') { plate(WHITE, BLACK); poly(BLACK, [17, 62], [17, 49], [24, 40], [31, 49], [31, 62]); arrow(BLACK, 6, [18, 14], [18, 26], [42, 44], [42, 55]); }
  else if (key === 'truckroute') { plate(GREEN, WHITE); truck(X, 16, 1.05, WHITE); text('TRUCK ROUTE', 35, 9.5, WHITE); }
  else if (key === 'notrucks') { plate(WHITE, BLACK); truck(X, Y, 1.05, BLACK); ban(); }
  else if (key === 'bikefull') { plate(WHITE, BLACK); bike(X, 16, .95, BLACK); ['ALLOWED USE', 'OF FULL', 'LANE'].forEach((s, i) => text(s, 33 + i * 9.6, 9)); }
  else if (key === 'bikeshare') { plate(GREEN, WHITE); bike(X, 17, .95, WHITE); text('SHARED', 37, 11, WHITE); text('LANE', 49, 11, WHITE); }
  else if (key === 'end') { plate(YELLOW, BLACK); text('END', Y, 26); } else if (key === 'marker') { poly('#c0141c', [X, 0], [w, Y], [X, h], [0, Y]); for (const [x, y] of [[0, -11], [-11, 0], [0, 0], [11, 0], [0, 11]]) disc(X + x, Y + y, 3.6, '#ee6a62'); }
  else if (key === 'ped') { diamond(); walker(X, 52, 1.8); } else if (key === 'playground') { diamond(); walker(X - 13, 48, 1.15); walker(X + 15, 48, 1.15); path(BLACK, 3.4, [X - 25, 72], [X + 25, 64]); poly(BLACK, [X, 67], [X + 5, 77], [X - 5, 77]); }
  else if (key === 'twoway') { diamond(); arrow(BLACK, 6.5, [X + 11, 71], [X + 11, 38]); arrow(BLACK, 6.5, [X - 11, 29], [X - 11, 62]); }
  else if (key === 'cars') { plate(WHITE, BLACK); ['PASSENGER', 'CARS', 'ONLY'].forEach((s, i) => text(s, 10 + i * 13, 11)); }
  else if (key === 'buscam') { plate(WHITE, BLACK); box(13, 9, 16, 11, BLACK, 1.5); disc(21, 14.5, 3.6, WHITE); box(29, 11, 5, 7, BLACK); ['BUS', 'CORRIDOR', 'PHOTO', 'ENFORCED'].forEach((s, i) => text(s, 28 + i * 9, 8)); }
  else if (key === 'dontblock') { plate(WHITE, BLACK); ['KEEP', 'INTERSECTION', 'CLEAR'].forEach((s, i) => text(s, 13 + i * 17.5, 14)); }
  else if (key === 'stophere') { plate(WHITE, BLACK); text('STOP', 13, 15); text('HERE ON', 28, 11.5); text('RED', 42, 15, RED); arrow(BLACK, 4.6, [44, 53], [23, 66]); }
  else if (key.startsWith('curve')) { diamond(); const s = key === 'curveR' ? 1 : -1; arrow(BLACK, 7, [X - s * 5, 75], [X - s * 5, 57], [X - s * 2, 47], [X + s * 5, 37], [X + s * 9, 32]); }
}
// flat boards or posts, drawn all at once
export function plates({ scene, uniforms, most }) {
  return (g, defines, tex) => {
    const G = new THREE.InstancedBufferGeometry().copy(g), A = ['pose', 'face'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); G.setAttribute(n, a); return a; }), m = new THREE.Mesh(G, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, defines, side: THREE.DoubleSide, uniforms: { ...uniforms, uFaces: { value: tex } } })); m.frustumCulled = false; scene.add(m);
    return { put: (i, x, y, z, a, w, h, k = 0, pad = 0) => { A[0].setXYZW(i, x - 24000, y - 24000, z, a); A[1].setXYZW(i, w, h, k, pad); }, end: n => { m.visible = n > 0; G.instanceCount = n; for (const a of A) a.needsUpdate = true; } };
  };
}
export function signs({ scene, work, poke, uniforms, small }) {
  const tiles = new Map(), picked = [], most = small ? 260 : 800, far = small ? 130 : 240, side = small ? 128 : 192, batch = plates({ scene, uniforms, most }); let index, designs, boards, posts, last = '', dirty = true;
  function init() {
    const c = document.createElement('canvas'); c.width = c.height = side; const g = c.getContext('2d', { willReadFrequently: true }), size = side * side * 4, data = new Uint8Array(size * designs.length);
    designs.forEach(([key, w, h], i) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, side, side); g.setTransform(side / (w * 100), 0, 0, side / (h * 100), 0, 0); face(g, key, w * 100, h * 100); data.set(g.getImageData(0, 0, side, side).data, i * size); });
    const t = new THREE.DataArrayTexture(data, side, side, designs.length); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    boards = batch(new THREE.PlaneGeometry(1, 1), {}, t); posts = batch(new THREE.CylinderGeometry(.03, .034, 1, 6).rotateX(Math.PI / 2).translate(0, 0, .5), { POST: 1 }, t);
  }
  function rebuild(x, y, z, on) {
    picked.length = 0; if (!on) { boards?.end(0); posts?.end(0); return; } const near = []; for (const t of tiles.values()) for (const r of t.rows || []) { const d = (r[0] * .1 - x) ** 2 + (r[1] * .1 - y) ** 2 + (r[2] * .1 - z) ** 2; if (d < far * far) near.push([d, r]); }
    if (!near.length && !boards) return; if (!boards) init(); near.sort((a, b) => a[0] - b[0]); let i = 0, j = 0;
    for (const [d, r] of near) { if (i + (r.length - 4) / 3 > most || j >= most) break; const X = r[0] * .1, Y = r[1] * .1, Z = r[2] * .1; if (r[3]) posts.put(j++, X, Y, Z, 0, 0, r[3] * .1);
      for (let k = 4; k < r.length; k += 3) { const [, w, h, name] = designs[r[k]], a = r[k + 1] * .001, up = r[k + 2] * .01; boards.put(i++, X, Y, Z + up, a, w, h, r[k], r[3] ? .045 : .14); if (d < 14400) picked.push({ x: X, y: Y, z: Z + up - h / 2, tall: h, width: w * .5, info: [name, 'In the city’s street sign records, NYC Open Data. The records give the crossing or block and the way the sign faces, not the pole, so its exact spot is an estimate.'] }); } }
    boards.end(i); posts.end(j);
  }
  const me = { drawn: 0, clear() { if (!last) return; tiles.clear(); last = ''; rebuild(0, 0, 0, false); },
    draw(x, y, z, on, drawn) {
      if (z > 580) return me.clear(); if (!index) { index = new Set(); fetch('signs/index.json').then(r => r.json()).then(d => { designs = d.designs; index = new Set(d.tiles); dirty = true; poke(); }).catch(() => setTimeout(() => { index = null; poke(); }, 15000)); }
      const key = [Math.round(x / 12), Math.round(y / 12), Math.round(z / 12), on].join(); if (dirty || key !== last) { dirty = false; last = key; const want = new Set(), R = far + 60;
        for (let i = Math.floor((x - R) / 1000); i <= (x + R) / 1000; i++) for (let j = Math.floor((y - R) / 1000); j <= (y + R) / 1000; j++) { const k = i + '_' + j; if (!index.has(k)) continue; want.add(k); if (tiles.has(k)) continue; const t = {}; tiles.set(k, t); work({ t: 'json', url: 'signs/' + k + '.bin' }).then(d => { if (tiles.get(k) !== t) return; t.rows = d; dirty = true; poke(); }).catch(() => setTimeout(() => { if (tiles.get(k) === t) { tiles.delete(k); dirty = true; poke(); } }, 15000)); }
        for (const k of tiles.keys()) if (!want.has(k)) tiles.delete(k); rebuild(x, y, z, on); }
      for (const p of picked) drawn.push(p);
    } };
  return me;
}
