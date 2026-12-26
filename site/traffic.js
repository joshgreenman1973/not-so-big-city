import * as THREE from './vendor/three.module.min.js';
import {streetVS,streetFS} from './shaders.js';

const colors=[0x313946,0xe9eae7,0xbcc4ca,0x545c61,0xe6e5dc,0x707680,0x252831,0x923b33,0x385277,0x56716c,0x353c44,0xabb6bc];
const random=i=>{
  i=Math.imul(i^(i>>>16),0x21f0aaad);
  i=Math.imul(i^(i>>>15),0x735a2d97);
  return ((i^(i>>>15))>>>0)/4294967296;
};
const $=id=>document.getElementById(id);
const options=['cars','trucks','cycles','parked','fixtures'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// Geometry is shared across all instances of a type. Part codes are paint,
// windows, rubber, headlamps, tail lamps, metal and cargo boxes.
function model(type) {
  const vertices=[], normals=[], parts=[];
  function add(geo,x,y,z,part) {
    geo.translate(x,y,z);
    const g=geo.index?geo.toNonIndexed():geo;
    vertices.push(...g.attributes.position.array);
    normals.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.normal.count;i++) parts.push(part);
  }
  const box=(x,y,z,l,w,h,p=0)=>add(new THREE.BoxGeometry(l,w,h),x,y,z,p);
  const wheel=(x,y,z,r,w)=>add(new THREE.CylinderGeometry(r,r,w,10),x,y,z,2);
  function rod(a,b,r,p) {
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b);
    const geo=new THREE.CylinderGeometry(r,r,start.distanceTo(end),6);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(start).normalize()));
    add(geo,...start.lerp(end,.5).toArray(),p);
  }
  if(type==='rack') {
    add(new THREE.TorusGeometry(.43,.032,5,14).rotateX(Math.PI/2),0,0,.46,5);
    box(0,0,.18,.06,.06,.4,5);
  } else if(type==='bin') {
    add(new THREE.CylinderGeometry(.32,.245,.9,10).rotateX(Math.PI/2),0,0,.45,0);
    add(new THREE.CylinderGeometry(.35,.35,.09,10).rotateX(Math.PI/2),0,0,.91,2);
  } else if(type==='cycle') {
    for(const x of [-.55,.55]) {
      add(new THREE.TorusGeometry(.33,.036,4,12).rotateX(Math.PI/2),x,0,.35,2);
      rod([x,0,.35],[x*.7,0,.88],.034,5);
      rod([x,0,.35],[0,0,.34],.035,5);
    }
    rod([-.4,0,.88],[.4,0,.88],.05,5);
    rod([-.26,0,.88],[.045,0,1.38],.165,0);
    for(const s of [-1,1]) {
      rod([0,s*.13,1.29],[.39,s*.2,.97],.058,0);
      rod([-.23,s*.082,.92],[.07,s*.11,.36+s*.135],.09,2);
    }
    add(new THREE.SphereGeometry(.135,8,5),.12,0,1.53,6);
  } else if(type==='dot') {
    box(0,0,.77,4.45,1.82,1.34);
  } else {
    const truck=type==='truck';
    if(truck) {
      box(-.88,0,1.86,5.45,2.32,2.38,6);
      box(2.88,0,1.08,2,2.27,1.45);
      box(2.88,0,2.05,1.85,2.18,.68,1);
      box(2.85,0,2.48,2.04,2.3,.2);
      box(0,0,.56,7.5,1.75,.37,2);
    } else {
      box(0,0,.59,4.42,1.8,.69);
      const cabin=new THREE.BoxGeometry(2.95,1.7,.64);
      const p=cabin.attributes.position;
      for(let i=0;i<p.count;i++) if(p.getZ(i)>0) {
        p.setX(i,p.getX(i)*.66-.11); p.setY(i,p.getY(i)*.88);
      }
      cabin.computeVertexNormals(); add(cabin,-.15,0,1.18,1);
      box(-.26,0,1.51,2.02,1.54,.09);
      box(-.25,0,1.13,.14,1.64,.55);
    }
    for(const s of [-1,1]) {
      const y=s*(truck?.97:.79), r=truck?.44:.31;
      for(const x of truck?[-2.54,2.84]:[-1.41,1.4]) wheel(x,y,r,r,.27);
      box(truck?3.895:2.22,y*.84,.63,.055,.36,.15,3);
      box(truck?-3.62:-2.22,y*.84,.7,.055,.37,.18,4);
    }
  }
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('part',new THREE.Float32BufferAttribute(parts,1));
  return geometry;
}

// Each stream has regular slots with deterministic gaps, so seeking to
// the same instant, reloading, and crossing a tile boundary agree.
export function profile(values,seconds) {
  const h=seconds/3600-.5, i=Math.floor(h), t=h-i;
  return values[(i+24)%24]*(1-t)+values[(i+25)%24]*t;
}

