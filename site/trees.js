import * as THREE from './vendor/three.module.min.js';

// Two shared meshes for all nearby trees. Coordinates are in crown radii
// horizontally and fractions of tree height vertically. W stores branch girth.
export function canopy(detailed=false) {
  const leaves=[], normals=[], wood=[], bark=[];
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
  const ball=new THREE.IcosahedronGeometry(1,detailed?1:0).getAttribute('position');
  const bud=new THREE.IcosahedronGeometry(1,0).getAttribute('position');
  function cluster(center,r,depth) {
    if(detailed) {
      // Scatter smaller sprays over the main lobes. The spiral gives a
      // reproducible distribution without needing per-tree random buffers.
      for (let j=0;j<17;j++) {
        const a=2.39996*j+center.y*11, z=(j+.5)/8.5-1;
        const k=Math.sqrt(1-z*z), u=Math.cos(a)*k, v=Math.sin(a)*k;
        const radius=.22+.1*Math.sin(j*14.3+center.x*51);
        for(let i=0;i<bud.count;i++) {
          const x=bud.getX(i), y=bud.getY(i), w=bud.getZ(i);
          leaves.push(center.x+r*(u*.94+x*radius),center.y+r*(v*.94+y*radius),
            Math.min(1,center.z+depth*(z*.94+w*radius)));
          normals.push(x+.4*u,y+.4*v,w+.4*z);
        }
      }
    }
    for(let i=0;i<ball.count;i++) {
      const x=ball.getX(i), y=ball.getY(i), z=ball.getZ(i);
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
  return [{p:attr(leaves,3),n:attr(normals,3)}, {p:attr(wood,4),n:attr(bark,3)}];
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
  return {p:new THREE.Float32BufferAttribute(p,3),n:new THREE.Float32BufferAttribute(n,3)};
}
// and a plain three-sided trunk to stand it on
export function stick() {
  const p=[],n=[],v=(i,z,w)=>{const a=i*2.0944;p.push(.02,0,z,w);n.push(Math.cos(a),Math.sin(a),0);};
  for(let i=0;i<3;i++){v(i,-.02,1.1);v(i+1,-.02,1.1);v(i,.55,.5);v(i,.55,.5);v(i+1,-.02,1.1);v(i+1,.55,.5);}
  return {p:new THREE.Float32BufferAttribute(p,4),n:new THREE.Float32BufferAttribute(n,3)};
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
export function treeBatch({p,q}, make, meshes, small) {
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
    [make('trunk',meshes.wood,{aA:wood.aA,aB:wood.aB},count),wood]
  ];
  const groups=[far,soft,mid,close,wood];
  let lastX=Infinity,lastY=Infinity,lastZ=Infinity, allFar=false;
  function append(group,i) {
    const k=4*group.count++;
    for(let j=0;j<4;j++) {
      group.aA.array[k+j]=p[i+j];
      group.aB.array[k+j]=q[i+j];
    }
  }
  const nearRadius=small?185:300, closeRadius=small?46:78, softRadius=small?420:950;
  return (x,y,z,d,fraction)=>{
    const distant=d>softRadius+410;
    if(!(distant && allFar) && (Math.abs(x-lastX)+Math.abs(y-lastY)+Math.abs(z-lastZ)>7)) {
      allFar=distant; lastX=x; lastY=y; lastZ=z;
      for(const g of groups) g.count=0;
      for(let i=0;i<p.length;i+=4) {
        const distance2=(p[i]-x)**2+(p[i+1]-y)**2+(p[i+2]+p[i+3]*.6-z)**2;
        if(distant || distance2>softRadius**2) append(far,i);
        else if(distance2>nearRadius**2) append(soft,i);
        else {
          append(distance2>closeRadius**2 ? mid : close, i);
          append(wood,i);
        }
      }
      for(const [mesh,g] of draws) {
        mesh.visible=g.count>0;
        mesh.geometry.instanceCount=g.count;
        if(g.count) g.aA.needsUpdate=g.aB.needsUpdate=true;
      }
    }
    draws[0][0].geometry.instanceCount=Math.round(far.count*fraction);
  };
}
