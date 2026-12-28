// Fences between properties and fire escapes. bake/fences.py and bake/escapes.py say where they stand and which are recorded and which estimated.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT } from './shaders.js';
const DITHER = 'float dit(vec2 p){ return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715)))); }';
export const fenceVS = COMMON + `
in vec3 position; in vec4 aA; in vec2 aZ,aT; out vec3 vW,vN,vL; flat out vec3 vK;
void main(){ vec2 d=aA.zw-aA.xy; float L=max(length(d),.01); d/=L; vec2 n=vec2(-d.y,d.x); float h=aT.y*.05, w=aT.x>.5&&aT.x<3.5||aT.x>4.5?.018:.03; vec2 p=mix(aA.xy,aA.zw,position.x)*.01+n*position.y*w; float g=mix(aZ.x,aZ.y,position.x)*.01; vec3 q=vec3(p,g-.12+(h+.12)*position.z);
  vW=(modelMatrix*vec4(q,1.)).xyz; vN=position.z>.5&&abs(position.y)>1.5?vec3(0.,0.,1.):vec3(n*sign(position.y),0.); if(abs(position.y)>1.5){ q.xy=mix(aA.xy,aA.zw,position.x)*.01+n*sign(position.y)*w; vW=(modelMatrix*vec4(q,1.)).xyz; } vL=vec3(position.x*L*.01,q.z-g,h); vK=vec3(mod(aT.x,4.),fract(dot(floor(aA.xy*.01/7.),vec2(.754877,.569840))),0.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const CUT = `
