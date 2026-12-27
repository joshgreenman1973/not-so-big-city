// The color-block view from a distance: each city block as a few solid shapes, one for each kind of use. bake/blocks.py joins the buildings.
import * as THREE from './vendor/three.module.min.js';
import { blockVS, blockFS } from './shaders.js';
const C0 = 24000;
export function blockView({ U, scene: into, poke }) {
  const me = { ready: false, on: false, list: [] }, m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: blockVS(false), fragmentShader: blockFS }), w = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: blockVS(true), fragmentShader: blockFS, side: THREE.DoubleSide });
  const quad = new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2), qi = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1); let asked = false;
  async function load() {
    const t = await new THREE.TextureLoader().loadAsync('uses.png'); t.colorSpace = THREE.NoColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    const r = await fetch('blocks.bin'); if (!r.ok) throw Error('blocks'); const B = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), hl = new DataView(B).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(B, 4, hl))); let o = 4 + hl;
    const P = new Uint16Array(B, o, h.v * 2); o += h.v * 4; const H = new Uint16Array(B, o, h.n); o += h.n * 2; const Z = new Int16Array(B, o, h.n); o += h.n * 2; const N = new Uint8Array(B, o, h.n), K = new Uint8Array(B, o + h.n, h.n); let i = 0, v = 0;
    for (const count of h.sq) {
      let c = 0; for (let k = 0; k < count; k++) c += N[i + k]; const pos = new Float32Array(c * 3), tag = new Uint8Array(c * 4), E = new Float32Array(c * 4), F = new Float32Array(c * 4), idx = []; let q = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, top = 0;
      for (let k = 0; k < count; k++, i++) { const n = N[i], z = Z[i] / 10, t = z + H[i] / 10, R = [], s = i * 97 % 251; top = Math.max(top, t); let area = 0; for (let j = 0; j < n; j++) R.push(new THREE.Vector2(P[(v + j) * 2] - C0, P[(v + j) * 2 + 1] - C0)); for (let j = 0; j < n; j++) { const a = R[j], b = R[(j + 1) % n]; area += a.x * b.y - b.x * a.y; }
        for (let j = 0; j < n; j++) { const a = R[j], b = R[(j + 1) % n], f = area > 0 ? [a, b] : [b, a], e = q + j; pos.set([a.x, a.y, t], e * 3); tag.set([K[i], s, 0, 0], e * 4); E.set([f[0].x, f[0].y, f[1].x, f[1].y], e * 4); F.set([z - 6, t, K[i], s], e * 4); x0 = Math.min(x0, a.x); y0 = Math.min(y0, a.y); x1 = Math.max(x1, a.x); y1 = Math.max(y1, a.y); }
        for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(R, [])) { const A = R[a], B_ = R[b], D = R[d], up = (B_.x - A.x) * (D.y - A.y) - (B_.y - A.y) * (D.x - A.x) > 0; up ? idx.push(q + a, q + b, q + d) : idx.push(q + a, q + d, q + b); } q += n; v += n; }
      const S = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, top / 2), Math.hypot(x1 - x0, y1 - y0, top) / 2 + 10), g = new THREE.BufferGeometry(), e = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.BufferAttribute(tag, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); g.boundingSphere = S;
      e.setAttribute('position', quad); e.setIndex(qi); e.setAttribute('aE', new THREE.InstancedBufferAttribute(E, 4)); e.setAttribute('aF', new THREE.InstancedBufferAttribute(F, 4)); e.instanceCount = c; e.boundingSphere = S; me.list.push(new THREE.Mesh(g, m), new THREE.Mesh(e, w)); await new Promise(r => setTimeout(r));
    }
    for (const x of me.list) { x.visible = false; into.add(x); } U.uUse.value = t; me.ready = true; poke();
  }
  // shown only in the color picture. Taps still reach the buildings underneath
  me.set = on => { me.on = on; if (on && !asked) { asked = true; load().catch(() => setTimeout(() => { asked = false; }, 20000)); } U.uBk.value = on && me.ready ? 1 : 0; };
  me.show = on => { const y = on && U.uBk.value > .5; for (const x of me.list) x.visible = y; };
  return me;
}
