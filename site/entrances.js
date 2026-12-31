// Subway entrances on the street. bake/entrances.py says where; the stairs and elevators are shapes in props.js, and the name boards are lettered here.
import * as THREE from './vendor/three.module.min.js';
import { plates } from './roadsigns.js';
const COLOR = { 1: '#d82233', 2: '#d82233', 3: '#d82233', 4: '#009952', 5: '#009952', 6: '#009952', 7: '#9a38a1', A: '#0062cf', C: '#0062cf', E: '#0062cf', B: '#eb6800', D: '#eb6800', F: '#eb6800', M: '#eb6800', G: '#799534', J: '#8e5c33', Z: '#8e5c33', L: '#7c858c', N: '#f6bc26', Q: '#f6bc26', R: '#f6bc26', W: '#f6bc26', S: '#7c858c', SIR: '#08179c' };
const W = 512, H = 128, SHAPE = ['entry', 'entryup', 'lift'], WHAT = ['Subway entrance', 'Subway entrance', 'Subway elevator'];
export function entrances({ scene, uniforms, poke, small }) {
  const most = small ? 14 : 30, far = small ? 190 : 330; let rows = null, asked = false, boards = null, tex = null, have = [], key = '';
  function letter(g, name, routes) {
    g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, W, H); g.fillStyle = '#f4f4f0'; g.fillRect(0, 12, W, 4); g.textBaseline = 'middle'; const R = routes.split(' ').filter(q => COLOR[q]), r = Math.min(19, 230 / Math.max(6, R.length)), size = 42; let x = 18;
    g.textAlign = 'left'; g.font = `bold ${size}px "Helvetica Neue",Helvetica,Arial,sans-serif`; g.fillText(name, x, 48, W - 36); R.forEach((q, i) => { const X = x + r + i * (r * 2 + 6); g.fillStyle = COLOR[q]; g.beginPath(); g.arc(X, 99, r, 0, 7); g.fill(); g.fillStyle = 'NQRW'.includes(q) ? '#0b0c0e' : '#fff'; g.textAlign = 'center'; g.font = `bold ${r * 1.45}px "Helvetica Neue",Helvetica,Arial,sans-serif`; g.fillText(q === 'SIR' ? 'SI' : q, X, 100.5); });
  }
  const draw = (x, y, z, on, drawn, add) => {
    if (z > 700 || !on) { boards?.end(0); return; } if (!rows) { if (!asked) { asked = true; fetch('entrances.json').then(r => r.json()).then(d => { rows = d.rows; poke(); }).catch(() => setTimeout(() => { asked = false; poke(); }, 15000)); } return; }
    const near = []; for (const r of rows) { const d = (r[0] * .1 - x) ** 2 + (r[1] * .1 - y) ** 2 + (r[2] * .1 - z) ** 2; if (d < 640000) near.push([d, r]); } near.sort((a, b) => a[0] - b[0]);
    for (const [d, r] of near) { const X = r[0] * .1, Y = r[1] * .1, Z = r[2] * .1, tall = [1.3, 4, 3.1][r[4]]; add(SHAPE[r[4]], X, Y, Z, r[3] * .001, r[4] === 1 ? 0x2c5a49 : 0x1f5b3d, 0, true); if (d < 62500) drawn.push({ x: X, y: Y, z: Z, tall, width: 1.3, info: [r[5] + (r[4] === 2 ? ' elevator' : ' subway entrance'), `${r[6].split(' ').filter(q => COLOR[q]).join(', ')} trains stop here in the daytime. The MTA lists where the ${r[4] === 2 ? 'elevator' : 'entrance'} is. Which way it faces and its exact shape are estimates.`] }); }
    const list = near.filter(q => q[0] < far * far).slice(0, most).map(q => q[1]); if (!list.length && !boards) return;
    if (!boards) { tex = new THREE.DataArrayTexture(new Uint8Array(W * H * 4 * most), W, H, most); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; boards = plates({ scene, uniforms, most: most * 6 })(new THREE.PlaneGeometry(1, 1), {}, tex); }
    const now = list.map(r => r[0] + '_' + r[1]).join(); if (now !== key) { key = now; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), old = new Map(have.map((r, i) => [r, tex.image.data.slice(i * W * H * 4, (i + 1) * W * H * 4)])); list.forEach((r, i) => { let q = old.get(r); if (!q) { letter(g, r[5], r[6]); q = g.getImageData(0, 0, W, H).data; } tex.image.data.set(q, i * W * H * 4); }); have = list; tex.needsUpdate = true; }
    let n = 0; const put = (r, i, along, side, up, turn, w) => { const a = r[3] * .001, C = Math.cos(a), S = Math.sin(a); boards.put(n++, r[0] * .1 + C * along - S * side, r[1] * .1 + S * along + C * side, r[2] * .1 + up, a + turn, w, w / 4, i, 0); const b = a + turn, k = .035; boards.put(n++, r[0] * .1 + C * along - S * side - Math.cos(b) * k, r[1] * .1 + S * along + C * side - Math.sin(b) * k, r[2] * .1 + up, b + Math.PI, w, w / 4, i, 0); };
    list.forEach((r, i) => { const P = Math.PI; if (r[4] === 0) { put(r, i, 2.64, 0, 1.36, 0, 1.7); put(r, i, .9, 1, 1.36, P / 2, 2); put(r, i, .9, -1, 1.36, -P / 2, 2); } else if (r[4] === 1) { put(r, i, -4.3, 0, 2.75, P, 1.9); put(r, i, -1.9, 1.07, 2.1, P / 2, 2); put(r, i, -1.9, -1.07, 2.1, -P / 2, 2); } else put(r, i, -1.17, 0, 2.6, P, 1.2); });
    boards.end(n);
  };
  // the parts a person on foot can't walk through: [x, y, z, angle, length, width], and posts as [x, y, z, radius]
  draw.solids = (x, y, r) => {
    const boxes = [], posts = []; for (const q of rows || []) {
      const X = q[0] * .1, Y = q[1] * .1, Z = q[2] * .1, a = q[3] * .001; if (Math.abs(X - x) > r + 8 || Math.abs(Y - y) > r + 8) continue; const C = Math.cos(a), S = Math.sin(a);
      if (q[4] === 0) boxes.push([X, Y, Z, a, 5.3, 2.05]); else if (q[4] === 2) boxes.push([X, Y, Z, a, 2.5, 2.5]);
      else { boxes.push([X - C * 1.95, Y - S * 1.95, Z, a, 4.4, 2.1]); for (const l of [2.05, 4.1, 5.2]) for (const s of [-1, 1]) posts.push([X + C * l - S * s, Y + S * l + C * s, Z, .1]); } // there's headroom under the upper half of stairs to an elevated line
    } return { boxes, posts };
  };
  return draw;
}
