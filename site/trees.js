import * as THREE from './vendor/three.module.min.js';

// Index identical Float32 positions AND normals, including branch girth.
// Keep the original triangle order and all seams for shadows and picking.
// Only these small template meshes are indexed, once at startup.
function indexTree(p, n) {
  const stride = p.itemSize, indices = new Uint16Array(p.count);
  const pos = new Uint32Array(p.array.buffer), norm = new Uint32Array(n.array.buffer);
  const map = new Map(), vertices = [], normals = [];
  for (let i = 0; i < p.count; i++) {
    const j = i * stride, k = i * 3;
    const key = pos[j]+','+pos[j+1]+','+pos[j+2]+','+(stride===4?pos[j+3]:0)+','+
      norm[k]+','+norm[k+1]+','+norm[k+2];
    let id = map.get(key);
    if (id === undefined) {
      id = map.size;
      map.set(key,id);
      for (let a=0;a<stride;a++) vertices.push(p.array[j+a]);
      normals.push(n.array[k],n.array[k+1],n.array[k+2]);
    }
    indices[i] = id;
  }
  return { p:new THREE.Float32BufferAttribute(vertices,stride),
    n:new THREE.Float32BufferAttribute(normals,3), i:new THREE.BufferAttribute(indices,1) };
}

// The tree seen from the sidewalk: twigs, and leafy sprays on flat cards. They fill the same
// lobes as canopy(), so a tree keeps its outline when it changes from one to the other.
// Card data: corner across (-1 to 1), corner along (0 at the twig), spin, and how deep in the crown.
const LOBES=(()=>{
  const ray=(a,r,z)=>[r*Math.cos(a),r*Math.sin(a),z], L=[{at:[.06,0,.813],r:.45,d:.22,from:[-.02,.006,.6]}];
  for(let i=0;i<10;i++) {
    const t=i/10, a=2.39996*i, joint=ray(a-.2,.28,.34+.31*t);
    L.push({at:ray(a,.68-.24*t,.47+.29*t+.05*Math.sin(8*i)),r:.38+.045*Math.sin(i*4),d:.16,from:joint});
    L.push({at:ray(a+.47,.52-.2*t,.56+.24*t),r:.34,d:.18,from:joint});
  }
  return L;
})();
export function spray(per) {
  const p=[],n=[],c=[],f=[],w=[],b=[]; let s=11; const rnd=()=>(s=s*16807%2147483647)/2147483647;
  const V=a=>new THREE.Vector3(...a);
  // a three-sided twig, thinner toward its tip
  const twig=(a,e,w0,w1)=>{
    const ax=e.clone().sub(a).normalize(), u=(Math.abs(ax.x)<.9?V([1,0,0]):V([0,1,0])).cross(ax).normalize(), v=ax.clone().cross(u);
    const put=(i,q,g)=>{const t=i*2.0944,m=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));w.push(q.x,q.y,q.z,g);b.push(m.x,m.y,m.z);};
    for(let i=0;i<3;i++){put(i,a,w0);put(i+1,a,w0);put(i,e,w1);put(i,e,w1);put(i+1,a,w0);put(i+1,e,w1);}
  };
  for(const L of LOBES) {
    const root=V(L.from).lerp(V(L.at),.55), ends=[], up=.5/L.r*L.d;
    for(let i=0;i<9;i++) { // boughs inside the lobe, each forking into two twigs
      const z=1-2*(i+.5)/9, a=2.39996*i+L.at[1]*9, k=Math.sqrt(1-z*z), R=.74+.16*rnd();
      const e=V([L.at[0]+L.r*k*Math.cos(a)*R,L.at[1]+L.r*k*Math.sin(a)*R,Math.min(.985,L.at[2]+L.d*z*R)]);
      const m=root.clone().lerp(e,.5); m.z+=.10*L.d*up; twig(root,m,.085,.055); twig(m,e,.055,.018); ends.push([m,e]);
      for(let j=0;j<2;j++) { const t=V([e.x+(rnd()-.5)*L.r*.75,e.y+(rnd()-.5)*L.r*.75,Math.min(.99,e.z+(rnd()-.25)*L.d*.6)]), q=m.clone().lerp(e,.35+.4*rnd()); twig(q,t,.03,.010); ends.push([q,t]); }
    }
    for(let i=0;i<per;i++) {
      const z=1-2*(i+.5)/per, a=2.39996*i+L.r*40, k=Math.sqrt(1-z*z), R=i%4===0?.35+.35*rnd():.72+.24*rnd(), u=Math.cos(a)*k, v=Math.sin(a)*k;
      const q=[L.at[0]+L.r*u*R,L.at[1]+L.r*v*R,Math.min(.97,L.at[2]+L.d*z*R)], spin=rnd();
      const deep=Math.min(1,Math.hypot(q[0],q[1])*.75+Math.max(0,q[2]-.45)*1.1)*(.45+.55*R), at=p.length/3;
      for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]) { p.push(...q); n.push(u,v,z); c.push(x,y,spin,deep); }
      f.push(at,at+1,at+2,at,at+2,at+3);
    }
  }
  const attr=(d,k)=>new THREE.Float32BufferAttribute(d,k);
  return {leaves:{p:attr(p,3),n:attr(n,3),c:attr(c,4),i:new THREE.BufferAttribute(new Uint16Array(f),1)},twigs:indexTree(attr(w,4),attr(b,3))};
}

