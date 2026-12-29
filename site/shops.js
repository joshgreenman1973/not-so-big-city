// Storefronts near the camera: loads each tile's shops, picks a look for each one, letters its sign and opens and closes it by the clock.
// Names and places come from public records. Colors, awnings, windows and what's inside are invented, by kind of shop.
import * as THREE from './vendor/three.module.min.js';
import { KIND, ALLDAY, hash, frac, span, isOpen } from './hours.js';
export { KIND };
// what an unnamed shop's sign says, and what the card calls it
const WORD = { restaurant: 'Restaurant', cafe: 'Cafe', quick: 'Food to go', bar: 'Bar', deli: 'Deli', market: 'Food market', pharmacy: 'Pharmacy', bank: 'Bank', salon: 'Salon', laundry: 'Laundry', phones: 'Electronics', liquor: 'Wine & Liquor', home: 'Home & Hardware', clinic: 'Medical', office: 'Office', gym: 'Fitness', smoke: 'Smoke shop', auto: 'Auto', produce: 'Fruit & Flowers', theater: 'Theater', shop: 'Shop', clothes: 'Shop' };
const CARD = { restaurant: 'restaurant', cafe: 'cafe or bakery', quick: 'takeout food', bar: 'bar', deli: 'deli or convenience store', market: 'food market', pharmacy: 'pharmacy', bank: 'bank', salon: 'salon or barber', laundry: 'laundry, tailor or shoe repair', phones: 'phones or electronics', liquor: 'wine, liquor or beer', home: 'hardware or home goods', clinic: 'medical, dental or eye care', office: 'office', gym: 'gym', smoke: 'smoke shop', auto: 'car sales or service', produce: 'produce or flowers', theater: 'theater', shop: 'shop', clothes: 'shop' };
// usual hours by kind, for shops without posted ones: weekday, Saturday, Sunday. Working assumptions
const GATE = { deli: .75, shop: .75, phones: .9, clothes: .5, liquor: .9, salon: .6, pharmacy: .5, laundry: .6, restaurant: .3, cafe: .32, quick: .5, bar: .4, clinic: .4, office: .25, gym: .1, home: .75, smoke: .9, auto: 1, produce: .85, market: .5, unknown: .6 };
const AWN = { deli: .6, quick: .38, restaurant: .36, cafe: .42, laundry: .55, liquor: .42, salon: .45, produce: .65, shop: .4, pharmacy: .25, clothes: .22, market: .28, phones: .3, bar: .2, clinic: .4, office: .32, home: .4, smoke: .32, unknown: .3, vacant: .12 };
// sign and lettering colors
const LOUD = [[0xb3261e, 0xffffff], [0x1f4e8c, 0xffffff], [0xf0bf2c, 0x1b1b1b], [0xf3f0e6, 0xb3261e], [0x15683f, 0xffffff], [0xf3f0e6, 0x1f4e8c], [0x1c1c1e, 0xffd34a], [0xd9541e, 0xffffff]], DARK = [[0x17181a, 0xf5efe0], [0x1e2b26, 0xf2e6c4], [0x3a1417, 0xf4e3c8], [0x1b2638, 0xf5efe0], [0x33241a, 0xf0d9a8], [0xf1ece0, 0x26211c], [0x24211f, 0xe9b872], [0x5a2a1c, 0xfaf0dc]], PLAIN = [[0xf2efe7, 0x232323], [0x222326, 0xf4f1ea], [0xe7e2d6, 0x2f4a3f], [0x2d3b4d, 0xffffff], [0xd8d2c4, 0x43302a], [0x44525a, 0xffffff], [0xf6f4ee, 0x8b2331], [0x6b7d74, 0xffffff]], COOL = [[0x1f4e8c, 0xffffff], [0xf4f4f0, 0x1f5fa8], [0xf4f4f0, 0x16704a], [0x16704a, 0xffffff], [0xf4f4f0, 0xb3261e], [0x2a5d84, 0xffffff], [0x3d3f43, 0xffffff]], NEON = [[0x141418, 0x8dfb6a], [0x141418, 0xff5fc8], [0x201436, 0xffffff], [0x141418, 0x5ad1ff], [0x0f4d2e, 0xffffff], [0xb3261e, 0xffffff]];
const SIGN = { restaurant: DARK, bar: DARK, cafe: [...PLAIN, ...DARK.slice(0, 4)], quick: LOUD, deli: LOUD, market: LOUD, produce: LOUD, liquor: [...LOUD, ...DARK], shop: LOUD, phones: LOUD, smoke: NEON, pharmacy: COOL, clinic: COOL, bank: COOL, laundry: COOL, salon: [...PLAIN, ...NEON.slice(1, 3)], clothes: PLAIN, home: [...LOUD, ...COOL], office: PLAIN, gym: DARK, auto: LOUD, theater: DARK, unknown: PLAIN, vacant: [[0x9a968c, 0x6d6a63], [0x7d7f80, 0x9a9a98], [0x8b8371, 0x6b6556]] };
const CLOTH = { deli: [0xa3231d, 0xe0b02c, 0x1a6b43, 0x20508f, 0xc8501f], food: [0x1f3b2c, 0x5b1a22, 0x1c1d20, 0x22334d, 0x7a2f1d, 0x4b4f3a, 0xb8231f], rest: [0x5b1a22, 0x1f4a7a, 0x1f3b2c, 0x2b2d30, 0x7b6a52, 0x8f2a2a, 0x39576a] };
const FONT = ['800 49px "DM Sans",sans-serif', '700 49px "Helvetica Neue",Arial,sans-serif', '400 50px Gloock,Georgia,serif', '700 47px Georgia,"Times New Roman",serif', '400 54px Impact,"Arial Narrow",sans-serif', '400 50px "Snell Roundhand","Brush Script MT",cursive'];
const FACE = { restaurant: [2, 3, 0, 5, 1], bar: [2, 3, 4, 0], cafe: [0, 2, 5, 3], deli: [1, 4, 1, 0], quick: [4, 1, 0], market: [1, 4, 0], salon: [5, 2, 0, 1], clothes: [0, 2, 0], theater: [4, 2], produce: [1, 5, 3], home: [4, 1], auto: [4, 1], office: [0, 3], clinic: [1, 0], bank: [0, 1, 3] };
const CASE = { deli: .75, quick: .6, auto: .8, home: .7, phones: .6, bar: .45, clothes: .5, smoke: .6, market: .6, restaurant: .35 };
const N = 2048, CELL = 72, BASE = 54;
// position is (across, up, 10 x part + out), each 0 to 1; shopfront.js turns it into meters
const FRONT = (() => {
  const P = [], M = [], I = [], q = (part, n, ...c) => { const s = P.length / 3; for (const [x, y, z] of c) { P.push(x, y, part * 10 + z); M.push(...n); } for (let i = 2; i < c.length; i++) I.push(s, s + i - 1, s + i); };
  const box = part => { q(part, [0, 0, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]); q(part, [0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]); q(part, [0, -1, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]); q(part, [-1, 0, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]); q(part, [1, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]); };
  q(0, [0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]); box(1);
  q(2, [0, 0, 1], [0, 0, 0], [1, 0, 0], [1, .5, 0], [0, .5, 0]); q(2, [0, 1, 0], [0, .5, 0], [1, .5, 0], [1, 1, 0], [0, 1, 0]); for (const x of [0, 1]) { const n = [x ? 1 : -1, 0, 0]; q(2, n, [x, 0, 0], [x, .5, 0], [x, .5, 1]); q(2, n, [x, .5, 0], [x, 1, 0], [x, 1, 1], [x, .5, 1]); q(3, n, [x, 0, 0], [x, 0, 1], [x, 1, 1], [x, 1, 0]); }
  box(4); q(5, [0, 1, 0], [0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]); q(5, [0, 0, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]); q(5, [-1, 0, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]); q(5, [1, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]);
  return { p: new THREE.BufferAttribute(new Float32Array(P), 3), n: new THREE.BufferAttribute(new Float32Array(M), 3), i: new THREE.BufferAttribute(new Uint16Array(I), 1) };
})();
const FLAT = { p: new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3), n: new THREE.BufferAttribute(new Float32Array(12), 3), i: new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1) };
export function shops({ U, R, inst }) {
  const data = new Uint8Array(N * N), tex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType), G = new Map(), live = new Set(); let X = 0, Y = 0, full = false, stamp = '', have = null;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); tex.unpackAlignment = 1; U.uGlyph = { value: tex };
  const cv = document.createElement('canvas'); cv.width = 220; cv.height = CELL; const cx = cv.getContext('2d', { willReadFrequently: true });
  function letter(f, c) { // one letter, drawn once and kept
    const k = f + c; if (G.has(k)) return G.get(k); cx.font = FONT[f]; const adv = cx.measureText(c).width; if (c === ' ' || full) { const g = { w: 0, adv }; G.set(k, g); return g; }
    const w = Math.min(216, Math.ceil(adv) + 12); if (X + w > N) { X = 0; Y += CELL; } if (Y + CELL > N) { full = true; return { w: 0, adv }; } cx.fillStyle = '#000'; cx.fillRect(0, 0, 220, CELL); cx.fillStyle = '#fff'; cx.textBaseline = 'alphabetic'; cx.fillText(c, 6, BASE);
    const im = cx.getImageData(0, 0, w, CELL).data; for (let y = 0; y < CELL; y++) for (let x = 0; x < w; x++) data[(Y + y) * N + X + x] = im[(y * w + x) * 4]; const g = { x: X, y: Y, w, adv }; X += w; G.set(k, g); tex.needsUpdate = true; return g;
  }
  const wide = (f, s) => { let a = 0; for (const c of s) a += letter(f, c).adv; return a; };
  function build(D, t, ids) {
    const n = D.b.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4), S = new Float32Array(n * 4), E = new Float32Array(n), list = [], L = [];
    let count=0;
    for (let i = 0; i < n; i++) {
      const code = D.k[i], kind = KIND[code & 31], name = D.n[i], corner = !!(code & 64), shed = !!(code & 128), own = hash(D.b[i] + '|' + name + '|' + (name || corner ? '' : i)), style = name ? hash(name) : own, r = k => frac(own, k), c = k => frac(style, k), w = D.w[i] / 20, h = D.h[i] / 20, x = D.x[i] / 50 - 250, y = D.y[i] / 50 - 250, z = D.z[i] / 50, a = D.a[i] / 1000;
      const s = { i, kind, name, corner, store:true, x:t.x+x, y:t.y+y, a,w,h, bin: D.b[i], src: D.s[i], t: D.t[i], r, all: r(23) < (ALLDAY[kind] || 0), g: r(24) < (GATE[kind] || 0) ? kind === 'auto' || r(25) < .42 ? 1 : 2 : 0 }; list.push(s);
      // Museum businesses have records, but no individual shopfront on
      // the outside of the rotunda. Keep their hours in the building card.
      if (s.bin===1046946) { s.i=-1; continue; }
      const slot=s.i=count++;
      const awn = !shed && h > 2.95 && kind !== 'auto' && c(1) < (AWN[kind] || 0), group = kind === 'deli' || kind === 'produce' || kind === 'market' || kind === 'quick' ? 'deli' : kind === 'restaurant' || kind === 'cafe' || kind === 'bar' ? 'food' : 'rest', cloth = CLOTH[group][Math.floor(c(2) * CLOTH[group].length)], stripe = awn && group !== 'rest' && c(3) < (group === 'food' ? .28 : .18), pal = SIGN[kind] || PLAIN, [bg, fg] = pal[Math.floor(c(4) * pal.length)], barber = kind === 'salon' && /barber/i.test(name), light = (group === 'deli' || pal === LOUD || pal === COOL) && c(5) < .7;
      const blade = !shed && w > 3.4 && (barber || h * (awn ? 1 : .8) - (awn ? .14 : 0) > 3.1) && (barber || kind === 'pharmacy' && c(6) < .7 || group === 'food' && c(6) < .3) && !corner, door = w < 4.4 ? r(7) < .5 ? 0 : 2 : Math.floor(r(7) * 3), stand = !!(code & 32) && !corner && w > 3.6, band = awn ? .14 : clampN(h * .19, .42, .95), hs = h - band;
      A.set([x, y, z, a], slot * 4); B.set([w, h, hs, (awn ? 1 : 0) | (stripe ? 2 : 0) | (stand ? 4 : 0) | (blade ? 8 : 0) | (corner ? 1 : door) << 4 | (light ? 256 : 0)], slot * 4); C.set([bg, cloth, code & 31, r(8)], slot * 4); E[slot] = ids.get(D.b[i]) ?? -99;
      // lettering
      const put = (txt, f, em, Xc, Yc, lean, out, col, how, sh) => { const k = em / 50; let u = Xc - wide(f, txt) * k / 2; for (const ch of txt) { const g = letter(f, ch); if (g.w) L.push([x, y, z, a, g.x, g.y, g.w, CELL, u - 6 * k, Yc - 36.6 * k, k, lean, col, how, out, 0, slot, sh]); u += g.adv * k; } };
      const faces = FACE[kind] || [1, 0, 4], f = faces[Math.floor(c(9) * faces.length)]; let txt = name || WORD[kind] || ''; if (txt && c(10) < (CASE[kind] ?? .4) && f !== 5) txt = txt.toUpperCase();
      if (txt) { const max = w * .9, room = awn ? Math.min(.85, h - 2.5) * 1.05 : band; let em = Math.min(room * (awn ? .62 : .74), .8); const fit = () => max / (wide(f, txt) / 50); while (fit() < .2 && txt.includes(' ')) txt = txt.slice(0, txt.lastIndexOf(' ')).replace(/[\s&,\-/]+$/, ''); em = Math.min(em, fit());
        if (em > .1) { if (awn) { const dr = Math.min(.85, h - 2.5), run = 1.07, th = Math.atan2(run, dr), mid = h - .04 - dr * .54; put(txt, f, em, 0, mid, th, 0, stripe ? 0x1c1a18 : fg === 0x1b1b1b || fg === 0x232323 || fg === 0x26211c ? 0xf6efdd : pal === DARK || pal === LOUD ? 0xf8f1df : 0xffffff, 0, 1); const q = L.length; for (let k = q - 1; k >= 0 && L[k][16] === i; k--) { const v = L[k][9]; L[k][14] = .08 + (h - .04 - v) * run / dr + .03; } } else put(txt, f, em, 0, hs + band / 2, 0, .225, fg, light ? 1 : c(11) < .4 ? 1 : 0, 1); } }
      if (blade && !barber && kind !== 'pharmacy' && txt) { const ch = [...txt][0], Y0 = hs - .48, k = .62 / 50, g = letter(f, ch); if (g.w) for (const sd of [1, -1]) { const X0 = w * .5 - .45 + sd * .075, ca = Math.cos(a), sa = Math.sin(a), Z0 = .675; L.push([x + ca * X0 + sa * Z0, y + sa * X0 - ca * Z0, z, a + sd * Math.PI / 2, g.x, g.y, g.w, CELL, -(g.adv / 2 + 6) * k, Y0 - 36.6 * k, k, 0, fg, 1, 0, 0, slot, 1]); } }
      if (['deli', 'phones', 'salon', 'laundry', 'smoke', 'liquor', 'quick', 'home'].includes(kind) && !corner && w > 3.8 && r(12) < .5) { const xo = door === 0 ? w * .5 - 1.1 : -w * .5 + 1.1; if (door !== 1 || w > 5) put('OPEN', 0, .24, xo, 1.86, 0, .085, r(13) < .7 ? 0xff3b30 : 0x3fb4ff, 2, 2); }
      if (kind === 'vacant' && r(12) < .45 && w > 3) put('FOR RENT', 1, .3, w > 4.6 ? -w * .5 + 1.7 : 0, 1.5, 0, .085, 0xa82018, 0, 1);
    }
    const m = L.length, a = n => new Float32Array(m * n), gA = a(4), gB = a(4), gC = a(4), gF = a(4), gL = a(2), ref = new Int32Array(m), how = new Uint8Array(m); L.forEach((q, i) => { gA.set(q.slice(0, 4), i * 4); gB.set(q.slice(4, 8), i * 4); gC.set(q.slice(8, 12), i * 4); gF.set(q.slice(12, 16), i * 4); ref[i] = q[16]; how[i] = q[17]; });
    const I = (v, k) => new THREE.InstancedBufferAttribute(v, k), aD = I(S, 4), aL = I(gL, 2), at = { aA: I(A, 4), aB: I(B, 4), aC: I(C, 4), aD, aE: I(E, 1) };
    const T = { list, front: inst(FRONT, at, count), glow: inst(FLAT, { aA: at.aA, aB: at.aB, aC: at.aC, aD }, count), sign: m ? inst(FLAT, { aA: I(gA, 4), aB: I(gB, 4), aC: I(gC, 4), aF: I(gF, 4), aL }, m) : null };
    let previousLate;
    T.set = (min, d) => {
      const late = min > 990 || min < 150;
      let changed = false;
      for (const s of list) {
        const o = isOpen(s, min, d), i = s.i * 4;
        if (s.open===o && late===previousLate) continue;
        changed = true;
        s.open = o;
        if (s.i<0) continue;
        S[i] = o ? 1 : 0; S[i + 1] = s.kind === 'vacant' ? 0 : o ? 1 : late && s.r(26) < .45 ? .85 : 0; S[i + 2] = o ? 0 : s.kind === 'vacant' ? s.r(27) < .4 ? 1 : 0 : s.g; S[i + 3] = o ? 1 : s.kind === 'vacant' ? 0 : s.r(28) < .3 ? .16 : .02;
      }
      previousLate=late;
      if (!changed) return;
      for (let i = 0; i < m; i++) { const j = ref[i] * 4; gL[i * 2] = how[i] > 1 ? 1 : S[j + 1]; gL[i * 2 + 1] = how[i] > 1 ? S[j] : 1; } aD.needsUpdate = aL.needsUpdate = true; };
    return T;
  }
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const me = {
    ready: Promise.all([fetch('shops/index.json').then(r => r.json()).then(d => { have = new Set(d.tiles); }), document.fonts?.load(FONT[0]).catch(() => { }), document.fonts?.load(FONT[2]).catch(() => { })]).then(() => { me.on = true; }), on: false, has: k => have?.has(k),
    add: (D, t, ids, min, d) => { const T = build(D, t, ids); T.set(min, d); live.add(T); return T; }, remove: T => live.delete(T),
    // new states each quarter hour
    clock(min, d) { const k = d + '|' + Math.floor(min / 15); if (k === stamp) return false; stamp = k; for (const T of live) T.set(min, d); return live.size > 0; },
    word: s => s.kind === 'vacant' ? 'Vacant storefront' : s.kind === 'unknown' ? 'Storefront, name not on record' : s.name || (WORD[s.kind] || 'Shop') + ', name not on record', kind: s => CARD[s.kind] || '', span, SRC: ['OpenStreetMap', 'restaurant inspections', 'state food store licenses', 'consumer licenses', 'the storefront registry', 'state liquor licenses'], get letters() { return G.size; }, get full() { return full; }
  };
  return me;
}
