// The lights on two spires, and the Tribute in Light. The Empire State Building's colors come from its own calendar (bake/tonight.py reads it twice a day); the Chrysler Building's crown is always warm white.
import * as THREE from './vendor/three.module.min.js';
import { COMMON } from './shaders.js';
export const ESB = 1015862, CHRYSLER = 1036156;
const INK = { 'light blue': '#6db8ff', 'columbia blue': '#8cc4ff', 'hot pink': '#ff2f92', 'light pink': '#ff9ec8', 'neon pink': '#ff3fae', 'neon yellow': '#e6ff2e', 'mint green': '#7dffc0', red: '#ff1410', white: '#fff6e6', blue: '#1236ff', green: '#0fd13a', orange: '#ff6a0a', yellow: '#ffd91a', gold: '#ffb21c', maize: '#ffcf2a', purple: '#8a1cff', pink: '#ff5fae', teal: '#06b8a8', aqua: '#19d8e0', maroon: '#a00f22', burgundy: '#a00f2c', magenta: '#ff14a0', navy: '#1420a8', brown: '#a55a22' }, KEYS = new RegExp(`\\b(${Object.keys(INK).join('|')})\\b`, 'g'), MANY = ['#ff1410', '#ffb21c', '#0fd13a', '#1236ff'];
// a calendar entry's name turned into up to four colors, bottom to top, a pattern and what is in the mast
export function read(name) {
  const [body, top = ''] = name.toLowerCase().replace(/’/g, "'").split(/\s+with (?:a |an |the )/), C = [...new Set(body.match(KEYS) || [])].map(k => INK[k]).slice(0, 4);
  const mast = /candle/.test(top) ? 1 : /tree/.test(top) ? 2 : 0, pat = /stripe/.test(body) ? 1 : /sparkle|snow/.test(body) ? 2 : 0;
  if (/ukrain/.test(body)) return { C: [INK.blue, INK.yellow], pat, mast };
  if (!C.length && /multi|tie-dye|pastel|inclusive|flags/.test(body)) return { C: MANY, pat: 2, mast };
  if (!C.length && /snow/.test(body)) return { C: [INK.white], pat: 2, mast };
  return C.length ? { C, pat, mast } : { C: [INK.white], pat: 0, mast, vague: true };
}
const WHITE = { C: [INK.white], pat: 0, mast: 0 };
export function spires({ R, U, cam, poke }) {
  let D = null, last = '';
  fetch('tonight.json').then(r => r.ok ? r.json() : null).then(j => { D = j?.lights || {}; me.asof = j?.asof; last = ''; me.changed?.(); poke(); }).catch(() => {});
  const me = { night: '', hh: 12, show: null };
  // night is the date the evening began on, hh runs from 12 at noon to 36 at the next noon, alt is the sun's height in degrees
  me.set = (night, hh, alt) => {
    me.night = night; me.hh = hh; const dark = Math.min(1, Math.max(0, (.5 - alt) / 4)), on = (D?.[night] || []).filter(e => hh >= e[1] && hh < e[2]).sort((a, b) => (a[2] - a[1]) - (b[2] - b[1])), e = on[0]; me.entry = e; me.lit = dark > 0 && (e ? true : hh < 26);
    U.uChr.value = dark * (hh < 30 ? 1 : 0); U.uEsb.value.x = me.lit ? dark : 0; me.beams = night.slice(5) === '09-11' ? dark : 0;
    const key = e ? e[0] : ''; if (key === last) return; last = key; const s = e ? read(e[0]) : WHITE; me.show = s; U.uEsb.value.y = s.C.length; U.uEsb.value.z = s.pat; U.uEsb.value.w = s.mast; s.C.forEach((c, i) => { const q = new THREE.Color(c); U.uEsbC.value[i].set(q.r, q.g, q.b); });
  };
  me.row = bin => {
    if (bin === CHRYSLER) return ['Crown lights', 'Warm white, from sunset until 6 a.m. No calendar of other colors was found'];
    if (bin !== ESB) return null; const L = D?.[me.night] || [];
    return ['Tower lights', L.length ? `${L.map(e => e[0] + (e[1] > 12 || e[2] !== 26 ? ` (${span(e)})` : '')).join('. Also ')}. From the building’s calendar for this night${me.show?.vague ? '. The calendar doesn’t name the colors, so the model shows white' : ''}` : D ? 'White. The building’s calendar lists nothing special for this night' : 'White'];
  };
  const clock = h => h >= 30 ? 'sunrise' : h === 24 ? 'midnight' : h <= 12 ? 'sunset' : `${(Math.floor(h) % 12) || 12}${h % 1 ? ':' + String(Math.round(h % 1 * 60)).padStart(2, '0') : ''} ${h < 24 ? 'p.m.' : 'a.m.'}`, span = e => `${clock(e[1])} to ${clock(e[2])}`;
  // ---- Tribute in Light: 88 beams from the roof of the Battery Parking Garage, in two 48-foot squares
  let scene, mesh; const at = [20812 - 24000, 23761 - 24000], ax = [.314, .949], side = 14.63, H = 6437;
  function build() {
    const P = []; for (const s of [-1, 1]) for (let i = 0; i < 44; i++) { const k = Math.floor(i / 11), f = (i % 11) / 11 - .5, [a, b] = [[f, -.5], [.5, f], [-f, .5], [-.5, -f]][k], u = s * 20 + a * side, v = b * side; P.push(at[0] + ax[0] * u - ax[1] * v, at[1] + ax[1] * u + ax[0] * v); }
    const G = new THREE.InstancedBufferGeometry(), N = 40, V = [], I = []; for (let i = 0; i <= N; i++) V.push(-1, (i / N) ** 2.2, 1, (i / N) ** 2.2); for (let i = 0; i < N; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    G.setAttribute('position', new THREE.Float32BufferAttribute(V, 2)); G.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(P), 2)); G.setIndex(I); G.instanceCount = 88;
    const vs = COMMON + `
in vec2 position, aAt; out float vX,vZ,vK,vD;
void main(){ float z=position.y*${H}.; vec3 p=vec3(aAt,37.5+z); vec2 d=normalize(p.xy-uCam.xy+1e-4), s=vec2(d.y,-d.x); float far_=distance(p,uCam), r=.55+z*.0035, w=max(r,1.1*far_/uPx); vK=r/w; vX=position.x; vZ=z; p.xy+=s*position.x*w*1.6; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); vD=gl_Position.w; gl_Position.z=0.; }`, fs = COMMON + `
uniform sampler2D uD; uniform vec2 uNF; uniform float uOn; in float vX,vZ,vK,vD; layout(location=0) out vec4 o;
void main(){ float z=texelFetch(uD,ivec2(gl_FragCoord.xy),0).r*2.-1., b=2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); if(z<.999999&&vD>b*1.001+.3) discard;
  float a=exp(-vX*vX*4.)*vK*uOn*(.034+.075*exp(-vZ/900.))*(1.-smoothstep(.45,1.,vZ/${H}.)); o=vec4(vec3(.62,.76,1.)*a,1.); }`;
    mesh = new THREE.Mesh(G, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...U, uD: { value: null }, uNF: { value: null }, uOn: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide })); mesh.frustumCulled = false; scene = new THREE.Scene(); scene.add(mesh);
  }
  me.draw = (depth, nf) => { if (!me.beams) return; if (!mesh) build(); const u = mesh.material.uniforms; u.uOn.value = me.beams; u.uD.value = depth; u.uNF.value = nf; R.render(scene, cam); };
  return me;
}