// Eight kinds of leafy twig, drawn once at the start. Red is light and veins, green a number for
// each leaf, by which it falls, and blue where there is leaf at all.
export function sprayTexture() {
  const N=256, cv=document.createElement('canvas'); cv.width=N*4; cv.height=N*2; const g=cv.getContext('2d',{willReadFrequently:true}); g.fillStyle='rgb(128,128,0)'; g.fillRect(0,0,cv.width,cv.height);
  let s=5; const rnd=()=>(s=s*16807%2147483647)/2147483647;
  const outline={
    oval:(t)=>[Math.sin(Math.PI*Math.pow(t,.8))*.27,t], heart:(t)=>[Math.sin(Math.PI*Math.pow(t,.56))*.42,t-.05*Math.sin(Math.PI*Math.min(1,t*4))],
    oak:(t)=>[Math.sin(Math.PI*Math.pow(t,1.1))*(.25+.10*Math.sin(t*25)),t], small:(t)=>[Math.sin(Math.PI*t)*.22,t]
  };
  function leaf(x,y,a,len,kind) {
    const id=Math.round(20+215*rnd()), lit=Math.round(96+96*rnd()); g.save(); g.translate(x,y); g.rotate(a); g.scale(len,-len); g.beginPath();
    if(kind==='palm') { for(let i=0;i<=60;i++) { const q=i/60*6.2832, e=Math.cos(q), lobe=Math.pow(Math.abs(Math.cos(q*2.5)),.9), r=(.20+.38*lobe)*(.74+.3*e)+.02*Math.sin(q*17); g.lineTo(Math.sin(q)*r*1.15,.40+e*r); } }
    else if(kind==='fan') { g.moveTo(0,0); for(let i=0;i<=16;i++) { const q=(i/16-.5)*2.1, r=.82+.05*Math.sin(i*2.3)-(i===8?.22:0); g.lineTo(Math.sin(q)*r,Math.cos(q)*r); } }
    else { const f=outline[kind]; for(let i=0;i<=16;i++) { const [w,h]=f(i/16); g.lineTo(w,h); } for(let i=16;i>=0;i--) { const [w,h]=f(i/16); g.lineTo(-w,h); } }
    g.closePath(); g.fillStyle=`rgb(${lit},${id},255)`; g.fill(); g.clip(); // half of each leaf catches more light, either side of the midrib
    g.fillStyle=`rgb(${Math.min(255,lit+34)},${id},255)`; g.fillRect(0,-.2,1,1.4);
    g.strokeStyle=`rgb(${Math.min(255,lit+70)},${id},255)`; g.lineWidth=.035; g.beginPath(); g.moveTo(0,0); g.lineTo(0,1); g.stroke(); g.restore();
  }
  const stem=(x0,y0,x1,y1,w)=>{ g.strokeStyle='rgb(40,250,255)'; g.lineWidth=w; g.beginPath(); g.moveTo(x0,y0); g.quadraticCurveTo((x0+x1)/2+8,(y0+y1)/2,x1,y1); g.stroke(); };
  const KIND=['oval','palm','pinnate','heart','oak','fan','needle','flower'];
  KIND.forEach((k,c)=>{
    const X=(c%4)*N, Y=Math.floor(c/4)*N; g.save(); g.beginPath(); g.rect(X+3,Y+3,N-6,N-6); g.clip();
    const arms=[[128,250,128,40],[128,190,46,84],[128,170,212,76],[128,120,70,30],[128,120,190,26]];
    for(const [a,b,d,e] of arms) {
      const A=Math.atan2(d-a,b-e), L=Math.hypot(d-a,e-b); stem(X+a,Y+b,X+d,Y+e,k==='needle'?3:2.2);
      if(k==='needle') { for(let t=.1;t<=1;t+=.045) for(const z of [-1,1]) { g.strokeStyle=`rgb(${Math.round(95+90*rnd())},${Math.round(20+200*rnd())},255)`; g.lineWidth=3.2; const x=X+a+(d-a)*t,y=Y+b+(e-b)*t,q=A+z*(.55+.3*rnd()); g.beginPath(); g.moveTo(x,y); g.lineTo(x+Math.sin(q)*30,y-Math.cos(q)*30); g.stroke(); } continue; }
      const gap={oval:21,palm:36,pinnate:38,heart:27,oak:27,fan:25,flower:24}[k], n=Math.max(2,Math.round(L/gap));
      for(let i=1;i<=n;i++) { const t=i/n, z=i===n?0:i%2?1:-1, x=X+a+(d-a)*t, y=Y+b+(e-b)*t, q=A+z*(.85+.35*rnd())+(rnd()-.5)*.3;
        if(k==='pinnate') { const l=54; stem(x,y,x+Math.sin(q)*l,y-Math.cos(q)*l,1.4); for(let j=1;j<=7;j++) for(const u of [-1,1]) leaf(x+Math.sin(q)*l*j/7,y-Math.cos(q)*l*j/7,q+u*1.15,19,'small'); }
        else if(k==='flower') { for(let j=0;j<5;j++) { const x1=x+(rnd()-.5)*34,y1=y+(rnd()-.5)*34,id=Math.round(20+215*rnd()); for(let m=0;m<5;m++) { g.fillStyle=`rgb(${Math.round(150+80*rnd())},${id},255)`; g.beginPath(); g.arc(x1+Math.cos(m*1.2566)*6,y1+Math.sin(m*1.2566)*6,5.4,0,7); g.fill(); } } }
        else leaf(x,y,q,{oval:40,palm:66,heart:42,oak:48,fan:36}[k]*(.8+.4*rnd()),k); }
    }
    g.restore();
  });
  const d=g.getImageData(0,0,cv.width,cv.height), t=new THREE.DataTexture(new Uint8Array(d.data.buffer),cv.width,cv.height,THREE.RGBAFormat);
  t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.generateMipmaps=true; t.anisotropy=4; t.needsUpdate=true; return t; // the first row is the top of the drawing
}

