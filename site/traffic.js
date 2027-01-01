// The street: moving and parked vehicles, street lights, traffic lights, hydrants and other fixtures near the view.
import * as THREE from './vendor/three.module.min.js';
import { streetVS, streetFS, poolVS, poolFS, glintVS, glintFS, shadeVS, shadeFS, stripeVS, stripeFS } from './shaders.js';
import { model } from './props.js';
import { bikeLanes } from './cycle.js';
import { shape, DETAIL } from './fleet.js';
import { sweepers } from './sweepers.js';
import { statues } from './statues.js';
import { flow, unpack, light, walk, plan as timing, LONG, WIDE } from './flow.js';
import { sheet } from './sheet.js';
import { curbs } from './curbs.js';
import { signs as roadsigns } from './roadsigns.js';
import { entrances } from './entrances.js';
import { riders } from './riders.js';
import { hails, fares } from './hail.js';
import { vendors } from './vendors.js';
import { streetlife } from './streetlife.js';
import { parks } from './parks.js';
// courts and playgrounds: most of each piece drawn at once
const PARK = { hoop: 160, hwall: 420, tnet: 90, vnet: 16, backstop: 30, sgoal: 30, fgoal: 16, pdeck: 420, proof: 260, pslide: 160, psteps: 170, pclimb: 80, plow: 160, swing: 130, swingtot: 24, spray: 30, pingpong: 16, pbench: 420, pbench0: 120 };
const NAMES = ['car', 'truck', 'cycle', 'suv', 'van', 'pickup', 'tractor', 'moto', 'school', 'ambulance', 'engine', 'ladder', 'police', , , 'plow'], BODY = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0xf1f1ec, 0xb3141b, 0xb3141b, 0xf3f4f5, 0, 0, 0xf1f1ee];
const colors = [0x313946, 0xe9eae7, 0xbcc4ca, 0x545c61, 0xe6e5dc, 0x707680, 0x252831, 0x923b33, 0x385277, 0x56716c, 0x353c44, 0xabb6bc];
const random = i => { i = Math.imul(i ^ (i >>> 16), 0x21f0aaad); i = Math.imul(i ^ (i >>> 15), 0x735a2d97); return ((i ^ (i >>> 15)) >>> 0) / 4294967296; };
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), C0 = 24000;
export function profile(values, seconds) { const h = seconds / 3600 - .5, i = Math.floor(h), t = h - i; return values[(i + 24) % 24] * (1 - t) + values[(i + 25) % 24] * t; }

