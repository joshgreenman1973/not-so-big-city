// Shapes for everything that stands or drives on the street. One mesh per type, shared by every copy.
// x points forward for vehicles and toward the curb for fixtures. Part codes: 0 paint, 1 windows, 2 rubber,
// 3 headlamps, 4 tail lamps, 5 metal, 6 cargo box, 7 street-light lens, 8-10 red, yellow and green lenses,
// 11 lit panel, 12 clear glass, 13 dark metal, 14-16 red, white and blue emergency lights, 17 orange-red stripe, 18 blue stripe, 20 wheel rims.
import * as THREE from './vendor/three.module.min.js';
export function model(type) {
  const vertices = [], normals = [], parts = [];
  function add(geo, x, y, z, part) { geo.translate(x, y, z); const g = geo.index ? geo.toNonIndexed() : geo; vertices.push(...g.attributes.position.array); normals.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.normal.count; i++) parts.push(part); }
  const box = (x, y, z, l, w, h, p = 0) => add(new THREE.BoxGeometry(l, w, h), x, y, z, p);
  const wheel = (x, y, z, r, w) => { add(new THREE.CylinderGeometry(r, r, w, 12), x, y, z, 2); add(new THREE.CircleGeometry(r * .62, 10).rotateX(y > 0 ? -Math.PI / 2 : Math.PI / 2), x, y + Math.sign(y) * (w / 2 + .012), z, 20); add(new THREE.CircleGeometry(r * .22, 7).rotateX(y > 0 ? -Math.PI / 2 : Math.PI / 2), x, y + Math.sign(y) * (w / 2 + .02), z, 13); };
  const post = (x, y, z0, z1, r0, r1, p, n = 8) => add(new THREE.CylinderGeometry(r1, r0, z1 - z0, n).rotateX(Math.PI / 2), x, y, (z0 + z1) / 2, p);
  function rod(a, b, r, p, n = 6) { const s = new THREE.Vector3(...a), e = new THREE.Vector3(...b), geo = new THREE.CylinderGeometry(r, r, s.distanceTo(e), n); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.clone().sub(s).normalize())); add(geo, ...s.lerp(e, .5).toArray(), p); }
  const bike = rider => {
    for (const x of [-.55, .55]) { add(new THREE.TorusGeometry(.33, .036, 4, 12).rotateX(Math.PI / 2), x, 0, .35, 2); rod([x, 0, .35], [x * .7, 0, .88], .034, 5); rod([x, 0, .35], [0, 0, .34], .035, rider ? 5 : 0); }
    rod([-.4, 0, .88], [.4, 0, .88], .05, rider ? 5 : 0);
    if (rider) { rod([-.26, 0, .88], [.045, 0, 1.38], .165, 0); for (const s of [-1, 1]) { rod([0, s * .13, 1.29], [.39, s * .2, .97], .058, 0); rod([-.23, s * .082, .92], [.07, s * .11, .36 + s * .135], .09, 2); } add(new THREE.SphereGeometry(.135, 8, 5), .12, 0, 1.53, 6); }
    else { box(-.05, 0, .55, .75, .07, .13); box(-.3, 0, 1, .26, .16, .06, 2); rod([.38, -.27, 1.05], [.38, .27, 1.05], .025, 2); box(.62, 0, .92, .2, .34, .2); }
  };
  // an ordinary car body: length, width, body height, ground clearance, cabin height and how upright the cabin is
  const body = (l, w, h, z0, zc, k, zr) => {
    box(0, 0, z0 + h / 2, l, w, h); const g = new THREE.BoxGeometry(l * .7, w * .95, .62), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { p.setX(i, p.getX(i) * k - .1); p.setY(i, p.getY(i) * .9); }
    g.computeVertexNormals(); add(g, -.32, 0, z0 + h + .31, 1); box(-.42, 0, zr, l * .7 * k * .96, w * .84, .08); box(-.3, 0, z0 + h + .3, .14, w * .9, .58);
    for (const s of [-1, 1]) { for (const x of [-l * .31, l * .31]) wheel(x, s * w * .44, .36, .36, .26); box(l / 2, s * w * .38, z0 + h * .62, .05, .38, .17, 3); box(-l / 2, s * w * .42, z0 + h * .68, .05, .2, .32, 4); }
  };
  const drum = () => { post(0, 0, 6.4, 6.52, .2, .29, 20, 14); post(0, 0, 6.52, 9.7, .29, .29, 25, 16); for (let i = 1; i < 5; i++) post(0, 0, 6.52 + i * .64 - .02, 6.52 + i * .64 + .02, .3, .3, 5, 16); post(0, 0, 9.7, 9.78, .29, .24, 25, 16); };
  const hood = (x, y, z, r, l) => { box(x + l / 2, y, z + r, l, r * 1.5, .016, 0); for (const s of [-1, 1]) { box(x + l * .46, y + s * r * .98, z + r * .3, l * .92, .016, r * 1.1, 0); box(x + l * .48, y + s * r * .84, z + r * .86, l * .96, r * .36, .016, 0); } };
  switch (type) {
    case 'rack': add(new THREE.TorusGeometry(.43, .032, 5, 14).rotateX(Math.PI / 2), 0, 0, .46, 5); box(0, 0, .18, .06, .06, .4, 5); break;
    case 'bin': post(0, 0, 0, .9, .245, .32, 0, 10); post(0, 0, .865, .955, .35, .35, 2, 10); break;
    case 'cycle': bike(true); break;
    case 'dockbike': bike(false); break;
    case 'ebike': case 'ebikeP': { // delivery e-bike: fat tires, battery under the seat, insulated box on the back. P is parked, with no rider
      for (const x of [-.56, .56]) { add(new THREE.TorusGeometry(.25, .055, 5, 14).rotateX(Math.PI / 2), x, 0, .3, 2); add(new THREE.CylinderGeometry(.07, .07, .09, 8), x, 0, .3, 5); }
      rod([.42, 0, .74], [.02, 0, .33], .045, 13); rod([-.24, 0, .84], [-.04, 0, .32], .035, 13); rod([-.56, 0, .3], [-.02, 0, .33], .028, 13); rod([-.56, 0, .3], [-.24, 0, .78], .022, 13); rod([.56, 0, .3], [.4, 0, 1], .032, 5); rod([.38, -.31, 1.04], [.38, .31, 1.04], .022, 2); box(-.1, 0, .52, .13, .11, .34, 24); box(-.24, 0, .88, .26, .17, .07, 2); box(.49, 0, .84, .07, .1, .09, 3); box(-.56, 0, .69, .5, .16, .03, 13); box(-.83, 0, .64, .03, .1, .06, 4); box(-.62, 0, .93, .44, .44, .42); box(-.62, 0, 1.15, .46, .46, .035, 24); box(-.843, 0, .95, .012, .3, .1, 25);
      if (type === 'ebike') { rod([-.22, 0, .94], [-.03, 0, 1.42], .165, 13); for (const s of [-1, 1]) { rod([-.03, s * .19, 1.35], [.17, s * .27, 1.1], .058, 13); rod([.17, s * .27, 1.1], [.37, s * .27, 1.07], .05, 13); rod([-.2, s * .1, .92], [.12, s * .13, .78], .085, 2); rod([.12, s * .13, .78], [.04, s * .14, .34], .065, 2); } add(new THREE.SphereGeometry(.105, 8, 6), .06, 0, 1.56, 21); add(new THREE.SphereGeometry(.135, 9, 6, 0, Math.PI * 2, 0, Math.PI * .55).rotateX(Math.PI / 2), .04, 0, 1.585, 6); }
      break;
    }
    case 'moped': case 'mopedP': { // step-through moped with a bigger box
      for (const x of [-.6, .64]) { add(new THREE.TorusGeometry(.2, .07, 6, 14).rotateX(Math.PI / 2), x, 0, .27, 2); add(new THREE.CylinderGeometry(.1, .1, .1, 8), x, 0, .27, 5); }
      box(.02, 0, .32, .56, .3, .08, 13); box(.36, 0, .62, .07, .4, .58, 24); box(-.42, 0, .56, .64, .27, .34, 24); box(-.32, 0, .79, .62, .28, .11, 2); rod([.64, 0, .27], [.42, 0, 1], .035, 5); box(.45, 0, .98, .16, .26, .16, 24); box(.54, 0, .98, .03, .17, .11, 3); rod([.38, -.34, 1.06], [.38, .34, 1.06], .022, 2); for (const s of [-1, 1]) { rod([.38, s * .24, 1.06], [.36, s * .3, 1.26], .01, 13, 4); box(.36, s * .32, 1.29, .02, .12, .07, 24); } box(-.76, 0, .66, .04, .18, .07, 4); box(-.66, 0, 1.08, .48, .48, .48); box(-.66, 0, 1.33, .5, .5, .035, 24); box(-.905, 0, 1.12, .012, .34, .12, 25);
      if (type === 'moped') { rod([-.22, 0, .92], [-.1, 0, 1.42], .175, 13); for (const s of [-1, 1]) { rod([-.1, s * .2, 1.36], [.12, s * .29, 1.12], .06, 13); rod([.12, s * .29, 1.12], [.37, s * .29, 1.09], .052, 13); rod([-.18, s * .12, .9], [.2, s * .16, .82], .09, 2); rod([.2, s * .16, .82], [.2, s * .15, .38], .07, 2); } add(new THREE.SphereGeometry(.16, 9, 7), -.04, 0, 1.6, 24); box(.09, 0, 1.6, .06, .2, .09, 23); }
      break;
    }
    case 'dot': box(0, 0, .77, 4.45, 1.82, 1.34); break;
    case 'hydrant': // black barrel, silver cap
      post(0, 0, 0, .06, .19, .19, 0, 10); post(0, 0, .06, .56, .115, .115, 0, 10); post(0, 0, .5, .57, .17, .17, 0, 10); post(0, 0, .57, .72, .15, .075, 5, 10); post(0, 0, .72, .79, .035, .035, 5, 5);
      rod([0, -.2, .4], [0, .2, .4], .06, 5, 8); rod([.08, 0, .37], [.21, 0, .37], .085, 5, 8); break;
    case 'link': case 'link5a': { // LinkNYC: a brushed metal slab, screens on both wide sides, a tablet on the narrow side facing the sidewalk. The 5G kind carries a tall pole with antennas in a ribbed drum
      const s = new THREE.Shape(); [[-.45, 2.9], [-.45, 1.12], [-.34, 0], [.45, 0], [.45, 2.9]].forEach(([x, z], i) => i ? s.lineTo(x, z) : s.moveTo(x, z)); add(new THREE.ExtrudeGeometry(s, { depth: .28, bevelEnabled: false }).rotateX(Math.PI / 2), 0, .14, 0, 20);
      for (const y of [-1, 1]) { box(.02, y * .141, 1.9, .76, .012, 1.52, 24); box(.02, y * .149, 1.96, .68, .006, 1.21, 34); for (let i = 0; i < 5; i++) box(.02, y * .149, 1.06 + i * .036, .74, .01, .016, 13); box(.24, y * .1425, 2.775, .36, .008, .09, 35); }
      box(-.452, 0, 1.86, .012, .22, 1.96, 24); box(-.46, 0, 1.3, .012, .15, .22, 37); box(-.46, 0, 1.12, .012, .15, .08, 5); box(-.461, .045, 1.04, .014, .035, .035, 14); box(-.46, 0, 2.66, .008, .13, .13, 36); box(.02, 0, .03, .86, .34, .06, 13);
      if (type === 'link5a') { post(0, 0, 2.9, 6.5, .17, .17, 20, 12); drum(); } break;
    }
    case 'link5': box(0, 0, 3.3, .34, .36, 6.6, 20); box(0, 0, .04, .42, .44, .08, 13); box(-.172, 0, 1.55, .012, .23, 1.02, 24); box(-.18, 0, 1.36, .012, .15, .24, 37); box(-.18, 0, 1.16, .012, .15, .1, 5); box(-.181, .045, 1.08, .014, .035, .035, 14); box(-.176, 0, 2.18, .008, .15, .15, 36); drum(); break;
    case 'phone': box(0, 0, 1.15, .5, .62, 2.3, 5); box(-.24, 0, 1.45, .04, .5, 1.2, 24); box(-.28, .03, 1.42, .07, .26, .5, 20); box(-.31, -.13, 1.46, .05, .06, .26, 2); box(-.02, 0, 2.36, .62, .74, .14, 26); break;
    case 'shelter':
      for (const y of [-1.95, 1.95]) for (const x of [-.6, .52]) box(x, y, 1.2, .07, .07, 2.4, 5);
      box(-.02, 0, 2.45, 1.5, 4.25, .1, 5); box(-.6, 0, 1.3, .03, 3.8, 1.9, 12); box(-.04, 1.95, 1.25, 1.02, .13, 1.85, 5); box(-.04, 1.88, 1.28, .9, .02, 1.65, 11); box(-.04, 2.025, 1.28, .9, .02, 1.65, 11); box(-.32, -.35, .47, .4, 2.3, .06, 5); for (const y of [-1.3, .6]) box(-.32, y, .23, .06, .06, .46, 5); break;
    case 'bench': box(0, 0, .46, .46, 1.9, .05, 5); box(-.24, 0, .72, .05, 1.9, .34, 5); for (const y of [-.8, .8]) box(-.03, y, .22, .4, .06, .44, 5); break;
    case 'meter': box(0, 0, .72, .27, .34, 1.44, 13); box(.02, 0, 1.6, .24, .34, .36); box(-.14, 0, 1.22, .02, .24, .2, 1); break;
    case 'alarm': post(0, 0, 0, .12, .2, .16, 0, 8); post(0, 0, .12, 1.02, .085, .085, 0, 8); box(0, 0, 1.3, .3, .36, .6); add(new THREE.CylinderGeometry(.02, .2, .16, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), 0, 0, 1.68, 0); break;
    case 'newsstand': box(0, 0, 1.3, 1.6, 3.4, 2.5, 13); box(0, 0, 2.6, 2.1, 3.9, .12, 5); box(-.81, 0, 1.45, .03, 2.7, 1.1, 11); box(-.95, 0, .72, .3, 2.7, .5); break;
    case 'fountain': post(0, 0, 0, .86, .13, .11, 5); post(0, 0, .82, .94, .13, .24, 5, 10); break;
    case 'dock': box(0, 0, .03, .62, .7, .06, 13); box(.18, 0, .43, .14, .2, .8, 5); box(.18, 0, .86, .18, .22, .1); break;
    case 'stop': post(0, 0, 0, 3.05, .035, .03, 5, 6); box(0, 0, 2.72, .03, .46, .62); box(0, 0, 2.2, .025, .32, .36, 6); break;
    case 'lamp': // cobra-head pole, arm toward the street
      post(0, 0, 0, .5, .16, .13, 5); post(0, 0, .5, 8.3, .095, .055, 5, 6); rod([0, 0, 8.1], [1.25, 0, 8.75], .04, 5, 5); rod([1.25, 0, 8.75], [2.25, 0, 8.85], .035, 5, 5); box(2.5, 0, 8.86, .72, .28, .1, 5); box(2.52, 0, 8.78, .62, .31, .07, 7); break;
    case 'glow': add(new THREE.OctahedronGeometry(.34), 2.5, 0, 8.8, 7); break;
    // Traffic lights: an eight-sided steel pole with an arm over the street, held up by a rod; a yellow three-lens head; and a walk signal with its countdown
    case 'mast3': case 'mast5': case 'mast6': { const L = { 3: 3.6, 5: 5.2, 6: 6.8 }[type[4]]; post(0, 0, 0, .12, .27, .27, 5, 8); post(0, 0, .12, .72, .19, .15, 5, 8); post(0, 0, .72, 6.95, .125, .078, 5, 8); post(0, 0, 6.95, 7.03, .09, .03, 5, 8); rod([0, 0, 5.98], [0, -L * .5, 6.06], .055, 5, 7); rod([0, -L * .5, 6.06], [0, -L - .12, 6.08], .042, 5, 7); rod([0, 0, 6.82], [0, -L * .66, 6.1], .014, 5, 4); rod([0, -L, 6.08], [0, -L, 5.86], .035, 5, 5); break; }
    case 'post': post(0, 0, 0, .1, .19, .19, 5, 8); post(0, 0, .1, .55, .14, .11, 5, 8); post(0, 0, .55, 4.15, .072, .06, 5, 8); post(0, 0, 4.15, 4.22, .07, .02, 5, 8); break;
    case 'head': box(0, 0, 0, .19, .35, 1.06, 0); for (let i = 0; i < 3; i++) { const z = .345 - i * .345; add(new THREE.CylinderGeometry(.148, .148, .03, 16).rotateZ(Math.PI / 2), .1, 0, z, 24); add(new THREE.CylinderGeometry(.138, .138, .03, 16).rotateZ(Math.PI / 2), .106, 0, z, 8 + i); hood(.1, 0, z, .16, .2); box(-.1, 0, z, .02, .29, .29, 0); } break;
    case 'walk': box(0, 0, 0, .2, .47, .45, 0); box(.1, 0, 0, .012, .43, .41, 33); box(.17, 0, .222, .16, .47, .014, 0); for (const s of [-1, 1]) box(.15, s * .228, .06, .12, .014, .33, 0); box(-.17, 0, .1, .16, .06, .05, 0); box(-.17, 0, -.1, .16, .06, .05, 0); break;
    case 'entry': { // stairs down to the subway: green railings on three sides, a globe on each side of the way in. x runs down the stairs
      const L = 5, W = 1.7; box(0, 0, .03, L, W, .05, 2); for (let i = 0; i < 7; i++) box(-L / 2 + .2 + i * .3, 0, .06, .045, W - .1, .014, i < 3 ? 25 : 5); for (const s of [-1, 1]) box(0, s * (W / 2 + .07), .09, L + .2, .16, .18, 6); box(L / 2 + .07, 0, .09, .16, W + .3, .18, 6);
      for (const s of [-1, 1]) { const y = s * (W / 2 + .07); box(0, y, 1.1, L, .055, .06); box(0, y, .3, L, .035, .04); box(0, y, .93, L, .035, .04); for (let x = -L / 2 + .14; x < L / 2; x += .14) box(x, y, .62, .018, .018, .64); for (const x of [-L / 2, 0, L / 2]) box(x, y, .62, .09, .09, 1.2);
        post(-L / 2, y, 1.2, 2.75, .045, .038, 0, 8); post(-L / 2, y, 2.72, 2.78, .1, .1, 0, 10); add(new THREE.SphereGeometry(.2, 14, 7, 0, 6.2832, 0, Math.PI / 2).rotateX(Math.PI / 2), -L / 2, y, 2.96, 38); add(new THREE.SphereGeometry(.2, 14, 7, 0, 6.2832, Math.PI / 2, Math.PI / 2).rotateX(Math.PI / 2), -L / 2, y, 2.96, 39); }
      const x = L / 2 + .07; box(x, 0, 1.1, .055, W, .06); box(x, 0, .3, .035, W, .04); for (let y = -W / 2 + .14; y < W / 2; y += .14) box(x, y, .62, .018, .018, .64); break; }
    case 'entryup': { // covered stairs up to an elevated line
      const N = 26, L = 8.2, H = 4.7, W = 1.9, a = Math.atan2(H, L), S = Math.hypot(L, H), slab = (y, up, w, h, p) => { const g = new THREE.BoxGeometry(S, w, h); g.rotateY(-a); add(g, 0, y, H / 2 + up, p); };
      for (let i = 0; i < N; i++) box(-L / 2 + (i + .5) * L / N, 0, (i + .5) * H / N, L / N + .03, W, .06, i % 1 ? 5 : 6); slab(0, -.22, W, .08, 13); for (const s of [-1, 1]) { slab(s * W / 2, .45, .06, 1.15, 0); slab(s * W / 2, 1.72, .025, 1.1, 12); slab(s * (W / 2 + .03), 1.06, .07, .07, 0); }
      slab(0, 2.42, W + .5, .09, 0); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = -L / 2 + i * L / 4, z = i * H / 4; box(x, s * (W / 2 + .04), z / 2 + 1.2, .11, .11, z + 2.4); }
      box(L / 2 + 1.1, 0, H, 2.2, W, .12, 6); for (const s of [-1, 1]) box(L / 2 + 1.1, s * W / 2, H + .7, 2.2, .06, 1.3); box(L / 2 + 1.1, 0, H + 2.42, 2.4, W + .5, .09); for (const s of [-1, 1]) box(L / 2 + 2.1, s * (W / 2 + .04), H / 2 + 1.2, .13, .13, H + 2.4); break; }
    case 'lift': { // a street elevator: steel frame, glass, a blue band
      const W = 2.2, H = 3.1; box(0, 0, .08, W, W, .16, 6); for (const x of [-1, 1]) for (const y of [-1, 1]) box(x * W / 2, y * W / 2, H / 2, .14, .14, H, 5); for (const s of [-1, 1]) { box(0, s * W / 2, 1.5, W - .1, .03, 2.7, 12); box(s * W / 2, 0, s < 0 ? 2.55 : 1.5, .03, W - .1, s < 0 ? .6 : 2.7, 12); box(0, s * W / 2, 1.1, W, .06, .06, 5); }
      box(-W / 2, 0, 1.15, .05, 1.2, 2.2, 22); box(-W / 2 - .02, 0, 1.15, .03, .02, 2.2, 13); box(0, 0, H + .06, W + .36, W + .36, .16, 13); for (const s of [-1, 1]) { box(s * (W / 2 + .03), 0, 2.86, .03, W + .1, .26, 26); box(0, s * (W / 2 + .03), 2.86, W + .1, .03, .26, 26); } break; }
    // Food carts: x runs toward the curb, so customers stand on the -x side. Trucks: x is forward and they serve from the right
    case 'cartgrill': { // a stainless grill cart: counter, glass, lit roof and a square umbrella
      box(0, 0, .72, 1.4, 2.4, .72, 22); box(-.02, 0, 1.1, 1.5, 2.44, .05, 20); box(.1, .35, 1.14, .9, 1.4, .05, 13); box(.1, .1, 1.19, .5, .5, .06, 27); box(.12, .65, 1.19, .5, .4, .07, 17); box(.1, -.75, 1.2, .6, .5, .12, 22); for (const x of [-.66, .66]) for (const y of [-1.16, 1.16]) box(x, y, 1.56, .05, .05, .92, 20); box(-.68, 0, 1.42, .02, 2.3, .56, 12); for (const s of [-1, 1]) box(0, s * 1.17, 1.42, 1.3, .02, .56, 12);
      box(0, 0, 2.04, 1.62, 2.6, .1, 22); box(-.82, 0, 1.93, .03, 2.62, .16); box(0, 1.31, 1.93, 1.6, .03, .16); box(0, -1.31, 1.93, 1.6, .03, .16); box(-.76, 0, 1.97, .04, 2.4, .03, 31); for (const y of [-1, 1]) { wheel(-.35, y * 1.1, .26, .26, .16); wheel(.4, y * 1.1, .26, .26, .16); } post(.45, 1.42, .1, .72, .15, .15, 25, 10); post(-.1, -.4, 2.05, 2.75, .025, .025, 5, 6); { const g = new THREE.ConeGeometry(1.5, .42, 4, 1, true).rotateX(Math.PI / 2).rotateZ(Math.PI / 4); add(g, -.2, -.1, 2.8, 0); const u = new THREE.ConeGeometry(1.48, .4, 4, 1, true).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), p = u.attributes.position, n = u.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); const ix = u.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; add(u, -.2, -.1, 2.79, 0); } break; }
    case 'cartcoffee': { // a closed aluminum breakfast cart with a window
      box(0, 0, .62, 1.5, 2.5, .5, 22); box(.7, 0, 1.6, .06, 2.5, 1.5, 22); for (const s of [-1, 1]) box(0, s * 1.22, 1.6, 1.46, .06, 1.5, 22); box(-.72, 0, .98, .06, 2.5, .26, 22); box(-.72, 0, 2.2, .06, 2.5, .34, 22); for (const s of [-1, 1]) box(-.72, s * 1.08, 1.6, .06, .34, 1.1, 22); box(0, 0, 2.4, 1.6, 2.6, .08, 20); box(-.95, 0, 1.12, .42, 2, .04, 20); box(-.6, .4, 1.36, .18, 1, .5, 12);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) box(-.58, .02 + i * .15, 1.2 + j * .2, .12, .11, .07, [27, 19, 6, 27, 17, 6][(i + j) % 6]); { const g = new THREE.BoxGeometry(.75, 2.1, .03).rotateY(.32); add(g, -1.08, 0, 2.02, 0); } box(.1, -.5, 1.3, .4, .5, .5, 20); box(-.1, 0, 2.3, 1, 1.8, .03, 31); for (const y of [-1, 1]) wheel(.1, y * 1.18, .28, .28, .18); break; }
    case 'cartdog': { // a small steel cart under a round umbrella
      box(0, 0, .68, .95, 1.7, .6, 22); box(0, 0, 1, 1, 1.76, .05, 20); for (const y of [-.5, 0, .5]) box(-.1, y, 1.05, .5, .4, .05, y ? 20 : 13); for (let i = 0; i < 6; i++) post(.36, -.66 + i * .13, 1.02, 1.15, .033, .033, [32, 26, 32, 28, 27, 26][i], 7); box(.1, .62, 1.12, .3, .3, .16, 12); box(.1, .62, 1.08, .24, .24, .07, 27); for (const y of [-1, 1]) wheel(.12, y * .92, .3, .3, .07); box(0, 1.15, .82, .05, .6, .05, 5); post(0, -.2, 1, 2.5, .022, .022, 5, 6);
      for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const a = i * Math.PI / 4, b = a + Math.PI / 4, r = 1.15, q = [[0, 0, .42], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute((s > 0 ? q : [q[0], q[2], q[1]]).flat(), 3)); g.computeVertexNormals(); add(g, 0, -.2, 2.2, i % 2 ? 25 : 0); } break; }
    case 'cartfruit': { // stepped crates of fruit under an umbrella
      for (let r = 0; r < 3; r++) { const x = -.5 + r * .42, z = .62 + r * .2; box(x, 0, z, .42, 2.5, .07, 6); box(x - .2, 0, z + .06, .03, 2.5, .1, 6); for (let i = 0; i < 5; i++) { const p = [[19, 27, 32, 0, 17], [32, 0, 19, 27, 0], [0, 17, 27, 32, 19]][r][i]; for (let k = 0; k < 8; k++) add(new THREE.IcosahedronGeometry(.066, 0), x - .1 + k % 2 * .16, -1.08 + i * .5 + (k >> 1) * .115, z + .09 + (k % 3) * .012, p); } } for (const y of [-1.15, 1.15]) for (const x of [-.62, .5]) box(x, y, .3, .05, .05, .62, 13); for (const y of [-.7, .1, .8]) box(.1, y, .17, .6, .5, .3, 6);
      post(.2, 0, .6, 2.45, .024, .024, 5, 6); for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const a = i * Math.PI / 4, b = a + Math.PI / 4, r = 1.35, q = [[0, 0, .42], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute((s > 0 ? q : [q[0], q[2], q[1]]).flat(), 3)); g.computeVertexNormals(); add(g, .05, 0, 2.15, 0); } break; }
    case 'cartices': { // a white pushcart with round lids
      box(0, 0, .66, .78, 1.2, .52, 25); box(0, 0, .93, .82, 1.24, .04, 20); for (const y of [-.34, 0, .34]) for (const x of [-.18, .18]) post(x, y, .95, .99, .13, .12, 20, 10); for (const y of [-1, 1]) wheel(.1, y * .66, .25, .25, .06); box(0, .82, .86, .04, .4, .04, 5); post(.05, -.1, .9, 2.35, .02, .02, 5, 6);
      for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const a = i * Math.PI / 4, b = a + Math.PI / 4, r = .95, q = [[0, 0, .36], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute((s > 0 ? q : [q[0], q[2], q[1]]).flat(), 3)); g.computeVertexNormals(); add(g, .05, -.1, 2.08, [0, 25, 27, 25][i % 4]); } break; }
    case 'foodtruck': case 'icetruck': { // a step van with a serving window in its right side
      const ice = type === 'icetruck', L = 6.6, X = -.2, w = 2.4; box(-.35, 0, .62, L - .6, 2.1, .3, 13); box(-.35, 1.06, 1.85, L - .6, .08, 2.2); box(-L / 2 - .02, 0, 1.85, .08, 2.2, 2.2); box(-.35, 0, 2.95, L - .5, 2.24, .08, ice ? 28 : 25); for (const [a, b] of [[-L / 2, X - w / 2], [X + w / 2, 2.6]]) box((a + b) / 2, -1.06, 1.85, b - a, .08, 2.2); box(X, -1.06, .98, w, .08, .5); box(X, -1.06, 2.62, w, .08, .66); box(X, .2, 1.75, w, .05, 1.1, 20); box(X, -.3, 2.2, w - .2, .8, .03, 31); box(X, -1.28, 1.24, w, .4, .04, 20); { const g = new THREE.BoxGeometry(w + .1, .85, .03).rotateX(.35); add(g, X, -1.46, 2.42, ice ? 28 : 0); } box(X, -.1, 1.28, w - .3, .5, .1, 13);
      { const g = new THREE.BoxGeometry(1, 2.16, 1.15), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0 && p.getX(i) > 0) p.setX(i, .22); g.computeVertexNormals(); add(g, 2.85, 0, 2.35, 1); } box(2.95, 0, 1.25, .9, 2.16, 1.08); box(3.42, 0, .68, .1, 2.2, .26, 13); box(3.41, 0, 1.2, .04, 1.3, .5, 13); for (const s of [-1, 1]) { box(3.42, s * .85, 1.2, .05, .28, .26, 3); box(-L / 2 - .07, s * .92, 1.1, .05, .16, .34, 4); wheel(2.35, s * .95, .4, .4, .26); wheel(-2, s * .92, .4, .4, .36); }
      if (ice) { box(-.35, 1.105, 1.05, L - .6, .02, .16, 28); post(1.2, 0, 3, 3.5, .06, .26, 27, 10); for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(.27 - i * .07, 10, 7), 1.2, 0, 3.55 + i * .2, 25); } else { box(-1.9, .5, 3.1, .5, .5, .26, 20); post(-1, .4, 2.98, 3.35, .14, .14, 5, 9); } break; }
    case 'bollard': post(0, 0, 0, .05, .1, .1, 13, 8); post(0, 0, .05, .92, .045, .045, 25, 8); post(0, 0, .62, .7, .048, .048, 6, 8); post(0, 0, .78, .86, .048, .048, 6, 8); break;
    case 'moto':
      for (const x of [-.68, .7]) { add(new THREE.TorusGeometry(.26, .075, 5, 12).rotateX(Math.PI / 2), x, 0, .33, 2); } box(.02, 0, .55, .8, .26, .36, 13); box(.1, 0, .83, .5, .3, .2); box(-.42, 0, .82, .62, .26, .1, 2); rod([.7, 0, .33], [.42, 0, 1.02], .04, 5); rod([.4, -.34, 1.05], [.4, .34, 1.05], .025, 2); box(.62, 0, .84, .1, .18, .16, 3); box(-.76, 0, .82, .05, .16, .08, 4);
      rod([-.28, 0, .92], [-.02, 0, 1.4], .18, 13); for (const s of [-1, 1]) { rod([.02, s * .17, 1.3], [.38, s * .28, 1.07], .06, 13); rod([-.24, s * .15, .92], [.14, s * .2, .48], .09, 2); } add(new THREE.SphereGeometry(.155, 8, 6), .06, 0, 1.58, 0); break;
    case 'police': body(5.05, 1.98, .72, .42, 1.3, .84, 1.8); for (const s of [-1, 1]) { box(-.1, s * .995, .86, 4.4, .012, .2, 18); box(-.42, s * .34, 1.93, .3, .62, .12, s < 0 ? 14 : 16); box(2.54, s * .3, .78, .03, .2, .08, s < 0 ? 16 : 14); box(-2.53, s * .3, 1.02, .03, .2, .08, s < 0 ? 14 : 16); } break;
    case 'ambulance': {
      box(-1.22, 0, 1.72, 4.1, 2.32, 2.3); box(-1.22, 0, .62, 4.3, 1.9, .3, 13); box(2.25, 0, .98, 2.2, 2.05, .95); const g = new THREE.BoxGeometry(1.5, 1.95, .98), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0 && p.getX(i) > 0) p.setX(i, .15); g.computeVertexNormals(); add(g, 1.58, 0, 1.92, 1); box(1.25, 0, 2.44, .9, 1.9, .08);
      for (const s of [-1, 1]) { box(-1.22, s * 1.168, 1.32, 4.1, .012, .34, 17); box(2.2, s * 1.03, 1.02, 2.1, .012, .26, 17); box(-.3, s * 1.17, 2.2, .7, .012, .5, 1); for (const x of [-2.15, 2.3]) wheel(x, s * .98, .4, .4, .28); box(3.36, s * .78, .98, .04, .36, .2, 3); box(-3.28, s * .98, .95, .04, .18, .4, 4); box(.86, s * .62, 2.76, .06, .9, .16, s < 0 ? 14 : 15); box(-3.29, s * .92, 2.68, .05, .34, .16, s < 0 ? 15 : 14); box(.3, s * 1.17, 2.72, .36, .03, .15, 14); box(-2.8, s * 1.17, 2.72, .36, .03, .15, 15); }
      box(-3.285, 0, 1.55, .02, 1.9, .3, 17); break;
    }
    case 'engine': case 'ladder': {
      const long = type === 'ladder', L = long ? 12.4 : 9.4, x1 = L / 2; box(x1 - 1.35, 0, 1.72, 2.7, 2.45, 2.15); box(x1 - 2.75, 0, 1.5, .5, 2.4, 1.7, long ? 0 : 5); box(-1.3 - (long ? .1 : 0), 0, long ? 1.45 : 1.62, L - 3, 2.42, long ? 1.6 : 1.95); box(-.1, 0, .62, L - .2, 1.9, .34, 13); box(x1 + .02, 0, 2.02, .03, 2.15, .85, 1); box(x1 + .1, 0, .72, .3, 2.4, .34, 5);
      for (const s of [-1, 1]) { box(x1 - .75, s * 1.232, 2.05, .95, .02, .7, 1); box(x1 - 2.05, s * 1.232, 2.05, .9, .02, .7, 1); box(-.1, s * 1.236, 1.28, L - .4, .014, .17, 6); for (const x of long ? [-x1 + 1.9, -x1 + 3.2, x1 - 1.6] : [-x1 + 2.1, x1 - 1.7]) wheel(x, s * 1.02, .52, .52, .36); box(x1 + .04, s * .92, 1.05, .05, .36, .22, 3); box(-x1 - .02, s * 1, 1.02, .05, .24, .36, 4); box(x1 - .9, s * .6, 2.88, .34, 1, .17, s < 0 ? 14 : 15); box(-x1 + .1, s * 1.05, long ? 2.35 : 2.68, .24, .24, .2, s < 0 ? 15 : 14); for (let k = 0; k < 3; k++) box(-x1 + 1.4 + k * (long ? 2.2 : 1.5), s * 1.226, long ? 1.75 : 2.05, 1.1, .02, .6, 5); }
      if (long) { for (const s of [-1, 1]) for (const z of [2.75, 3.15]) rod([-x1 - .6, s * .42, z], [x1 - .3, s * .34, z + .2], .045, 5, 5); for (let k = 0; k < 12; k++) rod([-x1 + k * 1.05, -.42, 2.75], [-x1 + k * 1.05, .42, 2.75], .03, 5, 4); box(-x1 + 2.2, 0, 2.45, 1.6, 1.3, .5, 13); } else { box(-2.2, 0, 2.66, 4, 1.7, .14, 13); rod([-4.2, .95, 2.72], [.8, .95, 2.72], .06, 5, 5); rod([-4.2, 1.1, 2.88], [.8, 1.1, 2.88], .06, 5, 5); } break;
    }
    case 'suv': body(4.75, 1.92, .7, .4, 1.28, .84, 1.76); break;
    case 'van': {
      box(-.72, 0, 1.47, 4.46, 2.05, 2.16); box(2.2, 0, .86, 1.5, 1.98, .92); const g = new THREE.BoxGeometry(1.1, 1.9, 1.16), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0 && p.getX(i) > 0) p.setX(i, -.1); g.computeVertexNormals(); add(g, 2.05, 0, 1.88, 1);
      for (const s of [-1, 1]) { box(1.05, s * 1.03, 1.9, .85, .02, .62, 1); for (const x of [-1.85, 1.95]) wheel(x, s * .9, .36, .36, .26); box(2.94, s * .74, .92, .04, .36, .2, 3); box(-2.95, s * .92, 1.25, .04, .14, .5, 4); } box(-2.955, 0, 1.95, .02, 1.5, .6, 1); break;
    }
    case 'pickup': {
      box(0, 0, .72, 5.6, 1.96, .5); box(1.95, 0, 1.03, 1.6, 1.88, .16); const g = new THREE.BoxGeometry(2.15, 1.82, .66), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { p.setX(i, p.getX(i) * .74 - .06); p.setY(i, p.getY(i) * .9); } g.computeVertexNormals(); add(g, .15, 0, 1.3, 1); box(.09, 0, 1.65, 1.5, 1.6, .08);
      for (const s of [-1, 1]) { box(-1.85, s * .92, 1.1, 1.9, .1, .3); for (const x of [-1.75, 1.78]) wheel(x, s * .86, .39, .39, .27); box(2.81, s * .72, .82, .04, .38, .2, 3); box(-2.81, s * .88, .88, .04, .16, .32, 4); } box(-2.76, 0, 1.1, .08, 1.9, .3); box(-1.85, 0, .99, 1.8, 1.74, .04, 13); break;
    }
    case 'tractor':
      box(-.3, 0, .72, 5.4, 1.1, .3, 13); box(1.55, 0, 1.85, 2.3, 2.3, 2.1); box(1.3, 0, 3.2, 1.8, 2.2, .62); box(2.705, 0, 2.3, .02, 2.05, .85, 1); for (const s of [-1, 1]) { box(1.95, s * 1.155, 2.3, .9, .02, .75, 1); for (const x of [-2.15, -.95, 2.05]) wheel(x, s * .95, .5, .5, .34); box(2.72, s * .85, .95, .05, .36, .2, 3); post(.3, s * .95, .6, 3.6, .07, .07, 5, 6); } break;
    case 'trailer':
      box(0, 0, 2.55, 12.2, 2.5, 2.75, 6); box(-.3, 0, 1.06, 11.4, 1.4, .24, 13); for (const s of [-1, 1]) { for (const x of [-5.1, -3.85]) wheel(x, s * .98, .5, .5, .34); box(4, s * .8, .55, .12, .12, 1, 5); box(-6.12, s * 1.02, 1.05, .04, .3, .16, 4); } break;
    case 'school':
      box(-.8, 0, 1.78, 9, 2.42, 2.2); box(-.8, 0, 2.94, 8.8, 2.2, .14); box(4.35, 0, 1.12, 1.9, 2.05, .95); box(3.71, 0, 2.2, .03, 2.1, .85, 1); box(0, 0, .62, 10, 1.7, .3, 13);
      for (const s of [-1, 1]) { box(-.85, s * 1.215, 2.22, 8.3, .02, .55, 1); box(-.8, s * 1.22, 1.6, 9, .02, .07, 2); box(-.8, s * 1.22, 1.22, 9, .02, .07, 2); for (const x of [-3, 3.9]) wheel(x, s * 1, .48, .48, .3); box(5.31, s * .78, 1.05, .04, .34, .22, 3); box(-5.31, s * .95, 1.4, .04, .22, .3, 4); } box(-5.31, 0, 2.25, .02, 1.5, .6, 1); break;
    default: {
      const truck = type === 'truck';
      if (truck) { box(-.88, 0, 1.86, 5.45, 2.32, 2.38, 6); box(2.88, 0, 1.08, 2, 2.27, 1.45); box(2.88, 0, 2.05, 1.85, 2.18, .68, 1); box(2.85, 0, 2.48, 2.04, 2.3, .2); box(0, 0, .56, 7.5, 1.75, .37, 2); }
      else {
        box(0, 0, .59, 4.42, 1.8, .69); const cabin = new THREE.BoxGeometry(2.95, 1.7, .64), p = cabin.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { p.setX(i, p.getX(i) * .66 - .11); p.setY(i, p.getY(i) * .88); }
        cabin.computeVertexNormals(); add(cabin, -.15, 0, 1.18, 1); box(-.26, 0, 1.51, 2.02, 1.54, .09); box(-.25, 0, 1.13, .14, 1.64, .55);
      }
      for (const s of [-1, 1]) { const y = s * (truck ? .97 : .79), r = truck ? .44 : .31; for (const x of truck ? [-2.54, 2.84] : [-1.41, 1.4]) wheel(x, y, r, r, .27); box(truck ? 3.895 : 2.22, y * .84, .63, .055, .36, .15, 3); box(truck ? -3.62 : -2.22, y * .84, .7, .055, .37, .18, 4); }
    }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(parts, 1)); return g;
}
