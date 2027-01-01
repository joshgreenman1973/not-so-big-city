// The surface of rivers, harbor, ponds and pools: moving ripples that reflect the sky and whatever is in the picture. The waves are for looks. They aren't based on wind or tide readings.
import * as THREE from './vendor/three.module.min.js';
import { seaVS, seaFS } from './shaders.js';
// slopes of 56 crossing waves in a square that repeats, stored in two channels
function waves(n = 128) {
  let s = 91; const rnd = () => (s = Math.imul(s, 48271) % 2147483647, (s & 0x7fffffff) / 2147483647), W = [], X = new Float32Array(n * n), Y = new Float32Array(n * n), T = new Float32Array(n * 4), S = Array.from({ length: n }, (_, i) => Math.sin(i / n * 2 * Math.PI)), sn = i => S[((i % n) + n) % n];
  while (W.length < 56) { const kx = Math.round(rnd() * 20 - 7), ky = Math.round(rnd() * 20 - 10), k = Math.hypot(kx, ky); if (k < 1.5 || k > 11) continue; const spread = .25 + .75 * Math.max(0, kx / k) ** 2; W.push([kx, ky, spread * k ** -.95, rnd() * n | 0]); }
  for (const [kx, ky, a, p] of W) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = a * sn(kx * i + ky * j + p); X[j * n + i] += c * kx; Y[j * n + i] += c * ky; }
  let v = 0; for (let i = 0; i < n * n; i++) v += X[i] ** 2 + Y[i] ** 2; const k = 1 / Math.sqrt(v / (n * n * 2)), B = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { B[i * 4] = Math.max(0, Math.min(255, 127.5 + X[i] * k * 42.5)); B[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + Y[i] * k * 42.5)); B[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(B, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const seaUniforms = () => ({
  uBursts:{value:0}, uFlash:{value:Array.from({length:7},()=>new THREE.Vector4())},
  uFirelight:{value:Array.from({length:7},()=>new THREE.Vector3())},
  uBeach: { value: null }, uBeachBox: { value: new THREE.Vector3() }, uShot: { value: null }, uVP: { value: new THREE.Matrix4() }, uInvVP: { value: new THREE.Matrix4() }, uWave: { value: waves() }, uWT: { value: 0 }, uBoat: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uHull: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) }, uBoats: { value: 0 } });
export function sea({ R, U, cam, small }) {
  const D = { uRainRay:{value:new THREE.Matrix4()}, uD: { value: null }, uNF: { value: new THREE.Vector2() } }, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...D }, vertexShader: seaVS, fragmentShader: seaFS(small ? 11 : 24), transparent: true, depthTest: false, depthWrite: false })), scene = new THREE.Scene(); mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, draw(rt, nf, boats = []) { // the six nearest ferries leave wakes
    const c = cam.position, B = boats.map(b => [b, Math.hypot(b[0] - 24000 - c.x, b[1] - 24000 - c.y, c.z)]).filter(b => b[1] < 6000).sort((a, b) => a[1] - b[1]).slice(0, 6); U.uBoats.value = B.length; B.forEach(([b], i) => { U.uBoat.value[i].set(b[0] - 24000, b[1] - 24000, b[3], b[6]); U.uHull.value[i].set(b[4], b[5]); });
    if(U.uRain.value>0) D.uRainRay.value.copy(cam.matrixWorld).setPosition(0,0,0).multiply(cam.projectionMatrixInverse);
    U.uShot.value = rt.texture; U.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uInvVP.value.copy(U.uVP.value).invert(); U.uWT.value = performance.now() / 1000 % 3600; D.uD.value = rt.depthTexture; D.uNF.value.copy(nf); R.render(scene, cam); } };
}
