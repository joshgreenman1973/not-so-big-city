// Preserve the building IDs, city shadow pass, year filter and picking.
// Only the two amusement-park tiles get new indexed geometry. Moving parts
// use the same depth-composited pass as traffic, without redrawing the city.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT, HID } from './shaders.js';
import { coneyRides, ridesOpen } from './coney.js';

const WHEEL=3347224,CYCLONE=3326898;
let park;
const white=3,steel=8,iron=11,red=5,cream=4,bulb=25,scarlet=24;
const glyph={
 C:'01111000100010000111',Y:'10011001011001000100',L:'10001000100010001111',
 O:'01101001100110010110',N:'10011101101110011001',E:'11111000111010001111',
 W:'10011001100111110110',D:'11101001100110011110',R:'11101001111010101001',
 H:'10011001111110011001'
};
const plus=([x,y,z],a,b,c)=>[x+a,y+b,z+c];
const basis=(a,b,w,h)=>{
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],r=Math.hypot(x,y),l=Math.hypot(r,z)||1;
  const u=r?x/r:1,v=r?y/r:0;
  return [[x,y,z],[-v*w,u*w,0],[-u*z*h/l,-v*z*h/l,r*h/l]]
};
function frameGeometry(bin,beam){
  const {track,wheel,radius,hub}=park;
  const box=(p,l,w,h,c,a=0)=>beam(plus(p,-l*Math.cos(a)/2,-l*Math.sin(a)/2,0),plus(p,l*Math.cos(a)/2,l*Math.sin(a)/2,0),w,h,c);
  const letter=(s,o,a,k,c)=>{
    const u=Math.cos(a),v=Math.sin(a);
    for(let i=0;i<s.length;i++){
      const f=glyph[s[i]];
      for(let j=0;j<20;j++){
        if(f[j]==='0')continue;
        const x=k*(i*5+j%4-s.length*2.5+1),z=k*(2-Math.floor(j/4));
        box(plus(o,u*x,v*x,z),k*1.025,.19,k*1.025,c,a)
      }
    }
  };
  if(bin===WHEEL){
    const angle=-.097;
    for(const side of [-1,1]){
      for(const r of [radius,radius-1.55,8.85,2.8]){
        const P=i=>wheel(r*Math.cos(i*Math.PI/48),r*Math.sin(i*Math.PI/48),side*1.48);
        for(let i=0;i<96;i++){
          beam(P(i),P(i+1),.26,.24,r===radius?red:steel);
          if(r===radius&&i%2===0){
            beam(P(i),wheel(r*Math.cos(i*Math.PI/48),r*Math.sin(i*Math.PI/48),0),.18,.18,steel);
            box(plus(P(i),0,side*.2,0),.26,.24,.26,bulb)
          }
        }
      }
      for(const s of [-1,1]){
        const base=wheel(s*10,-hub+3,side*4);
        beam(base,wheel(0,0,side*3),.85,.81,steel);
        beam(wheel(s*8,-hub+3,side*4),wheel(0,0,side*3),.37,.4,white);
        box(base,3,2,1,iron,angle);
        for(let j=0;j<6;j++){
          const z=-18+3*j;
          beam(wheel(-z*.54*s,z,side*(3-z/18)),wheel(-(z+2)*.44*s,z+2,side*(3-(z+2)/18)),.23,.25,steel)
        }
      }
      for(const z of [-6,-11,-16])beam(wheel(.55*z,z,side*(3-z/18)),wheel(-.55*z,z,side*(3-z/18)),.31,.38,steel);
      box(wheel(0,0,side*3.6),10.2,.26,4.2,iron,angle);
      letter('WONDER',wheel(0,1,side*3.9),angle+(side===1?Math.PI:0),.32,scarlet);
      letter('WHEEL',wheel(0,-1,side*3.9),angle+(side===1?Math.PI:0),.32,scarlet)
    }
    beam(wheel(0,0,-3.6),wheel(0,0,3.6),1.2,1.2,iron);
    const p=wheel(0,-hub+1.7);
    box(p,24,12.5,3.55,cream,angle);
    for(let i=-10;i<=10;i+=2.5)box(wheel(i,-hub+1.3,-6.32),1.83,.15,2.55,iron,angle);
    box(wheel(0,-hub+3,-6.7),24,2,.32,red,angle);
    for(let i=-10;i<11;i+=2)box(wheel(i,-hub+3.2,-6.7),1,2,.13,cream,angle);
    return
  }
  // White trestles, two running rails and dark ties. Return tracks
  // are under the higher hills. Space the bents by distance.
  let prev,ds=0;
  const n=track.length;
  const rail=(i,s,d=1.05)=>{
    const a=track[(i-1+n)%n],b=track[(i+1)%n],r=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    return plus(track[i%n],s*d*(b[1]-a[1])/r,-s*d*(b[0]-a[0])/r,0)
  };
  for(let i=0;i<n;i++){
    const p=track[i],q=track[(i+1)%n];
    for(const s of [-1,1]){
      const a=rail(i,s),b=rail(i+1,s);
      beam(a,b,.28,.41,white);
      beam(plus(a,0,0,.27),plus(b,0,0,.27),.19,.16,iron)
    }
    ds+=Math.hypot(p[0]-q[0],p[1]-q[1]);
    if(i%2===0)beam(rail(i,-1,1.4),rail(i,1,1.4),.32,.27,13);
    if(i&&ds<3.25)continue;
    ds=0;
    const feet=[];
    for(const s of [-1,1]){
      const a=rail(i,s,1.28),f=[a[0],a[1],0];feet.push(f);
      beam(f,plus(a,0,0,.99),.25,.25,white);
      if(!prev)continue;
      const b=prev[s<0?0:1],h=Math.min(p[2],prev[2]);
      for(let z=.6;z<h;z+=4.3){
        const e=plus(f,0,0,z),v=plus(b,0,0,z);
        beam(e,v,.2,.22,cream);
        if(z+2.2<h)beam(e,plus(b,0,0,Math.min(z+4.3,h)),.22,.19,white)
      }
    }
    prev=[...feet,p[2]]
  }
  const center=[23910,9034,30];
  for(let i=-12;i<=12;i+=4)beam(plus(center,0,i,-9),plus(center,0,i,1.85),.26,.26,steel);
  for(const z of [-2.2,2.2])box(plus(center,0,0,z),.35,26,.4,white);
  // A dark board between the two sets of letters, so neither reads through the other.
  box(center,.16,26,4.6,iron);
  for(const s of [-1,1])letter('CYCLONE',plus(center,.32*s,0,0),s*Math.PI/2,.72,scarlet);
  box([23902,9072,1.6],5,22,3.2,4);
  box([23902,9072,6.3],6,23,.42,red);
  for(let i=-10;i<=10;i+=4)for(const s of [-1,1])box([23902+s*2.4,9072+i,4.7],.24,.24,3.2,white)
}