function unpack(block) {
  block.paths=block.paths.map(a=>{
    const [id,offset,kind,lanes,tw,width,truck,bike,boro]=a;
    const points=a.slice(9).map(v=>v*.1), distances=[0];
    let length=0;
    for(let i=3;i<points.length;i+=3) {
      length+=Math.hypot(points[i]-points[i-3],points[i+1]-points[i-2]);
      distances.push(length);
    }
    return {id,start:offset*.1,kind,lanes,tw,width:width*.1,truck,bike,boro,
      points,distances,length,x:points[0],y:points[1]};
  });
  return block;
}

export function traffic({R,U,work,cam,poke,small,notify}) {
  const scene=new THREE.Scene(), cache=new Map(), loading=new Set(), bad=new Set();
  const depth={value:null}, nf={value:null};
  const material=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:streetVS,
    fragmentShader:streetFS,uniforms:{...U,uD:depth,uNF:nf}});
  const batches={};
  for(const [type,max] of Object.entries({car:2400,truck:500,cycle:550,dot:7200,rack:480,bin:480})) {
    const g=model(type), mesh=new THREE.Mesh(g,material);
    mesh.frustumCulled=false;
    const values=['pose','paint'].map(name=>{
      const a=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);
      a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name,a); return a;
    });
    batches[type]={g,mesh,values,max,n:0};
    scene.add(mesh);
  }
  let meta, tiles, paths=[], lastPlan='', lastChart='', cx,cy, radius;
  const api={counts:{},ready:false,options};
  api.load=async()=>{
    const res=await fetch('roads/index.json');
    if(!res.ok) throw Error('Street data missing');
    meta=await res.json(); tiles=new Set(meta.blocks); api.ready=true; poke();
  };
  const staticPoints=[];
  function plan(f) {
    const range=f.d>5500?0:clamp(f.d*.74+440,650,small?1100:1650);
    const key=[Math.round(f.x/60),Math.round(f.y/60),Math.round(range/80),cache.size].join();
    if(lastPlan===key) return;
    lastPlan=key; cx=f.x;cy=f.y;radius=range;
    paths=[]; staticPoints.length=0;
    if(!range)return;
    const wanted=[];
    for(let i=Math.floor((cx-range-200)/2000);i<=(cx+range+200)/2000;i++)
      for(let j=Math.floor((cy-range-200)/2000);j<=(cy+range+200)/2000;j++){
        const k=i+'_'+j;
        if(tiles.has(k))wanted.push(k);
      }
    for(const k of cache.keys()) if(!wanted.includes(k))cache.delete(k);
    for(const k of wanted){
      const data=cache.get(k);
      if(!data) {
        if(loading.has(k)||bad.has(k)||loading.size>=3)continue;
        loading.add(k);
        work({t:'json',url:'roads/'+k+'.bin'}).then(result=>cache.set(k,unpack(result)))
          .catch(()=>{bad.add(k);if(bad.size===1)notify('Some street details couldn’t load.');})
          .finally(()=>{loading.delete(k);lastPlan='';poke();});
        continue;
      }
      for(const p of data.paths) {
        if((p.x-cx)**2+(p.y-cy)**2<(range+p.length)**2)paths.push(p);
      }
      for(const [field,kind] of [['curb','parked'],['racks','rack'],['baskets','bin']]){
        const a=data[field];
        for(let j=0;j<a.length;j+=4) {
          const x=a[j]*.1,y=a[j+1]*.1;
          if((x-cx)**2+(y-cy)**2<800**2)
            staticPoints.push({kind,x,y,z:a[j+2]*.1,angle:a[j+3]*.001,id:a[j]*97+a[j+1]});
        }
      }
    }
  }
  const matrix=new THREE.Matrix4();
  function visible(x,y,z,r) {
    const m=matrix.elements; x-=24000;y-=24000;
    const w=m[3]*x+m[7]*y+m[11]*z+m[15];
    return w>-r && Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])<w+r*5 &&
      Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])<w+r*5;
  }
  function add(type,x,y,z,heading,color,pitch,moving) {
    const b=batches[type]; if(b.n>=b.max)return;
    const i=b.n++*4, p=b.values[0].array,c=b.values[1].array;
    p[i]=x-24000;p[i+1]=y-24000;p[i+2]=z+.065;p[i+3]=heading;
    c[i]=(color>>16)/255;c[i+1]=(color>>8&255)/255;c[i+2]=(color&255)/255;
    c[i+3]=(moving?1:0)+clamp(pitch,-.2,.2);
  }
  function stream(p,lane,rate,time,isBike,flags) {
    const {id,start,kind,lanes,tw,width,truck,bike,boro,points,distances,length}=p;
    const seed=id*17+lane*719;
    const speed=isBike?4.45:kind===3?17:kind===2?7.3:5.65;
    const gap=isBike?4:kind===3?18:11;
    const flow=isBike?(bike===2?86:12):[0,124,366,762][kind];
    const density=clamp(flow*rate*gap/(speed*3600),0,.92);
    const phase=random(seed);
    const wave=kind===3||isBike?0:9*Math.sin(time*.49+phase*67);
    const shift=time*speed+phase*187+wave-start;
    const step=clamp((width-(tw?1:0))/(lanes*(tw?2:1)),2.5,3.15);
    const side=isBike?(kind===0?.64:Math.min(width/2-.5,step*(tw?lanes:lanes*.5)+.35)):
      (tw?lane+.5:lane-(lanes-1)*.5)*step;
    const heading=Math.atan2;
    let k=1;
    for(let slot=Math.floor(-shift/gap);slot<=(length-shift)/gap;slot++) {
      const hash=slot*92821+seed*971;
      if(random(hash) > density)continue;
      const dist=slot*gap+shift+random(hash+1)*gap*.21;
      if(dist<0||dist>=length)continue;
      const heavy=!isBike && random(hash+2)<(truck?.115:.018);
      if(!isBike && !(heavy?flags.trucks:flags.cars))continue;
      while(k<distances.length-1&&distances[k]<=dist) k++;
      const j=k*3,dx=points[j]-points[j-3],dy=points[j+1]-points[j-2],dz=points[j+2]-points[j-1];
      const len=distances[k]-distances[k-1];if(len<.01)continue;
      const f=(dist-distances[k-1])/len;
      const x=points[j-3]+dx*f+dy/len*side, y=points[j-2]+dy*f-dx/len*side, z=points[j-1]+dz*f;
      if(!visible(x,y,z,4))continue;
      const d2=(x-ex)**2+(y-ey)**2+(z-ez)**2;
      if(isBike && d2>550**2)continue;
      const type=isBike?'cycle':d2>480**2?'dot':heavy?'truck':'car';
      const taxi=!heavy&&!isBike&&random(hash+3)<(boro===1?.12:.012);
      const color=taxi?0xffb317:isBike?0xe16d30:colors[Math.floor(random(hash+4)*colors.length)];
      add(type,x,y,z,heading(dy,dx),color,dz/len,true);
      api.counts[isBike?'cycles':heavy?'trucks':'cars']++;
    }
  }
  let ex,ey,ez;
  api.draw=(f,seconds,day,month,tex,nearFar)=>{
    if(!meta)return;
    const flags=Object.fromEntries(options.map(k=>[k,$(k).checked]));
    api.counts={cars:0,trucks:0,cycles:0,parked:0,fixtures:0};
    plan(f);
    if(!radius)return;
    const motor=profile(meta.motor[day],seconds),bike=profile(meta.bike[month][day],seconds);
    ex=cam.position.x+24000;ey=cam.position.y+24000;ez=cam.position.z;
    matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    for(const b of Object.values(batches))b.n=0;
    if(flags.cars||flags.trucks||flags.cycles) for(const p of paths) {
      if(!visible(p.x,p.y,p.points[2],p.length+10))continue;
      if(p.kind && (flags.cars||flags.trucks))
        for(let i=0;i<p.lanes;i++)stream(p,i,motor,seconds,false,flags);
      if(p.bike&&flags.cycles)stream(p,8,bike,seconds,true,flags);
    }
    for(const a of staticPoints) {
      const {kind,x,y,z,angle,id}=a, parked=kind==='parked';
      if(!(parked?flags.parked:flags.fixtures)) continue;
      const d2=(ex-x)**2+(ey-y)**2+(ez-z)**2;
      if(d2>(parked?610:220)**2 || !visible(x,y,z,3))continue;
      const color=parked?colors[Math.floor(random(id)*colors.length)]:0x325343;
      add(parked?(d2>235**2?'dot':'car'):kind,x,y,z,angle,color,0,false);
      api.counts[parked?'parked':'fixtures']++;
    }
    depth.value=tex; nf.value=nearFar;
    for(const b of Object.values(batches)) {
      b.mesh.visible=b.n>0;
      if(!b.n) continue;
      b.g.instanceCount=b.n;
      for(const a of b.values){a.clearUpdateRanges();a.addUpdateRange(0,b.n*4);a.needsUpdate=true;}
    }
    R.render(scene,cam);
  };
  api.chart=(day,month,hour)=>{
    if(!meta || lastChart===[day,month,hour].join()) return;
    lastChart=[day,month,hour].join();
    const series=[meta.motor[day],meta.bike[month][day]];
    const max=Math.max(...series.flat());
    $('activity').innerHTML=series[0].map((v,i)=>
      `<button data-hour="${i}" title="${i%12||12} ${i<12?'AM':'PM'}" aria-label="Set time to ${i%12||12} ${i<12?'AM':'PM'}" aria-pressed="${i===hour}"><i style="height:${100*v/max}%"></i><i style="height:${100*series[1][i]/max}%"></i></button>`).join('');
  };
  return api;
}
