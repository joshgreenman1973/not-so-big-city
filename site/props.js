// Shapes for everything that stands or drives on the street. One mesh per type, shared by every copy.
// x points forward for vehicles and toward the curb for fixtures. Part codes: 0 paint, 1 windows, 2 rubber,
// 3 headlamps, 4 tail lamps, 5 metal, 6 cargo box, 7 street-light lens, 8-10 red, yellow and green lenses,
// 11 lit panel, 12 clear glass, 13 dark metal.
import * as THREE from './vendor/three.module.min.js';
export function model(type) {
  const vertices = [], normals = [], parts = [];
  function add(geo, x, y, z, part) { geo.translate(x, y, z); const g = geo.index ? geo.toNonIndexed() : geo; vertices.push(...g.attributes.position.array); normals.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.normal.count; i++) parts.push(part); }
  const box = (x, y, z, l, w, h, p = 0) => add(new THREE.BoxGeometry(l, w, h), x, y, z, p);
  const wheel = (x, y, z, r, w) => add(new THREE.CylinderGeometry(r, r, w, 10), x, y, z, 2);
  const post = (x, y, z0, z1, r0, r1, p, n = 8) => add(new THREE.CylinderGeometry(r1, r0, z1 - z0, n).rotateX(Math.PI / 2), x, y, (z0 + z1) / 2, p);
  function rod(a, b, r, p, n = 6) { const s = new THREE.Vector3(...a), e = new THREE.Vector3(...b), geo = new THREE.CylinderGeometry(r, r, s.distanceTo(e), n); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.clone().sub(s).normalize())); add(geo, ...s.lerp(e, .5).toArray(), p); }
  const bike = rider => {
    for (const x of [-.55, .55]) { add(new THREE.TorusGeometry(.33, .036, 4, 12).rotateX(Math.PI / 2), x, 0, .35, 2); rod([x, 0, .35], [x * .7, 0, .88], .034, 5); rod([x, 0, .35], [0, 0, .34], .035, rider ? 5 : 0); }
    rod([-.4, 0, .88], [.4, 0, .88], .05, rider ? 5 : 0);
    if (rider) { rod([-.26, 0, .88], [.045, 0, 1.38], .165, 0); for (const s of [-1, 1]) { rod([0, s * .13, 1.29], [.39, s * .2, .97], .058, 0); rod([-.23, s * .082, .92], [.07, s * .11, .36 + s * .135], .09, 2); } add(new THREE.SphereGeometry(.135, 8, 5), .12, 0, 1.53, 6); }
    else { box(-.05, 0, .55, .75, .07, .13); box(-.3, 0, 1, .26, .16, .06, 2); rod([.38, -.27, 1.05], [.38, .27, 1.05], .025, 2); box(.62, 0, .92, .2, .34, .2); }
  };
  switch (type) {
    case 'rack': add(new THREE.TorusGeometry(.43, .032, 5, 14).rotateX(Math.PI / 2), 0, 0, .46, 5); box(0, 0, .18, .06, .06, .4, 5); break;
    case 'bin': post(0, 0, 0, .9, .245, .32, 0, 10); post(0, 0, .865, .955, .35, .35, 2, 10); break;
    case 'cycle': bike(true); break;
    case 'dockbike': bike(false); break;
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
