// Street-level details, independent of the people and bus simulation switches.
// Tile coordinates are decimetres in city space. Angles are milliradians.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT, HID } from './shaders.js';

const vs = COMMON + `
in vec3 position,normal; in vec4 pose,face;
out vec3 vW,vN; out vec3 vUV;
void main(){
  vec2 t=vec2(cos(pose.w),sin(pose.w));
#ifdef POST
  vW=pose.xyz+position*vec3(1.,1.,face.y); vN=normal;
#else
  vN=vec3(t.y,-t.x,0.);
  // Just outside the bus stop's existing double-sided blue plate.
  float side=dot(uCam-pose.xyz,vN)<0.?-1.:1.;
  vW=pose.xyz+vec3(t*position.x*face.x,position.y*face.y)+vN*side*face.w;
  vec2 uvCell=face.x<1.?vec2(-position.y,-side*position.x):vec2(side*position.x,-position.y);
  vUV=vec3(.5+uvCell*vec2(.985,.97),face.z);
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const fs = COMMON + LIGHT + HID + `
uniform highp sampler2DArray uSigns;
in vec3 vW,vN; in vec3 vUV; layout(location=0) out vec4 o;
void main(){
  if(hid()) discard;
  vec3 n=normalize(vN);
#ifdef POST
  vec3 c=vec3(.49,.52,.50);
#else
  if(!gl_FrontFacing) n=-n;
  vec4 label=texture(uSigns,vUV); if(label.a<.45) discard;
  vec3 c=label.rgb;
#endif
  o=finish(lit(c,n,vW,shadow(vW,n))+lin(c)*(.13+.12*uNight),vW);
}`;

const red = '#bc222d', green = '#007453', white = '#fffef5', blue = '#064caa';
const abbr = { West:'W', East:'E', North:'N', South:'S', Street:'St', Avenue:'Av', Road:'Rd', Boulevard:'Blvd', Place:'Pl', Parkway:'Pkwy', Highway:'Hwy', Square:'Sq', Drive:'Dr', Terrace:'Ter', Lane:'Ln' };
const short = s => s.replace(/(\d+)(st|nd|rd|th)\b/g,'$1').replace(/\b[A-Za-z]+\b/g,w => Object.hasOwn(abbr,w) ? abbr[w] : w);
const plateTitle = /^(NO \w+|\d+ HMP)/;
export function restriction(s) {
  const title=s.match(plateTitle)[0];
  const heading=title.endsWith('HMP') ? title.split(' ')[0]+'-hour metered parking' :
    'No '+title.slice(3).toLowerCase();
  const day='(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day';
  const detail=s.slice(title.length).trim().toLowerCase()
    .replace(/\b(mon|tue|wed|thu|fri|sat|sun)(?:s|nes|r|rs|ur)?(?:day)?\b/g,(_,d)=>({mon:'Mon',tue:'Tues',wed:'Wednes',thu:'Thurs',fri:'Fri',sat:'Satur',sun:'Sun'})[d]+'day')
    .replace(new RegExp(`${day}(?:,? (?:& )?${day})+`,'g'),run=>run.match(new RegExp(day,'g')).join(', ').replace(/, (\w+)$/,' and $1'))
    .replace(/(\d) ?(am|pm)\b/g,(_,n,m)=>n+' '+m[0]+'.m.')
    .replace(/\b(nypd|fdny|mta|dot|nyc|nys|us|usps|un|dpl|ems|sbs|dsny|doe|hra|acs|tlc)\b/g,w=>w.toUpperCase())
    .replace(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/g,w=>w[0].toUpperCase()+w.slice(1))
    .replace(new RegExp(`((?:[ap]\\.m\\.|midnight|noon)) (?=${day})`,'g'),'$1; ').replace(/([ap]\.m\.|midnight|noon) (?=\d)/g,'$1 and ').replace(/ & /g,' and ').replace(/ thru /g,' through ').replace(/-/g,'–').replace(/^./,c=>c.toUpperCase());
  return [heading,detail];
}
function paint(ctx, type, label, scale) {
  // Draw each distinct plate once. Coordinates below are local to one texture layer.
  ctx.save();
  ctx.scale(scale,scale);
  ctx.clearRect(0,0,256,128);
  const box = (x,y,w,h,c,r=0) => { ctx.fillStyle=c; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill(); };
  const text = (s,y,size,c=white,x=128,w=222) => {
    ctx.fillStyle=c; ctx.font='bold '+size+'px Arial, sans-serif'; ctx.textAlign='center';
    ctx.textBaseline='middle'; ctx.fillText(s,x,y,w);
  };
  if (type==='s') {
    box(0,0,256,128,green,12);
    box(5,5,246,118,white,9); box(8,11,240,106,green,6);
    text(label,67,76);
  } else {
    // Portrait plates use the long side of a cell for their height.
    ctx.rotate(-Math.PI/2); ctx.translate(-128,0); ctx.scale(1,1.6);
    const line=(s,y,size,c=white)=>text(s,y,size,c,64,114);
    if(type==='b') {
      box(0,0,128,160,blue,8);
      box(4,44,120,86,white);
      box(9,9,27,25,white,4); box(12,12,21,12,blue);
      box(13,32,5,5,white); box(27,32,5,5,white);
      text('BUS STOP',23,17,white,81,78);
      const routes=label.split(' '), n=routes.length;
      if(n===1) line(label,89,45,blue);
      else if(n===2) { line(routes[0],67,32,blue); line(routes[1],107,32,blue); }
      else {
        const pairs=n>3, rows=pairs?Math.min(3,Math.ceil(n/2)):3;
        for(let i=0;i<rows;i++) {
          const r=pairs?routes.slice(i*2,i*2+2).join(' '):routes[i];
          line(r+(i===2 && n>6?' +':''),45+84*(i+.5)/rows,pairs?19:24,blue);
        }
      }
      box(4,130,120,26,red); line('NO STANDING',144,15);
    } else {
      const title=label.match(plateTitle)[0], c=title.startsWith('NO')?red:green;
      box(0,0,128,160,white,7); box(3,3,122,154,c,6); box(6,43,116,111,white,3);
      if(c===red) line(title,24,21);
      else {line(title.split(' ')[0]+' HR',15,19);line('METERED PARKING',33,12);}
      const rest=label.slice(title.length).trim()
        .replace(/(MON|TUES|WEDNES|THURS|FRI|SATUR|SUN)DAY/g,(_,d)=>d.slice(0,3))
        .replace(/MIDNIGHT/g,'12AM');
      const lines=[''];
      for(const w of rest.split(' ')) {
        if(lines.at(-1) && lines.at(-1).length+w.length>13 && lines.length<5) lines.push(w);
        else lines[lines.length-1]=(lines.at(-1)+' '+w).trim();
      }
      const h=103/lines.length;
      lines.forEach((s,i)=>text(s,48+h*(i+.5),Math.min(26,h*.82),c,64,104));
    }
  }
  ctx.restore();
}

export function curbs({ scene, under, stripe, work, poke, uniforms, small }) {
  const tiles=new Map(), stops=new Set(), picked=[], labels=new Map(), scale=small ? .5 : 1;
  let index, boards, posts, canvas, texture, previous='', dirty=true;
  // Use the existing signal support when the estimated sign post would
  // run into it. Match once when the nearby street tiles change.
  let supports=[];
  function setSupports(poles){
    supports=poles;
    dirty=true;
  }
  const batch=(g,defines)=>{
    const geometry=new THREE.InstancedBufferGeometry().copy(g);
    const attrs=['pose','face'].map(name=>{
      const a=new THREE.InstancedBufferAttribute(new Float32Array(128*4),4);
      geometry.setAttribute(name,a); return a;
    });
    const m=new THREE.Mesh(geometry,new THREE.RawShaderMaterial({
      glslVersion:THREE.GLSL3, vertexShader:vs, fragmentShader:fs, defines, side:THREE.DoubleSide,
      uniforms:{...uniforms,uSigns:{value:texture}}
    }));
    m.frustumCulled=false; scene.add(m);
    return {mesh:m, put(i,x,y,z,a,w,h,slot=0,pad=0) {
      attrs[0].setXYZW(i,x-24000,y-24000,z,a);
      attrs[1].setXYZW(i,w,h,slot,pad);
    }, finish(n) {
      m.visible=n>0; geometry.instanceCount=n;
      if(n) for(const a of attrs) a.needsUpdate=true;
    }};
  };
  function init() {
    canvas=document.createElement('canvas'); canvas.width=256*scale; canvas.height=128*scale;
    texture=new THREE.DataArrayTexture(new Uint8Array(canvas.width*canvas.height*4*128),canvas.width,canvas.height,128);
    texture.magFilter=THREE.LinearFilter;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;
    boards=batch(new THREE.PlaneGeometry(1,1),{});
    posts=batch(new THREE.CylinderGeometry(.034,.045,1,7).rotateX(Math.PI/2).translate(0,0,.5),{POST:1});
  }
  function rebuild(x,y,z,enabled,signals) {
    picked.length=0; stops.clear();
    if(!enabled) { boards?.finish(0); posts?.finish(0); return; }
    const near=[];
    for (const t of tiles.values()) for (const type of ['s','b','p']) {
      for(const r of t[type]||[]) {
        const d=(r[0]*.1-x)**2+(r[1]*.1-y)**2+(r[2]*.1-z)**2;
        if(d<(small?95:155)**2) near.push({type,r,d});
      }
    }
    near.sort((a,b)=>a.d-b.d);
    const postsHere=signals ? supports.filter(p=>Math.abs(p.x-x)<160 && Math.abs(p.y-y)<160) : [];
    if(!boards && !near.length) return;
    if(!boards) init();
    let i=0,j=0;
    // Reserve all visible faces first. Recycle offscreen texture layers only
    // when we need the space. Returning to a corner reuses its lettering.
    const needed=new Set(), free=[];
    for(const {type,r} of near) {
      if(i>126) break;
      const list=type==='s' ? [short(r[4]),short(r[6])] : type==='b' ? [r[5].join(' ')] : r[4].slice(0,2);
      i+=list.length;
      for(const s of list) needed.add(type+s);
    }
    i=0;
    let excess=labels.size-128;
    for(const key of needed) if(!labels.has(key)) excess++;
    for(const key of labels.keys()) {
      if(excess<=0) break;
      if(!needed.has(key)){ labels.delete(key); excess--; }
    }
    const used=new Set(labels.values());
    for(let n=0;n<128;n++) if(!used.has(n)) free.push(n);
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    for(const {type,r} of near) {
      if(i>126) break;
      let x=r[0]*.1,y=r[1]*.1,z=r[2]*.1;
      const a=r[3]*.001;
      let support=null, base=-.18, low=3.12;
      const board=(s,angle,dz,w,h,pad=0)=>{
        const key=type+s;
        if(!labels.has(key)){
          const slot=free.pop();
          paint(ctx,type,s,scale);
          const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
          texture.image.data.set(pixels,slot*pixels.length);
          texture.addLayerUpdate(slot);
          labels.set(key,slot); texture.needsUpdate=true;
        }
        boards.put(i++,x,y,z+dz,angle,w,h,labels.get(key),pad);
      };
      let info, tall, width;
      if(type==='s') {
        let best=1.55**2;
        for(const p of postsHere){
          const d=(p.x-x)**2+(p.y-y)**2;
          if(d<best && Math.abs(p.z-z)<1){ support=p; best=d; }
        }
        if(support){
          ({x,y,z}=support);
          // Mount above a short three-lens head or above the walk box
          // and below the arm of a tall signal mast.
          const shortPost=support.t==='post';
          low=shortPost?4.48:3.39;
          base=shortPost?4.08:Infinity;
        }
        const plate=(s,angle,dz)=>{
          const label=short(s), w=Math.min(2.38,Math.max(1.22,.17*label.length+.28));
          board(label,angle,dz,w,.39,support && support.t !== 'post' ? .12 : .047); return w;
        };
        width=Math.max(plate(r[4],a,low),plate(r[6],r[5]*.001,low+.42))*.52;
        tall=low+.64;
        info=[r[4]+' & '+r[6],'The names are from the city’s street file. Which corner has the pole is an estimate.'];
      } else if(type==='b') {
        stops.add(r[0]*1000000+r[1]);
        board(r[5].join(' '),a+Math.PI/2,2.76,.55,.76,.039);
        tall=3.15; width=.34;
        info=[r[4].toLowerCase().replace(/\s*\/\s*/g,' / ').replace(/(^|[\s/(.-])([a-z])/g,(_,a,b)=>a+b.toUpperCase()),'Routes listed in the MTA’s timetables. Not all of them run at every hour.',{routes:r[5]}];
      } else {
        tall=2.98; width=.35;
        r[4].slice(0,2).forEach((s,k)=>board(s,a,2.65-.64*k,.51,.61,.048));
        info=['Parking sign','From the city’s sign inventory, simplified. Its spot is approximate, and the arrows are left out. Check the posted signs before you park.',{rules:r[4]}];
      }
      if(type!=='b' && base<tall) posts.put(j++,x,y,z+base,0,0,tall-base);
      picked.push({x,y,z,tall,width,info,plate:type==='s'?low-.26:type==='b'?2.32:1.66});
    }
    boards.finish(i); posts.finish(j);
  }
  function drop(k,t) {
    if(t.mesh){ under.remove(t.mesh); t.mesh.geometry.dispose(); }
    tiles.delete(k);
  }
  function clear(){
    if(!previous) return;
    for(const [k,t] of tiles) drop(k,t);
    previous=''; rebuild(0,0,0,false);
  }
  function draw(x,y,z,enabled,drawn,signals){
    if(z>580) return clear();
    if(!index){
      index=new Set();
      fetch('curbs/index.json').then(r=>r.json()).then(d=>{
        index=new Set(d.tiles); dirty=true; poke();
      }).catch(()=>{ setTimeout(()=>{ index=null; poke(); },15000); });
    }
    const key=[Math.round(x/10),Math.round(y/10),Math.round(z/10),enabled,signals].join();
    if(dirty || key!==previous){
      dirty=false; previous=key;
      const want=new Set();
      for(let i=Math.floor((x-430)/1000);i<=(x+430)/1000;i++) for(let j=Math.floor((y-430)/1000);j<=(y+430)/1000;j++) {
        const k=i+'_'+j;
        if(!index.has(k)) continue;
        want.add(k);
        if(tiles.has(k)) continue;
        const t={}; tiles.set(k,t);
        work({t:'json',url:'curbs/'+k+'.bin'}).then(d=>{
          if(tiles.get(k)!==t) return;
          Object.assign(t,d);
          if(d.c?.length) t.mesh=stripe({paths:[],crosswalks:d.c});
          dirty=true; poke();
        }).catch(()=>{
          setTimeout(()=>{
            if(tiles.get(k)===t){ tiles.delete(k); dirty=true; poke(); }
          },15000);
        });
      }
      for(const [k,t] of tiles) if(!want.has(k)) drop(k,t);
      rebuild(x,y,z,enabled,signals);
    }
    drawn.push(...picked);
  }
  return {draw,clear,setSupports,hasStop:(x,y)=>stops.has(Math.round(x*10)*1000000+Math.round(y*10))};
}
