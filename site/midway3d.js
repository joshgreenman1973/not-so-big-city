// Coney Island's rides, stands and visitors in the street model. Still parts
// are placed once in one batch. Only the cars and arms move each frame.
import * as THREE from './vendor/three.module.min.js';
import { movingBoxes } from './coney3d.js';
import { ridesOpen } from './coney.js';
import { COASTERS, RIDES, KARTS, GOLF, STANDS, FRONTS, smooth, course, motor, lettering, visitors } from './midway.js';

const TAU=Math.PI*2,cos=Math.cos,sin=Math.sin,CREAM=0xf5eedd,IRON=0x3b4148,PALE=0xd9d3c6;
const seed=(k,n)=>{let a=Math.imul(k,374761393)+Math.imul(n,668265263)|0;a=Math.imul(a^a>>>13,1274126177);return ((a^a>>>16)>>>0)/4294967296};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
const add=(p,a,s,b,t)=>p.map((v,i)=>v+a[i]*s+(b?b[i]*t:0));
const shade=(c,k)=>[16,8,0].reduce((o,s)=>o|Math.max(0,Math.min(255,Math.round((c>>s&255)*k)))<<s,0);
// Track frames: the sideways direction carries on through a loop, so the rails turn over with it
const tracks=COASTERS.map(m=>{
  const s=course(m,1.9),n=s.p.length;let side=null;
  s.f=s.p.map((p,i)=>{
    const t=unit(add(s.p[(i+1)%n],s.p[(i+n-1)%n],-1));let l=cross(t,[0,0,1]);
    if(Math.hypot(...l)<.3&&side)l=side;else l=unit(l);
    if(side&&Math.abs(t[2])>.55&&l[0]*side[0]+l[1]*side[1]<0)l=l.map(v=>-v);
    if(side&&!(Math.abs(t[2])>.55)&&s.flip&&l[0]*side[0]+l[1]*side[1]<0&&p[2]>14)l=l.map(v=>-v);
    s.flip=Math.abs(t[2])>.5||s.flip&&p[2]>14;side=l;return [l,unit(cross(l,t))]
  });
  return {...m,s}
});
const ribbons=KARTS.map(k=>smooth(k,3));

