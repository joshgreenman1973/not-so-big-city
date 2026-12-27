// Front doors, stoops and cornices. bake/fronts.py says how each is placed; nearly all are estimates.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT } from './shaders.js';
// aS is (share of the half width, metres added to it, metres out, metres up), aQ is (steps out, steps down, part, the step it belongs to)
export const doorVS = COMMON + `
in vec4 aS,aQ; in vec3 normal; in vec4 aA; in vec4 aB; out vec3 vW,vN,vL; flat out vec4 vK;
void main(){ float h=aB.x, dw=aB.y, big=step(1.4,dw), hi=step(.7,h), sw=dw+mix(.6,.9,hi), land=mix(.75,.95,hi), run=mix(1.75,1.4,hi), n=max(1.,floor(h/.185+.5)), tr=run*h/n, part=aQ.z; if(aQ.w>=n&&aQ.w<50.||part>1.5&&part<2.5&&h<.66||part>3.5&&part<4.5&&big>.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
  bool st=aS.z>=10.; float so=min(aQ.x,n-1.), sd=min(aQ.y,n), y=st?aS.z-10.+land+so*tr:aS.z, z=aS.w+h-(st?sd*h/n:0.); if(aQ.y>90.) z=-.35; float x=aS.x*(st||aQ.w>50.?sw:dw)*.5+aS.y; vec2 f=vec2(cos(aA.w),sin(aA.w)), r=vec2(-f.y,f.x); vec3 p=vec3(aA.xy+r*x+f*y,aA.z+z);
  vW=(modelMatrix*vec4(p,1.)).xyz; vN=vec3(r*normal.x+f*normal.y,normal.z); vL=vec3(x,y,aS.w); vK=vec4(part,aB.z,aB.w,dw); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const doorFS = COMMON + LIGHT + `