// Two shared meshes for all nearby trees. Coordinates are in crown radii
// horizontally and fractions of tree height vertically. W stores branch girth.
export function canopy(detailed=false) {
  const leaves=[], normals=[], wood=[], bark=[], faces=[];
  const V=(...xyz)=>new THREE.Vector3(...xyz);
  function limb(a,b,base,end,sides=5) {
    const axis=b.clone().sub(a).normalize();
    const u=V(1,0,0).cross(axis).normalize(), v=axis.clone().cross(u);
    function vertex(i,p,width) {
      const angle=i*2*Math.PI/sides;
      const n=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
      wood.push(p.x,p.y,p.z,width); bark.push(n.x,n.y,n.z);
    }
    for(let i=0;i<sides;i++) {
      vertex(i,a,base); vertex(i+1,a,base); vertex(i,b,end);
      vertex(i,b,end); vertex(i+1,a,base); vertex(i+1,b,end);
    }
  }
  const fork=V(.018,-.013,.21), crotch=V(-.045,.015,.36);
  limb(V(0,0,-.02),V(0,0,.035),1.65,1.02,9);
  limb(V(0,0,.035),fork,1.02,.85,9);
  limb(fork,crotch,.88,.6,7);
  limb(crotch,V(.08,0,.83),.62,.08);
  // Every spray uses the same sphere. Index it once, before making the
  // hundreds of copies, so we only transform each unique vertex once.
  function sphere(detail) {
    const p=new THREE.IcosahedronGeometry(1,detail).attributes.position;
    return indexTree(p,p);
  }
  const ball=sphere(detailed?1:0), bud=detailed?sphere(0):null;
  function addFaces(mesh) {
    const base=leaves.length/3;
    for(const i of mesh.i.array) faces.push(base+i);
  }
  function cluster(center,r,depth) {
    if(detailed) {
      // Scatter smaller sprays over the main lobes. The spiral gives a
      // reproducible distribution without needing per-tree random buffers.
      for (let j=0;j<17;j++) {
        const a=2.39996*j+center.y*11, z=(j+.5)/8.5-1;
        const k=Math.sqrt(1-z*z), u=Math.cos(a)*k, v=Math.sin(a)*k;
        const radius=.22+.1*Math.sin(j*14.3+center.x*51);
        addFaces(bud);
        for(let i=0;i<bud.p.count;i++) {
          const x=bud.p.getX(i), y=bud.p.getY(i), w=bud.p.getZ(i);
          leaves.push(center.x+r*(u*.94+x*radius),center.y+r*(v*.94+y*radius),
            Math.min(1,center.z+depth*(z*.94+w*radius)));
          normals.push(x+.4*u,y+.4*v,w+.4*z);
        }
      }
    }
    addFaces(ball);
    for(let i=0;i<ball.p.count;i++) {
      const x=ball.p.getX(i), y=ball.p.getY(i), z=ball.p.getZ(i);
      leaves.push(center.x+x*r,center.y+y*r,Math.min(1,center.z+z*depth));
      normals.push(x,y,z);
    }
  }
  cluster(V(.06,0,.813),.45,.22);
  for(let i=0;i<10;i++) {
    // Stagger the limbs around the stem. Each fork carries two overlapping tufts.
    const t=i/10, angle=2.39996*i;
    const ray=(angle,r,z)=>V(r*Math.cos(angle),r*Math.sin(angle),z);
    const base=i<4?fork:crotch;
    const joint=ray(angle-.2,.28,.34+.31*t);
    const out=ray(angle,.68-.24*t,.47+.29*t+.05*Math.sin(8*i));
    const side=ray(angle+.47,.52-.2*t,.56+.24*t);
    limb(base,joint,.51-.24*t,.28,5);
    limb(joint,out,.28,.055,4);
    limb(joint,side,.2,.05,4);
    cluster(out,.38+.045*Math.sin(i*4),.16);
    cluster(side,.34,.18);
  }
  const attr=(data,size)=>new THREE.Float32BufferAttribute(data,size);
  const Index=leaves.length/3>65535?Uint32Array:Uint16Array;
  return [{p:attr(leaves,3),n:attr(normals,3),i:new THREE.BufferAttribute(new Index(faces),1)},
    indexTree(attr(wood,4),attr(bark,3))];
}

