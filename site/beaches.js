// The animation follows the actual beach/water boundary. Only fetch the
// sample lines when approaching a shore. Leave the sand empty out of season.
import * as THREE from './vendor/three.module.min.js';
import { movingBoxes } from './coney3d.js';

const colors=[0xe74b3d,0x2584ba,0xf9bd3d,0x36a79b,0xee6b85,0xeb7338,0x326696];
const sandDay=(d,m)=>d>=152&&d<=248&&m>=540&&m<1140;
const nearBeach=(x,y)=>y<12500&&x>11900&&x<44700||y>40100&&y<43000&&x>38600&&x<41100;
const seed=(k,n)=>{let a=Math.imul(k,374761393)+Math.imul(n,668265263)|0;a=Math.imul(a^a>>>13,1274126177);return ((a^a>>>16)>>>0)/4294967296};

export function beaches({R,U,cam,groundZ,poke,small}){
  const N=small?512:768,scale=1024/N;
  let data,loading=false,tex,last='',x0=-9999,y0=-9999,kit,shade,heads,shadows;
  function load(){
    if(loading)return;
    loading=true;
    fetch('beaches.json?v=89b061ec').then(r=>r.json()).then(d=>{data=d;poke()}).catch(()=>{setTimeout(()=>loading=false,60000)})
  }
  // Rasterize a narrow distance band on demand. One texture lookup in
  // the water pass, independent of the length or complexity of the coast.
  function band(lines){
    if(!tex){
      tex=new THREE.DataTexture(new Uint8Array(N*N),N,N,THREE.RedFormat);
      tex.minFilter=tex.magFilter=THREE.LinearFilter;U.uBeach.value=tex
    }
    const a=tex.image.data;a.fill(0);
    for(const p of lines)for(let i=0;i<p.length-3;i+=3){
      const x=(p[i]*.5-x0)/scale+N/2,y=(p[i+1]*.5-y0)/scale+N/2;
      const dx=(p[i+3]-p[i])*.5/scale,dy=(p[i+4]-p[i+1])*.5/scale;
      if(x< -32||y< -32||x>N+32||y>N+32)continue;
      const r=1/(dx*dx+dy*dy||1),s=30/scale;
      for(let v=Math.max(0,Math.floor(y-s));v<=Math.min(N-1,y+s);v++)
        for(let u=Math.max(0,Math.floor(x-s));u<=Math.min(N-1,x+s);u++){
          const m=u+.5-x,n=v+.5-y,t=Math.max(0,Math.min(1,(m*dx+n*dy)*r));
          const d=255-11.6*scale*Math.sqrt((m-dx*t)**2+(n-dy*t)**2);
          if(d>a[v*N+u])a[v*N+u]=d
        }
    }
    tex.needsUpdate=true
  }
  function furniture(lines,open,swim,walkers){
    kit??=movingBoxes(R,U,cam,small?2500:5400);
    shade??=movingBoxes(R,U,cam,900,new THREE.CylinderGeometry(.055,.52,1,12).rotateX(Math.PI/2));
    heads??=movingBoxes(R,U,cam,2100,new THREE.SphereGeometry(.5,8,6));
    shadows??=movingBoxes(R,U,cam,1600,new THREE.PlaneGeometry(1,1),true);
    shadows.begin();kit.begin();shade.begin();heads.begin();
    const shadow=(x,y,l,w,a,opacity)=>{
      const dx=l*Math.cos(a)*.5,dy=l*Math.sin(a)*.5;
      shadows.beam([x-dx,y-dy,groundZ(x-dx,y-dy)+.115],[x+dx,y+dy,groundZ(x+dx,y+dy)+.115],w,.02,0,opacity)
    };
    const {box,beam}=kit;
    // Paired lamps and low rails on the beach side of the Riegelmann
    // Boardwalk, leaving regular openings down to the beach.
    if(Math.abs(y0-8870)<550&&x0>22950&&x0<25040){
      const a=.1396;
      for(let i=-92;i<=100;i++){
        const x=23775+6*i,y=8861+6*i*.1405;
        if(Math.abs(x-x0)>470||Math.abs(y-y0)>460||i%14===0)continue;
        const z=groundZ(x,y);
        const P=(t,h)=>[x+t*.9903,y+t*.1392,groundZ(x+t*.9903,y+t*.1392)+h];
        for(const t of [-3,0,3])box(P(t,.48),.09,.09,1.21,0x424535,a);
        for(const h of [.54,1.05])beam(P(-3,h),P(3,h),.07,.085,0x374138);
        if(i%5)continue;
        box([x,y,z+2.45],.16,.16,5.15,0x323c37);
        box(P(0,4.8),1.8,.16,.14,0x323c37,a);
        for(const j of [-.73,.73])heads.box(P(j,5.04),.49,.49,.55,0xffe3aa,0,1)
      }
    }
    if(Math.hypot(x0-23800,y0-8960)<480){
      // Small game booths around the Wheel. These are scenic details,
      // independent of the mapped storefronts and the parcel lookup.
      for(const [i,[x,y,a]] of [[23757,8955,.2],[23818,8946,-.2],[23758,8979,0],[23817,8974,-.4],[23764,8930,-.3],[23805,8920,.3],[23734,8930,-.6]].entries()){
        const z=groundZ(x,y),c=colors[i],P=(u,v,h)=>[x+u*Math.cos(a)-v*Math.sin(a),y+v*Math.cos(a)+u*Math.sin(a),z+h];
        shadow(x,y,9,6,a,.4);
        box(P(0,0,.47),7,4,1.2,c,a);
        box(P(0,1.7,2),7,.45,2.1,0x493452,a);
        for(const d of [-3.4,3.4])box(P(d,-1.8,2),.18,.18,2.15,0xead6af,a);
        for(let j=-5;j<=5;j++){
          box(P(j*.66,0,3.1),.66,4.9,.44,j%2?c:0xf6edcf,a);
          box(P(j*.66,-2.49,3.15),.15,.1,.15,0xffdd81,a,1);
          heads.box(P(j*.58,1.3,2.35),.48,.34,.6,colors[(j+7)%7])
        }
      }
    }
    if(!open)return;
    const occupied=new Set();
    for(const a of lines)for(let i=3;i<a.length-3;i+=3){
      const x=a[i]/2,y=a[i+1]/2,w=a[i+2];
      if(w<14||Math.abs(x-x0)>460||Math.abs(y-y0)>460)continue;
      const dx=a[i+3]-a[i-3],dy=a[i+4]-a[i-2],r=Math.hypot(dx,dy)||1;
      const u=dx/r,v=dy/r,angle=Math.atan2(v,u),k=a[i]*31+a[i+1];
      const P=(t,h)=>[x-v*t+u*h,y+u*t+v*h];
      const skin=[0xda9764,0x935433,0xf3c596,0xb47b4e][k%4];
      // Thin out at the quieter beaches. No crowds on rock groynes.
      const busy=x>22000&&x<25500||x>39000||x>35000&&x<38000;
      if(Math.abs(u)<.35&&y<12000&&x>19000||x>20000&&y<12000&&u<0)continue;
      if(seed(k,3)>(busy?.85:.42))continue;
      const close=Math.hypot(x-x0,y-y0)<245;
      if(swim&&close&&walkers&&seed(k,8)<.55){
        const [a,b]=P(-3.6,0),z=U.uTide.value+.14;
        heads.box([a,b,z],.22,.23,.28,skin);
        heads.box([a,b,z+.09],.23,.23,.13,0x32201a);
        heads.box([a,b,z-.15],.48,.28,.2,skin,angle)
      }
      const groups=1+Math.floor(w/(busy?15:31));
      for(let j=0;j<groups;j++){
        if(!close&&j%2)continue;
        const t=6+(w-8)*(j+.22+.56*seed(k,j))/groups;
        const [x,y]=P(t,(seed(k,j+93)-.5)*3),z=groundZ(x,y);
        const cell=Math.round(x/4)*60000+Math.round(y/4);
        if(occupied.has(cell)||z<.15||z>5.2)continue;
        occupied.add(cell);
        const c=colors[(j+k)%7],a=angle+.54*seed(k,j+72);
        const q=(dx,dy,h)=>[x+dx*Math.cos(a)-dy*Math.sin(a),y+dx*Math.sin(a)+dy*Math.cos(a),z+h];
        if(seed(k,j+16)<.68){
          const sun=U.uSunDir.value,m=Math.min(4,1.65/Math.max(sun.z,.2));
          shadow(x-sun.x*m,y-sun.y*m,2.9,2.75,a,.41);
          box(q(0,0,.92),.055,.055,2.18,0xd1c7b8);
          shade.box(q(0,0,1.89),2.45,2.45,.56,c,a,-2);
          heads.box(q(0,0,2.2),.16,.16,.13,0xf7e9d2)
        }
        const ground=(dx,dy,h)=>{
          const [x,y]=q(dx,dy,0);return [x,y,groundZ(x,y)+h]
        };
        const towel=colors[(j+k+2)%7];
        beam(ground(.94,-.99,.048),ground(.94,.99,.048),.88,.045,towel);
        for(const side of [-1,1])box(ground(.94,side*.85,.075),.87,.085,.02,0xf5eee0,a);
        if(close&&walkers){
          const sit=seed(k,j+7)<.5;
          const [X,Y]=q(.94,0,0);
          shadow(X,Y,.86,1.94,a,.25);
          heads.box(ground(.94,.1,sit?.46:.22),.44,sit?.31:.7,sit?.6:.24,c,a);
          for(const s of [-1,1])beam(ground(.94+s*.19,.22,sit?.63:.24),ground(.94+s*.23,-.22,.18),.1,.105,skin);
          heads.box(ground(.94,sit?.1:.56,sit?.87:.24),.24,.24,.28,skin,a);
          heads.box(ground(.94,sit?.12:.59,sit?.95:.29),.27,.27,.19,0x382a22,a);
          for(const h of [.84,1.05])heads.box(ground(h,-.53,.16),.16,.82,.14,skin,a)
        }
      }
    }
  }
  let changed=false;
  const prepare=(f,st,wet,walkers)=>{
    const x=f.x,y=f.y;
    U.uBeachBox.value.z=0;
    if(f.d>1350||!nearBeach(x,y))return;
    if(!data){load();return}
    const nearby=data.filter(({box:b})=>x>b[0]-550&&x<b[2]+550&&y>b[1]-550&&y<b[3]+550);
    if(!nearby.length)return;
    const open=!wet&&sandDay(st.day,st.min),swim=open&&st.min>=600&&st.min<1080;
    const key=[open,swim,walkers,open?Math.floor(st.min/12):0,Math.round(U.uTide.value*5)].join('/');
    const moved=Math.abs(x-x0)>86||Math.abs(y-y0)>86;
    const update=moved||key!==last;
    if(update){
      const lines=nearby.flatMap(d=>d.lines);
      if(moved){x0=x;y0=y;band(lines)}
      furniture(lines,open,swim,walkers);last=key
    }
    U.uBeachBox.value.set(x0-24000,y0-24000,1/1024);
    changed=update;
    return true
  };
  // Coarse elevations are temporary during the flight into a beach.
  prepare.refresh=(x,y)=>{if(Math.abs(x-x0)<800&&Math.abs(y-y0)<800)last=''};
  prepare.draw=(depth,nf)=>{
    shadows.draw(depth,nf,changed);
    kit.draw(depth,nf,changed);shade.draw(depth,nf,changed);heads.draw(depth,nf,changed)
  };
  return prepare
}