in vec3 vW,vN,vL; flat in vec4 vK; layout(location=0) out vec4 o;
void main(){ vec3 n=normalize(vN), e=uCam-vW; if(dot(n,e)<0.) n=-n; float k=vK.x, s=vK.z, r=fract(s*.6180339), px=max(fwidth(vL.x),fwidth(vL.z)); bool big=vK.w>1.4; float gl=0.;
  vec3 stone=vK.y<.5?mix(vec3(.47,.33,.27),vec3(.55,.40,.32),r):vK.y<1.5?vec3(.80,.76,.66):vK.y<2.5?mix(vec3(.62,.61,.58),vec3(.70,.67,.62),r):vec3(.58,.50,.43), c=stone;
  if(k>.5&&k<1.5){ vec3 d=big?vec3(.16,.17,.17):r<.30?vec3(.09,.09,.09):r<.48?vec3(.34,.20,.12):r<.62?vec3(.10,.19,.15):r<.74?vec3(.42,.12,.10):r<.86?vec3(.80,.78,.73):vec3(.13,.17,.27); float w=big?abs(vL.x)-vK.w*.25:vL.x, hw=big?vK.w*.25:vK.w*.5; w=abs(w)/hw; float z=vL.z/2.1; bool pane=big?w<.80&&z>.10&&z<.95:r>.35&&r<.7&&w<.55&&z>.55&&z<.93; if(pane){ c=vec3(.10,.12,.13); gl=1.; } else { float a=w<.62&&(z>.10&&z<.46||z>.54&&z<.93)?1.:0.; c=d*(1.-.18*a*(1.-smoothstep(.02,.08,px))); } }
  else if(k<2.5&&k>1.5) c=s>50.?vec3(.55,.52,.45):vec3(.075,.075,.08);
  else if(k>2.5&&k<3.5){ c=vec3(.12,.14,.15); gl=1.; }
  else if(k>4.5&&vK.y>1.5) c=r<.5?vec3(.82,.80,.75):stone;
  else if(k<.5) c*=n.z>.5?1.06:.94;
  c=wx(c,n,k<.5?1.:.4); vec3 L=lit(c,n,vW,uNight<.999?shadow(vW,n):1.); if(gl>.5) L+=vec3(1.,.72,.42)*uNight*(fract(s*.37+vK.w)>.35?.55:.08); o=finish(L,vW); }`;
export const corniceVS = COMMON + `
in vec4 aS,aQ; in vec3 normal; in vec4 aA; in vec4 aB; out vec3 vW,vN,vL; flat out vec4 vK;
void main(){ float hc=aB.y, pr=(aB.z>.5?.34:.56)*min(hc,1.15), x=aS.x*aB.x*.5+aS.x*2.*aS.y*pr, y=aS.z*pr, z=aS.w*hc+.06; vec2 f=vec2(cos(aA.w),sin(aA.w)), r=vec2(-f.y,f.x); vec3 p=vec3(aA.xy+r*x+f*y,aA.z+z); vW=(modelMatrix*vec4(p,1.)).xyz; vN=vec3(r*normal.x+f*normal.y,normal.z); vL=vec3(x,aS.w,aQ.x); vK=vec4(aB.z,aB.w,hc,aB.x); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const corniceFS = COMMON + LIGHT + `
in vec3 vW,vN,vL; flat in vec4 vK; layout(location=0) out vec4 o;
void main(){ vec3 n=normalize(vN), e=uCam-vW; if(dot(n,e)<0.) n=-n; float s=vK.y, px=fwidth(vL.x), near_=1.-smoothstep(.08,.30,px); vec3 c=s<2.?vec3(.27,.20,.16):s<3.?vec3(.11,.11,.11):s<4.?vec3(.16,.23,.19):s<5.?vec3(.80,.76,.66):s<6.?vec3(.48,.36,.29):s<7.?vec3(.62,.56,.47):vec3(.36,.33,.30);
  float per=vK.x<.5?.86:.42, u=vL.x/per, b=abs(fract(u)-.5)*per, half_=vK.x<.5?.10:.09; float br=1.-smoothstep(half_-px*.5,half_+px*.5,b); if(vL.z>.5) c*=mix(.80,mix(.50,1.08,br),near_); // brackets or small blocks under the ledge, with shade between them
  c=wx(c,n,.8); o=finish(lit(c,n,vW,uNight<.999?shadow(vW,n):1.),vW); }`;
const mesh = make => { const S = [], Q = [], N = [], I = []; make((v, q, n) => { const o = S.length / 4; v.forEach((p, i) => { S.push(...p); Q.push(...(Array.isArray(q[0]) ? q[i] : q)); N.push(...n); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }); return { aS: new THREE.Float32BufferAttribute(S, 4), aQ: new THREE.Float32BufferAttribute(Q, 4), normal: new THREE.Float32BufferAttribute(N, 3), index: new THREE.BufferAttribute(new Uint16Array(I), 1) }; };
const DOOR = mesh(q => {
  const F = [0, 1, 0], wall = (x0, a0, x1, a1, z0, z1, y, k) => q([[x0, a0, y, z0], [x1, a1, y, z0], [x1, a1, y, z1], [x0, a0, y, z1]], [0, 0, k, 0], F);
  wall(-1, 0, 1, 0, 0, 2.1, .05, 1); wall(-1, 0, 1, 0, 2.14, 2.56, .05, 3); wall(-1, 0, 1, 0, 2.08, 2.16, .07, 5);
  for (const s of [-1, 1]) { wall(s, s < 0 ? -.2 : 0, s, s < 0 ? 0 : .2, 0, 2.56, .12, 5); q([[s, 0, 0, 0], [s, 0, .12, 0], [s, 0, .12, 2.56], [s, 0, 0, 2.56]], [0, 0, 5, 0], [1, 0, 0]); }
  wall(-1, -.26, 1, .26, 2.56, 2.8, .16, 5); q([[-1, -.3, 0, 2.8], [1, .3, 0, 2.8], [1, .3, .3, 2.8], [-1, -.3, .3, 2.8]], [0, 0, 5, 0], [0, 0, 1]); wall(-1, -.3, 1, .3, 2.72, 2.8, .3, 5);
  const L = [0, 0, 0, 99]; q([[-1, 0, 0, 0], [1, 0, 0, 0], [1, 0, 10, 0], [-1, 0, 10, 0]], [0, 0, 0, 99], [0, 0, 1]); // the landing, then its sides
  for (const s of [-1, 1]) { q([[s, 0, 0, 0], [s, 0, 10, 0], [s, 0, 10, 0], [s, 0, 0, 0]], [[0, 0, 0, 99], [0, 0, 0, 99], [0, 99, 0, 99], [0, 99, 0, 99]], [s, 0, 0]); q([[s, 0, 10, 0], [s, 0, 10, 0], [s, 0, 10, 0], [s, 0, 10, 0]], [[0, 0, 0, 99], [99, 98.9 * 0 + 50, 0, 99], [99, 99, 0, 99], [0, 99, 0, 99]], [s, 0, 0]); }
  for (let i = 0; i < 13; i++) { if (i) q([[-1, 0, 10, 0], [1, 0, 10, 0], [1, 0, 10, 0], [-1, 0, 10, 0]], [[i - 1, i, 0, i], [i - 1, i, 0, i], [i, i, 0, i], [i, i, 0, i]], [0, 0, 1]); q([[-1, 0, 10, 0], [1, 0, 10, 0], [1, 0, 10, 0], [-1, 0, 10, 0]], [[i, i, 0, i], [i, i, 0, i], [i, i + 1, 0, i], [i, i + 1, 0, i]], F); }
  for (const s of [-1, 1]) for (const [a, b] of [[.80, .87], [.14, .18]]) { q([[s, -s * .06, 0, a], [s, -s * .06, 10, a], [s, -s * .06, 10, b], [s, -s * .06, 0, b]], [0, 0, 2, 99], [s, 0, 0]); q([[s, -s * .06, 10, a], [s, -s * .06, 10, a], [s, -s * .06, 10, b], [s, -s * .06, 10, b]], [[0, 0, 2, 99], [99, 50, 2, 99], [99, 50, 2, 99], [0, 0, 2, 99]], [s, 0, 0]); }
  for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) for (const t of [.0, .5]) q([[s, -s * .06, 10, .0], [s, -s * .06, 10.03, .0], [s, -s * .06, 10.03, .84], [s, -s * .06, 10, .84]], [i + t, i + t, 2, i + 1], [s, 0, 0]); for (const y of [.12, .3, .48, .66, .84]) q([[s, -s * .06, y, 0], [s, -s * .06, y + .025, 0], [s, -s * .06, y + .025, .84], [s, -s * .06, y, .84]], [0, 0, 2, 99], [s, 0, 0]); }
});
const CORNICE = mesh(q => { // the outline from the roof edge down and back to the wall, run along the front
  const P = [[0, .10], [.9, .10], [1, .02], [1, -.14], [.62, -.24], [.30, -.42], [.24, -.86], [.32, -.92], [.32, -1], [0, -1]];
  for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = Math.hypot(c - a, d - b) || 1; q([[-1, a, a, b], [1, a, a, b], [1, c, c, d], [-1, c, c, d]], [i > 2 && i < 6 ? 1 : 0, 0, 0, 0], [0, (b - d) / l, (c - a) / l]); }
  for (const s of [-1, 1]) for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1]; q([[s, a, a, b], [s, c, c, d], [s, 0, 0, d], [s, 0, 0, b]], [0, 0, 0, 0], [s, 0, 0]); }
});
const batch = (b, at, n) => { const g = new THREE.InstancedBufferGeometry(); for (const k in b) if (k !== 'index') g.setAttribute(k, b[k]); g.setIndex(b.index); for (const k in at) g.setAttribute(k, new THREE.InstancedBufferAttribute(at[k], 4)); g.instanceCount = n; return g; };
export function fronts() {
  let have = null; const me = { on: true, ready: fetch('fronts/index.json').then(r => r.json()).then(d => { have = new Set(d); }).catch(() => { }), has: k => !!have && have.has(k) };
  me.load = async k => {
    const r = await fetch(`fronts/${k}.bin`); if (!r.ok) throw Error('fronts'); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), [n, m] = new Uint32Array(b, 0, 2), D = new Int16Array(b, 8, n * 4), C = new Int16Array(b, 8 + n * 8, m * 4), E = new Uint8Array(b, 8 + (n + m) * 8, n * 4), F = new Uint8Array(b, 8 + (n + m) * 8 + n * 4, m * 4);
    let lo = 1e9, hi = -1e9; const A = new Float32Array(n * 4), B = new Float32Array(n * 4), G = new Float32Array(m * 4), H = new Float32Array(m * 4), see = z => { lo = Math.min(lo, z); hi = Math.max(hi, z); };
    for (let i = 0; i < n * 4; i += 4) { A.set([D[i] / 100, D[i + 1] / 100, D[i + 2] / 100, D[i + 3] / 1e4], i); B.set([E[i] / 100, E[i + 1] / 100, E[i + 2], E[i + 3]], i); see(A[i + 2]); }
    for (let i = 0; i < m * 4; i += 4) { G.set([C[i] / 100, C[i + 1] / 100, C[i + 2] / 50, C[i + 3] / 1e4], i); H.set([F[i] / 4, F[i + 1] / 100, F[i + 2], F[i + 3]], i); see(G[i + 2]); }
    return { lo: lo - 2, hi: hi + 5, door: n ? batch(DOOR, { aA: A, aB: B }, n) : null, cornice: m ? batch(CORNICE, { aA: G, aB: H }, m) : null };
  };
  return me;
}
