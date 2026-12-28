// Expand the citywide color view in a worker. The file stores XY in whole
// metres, Z in decimetres. Keep those units all the way to the vertex shader.
import earcut from './vendor/earcut.js';
const C0 = 24000;
export function unpackBlocks(buffer) {
  const header = new DataView(buffer).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, header)));
  let offset = 4 + header;
  function read(Type, count) {
    const values = new Type(buffer, offset, count);
    offset += values.byteLength;
    return values;
  }
  const xy = read(Uint16Array, h.v * 2), height = read(Uint16Array, h.n);
  const base = read(Int16Array, h.n), size = read(Uint8Array, h.n), use = read(Uint8Array, h.n);
  let shape = 0, vertex = 0;
  const groups = [];
  for (const count of h.sq) {
    const end = shape + count;
    let total = 0;
    for (let i = shape; i < end; i++) total += size[i];
    if (!total) continue;
    const pos = new Int16Array(total * 3), tag = new Uint8Array(total * 2);
    const edge = new Int16Array(total * 4), wall = new Int16Array(total * 4);
    const Index = total > 65535 ? Uint32Array : Uint16Array;
    const idx = new Index((total - count * 2) * 3);
    let q = 0, used = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, top = 0, bottom = Infinity;
    for (; shape < end; shape++) {
      const n = size[shape], z = base[shape], t = z + height[shape], seed = shape * 97 % 251;
      const ring = xy.subarray(vertex * 2, (vertex + n) * 2);
      top = Math.max(top, t);
      bottom = Math.min(bottom,z-60);
      let area = 0;
      for (let j = 0, k = n * 2 - 2; j < n * 2; k = j, j += 2)
        area += ring[k] * ring[j+1] - ring[j] * ring[k+1];
      for (let j = 0; j < n; j++) {
        const e = q + j, a = j * 2, b = (j + 1) % n * 2;
        const x = ring[a] - C0, y = ring[a+1] - C0;
        pos[e*3] = x; pos[e*3+1] = y; pos[e*3+2] = t;
        tag[e*2] = use[shape]; tag[e*2+1] = seed;
        const f = e * 4, from = area > 0 ? f : f+2, to = area > 0 ? f+2 : f;
        edge[from] = x; edge[from+1] = y;
        edge[to] = ring[b] - C0; edge[to+1] = ring[b+1] - C0;
        wall[f] = z - 60; wall[f+1] = t; wall[f+2] = use[shape]; wall[f+3] = seed;
        x0 = Math.min(x0,x); y0 = Math.min(y0,y); x1 = Math.max(x1,x); y1 = Math.max(y1,y);
      }
      // Earcut emits counterclockwise roof triangles for either winding.
      const tris = earcut(ring, null, 2);
      for (const i of tris) idx[used++] = q + i;
      vertex += n;
      q += n;
    }
    groups.push({ pos, tag, edge, wall, idx: idx.subarray(0,used), bounds: [x0,y0,x1,y1,top/10,bottom/10] });
  }
  if (shape !== h.n || vertex !== h.v) throw Error('Incomplete color blocks');
  return groups;
}