export function rebuildRide(t,r){
  const bin=t.k==='47-17'?WHEEL:CYCLONE,b=r.b,id=r.info.bin.indexOf(bin);
  // The ropes course at 15th Street is an open frame, drawn with the rides.
  const ropes=r.info.bin.indexOf(3426600);
  if(id<0)return;
  park??=coneyRides();
  const base=b.tab[id*8],grade=bin===WHEEL?2.4:2.2;
  const parts=[];
  frameGeometry(bin,(a,b,w,h,c)=>parts.push([a,b,w,h,c]));
  const n=b.pos.length/4,idx=new Uint32Array(b.idx.length+parts.length*36);
  let count=0;
  for(let i=0;i<b.idx.length;i+=3)if(b.pos[b.idx[i]*4+3]!==id&&(ropes<0||b.pos[b.idx[i]*4+3]!==ropes)){
    idx[count++]=b.idx[i];idx[count++]=b.idx[i+1];idx[count++]=b.idx[i+2]
  }
  for(const k of ['pos','nrm','wal','tb']){
    const old=b[k],a=new old.constructor(old.length+parts.length*24*(k==='pos'||k==='nrm'?4:2));
    a.set(old);b[k]=a
  }
  let v=n,top=0;
  for(const [a,q,w,h,c] of parts){
    const axis=basis(a,q,w,h),m=[(a[0]+q[0])*.5-t.x,(a[1]+q[1])*.5-t.y,(a[2]+q[2])*.5+grade-base];
    for(let j=0;j<3;j++)for(const s of [-1,1]){
      const d=axis[j],u=axis[(j+1)%3],f=axis[(j+2)%3],scale=s*127/(Math.hypot(...d)||1);
      const start=v;
      for(let l=0;l<4;l++,v++){
        for(let k=0;k<3;k++){
          const x=m[k]+.5*(s*d[k]+(l===0||l===3?-1:1)*u[k]+(l<2?-s:s)*f[k]);
          if(k===2)top=Math.max(top,x);
          b.pos[v*4+k]=k<2?Math.round(x*50):Math.round(Math.max(0,x)*100)-32768;
          b.nrm[v*4+k]=Math.round(d[k]*scale)
        }
        b.pos[v*4+3]=id;b.nrm[v*4+3]=4;b.wal[v*2]=c
      }
      for(const i of [0,1,2,0,2,3])idx[count++]=start+i
    }
  }
  b.idx=idx.subarray(0,count);
  b.tab[id*8+6]=r.info.top[id]=top;
  r.hi=t.hi=Math.max(r.hi,top+base);
  t.ride=bin
}

