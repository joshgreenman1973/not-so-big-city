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
  vec2 uvCell=face.x<.7?vec2(-position.y,-side*position.x):vec2(side*position.x,-position.y);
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
// A bus stop sign, after photographs of real ones: a round sign with a bus and a red band on top, then a blue
// flag with each route's number, its destination across the pole and the stop's name on white. Meters.
const DISC=[.56,.66], FLAG=.15, NAME=.2, WIDE=.92, MOST=6;
const flagColor = r => /^(BM|BxM|QM|SIM|X)\d/.test(r) ? '#1d6b41' : /SBS/.test(r) ? '#1288c4' : '#1559ae';
function disc(ctx) {
  // The cell stands on its side, like the parking signs
  ctx.rotate(-Math.PI/2); ctx.translate(-128,0); ctx.scale(128/DISC[0],256/DISC[1]); ctx.translate(DISC[0]/2,.27);
  const ring=(r,c)=>{ ctx.fillStyle=c; ctx.beginPath(); ctx.arc(0,0,r,0,7); ctx.fill(); };
  const box=(x,y,w,h,c,r=0)=>{ ctx.fillStyle=c; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill(); };
  box(-.035,.2,.07,.19,'#d8433f');
  ring(.255,'#1f7a55'); ring(.238,'#1452a8');
  // the front of a bus
  box(-.098,-.168,.196,.235,white,.035); box(-.08,-.118,.16,.098,'#1452a8',.012);
  box(-.07,-.15,.14,.018,'#1452a8',.005);
  for(const x of [-.073,.045]) box(x,.018,.028,.02,'#1452a8',.008);
  for(const x of [-.085,.05]) box(x,.06,.035,.035,white,.008);
  for(const x of [-.128,.108]) box(x,-.1,.02,.055,white,.008);
  // the wheelchair symbol, reduced to a few strokes
  ctx.strokeStyle=ctx.fillStyle=white; ctx.lineWidth=.012;
  ctx.beginPath(); ctx.arc(-.178,.022,.026,-.4,3.9); ctx.moveTo(-.188,-.045); ctx.lineTo(-.182,-.002); ctx.lineTo(-.155,0); ctx.lineTo(-.143,.036); ctx.stroke();
  ctx.beginPath(); ctx.arc(-.19,-.058,.011,0,7); ctx.fill();
  ctx.fillRect(-.075,.112,.15,.011);
  for(const s of [-1,1]) { ctx.beginPath(); ctx.moveTo(s*.105,.1175); ctx.lineTo(s*.068,.098); ctx.lineTo(s*.068,.137); ctx.fill(); }
  // the red band along the bottom, its letters following the curve
  ctx.strokeStyle='#d8433f'; ctx.lineWidth=.085; ctx.beginPath(); ctx.arc(0,0,.228,Math.PI*.14,Math.PI*.86); ctx.stroke();
  ctx.fillStyle=white; ctx.font='bold 100px Arial, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  const word=[...'NO STANDING'], k=.056/100, w=word.map(c=>ctx.measureText(c).width*k+.003), full=w.reduce((a,b)=>a+b);
  let at=-full/2;
  word.forEach((c,i)=>{ const t=-(at+w[i]/2)/.228; at+=w[i]; ctx.save(); ctx.rotate(t); ctx.translate(0,.228); ctx.scale(k,k); ctx.fillText(c,0,0); ctx.restore(); });
}
function flags(ctx,[name,routes,to]) {
  const n=routes.length, h=n*FLAG+NAME;
  ctx.scale(256/WIDE,128/h);
  const mid=.35;       // the pole stands off center, between the numbers and the destinations
  const put=(s,x,y,size,w,c)=>{ ctx.save(); ctx.translate(x,y); ctx.scale(size/100,size/100); ctx.fillStyle=c; ctx.font='bold 100px "Helvetica Neue",Arial,sans-serif'; ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.fillText(s,0,0,w*100/size); ctx.restore(); };
  const wrap=(s,w,size)=>{ ctx.font='bold 100px "Helvetica Neue",Arial,sans-serif'; const fit=s=>ctx.measureText(s).width*size/100<=w; if(fit(s)) return [s]; const q=s.split(' '); let i=q.length-1; while(i>1 && !fit(q.slice(0,i).join(' '))) i--; return i<1?[s]:[q.slice(0,i).join(' '),q.slice(i).join(' ')]; };
  routes.forEach((r,i)=>{
    const y=i*FLAG; ctx.fillStyle=flagColor(r);
    ctx.fillRect(0,y+.003,mid-.045,FLAG-.006); ctx.fillRect(mid+.045,y+.003,WIDE-mid-.045,FLAG-.006);
    const [a,b]=r.split('-'); put(a,.025,y+FLAG*.53,.115,b?.19:.26,white); if(b) put(b,.222,y+FLAG*.66,.045,.08,white);
    const l=wrap(to[i],.48,.066); l.slice(0,2).forEach((s,k)=>put(s,mid+.065,y+(l.length>1?.043+k*.062:.06),l.length>1?.056:.066,.48,white));
  });
  const y=n*FLAG; ctx.fillStyle='#17191a'; ctx.fillRect(mid+.045,y+.003,WIDE-mid-.045,.016); ctx.fillStyle='#f4f3ec'; ctx.fillRect(mid+.045,y+.019,WIDE-mid-.045,NAME-.022);
  const [a,b]=name.split('/'); (b?[a+' &',b]:wrap(a,.48,.066)).slice(0,2).forEach((s,k)=>put(s,mid+.065,y+.066+k*.072,.066,.48,'#17191a'));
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
  if (type==='h') {
    // Historic districts: white on brown under a black band with the district's name
    const [street,district]=JSON.parse(label);
    box(0,0,256,128,'#6f2a20',4); box(0,0,256,34,'#15120f',4);
    text(district.toUpperCase(),18,20,white,128,244); text(street,83,76);
  } else if (type==='s') {
    box(0,0,256,128,green,12);
    box(5,5,246,118,white,9); box(8,11,240,106,green,6);
    text(label,67,76);
  } else if (type==='o') {
    disc(ctx);
  } else if (type==='b') {
    flags(ctx,JSON.parse(label));
  } else {
    // Portrait plates use the long side of a cell for their height.
    ctx.rotate(-Math.PI/2); ctx.translate(-128,0); ctx.scale(1,1.6);
    const line=(s,y,size,c=white)=>text(s,y,size,c,64,114);
    {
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

const busName = s => s.toLowerCase().replace(/\s*\/\s*/g,'/').replace(/(^|[\s/(.-])([a-z])/g,(_,a,b)=>a+b.toUpperCase());
const busLabel = r => JSON.stringify([busName(r[4]),r[5].slice(0,MOST),(r[6]||r[5]).slice(0,MOST)]);

const plateOf = (r,i) => r[7] ? JSON.stringify([short(r[i]),r[7]]) : short(r[i]);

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
    const eye=[x,y];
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
      const list=type==='s' ? [plateOf(r,4),plateOf(r,6)] : type==='b' ? [busLabel(r)] : r[4].slice(0,2);
      i+=list.length;
      for(const s of list) needed.add((type==='s' && r[7] ? 'h' : type)+s);
      if(type==='b') { needed.add('o'); i++; }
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
      const board=(s,angle,dz,w,h,pad=0,kind=type)=>{
        const key=kind+s;
        if(!labels.has(key)){
          const slot=free.pop();
          paint(ctx,kind,s,scale);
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
          board(r[7] ? JSON.stringify([label,r[7]]) : label,angle,dz,w,.39,support && support.t !== 'post' ? .12 : .047,r[7] ? 'h' : 's'); return w;
        };
        width=Math.max(plate(r[4],a,low),plate(r[6],r[5]*.001,low+.42))*.52;
        tall=low+.64;
        info=[r[4]+' & '+r[6],(r[7] ? 'Brown signs mark the '+r[7]+'. ' : '')+'The names are from the city’s street file. Which corner has the pole is an estimate.'];
      } else if(type==='b') {
        stops.add(r[0]*1000000+r[1]);
        const h=Math.min(MOST,r[5].length)*FLAG+NAME, t=a+Math.PI/2;
        board('',t,3.4,DISC[0],DISC[1],.05,'o');
        // Hung so the pole passes between the route numbers and the destinations. The far face reads
        // the same way round, so there the numbers move to the other side of the pole.
        const s=(eye[0]-x)*Math.sin(t)<(eye[1]-y)*Math.cos(t)?-1:1, off=(WIDE/2-.35)*s;
        x+=Math.cos(t)*off; y+=Math.sin(t)*off;
        board(busLabel(r),t,3.02-h/2,WIDE,h,.05);
        x-=Math.cos(t)*off; y-=Math.sin(t)*off;
        tall=3.7; width=.45;
        info=[r[4].toLowerCase().replace(/\s*\/\s*/g,' / ').replace(/(^|[\s/(.-])([a-z])/g,(_,a,b)=>a+b.toUpperCase()),'Routes and destinations listed in the MTA’s timetables. Not all of them run at every hour.',{routes:r[5],to:r[6]}];
      } else {
        tall=2.98; width=.35;
        r[4].slice(0,2).forEach((s,k)=>board(s,a,2.65-.64*k,.51,.61,.048));
        info=['Parking sign','From the city’s sign inventory, simplified. Its spot is approximate, and the arrows are left out. Check the posted signs before you park.',{rules:r[4]}];
      }
      if(type!=='b' && base<tall) posts.put(j++,x,y,z+base,0,0,tall-base);
      picked.push({x,y,z,tall,width,info,plate:type==='s'?low-.26:type==='b'?3.02-Math.min(MOST,r[5].length)*FLAG-NAME:1.66});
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
