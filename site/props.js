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
    case 'link': box(0, 0, 1.45, .9, .27, 2.9, 13); box(.02, .14, 1.93, .72, .012, 1.32, 11); box(.02, -.14, 1.93, .72, .012, 1.32, 11); box(0, 0, 2.93, .92, .29, .06, 5); break;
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
    case 'head': { // pole at the far right corner, one signal over the street and one on the pole
      post(0, 0, 0, 5.35, .1, .07, 5, 7); rod([0, 0, 5.2], [0, -3.7, 5.45], .045, 5, 5);
      for (const [x, y, z] of [[.1, -3.6, 4.85], [.2, .02, 3.2]]) { box(x, y, z, .2, .32, 1, 0); for (let i = 0; i < 3; i++) { add(new THREE.CylinderGeometry(.115, .115, .04, 10).rotateZ(Math.PI / 2), x + .115, y, z + .31 - i * .31, 8 + i); box(x + .19, y, z + .44 - i * .31, .2, .27, .02, 0); } } break;
    }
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
