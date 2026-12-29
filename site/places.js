// Little Island and the High Line's gardens. bake/places.py builds them.
import * as THREE from './vendor/three.module.min.js';
const NEAR = 5200, C0 = 24000;
export function places(o) { // each file loads when the view comes near it
  const all = [['places.bin', 21500, 28200, NEAR, 'Mapped on OpenStreetMap. Its exact shape is a guess.'], ['flatbush.bin', 24150, 20850, 3600, 'On a Flatbush Avenue bus island, from the city’s 2025 plans. Its exact spot is estimated.']].map(f => place(o, ...f));
  return { near: (...a) => all.forEach(p => p.near(...a)), draw: (...a) => all.forEach(p => p.draw(...a)), get groves() { return all.flatMap(p => p.groves); }, get parts() { return all.flatMap(p => p.parts); }, get info() { return all[0].info; }, get ready() { return all[0].ready; }, all };
}
const NAME = { bench: 'Bench', shelter: 'Bus shelter' }, COLOR = { bench: 0x8a6f52, shelter: 0x3c4245 };
function place({ add, inst, trees, treeBatch, small, poke, dirty }, file, X0, Y0, NEAR, note) {
  const me = { ready: false, info: null, items: [], parts: [], groves: [] }; let asked = false;
  async function load() {
    const r = await fetch(file); if (!r.ok) throw Error('places'); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
    for (const p of h.parts) {
      const g = new THREE.BufferGeometry(), at = (T, k, name) => { g.setAttribute(name, new THREE.BufferAttribute(new T(b, o, p.n * 4), 4)); o += p.n * k; }; at(Int16Array, 8, 'aPos'); at(Int8Array, 4, 'aNrm'); at(Uint8Array, 4, 'aCol'); g.setDrawRange(0, p.n);
      me.parts.push(add('place', g, p.x, p.y, {}, p.z[0], p.z[1], p.r + 5));
    }
    // trees and low plants, in groups by place so far ones cost nothing
    const cells = new Map(); for (const t of h.trees) { const k = Math.floor(t[0] / 500) + '_' + Math.floor(t[1] / 500); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); }
    for (const L of cells.values()) { const x = Math.floor(L[0][0] / 500) * 500 + 250, y = Math.floor(L[0][1] / 500) * 500 + 250, p = new Float32Array(L.length * 4), q = new Uint8Array(L.length * 4); let z0 = 1e9, z1 = 0; L.forEach((t, i) => { const j = i * 4; p[j] = t[0] - x; p[j + 1] = t[1] - y; p[j + 2] = t[2]; p[j + 3] = t[3]; q[j] = Math.max(1, t[4] * 10); q[j + 1] = t[5] | t[6] << 3; q[j + 2] = t[3] < 2.2 ? 3 : 0; q[j + 3] = i * 73 & 255; z0 = Math.min(z0, t[2]); z1 = Math.max(z1, t[2] + t[3]); }); me.groves.push({ x, y, see: treeBatch({ p, q }, (kind, mesh, attrs, n) => add(kind, inst(mesh, attrs, n), x, y, {}, z0, z1, 262), trees, small) }); }
    me.items = h.items.map(([t, x, y, z, a]) => ({ t, x, y, z, a })); me.info = h.info; me.ready = true; dirty(); poke();
  }
  me.near = (x, y, d) => { if (!asked && d < NEAR && Math.abs(x - X0) < NEAR && Math.abs(y - Y0) < NEAR) { asked = true; load().catch(() => setTimeout(() => { asked = false; poke(); }, 20000)); } };
  me.draw = (ex, ey, ez, drawn, put) => { if ((ex - X0) ** 2 + (ey - Y0) ** 2 > 4e6) return; for (const v of me.items) { const d = (v.x - ex) ** 2 + (v.y - ey) ** 2 + (v.z - ez) ** 2; if (d < 90000) { put(v.t, v.x, v.y, v.z, v.a, COLOR[v.t], 0, true); if (d < 14400) drawn.push({ x: v.x, y: v.y, z: v.z, tall: v.t === 'shelter' ? 2.6 : 1, width: v.t === 'shelter' ? 3 : 1.9, info: [NAME[v.t], note] }); } } };
  return me;
}