bool open_(vec3 l, float k, float fine){ // chain link and iron pickets let you see through
  if(k<.5) return false; float px=fine; vec2 u=l.xy; float post=step(abs(fract(u.x/2.9)-.5)*2.9,.03+px*.6), rail=step(l.z-.045-px*.6,u.y); if(max(post,rail)>.5) return false;
  if(k<1.5){ vec2 q=abs(fract(vec2(u.x+u.y,u.x-u.y)/.085)-.5)*.085; float far=smoothstep(.006,.02,px); return far<.5?max(q.x,q.y)<.0425-.0035-px*.35:dit(gl_FragCoord.xy)>.20; }
  float low=step(abs(u.y-.14),.025+px*.4); if(low>.5) return false; return px<.03?abs(fract(u.x/.125)-.5)*.125>.011+px*.35:dit(gl_FragCoord.xy)>.26; }`;
export const fenceFS = COMMON + LIGHT + DITHER + CUT + `
in vec3 vW,vN,vL; flat in vec3 vK; layout(location=0) out vec4 o;
void main(){ float px=max(fwidth(vL.x),fwidth(vL.y)); if(open_(vL,vK.x,px)) discard; vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; if(n.z<-.5) n.z=1.; vec3 c;
  if(vK.x<.5){ float b=vL.x/.14, id=floor(b), r=fract(sin(id*12.99+vK.y*431.)*43758.5), near_=1.-smoothstep(.03,.09,px); c=mix(vec3(.55,.45,.34),vec3(.54,.52,.49),smoothstep(.15,.75,vK.y)); c*=1.+(r-.5)*.26*near_; float gap=smoothstep(.40,.47,abs(fract(b)-.5)); c*=1.-.5*gap*near_; c*=.86+.14*smoothstep(0.,.5,vL.y); c=mix(c,c*vec3(.84,.90,.78),(1.-smoothstep(.05,.4,vL.y))*.5); }
  else c=vK.x<1.5?vec3(.50,.52,.52):vec3(.085,.09,.09);
  if(FLAT) c=vK.x<.5?vec3(.62,.46,.30):vec3(.35,.36,.40); else if(DATA) c=vec3(.4);
  c=wx(c,n,.6); o=finish(lit(c,n,vW,uNight<.999?shadow(vW,n):1.),vW); }`;
export const fenceDepth = `precision highp float;
` + DITHER + CUT + `in vec3 vW,vN,vL; flat in vec3 vK; void main(){ if(open_(vL,vK.x,.02)) discard; }`;
// a fire escape, one balcony at a time: position is (share of the width, metres out, metres up), aK is (kind, which balconies have it, share of a floor's height, 0)
export const escapeVS = COMMON + `
in vec3 position,normal; in vec4 aK; in vec4 aA,aB; out vec3 vW,vN,vL; flat out vec2 vK;
void main(){ float n=floor(mod(aB.x,16.)), i=floor(aB.x/16.), fh=aB.y, w=aB.z, seed=fract(aB.w*.6180339); bool top=i>n-1.5, low=i<1.5; float part=aK.y; if(part>.5&&part<1.5&&top||part>1.5&&part<2.5&&!top||part>2.5&&!low){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float side=seed>.5?1.:-1.; vec3 l=vec3(position.x*w*side,position.y,position.z+aK.z*(part>1.5&&part<2.5?fh+.75:fh)); if(part>2.5&&position.z<0.) l.z=max(l.z,2.38-fh); float z=aA.z+fh*i+.22; vec2 f=vec2(cos(aA.w),sin(aA.w)), r=vec2(-f.y,f.x); vec3 p=vec3(aA.xy+r*l.x+f*l.y,z+l.z); vW=(modelMatrix*vec4(p,1.)).xyz; vN=vec3(r*normal.x*side+f*normal.y,normal.z); vL=l; vK=vec2(aK.x,seed); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const HOLES = `
bool hole(vec3 l, float k, float px){ // iron bars: floor slats, uprights, stair treads, ladder rungs
  if(k<.5) return false; bool far=px>.022; float d=dit(gl_FragCoord.xy);
  if(k<1.5) return far?d>.36:abs(fract(l.y/.085)-.5)*.085>.021+px*.2;
  if(k<2.5){ float u=k<2.25?l.x:l.y; if(l.z>.86-px*.6||l.z<.05+px*.5||abs(l.z-.46)<.014+px*.4) return false; return far?d>.16:abs(fract(u/.13)-.5)*.13>.010+px*.35; }
  if(k<3.5){ float e=min(l.y-.30,.84-l.y); if(e<.03+px*.4) return false; return far?d>.34:abs(fract(l.z/.21)-.5)*.21>.030+px*.3; }
  float e=.20-abs(l.x-(k>4.5?0.:0.)); return far?d>.35:fract(l.z/.30)*.30>.03+px*.6; }`;
export const escapeFS = COMMON + LIGHT + DITHER + HOLES + `
in vec3 vW,vN,vL; flat in vec2 vK; layout(location=0) out vec4 o;
void main(){ float px=max(max(fwidth(vL.x),fwidth(vL.y)),fwidth(vL.z)); if(hole(vL,vK.x,px)) discard; vec3 n=normalize(vN), e=uCam-vW; if(dot(n,e)<0.) n=-n; float s=fract(vK.y*7.31); vec3 c=s<.80?mix(vec3(.11,.11,.115),vec3(.19,.17,.155),s):s<.88?vec3(.36,.13,.10):s<.94?vec3(.62,.59,.51):vec3(.15,.23,.19); float rust=fract(sin(dot(floor(vL.xz*3.),vec2(12.9,78.2)))*43758.5); c=mix(c,vec3(.27,.14,.08),smoothstep(.72,1.,rust)*.35);
  if(FLAT) c=vec3(.09,.09,.11); else if(DATA) c=vec3(.3); c=wx(c,n,.5); o=finish(lit(c,n,vW,uNight<.999?shadow(vW,n):1.),vW); }`;
export const escapeDepth = `precision highp float;
` + DITHER + HOLES + `in vec3 vW,vN,vL; flat in vec2 vK; void main(){ if(hole(vL,vK.x,.012)) discard; }`;
const FENCE = (() => { const g = {}; g.position = new THREE.BufferAttribute(new Float32Array([0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, -1, 0, 1, -1, 0, 1, -1, 1, 0, -1, 1, 0, 2, 1, 1, 2, 1, 1, -2, 1, 0, -2, 1]), 3); g.index = new THREE.BufferAttribute(new Uint16Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 8, 10, 9, 8, 11, 10]), 1); return g; })();
const ESCAPE = (() => {
  const P = [], N = [], K = [], I = []; const quad = (a, b, c, d, n, k, part, z = [0, 0, 0, 0]) => { const o = P.length / 3; [a, b, c, d].forEach((p, i) => { P.push(...p); N.push(...n); K.push(k, part, z[i], 0); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const box = (x0, x1, y0, y1, z0, z1, part) => { quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], 0, part); quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], 0, part); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 0, part); };
  const D = .96; quad([-.5, .02, 0], [.5, .02, 0], [.5, D, 0], [-.5, D, 0], [0, 0, 1], 1, 0); box(-.5, .5, D - .03, D + .02, -.07, .04, 0);
  quad([-.5, D, 0], [.5, D, 0], [.5, D, .9], [-.5, D, .9], [0, 1, 0], 2, 0); for (const s of [-.5, .5]) { quad([s, 0, 0], [s, D, 0], [s, D, .9], [s, 0, .9], [Math.sign(s), 0, 0], 2.4, 0); const q = s * .86; quad([q, 0, -.62], [q, .07, -.62], [q, D, -.05], [q, D - .1, -.05], [1, 0, 0], 0, 0); }
  quad([-.36, .30, 0], [-.36, .84, 0], [.30, .84, 0], [.30, .30, 0], [-.7, 0, .7], 3, 1, [0, 0, 1, 1]); for (const y of [.30, .84]) quad([-.36, y, -.02], [-.36, y, .16], [.30, y, .16], [.30, y, -.02], [0, 1, 0], 0, 1, [0, 0, 1, 1]); // the stair up to the next balcony
  for (const y of [.30, .84]) quad([-.36, y, .84], [-.36, y, .88], [.30, y, .88], [.30, y, .84], [0, 1, 0], 0, 1, [0, 0, 1, 1]);
  const ladder = (x, y, z0, z1, part, k) => { for (const [a, b] of [[x - .065, x - .055], [x + .055, x + .065]]) quad([a, y, z0], [b, y, z0], [b, y, z1], [a, y, z1], [0, 1, 0], 0, part, [0, 0, k, k]); quad([x - .06, y, z0], [x + .06, y, z0], [x + .06, y, z1], [x - .06, y, z1], [0, 1, 0], 4, part, [0, 0, k, k]); };
  ladder(.30, .16, 0, 0, 2, 1); ladder(-.34, D + .05, -2.1, .9, 3, 0); // to the roof from the top one, and the drop ladder on the lowest
  return { position: new THREE.Float32BufferAttribute(P, 3), normal: new THREE.Float32BufferAttribute(N, 3), aK: new THREE.Float32BufferAttribute(K, 4), index: new THREE.BufferAttribute(new Uint16Array(I), 1) };
})();
const batch = (b, attrs, n) => { const g = new THREE.InstancedBufferGeometry(); for (const k in b) if (k !== 'index') g.setAttribute(k, b[k]); g.setIndex(b.index); for (const k in attrs) g.setAttribute(k, attrs[k]); g.instanceCount = n; return g; };
export function yards() {
  let have = null; const me = { on: true, ready: fetch('yards/index.json').then(r => r.json()).then(d => { have = new Set(d); }).catch(() => { }), has: k => !!have && have.has(k) };
  me.load = async k => {
    const r = await fetch(`yards/${k}.bin`); if (!r.ok) throw Error('yards'); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), [n, m] = new Uint32Array(b, 0, 2), I = (A, s) => new THREE.InstancedBufferAttribute(A, s); let o = 8;
    const bin = new Uint32Array(b, o, m); o += m * 4; const F = new Int16Array(b, o, n * 6); o += n * 12; const E = new Int16Array(b, o, m * 4); o += m * 8; const T = new Uint8Array(b, o, n * 2); o += n * 2; const H = new Uint8Array(b, o, m * 4);
    const A = new Float32Array(n * 4), Z = new Float32Array(n * 2); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { for (let c = 0; c < 4; c++) A[i * 4 + c] = F[i * 6 + c]; for (let c = 0; c < 2; c++) { const z = Z[i * 2 + c] = F[i * 6 + 4 + c]; lo = Math.min(lo, z); hi = Math.max(hi, z); } }
    let q = 0; for (let i = 0; i < m; i++) q += H[i * 4] - 1; const P = new Float32Array(q * 4), Q = new Float32Array(q * 4), known = new Map(); q = 0;
    for (let i = 0; i < m; i++) { const f = H[i * 4], z = E[i * 4 + 2]; lo = Math.min(lo, z); hi = Math.max(hi, z + f * H[i * 4 + 1] * 2 + 400); known.set(bin[i], H[i * 4 + 3]); for (let j = 1; j < f; j++, q++) { P.set([E[i * 4] / 100, E[i * 4 + 1] / 100, z / 100, E[i * 4 + 3] / 1e4], q * 4); Q.set([f + j * 16, H[i * 4 + 1] / 50, H[i * 4 + 2] / 20, bin[i] % 4093], q * 4); } }
    return { lo: lo / 100 - 1, hi: hi / 100 + 6, known, fence: n ? batch(FENCE, { aA: I(A, 4), aZ: I(Z, 2), aT: I(T, 2) }, n) : null, escape: q ? batch(ESCAPE, { aA: I(P, 4), aB: I(Q, 4) }, q) : null };
  };
  return me;
}