// field in the street files: [shape, box that switches it, metres it can be seen, paint, most drawn, what a tap says]
const CITY = 'NYC Open Data';
const FIX = {
  racks: ['rack', 'fixtures', 200, 0x8b959a, 480, ['Bike rack', 'City DOT list, ' + CITY + '.']],
  baskets: ['bin', 'fixtures', 220, 0x325343, 480, ['Litter basket', 'Sanitation Department list, ' + CITY + '.']],
  hydrants: ['hydrant', 'hydrants', 260, 0x1d2022, 700, ['Fire hydrant', 'Department of Environmental Protection list, ' + CITY + '.']],
  links: ['link', 'fixtures', 420, 0, 120, ['LinkNYC kiosk', 'City list of working kiosks, ' + CITY + '. What its screens show is made up.']],
  links5: ['link5', 'fixtures', 700, 0, 40, ['Link5G kiosk', 'A 32-foot pole with Wi-Fi, a tablet and room for 5G antennas. City list of working kiosks, ' + CITY + '.']],
  links5ad: ['link5a', 'fixtures', 700, 0, 40, ['Link5G kiosk with screens', 'City list of working kiosks, ' + CITY + '. What its screens show is made up.']],
  phones: ['phone', 'fixtures', 300, 0, 6, ['Public pay phone', 'One of the last on the city’s list, ' + CITY + '.']],
  bollards: ['bollard', 'fixtures', 200, 0xf2f2ee, 700, ['Protected bike lane', 'The lane is on the city’s bike route map, ' + CITY + '. Its exact width, the painted buffer and the posts are drawn by rule.']],
  shelters: ['shelter', 'fixtures', 480, 0, 120, ['Bus shelter', 'City DOT list, ' + CITY + '.']],
  benches: ['bench', 'fixtures', 220, 0, 200, ['Bench', 'City DOT list, ' + CITY + '.']],
  meters: ['meter', 'fixtures', 220, 0x2f6f4d, 300, ['Parking meter', 'City DOT list of working meters, ' + CITY + '.']],
  alarms: ['alarm', 'fixtures', 260, 0xb3261c, 200, ['Fire alarm box', 'Fire Department list, ' + CITY + ', 2019. Some may be gone.']],
  newsstands: ['newsstand', 'fixtures', 420, 0x8d6f4a, 60, ['Newsstand', 'City list, ' + CITY + '.']],
  fountains: ['fountain', 'fixtures', 200, 0, 200, ['Drinking fountain', 'Parks Department list, ' + CITY + '.']],
  docks: ['dock', 'fixtures', 260, 0x1c63b7, 1200, ['Citi Bike dock', 'Citi Bike publishes each station’s place and number of docks. The row is lined up with the nearest curb, so its exact spot is an estimate. Which docks hold a bike is a guess.']],
  stops: ['stop', 'fixtures', 260, 0x1c4fa1, 260, ['Bus stop', 'MTA timetable files.']],
  lamps: ['lamp', 'lights', 380, 0, 1500, ['Street light', 'A mapped position, from OpenStreetMap or the city’s list of poles reserved for phone antennas. The pole’s style is generic.']],
  guess: ['lamp', 'lights', 380, 0, 0, ['Street light, estimated', 'The city doesn’t publish where its street lights are. This one is spaced by rule along the road.']]
};
const PLOW = ['Snowplow', 'A Sanitation Department salt spreader with a plow on the front. Plows are out whenever snow is falling here, most often on the streets the department calls critical. How many there are and where each one goes are guesses.'];
export function traffic({ R, U, work, cam, poke, small, notify, groundZ, busBatch }) {
  const scene = new THREE.Scene(), under = new THREE.Scene(), cache = new Map(), loading = new Set(), bad = new Map(), depth = { value: null }, nf = { value: null };
  const blink = { value: 0 }, uniforms = { ...U, uD: depth, uNF: nf, uBlink: blink }, raw = o => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, ...o });
  const uSheet = { value: sheet() }, fixed = raw({ defines: { FIXTURE: 1 }, uniforms: { ...uniforms, uSheet }, vertexShader: streetVS, fragmentShader: streetFS });
  const material = raw({ vertexShader: streetVS, fragmentShader: streetFS }), batches = {}, k = small ? .6 : 1;
  function batch(g, m, max, into, names = ['pose', 'paint']) { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; const values = names.map(name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }); into.add(mesh); return { g, mesh, values, max, n: 0 }; }
  const sizes = { ebike: 300, ebikeP: 220, moped: 80, mopedP: 60, car: 1800, suv: 2600, van: 700, pickup: 420, truck: 600, tractor: 160, trailer: 160, school: 160, moto: 260, ambulance: 60, engine: 60, ladder: 60, police: 60, sweeper: 40, plow: 90, cycle: 550, dot: 4500, dotsuv: 7500, dotpickup: 1500, taxi: 1400, dockbike: 700, glow: 3500, head: 760, walk: 760, mast3: 170, mast5: 260, mast6: 160, post: 260, entry: 90, entryup: 60, lift: 24, cartgrill: 90, cartcoffee: 50, cartdog: 40, cartfruit: 60, cartices: 40, foodtruck: 24, icetruck: 16, cafeset: 700, brolly: 420, planter: 500, roadcafe: 50, roadcafe2: 20, gate: 260, ...PARK }; for (const [shape, , , , max] of Object.values(FIX)) if (max) sizes[shape] = max;
  const fixtures = new Set(['head', 'walk', 'mast3', 'mast5', 'mast6', 'post', 'glow', 'dockbike', 'entry', 'entryup', 'lift', 'cartgrill', 'cartcoffee', 'cartdog', 'cartfruit', 'cartices', 'foodtruck', 'icetruck', 'cafeset', 'brolly', 'planter', 'roadcafe', 'roadcafe2', 'gate', ...Object.keys(PARK), ...Object.values(FIX).map(t => t[0])]);
  for (const [type, max] of Object.entries(sizes)) batches[type] = batch(DETAIL.includes(type) ? shape(type, true) : model(type), fixtures.has(type) ? fixed : material, Math.round(max * (type.startsWith('dot') ? 1 : k)), scene); // from farther off, the same bodies with the small parts left out
  for (const t of DETAIL) batches[t + '+'] = batch(shape(t), material, small ? 70 : 150, scene);
  // A bicycle and a tractor-trailer need different clearance at eye level.
  // Cache the actual extent once per model, independent of instance count.
  for (const b of Object.values(batches)) if (b.mesh.material===material) {
    b.bounds=new THREE.Box3().setFromBufferAttribute(b.g.attributes.position).expandByScalar(.16);
  }
  const fine = small ? 3600 : 12100, DOT = { car: 'dot', suv: 'dotsuv', taxi: 'dotsuv', pickup: 'dotpickup' }, close = (t, d2, cab) => d2 > fine ? cab ? 'taxi' : t : cab ? 'taxi+' : DETAIL.includes(t) ? t + '+' : t; // within 110 metres, or 60 on a phone
  const flat = (w, h, d) => { const b = new THREE.BoxGeometry(w, h, d), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', b.attributes.position); g.setIndex(b.index); return g; };
  // light falling on the ground and walls around each lamp; and the soft dark patch under each vehicle
  const pool = batch(flat(2, 2, 2), raw({ vertexShader: poolVS, fragmentShader: poolFS, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), small ? 60 : 170, under, ['pose']);
  const shade = batch(new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), raw({ vertexShader: shadeVS, fragmentShader: shadeFS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), small ? 900 : 2600, under);
  const glints = batch(flat(2,2,2),raw({vertexShader:glintVS,fragmentShader:glintFS,
    side:THREE.BackSide,transparent:true,depthTest:false,depthWrite:false,
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
    blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}),small?72:150,under);
  glints.mesh.renderOrder=1;
  const all = [...Object.values(batches), pool, shade, glints];
  const paint = raw({ uniforms: { ...uniforms, uSheet }, vertexShader: stripeVS, fragmentShader: stripeFS, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  // Lane lines for one block of the map: dashes between lanes, solid edges on highways, a yellow line down the middle of two-way streets, stop lines at traffic lights.
  function stripe(data) {
    const P = [], W = [], T = [], I = [], links = new Map(); for (const r of data.paths) if (r.links.length) links.set(r.chain, [...(links.get(r.chain) || []), ...r.links]);
    const point = (x, y, z, nx, ny, s, k, h) => { P.push(x - C0, y - C0, z, x - C0, y - C0, z); W.push(nx, ny, -nx, -ny); T.push(s, k, h, s, k, h); return P.length / 3 - 2; };
    const line = (r, lat, style, a, b, half = .07, zero = 0) => { // along the road at one distance from its center, from a to b metres
      const D = r.distances, p = r.points; a = Math.max(a, r.start); b = Math.min(b, r.start + r.length); if (b - a < .6) return; let last = -1; const at = s => { const u = s - r.start; let k = 1; while (k < D.length - 1 && D[k] <= u) k++; const j = k * 3, L = D[k] - D[k - 1] || 1, f = (u - D[k - 1]) / L, dx = (p[j] - p[j - 3]) / L, dy = (p[j + 1] - p[j - 2]) / L; const i = point(p[j - 3] + (p[j] - p[j - 3]) * f + dy * lat, p[j - 2] + (p[j + 1] - p[j - 2]) * f - dx * lat, p[j - 1] + (p[j + 2] - p[j - 1]) * f, dy, -dx, s - zero, style, half); if (last >= 0) I.push(last, last + 1, i, last + 1, i + 1, i); last = i; };
      at(a); for (let k = 1; k < D.length - 1; k++) if (r.start + D[k] > a + .3 && r.start + D[k] < b - .3) at(r.start + D[k]); at(b);
    };
    for (const r of data.paths) {
      const fast = r.kind === 3, both = r.first > 1 && !fast; if (!r.kind || r.kind > 3) continue;
      const end = r.start + r.length, mine = links.get(r.chain) || [], mid = r.red === 3 && r.w > 4.2, left = mid ? .1 : r.first - r.w / 2, right = r.first + (r.lanes - .5) * r.w, gaps = r.marks.filter(m => m.n > 1 || !fast).map(m => [m.s - m.back, m.s + m.back]); for (const q of r.veils) gaps.push([q.s, q.e]);
      const runs = more => { let a = r.start, out = []; for (const [p, q] of [...gaps, ...more].sort((x, y) => x[0] - y[0])) { if (p > a) out.push([a, p]); a = Math.max(a, q); } if (a < end) out.push([a, end]); return out; };
      const joint = mine.filter(l => l.role === 3).map(l => [l.s - 38, l.s + 5]).concat(mine.filter(l => l.role === 4).map(l => [l.s - 5, l.s + 38])), mouth = side => mine.filter(l => (l.role === 5 || l.role === 6) && l.right === side).map(l => l.role === 5 ? [l.s - 60, l.s + 12] : [l.s - 12, l.s + 60]);
      for (let L = 1; L < r.lanes && !mid; L++) { const edge = r.red && (r.red === 3 ? L === 1 : L === r.lanes - r.red); for (const [a, b] of runs(joint)) line(r, left + L * r.w, edge ? 0 : 1, a, b, edge ? .1 : .07); }
      if (r.red) for (let L = 0; L < r.lanes; L++) if (r.red === 3 ? !L : L >= r.lanes - r.red) for (const [a, b] of runs(joint)) { const y = r.first + L * r.w; line(r, y, 8, a, b, mid ? 1.62 : r.w / 2 - .12); for (let s = a + 7; s < b - 9; s += 55) line(r, y, 9, s, s + 6.9, Math.min(1.25, r.w * .4), s); }
      if (fast) { for (const [a, b] of runs([...joint, ...mouth(true)])) line(r, right + .12, 0, a, b); for (const [a, b] of runs([...joint, ...mouth(false)])) line(r, left - .12, 2, a, b); }
      else if (both && (r.lanes > 1 || r.kind > 1 || r.middle)) for (const [a, b] of runs([])) line(r, .13, 2, a, b, .055);
      for (const m of r.marks) if ((m.n > 1 || m.off >= 0) && m.s - m.back > r.start + 1 && m.s - m.back < end) { const s = m.s - m.back + .4, D = r.distances, p = r.points, u = s - r.start; let k = 1; while (k < D.length - 1 && D[k] <= u) k++; const j = k * 3, L = D[k] - D[k - 1] || 1, f = Math.min(1, (u - D[k - 1]) / L), dx = (p[j] - p[j - 3]) / L, dy = (p[j + 1] - p[j - 2]) / L, x = p[j - 3] + (p[j] - p[j - 3]) * f, y = p[j - 2] + (p[j + 1] - p[j - 2]) * f, z = p[j - 1] + (p[j + 2] - p[j - 1]) * f, i = point(x + dy * left, y - dx * left, z, dx, dy, 0, 0, .17); point(x + dy * right, y - dx * right, z, dx, dy, 0, 0, .17); I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    }
    data.bollards = []; for (const r of data.paths) if (r.kind && r.bike === 2) {
      const D = r.distances, p = r.points, end = r.start + r.length, cut = r.marks.map(m => [m.s - m.back - .6, m.s + m.back + .6]).sort((a, b) => a[0] - b[0]), parts = []; let a = r.start; for (const [q, w] of cut) { if (q > a) parts.push([a, q]); a = Math.max(a, w); } if (a < end) parts.push([a, end]);
      const y = r.side, one = r.lane < 3, half = r.lane ? one ? .8 : .7 : .75, c = y > 0 ? -1 : 1, spot = (s, lat) => { const u = s - r.start; let k = 1; while (k < D.length - 1 && D[k] <= u) k++; const j = k * 3, L = D[k] - D[k - 1] || 1, f = (u - D[k - 1]) / L, dx = (p[j] - p[j - 3]) / L, dy = (p[j + 1] - p[j - 2]) / L; return [p[j - 3] + dx * L * f + dy * lat, p[j - 2] + dy * L * f - dx * lat, p[j - 1] + (p[j + 2] - p[j - 1]) * f, dx, dy]; };
      for (const [q, w] of parts) { if (w - q < 5) continue;
        if (r.lane) { line(r, y, 4, q, w, half); if (r.lane < 5) { line(r, y + c * (half + .45), 5, q, w, .36); line(r, y + c * (half + .02), 0, q, w); line(r, y + c * (half + .86), 0, q, w); const every = r.lane % 2 ? 0 : 6; for (let s = q + 2; s < w - 1; s += every || (s < q + 7 ? 2.5 : 1e9)) { const [X, Y, Z, dx, dy] = spot(s, y + c * (half + .45)); data.bollards.push(Math.round(X * 10), Math.round(Y * 10), Math.round(Z * 10), Math.round(Math.atan2(dy, dx) * 1000)); } } else line(r, y - Math.sign(y) * -.7, 6, q, w, .05); }
        else { line(r, y - .78, 0, q, w); line(r, y + .78, 0, q, w); }
        for (let s = q + 5; s < w - 6; s += 70) line(r, y, 7, s, s + 3.6, .5, s);
      }
    }
    // A single quad per zebra crossing. Use two boundary lines on quieter streets.
    for (const [x,y,z,u,v,w,signal] of data.crosswalks || []) {
      const L = Math.hypot(u-x,v-y), nx = (y-v)/L, ny = (u-x)/L;
      const strip = (offset, width, style) => {
        const i = point(x*.1+nx*offset, y*.1+ny*offset, z*.1, nx, ny, 0, style, width);
        const j = point(u*.1+nx*offset, v*.1+ny*offset, w*.1, nx, ny, L*.1, style, width);
        I.push(i,i+1,j,i+1,j+1,j);
      };
      if (signal) strip(0,1.62,3);
      else { strip(-1.32,.105,0); strip(1.32,.105,0); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('way', new THREE.BufferAttribute(new Float32Array(W), 2)); g.setAttribute('tone', new THREE.BufferAttribute(new Float32Array(T), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
    const mesh = new THREE.Mesh(g, paint); mesh.renderOrder = -1; mesh.visible = I.length > 0; mesh.frustumCulled = false; under.add(mesh); return mesh;
  }
  const signs = curbs({ scene, under, stripe, work, poke, uniforms, small }), plates = roadsigns({ scene, work, poke, uniforms, small }), stairs = entrances({ scene, uniforms, poke, small }), carts = vendors({ scene, uniforms, poke, small }), courts = parks({ under, paint, poke, small }), life = streetlife({ under, paint, poke, small, F: () => F });
  let shown = 0, own = [[1, 'car']], urgent = null, meta, tiles, paths = [], last = '', lastChart = '', cx, cy, radius = 0, fresh = false, ex, ey, ez, leap = 0;
  const F = flow({ colors: colors.length }); const D = F.riders = riders(F, { most: small ? 110 : 260 }), BOX = [0x24272b, 0xd4521c, 0xa9231d, 0x1f7046, 0x23508a, 0xe3b12c]; F.budget = small ? 9 : 12; const points = [], heads = [], walks = [], poles = [], drawn = [];
  // Lights that are probably out, from open 311 reports: loaded the first time the street lights come on
  let darkSet = null; const isDark = a => { if (!darkSet) { darkSet = new Set(); work({ t: 'json', url: 'lightsout.bin' }).then(d => { for (let i = 0; i < d.out.length; i += 2) darkSet.add(d.out[i] * 1e6 + d.out[i + 1]); poke(); }).catch(() => { }); } return darkSet.has(Math.round(a.x * 10) * 1e6 + Math.round(a.y * 10)); };
  const W = sweepers({ work, poke, year: new Date().getFullYear() }); let snowed = false, queue = [];
  const stat = statues({ scene, material: fixed, poke, small }); stat.ready = () => { last = ''; };
  const api = { fares: [], occ: () => false, counts: {}, extra: {}, carts, courts, soft: [], moving: [], near: [], sirens: 0, ready: false, options: ['cars', 'trucks', 'cycles', 'sirens', 'parked', 'fixtures', 'lights', 'signals', 'hydrants', 'riders', 'carts', 'parks', 'sweeps', 'statues'], sim: F, statues: stat, sweep: W, delivery: D };
  api.bikePaths = () => paths;
  api.lanes = bikeLanes();
  api.load = async () => { const res = await fetch('roads/index.json'); if (!res.ok) throw Error('Street data missing'); meta = await res.json(); tiles = new Set(meta.blocks); F.cab = [meta.volumes.taxi[0], meta.volumes.taxi[1]]; F.mix = meta.mix; { let t = 0; own = Object.entries(meta.mix.own).map(([k, v]) => [t += v, k === 'sedan' ? 'car' : k === 'motorcycle' ? 'moto' : k]); } api.ready = true; poke(); fetch('hail.json').then(r => r.ok ? r.json() : null).then(d => { if (!d) return; { const H = hails(d); H.clock((api.dow ?? 1) % 6 === 0, api.clock || 43200); F.open(H); } getIn = fares(F, { parked: () => projected.filter(a => a.parked), blocked: (x, y) => api.occ(x, y) }); poke(); }).catch(() => {}); fetch('deliver/index.json').then(r => r.ok ? r.json() : null).then(d => { if (!d) return; d.has = new Set(d.blocks); D.info = d; last = ''; poke(); }).catch(() => {}); fetch('sirens.json').then(r => r.ok ? r.json() : null).then(d => { if (!d) return; const g = new Uint8Array(d.n * d.n); let k = 0; for (let i = 0; i < d.grid.length; i += 2) { g.fill(d.grid[i], k, k + d.grid[i + 1]); k += d.grid[i + 1]; } urgent = { ...d, g }; poke(); }).catch(() => {}); };
  // how many vehicles are answering urgent calls per square km, by police precinct and hour
  function calls(x, y, weekend, seconds) { if (!urgent) return null; const p = urgent.g[Math.floor(y / urgent.cell) * urgent.n + Math.floor(x / urgent.cell)] - 1; return ['ems', 'fire', 'nypd'].map(k => p < 0 ? 0 : urgent.mean[k][p] / urgent.km2[p] * profile(urgent.hours[k][weekend ? 1 : 0], seconds)); }
  // Parked vehicles, lights and fixtures do not move between simulation
  // steps. Cache projection tests only. Their appearance, signal phases,
  // shadows, selection and all traffic still update at the normal rate.
  let getIn = null; const projected = [], projectedHeads = [], projectedWalks = [], projectedPoles = [], previous = new THREE.Matrix4();
  let projectionDirty = true;
  function projectStreet() {
    if (!projectionDirty && previous.equals(matrix)) return;
    projectionDirty = false;
    previous.copy(matrix);
    projected.length = projectedHeads.length = projectedWalks.length = projectedPoles.length = 0;
    for (const a of points) {
      const d2 = (ex-a.x)**2 + (ey-a.y)**2 + (ez-a.z)**2;
      const lamp = !a.parked && FIX[a.field][0] === 'lamp';
      const limit = a.parked ? 372100 : lamp ? Math.max(810000,FIX[a.field][2]**2) : FIX[a.field][2]**2;
      if (d2 > limit || !visible(a.x,a.y,a.z,lamp ? 10 : 3)) continue;
      a.d2 = d2;
      projected.push(a);
    }
    for (const [from, to, far] of [[heads, projectedHeads, 144400], [walks, projectedWalks, small ? 22500 : 40000], [poles, projectedPoles, 144400]]) for (const a of from) {
      const d2 = (ex-a.x)**2 + (ey-a.y)**2 + (ez-a.z)**2;
      if (d2 > far || !visible(a.x,a.y,a.z,6)) continue;
      a.d2 = d2;
      to.push(a);
    }
  }
  const obstacles=api.obstacles=new Map(), parkedAt=new Map();
  // is there a parked car, a pole or street dining at this point? Turning drivers steer clear of them
  F.solid = (x, y) => { for (const r of W.list) { const dx = x - r.x, dy = y - r.y; if (dx * dx + dy * dy < 9) return true; } for (let i = Math.floor(x / 6) - 1, a = i; a < i + 3; a++) for (let j = Math.floor(y / 6) - 1, b = j; b < j + 3; b++) for (const p of parkedAt.get(a * 32768 + b) || []) { const dx = x - p.x, dy = y - p.y, c = Math.cos(p.angle), s = Math.sin(p.angle); if (Math.abs(dx * c + dy * s) < 2.4 && Math.abs(dy * c - dx * s) < 1) return true; } for (let i = Math.floor(x / 2) - 1, a = i; a < i + 3; a++) for (let j = Math.floor(y / 2) - 1, b = j; b < j + 3; b++) for (const p of obstacles.get(a * 32768 + b) || []) if ((p.x - x) ** 2 + (p.y - y) ** 2 < .12) return true; return !!F.life?.dining?.(x, y, .1); };
  // everything on the street that a person on foot can't walk through, for Walk
  const bodies = [], extras = new Map(), GIRTH = { docks: .42, benches: .5, phones: .5, alarms: .25, fountains: .35 };
  // [forward, left, length, width] of the walls and seat of a bus shelter, and of a newsstand
  const PARTS = { shelters: [[-.6, 0, .06, 3.9], [-.04, 1.95, 1.1, .16], [-.32, -.35, .4, 2.3], [.52, -1.95, .07, .07], [.52, 1.95, .07, .07]], newsstands: [[-.15, 0, 1.95, 3.4]] };
  api.solids = (x, y, r) => {
    const boxes = [], rounds = []; if (!radius) return { boxes, rounds };
    const on = q => $(q).checked, box = (X, Y, z, h, long, wide) => { if (Math.abs(X - x) < r && Math.abs(Y - y) < r) boxes.push([X, Y, z, Math.cos(h), Math.sin(h), long / 2, wide / 2]); };
    for (const b of bodies) box(...b);
    for (const b of buses.values()) if (b.X !== undefined && b.seen >= bn - 1) box(b.X, b.Y, b.Z, b.H, 14.3, 2.6);
    if (on('parked')) for (let i = Math.floor((x - r) / 6); i <= (x + r) / 6; i++) for (let j = Math.floor((y - r) / 6); j <= (y + r) / 6; j++) for (const p of parkedAt.get(i * 32768 + j) || []) { if (carts.taken(p.x, p.y) || life.taken(p.x, p.y) || W.moved(p)) continue; const k = kindOf(p.id); box(p.x, p.y, p.z, p.angle, k === 'moto' ? 2.1 : k === 'van' ? 6.1 : k === 'pickup' ? 5.75 : 4.88, k === 'moto' ? .8 : 1.95); }
    if (on('carts')) for (const v of carts.list) box(v.x, v.y, v.z, v.a, v.truck ? 6.8 : 1.3, v.truck ? 2.3 : 2.1);
    if (on('fixtures')) for (let i = Math.floor((x - r) / 2); i <= (x + r) / 2; i++) for (let j = Math.floor((y - r) / 2); j <= (y + r) / 2; j++) for (const p of obstacles.get(i * 32768 + j) || []) if (!p.visitor) rounds.push([p.x, p.y, p.z, p.clearance - .03]);
    if (on('fixtures')) for (let i = Math.floor((x - r) / 8); i <= (x + r) / 8; i++) for (let j = Math.floor((y - r) / 8); j <= (y + r) / 8; j++) for (const p of extras.get(i * 32768 + j) || []) { const parts = PARTS[p.field]; if (!parts) { rounds.push([p.x, p.y, p.z, GIRTH[p.field] + .25]); continue; } const c = Math.cos(p.angle), s = Math.sin(p.angle); for (const [u, v, l, w] of parts) box(p.x + c * u - s * v, p.y + s * u + c * v, p.z, p.angle, l, w); }
    if (on('fixtures')) { const E = stairs.solids(x, y, r); for (const b of E.boxes) box(...b); for (const p of E.posts) rounds.push([p[0], p[1], p[2], p[3] + .4]); }
    if (on('carts')) for (const c of life.bays) box(c.x, c.y, c.z, c.a, c.half * 2, 6);
    return { boxes, rounds };
  };
  const kindOf = id => { const u = random(id + 9); return own.find(q => u < q[0])?.[1] || 'car'; };
  const radii={baskets:.66,racks:.61,hydrants:.49,links:.75,links5:.57,links5ad:.75,stops:.42,meters:.53,lamps:.48,guess:.48};
  function plan(f, positionsOnly) {
    const range = api.range(f);
    if (!range && !radius) return;
    const key = [Math.round(f.x / 60), Math.round(f.y / 60), Math.round(range / 80), cache.size, positionsOnly].join(); if (last === key) return;
    projectionDirty = true;
    last = key; cx = f.x; cy = f.y; radius = range; paths = []; points.length = heads.length = walks.length = poles.length = 0; fresh = true;
    if (!range) {
      // Leave street scale once, releasing the previous neighbourhood's
      // vehicle references and the cached screen-space tests with it.
      F.reset(); D.reset(); D.keep([]); obstacles.clear();
      buses.clear();
      projected.length = projectedHeads.length = projectedWalks.length = projectedPoles.length = 0;
      if (U.uPool.value) { U.uPool.value = 0; poke(); }
      return;
    }
    const wanted = [];
    for (let i = Math.floor((cx - range - 200) / 2000); i <= (cx + range + 200) / 2000; i++) for (let j = Math.floor((cy - range - 200) / 2000); j <= (cy + range + 200) / 2000; j++) if (tiles.has(i + '_' + j)) wanted.push(i + '_' + j);
    D.keep(wanted); for (const q of cache.keys()) if (!wanted.includes(q)) { const m = cache.get(q).mesh; if (m) { under.remove(m); m.geometry.dispose(); } cache.delete(q); }
    for (const q of wanted) {
      const data = cache.get(q);
      if (!data) {
        if (loading.has(q) || bad.get(q) > 2 || loading.size >= 3) continue; loading.add(q);
        work({ t: 'json', url: 'roads/' + q + '.bin' }).then(r => cache.set(q, unpack(r))).catch(() => { bad.set(q, (bad.get(q) || 0) + 1); if (bad.get(q) === 3) notify('Some street details couldn’t load.'); }).finally(() => { loading.delete(q); last = ''; poke(); }); continue;
      }
      if (!positionsOnly && !data.sig) { data.sig = {}; work({ t: 'json', url: 'signals/' + q + '.bin' }).then(r => { if (cache.get(q) === data) { data.sig = r; last = ''; poke(); } }).catch(() => { }); }
      if (D.info?.has.has(q) && !data.doors) { data.doors = 1; work({ t: 'json', url: 'deliver/' + q + '.bin' }).then(r => { if (cache.get(q) === data) { D.block(q, r); poke(); } }).catch(() => { }); }
      for (const p of data.paths) if ((p.x - cx) ** 2 + (p.y - cy) ** 2 < (range + p.length) ** 2) paths.push(p);
      if (positionsOnly) continue;
      data.mesh ||= stripe(data);
      const near = (a, n, f) => { for (let j = 0; j < a.length; j += n) { const x = a[j] * .1, y = a[j + 1] * .1; if ((x - cx) ** 2 + (y - cy) ** 2 < 640000) f(x, y, a[j + 2] * .1, a[j + 3] * .001, a[j] * 97 + a[j + 1], j); } };
      near(data.curb, 4, (x, y, z, angle, id) => points.push({ parked: true, x, y, z, angle, id })); for (const field in FIX) near(data[field] || [], 4, (x, y, z, angle, id) => points.push({ field, x, y, z, angle: field === 'docks' ? angle + Math.PI / 2 : angle, id }));
      const S = data.sig, sg = (a, j) => ({ node: a[j + 4], g: a[j + 5] / 10 | 0, n: a[j + 5] % 10, off: a[j + 6] });
      near(S.heads || [], 7, (x, y, z, angle, id, j) => heads.push({ x, y, z, angle, ...sg(S.heads, j) })); near(S.walks || [], 9, (x, y, z, angle, id, j) => walks.push({ x, y, z, angle, ...sg(S.walks, j), flip: S.walks[j + 7], L: S.walks[j + 8] * .1 }));
      near(S.arms || [], 5, (x, y, z, angle, id, j) => poles.push({ x, y, z, angle, t: 'mast' + (S.arms[j + 4] / 10 | 0) })); near(S.posts || [], 4, (x, y, z, angle) => poles.push({ x, y, z, angle, t: 'post' }));
    }
    signs.setSupports(poles); parkedAt.clear(); for (const p of points) if (p.parked) { const k = Math.floor(p.x / 6) * 32768 + Math.floor(p.y / 6), l = parkedAt.get(k); if (l) l.push(p); else parkedAt.set(k, [p]); }
    // Give the pedestrian display a small spatial index of fixed obstacles.
    // Do not move the actual paths, signal queues or traffic detectors.
    obstacles.clear(); extras.clear();
    const reserve=(p,r)=>{
      const cell=Math.floor(p.x/2)*32768+Math.floor(p.y/2);
      const list=obstacles.get(cell);
      p.clearance=r;
      if(list) list.push(p); else obstacles.set(cell,[p]);
    };
    for(const p of poles) reserve(p,.49);
    if(stat.list) for(const o of stat.list) if((o.x-cx)**2+(o.y-cy)**2<640000) reserve({x:o.x,y:o.y,z:o.z},Math.min(1.7,Math.max(.6,o.pw)*.6+.35));
    for(const p of points) {
      const r=radii[p.field];
      if(r) reserve(p,r);
      if(GIRTH[p.field]||PARTS[p.field]) { const k=Math.floor(p.x/8)*32768+Math.floor(p.y/8), l=extras.get(k); if(l) l.push(p); else extras.set(k,[p]); }
    }
  }
  const matrix = new THREE.Matrix4();
  function visible(x, y, z, r) { const m = matrix.elements; x -= C0; y -= C0; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return w > -r && Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) < w + r * 5 && Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) < w + r * 5; }
  function put(b, x, y, z, w, c0, c1, c2, c3) { if (b.n >= b.max) return; const i = b.n++ * 4, p = b.values[0].array; p[i] = x - C0; p[i + 1] = y - C0; p[i + 2] = z; p[i + 3] = w; if (b.values[1]) { const c = b.values[1].array; c[i] = c0; c[i + 1] = c1; c[i + 2] = c2; c[i + 3] = c3; } }
  const soft = (x, y, z, a, l, w) => put(shade, x, y, z, a, l, w, 0, 0);
  // One instanced pass for nearby beams and wet highlights. The wet
  // highlights skip lamps pointing away from the observer.
  let sheen=0, beams=0;
  const reach=small?52:78;
  function glint(x,y,z,kind,height,gain){
    const range=Math.hypot(ex-x,ey-y);
    if(range<2.4 || range>=reach || ez-z+height>14)return;
    const edge=Math.min(1,(reach-range)/15,(range-2.4)/2);
    const width=(kind<3?.75:kind===6?1.06:.39)+range*.012;
    put(glints,x,y,z,kind,sheen*gain*edge,width,height,range-Math.min(kind<3||kind===6?1.35:2.6,range*.19));
  }
  function vehicleLights(x,y,z,h,slope,on,length,width){
    const c=Math.cos(h),s=Math.sin(h),dx=ex-x,dy=ey-y;
    if(beams && Math.abs(z-ez)<9 && dx*dx+dy*dy<2025){
      const nose=length*.5;
      put(glints,x+c*nose,y+s*nose,z+slope*nose,7,c,s,slope,beams*Math.min(1,(2025-dx*dx-dy*dy)/800));
    }
    if(!sheen)return;
    const along=c*dx+s*dy,front=along>0;
    const end=(front?.5:-.5)*length, offset=width*.365;
    const facing=(Math.abs(along)-Math.abs(end))/Math.max(1,Math.hypot(dx,dy));
    if(facing<.12)return;
    const kind=on===2?5:front?3:4,height=front?.69:.83;
    const gain=Math.min(1,(facing-.12)*1.7)*(front?.51:on===4?.48:.26);
    for(let i=-1;i<=1;i+=2)
      glint(x+c*end-s*offset*i,y+s*end+c*offset*i,z+height+slope*end,kind,height,gain);
  }
  function add(type,x,y,z,a,color,pitch,on) {
    if (type.endsWith('+') && batches[type].n >= batches[type].max) type = type.slice(0, -1); // more cars close by than there's room to draw in detail
    const batch=batches[type], bounds=batch.bounds;
    if(bounds && Math.abs(ex-x)<9 && Math.abs(ey-y)<9 && ez>z-.15 && ez<z+4.5){
      const c=Math.cos(a), s=Math.sin(a), dx=ex-x, dy=ey-y;
      const u=dx*c+dy*s, v=dy*c-dx*s, h=ez-z-pitch*u;
      const {min,max}=bounds;
      if(u>=min.x && u<=max.x && v>=min.y && v<=max.y && h<=max.z+.08) return;
    }
    put(batch,x,y,z+.03,a,(color>>16)/255,(color>>8&255)/255,(color&255)/255,+on+clamp(pitch,-.2,.2));
  }
  // ---- buses drive in the simulated traffic. Each is moved over to the right-hand lane, a little at a time.
  const buses = new Map(); let bn = 0;
  api.inside = (x, y) => radius > 0 && F.time !== null && (x - cx) ** 2 + (y - cy) ** 2 < (radius + 20) ** 2;
  api.ahead = (x, y, z, h, id, t) => F.ahead(x, y, z, h, t, buses.get(id));
  api.nudge = (id, x, y, z, h) => {
    if (!radius || (x - cx) ** 2 + (y - cy) ** 2 > (radius + 60) ** 2) return null; const q = F.locate(x, y, z, h); let b = buses.get(id); if (!q && !b) return null; if (!b) buses.set(id, b = { dx: q.x - x, dy: q.y - y, s: 0, road: null, v: 0, t: F.time });
    const t = api.clock, dt = Math.abs(t - b.t), k = b.last === undefined ? 1 : Math.min(1, dt * .7); b.last = t; b.dx += ((q ? q.x - x : 0) - b.dx) * k; b.dy += ((q ? q.y - y : 0) - b.dy) * k;
    if (q) { if (b.road === q.road && dt > 0) b.v = clamp((q.s - b.s) / dt, 0, 18); b.road = q.road; b.s = q.s; b.lane = q.lane; b.on = bn; } b.t = t; b.seen = bn; b.X = x + b.dx; b.Y = y + b.dy; b.Z = z; b.H = h; return b;
  };
  api.draw = (f, seconds, day, month, tex, nearFar, positionsOnly = false) => {
    if (!meta) return;
    const count = api.counts = { parked: 0, fixtures: 0, vehicles: 0 };
    bodies.length = 0; drawn.length = api.near.length = api.moving.length = api.sirens = 0;
    plan(f, positionsOnly);
    if (!radius) { stat.draw(0, 0, 0, false); signs.clear(); plates.clear(); stairs(0, 0, 1e4); carts.draw(0, 0, 0, false, f); courts.draw(0, 0, 1e4, false); life.hide(); return; }
    beams=!U.uMode.value && U.uShot.value ? U.uNight.value : 0;
    sheen=U.uRain.value>0 && !U.uMode.value && U.uShot.value
      ? U.uRain.value*U.uRain.value*(.28+.72*U.uNight.value) : 0;
    const flags = Object.fromEntries(api.options.map(q => [q, $(q).checked]));
    F.hails?.clock(day > 0, seconds); const motor = api.level = profile(meta.motor[day], seconds), bike = profile(meta.bike[month][day], seconds); F.stop = meta.stopped ? profile(meta.stopped.hours[day], seconds) : 0; F.school = day ? 0 : clamp(1 - Math.abs(seconds / 3600 - 7.6) / 1.6, 0, 1) + clamp(1 - Math.abs(seconds / 3600 - 15.1) / 1.6, 0, 1); ex = cam.position.x + C0; ey = cam.position.y + C0; ez = cam.position.z; matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); for (const b of all) b.n = 0;
    life.clock(f, api.dow ?? 1, seconds / 60, api.day || 1); const at = flags.sirens ? calls(cx, cy, day > 0, seconds) : null; F.urgent = at; F.onscene = at && [at[0] * 3.6, at[1] * 3.2, at[2] * 2]; F.km2 = Math.PI * (radius / 1000) ** 2; if (!at) for (const r of F.roads.values()) { r.rush.length = 0; r.dp = r.dp.filter(o => !o.flash); } blink.value = performance.now() / 1000 % 3600;
    W.on = flags.sweeps; W.plan(cx, cy, Math.min(radius, 900)); const snow = U.uSnow.value > .05; W.clock(api.day || 1, api.dow ?? 1, seconds, snow, api.year); F.snow = snow && flags.sweeps; if (F.snow !== snowed) { snowed = F.snow; F.reset(); D.reset(); fresh = true; }
    // sweepers stop behind anything in their way, and drivers behind one that's out in their lane slow down
    const clear = (x, y, h, out) => { const c = Math.cos(h), n = Math.sin(h); let room = 99, left = 0; for (const q of queue) { const dx = q[0] - x, dy = q[1] - y, u = dx * c + dy * n, a = Math.abs(Math.sin(q[4] - h)), b = Math.abs(Math.cos(q[4] - h)), l = dy * c - dx * n, half = (a * q[2] + b * q[3]) / 2, long = (b * q[2] + a * q[3]) / 2; if (q[5] && u > -9 && u < 20 && l + half > -1.4 && l - half < 1.6) left = Math.max(left, l + half + 1.95); if (u > .5 && u < 40 && Math.abs(l - out) < half + (q[5] ? 1.25 : 1.5)) room = Math.min(room, u - 2.6 - long); } return [room, Math.min(4.6, left)]; }, brooms = W.step(seconds, clear), mine = api.lives?.(seconds, clear) || []; queue = []; // mine: the few named people who drive or bike
    const wide = mine.length ? brooms.concat(mine) : brooms;
    F.brooms = wide; const list = []; for (const r of wide) { if (r.bike) continue; const q = F.locate(r.x, r.y, r.z, r.h, true); if (q && Math.hypot(q.x - r.x, q.y - r.y) < 2.6) list.push({ road: q.road, s: q.s, lane: q.lane, v: r.v }); } for (const [id, b] of buses) if (b.seen !== bn) buses.delete(id); else if (b.on === bn) list.push(b); bn++;
    // Use the final bus poses, including the shift toward a stop. These
    // are the same instances the timetable and live feeds actually draw.
    if(!positionsOnly && (sheen||beams) && busBatch?.n){
      const p=busBatch.v[0].array, paint=busBatch.v[1].array;
      for(let i=0;i<busBatch.n*4;i+=4){
        const x=p[i]+C0,y=p[i+1]+C0,z=p[i+2]-.04;
        if((x-ex)**2+(y-ey)**2+(z-ez)**2<reach*reach)
          vehicleLights(x,y,z,p[i+3],paint[i+3]-1,1,12.2,2.6);
      }
    }
    if (flags.cars || flags.trucks || flags.cycles) {
      let warm = 0; if (F.time !== null && !F.buses(list) && !F.step(seconds, motor, bike)) { F.reset(); D.reset(); fresh = true; }
      if (fresh) { fresh = false; if (F.load(paths, motor, bike) > .5) { D.again(); const now = performance.now(); warm = now - leap < 700 ? 10 : 36; leap = now; } } if (warm) F.jump(seconds, motor, bike, warm); else if (F.time === null) F.time = seconds;
      D.on = flags.riders; D.plan(cx, cy, seconds / 60, api.dow ?? 1, seconds, profile); D.fill(small ? 2 : 3); shown++;
      // Boogie woogie reads F directly. Skip projecting and drawing the hidden 3D street.
      if (positionsOnly) return;
      const rider = v => { const c = v.c, { x, y, z, h } = v, d2 = (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2, w = c.at ||= {}; w.x = x; w.y = y; w.z = z; w.h = h; w.n = shown; if (!D.on || d2 > 302500 || !visible(x, y, z, 4)) return; count.riders = (count.riders || 0) + 1; add((c.type === 14 ? 'moped' : 'ebike') + (c.off ? 'P' : ''), x, y, z, h, BOX[c.box], v.slope, !c.off); if (d2 < 48400) put(shade, x, y, z + .05, h, 2.1, .95, v.slope, 0); if (d2 < 40000) drawn.push({ rider: c, x, y, z }); }; D.each(rider);
      api.fares = getIn && F.time !== null ? getIn((x, y, z) => (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2 < 40000, F.time) : []; if (api.boarders) api.fares = api.fares.concat(api.boarders((x, y, z) => (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2 < 40000)); if (api.skirt) for (const q of api.fares) api.skirt(q); const near1 = api.near; F.each(null, v => {
        if (v.c.trip) return rider(v);
        const { c, x, y, z, h, slope } = v, type = c.type, d2 = (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2, flash = c.siren || c.flash;
        const shownType = type > 8 || (type === 2 ? flags.cycles : type === 1 || type === 6 || type === 4 || type === 8 ? flags.trucks : flags.cars);
        if (shownType && d2 < 1600) bodies.push([x, y, z, h, LONG[type] + .4, WIDE[type]]); if (wide.length) for (const r of wide) if ((r.x - x) ** 2 + (r.y - y) ** 2 < 2500) { queue.push([x, y, LONG[type], WIDE[type], h, c.still]); break; } if (c.v > 1 && d2 < 160000) api.moving.push({ x, y, h, v: c.v }); if (flash) { api.sirens++; if (api.sirens < 9) near1.push([x, y, z, h, c]); }
        if (type > 8) { if (!visible(x, y, z, 14)) return; count.vehicles++; add(close(NAMES[type], d2), x, y, z, h, BODY[type] + (c.k * 9 | 0), slope, flash ? 3 : true); if (d2 < 48400) put(shade, x, y, z + .05, h, LONG[type] + .6, WIDE[type] + .6, slope, 0); if (type === 15 && d2 < 90000) drawn.push({ x, y, z, tall: 3, width: 1.4, info: PLOW }); if (flash && U.uDusk.value > .3 && d2 < 250000) { const f = (blink.value * 1.55 + ((BODY[type] + (c.k * 9 | 0)) & 255) / 255 * 7.3) % 1, one = f < .5; if ((f * 6) % 1 < .6) put(pool, x, y, z + 7.5, one ? 2 : type === 12 ? 3 : 4); } return; }
        if (!shownType || (type === 2 || type === 7) && d2 > 302500 || !visible(x, y, z, 6)) return; if (api.future?.car(v, d2, add)) { count.vehicles++; if (d2 < 48400) put(shade, x, y, z + .05, h, 5.2, 2.5, slope, 0); return; } count.vehicles++; if (c.still) count.stopped = (count.stopped || 0) + 1;
        const braking = !c.still && type!==2 && (c.v<.28 || c.brakingUntil>F.time);
        const far = d2 > 230400, on = c.still && (seconds * 1.4 + c.k) % 1 < .5 ? 2 : braking ? 4 : 1, tint = type === 2 ? [0xe16d30, 0x3d6d8a, 0x8b8f45, 0x35393f][c.k * 4 | 0] : type === 8 ? 0xf2a50c : c.paint < 0 ? 0xffb317 : type === 4 && c.k < .68 || type === 1 && c.k < .5 ? 0xe9eae7 : colors[c.paint];
        if((sheen||beams) && d2<reach*reach && type!==2 && type!==6 && type!==7)
          vehicleLights(x,y,z,h,slope,on,LONG[type],WIDE[type]);
        if (type === 6) { const C = Math.cos(h), S = Math.sin(h), hx = x + C * 3.2, hy = y + S * 3.2, t = v.th; add('tractor', x + C * 4.75, y + S * 4.75, z + slope * 4.75, h, tint, slope, on); add('trailer', hx - Math.cos(t) * 5, hy - Math.sin(t) * 5, z - slope * 1.8, t, tint, slope, on); if (d2 < 48400) { put(shade, x + C * 4.75, y + S * 4.75, z + slope * 4.75 + .05, h, 6.4, 3, slope, 0); put(shade, hx - Math.cos(t) * 5, hy - Math.sin(t) * 5, z - slope * 1.8 + .05, t, 12.8, 3.1, slope, 0); } return; }
        add(far && (type === 0 || type === 3 || type === 5) ? DOT[c.paint < 0 ? 'taxi' : NAMES[type]] : close(NAMES[type], d2, c.paint < 0), x, y, z, h, tint, slope, on); if (d2 < 48400 && type !== 2) put(shade, x, y, z + .05, h, LONG[type] + .5, WIDE[type] + .55, slope, 0);
      });
    }
    if (positionsOnly) return;
    for (const r of brooms) { const d2 = (r.x - ex) ** 2 + (r.y - ey) ** 2 + (r.z - ez) ** 2; if (d2 > 2250000 || !visible(r.x, r.y, r.z, 8)) continue; count.sweepers = (count.sweepers || 0) + 1; add(close('sweeper', d2), r.x, r.y, r.z, r.h, 0xf1f1ee, r.slope, true); if (d2 < 48400) put(shade, r.x, r.y, r.z + .05, r.h, 5.6, 2.8, r.slope, 0); if (d2 < 160000) { drawn.push({ x: r.x, y: r.y, z: r.z, tall: 2.9, width: 1.3, info: W.card() }); if (r.v > .3) api.moving.push({ x: r.x, y: r.y, h: r.h, v: r.v }); } }
    for (const r of wide) if (!r.bike && (r.x - ex) ** 2 + (r.y - ey) ** 2 < 1600) bodies.push([r.x, r.y, r.z, r.h, r.kind ? 6.1 : 5.4, r.kind ? 1.95 : 2.4]);
    for (const r of mine) { const d2 = (r.x - ex) ** 2 + (r.y - ey) ** 2 + (r.z - ez) ** 2; if (d2 > 1440000 || !visible(r.x, r.y, r.z, 6)) continue; add(close(r.bike ? NAMES[2] : r.kind, d2), r.x, r.y, r.z, r.h, r.color, r.slope, true); if (d2 < 48400 && !r.bike) put(shade, r.x, r.y, r.z + .05, r.h, 5.2, 2.4, r.slope, 0); if (r.v > 1 && d2 < 160000) api.moving.push({ x: r.x, y: r.y, h: r.h, v: r.v }); }
    stat.draw(ex, ey, ez, flags.statues, drawn, soft);
    const dusk = U.uDusk.value, lit = dusk > .3;
    projectStreet();
    signs.draw(ex, ey, ez, flags.fixtures, drawn, flags.signals); plates.draw(ex, ey, ez, flags.fixtures, drawn); stairs(ex, ey, ez, flags.fixtures, drawn, add); carts.draw(ex, ey, ez, flags.carts, f, { minute: seconds / 60, dow: api.dow ?? 1, month, day: api.day || 1, weather: api.weather?.(), wet: F.wet }, drawn, add, soft); courts.draw(ex, ey, ez, flags.parks, drawn, add, soft); life.draw(ex, ey, ez, flags.carts, { minute: seconds / 60, dow: api.dow ?? 1, month, day: api.day || 1, weather: api.weather?.(), wet: F.wet, seconds }, drawn, add, soft, carts.folk); api.more?.(ex, ey, ez, drawn, add);
    for (const a of projected) {
      const { x, y, z, angle, id, d2 } = a;
      if (a.parked) { if (!flags.parked || carts.taken(x, y) || life.taken(x, y) || W.moved(a) || api.future?.curb(a, d2, F)) continue; count.parked++; const kind = kindOf(id); add(d2 > 120000 && kind !== 'van' ? DOT[kind] || 'dot' : close(kind, d2), x, y, z, angle, kind === 'van' && random(id + 3) < .6 ? 0xe9eae7 : colors[random(id) * colors.length | 0], 0, false); if (d2 < 25600) put(shade, x, y, z + .05, angle, kind === 'moto' ? 2.4 : kind === 'van' || kind === 'pickup' ? 6.2 : 5.1, kind === 'moto' ? 1.1 : 2.4, 0, 0); continue; }
      const T = FIX[a.field], lamp = T[0] === 'lamp'; if (!flags[T[1]] || d2 > (lamp && lit ? 810000 : T[2] ** 2)) continue; count.fixtures++;
      if (lamp) { const r = random(id), on = dusk > .32 + r * .22 && !isDark(a), warm = .25 + .5 * random(id + 5); // each has its own light sensor
        if(sheen && on && d2<reach*reach)glint(x+Math.cos(angle)*2.5,y+Math.sin(angle)*2.5,z+8.8,6,8.8,.21);
        if (d2 < T[2] ** 2) { put(batches.lamp, x, y, z, angle, warm, 0, 0, on ? 1 : 0); drawn.push(a); } else if (on) put(batches.glow, x, y, z, angle, warm, 0, 0, 1); if (on && d2 < (small ? 19600 : 44100)) put(pool, x + Math.cos(angle) * 2.5, y + Math.sin(angle) * 2.5, z + 8.8, warm); continue; }
      add(T[0], x, y, z, angle, T[3], 0, true); if (d2 < 40000 && !(a.field === 'stops' && signs.hasStop(x,y))) drawn.push(a); if (a.field === 'docks' && d2 < 40000 && random(id) < .5) add('dockbike', x - Math.cos(angle) * .55, y - Math.sin(angle) * .55, z, angle, 0x1c63b7, 0, false);
    }
    if (flags.signals) {
      const flash = seconds * 1.6 % 1 < .5 ? -1 : -2; for (const a of projectedPoles) put(batches[a.t], a.x, a.y, a.z, a.angle, 0, 0, 0, 0);
      const sees = a => (ex - a.x) * Math.cos(a.angle) + (ey - a.y) * Math.sin(a.angle) > -.3;
      for (const a of projectedHeads) { const held = F.held(a.node, seconds, a.g, a.n, a.off), on = held >= 0 ? held : light(a.g, a.n, a.off, seconds); put(batches.head, a.x, a.y, a.z, a.angle, on / 2, 0, -1, 1); if (a.d2 < 40000) drawn.push(a);
        if(sheen && a.d2<reach*reach && sees(a)){
          const dz=.345*(1-on);
          const high=a.z-groundZ(a.x,a.y)>4.45?5.35:3.55;
          glint(a.x,a.y,a.z+dz,on,high+dz,.53);
        }
      }
      for (const a of projectedWalks) { const held = F.heldWalk(a.node, seconds, a.g, a.n, a.off, a.flip), [on, left] = held >= 0 ? [held * 2, 0] : walk(a.g, a.n, a.off, a.flip, a.L, seconds); put(batches.walk, a.x, a.y, a.z, a.angle, on, Math.min(99, Math.ceil(left)), on === 1 ? flash : -1, 1); if (a.d2 < 10000 && sees(a)) drawn.push(a); }
    }
    for (const c of api.soft) put(shade, c.x + (c.ox || 0), c.y + (c.oy || 0), c.z + .04, c.h, c.sl || .62, c.sw || .7, 0, 0);
    count.lightPatches=glints.n;
    depth.value = tex; nf.value = nearFar; for (const b of all) { b.mesh.visible = b.n > 0; if (!b.n) continue; b.g.instanceCount = b.n; for (const a of b.values) { a.clearUpdateRanges(); a.addUpdateRange(0, b.n * 4); a.needsUpdate = true; } }
    if (under.children.length) R.render(under, cam); const lampsUp = flags.lights && pool.n > 0 ? 1 : 0; if (U.uPool.value !== lampsUp) { U.uPool.value = lampsUp; poke(); } R.render(scene, cam);
  };
  // the fixture under a tap, if nothing stands in front of it
  api.hit = (px, py, W, H, far) => {
    if (!radius) return null; const m = matrix.elements; let best = null, bd = 1; for (const a of api.extra.wild?.length ? drawn.concat(api.extra.wild) : drawn) {
      const X = a.x - C0, Y = a.y - C0, tall = a.tall ?? (a.rider ? 1.75 : a.node !== undefined ? .55 : FIX[a.field][0] === 'lamp' ? 8.8 : FIX[a.field][0] === 'stop' ? 3 : a.field === 'links5' || a.field === 'links5ad' ? 9.7 : a.field === 'shelters' || a.field === 'links' || a.field === 'phones' || a.field === 'newsstands' ? 2.6 : 1.1), at = z => { const w = m[3] * X + m[7] * Y + m[11] * z + m[15]; return w < .5 ? null : [((m[0] * X + m[4] * Y + m[8] * z + m[12]) / w * .5 + .5) * W, (.5 - (m[1] * X + m[5] * Y + m[9] * z + m[13]) / w * .5) * H, w]; }, p = at(a.z), q = at(a.z + tall); if (!p || !q || p[2] > far * 1.02 + 6) continue;
      const wide = Math.max(a.rider ? 9 : 5, (a.width ?? (a.rider ? .8 : a.field === 'shelters' || a.field === 'newsstands' ? 1.7 : .4)) * U.uPx.value / p[2]), dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy || 1, u = clamp(((px - p[0]) * dx + (py - p[1]) * dy) / L, 0, 1), d = Math.hypot(px - p[0] - dx * u, py - p[1] - dy * u) /
        (a.plate && u*tall<a.plate ? Math.max(5,.095*U.uPx.value/p[2]) : wide); if (d < bd) { bd = d; best = a; }
    } return best;
  };
  // where a delivery rider is now, or null once out of sight of the simulation
  api.rider = c => c.at && shown - c.at.n < 3 ? c.at : null;
  // the flood map changed: work out again which blocks are under water
  api.flood = over => { F.wet = over; F.flood(); D.flood(); }; api.range = f => f.d > 5500 ? 0 : clamp(f.d * .74 + 440, 650, small ? 1000 : 1650);
  api.about = a => {
    if (a.info) return a.info; if (a.wild) return api.wild(a); if (a.node === undefined) { const f = FIX[a.field][5]; return FIX[a.field][0] === 'lamp' && isDark(a) ? [f[0] + ', possibly out', f[1] + ' It’s dark because someone told 311 about an outage near here and the city hasn’t closed the report. Which light is out is a guess, and it may be fixed by now.'] : f; } const { C, lead, X } = timing(a.off, a.n), walker = a.L !== undefined;
    return [walker ? 'Walk signal' : 'Traffic light', `The city doesn’t publish its signal timing. This crossing runs on an estimated ${C}-second cycle${walker ? `, and the countdown allows ${Math.round(a.L / 1.07)} seconds to cross, the pace the city plans for` : ''}.${X ? ' It’s on the city’s list of crossings where all traffic stops for people.' : lead ? ' It’s on the city’s list of crossings where people get a head start before cars turn; seven seconds is typical.' : ''} OpenStreetMap lists the light. The pole’s exact spot is a guess.`];
  };
  api.chart = (day, month, hour) => { if (!meta || lastChart === [day, month, hour].join()) return; lastChart = [day, month, hour].join(); const series = [meta.motor[day], meta.bike[month][day]], max = Math.max(...series.flat()), name = i => `${i % 12 || 12} ${i < 12 ? 'a.m.' : 'p.m.'}`; $('activity').innerHTML = series[0].map((v, i) => `<button data-hour="${i}" title="${name(i)}" aria-label="Set time to ${name(i)}" aria-pressed="${i === hour}"><i style="height:${100 * v / max}%"></i><i style="height:${100 * series[1][i] / max}%"></i></button>`).join(''); };
  return api;
}