// One draw call for all visible moving parts. The axes contain the scale.
export function movingBoxes(R,U,cam,max,geometry=new THREE.BoxGeometry(1,1,1),shadowOnly=false){
  const scene=new THREE.Scene();
  const palette=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);
  geometry.setAttribute('tint',palette);
  const material=new THREE.RawShaderMaterial({
    glslVersion:THREE.GLSL3, transparent:shadowOnly,depthWrite:!shadowOnly, uniforms:{...U,uD:{value:null},uNF:{value:null}},
    vertexShader: shadowOnly?COMMON+`
      in vec3 position; in mat4 instanceMatrix; in vec4 tint;
      out vec2 vP; flat out float strength;
      void main(){
        vP=position.xy*2.; strength=tint.a;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`:COMMON + `
      in vec3 position,normal; in mat4 instanceMatrix; in vec4 tint;
      out vec3 vW,vN; flat out vec4 vC;
      void main(){
        vW=(instanceMatrix*vec4(position,1.)).xyz;
        vN=normalize(mat3(instanceMatrix)*normal); vC=tint;
        if(tint.w<0.){ vC.a=tint.w< -2.5?.2:0.; if(tint.w< -1.5&&mod(floor(atan(position.y,position.x)*1.91),2.)<1.) vC.rgb=vec3(.98,.95,.86); }
        gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: shadowOnly?COMMON+HID+`
      in vec2 vP; flat in float strength; layout(location=0) out vec4 o;
      void main(){
        if(hid()) discard;
        float a=(1.-smoothstep(.64,1.,dot(vP,vP)))*strength;
        o=vec4(.115,.095,.125,a*(1.-uNight*.74));
      }`:COMMON + LIGHT + HID + `
      in vec3 vW,vN; flat in vec4 vC; layout(location=0) out vec4 o;
      void main(){
        if(hid()) discard;
        vec3 n=normalize(vN),L=lit(vC.rgb,n,vW,shadow(vW,n));
        o=finish(L+lin(vC.rgb)*vC.a*(.12+uNight*2.),vW);
      }`
  });
  const mesh=new THREE.InstancedMesh(geometry,material,max);
  mesh.frustumCulled=false;scene.add(mesh);
  // Write straight into the instance buffer. Thousands of beams and
  // seats move each frame and most of them are horizontal boxes.
  const put=(x,y,z,dx,dy,dz,u,v,s,tilt,w,h,c,light)=>{
    if(mesh.count>=max)return;
    const n=mesh.count++,i=16*n,m=mesh.instanceMatrix.array;
    m[i]=dx;m[i+1]=dy;m[i+2]=dz;
    m[i+4]=-v*w;m[i+5]=u*w;m[i+6]=0;
    m[i+8]=-u*tilt*h;m[i+9]=-v*tilt*h;m[i+10]=s*h;
    m[i+12]=x-24000;m[i+13]=y-24000;m[i+14]=z;m[i+15]=1;
    palette.setXYZW(n,(c>>16)/255,(c>>8&255)/255,(c&255)/255,light)
  };
  const beam=(a,b,w,h,c,light=0)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],r=Math.hypot(dx,dy),l=Math.hypot(r,dz)||1;
    put(a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,dx,dy,dz,r?dx/r:1,r?dy/r:0,r/l,dz/l,w,h,c,light)
  };
  const box=(p,l,w,h,c,angle=0,light=0)=>{
    const u=Math.cos(angle),v=Math.sin(angle);
    put(p[0],p[1],p[2],l*u,l*v,0,u,v,1,0,w,h,c,light)
  };
  return {box,beam,begin(){mesh.count=0},size(n){if(n!==undefined)mesh.count=n;return mesh.count},draw(depth,nf,update=true){
    if(!mesh.count)return;
    if(update)mesh.instanceMatrix.needsUpdate=palette.needsUpdate=true;
    material.uniforms.uD.value=depth;material.uniforms.uNF.value=nf;R.render(scene,cam)
  }}
}

export function attractions({R,U,cam,near}){
  let batch,clock=0,then=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  return (depth,nf,run,day)=>{
    if(!park)return;
    const d=Math.hypot(cam.position.x+147,cam.position.y+15004,cam.position.z);
    if(d>1650)return;
    const wheelOn=near.get('47-17')?.ride,coasterOn=near.get('47-18')?.ride;
    if(!wheelOn&&!coasterOn)return;
    const now=performance.now();
    const open=ridesOpen(day);
    if(run&&open&&!reduced.matches&&then)clock+=Math.min(.25,(now-then)/1000);
    then=now;
    batch??=movingBoxes(R,U,cam,768);
    batch.begin();
    const {beam,box}=batch,c=0xe5e3d7;
    if(wheelOn){
      const point=(x,z,y=0)=>plus(park.wheel(x,z,y),0,0,2.4);
      park.rotor(clock,(a,b,k)=>{
        if(d>570&&k)return;
        for(const s of [-1.24,1.24])beam(point(...a,s),point(...b,s),k?.14:.23,k?.14:.21,k?0x457b9c:0xadb2b5)
      },(x,z,k,i)=>{
        const paint=[0xf4efe1,0xd52523,0x1963b7][k],a=-.097;
        box(point(x,z-.35),2.04,2,.91,paint,a,.11);
        box(point(x,z+.46),1.92,1.93,.8,0x263847,a);
        box(point(x,z+.94),2.12,2.11,.2,paint,a,.54);
        if(d<400)for(const s of [-1,1]){
          for(const j of [-.91,0,.91])box(point(x+j,z+.48,s*.99),.11,.11,.93,paint,a);
          box(point(x,z-.27,s*1.01),1.92,.04,.09,0xffcf68,a,.8)
        }
      })
    }
    if(coasterOn){
      park.train(clock,(a,b,i)=>{
        const A=plus(a,0,0,2.95),B=plus(b,0,0,2.95);
        const [u,v,w]=basis(A,B,1,1);
        const P=(k,y,z)=>A.map((x,j)=>x+k*u[j]+y*v[j]+z*w[j]);
        beam(A,B,1.74,.64,0xb6191d,.09);
        for(const s of [-1,1]){
          beam(P(0,s*.84,.19),P(1,s*.84,.19),.12,.15,0xffc044,.52);
          beam(P(0,s*.82,-.32),P(1,s*.82,-.32),.21,.2,0x272526)
        }
        for(let j=0;j<4;j++){
          const k=(j+.5)/4;
          beam(P(k-.09,-.8,.53),P(k-.09,.8,.53),.17,.54,0x382720);
          for(const s of [-.42,.42]){
            if(open)beam(P(k,s,.3),P(k,s,.84),.35,.4,(j+i)%2?0x3657a4:c);
            if(open)box(P(k,s,.97),.28,.29,.31,j%2?0x975032:0xd09266)
          }
        }
      },!open)
    }
    batch.draw(depth,nf)
  }
}