export function midway({R,U,cam,near,groundZ,small}){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let still,cones,discs,live,tops,heads,motion,parts=[],built='',clock=0,then=0,crowd=null;
  const make=()=>{
    still=movingBoxes(R,U,cam,17000);
    cones=movingBoxes(R,U,cam,120,new THREE.CylinderGeometry(.055,.52,1,24).rotateX(Math.PI/2));
    discs=movingBoxes(R,U,cam,240,new THREE.CylinderGeometry(.5,.5,1,28).rotateX(Math.PI/2));
    live=movingBoxes(R,U,cam,3600);
    tops=movingBoxes(R,U,cam,140,new THREE.CylinderGeometry(.5,.5,1,14).rotateX(Math.PI/2));
    crowd=visitors();
    heads=movingBoxes(R,U,cam,3*crowd.length,new THREE.SphereGeometry(.5,8,6))
  };
  function place(open){
    parts=[];cones.begin();discs.begin();
    const G=groundZ,glow=open?1:0;
    const beam=(a,b,w,h,c,l=0,rank)=>parts.push([rank??Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])*Math.max(w,h),a,b,w,h,c,(l||.17)*glow]);
    const box=(p,l,w,h,c,a=0,g=0,rank)=>beam([p[0]-cos(a)*l/2,p[1]-sin(a)*l/2,p[2]],[p[0]+cos(a)*l/2,p[1]+sin(a)*l/2,p[2]],w,h,c,g,rank);
    const text=(s,p,a,k,c,rank=1)=>lettering(s,(x,z,w)=>box([p[0]+cos(a)*x*k,p[1]+sin(a)*x*k,p[2]+z*k],w*k*1.02,.12,k*1.03,c,a,.55,rank));
    for(const m of tracks){
      const {p,f}=m.s,n=p.length,z0=G(...m.at),q=(i,u,v)=>{const j=i%n,r=add(p[j],f[j][0],u,f[j][1],v);r[2]+=z0;return r};
      let run=9,k=0;
      for(let i=0;i<n;i++){
        const [,up]=f[i],a=p[i],e=p[(i+1)%n];
        if(m.flume){
          beam(q(i,0,-.1),q(i+1,0,-.1),1.9,.2,0x7fc9d8,0,2.5);
          for(const s of [-1,1])beam(q(i,s*.95,.25),q(i+1,s*.95,.25),.16,.75,m.rail,0,2)
        }else{
          for(const s of [-1,1])beam(q(i,s*m.gauge,0),q(i+1,s*m.gauge,0),.17,.17,m.rail,0,1.6);
          beam(q(i,0,m.hang?.42:-.42),q(i+1,0,m.hang?.42:-.42),.34,.34,shade(m.rail,.82),0,2);
          beam(q(i,-m.gauge,0),q(i,m.gauge,0),.12,.12,shade(m.rail,.7),0,.2)
        }
        run+=Math.hypot(a[0]-e[0],a[1]-e[1]);
        if(run<(m.h>18?7.5:5.2)||up[2]<.45||a[2]<1.7)continue;
        run=0;k++;
        const top=q(i,0,m.hang?.6:-.5),gz=G(top[0],top[1]),lat=f[i][0];
        if(m.hang){ // an arm out to one side, so the cars clear the post
          const o=add(top,lat,k%2?2.5:-2.5);beam(top,o,.3,.3,m.post);beam([o[0],o[1],gz],[o[0],o[1],top[2]+.15],.34,.34,m.post);continue
        }
        beam([top[0],top[1],gz],top,.3,.3,m.post,0,3);
        if(a[2]>5)beam([top[0]+lat[0]*a[2]*.2,top[1]+lat[1]*a[2]*.2,gz],[top[0],top[1],top[2]*.86],.24,.24,m.post,0,2)
      }
      // The two tight coasters stand in a cage of posts and braces
      if(/Steeple|Eagle|Tickler/.test(m.n)){
        const X=p.map(v=>v[0]),Y=p.map(v=>v[1]),x0=Math.min(...X)-.6,x1=Math.max(...X)+.6,y0=Math.min(...Y)-.4,y1=Math.max(...Y)+.4,H=m.h*(/Eagle/.test(m.n)?.62:.74),N=Math.round((y1-y0)/5.4);
        for(let j=0;j<=N;j++){
          const y=y0+(y1-y0)*j/N;
          for(const x of [x0,x1])beam([x,y,z0],[x,y,z0+H],.26,.26,m.post,0,3);
          for(const z of [.52,1])beam([x0,y,z0+H*z],[x1,y,z0+H*z],.2,.2,m.post,0,2.2);
          if(j)for(const x of [x0,x1]){
            const w=y0+(y1-y0)*(j-1)/N;
            beam([x,w,z0+H],[x,y,z0+H],.2,.2,m.post,0,2);beam([x,j%2?w:y,z0],[x,j%2?y:w,z0+H],.14,.14,m.post,0,1.2)
          }
        }
      }
      if(m.h>18&&!m.hang&&/Thunder/.test(m.n)){
        const [x,y]=[23539.6,8883.6];
        for(const [u,v] of [[0,0],[2.6,0],[0,-2.8],[2.6,-2.8]])beam([x+u,y+v,z0],[x+u,y+v,z0+34],.34,.34,m.post,0,6);
        for(let z=0;z<34;z+=3.4)for(const [u,v,e,g] of [[0,0,2.6,-2.8],[0,-2.8,2.6,0]])beam([x+u,y+v,z0+z],[x+e,y+g,z0+z+3.4],.14,.14,m.post,0,1.4);
        for(const s of [0,1])text('THUNDERBOLT',[23538.6+(s?.5:-.5),8853.6+(s?.5:-.4),z0+8.2],.14+s*Math.PI,.42,s?0xf0682c:0xf0682c,2);
        box([23538.6,8853.6,z0+8.2],20,.3,2.8,IRON,.14)
      }
    }
    for(const r of RIDES){
      const {x,y,h,k}=r,z=G(x,y),[A,B]=r.c,n=r.n2,ry=r.ry??r.r,fl=k==='boost'||k==='sling'||k==='half';
      if(!fl&&k!=='tower'&&k!=='ropes')discs.box([x,y,z],2*(r.deck??r.r+1),2*(r.deck??ry+1),.5,r.floor?0xc08a78:PALE,0,.12*glow);
      if(!fl&&k!=='track'&&k!=='ropes'){ // a low fence and its bulbs
        const m=14,q=r.deck??r.r+1;
        for(let i=0;i<m;i++){const a=i*TAU/m,b=(i+1)*TAU/m;if(i%7)beam([x+q*cos(a),y+q*sin(a),z+.95],[x+q*cos(b),y+q*sin(b),z+.95],.06,.06,shade(A,.8),0,.5);box([x+q*cos(a),y+q*sin(a),z+.6],.09,.09,1,IRON,0,0,.3)}
      }
      if(k==='canopy'){
        cones.box([x,y,z+h-.9],2*r.r+.5,2*r.r+.5,1.9,A,0,open?-3:-2);
        discs.box([x,y,z+h-1.95],2*r.r+.5,2*r.r+.5,.36,shade(A,.85));
        discs.box([x,y,z+h/2-.6],1.5,1.5,h-1.6,B);
        const m=n||10;for(let i=0;i<m*2;i++){const a=i*TAU/m/2;box([x+(r.r+.24)*cos(a),y+(r.r+.24)*sin(a),z+h-1.95],.2,.2,.24,0xffdf8c,0,1,.6)}
        for(let i=0;i<6;i++){const a=i*TAU/6;beam([x+(r.r-.1)*cos(a),y+(r.r-.1)*sin(a),z],[x+(r.r-.1)*cos(a),y+(r.r-.1)*sin(a),z+h-2],.14,.14,CREAM)}
      }else if(k==='chairs'||k==='planes'&&!r.tilt){
        const w=Math.max(.5,h*.045);
        for(const [u,v] of [[1,1],[1,-1],[-1,-1],[-1,1]])beam([x+u*w,y+v*w,z],[x+u*w,y+v*w,z+h],.2,.2,CREAM,0,h);
        for(let q=1.6;q<h;q+=1.6)for(const s of [-1,1]){beam([x-w,y+s*w,z+q-1.6],[x+w,y+s*w,z+q],.11,.11,A,0,h>20?2:.7);beam([x+s*w,y-w,z+q-1.6],[x+s*w,y+w,z+q],.11,.11,A,0,h>20?2:.7);box([x+s*w,y+s*w,z+q],.17,.17,.17,0xffe08e,0,1,h>20?2:.4)}
      }else if(k==='tower'){
        const w=h>20?.9:.45;
        for(const [u,v] of [[1,1],[1,-1],[-1,-1],[-1,1]])beam([x+u*w,y+v*w,z],[x+u*w,y+v*w,z+h],.24,.24,B,0,h);
        for(let q=1.5;q<h;q+=1.5)for(const s of [-1,1]){beam([x-w,y+s*w,z+q-1.5],[x+w,y+s*w,z+q],.12,.12,B,0,h>20?2:.6);beam([x+s*w,y+w,z+q-1.5],[x+s*w,y-w,z+q],.12,.12,B,0,h>20?2:.6);box([x+s*(w+.1),y-s*(w+.1),z+q],.2,.2,.3,[A,0xffdf82][q/1.5&1],0,1,h>20?2:.5)}
        discs.box([x,y,z+h+.3],w*4,w*4,.7,A)
      }else if(k==='ship'){
        const a=Math.PI/2+.1;
        for(const s of [-1,1])for(const u of [-1,1])beam([x+s*r.r*.42+cos(a)*u*r.r*.55,y+sin(a)*u*r.r*.55,z],[x+s*r.r*.3,y,z+h*.82],.3,.3,B,0,3);
        beam([x-r.r*.32,y,z+h*.82],[x+r.r*.32,y,z+h*.82],.36,.36,A,0,3)
      }else if(k==='cups')discs.box([x,y,z+.42],2*r.r,2*r.r,.3,A,0,.22*glow);
      else if(k==='half'){
        // two rails in a long U, up at both ends
        const at=q=>{const s=q*r.r;return [x+s*.087,y+s*.996,z+1+13.4*Math.abs(q)**2.6]};
        for(let i=-14;i<14;i++)for(const s of [-1,1]){const a=at(i/14),b=at((i+1)/14);beam([a[0]+s,a[1],a[2]],[b[0]+s,b[1],b[2]],.26,.3,A,0,4);if(i%2===0)beam([a[0]-1,a[1],a[2]],[a[0]+1,a[1],a[2]],.16,.16,CREAM,0,1);if(i%4===0&&Math.abs(i)>5)beam([a[0]+s,a[1],z],[a[0]+s,a[1],a[2]],.24,.24,B,0,3)}
      }else if(k==='ropes'){
        const X=[-6,0,6],Y=[-10.6,-3.5,3.5,10.6],ca=cos(-.13),sa=sin(-.13),P=(u,v,q)=>[x+u*ca-v*sa,y+u*sa+v*ca,z+q];
        for(const u of X)for(const v of Y)beam(P(u,v,0),P(u,v,h),.3,.3,A,0,4);
        for(const q of [4,8,h]){
          for(const v of Y)beam(P(-6,v,q),P(6,v,q),.22,.22,q===h?B:A,0,3);
          for(const u of X)beam(P(u,-10.6,q),P(u,10.6,q),.22,.22,q===h?B:A,0,3);
          if(q<h)for(let i=0;i<14;i++){const v=-9.8+i*1.5;beam(P(-3,v,q),P(3,v,q),.5,.07,0xc99a5c,0,.8)}
        }
      }else if(k==='boost'){
        for(const s of [-1,1])for(const u of [-1,1])beam([x+u*3.2,y+s*2.8,z],[x+u*.6,y+s*1.2,z+h],.55,.55,B,0,14);
        box([x,y,z+h],1.8,3.2,1.8,A,0,0,9)
      }else if(k==='sling')for(const s of [-1,1]){
        const Y=y+s*14.6;for(const [u,v] of [[1,1],[1,-1],[-1,-1],[-1,1]])beam([x+u*1.1,Y+v*1.1,z],[x+u*.35,Y+v*.35,z+h],.24,.24,A,0,14);
        for(let q=0;q<h;q+=2.6)for(const e of [-1,1]){const w=1.1-.75*q/h;beam([x-w*e,Y-w,z+q],[x+w*e,Y+w,z+q+2.6],.12,.12,B,0,3);box([x+e*w,Y+e*w,z+q],.24,.24,.24,0xffd96f,0,1,3)}
      }
      if(r.top)cones.box([x,y,z+h+.6],7.4,7.4,1.7,A,0,open?-3:-2);
      if(k==='track'){const m=34;for(let i=0;i<m;i++){const a=i*TAU/m,b=(i+1)*TAU/m;for(const s of [-.22,.22])beam([x+(r.r+s)*cos(a),y+(ry+s)*sin(a),z+.34],[x+(r.r+s)*cos(b),y+(ry+s)*sin(b),z+.34],.08,.1,IRON,0,.5)}}
      if(h>12&&(k==='chairs'||k==='boost'||k==='sling'))box([x,y,z+h+.4],.5,.5,.6,0xff4a3a,0,1,4)
    }
    ribbons.forEach((s,j)=>{
      const n=s.p.length;
      for(let i=0;i<n;i++){
        const a=s.p[i],b=s.p[(i+1)%n],d=unit([b[0]-a[0],b[1]-a[1],0]),A=[a[0]-d[0]*.8,a[1]-d[1]*.8,G(a[0],a[1])+.02],B=[b[0]+d[0]*.8,b[1]+d[1]*.8,G(b[0],b[1])+.02];
        beam(A,B,7,.2,0x6d6f73,.04,30);
        for(const e of [-1,1]){const o=[-d[1]*3.6*e,d[0]*3.6*e,.28];beam(add(a,o,1).map((v,q)=>q===2?A[2]+.25:v),add(b,o,1).map((v,q)=>q===2?B[2]+.25:v),.34,.5,i%2?0xc8443c:CREAM,0,2)}
      }
    });
    { // mini golf: greens among the rocks
      box([23719.5,9009.4,G(23719,9009)+.02],31,36,.2,0xcbb893,0,0,40);
      for(const [x,y,w,l,i] of GOLF){
        const z=G(23719,9009)+.17,w1=Math.max(w,1.6),l1=Math.max(l,1.6);
        discs.box([x,y,z],w1*1.12,l1*1.12,.12,0x4f9b56);
        beam([x+w*.3,y+l*.3,z],[x+w*.3,y+l*.3,z+1.7],.05,.05,CREAM,0,.5);box([x+w*.3+.28,y+l*.3,z+1.5],.55,.05,.34,[0xe0483d,0xf2b632,0x3d83c4][i%3],0,0,.5);
        for(let j=0;j<3;j++)box([x+(seed(i,j)-.5)*w*2,y+(seed(i,j+5)-.5)*l*1.8,z+.18],.8,.7,.6,0x958d80,seed(i,j+9)*3,0,.5)
      }
      cones.box([23727,9019,G(23727,9019)+1.6],4,4,3.4,0x8d7d6b)
    }
    STANDS.forEach((s,i)=>{
      const {x,y,l,d,a}=s,z=G(x,y),h=s.h,P=(u,v,q)=>[x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z+q];
      if(h<1){box(P(0,0,.05),l,d,.3,s.c,a,0,20);discs.box(P(0,0,.24),l*.72,d*.72,.06,0xeed596);return}
      if(s.roof==='tent'){
        for(const u of [-1,1])for(const v of [-1,1])beam(P(u*l*.44,v*d*.44,0),P(u*l*.44,v*d*.44,h),.16,.16,CREAM);
        cones.box(P(0,0,h+.7),l*1.28,d*1.28,1.7,s.c,a,open?-3:-2);
        if(l<8){box(P(0,0,.55),l*.6,d*.6,1.1,CREAM,a,0,6);for(let j=0;j<8;j++)box(P((j%4-1.5)*1,(j>3?1:-1)*d*.24,1.4),.5,.5,.6,[0xe24a45,0xf2b632,0x3d83c4,0x57a95f][(j+i)%4],a,0,.6)}
      }else{
        const big=l*d>90;
        box(P(0,0,h/2),l,d,h,big?0xd8d2c5:s.c,a,0,l*h);box(P(0,0,h+.12),l+.5,d+.5,.26,big?s.c:shade(s.c,.72),a,0,l*d*.4);
        if(!big)for(const v of [-1,1]){
          if(v>0&&d<2.7)continue;
          box(P(0,v*(d/2+.02),1.75),l*.86,.08,1.25,0x2b2630,a,0,3);box(P(0,v*(d/2+.25),1.02),l*.9,.6,.12,CREAM,a,0,2);
          const m=Math.max(4,Math.round(l/.9));
          for(let j=0;j<m;j++)box(P((j+.5)*l/m-l/2,v*(d/2+.62),2.66),l/m*1.01,1.25,.12,j%2?s.c===CREAM?0xd8453d:s.c:0xfbf6e8,a,0,1.5);
          for(let j=0;j<m;j++)box(P((j+.5)*l/m-l/2,v*(d/2+.1),1.42),.34,.2,.42,[0xe24a45,0xf2b632,0x3d83c4,0x57a95f,0xe57fae][(j+i)%5],a,.25,.5)
        }
      }
      if(s.s){
        const w=Math.min(l*1.05,s.s.length*4*.21+.8),k=(w-.6)/(s.s.length*4),q=h+(s.roof==='tent'?-.1:.95);
        for(const v of [-1,1]){const o=v*(d/2+(s.roof==='tent'?.2:-.1));box(P(0,o,q),w,.14,k*7,IRON,a,0,2);text(s.s,P(0,o+v*.12,q),a+(v>0?Math.PI:0),k,0xfff0c4,1)}
      }
    });
    for(const [p,q,s,col] of FRONTS){
      const l=Math.hypot(q[0]-p[0],q[1]-p[1]),a=Math.atan2(q[1]-p[1],q[0]-p[0]),x=(p[0]+q[0])/2,y=(p[1]+q[1])/2,z=G(x+sin(a)*2,y-cos(a)*2);
      const P=(u,v,h)=>[x+u*cos(a)+v*sin(a),y+u*sin(a)-v*cos(a),z+h]; // v is out toward the boards
      box(P(0,.18,1.6),l*.98,.2,3.2,0x2c2a30,a,0,20);
      const m=Math.max(5,Math.round(l/1.25));
      for(let j=0;j<=m;j+=Math.max(2,m>>2))box(P(j*l/m-l/2,.36,1.6),.4,.34,3.2,CREAM,a,0,4);
      box(P(0,.75,1),l*.94,.7,.14,CREAM,a,0,4);
      for(let j=0;j<m;j++){box(P((j+.5)*l/m-l/2,1,3.05),l/m*1.01,1.9,.14,j%2?col:0xfbf6e8,a,0,3);box(P((j+.5)*l/m-l/2,1.92,2.86),l/m*1.01,.08,.4,j%2?col:0xfbf6e8,a,0,2)}
      const k=Math.min(.34,(l*.94)/(s.length*4)),w=s.length*4*k;
      box(P(0,.3,4.25),l*.98,.3,2.05,col,a,0,20);text(s,P(0,.56,4.25),a,k,0xfffbe9,5);
      for(let j=0;j<=m;j++)box(P(j*l/m-l/2,.5,5.35),.2,.2,.2,0xffe08e,a,1,1);
      for(let j=0;j<l/6;j++){const [X,Y]=P((j+.5)*6-l/2,4.4,0),t=G(X,Y);if(j%2&&w<l*.4)continue;discs.box([X,Y,t+.72],1.1,1.1,.08,CREAM);beam([X,Y,t],[X,Y,t+2.5],.07,.07,CREAM,0,.6);cones.box([X,Y,t+2.4],2.5,2.5,.6,col,0,-2);for(let e=0;e<3;e++)box([X+cos(e*2.1)*.95,Y+sin(e*2.1)*.95,t+.25],.4,.4,.46,col,e,0,.4)}
    }
    parts.sort((a,b)=>b[0]-a[0]);
    still.begin();for(const [,...q] of parts)still.beam(...q);
    still.total=still.size();still.big=parts.findIndex(q=>q[0]<1.5);if(still.big<0)still.big=still.total;
    parts.length=0
  }
  const colors=[0xd84a42,0x3b7fb8,0xf0b93a,0x3f9b84,0xe88aa6,0xf4efe4,0x4d5570,0xe57a38],skins=[0xda9764,0x7d4a31,0xf0c096,0xb47b4e];
  function seat(p,a,c,k,open){ // a rider's shirt and head
    if(!open||seed(k,21)<.2)return;
    live.box([p[0],p[1],p[2]+.35],.32,.42,.5,colors[k%8],a);live.box([p[0],p[1],p[2]+.74],.22,.22,.25,skins[k%4],a)
  }
  function move(t,open,d,day,min,wet){
    live.begin();tops.begin();heads.begin();
    const G=groundZ,fine=d<360,glow=open?1:0,lamp=.16*glow,beam=(a,b,w,h,c,l=lamp)=>live.beam(a,b,w,h,c,l),box=(p,l,w,h,c,a=0,g=lamp)=>live.box(p,l,w,h,c,a,g);
    tracks.forEach((m,i)=>{
      if(d>1100&&m.h<18)return;
      const s=m.s,z=G(...m.at);
      for(let e=0;e<s.trains;e++){
        // slow over the top and quick at the bottom, from the height at the head of the train
        const u=s.lead(t,e,open);
        for(let j=0;j<m.cars;j++){
          const v=u-j*2.05,a=s.at(v-.85),b=s.at(v+.85),f=s.f[s.index(v)],o=m.hang?-1.15:.5,A=add(a,f[1],o),B=add(b,f[1],o);A[2]+=z;B[2]+=z;
          if(m.spin){const c=add(A,B,1).map(q=>q/2);tops.box([c[0],c[1],c[2]+.2],2,2,.7,m.car);if(fine)for(let q=0;q<4;q++){const w=t*1.7*(e-1.4)+q*TAU/4;seat([c[0]+.55*cos(w),c[1]+.55*sin(w),c[2]+.3],w,0,i*9+q+e,open)}continue}
          beam(A,B,1.25,m.flume?.8:.62,j%2&&m.cars>4?shade(m.car,1.25):m.car,.05);
          if(m.hang)beam(add(A,B,1).map(q=>q/2),add(add(A,f[1],1.05),add(B,f[1],1.05),1).map(q=>q/2),.2,.2,IRON);
          if(fine&&open)for(const w of [-.32,.32]){const c=add(add(A,B,1).map(q=>q/2),f[0],w,f[1],.55);box(c,.42,.38,.5,colors[(j*3+i+(w>0))%8]);box(add(c,f[1],.4),.24,.24,.25,skins[(j+(w>0))%4])}
        }
      }
    });
    RIDES.forEach((r,i)=>{
      const {x,y,k,h}=r,n=r.n2,z=G(x,y),[A,B]=r.c,w=t*(.5+.13*(i%4))*(i%3?1:-1)+i,far=d>620;
      if(far&&r.h<14)return;
      if(k==='chairs'){
        const lift=open?(h>20?.86+.12*sin(t*.2):.86):.5,H=h>20?z+4+(h-4)*(open?.5+.46*sin(t*.16):0):z+h*.93,out=open?.34:0;
        tops.box([x,y,H+.2],h>20?2.4:3.2,h>20?2.4:3.2,.9,A,0,.2*glow);
        for(let j=0;j<n;j++){
          const a=w+j*TAU/n,q=r.r*.5,p=[x+q*cos(a),y+q*sin(a),H+.4],L=h>20?3.4:h*.5,e=[x+(q+L*sin(out*lift*2.4))*cos(a),y+(q+L*sin(out*lift*2.4))*sin(a),H+.4-L*cos(out*lift*2.4)];
          beam([x,y,H+.4],p,.16,.2,B,.1*glow);beam(p,e,.05,.05,IRON);box([e[0],e[1],e[2]],.5,h>20?1.1:.55,.14,A,a);box([e[0]+.24*cos(a),e[1]+.24*sin(a),e[2]+.3],.08,h>20?1.1:.55,.5,A,a);
          box([p[0],p[1],p[2]+.14],.18,.18,.18,0xffdf8a,0,glow);
          if(fine)seat(e,a,0,j+i*7,open)
        }
      }else if(k==='planes'){
        const m=r.tilt?0:open?.5+.5*sin(t*.35+i):0;
        for(let j=0;j<n;j++){
          const a=w+j*TAU/n,ca=cos(a),sa=sin(a);let e,p;
          if(r.tilt){const T=open?.62*(.5-.5*cos(t*.13)):0,q=r.r*sin(a);p=[x,y,z+2.2+r.r*sin(T)];e=[x+r.r*ca,y+q*cos(T),p[2]+q*sin(T)]}
          else{p=[x,y,z+h*.6];e=[x+r.r*.94*ca,y+r.r*.94*sa,z+1+(h*.72-1)*(open?.25+.7*(.5+.5*sin(t*.5+a*1+i))*m+.05:.05)]}
          beam(p,e,.17,.2,B,.08*glow);
          const b=a+Math.PI/2;
          if(r.round){tops.box([e[0],e[1],e[2]+1.5],1.5,1.5,1.5,[0xe0483d,0xf2b632,0x3d83c4,0x57a95f][j%4],0,.25*glow);box(e,1.1,1.1,.7,A,b)}
          else if(h>9&&!r.tilt){box(e,2.9,.8,.7,j%2?A:shade(A,1.2),b);box([e[0],e[1],e[2]+.25],.8,3.8,.1,B,b);beam([e[0]-1.3*cos(b),e[1]-1.3*sin(b),e[2]+.3],[e[0]-1.4*cos(b),e[1]-1.4*sin(b),e[2]+1.2],.5,.09,B)}
          else box(e,1.5,.8,.6,j%2?A:B,b);
          box([e[0],e[1],e[2]+.45],.16,.16,.16,0xffe08e,0,glow);
          if(r.tilt&&j%2===0){const a2=a+TAU/n;beam(e,[x+r.r*cos(a2),y+(e[1]-y)/(sa||1e-6)*sin(a2),p[2]+(e[2]-p[2])/(sa||1e-6)*sin(a2)],.16,.16,A,.2*glow)}
          if(fine)seat([e[0],e[1],e[2]+.1],b,0,j+i*7,open)
        }
        tops.box([x,y,z+(r.tilt?1.2:h*.6)],1.6,1.6,r.tilt?2.4:1.4,A,0,.12*glow)
      }else if(k==='cups')for(let j=0;j<n;j++){
        const a=w*.8+j*TAU/n,p=[x+r.r*.66*cos(a),y+r.r*.66*sin(a),z+.95],b=w*2.4*(j%2?1:-1)+j;
        tops.box(p,r.r*.42,r.r*.42,.85,[A,B,shade(A,1.3)][j%3],0,.05*glow);
        if(fine)for(let q=0;q<3;q++)seat([p[0]+.42*cos(b+q*2.1),p[1]+.42*sin(b+q*2.1),p[2]+.2],b,0,j*3+q+i,open)
      }else if(k==='canopy')for(let j=0;j<n;j++){
        const a=w*.7+j*TAU/n,p=[x+r.r*.72*cos(a),y+r.r*.72*sin(a),z+1+(n>9&&open?.28*sin(t*2+j*2):0)],b=a+Math.PI/2;
        beam([p[0],p[1],z+.3],[p[0],p[1],z+h-2],.06,.06,0xf0cf72);
        box(p,1.2,.42,.55,[A,CREAM,0x8d5b38,0xf0c552][j%4],b);box([p[0]+.55*cos(b),p[1]+.55*sin(b),p[2]+.45],.35,.26,.6,[A,CREAM,0x8d5b38,0xf0c552][j%4],b);if(fine)seat([p[0],p[1],p[2]+.2],b,0,j+i*3,open)
      }else if(k==='ship'){
        const q=open?.85*sin(t*1.05+i):0,H=z+h*.82,L=h*.62,P=(u,v,e)=>[x+e,y+u*cos(q)-v*sin(q),H+u*sin(q)+v*cos(q)];
        for(const s of [-1,1])beam(P(0,0,0),P(s*r.r*.5,-L,0),.16,.16,CREAM);
        for(let j=-3;j<3;j++){const f=u=>-L-.1+.075*u*u*(6/r.r);beam(P(j*r.r*.24,f(j*.62),0),P((j+1)*r.r*.24,f((j+1)*.62),0),r.r*.36,.75,j%2?A:B,.05*glow);if(fine&&open)for(const s of [-1,1]){const p=P((j+.5)*r.r*.24,f((j+.5)*.62)+.62,s*r.r*.09);box(p,.4,.4,.5,colors[(j+9+s)%8]);box([p[0],p[1],p[2]+.38],.22,.22,.24,skins[(j+8)%4])}}
      }else if(k==='tower'){
        const f=(t*.09+i*.3)%1,q=open?f<.6?f/.6:f<.68?1:Math.max(0,1-((f-.68)/.12)**2):0,H=z+1.4+(h-3)*q,m=r.pads?8:4,v=h>20?2.2:r.pads?1.7:1;
        tops.box([x,y,H],v*2.1,v*2.1,.8,A,0,.15*glow);
        for(let j=0;j<m;j++){const a=j*TAU/m+t*.3*glow,p=[x+v*1.2*cos(a),y+v*1.2*sin(a),H];box(p,.6,.7,.9,B,a);if(fine)seat(p,a,0,j+i,open)}
        if(r.pads&&h<20)tops.box([x,y,H+2],3.4,3.4,2.4,A,0,.1*glow)
      }else if(k==='track'){
        const ry=r.ry;for(let j=0;j<n;j++){const a=(open?t*.42:0)+(r.n==='Convoy'||/Train/.test(r.n)?j*2.2/Math.max(r.r,ry):j*TAU/n)+i,p=[x+r.r*cos(a),y+ry*sin(a),z+.75],b=Math.atan2(ry*cos(a),-r.r*sin(a));box(p,1.6,.85,.6,j%2?A:B,b);box([p[0]+.3*cos(b),p[1]+.3*sin(b),p[2]+.5],.6,.8,.5,j%2?B:A,b);if(fine)seat([p[0]-.4*cos(b),p[1]-.4*sin(b),p[2]+.15],b,0,j+i*5,open)}
      }else if(k==='half'){
        const q=open?.86*sin(t*.85):0,s=q*r.r,p=[x+s*.087,y+s*.996,z+2+13.4*Math.abs(q)**2.6];
        tops.box(p,6.4,6.4,.7,A,0,.12*glow);for(let j=0;j<12;j++){const a=w*2+j*TAU/12,e=[p[0]+2.8*cos(a),p[1]+2.8*sin(a),p[2]+.6];box(e,.8,.35,.5,B,a,.1*glow);if(fine)seat(e,a,0,j,open)}
      }else if(k==='boost'){
        const q=open?motor(t):0,L=r.r;
        for(const s of [-1,1]){const e=[x+s*L*cos(q),y-2,z+h+s*L*sin(q)];beam([x,y-2,z+h],e,.8,.95,A,.08*glow);for(let j=1;j<6;j++)box([x+s*L*j/6*cos(q),y-2.6,z+h+s*L*j/6*sin(q)],.3,.3,.3,0xffe28c,0,glow);box([e[0],e[1]-1,e[2]],2.2,1.6,1.1,B,0);if(fine&&open)for(const u of [-.6,.6]){box([e[0]+u,e[1]-1,e[2]+.7],.42,.4,.5,colors[u>0?1:0]);box([e[0]+u,e[1]-1,e[2]+1.1],.24,.24,.25,skins[u>0?2:1])}}
      }else if(k==='sling'){
        const f=t%16,q=open?f<2?0:Math.max(0,Math.exp(-(f-2)*.17)*(1-cos((f-2)*1.9))*.62):0,p=[x,y,z+1.6+q*h*.82];
        for(const s of [-1,1])beam(p,[x,y+s*14.4,z+h],.07,.07,0x2b2d31);
        tops.box(p,2.1,2.1,1.9,A,0,.2*glow);seat([p[0],p[1],p[2]+.7],0,0,3,open)
      }
    });
    if(d<620)ribbons.forEach((s,j)=>{for(let i=0;i<9;i++){
      const u=open?t*(5.4+.5*seed(i,j))+i*s.len/9:i*2.4,a=s.at(u),b=s.at(u+1.5),q=Math.atan2(b[1]-a[1],b[0]-a[0]),o=(seed(i,j+4)-.5)*3,p=[a[0]-sin(q)*o,a[1]+cos(q)*o];p[2]=G(...p)+.42;
      box(p,1.9,1.1,.34,colors[i%8],q);box([p[0]-.4*cos(q),p[1]-.4*sin(q),p[2]+.3],.5,.7,.5,IRON,q);if(open)seat([p[0]-.1*cos(q),p[1]-.1*sin(q),p[2]],q,0,i+j,open)
    }});
    if(open&&fine&&!wet&&min>=660&&min<1380){
      const full=(day>=152&&day<=248?1:.55)*(min<780||min>1260?.6:1),n=crowd.length*full*(small?.6:1);
      for(const c of crowd){
        if(seed(c.k,31)*crowd.length>n)continue;
        const T=c.l/1.05,f=((t+c.k*3)%(2*T))/T,b=c.still?0:f<1?f:2-f,q=c.q+(f<1?0:Math.PI),x=c.x+cos(c.q)*c.l*b,y=c.y+sin(c.q)*c.l*b,z=G(x,y),s=seed(c.k,8)<.24?.66:.92+.14*seed(c.k,9),g=c.still?0:sin(t*7+c.k)*.24,leg=colors[(c.k*5+6)%8];
        for(const e of [-1,1])beam([x-sin(q)*.1*e*s+cos(q)*g*e,y+cos(q)*.1*e*s+sin(q)*g*e,z],[x-sin(q)*.09*e*s,y+cos(q)*.09*e*s,z+.82*s],.15*s,.16*s,leg);
        heads.box([x,y,z+1.12*s],.32*s,.48*s,.74*s,colors[c.k%8],q);heads.box([x,y,z+1.6*s],.25*s,.24*s,.3*s,skins[c.k%4],q);heads.box([x-.02*cos(q),y-.02*sin(q),z+1.68*s],.27*s,.27*s,.2*s,[0x2c211b,0x4a3020,0xc79a52,0xd84a42][c.k*7%4],q)
      }
    }
  }
  const draw=(depth,nf,run,day,min,wet,walkers=true)=>{
    draw.on=false;
    const d=Math.hypot(cam.position.x+280,cam.position.y+15040,cam.position.z);
    if(d>(small?1500:2400))return;
    const ks=['46-17','47-17','46-18','47-18'],got=ks.map(k=>near.get(k)?.dem?1:0).join('');
    if(!got.includes('1'))return;
    if(!still)make();
    const open=ridesOpen(day),key=got+open;
    const fresh=key!==built;
    if(fresh){built=key;place(open)}
    const now=performance.now();
    if(run&&open&&!reduced.matches&&then)clock+=Math.min(.25,(now-then)/1000);
    then=now;
    const state=[clock,open,d<360,d<620,d>620,d>1100,day,Math.floor(min),wet,walkers].join('/');
    const animate=fresh||state!==motion;
    if(animate){move(clock,open,d,day,min,wet||!walkers);motion=state}
    still.size(d<(small?370:520)?still.total:Math.min(still.total,still.big));
    still.draw(depth,nf,fresh);discs.draw(depth,nf,fresh);cones.draw(depth,nf,fresh);live.draw(depth,nf,animate);tops.draw(depth,nf,animate);heads.draw(depth,nf,animate);
    draw.on=true
  };
  // The ride under a tap: a ray against an upright cylinder around each one
  draw.pick=(o,v)=>{
    if(!draw.on)return;
    let best,near_=1e9;
    const test=(x,y,r,h,q,base=0)=>{
      const X=o.x+24000-x,Y=o.y+24000-y,a=v.x*v.x+v.y*v.y,b=X*v.x+Y*v.y,c=X*X+Y*Y-r*r;
      const D=b*b-a*c;
      if(D<0||(a<1e-12&&c>0))return;
      let lo=a<1e-12?0:Math.max(0,(-b-Math.sqrt(D))/a),hi=a<1e-12?Infinity:(-b+Math.sqrt(D))/a;
      if(hi<lo||lo>=near_)return;
      const z=groundZ(x,y)-o.z;
      if(Math.abs(v.z)<1e-8){if(z+base>0||z+h<0)return}
      else{
        const a=(z+base)/v.z,b=(z+h)/v.z;
        lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
      }
      if(lo<=hi&&lo<near_){near_=lo;best=q}
    };
    for(const r of RIDES)if(r.n)test(r.x,r.y,(r.k==='boost'||r.k==='sling'||r.k==='half')?5:Math.min(r.r,r.ry??99)+.5,r.h,r);
    for(const m of tracks)for(let i=0;i<m.s.p.length;i+=2){const p=m.s.p[i];test(p[0],p[1],1.9,p[2]+1.8,m,Math.max(0,p[2]-2))}
    return best&&{...best,t:near_}
  };
  return draw
}
