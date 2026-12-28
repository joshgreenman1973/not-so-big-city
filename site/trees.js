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
// and a plain three-sided trunk to stand it on
export function stick() {
  const p=[],n=[],v=(i,z,w)=>{const a=i*2.0944;p.push(.02,0,z,w);n.push(Math.cos(a),Math.sin(a),0);};
  for(let i=0;i<3;i++){v(i,-.02,1.1);v(i+1,-.02,1.1);v(i,.55,.5);v(i,.55,.5);v(i+1,-.02,1.1);v(i+1,.55,.5);}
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
    [make('tree',meshes.mid,{aA:mid.aA,aB:mid.aB},count),mid],
    [make('tree',meshes.close,{aA:close.aA,aB:close.aB},count),close],
    [make('trunk',meshes.wood,{aA:wood.aA,aB:wood.aB},count),wood],
    ...(meshes.pit?[[make('pit',meshes.pit,{aA:wood.aA,aB:wood.aB},count),wood]]:[])
  ];
  const groups=[far,soft,mid,close,wood];
  // The three close draws share a source table. Keep the original row on
  // the CPU so a picked instance can be identified after any change of LOD.
  const pickable=[mid,close,wood];
  if(species) for(const g of pickable) g.rows=new Uint16Array(count);
  for(const [mesh,g] of draws) if(mesh.kind==='tree'||mesh.kind==='trunk') {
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
  const nearRadius=small?185:300, closeRadius=small?46:78, softRadius=small?420:950;
  const see=(x,y,z,d,fraction)=>{
    const distant=d>softRadius+410;
    if(!(distant && allFar) && (Math.abs(x-lastX)+Math.abs(y-lastY)+Math.abs(z-lastZ)>7)) {
      allFar=distant; lastX=x; lastY=y; lastZ=z;
      let changed = false;
      for(let i=0;i<count;i++) {
        const j=i*4;
        const d2=(p[j]-x)**2+(p[j+1]-y)**2+(p[j+2]+p[j+3]*.6-z)**2;
        const level=distant || d2>softRadius**2 ? 1 : d2>nearRadius**2 ? 2 : d2>closeRadius**2 ? 3 : 4;
        if(membership[i]!==level) { membership[i]=level; changed=true; }
      }
      if(changed) {
        for(const g of groups) g.count=0;
        for(let i=0;i<count;i++) {
          append(groups[membership[i]-1],i*4);
          if(membership[i]>=3) append(wood,i*4);
        }
        for(const [mesh,g] of draws) {
          mesh.visible=g.count>0;
          mesh.geometry.instanceCount=g.count;
        }
        for(const g of groups) if(g.count) for(const a of [g.aA,g.aB]) {
          a.clearUpdateRanges(); a.addUpdateRange(0,g.count*4); a.needsUpdate=true;
        }
      }
    }
    draws[0][0].geometry.instanceCount=Math.round(far.count*fraction);
  };
  see.lookup=(slot,id)=>{
    const g=pickable[slot-1];
    if(!g?.rows || id>=g.count) return null;
    const row=g.rows[id], i=4*row;
    return {species:species[row],source:q[i+1]&3,height:p[i+3],radius:q[i]*.1,diameter:q[i+2]};
  };
  return see;
}