// A lighter crown for trees a few blocks off: one ball pushed into lobes, smooth-shaded, with the same ragged leaf edges.
export function crown(detail) {
  const g=new THREE.IcosahedronGeometry(1,detail).attributes.position, p=[], n=[], V=new THREE.Vector3(), H=.04;
  const reach=v=>{
    const a=Math.atan2(v.y,v.x), z=v.z, k=Math.sqrt(Math.max(0,1-z*z));
    return .9+k*(.12*Math.sin(3*a+2.2*z)+.07*Math.sin(5*a-3.1*z+1))+.07*Math.sin(5.5*z+1.3*a*k);
  };
  const at=v=>v.clone().normalize().multiplyScalar(reach(v.clone().normalize()));
  for(let i=0;i<g.count;i++) {
    V.fromBufferAttribute(g,i).normalize(); const c=at(V);
    const u=new THREE.Vector3(-V.y,V.x,.001).normalize(), w=V.clone().cross(u);
    const a=at(V.clone().addScaledVector(u,H)).sub(c), b=at(V.clone().addScaledVector(w,H)).sub(c), m=a.cross(b).normalize();
    if(m.dot(V)<0) m.negate(); p.push(c.x,c.y,c.z); n.push(m.x,m.y,m.z);
  }
  return indexTree(new THREE.Float32BufferAttribute(p,3),new THREE.Float32BufferAttribute(n,3));
}
// and a three-sided trunk to stand it on, with the main limbs for when the leaves are off
export function stick() {
  const p=[],n=[],v=(i,z,w)=>{const a=i*2.0944;p.push(.02,0,z,w);n.push(Math.cos(a),Math.sin(a),0);};
  for(let i=0;i<3;i++){v(i,-.02,1.1);v(i+1,-.02,1.1);v(i,.55,.5);v(i,.55,.5);v(i+1,-.02,1.1);v(i+1,.55,.5);}
  // Each limb is a flat triangle pair, thin enough that the shader holds it to a hairline.
  const limb=(a,b,w0,w1)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,x=-dy/l,y=dx/l;
    for(const [q,s,w] of [[a,1,w0],[a,-1,w0],[b,1,w1],[b,1,w1],[a,-1,w0],[b,-1,w1]]){p.push(...q,w);n.push(x*s*.8,y*s*.8,.6);}
  };
  limb([.02,0,.5],[-.03,.05,.93],.095,.03);
  for(let i=0;i<8;i++){
    const a=2.39996*i,t=i/8,A=[.05*Math.cos(a),.05*Math.sin(a),.32+.3*t],r=.80-.32*t;
    const B=[r*.55*Math.cos(a+.15),r*.55*Math.sin(a+.15),.50+.27*t],C=[r*Math.cos(a),r*Math.sin(a),.62+.28*t],D=[r*.8*Math.cos(a+.6),r*.8*Math.sin(a+.6),.66+.26*t];
    limb(A,B,.095,.06); limb(B,C,.06,.02); limb(B,D,.05,.02);
  }
  return indexTree(new THREE.Float32BufferAttribute(p,4),new THREE.Float32BufferAttribute(n,3));
}

