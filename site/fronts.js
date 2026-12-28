// Front doors, stoops and cornices. bake/fronts.py says how each is placed; nearly all are estimates.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT } from './shaders.js';
// aS is (share of the half width, metres added to it, metres out, metres up), aQ is (steps out, steps down, part, the step it belongs to)
export const doorVS = COMMON + `
in vec3 aNum; flat out vec3 vNum; in vec4 aS,aQ; in vec3 normal; in vec4 aA; in vec4 aB; out vec3 vW,vN,vL; flat out vec4 vK;
void main(){ float h=aB.x, dw=aB.y, big=step(1.4,dw), hi=step(.7,h), sw=dw+mix(.6,.9,hi), land=mix(.75,.95,hi), run=mix(1.75,1.4,hi), n=max(1.,floor(h/.185+.5)), tr=run*h/n, part=aQ.z; if(aQ.w>=n&&aQ.w<50.||part>1.5&&part<2.5&&h<.66||part>3.5&&part<4.5&&big>.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
  bool st=aS.z>=10.; float so=min(aQ.x,n-1.), sd=min(aQ.y,n), y=st?aS.z-10.+land+so*tr:aS.z, z=aS.w+h-(st?sd*h/n:0.); if(aQ.y>90.) z=-.35; float x=aS.x*(st||aQ.w>50.?sw:dw)*.5+aS.y; vec2 f=vec2(cos(aA.w),sin(aA.w)), r=vec2(-f.y,f.x); vec3 p=vec3(aA.xy+r*x+f*y,aA.z+z);
  vW=(modelMatrix*vec4(p,1.)).xyz; vN=vec3(r*normal.x+f*normal.y,normal.z); vL=vec3(x,y,aS.w); vK=vec4(part,aB.z,aB.w,dw); vNum=aNum; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const doorFS = COMMON + LIGHT + `
