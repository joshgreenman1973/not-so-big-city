// The sky as it stands over City Hall at the chosen moment: sun, moon with its phase, and the stars a city night shows.
// Sun and moon positions use the low-precision formulas from the Astronomical Almanac, good to about a third of a degree.
import * as THREE from './vendor/three.module.min.js';
import * as S from './shaders.js';
const RAD = Math.PI / 180, LAT = 40.7128 * RAD, LON = -74.006, sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD);
export const julian = (year, day, min, off) => Date.UTC(year, 0, 1) / 864e5 + 2440587.5 + day - 1 + (min / 60 - off) / 24;
export const sidereal = jd => ((280.46062 + 360.98564737 * (jd - 2451545) + LON) % 360 + 360) % 360 * RAD;
// from right ascension and declination to east, north, up
const toLocal = (ra, dec, th) => { const h = th - ra, c = Math.cos(dec), s = Math.sin(dec), x = c * Math.cos(h); return [-c * Math.sin(h), s * Math.cos(LAT) - x * Math.sin(LAT), s * Math.sin(LAT) + x * Math.cos(LAT)]; };
export function moonAt(jd) {
  const T = (jd - 2451545) / 36525, l = 218.32 + 481267.881 * T + 6.29 * sin(135 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + .66 * sin(235.7 + 890534.22 * T) + .21 * sin(269.9 + 954397.74 * T) - .19 * sin(357.5 + 35999.05 * T) - .11 * sin(186.5 + 966404.03 * T),
    b = 5.13 * sin(93.3 + 483202.02 * T) + .28 * sin(228.2 + 960400.89 * T) - .28 * sin(318.3 + 6003.15 * T) - .17 * sin(217.6 - 407332.21 * T), par = .9508 + .0518 * cos(135 + 477198.87 * T) + .0095 * cos(259.3 - 413335.36 * T), e = 23.439 - .013 * T,
    x = cos(b) * cos(l), y = cos(e) * cos(b) * sin(l) - sin(e) * sin(b), z = sin(e) * cos(b) * sin(l) + cos(e) * sin(b), v = toLocal(Math.atan2(y, x), Math.asin(z), sidereal(jd)), sunL = 280.46 + 36000.77 * T + 1.915 * sin(357.528 + 35999.05 * T);
  v[2] -= Math.sin(par * RAD); const n = Math.hypot(...v); // seen from the ground, not the center of the Earth
  return { dir: v.map(q => q / n), size: .2725 * par * RAD, lit: (1 - cos(b) * cos(l - sunL)) / 2 };
}
const curve = (T, h) => { if (h <= T[0][0]) return T[0].slice(1); for (let i = 1; i < T.length; i++) if (h <= T[i][0]) { const a = T[i - 1], b = T[i], k = (h - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k); } return T[T.length - 1].slice(1); };
// sky color by the sun's height in degrees: overhead, at the horizon, and the glow on the sun's side
const ZEN = [[-18, .030, .040, .078], [-12, .038, .056, .118], [-6, .085, .135, .270], [0, .190, .290, .490], [5, .225, .385, .610], [20, .205, .400, .660], [60, .175, .375, .650]],
  HOR = [[-18, .135, .118, .118], [-12, .155, .130, .150], [-6, .300, .270, .360], [0, .640, .520, .500], [5, .730, .700, .660], [20, .640, .740, .820], [60, .610, .730, .830]],
  AFT = [[-15, 0, 0, 0], [-8, .28, .09, .02], [-3, .50, .20, .03], [1, .42, .20, .02], [6, .25, .15, .03], [15, .07, .06, .03], [40, .03, .03, .02]];
export function heavens({ R, U, cam }) {
  const me = {}, scene = new THREE.Scene(), D = { uDrift: { value: new THREE.Vector2() }, uInv: { value: new THREE.Matrix4() }, uMoon: { value: new THREE.Vector3(0, 0, -1) }, uMoonR: { value: .0045 }, uStarK: { value: 0 }, uEq: { value: new THREE.Matrix3() }, uClouds: { value: 0 }, uHeap: { value: 0 } };
  const mat = (v, f, o) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...D }, depthTest: false, depthWrite: false, vertexShader: v, fragmentShader: f, ...o });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const dome = new THREE.Mesh(g, mat(S.skyVS, matchMedia('(pointer:coarse)').matches ? S.skyFS.replace('i<6', 'i<3').replace('+.5)/6.', '+.5)/3.').replace(')*.55*(1.-a)', ')*.80*(1.-a)') : S.skyFS)); dome.frustumCulled = false; scene.add(dome); let stars = null;
  me.load = async () => { const a = new Float32Array(await (await fetch('stars.json')).json()), g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(a, 5); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aM', new THREE.InterleavedBufferAttribute(b, 2, 3)); stars = new THREE.Points(g, mat(S.starVS, S.starFS, { transparent: true, blending: THREE.AdditiveBlending })); stars.frustumCulled = false; stars.renderOrder = 1; scene.add(stars); };
  me.light = (sun, jd) => {
    // Fractional tile offsets keep drift smooth across midnight and on replay.
    // How much fair-weather cloud: made up, different each day, thickest in early afternoon and mostly gone after dark.
    { const n = Math.floor(jd - .7), r = (Math.sin(n * 12.9898) * 43758.5453) % 1, h = (jd - .7) % 1 * 24; D.uHeap.value = Math.min(1, .30 + .65 * Math.abs(r)) * (.62 + .38 * Math.exp(-(((h - 9) / 5) ** 2))); }
    D.uDrift.value.set((jd*3.34)%1,(jd*.92)%1);
    me.jd = jd; const al = sun.alt / RAD; me.al = al; U.uSunT.value.set(Math.sin(sun.az) * Math.cos(sun.alt), Math.cos(sun.az) * Math.cos(sun.alt), Math.sin(sun.alt)); U.uZen.value.set(...curve(ZEN, al)); U.uHor.value.set(...curve(HOR, al)); U.uAft.value.set(...curve(AFT, al));
    const m = me.moon = moonAt(jd), t = sidereal(jd), c = Math.cos(t), s = Math.sin(t), a = Math.sin(LAT), b = Math.cos(LAT); D.uMoon.value.set(...m.dir); D.uMoonR.value = m.size; D.uEq.value.set(-s, c, 0, -a * c, -a * s, b, b * c, b * s, a); D.uStarK.value = Math.min(1, Math.max(0, (-5 - al) / 7)); };
  // weather: color of the overcast and how far it hides the sky
  me.air = a => { D.uClouds.value = 0; if (!a) return; const [c, k] = a, n = 1 - .84 * U.uNight.value, h = U.uHor.value, z = U.uZen.value, q = Math.min(1, k + .35); for (const [i, f] of ['x', 'y', 'z'].entries()) { h[f] += (c[i] * n - h[f]) * q; z[f] += (c[i] * n * .86 - z[f]) * q; } U.uAft.value.multiplyScalar(1 - q); D.uStarK.value *= 1 - q; D.uClouds.value = q; };
  me.draw = () => { D.uInv.value.copy(cam.matrixWorld).setPosition(0, 0, 0).multiply(cam.projectionMatrixInverse); if (stars) stars.visible = D.uStarK.value > .01; R.render(scene, cam); };
  return me;
}
