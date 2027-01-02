import { towerNotes } from './towers.js';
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
  bool big=vK.w>1.4, two=vK.w>1.25; // two: a pair of narrow doors, as on brownstones
  float gl=0., ink=0., brass=0., detail=1.-smoothstep(.025,.085,px);
  vec3 stone=vK.y<.5?mix(vec3(.47,.33,.27),vec3(.55,.40,.32),r):vK.y<1.5?vec3(.80,.76,.66):vK.y<2.5?mix(vec3(.62,.61,.58),vec3(.70,.67,.62),r):vec3(.58,.50,.43), c=stone;
  if(k>.5&&k<1.5){
    vec3 wood=big?vec3(.16,.17,.17):two?(r<.42?vec3(.36,.18,.09):r<.60?vec3(.24,.13,.08):r<.86?vec3(.075,.08,.085):r<.93?vec3(.12,.20,.17):vec3(.17,.23,.32)):r<.30?vec3(.18,.19,.20):r<.48?vec3(.34,.20,.12):r<.62?vec3(.10,.24,.20):r<.74?vec3(.46,.14,.11):r<.86?vec3(.80,.78,.73):vec3(.13,.17,.27);
    float h=vL.z, hw=vK.w*(two?.25:.5), x=two?abs(vL.x)-hw:vL.x;
    c=wood;
    // The reveals under the lintel are in shadow even on a sunny facade.
    float daylight=smoothstep(0.,.105,min(2.10-h,hw-abs(x)));
    c*=.70+.30*daylight;
    if(detail>0.){
      // Recessed panels cut into each leaf. The two bevels catch light differently.
      float w=abs(x), mid=h>1.08?1.54:.53;
      // Grain runs along the stiles, across the rails.
      float grain=w>hw*.79 || abs(h-mid)<.34 ? x : h;
      if(!big) c*=1.+.055*(1.-smoothstep(.003,.014,px))*sin(grain*394.+1.6*sin(h*6.+s)+sin(grain*62.));
      vec2 q=vec2(abs(w-hw*.44),abs(h-mid));
      vec2 edge=q-vec2(hw*.31,h>1.08?.39:.34);
      float d=max(edge.x,edge.y), shade=edge.x>edge.y?.76:sign(h-mid)*-.6;
      c*=1.+detail*(-.18*(1.-smoothstep(-.009,.009,d))+.36*shade*(1.-smoothstep(.007,.023,abs(d))));
      float raised=smoothstep(-.043,-.024,d)*(1.-smoothstep(-.023,-.010,d));
      c*=1.-.12*raised+.20*raised*shade;
      float pane=two&&!big?panel(vec2(x,h-1.52),vec2(hw*.58,.43)):big?panel(vec2(x,h-1.24),vec2(hw*.74,.70)):panel(vec2(x,h-1.56),vec2(hw*.69,.37));
      bool glazed=two || (r>.35&&r<.7);
      if(glazed) c*=1.+.28*(1.-smoothstep(.0,.036,abs(pane-.025)))*sign(h-1.51);
      if(glazed && pane<0.){
        bool bar=(!two && (abs(x)<.015 || abs(h-1.56)<.015))
          || (two && !big && r>.55 && (abs(x)<.012 || abs(abs(h-1.52)-.145)<.013))
          || (big && abs(h-1.04)<.034);
        if(!bar){ c=mix(c,vec3(.12,.16,.19)+.13*smoothstep(.7,2.,h),detail); gl=detail*.72*smoothstep(0.,.045,-pane); }
      }
      vec2 handle=vec2(x-(two?-1.:1.)*(hw-.087), h-1.02);
      float latch=big?panel(handle,vec2(.019,.23)):length(handle)-.039;
      float slot=panel(vec2(x,h-.99),vec2(.138,.027));
      // Backplate, deadbolt, kick plate and recessed mail slot.
      float back=panel(handle,vec2(.042,big?.27:.096));
      float lock=length(handle-vec2(0.,.146))-.026;
      float foot=panel(vec2(x,h-.115),vec2(hw-.035,.069));
      if(two && vL.x>0. && !big && r<.55) latch=min(latch,slot);
      brass=1.-smoothstep(-px,px,min(min(big?latch:min(latch,lock),two?latch:slot),big||r>.68?foot:1.));
      c=mix(c,vec3(.41,.31,.19),.83*(1.-smoothstep(-px,px,back)));
      if(!two && abs(h-.99)<.008 && abs(x)<.116) brass*=.18;
      brass*=detail;
      if(two && vL.x>0. && !big && r<.55 && abs(h-.99)<.009 && abs(x)<.119) brass*=.12;
      c=mix(c,big?vec3(.73,.74,.72):vec3(.89,.68,.37),brass);
      if(!big) c+=vec3(.11,.083,.04)*brass*smoothstep(-.02,.016,handle.y);
      c*=.70+.30*smoothstep(0.,.035,min(min(h,2.10-h),hw-w));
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
    float rim=min(vK.w*.5-abs(vL.x),.205-abs(vL.z-2.355));
    gl*=smoothstep(.022,.04,rim);
    c=mix(vec3(.15,.125,.10),c,.12+gl);
    c=mix(c,vec3(.99,.87,.60),ink);
  } else if(k>4.5&&vK.y>1.5) c=r<.5?vec3(.82,.80,.75):stone;
  else if(k<.5) c*=n.z>.5?1.06:.94;
  if(k>4.5 && detail>0.){
    float h=vL.z, side=abs(vL.x)-.5*vK.w;
    // Dressed stone jambs and the shadow line of the projecting cap.
    float groove=min(abs(side-.041),abs(side-.158));
    float flute=(1.-smoothstep(.004,.016+px,groove))*step(.011,side);
    c*=1.-detail*(h<2.56?.31*flute+.17*(1.-smoothstep(.006,.022+px,abs(h-.26))):.28*(1.-smoothstep(.01,.064,abs(h-2.70))));
    c*=.83+.17*smoothstep(.0,.16,h);
    if(big && vL.x>0. && abs(side-.10)<.074 && abs(h-1.31)<.184){
      // Lobby intercom, brushed metal with a speaker and a grid of call buttons.
      vec2 u=vec2(side-.10,h-1.31);
      c=vec3(.39,.40,.40);
      if(u.y>.042) c*=.35+.65*smoothstep(.18,.33,length(fract(u*85.)-.5));
      else if(abs(u.x)<.055 && u.y>-.153) c*=.1+.85*step(.14,fract(u.y*35.));
    }
  }
  c=wx(c,n,k<.5?1.:.4);
  vec3 L=lit(c,n,vW,uNight<.999?shadow(vW,n):1.);
  if(gl>0. || brass>0.){
    vec3 dir=reflect(-normalize(e),n);
    float f=1.-abs(dot(n,normalize(e)));
    float skyline=smoothstep(.015,.31,dir.z);
    L+=(1.-ink)*gl*(.09+.47*f*f*f)*mix(uGnd*.42,uSky,skyline);
    L+=brass*vec3(1.,.87,.64)*(.06+.32*smoothstep(.4,.9,fract(vL.z*19.)))*uSky;
  }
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
  // Close the ends and underside of the surround. These are visible walking
  // parallel to the facade or looking up the steps from below.
  const stone = [0,0,5,0];
  for(const s of [-1,1]){
    const end=(w,y0,y1,z0,z1)=>q([[s,s*w,y0,z0],[s,s*w,y1,z0],[s,s*w,y1,z1],[s,s*w,y0,z1]],stone,[s,0,0]);
    end(.2,0,.12,0,2.56); end(.26,0,.16,2.56,2.72); end(.30,0,.30,2.72,2.8);
  }
  const under=(w,y0,y1,z)=>q([[-1,-w,y0,z],[1,w,y0,z],[1,w,y1,z],[-1,-w,y1,z]],stone,[0,0,-1]);
  under(.26,.014,.16,2.56); under(.30,0,.30,2.72);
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
// Window boxes and air conditioners are invented. Use only complete wall quads from
// worker.js wall(), never pitched fragments, free-form meshes or storefronts.
// Two batches per nearby tile. X is along the window, Y points out of the wall.
const UNIT = mesh(q => {
  const face=(y,x,z,k)=>q([[-x,y,0,0],[x,y,0,0],[x,y,z,0],[-x,y,z,0]], [k,0,0,0], [0,1,0]);
  face(1,1,1,1); // condenser
  face(.055,1,1.06,2); // expandable side panels
  for (const x of [-1,1]) q([[x,0,0,0],[x,1,0,0],[x,1,1,0],[x,0,1,0]], [3,0,0,0], [x,0,0]);
  for (const z of [0,1]) q([[-1,0,z,0],[1,0,z,0],[1,1,z,0],[-1,1,z,0]], [4,0,0,0], [0,0,2*z-1]);
});
// A flared trough with a rolled lip. Small sprays rise from it, each with
// its own asymmetry so that the edge doesn't read as a straight hedge.
const BOX = mesh(q => {
  const trough=(a,b,z,t,k)=>{
    q([[-a,.26*a,z,0],[a,.26*a,z,0],[b,.26*b,t,0],[-b,.26*b,t,0]],[k,0,0,0],[0,1,0]);
    for (const s of [-1,1]) q([[s*a,0,z,0],[s*a,.26*a,z,0],[s*b,.26*b,t,0],[s*b,0,t,0]],[k,0,0,0],[s,0,0]);
  };
  trough(.89,.98,-.126,.038,5); trough(1,1,.038,.073,5);
  for (const z of [-.126,.073]) q([[-.9,0,z,0],[.9,0,z,0],[.9,.235,z,0],[-.9,.235,z,0]], [5,0,0,0], [0,0,z>0?1:-1]);
  let seed=73;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let j=0;j<8;j++){
    const x=(j-3.5)*.24, y=.115+.075*rnd(), z=.14+.085*rnd();
    // Four groups of leaves, some hanging forward over the rim.
    for(let a=0;a<4;a++){
      const X=x+(rnd()-.5)*.23, Y=y+.11*rnd(), Z=z-.07*rnd();
      const tip=a===0?-.038-rnd()*.067:Z+.085*rnd();
      q([[X-.16,Y-.09,.047,0],[X-.05,Y-.026,Z,0],[X+.145,Y+.026,tip,0],[X+.076,Y+.086,.064,0]],
        [6,j,rnd(),0],[rnd()-.5,.75,.41]);
    }
    for(let b=0;b<4;b++){
      const X=x+(rnd()-.5)*.19, Y=y+.08*rnd(), Z=z+.006+rnd()*.067, r=.023+.018*rnd();
      q([[X-.013,Y-.05,.05,0],[X+.012,Y-.05,.05,0],[X+.009,Y,Z,0],[X-.008,Y,Z,0]],
        [6,j,.46,0],[0,1,.15]);
      const p=(u,v)=>[X+u*r*2,Y-v*r*.48,Z+v*r*.88,0];
      q([p(-1,-1),p(1,-1),p(1,1),p(-1,1)],
        [[7,j,-1,-1],[7,j,1,-1],[7,j,1,1],[7,j,-1,1]],[0,.8,.6]);
    }
  }
});
export const unitVS = COMMON + `
in vec4 aS,aQ,aA,aB; in vec3 normal; uniform float uDay,uReach;
out vec3 vL,vW,vN; flat out vec2 vK;
void main(){
  vec2 f=normalize(aB.xy), r=vec2(-f.y,f.x);
  vec3 p=aS.xyz*vec3(aQ.x==2.?aA.w:.247+.068*aB.z,.255+.138*aB.z,.31+.082*aB.z);
  vN=vec3(r*normal.x+f*normal.y,normal.z);
  vL=aS.xyz; vK=vec2(aQ.x,aB.w);
  vec4 w=modelMatrix*vec4(aA.xyz,1.);
  vec3 toEye=uCam-w.xyz;
  if(dot(toEye,toEye)>uReach*uReach||dot(toEye.xy,f)<-.2){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(aQ.x>=5.){
    float day=uDay+12.*(aB.z-.5);
    float growth=smoothstep(86.,139.,day)*(1.-smoothstep(251.,279.,day));
    if(growth<=0.) { gl_Position=vec4(2.,2.,2.,1.); return; }
    p=aS.xyz; p.x*=min(.54,aA.w)*(.84+.16*aB.z);
    if(aQ.x>5.){
      float height=fract(aB.z*9.4+aQ.y*.62);
      p.z=.055+(p.z-.055)*growth*(.78+.49*height);
      vL=vec3(aQ.zw,height);
      if(aQ.x==7. && growth<.25+.58*height){ gl_Position=vec4(2.,2.,2.,1.); return; }
    }
  }
  w.xyz+=vec3(r*p.x+f*p.y,p.z); vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
export const unitFS = COMMON + LIGHT + `
in vec3 vL,vW,vN; flat in vec2 vK; layout(location=0) out vec4 o;
float slots(float x){
  float w=fwidth(x);
  return mix(1.-smoothstep(.20,.27+w,abs(fract(x)-.5)),.52,smoothstep(.22,1.,w));
}
void main(){
  vec3 n=normalize(vN), c=mix(vec3(.59,.60,.60),vec3(.90,.875,.80),vK.y);
  float x=abs(vL.x), y=vL.y, z=vL.z;
  if(vK.x==1.){
    float edge=min(.92-x,min(z-.085,.92-z)*1.4);
    float grille=.31+.15*slots(z*18.)+.12*slots(x*16.);
    c*=mix(1.,mix(grille,.80,1.-smoothstep(.01,.05,abs(x-.33))),smoothstep(0.,.035,edge));
  }else if(vK.x==2.) c*=z>1.?.98:.68+.15*slots(x*16.);
  else if(vK.x==3.&&y>.19&&y<.81&&z>.14&&z<.85) c*=.48+.42*slots(y*11.);
  if(vK.x<5.) c*=.86+.14*smoothstep(.02,.18,y);
  if(vK.x==5.){
    c=vK.y<.4?vec3(.60,.29,.17):vK.y<.68?vec3(.28,.32,.28):vec3(.18,.18,.17);
    if(n.z>.5) c=vec3(.14,.10,.06);
    else c*=z>.038?1.12:.78+.22*smoothstep(-.14,-.01,z);
  }else if(vK.x==6.){
    c=mix(vec3(.14,.28,.086),vec3(.46,.61,.20),vL.z);
  }else if(vK.x==7.){
    vec2 p=vL.xy;
    float r=length(p);
    if(r>.99-.22*abs(2.*p.x*p.y)) discard;
    // A few contrasting flowers among geranium reds, cream, rose and violet.
    float tint=fract(vK.y+.11*vL.z);
    c=tint<.30?vec3(1.,.23,.19):tint<.53?vec3(.99,.94,.78):tint<.80?vec3(1.,.48,.64):vec3(.71,.49,.96);
    c=mix(vec3(1.,.74,.22),c,smoothstep(.12,.33,r));
  }
  vec3 light=lit(wx(c,n,1.),n,vW,uNight<.999?shadow(vW,n):1.);
  if(vK.x==7.) light+=lin(c)*uSky*.41;
  o=finish(light,vW);
}`;
// Building meshes start beneath the lowest point of the lot. Use the
// recorded grade above that base for the windows, exactly as on the card.
// The low byte stays unchanged (use + location), bits 8-18 carry grade in
// twentieths of a metre. All fit exactly in the existing RGBA32F table.
// The next bits select a near-view facade by building identification number.
// Keep ordinary roofs, silhouettes, use classes and picks for these buildings.
const specialFront = new Map([[1082908,1],[4536844,2],[2114490,3],[1015862,4],
  // Keep these silhouettes. Wall codes 68–72 correspond to site/towers.js.
  [1091010,5],[4622937,6],[4005166,7],[1090825,8],[1089972,9]]);
export function facadeTable(tab,{gr,bin}){
  let towers=false;
  for(let i=0;i<bin.length;i++){
    const o=i*8;
    const grade=Math.max(0,Math.min(gr[i],2047,Math.floor((tab[o+6]-2.3)*20)));
    const material=tab[o+2], shade=(material-16)%60;
    // The finish must be mapped or filed. Do not promote estimated colors,
    // old industrial sheds, or low-rise glass additions to curtain walls.
    const glazed=material>=76 && shade>=31 && shade<39 &&
      tab[o+1]>=1990 && tab[o+6]-grade*.05>=36;
    const style=specialFront.get(bin[i]) || (glazed ? 10 : 0);
    if(style>=5 || towerNotes[bin[i]]) towers=true;
    tab[o+7]=(tab[o+7]&255)+grade*256+style*524288;
  }
  return towers;
}

// Reorder the index only. A single tile can contain thousands of ordinary
// houses and one tower. The tower program should never shade the houses.
export function towerGroups(b){
  const {pos,nrm,wal,idx,tab}=b;
  let tail=idx.length;
  for(let j=0;j<tail;){
    const i=idx[j], at=4*i, kind=nrm[at+3], id=pos[at+3];
    const custom=kind===4 && wal[i*2]>=60 && wal[i*2]<96;
    const mapped=kind===1 && (tab[id*8+7]>>19)>=5;
    if((custom || mapped) && Math.abs(nrm[at+2])<89){
      tail-=3;
      for(let k=0;k<3;k++){
        const t=idx[j+k]; idx[j+k]=idx[tail+k]; idx[tail+k]=t;
      }
    }else j+=3;
  }
  return tail;
}

export function windowUnits(t,small) {
  const attr=t.b.geometry.attributes, P=attr.aPos.array, N=attr.aNrm.array, W=attr.aWal.array;
  const tab=t.tab.image.data, A=[], B=[], C=[], D=[];
  for(let i=0;i+15<P.length;i+=4){
    if(N[i+3]!==1 || W[i/2]!==0) continue;
    const len=W[i/2+1];
    if(len<72 || len>1200 || W[i/2+2]!==len || W[i/2+4]!==len || W[i/2+6]!==0) continue;
    const id=P[i+3], o=id*8, year=tab[o+1], use=(tab[o+7]>>4)&7;
    if((use!==1 && use!==2) || year<1700 || year>1985 || P[i+15]!==id) continue;
    const m=tab[o+2], kind=m<16?m:(m-16)%60;
    if(m<16 ? m===7 || m===9 || m===15 : kind>=31 && kind<=38 || kind>=54) continue;
    const grade=((tab[o+7]>>8)&2047)*.05;
    const floors=tab[o+5], H=tab[o+6]-grade, width=len*.05;
    if(H<5 || H>67 || floors>20) continue;
    // Same grid as WALLGRID in shaders.js, including three-across row houses.
    const pitch=floors>.9?H/floors:0, fh0=pitch>2.3 && pitch<6.5?pitch:3.1;
    const row=width>3.6 && width<9 && H<18.5;
    const cols=row ? Math.round(width/1.9) : Math.max(1,Math.floor(width/2.9));
    const half=row ? Math.min(.31,Math.max(.20,.51*cols/width))*width/cols : width/cols*.22;
    const limits=attr.aTB?.array;
    const bottom=(limits?limits[i/2+1]*.02:(P[i+2]+32768)*.01)-grade;
    const top=(limits?limits[i/2]*.02:(Math.min(P[i+10],P[i+14])+32768)*.01)-grade;
    const whole=Math.floor(floors+.25), each=top/Math.max(whole,1);
    const rows=floors>.9 && H-top<6 && each>2.45 && each<6.5?whole:Math.max(1,Math.floor(top/fh0+.5)), fh=top/rows; if(fh<2.3) continue;
    const seed=Math.imul(t.info.bin[id],1597334677)^Math.imul(P[i],3812015801)^Math.imul(P[i+1],2654435761);
    for(let j=1;j<rows;j++){
      if((j+.27)*fh<bottom+.06) continue;
      const planted=((Math.imul(seed^j,0x9e3779b1)>>>24)<(row?48:23));
      for(let k=0;k<cols;k++){
        let h=seed^Math.imul(j,374761393)^Math.imul(k,668265263);
        h=Math.imul(h^h>>>16,0x7feb352d); h=Math.imul(h^h>>>15,0x846ca68b); h^=h>>>16;
        const ac=(h&255)<(use===1?40:year<1960?69:46);
        if(!ac && (j>6 || (h>>>24)>=(planted?139:row?17:9))) continue;
        const f=(k+.5)/cols;
        (ac?A:C).push((P[i]+f*(P[i+4]-P[i]))*.02,(P[i+1]+f*(P[i+5]-P[i+1]))*.02,
          tab[o]+grade+(j+.27)*fh+.015,half-.036);
        (ac?B:D).push(N[i],N[i+1],(h>>>8&255)/255,(h>>>16&255)/255);
      }
    }
  }
  const batches=[];
  // Keep the full list on the CPU. Refill the small draw list only after
  // moving 18 m, with a buffer wider than that outside the visible radius.
  for(const [model,a,b,range] of [[UNIT,A,B,small?95:145],[BOX,C,D,small?68:102]]) {
    if(!a.length) continue;
    const src=Float32Array.from(a), style=Float32Array.from(b);
    const g=batch(model,{aA:new Float32Array(a.length),aB:new Float32Array(b.length)},a.length/4);
    const {aA,aB}=g.attributes;
    let lastX=Infinity,lastY=Infinity,lastZ=Infinity;
    g.range=range;
    g.nearby=(x,y,z,day)=>{
      if(model===BOX && (day<80 || day>285)) return false;
      if((x-lastX)**2+(y-lastY)**2+(z-lastZ)**2>18**2){
        let j=0;
        for(let i=0;i<src.length;i+=4){
          const dx=x-src[i], dy=y-src[i+1];
          if(dx*dx+dy*dy+(z-src[i+2])**2>(range+19)**2) continue;
          for(let k=0;k<4;k++,j++) { aA.array[j]=src[i+k]; aB.array[j]=style[i+k]; }
        }
        lastX=x; lastY=y; lastZ=z;
        g.instanceCount=j/4;
        for(const q of [aA,aB]) if(j) { q.clearUpdateRanges(); q.addUpdateRange(0,j); q.needsUpdate=true; }
      }
      return g.instanceCount>0;
    };
    batches.push(g);
  }
  return batches;
}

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
// Brownstones have their own stoop, below, so only the doorway comes from here.
const TOP = {...DOOR};
{
  const indices=[];
  for(let i=0;i<DOOR.index.count;i+=6) if([1,3,5].includes(DOOR.aQ.getZ(DOOR.index.getX(i)))) for(let k=0;k<6;k++) indices.push(DOOR.index.getX(i+k));
  TOP.index=new THREE.Uint16BufferAttribute(indices,1);
}
// ---------- brownstone stoops and front yards, drawn from photographs of Park Slope, Bedford-Stuyvesant and Fort Greene
// aX: share of a width, meters added, which width (0 the steps, 1 the door, 2 out to the ends of the front, 3 across a planting bed). aY: meters out, share of the landing, steps out, share of the way to the sidewalk.
// aZ: meters up, share of the door's height, steps down, whether it follows the slope of the ground. aK: part, the step it belongs to, who has it (1 iron rails, 2 solid sides, 3 a yard, 4 a bed)
export const stoopVS = COMMON + `
in vec3 aX,aK,normal; in vec4 aY,aZ; in vec2 aL; in vec4 aA,aB,aG,aT; out vec3 vW,vN,vP; out vec2 vL; out float vFe; flat out vec4 vK;
void main(){ float h=aB.x, n=max(1.,floor(h/.185+.5)), rise=h/n, land=clamp((aG.x-n*.28)*.8,.8,1.35), tr=(aG.x-land)/n, sw=aB.y*.5+.42, who=aK.z;
  float sd=sign(aX.x), ext=(sd<0.?aG.z:aG.w)-.04, inner=sw+(aG.x>aG.y-.5?.42:.30); bool yard=aG.y>1.3;
  if(aK.y>=n&&aK.y<50.||who>.5&&who<1.5&&aT.x>1.5||who>1.5&&who<2.5&&aT.x<1.5||who>2.5&&(!yard||who>3.5&&ext-inner<.75)){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float x=aX.z<.5?aX.x*sw:aX.z<1.5?aX.x*aB.y*.5:aX.z<2.5?aX.x*ext:sd*mix(inner,ext,abs(aX.x)-1.); x+=aX.y;
  float y=aY.x+aY.y*land+min(aY.z,n)*tr+aY.w*aG.y, z=aZ.x+aZ.y*h-min(aZ.z,n)*rise+aZ.w*(aT.y*x+aT.z*(y-.8));
  vec2 f=vec2(cos(aA.w),sin(aA.w)), r=vec2(-f.y,f.x); vec3 p=vec3(aA.xy+r*x+f*y,aA.z+z);
  vW=(modelMatrix*vec4(p,1.)).xyz; vN=vec3(r*normal.x+f*normal.y,normal.z); vP=vec3(x,y,z); vL=aL; vFe=abs(normal.x)>.5?y:x; vK=vec4(aK.x,aB.z,aB.w,rise); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const SHAPES = `
float turned(float v){ // half the width of a cast-iron post, foot to top
  return v<.10?.95:v<.16?.55:v<.52?mix(.95,.42,smoothstep(.22,.52,v))*smoothstep(.10,.24,v):v<.58?.75:v<.86?.42+.22*sin((v-.58)*11.2):.80; }
bool gone(float k,vec2 l,vec3 p,float px){
  if(k>1.5&&k<2.5) return px<.05&&abs(l.x)>turned(l.y);
  if(k>3.5&&k<4.5){ vec2 q=vec2(abs(l.x),l.y-.62); return q.y>0.&&length(q*vec2(1.,2.6))>1.; }
  if(k>8.5){ float z=l.y, u=l.x/.125, post=abs(fract(l.x/1.9)-.5)*1.9; if(z<.0||post<.026+px*.5&&z<1.05||abs(z-.12)<.02+px*.4||abs(z-.86)<.02+px*.4) return false; if(px>.045) return z>.98||fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>.3; float w=abs(fract(u)-.5)*.125; return w>(z>.90?mix(.022,.0,(z-.90)/.11):.0095)+px*.35; }
  return false; }`;
export const stoopDepth = `precision highp float; in vec3 vP; in vec2 vL; in float vFe; flat in vec4 vK;` + SHAPES + `void main(){ if(gone(vK.x,vK.x>8.5?vec2(vFe,vL.y):vL,vP,.01)) discard; }`;
export const stoopFS = COMMON + LIGHT + SHAPES + `
in vec3 vW,vN,vP; in vec2 vL; in float vFe; flat in vec4 vK; uniform float uDay; layout(location=0) out vec4 o; float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float soft(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
void main(){ float k=vK.x, s=vK.z, r=fract(s*.6180339), px=max(max(fwidth(vP.x),fwidth(vP.y)),fwidth(vP.z)); vec2 l=k>8.5?vec2(vFe,vL.y):vL; if(gone(k,l,vP,px)) discard;
  vec3 n=normalize(vN), e=uCam-vW; if(dot(n,e)<0.) n=-n; float near_=1.-smoothstep(.02,.09,px);
  vec3 stone=vK.y<.5?mix(vec3(.43,.30,.245),vec3(.53,.385,.31),r):vK.y<1.5?vec3(.76,.72,.62):vK.y<2.5?vec3(.60,.58,.54):vec3(.53,.42,.35), c=stone; float cover=1.;
  if(k<.5||k>2.5&&k<3.5||k>4.5&&k<5.5){ c*=1.+near_*(.16*(soft(vP.xy*2.3+vP.z*3.1+s)-.5)+.10*(h2(floor((vP.xy+vP.zx)*38.))-.5)); if(k<.5){ if(n.z>.5) c*=mix(1.05,.93,near_*soft(vec2(vP.x*2.2,vP.y*9.))); else if(abs(vL.y)>0.) c*=mix(.62,1.,smoothstep(1.,.45,vL.y)); } } // each riser is shaded under the lip of the step above
  else if(k<2.5) c=r<.78?vec3(.095,.10,.105):r<.9?vec3(.25,.16,.13):vec3(.19,.22,.21);
  else if(k<4.5){ c=vec3(.07,.06,.055); cover=0.; }
  else if(k<6.5){ c=r<.55?vec3(.47,.48,.48):r<.8?vec3(.55,.53,.49):vec3(.46,.37,.33); vec2 q=vP.xy/vec2(.92,.76)+vec2(s*.37,0.); q.x+=.5*mod(floor(q.y),2.); vec2 w=fwidth(q), l=.5-abs(fract(q)-.5); c*=1.+.10*near_*(h2(floor(q)+s)-.5); c*=1.-.28*(1.-smoothstep(.01,.01+w.x*1.2,l.x)*smoothstep(.01,.01+w.y*1.2,l.y))*(1.-smoothstep(.15,.5,w.x)); }
  else if(k<8.5){ float cold=1.-smoothstep(70.,125.,uDay)*(1.-smoothstep(295.,340.,uDay)), g=soft(vP.xy*7.+vP.z*9.+s), g2=h2(floor((vP.xy+vP.z*.7)*34.)); bool top=k>7.5; vec3 leaf=mix(vec3(.20,.34,.13),vec3(.36,.50,.20),g*.6+r*.4), bare=top?vec3(.17,.23,.13):vec3(.30,.24,.18); c=mix(leaf,bare,cold); if(!top) c=mix(c,vec3(.27,.20,.15),smoothstep(.45,.7,g)*.8); c*=1.+near_*(.55*(g2-.5)); if(top) c*=.72+.4*clamp(n.z,0.,1.); }
  else { c=vec3(.085,.09,.095); cover=.5; }
  c=wx(c,n,cover); if(uSnow>0.&&k>8.5&&vL.y>.84) c=mix(c,vec3(.88,.91,.94),.6*uSnow);
  float sh=uNight<.999?shadow(vW,n):1.; o=finish(lit(c,n,vW,sh),vW); }`;
const STOOP = (() => {
  const X = [], Y = [], Z = [], K = [], L = [], N = [], I = [];
  const quad = (v, k, n, l) => { const o = X.length / 3; v.forEach(([x, y, z], i) => { X.push(...x); Y.push(...y); Z.push(...z); K.push(...(Array.isArray(k[0]) ? k[i] : k)); N.push(...n); L.push(...(l ? l[i] : [0, 0])); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const UV = [[0, 0], [1, 0], [1, 1], [0, 1]], y = (m = 0, l = 0, s = 0, w = 0) => [m, l, s, w], z = (m = 0, h = 0, s = 0, g = 0) => [m, h, s, g];
  // a box from corner to corner; each corner is given in the three systems above
  const box = (x0, x1, y0, y1, z0, z1, k, skip = '') => { const q = (a, n, f) => skip.includes(f) || quad(a, k, n);
    q([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], 'f'); q([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], 'b'); q([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0], 'l'); q([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], 'r'); q([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], 't'); };
  const A = [-1, 0, 0], B = [1, 0, 0], NOSE = .04, LIP = .055;
  for (let i = 0; i < 14; i++) { const k = [0, i, 0]; // a riser, then the slab above it with its projecting lip
    quad([[A, y(0, 1, i), z(0, 1, i + 1)], [B, y(0, 1, i), z(0, 1, i + 1)], [B, y(0, 1, i), z(-LIP, 1, i)], [A, y(0, 1, i), z(-LIP, 1, i)]], k, [0, 1, 0], [[0, .02], [1, .02], [1, 1], [0, 1]]);
    quad([[A, y(NOSE, 1, i), z(-LIP, 1, i)], [B, y(NOSE, 1, i), z(-LIP, 1, i)], [B, y(NOSE, 1, i), z(0, 1, i)], [A, y(NOSE, 1, i), z(0, 1, i)]], k, [0, 1, 0]);
    quad([[A, i ? y(0, 1, i - 1) : y(), z(0, 1, i)], [B, i ? y(0, 1, i - 1) : y(), z(0, 1, i)], [B, y(NOSE, 1, i), z(0, 1, i)], [A, y(NOSE, 1, i), z(0, 1, i)]], k, [0, 0, 1]); }
  for (const s of [-1, 1]) { const S = [s, 0, 0], W = [s, s * .008, 0], k = [3, 99, 0], out = [s, 0, 0];
    quad([[S, y(), z(-.4)], [S, y(0, 1), z(-.4)], [S, y(0, 1), z(-.03, 1)], [S, y(), z(-.03, 1)]], k, out); quad([[S, y(0, 1), z(-.4)], [S, y(0, 1, 99), z(-.4)], [S, y(0, 1, 99), z(-.03)], [S, y(0, 1), z(-.03, 1)]], k, out);
    quad([[W, y(.12), z(-.02)], [W, y(-.02, 1), z(-.02)], [W, y(-.02, 1), z(-.22, 1)], [W, y(.12), z(-.22, 1)]], [4, 99, 0], out, [[-1, 0], [1, 0], [1, 1], [-1, 1]]); // the way in under the stoop
    // cast iron: a post on each step, a heavy rail and a newel at the foot
    const post = (Yc, Zc, k) => { const c = -s * .13, w = .062; quad([[[s, c, 0], [Yc[0] - w, ...Yc.slice(1)], Zc(0)], [[s, c, 0], [Yc[0] + w, ...Yc.slice(1)], Zc(0)], [[s, c, 0], [Yc[0] + w, ...Yc.slice(1)], Zc(.80)], [[s, c, 0], [Yc[0] - w, ...Yc.slice(1)], Zc(.80)]], k, [1, 0, 0], UV.map(([a, b]) => [a * 2 - 1, b])); quad([[[s, c - w, 0], Yc, Zc(0)], [[s, c + w, 0], Yc, Zc(0)], [[s, c + w, 0], Yc, Zc(.80)], [[s, c - w, 0], Yc, Zc(.80)]], k, [0, 1, 0], UV.map(([a, b]) => [a * 2 - 1, b])); };
    for (let i = 1; i < 14; i++) post(y(0, 1, i - .5), h => z(h, 1, i), [2, i, 1]); for (const q of [.18, .5, .82]) post(y(0, q), h => z(h, 1), [2, 99, 1]);
    const rail = (dx, w, z0, z1, part, who) => { const a = [s, dx - w, 0], b = [s, dx + w, 0], k = [part, 99, who], P = [[y(.02), 1, 0], [y(0, 1), 1, 0], [y(0, 1, 99), 0, 0]]; for (let i = 0; i < 2; i++) { const [p, ph] = P[i], [q, qh] = P[i + 1], n = i ? [0, .5, .86] : [0, 0, 1]; quad([[a, p, z(z1, ph)], [b, p, z(z1, ph)], [b, q, z(z1, qh)], [a, q, z(z1, qh)]], k, n); for (const [e, d] of [[a, -1], [b, 1]]) quad([[e, p, z(z0, ph)], [e, q, z(z0, qh)], [e, q, z(z1, qh)], [e, p, z(z1, ph)]], k, [d, 0, 0]); } };
    rail(-s * .13, .065, .79, .89, 1, 1);
    const block = (dx, w, m, z0, z1, k) => box([s, dx - w, 0], [s, dx + w, 0], y(m - w, 1, 99), y(m + w, 1, 99), z(z0), z(z1), k);
    block(-s * .13, .15, .10, -.4, .16, [1, 99, 1]); block(-s * .13, .10, .10, .16, .92, [1, 99, 1]); block(-s * .13, .15, .10, .92, 1.0, [1, 99, 1]); block(-s * .13, .085, .10, 1.0, 1.13, [1, 99, 1]);
    // solid stone sides, with a thin rail above and a pier at the foot
    rail(s * .02, .13, -.3, .42, 3, 2); rail(s * .02, .02, .78, .815, 1, 2); block(s * .02, .20, .02, -.4, .78, [3, 99, 2]); block(s * .02, .25, .02, .78, .88, [3, 99, 2]); for (const i of [0, 3, 6, 9]) box([s, s * .02 - .012, 0], [s, s * .02 + .012, 0], y(-.012, 1, i), y(.012, 1, i), z(.4, 1, i), z(.79, 1, i), [1, i, 2], 't');
    // the hood over the door, on brackets
    box([s, s * .24 - .10, 1], [s, s * .24 + .10, 1], y(0), y(.24), z(-.0, 1), z(2.42, 1), [5, 99, 0], 'b'); box([s, s * .24 - .11, 1], [s, s * .24 + .11, 1], y(0), y(.46), z(2.42, 1), z(2.86, 1), [5, 99, 0], 'b');
    // the yard: a planting bed with shrubs, and an iron fence along the sidewalk and the lot line
    box([s, 0, 3], [s * 2, -s * .12, 3], y(.55), y(-.22, 0, 0, 1), z(-.4, 0, 0, 1), z(.15, 0, 0, 1), [7, 99, 4], '');
    for (const [t, v, rad, hi] of [[1.22, .30, .34, .75], [1.55, .72, .42, .62], [1.82, .38, .36, .95]]) { const seg = 7, ring = [[0, .7], [.45, 1], [.8, .72], [1, .05]]; for (let a = 0; a < seg; a++) for (let j = 0; j < 3; j++) { const p = (i, m) => { const g = i / seg * 6.2832, [u, w] = ring[m], q = rad * w * (.88 + .2 * Math.sin(i % seg * 2.4 + t * 9)); return [[s * t, Math.cos(g) * q, 3], y(Math.sin(g) * q + .15, 0, 0, v), z(.12 + hi * u, 0, 0, 1)]; }, g = (a + .5) / seg * 6.2832; quad([p(a, j), p(a + 1, j), p(a + 1, j + 1), p(a, j + 1)], [8, 99, 4], [Math.cos(g) * [.9, .8, .4][j], Math.sin(g) * [.9, .8, .4][j], [.2, .6, .9][j]]); } }
    const F = [9, 99, 3], hgt = 1.08; quad([[[s, 0, 3], y(-.09, 0, 0, 1), z(-.25, 0, 0, 1)], [[s * 2, 0, 3], y(-.09, 0, 0, 1), z(-.25, 0, 0, 1)], [[s * 2, 0, 3], y(-.09, 0, 0, 1), z(hgt, 0, 0, 1)], [[s, 0, 3], y(-.09, 0, 0, 1), z(hgt, 0, 0, 1)]], F, [0, 1, 0], [[0, -.25], [1, -.25], [1, hgt], [0, hgt]]);
    quad([[[s * 2, 0, 3], y(.1), z(-.25, 0, 0, 1)], [[s * 2, 0, 3], y(-.09, 0, 0, 1), z(-.25, 0, 0, 1)], [[s * 2, 0, 3], y(-.09, 0, 0, 1), z(hgt, 0, 0, 1)], [[s * 2, 0, 3], y(.1), z(hgt, 0, 0, 1)]], F, [1, 0, 0], [[0, -.25], [1, -.25], [1, hgt], [0, hgt]]); }
  const a = [-1, -.42, 1], b = [1, .42, 1], k5 = [5, 99, 0]; box(a, b, y(0), y(.58), z(2.86, 1), z(3.02, 1), k5, 'b'); // hood, then a low gable on it
  quad([[[-1, -.36, 1], y(.5), z(3.02, 1)], [[1, .36, 1], y(.5), z(3.02, 1)], [[0, 0, 1], y(.5), z(3.30, 1)], [[0, 0, 1], y(.5), z(3.30, 1)]], [5, 99, 1], [0, 1, 0]); for (const s of [-1, 1]) quad([[[s, s * .4, 1], y(0), z(3.02, 1)], [[s, s * .4, 1], y(.56), z(3.02, 1)], [[0, 0, 1], y(.56), z(3.34, 1)], [[0, 0, 1], y(0), z(3.34, 1)]], [5, 99, 1], [s * .35, 0, .93]);
  box([-1, 0, 2], [1, 0, 2], y(.01), y(0, 0, 0, 1), z(-.5, 0, 0, 1), z(.045, 0, 0, 1), [6, 99, 3], 'b');
  const f = (q, n) => new THREE.Float32BufferAttribute(q, n); return { aX: f(X, 3), aY: f(Y, 4), aZ: f(Z, 4), aK: f(K, 3), aL: f(L, 2), normal: f(N, 3), index: new THREE.BufferAttribute(new Uint16Array(I), 1) };
})();
function stoops(A, B, X) {
  const ids = []; for (let i = 0; i < A.length / 4; i++) if (X[i * 8 + 4]) ids.push(i); if (!ids.length) return null;
  const a = new Float32Array(ids.length * 4), b = a.slice(), g = a.slice(), t = a.slice();
  ids.forEach((i, j) => { a.set(A.subarray(i * 4, i * 4 + 4), j * 4); b.set(B.subarray(i * 4, i * 4 + 4), j * 4); const x = X.subarray(i * 8, i * 8 + 8); g.set([x[0] / 20, x[1] / 20, x[2] / 20, x[3] / 20], j * 4); t.set([x[4], (x[5] - 128) / 400, (x[6] - 128) / 400, 0], j * 4); });
  return batch(STOOP, { aA: a, aB: b, aG: g, aT: t }, ids.length);
}
function entrances(A,B,X) {
  const meshes=[], own=i=>X&&X[i*2+4]>0;
  for (const kind of ['low','high','top']) {
    const ids=[];
    for(let i=0;i<A.length;i+=4) if((own(i)?'top':B[i]<.66?'low':'high')===kind) ids.push(i);
    if(!ids.length) continue;
    const copy=a=>{
      const v=new Float32Array(ids.length*4);
      ids.forEach((j,i)=>v.set(a.subarray(j,j+4),i*4));
      return v;
    };
    const g=batch(kind==='low'?LOW:kind==='top'?TOP:DOOR,{aA:copy(A),aB:copy(B)},ids.length);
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
    const r = await fetch(`fronts/${k}.bin`); if (!r.ok) throw Error('fronts'); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), [n, m] = new Uint32Array(b, 0, 2), D = new Int16Array(b, 8, n * 4), C = new Int16Array(b, 8 + n * 8, m * 4), E = new Uint8Array(b, 8 + (n + m) * 8, n * 4), F = new Uint8Array(b, 8 + (n + m) * 8 + n * 4, m * 4), at = 8 + (n + m) * 12, X = b.byteLength >= at + n * 8 ? new Uint8Array(b, at, n * 8) : null; // the last block is there only in squares with brownstone stoops
    let lo = 1e9, hi = -1e9; const A = new Float32Array(n * 4), B = new Float32Array(n * 4), G = new Float32Array(m * 4), H = new Float32Array(m * 4), see = z => { lo = Math.min(lo, z); hi = Math.max(hi, z); };
    for (let i = 0; i < n * 4; i += 4) { A.set([D[i] / 100, D[i + 1] / 100, D[i + 2] / 100, D[i + 3] / 1e4], i); B.set([E[i] / 100, E[i + 1] / 100, E[i + 2], E[i + 3]], i); see(A[i + 2]); }
    for (let i = 0; i < m * 4; i += 4) { G.set([C[i] / 100, C[i + 1] / 100, C[i + 2] / 50, C[i + 3] / 1e4], i); H.set([F[i] / 4, F[i + 1] / 100, F[i + 2], F[i + 3]], i); see(G[i + 2]); }
    return { lo: lo - 2, hi: hi + 5, raw: { A, B, X, G, H }, doors: entrances(A, B, X), stoops: X && stoops(A, B, X), cornice: m ? batch(CORNICE, { aA: G, aB: H }, m) : null };
  };
  return me;
}