in vec3 vW,vN,vL; flat in vec4 vK; flat in vec3 vNum;
uniform sampler2D uDigits;
layout(location=0) out vec4 o;
float panel(vec2 p, vec2 size){ vec2 q=abs(p)-size; return max(q.x,q.y); }
void main(){
  vec3 n=normalize(vN), e=uCam-vW;
  if(dot(n,e)<0.) n=-n;
  float k=vK.x, s=vK.z, r=fract(s*.6180339), px=max(max(fwidth(vL.x),fwidth(vL.z)),.0001);
  bool big=vK.w>1.4;
  float gl=0., ink=0., brass=0., detail=1.-smoothstep(.025,.085,px);
  vec3 stone=vK.y<.5?mix(vec3(.47,.33,.27),vec3(.55,.40,.32),r):vK.y<1.5?vec3(.80,.76,.66):vK.y<2.5?mix(vec3(.62,.61,.58),vec3(.70,.67,.62),r):vec3(.58,.50,.43), c=stone;
  if(k>.5&&k<1.5){
    vec3 wood=big?vec3(.16,.17,.17):r<.30?vec3(.18,.19,.20):r<.48?vec3(.34,.20,.12):r<.62?vec3(.10,.24,.20):r<.74?vec3(.46,.14,.11):r<.86?vec3(.80,.78,.73):vec3(.13,.17,.27);
    float h=vL.z, hw=vK.w*(big?.25:.5), x=big?abs(vL.x)-hw:vL.x;
    c=wood;
    if(detail>0.){
      // Recessed panels cut into each leaf. The two bevels catch light differently.
      float w=abs(x), mid=h>1.08?1.54:.53;
      vec2 q=vec2(abs(w-hw*.44),abs(h-mid));
      vec2 edge=q-vec2(hw*.31,h>1.08?.39:.34);
      float d=max(edge.x,edge.y), shade=edge.x>edge.y?.76:sign(h-mid)*-.6;
      c*=1.+detail*(-.18*(1.-smoothstep(-.009,.009,d))+.36*shade*(1.-smoothstep(.007,.023,abs(d))));
      float pane=big?panel(vec2(x,h-1.24),vec2(hw*.74,.70)):panel(vec2(x,h-1.56),vec2(hw*.69,.37));
      if((big || (r>.35&&r<.7)) && pane<0.){
        bool bar=!big && (abs(x)<.015 || abs(h-1.56)<.015);
        if(!bar){ c=mix(c,vec3(.12,.16,.19)+.13*smoothstep(.7,2.,h),detail); gl=detail*.64; }
      }
      vec2 handle=vec2(x-(big?-1.:1.)*(hw-.087), h-1.02);
      float latch=big?panel(handle,vec2(.019,.23)):length(handle)-.039;
      float slot=panel(vec2(x,h-.99),vec2(.138,.027));
      brass=1.-smoothstep(-px,px,big?latch:min(latch,slot));
      if(!big && abs(h-.99)<.008 && abs(x)<.116) brass*=.18;
      brass*=detail;
      c=mix(c,big?vec3(.73,.74,.72):vec3(.89,.68,.37),brass);
      c*=.70+.30*smoothstep(0.,.055,min(min(h,2.10-h),hw-w));
    }
  } else if(k<2.5&&k>1.5) c=s>50.?vec3(.55,.52,.45):vec3(.10,.105,.11);
  else if(k>2.5&&k<3.5){
    // House number in the transom. Sample a single shared, mipmapped type sheet.
    c=vec3(.14,.18,.21); gl=.84;
    if(vNum.z>.5 && detail>0.){
      float w=min(.126,(vK.w-.12)/vNum.z), u=vL.x/w+vNum.z*.5;
      float t=(vL.z-2.36)/(w*1.65)+.5;
      int i=int(floor(u));
      if(u>=0. && u<vNum.z && t>=0. && t<=1.){
        int glyph=(int(i<4?vNum.x:vNum.y)>>(6*(i&3)))&63;
        vec2 uv=(vec2(glyph%8,glyph/8)+vec2(fract(u),1.-t))/vec2(8.,5.);
        ink=textureLod(uDigits,uv,max(0.,log2(px*48./w))).r*detail;
      }
    }
    c=mix(c,vec3(.99,.87,.60),ink);
  } else if(k>4.5&&vK.y>1.5) c=r<.5?vec3(.82,.80,.75):stone;
  else if(k<.5) c*=n.z>.5?1.06:.94;
  c=wx(c,n,k<.5?1.:.4);
  vec3 L=lit(c,n,vW,uNight<.999?shadow(vW,n):1.);
  if(gl>.0) L+=vec3(1.,.72,.42)*uNight*gl*(fract(s*.37+vK.w)>.35?.55:.08)*(1.-ink);
  // Gilding glows a little at dusk, but a lit transom turns the number to a dark outline.
  float lamp=uNight*step(.35,fract(s*.37+vK.w));
  L*=1.-.85*ink*lamp;
  L+=vec3(1.,.76,.41)*(.23*ink*(1.-lamp)+.038*brass);
  o=finish(L,vW);
}
`;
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
// Low steps never show the ironwork or the upper flights. Keep their index
// buffer short instead of transforming those triangles in every shadow pass.
const LOW = {...DOOR};
{
  const indices=[];
  for(let i=0;i<DOOR.index.count;i+=6) {
    const v=DOOR.index.getX(i), step=DOOR.aQ.getW(v);
    if (DOOR.aQ.getZ(v)===2 || (step>=4 && step<50)) continue;
    for(let k=0;k<6;k++) indices.push(DOOR.index.getX(i+k));
  }
  LOW.index=new THREE.Uint16BufferAttribute(indices,1);
}
function entrances(A,B) {
  const meshes=[];
  for (const low of [true,false]) {
    const ids=[];
    for(let i=0;i<A.length;i+=4) if((B[i]<.66)===low) ids.push(i);
    if(!ids.length) continue;
    const copy=a=>{
      const v=new Float32Array(ids.length*4);
      ids.forEach((j,i)=>v.set(a.subarray(j,j+4),i*4));
      return v;
    };
    const g=batch(low?LOW:DOOR,{aA:copy(A),aB:copy(B)},ids.length);
    g.setAttribute('aNum',new THREE.InstancedBufferAttribute(new Float32Array(ids.length*3),3));
    meshes.push(g);
  }
  return meshes;
}
const GLYPHS='0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function digits() {
  const c=document.createElement('canvas');
  c.width=512; c.height=5*96;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle='#fff';ctx.font='bold 78px Georgia, serif';ctx.textAlign='center';
  for(let i=0;i<GLYPHS.length;i++) ctx.fillText(GLYPHS[i],(i%8)*64+32,(i>>3)*96+74,56);
  const t=new THREE.CanvasTexture(c);
  t.flipY=false;
  return t;
}
// Match an estimated door to the survey wall it sits on. A neighboring lot
// can be inches away, so require both the face and its outward direction.
// Only inspect a tile when walking nearby or looking at a building's card.
export function numberDoors(t, rows) {
  const grid=new Map(), found=new Map(), CELL=12, key=(x,y)=>x+128*y;
  const {aPos:p,aNrm:n}=t.b.geometry.attributes, v=p.array, a=n.array;
  for(const g of t.front.doors) {
    const {aA:A,aB:B,aNum:digits}=g.attributes;
    for(let i=0;i<g.instanceCount;i++){
      const x=A.getX(i), y=A.getY(i), angle=A.getW(i);
      const k=key(Math.floor(x/CELL),Math.floor(y/CELL));
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k).push({x,y,z:A.getZ(i),angle,nx:Math.cos(angle),ny:Math.sin(angle),rise:B.getX(i),i,digits});
    }
  }
  // The near mesh emits four successive vertices per wall face.
  for(let j=0;j+15<v.length;j+=4){
    if(a[j+3]!==1) continue;
    const id=v[j+3], x=v[j]*.02, y=v[j+1]*.02, dx=v[j+4]*.02-x, dy=v[j+5]*.02-y;
    const base=t.info.base[id]/20+(v[j+2]+32768)*.01;
    const nx=a[j]/127, ny=a[j+1]/127;
    j+=12;
    if(!(t.info.src[id]&16) || t.info.fc[id]===1 || dx*dx+dy*dy<.09) continue;
    const left=Math.floor((x+Math.min(0,dx)-.1)/CELL), right=Math.floor((x+Math.max(0,dx)+.1)/CELL);
    const bottom=Math.floor((y+Math.min(0,dy)-.1)/CELL), top=Math.floor((y+Math.max(0,dy)+.1)/CELL);
    for(let u=left;u<=right;u++) for(let w=bottom;w<=top;w++) {
      const bucket=grid.get(key(u,w));
      if(!bucket) continue;
      for(const d of bucket) {
        if(d.nx*nx+d.ny*ny<.98 || base>d.z+1.2) continue;
        const along=((d.x-x)*dx+(d.y-y)*dy)/(dx*dx+dy*dy);
        if(along<-.002 || along>1.002) continue;
        if(Math.abs((d.x-x)*d.nx+(d.y-y)*d.ny-.02)>.05) continue;
        if(d.id==null) d.id=id;
        else if(d.id!==id) d.id=-1;
      }
    }
  }
  for(const bucket of grid.values()) for(const d of bucket) {
    if(!(d.id>=0)) continue;
    const text=rows[d.id]?.[0]?.toUpperCase().match(/^(\d+(?:-\d+)?[A-Z]?)\s/)?.[1];
    if(!text || text.length>8) continue;
    // Four six-bit character indices fit exactly in a float.
    const pack=s=>[...s].reduce((n,c,i)=>n|(GLYPHS.indexOf(c)<<(6*i)),0);
    d.digits.setXYZ(d.i,pack(text.slice(0,4)),pack(text.slice(4)),text.length);
    d.digits.needsUpdate=true;
    found.set(d.id,{x:t.x+d.x,y:t.y+d.y,angle:d.angle,rise:d.rise});
  }
  return found;
}
export function fronts() {
  let have = null; const me = { on: true, ready: fetch('fronts/index.json').then(r => r.json()).then(d => { have = new Set(d); }).catch(() => { }), has: k => !!have && have.has(k) };
  me.load = async k => {
    const r = await fetch(`fronts/${k}.bin`); if (!r.ok) throw Error('fronts'); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), [n, m] = new Uint32Array(b, 0, 2), D = new Int16Array(b, 8, n * 4), C = new Int16Array(b, 8 + n * 8, m * 4), E = new Uint8Array(b, 8 + (n + m) * 8, n * 4), F = new Uint8Array(b, 8 + (n + m) * 8 + n * 4, m * 4);
    let lo = 1e9, hi = -1e9; const A = new Float32Array(n * 4), B = new Float32Array(n * 4), G = new Float32Array(m * 4), H = new Float32Array(m * 4), see = z => { lo = Math.min(lo, z); hi = Math.max(hi, z); };
    for (let i = 0; i < n * 4; i += 4) { A.set([D[i] / 100, D[i + 1] / 100, D[i + 2] / 100, D[i + 3] / 1e4], i); B.set([E[i] / 100, E[i + 1] / 100, E[i + 2], E[i + 3]], i); see(A[i + 2]); }
    for (let i = 0; i < m * 4; i += 4) { G.set([C[i] / 100, C[i + 1] / 100, C[i + 2] / 50, C[i + 3] / 1e4], i); H.set([F[i] / 4, F[i + 1] / 100, F[i + 2], F[i + 3]], i); see(G[i + 2]); }
    return { lo: lo - 2, hi: hi + 5, doors: entrances(A,B), cornice: m ? batch(CORNICE, { aA: G, aB: H }, m) : null };
  };
  return me;
}