// The square of soil a street tree stands in, cut into nine so it can follow a slope.
export function pit() {
  const p=[],n=[],q=(x,y)=>{p.push(x/3-.5,y/3-.5,0,0);n.push(0,0,1);};
  for(let i=0;i<3;i++) for(let j=0;j<3;j++) for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) q(i+a,j+b);
  // Three iron panels, open toward the curb. Each has a narrow horizontal
  // cap so the top rail has thickness when seen from above. The shader cuts
  // the gaps between pickets, keeping a whole guard to twelve triangles.
  for(const side of [-1,1,2]) for(const cap of [0,1]){
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      p.push(x,y,cap,side);
      n.push(0,0,1);
    }
  }
  return indexTree(new THREE.Float32BufferAttribute(p,4),new THREE.Float32BufferAttribute(n,3));
}

// A tiled noise volume gives foliage stable detail as the camera turns.
// Mipmaps average away the small gaps when viewed from a distance.
export function foliageTexture() {
  const n=64, bytes=new Uint8Array(n**3);
  let seed=27;
  for(let i=0;i<bytes.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    bytes[i]=seed>>>24;
  }
  const texture=new THREE.Data3DTexture(bytes,n,n,n);
  texture.format=THREE.RedFormat;
  texture.wrapS=texture.wrapT=texture.wrapR=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

// Share geometry, partition only the instance attributes. Splitting by actual
// distance avoids drawing thousands of full crowns at the far edge of a tile.
export function treeBatch({p,q,species}, make, meshes, small) {
  const count=p.length/4;
  function batch() {
    return {aA:new THREE.InstancedBufferAttribute(new Float32Array(p.length),4),
            aB:new THREE.InstancedBufferAttribute(new Uint8Array(q.length),4), count:0};
  }
  const far=batch(), soft=batch(), mid=batch(), close=batch(), wood=batch();
  const draws=[
    [make('grove',meshes.far,{aA:far.aA,aB:far.aB},count),far],
    [make('bush',meshes.soft,{aA:soft.aA,aB:soft.aB},count),soft],
    [make('trunk',meshes.stick,{aA:soft.aA,aB:soft.aB},count),soft],
    // bare twigs, too fine to draw one by one, as a thin veil over the limbs
    ...[far,soft,wood].map(g=>[make('twigs',meshes.far,{aA:g.aA,aB:g.aB},count),g]),
    [make('tree',meshes.mid,{aA:mid.aA,aB:mid.aB},count),mid],
    [make('tree',meshes.close,{aA:close.aA,aB:close.aB},count),close],
    [make('trunk',meshes.wood,{aA:wood.aA,aB:wood.aB},count),wood],
    ...(meshes.leaves?[[make('spray',meshes.leaves,{aA:wood.aA,aB:wood.aB},count),wood,true],[make('trunk',meshes.twigs,{aA:wood.aA,aB:wood.aB},count),wood,true]]:[]),
    ...(meshes.pit?[[make('pit',meshes.pit,{aA:wood.aA,aB:wood.aB},count),wood]]:[])
  ];
  const groups=[far,soft,mid,close,wood];
  // The three close draws share a source table. Keep the original row on
  // the CPU so a picked instance can be identified after any change of LOD.
  const pickable=[mid,close,wood];
  if(species) for(const g of pickable) g.rows=new Uint16Array(count);
  for(const [mesh,g] of draws) if(mesh.kind==='tree'||mesh.kind==='trunk'||mesh.kind==='spray') {
    const slot=species?pickable.indexOf(g)+1:0;
    mesh.set.uPickTile=slot ? slot*16384+mesh.set.uPickTile : 0;
  }
  // The source order never changes. If all group memberships are unchanged,
  // every instance buffer is already correct, even after a camera move.
  const membership = new Uint8Array(count);
  let lastX=Infinity,lastY=Infinity,lastZ=Infinity, allFar=false;
  function append(group,i) {
    if(group.rows) group.rows[group.count]=i/4;
    const k=4*group.count++;
    for(let j=0;j<4;j++) {
      group.aA.array[k+j]=p[i+j];
      group.aB.array[k+j]=q[i+j];
    }
  }
  const nearRadius=small?185:300, closeRadius=small?46:78, softRadius=small?420:950, leafRadius=meshes.leaves?small?22:40:0;
  const see=(x,y,z,d,fraction)=>{
    const distant=d>softRadius+410;
    if(!(distant && allFar) && (Math.abs(x-lastX)+Math.abs(y-lastY)+Math.abs(z-lastZ)>7)) {
      allFar=distant; lastX=x; lastY=y; lastZ=z;
      let changed = false;
      for(let i=0;i<count;i++) {
        const j=i*4;
        const d2=(p[j]-x)**2+(p[j+1]-y)**2+(p[j+2]+p[j+3]*.6-z)**2;
        const level=distant || d2>softRadius**2 ? 1 : d2>nearRadius**2 ? 2 : d2>closeRadius**2 ? 3 : d2>leafRadius**2 ? 4 : 5;
        if(membership[i]!==level) { membership[i]=level; changed=true; }
      }
      if(changed) {
        for(const g of groups) g.count=0;
        // The nearest trees come first among the trunks, so their leaves and twigs use the same rows.
        for(let i=0;i<count;i++) if(membership[i]===5) append(wood,i*4);
        const leafy=wood.count;
        for(let i=0;i<count;i++) if(membership[i]<5) {
          append(groups[membership[i]-1],i*4);
          if(membership[i]>=3) append(wood,i*4);
        }
        for(const [mesh,g,nearest] of draws) {
          const shown=nearest?leafy:g.count;
          mesh.visible=shown>0;
          mesh.geometry.instanceCount=shown;
        }
        for(const g of groups) if(g.count) for(const a of [g.aA,g.aB]) {
          a.clearUpdateRanges(); a.addUpdateRange(0,g.count*4); a.needsUpdate=true;
        }
      }
    }
    for(const [mesh,g] of draws) if(g===far) mesh.geometry.instanceCount=Math.round(far.count*fraction);
  };
  see.lookup=(slot,id)=>{
    const g=pickable[slot-1];
    if(!g?.rows || id>=g.count) return null;
    const row=g.rows[id], i=4*row;
    return {species:species[row],source:q[i+1]&3,height:p[i+3],radius:q[i]*.1,diameter:q[i+2]};
  };
  return see;
}
