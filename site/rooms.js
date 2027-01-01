// Five small architectural studies, measured in metres. Built on demand.
// Only one lives on the GPU at a time. Use the map's GL context and pause
// its render loop while the visitor is indoors.
import * as T from './vendor/three.module.min.js';
import {figure} from './people.js';

const pi=Math.PI, tau=pi*2, sin=Math.sin, cos=Math.cos, sides=[-1,1];
const turns=6*tau;
const radius=a=>10.5+1.85*a/turns, rise=a=>.04+24.7*a/turns;
const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
function build(id,minute){
  const scene=new T.Scene(), groups=new Map(), owned=new Set();
  const keep=o=>{owned.add(o); return o};
  const cube=keep(new T.BoxGeometry()), tube=keep(new T.CylinderGeometry(1,1,1,24));
  const ball=keep(new T.SphereGeometry(1,16,12)), plane=keep(new T.PlaneGeometry());
  const lit=keep(new T.MeshLambertMaterial({side:T.DoubleSide}));
  const glow=keep(new T.MeshBasicMaterial({side:T.DoubleSide}));
  const temp=new T.Object3D(), tint=new T.Color();
  const put=(g,x,y,z,w,h,d,c,ry=0,rz=0,rx=0)=>{
    let mat=c?.isMaterial?c:typeof c==='string'?glow:lit;
    if(!groups.has(g)) groups.set(g,new Map());
    const batches=groups.get(g);
    if(!batches.has(mat)) batches.set(mat,[]);
    temp.position.set(x,y,z); temp.scale.set(w,h,d); temp.rotation.set(rx,ry,rz,'YXZ');
    temp.updateMatrix();
    batches.get(mat).push([temp.matrix.clone(),c?.isMaterial?0xffffff:c]);
  };
  const box=(...a)=>put(cube,...a);
  const cyl=(x,y,z,r,h,c,rx=0)=>put(tube,x,y,z,r,h,r,c,0,0,rx);
  const orb=(x,y,z,r,c)=>put(ball,x,y,z,r,r,r,c);
  const panel=(x,y,z,w,h,c,ry=0,rx=0)=>put(plane,x,y,z,w,h,1,c,ry,0,rx);
  const line=(a,b,r,c)=>{
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    temp.position.set(...a).addScaledVector(v,.5);
    temp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());
    box(...temp.position.toArray(),r,v.length(),r,c,temp.rotation.y,temp.rotation.z,temp.rotation.x);
  };
  // Seat the street figures at a desk or a booth. Bake one pose per
  // outfit and share it across the room, with no animation loop.
  const visitors=[];
  let clothes,model;
  function seated(x,z,s,look){
    const lean=library?.31+.04*look:.09+.03*look;
    if(!visitors[look]){
      model??=figure(2);
      clothes??=keep(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
      const g=visitors[look]=keep(new T.BufferGeometry().copy(model));
      const [shirt,skin,hair]=[[0x306471,0xdca582,0x38271e],[0x8a3943,0x90573e,0x211f20],
        [0x344466,0xf2ba93,0x97734e],[0xa26934,0xb17a58,0x332627],[0x404b3c,0xe3a67f,0xbcb4a8]][look];
      const palette=[shirt,0x273144,skin,hair,0x332b27,shirt,null,null,0xbebbc0];
      const {position:p,part}=g.attributes, colors=new Float32Array(p.count*3);
      const tone=i=>Math.floor(part.getX(i)/10);
      g.setIndex(Array.from(g.index.array).filter(i=>palette[tone(i)]!=null));
      for(let i=0;i<p.count;i++){
        const t=tone(i),limb=part.getX(i)%10;
        if(!palette[t])continue;
        tint.set(palette[t]).toArray(colors,i*3);
        const u=p.getX(i),v=p.getY(i),h=p.getZ(i);
        if(limb===1||limb===2){
          // Rotate the thigh toward the knee, with feet under the table.
          const bend=limit((h-.41)/.15,0,1);
          p.setXYZ(i,.39+u*(1-bend)-Math.max(0,h-.48),v,h*(1-bend)+(.625+u)*bend);
        }else if(limb){
          const d=Math.max(0,1.105-h),reach=library?.157:.06;
          const forward=reach+.12*lean+.055*(limb===3?1:0);
          const height=library?.98:.817;
          const a=limit(d/.08,0,1);
          p.setXYZ(i,forward+d+u*(1-a),v*(1-d*.33),height+Math.max(0,h-1.105)+u*a);
        }else{
          const tilt=limit((h-1.43)*9,0,1)*lean;
          const longHair=(look===1||look===2)&&t===3&&u<.023;
          p.setXYZ(i,u+lean*(h-.91),v,h-.22-tilt*(u+.08)-(longHair?Math.max(0,1.65-h)*1.46:0));
        }
      }
      g.deleteAttribute('part');
      g.setAttribute('color',new T.BufferAttribute(colors,3));
      g.computeVertexNormals();
    }
    const seat=library?0:.095;
    put(visitors[look],x,seat,z,1,1,1,clothes,s*pi/2,0,-pi/2);
    const eye=seat+1.394-lean*.224,front=z-s*(.147+.717*lean);
    for(const b of sides){
      box(x+b*.047,eye,front,.022,.007,.01,0x3b241b);
      box(x+b*.046,eye+.019,front+s*.002,.036,.007,.009,0x4d3129,0,.09*b);
    }
    box(x,eye-.061,front+s*.009,.047,.006,.01,0x81463b);
  }
  // Parametric vaults, ramp and skylight.
  function sheet(n,m,point,c) {
    const g=keep(new T.BufferGeometry()), pos=[],uv=[],index=[];
    for(let j=0;j<=m;j++) for(let i=0;i<=n;i++){
      const k=j*(n+1)+i;
      pos.push(...point(i/n,j/m)); uv.push(i/n,j/m);
      if(i<n && j<m) index.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setIndex(index);
    g.computeVertexNormals(); put(g,0,0,0,1,1,1,c);
  }
  let seed=5348;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function paint(w,h,draw,u=1,v=1,light=false){
    const a=document.createElement('canvas'); a.width=w; a.height=h;
    const p=a.getContext('2d'); draw(p,w,h);
    const map=keep(new T.CanvasTexture(a)); map.colorSpace=T.SRGBColorSpace;
    map.wrapT=map.wrapS=T.RepeatWrapping; map.repeat.set(u,v); map.anisotropy=4;
    const M=light?T.MeshLambertMaterial:T.MeshBasicMaterial;
    return keep(new M({map,side:T.DoubleSide,alphaTest:.45}));
  }
  function sign(txt,bg='#28211b',fg='#ffe6a1',face='bold 64px Georgia'){
    return paint(512,96,p=>{
      p.fillStyle=bg; p.fillRect(0,0,512,96); p.fillStyle=fg;
      p.font=face; p.textAlign='center'; p.fillText(txt,256,70,484);
    });
  }
  const gold=0xd9a555,brass=0x9c672f, oak=0x76391e, dark=0x3d2116,light='#fff5cc';
  const theatre=id==='lyceum',museum=id==='guggenheim', terminal=id==='grand-central', library=id==='library';
  scene.background=new T.Color(0xb7d6e7);
  scene.add(new T.HemisphereLight(theatre?0xffdeb6:0xfff8f0,museum?0xe5dad0:0xb99781,theatre?1.32:museum?1.54:1.8));
  const sun=new T.DirectionalLight(theatre?0xffc37b:0xfff2d8, theatre?1.36:museum?.92:1.68);
  sun.position.set(-7,12,5);scene.add(sun);
  function pool(x,y,z,c,power,range){
    const l=new T.PointLight(c,power,range,1.5);
    l.position.set(x,y,z); scene.add(l);
  }
  const shade=paint(128,128,p=>{
    const fade=p.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,'rgba(24,12,6,.72)');fade.addColorStop(.52,'rgba(28,15,6,.42)');
    fade.addColorStop(1,'rgba(31,19,7,0)');p.fillStyle=fade;p.fillRect(0,0,128,128);
  });
  shade.transparent=true;shade.depthWrite=false;shade.alphaTest=0;
  const shadow=(x,z,w,d)=>panel(x,.012,z,w,d,shade,0,-pi/2);
  function floor(w,d,a,b,size){
    const map=paint(512,512,p=>{
      for(let j=0;j<8;j++) for(let i=0;i<8;i++){
        p.fillStyle=(i+j)%2?a:b; p.fillRect(i*64,j*64,64,64);
        p.fillStyle='rgba(35,18,12,'+rand()*.08+')';p.fillRect(i*64,j*64,64,64);
        p.strokeStyle='#251d1940';p.strokeRect(i*64,j*64,64,64);
      }
      for(let i=0;i<16000;i++){
        p.fillStyle=rand()<.5?'#fff8f11c':'#23161510';p.fillRect(rand()*512,rand()*512,rand()*4,2);
      }
    },w/(8*size),d/(8*size),true);
    panel(0,0,0,w,d,map,0,-pi/2);
  }
  function clock(x,y,z,r,angle=0){
    const dial=paint(384,384,p=>{
      p.translate(192,192); p.fillStyle='#fff4c8'; p.beginPath();p.arc(0,0,188,0,tau);p.fill();
      p.fillStyle='#291a12'; p.font='bold 36px Georgia'; p.textAlign='center';
      for(let i=0;i<60;i++){
        p.fillRect(-2,-180,4,i%5?7:16); p.rotate(tau/60);
      }
      for(let i=1;i<=12;i++) p.fillText(String(i),137*sin(i*pi/6),12-137*cos(i*pi/6));
      for(const [n,h,w] of [[720,96,7],[60,133,4]]){
        p.save();p.rotate(tau*minute/n);p.fillRect(-w,-h,2*w,h+20);p.restore();
      }
    });
    panel(x,y,z,r*2,r*2,dial,angle);
  }
  function chandelier(x,y,z,top,r){
    cyl(x,(y+top)/2,z,.035,top-y,brass);
    for(let i=0;i<12;i++){
      const a=i*pi/6,X=x+r*sin(a),Z=z+r*cos(a);
      line([x,y-.45,z],[X,y,Z],.065,brass);
      if(i%3===0)line([x,y+1.5,z],[X,y,Z],.035,gold);
      cyl(X,y,Z,.13,.14,brass); orb(X,y+.18,Z,.135,light);
    }
    orb(x,y-.35,z,.29,light); orb(x,y-.68,z,.08,gold);
  }
  function arched(){
    return paint(384,768,(p,w,h)=>{
      p.arc(192,192,190,pi,tau);p.lineTo(w,h);p.lineTo(0,h); p.closePath();p.clip();
      const grad=p.createLinearGradient(0,0,0,h);
      grad.addColorStop(0,'#fffeea');grad.addColorStop(.62,'#fff9da');grad.addColorStop(1,'#9bafba');
      p.fillStyle=grad;p.fillRect(0,0,w,h);
      p.fillStyle='#453d32';
      for(let k=0;k<=16;k++) p.fillRect(24*k-1,0,k%4?2:7,h);
      for(let k=0;k<=20;k++) p.fillRect(0,38*k,w,k%5?3:12);
      p.strokeStyle='#715d41';p.lineWidth=16;p.stroke();
    });
  }
  let views, allowed, stage;
  const walls=(x,z,h,c)=>{
    for(const k of sides){
      box(k*(x+.4),h/2,0,.8,h,z*2+1,c);
      box(0,h/2,k*(z+.4),x*2,h,.8,c);
    }
  };

  if(terminal){
    const stone=0xe5c69a,trim=0xb99869, iron=0x2c2923,glass=arched();
    floor(38,84,'#dec7aa','#d8c2a7',1.18); walls(19,42,38,stone);
    const stars=paint(1536,2048,(p,w,h)=>{
      const g=p.createLinearGradient(0,0,w,0);
      for(const [v,c] of [[0,'#164548'],[.5,'#448e89'],[1,'#164548']])g.addColorStop(v,c);
      p.fillStyle=g;p.fillRect(0,0,w,h);
      p.fillStyle='#ffedae';
      for(let i=0;i<2100;i++)p.fillRect(rand()*w,rand()*h,2,2);
      p.strokeStyle='#dbb868';p.lineWidth=2.5;
      for(let i=0;i<28;i++){
        let x=rand()*w,y=rand()*h;
        p.beginPath();p.moveTo(x,y);
        for(let j=0;j<8;j++){
          x+=rand()*175-88;y+=rand()*170-85;p.lineTo(x,y);
          p.save();p.translate(x,y);p.rotate(pi/4);p.fillRect(-4,-4,9,9);p.restore();
        }p.stroke();
      }
      for(const k of sides){
        p.beginPath(); p.moveTo(w/2+520*k,0);
        p.bezierCurveTo(w/2-900*k,h*.36,w/2-900*k,h*.64,w/2+520*k,h);p.stroke();
      }
    });
    sheet(64,1,(u,v)=>[-19*cos(u*pi),21+16*sin(u*pi),84*v-42],stars);
    for(const k of sides){
      for(const x of [-11.6,0,11.6]){
        panel(x,17,41.85*k,10.4,19,glass,k>0?pi:0);
        for(const s of sides)box(x+s*5.5,14,k*41.45,.92,28,1.15,trim);
      }
      for(let j=-4;j<=4;j++){
        const z=j*9;
        panel(k*18.9,13.5,z,6.55,13,glass,-k*pi/2);
        for(const s of sides){
          const Z=z+s*3.83;
          box(k*18.48,10.45,Z,.97,20.9,1.06,stone);
          for(const y of [.65,5,6.45,20.45]) box(k*18.32,y,Z,1.35,1.02,1.3,trim);
        }
        panel(17.48*k,4.03,z,5.7,1,sign(k<0?'TRACK  '+(23+j):'VANDERBILT'),-k*pi/2);
        box(k*18,2.45,z,1,4.9,6.65,iron);
        for(let i=-2;i<3;i++)box(k*17.4,1.7,z+i*1.24,.15,3.4,.1,brass);
        chandelier(14.5*k,10.7,z,23,1.13);
      }
      for(const y of [5.2,6.5,20.75,21.4])box(k*18.35,y,0,2,.4,84,trim);
      for(let i=0;i<18;i++)box(0,.135*i+.065,k*(32+i*.41),23,.135*(i+1),.47,stone);
      for(const x of [-12,12])box(x,1.5,k*36,1,3,9,trim);
      box(0,5,k*40.5,36,5,2,iron);
      for(let i=-7;i<=7;i++)box(i*2.3,4.7,k*39.4,.2,5.6,.35,gold);
    }
    shadow(0,0,10.8,10.8);
    // Information booth and four opal faces.
    for(const [r,h,y,c] of [[3.5,.14,.07,iron],[2.85,1,.6,brass],[3.16,.16,1.17,iron],[2.61,1.85,2.14,0x305053],[3,.22,3.1,brass],[3.18,.16,3.26,iron],[2.86,.16,3.42,gold],[1.24,.23,3.61,brass],[.22,1.85,4.54,gold]])cyl(0,y,0,r,h,c);
    for(let j=0;j<24;j++){
      let a=j*pi/12;
      cyl(2.64*sin(a),2.02,2.64*cos(a),.075,2.1,gold);
      if(j%2===0)orb(2.75*sin(a),3.6,2.75*cos(a),.12,light);
      if(j%6===0){
        panel(2.78*sin(a),2.78,2.78*cos(a),2.1,.36,sign('INFORMATION'),a);
        put(tube,.78*sin(a),4.5,.78*cos(a),.791,.69,.791,brass,a,0,pi/2);
        put(tube,1.142*sin(a),4.5,1.142*cos(a),.836,.11,.836,gold,a,0,pi/2);
        put(tube,1.215*sin(a),4.5,1.215*cos(a),.764,.066,.764,dark,a,0,pi/2);
        clock(1.257*sin(a),4.5,1.257*cos(a),.744,a);
      }
    }
    orb(0,5.43,0,.16,gold);cyl(0,5.255,0,.37,.1,brass);
    pool(0,7,1,0xffe9bf,55,17);
    views=[['Main concourse',0,15,0,22],['Meet at the clock',-4.5,5,.74,19],['Celestial vault',6,0,-pi/2,68]];
    allowed=(x,z)=>Math.abs(x)<16.7 && Math.abs(z)<31 && Math.hypot(x,z)>3.7;
  } else if(library){
    const cream=0xf1d8b7,glass=arched();
    floor(24,90,'#c59b70','#c1986c',.7); walls(12,45,16,cream);
    const books=paint(1024,512,p=>{
      p.fillStyle='#2b1811'; p.fillRect(0,0,1024,512);
      for(let y=0;y<512;y+=64){
        for(let x=0;x<1024;){
          const w=5+rand()*16,h=36+rand()*22;
          p.fillStyle=['#78452b','#345056','#77402b','#993d2d','#a0875e','#272c34'][rand()*6|0];
          p.fillRect(x,y+59-h,w-1,h);p.fillStyle='#d3b06d';p.fillRect(x+1,y+51-h*.7,w-3,2); x+=w;
        }
        p.fillStyle='#955433';p.fillRect(0,y+59,1024,5);
      }
    });
    const mural=paint(512,960,(p,w,h)=>{
      p.fillStyle='#78a0b9';p.fillRect(0,0,w,h);
      for(let i=0;i<95;i++){
        const x=rand()*w,y=rand()*h;
        const g=p.createRadialGradient(x,y,2,x,y,140);
        g.addColorStop(0,'#fff0dba1');g.addColorStop(1,'#ffdfce00');
        p.fillStyle=g;p.fillRect(x-140,y-140,280,280);
      }
    });
    box(0,16.2,0,24,.4,90,oak);
    for(const z of [-30,0,30]){
      panel(0,15.96,z,12,23,mural,0,pi/2);
      for(let j=0;j<4;j++)for(const k of sides){
        box(k*(6+j*.24),15.84-j*.078,z,.25,.22,24+j*.48,j%2?gold:brass);
        box(0,15.84-j*.078,z+k*(11.5+j*.24),12+j*.48,.22,.25,j%2?gold:brass);
      }
      for(let i=-4;i<=4;i++)for(const k of sides){
        box(9.3*k,15.75,z+3.3*i,4.3,.4,3,brass);
        box(9.3*k,15.5,z+3.3*i,3.7,.17,2.46,oak);
        orb(9.3*k,15.38,z+3.3*i,.39,gold);
      }
    }
    for(const k of sides){
      for(const y of [3.4,6.3,14.75,15.35])box(k*11.37,y,0,1.48,.32,90,y>14?brass:dark);
      for(let j=-5;j<=5;j++){
        const z=j*8;
        panel(k*11.87,10.55,z,5.24,7.7,glass,-k*pi/2);
        chandelier(6*k,9,z,16,1.22);
        for(const y of [1.68,4.93])panel(k*11.6,y,z,8,3.32,books,-k*pi/2);
        for(let i=-4;i<4;i++){
          box(k*10.77,3.98,z+i,.09,.94,.08,brass);
          if(i%2===0)box(k*11.49,3.3,z+i,.32,6.6,.14,oak);
        }
        box(10.77*k,4.45,z,.12,.11,8,oak);
        box(11.53*k,10.4,z+4,.92,8.84,1,cream);
      }
      for(const x of [-8,0,8])panel(x,2.98,k*44.49,7.92,5.96,books,k>0?pi:0);
      box(0,2.48,k*44,4,4.96,.72,dark);
      for(let j=-9;j<=9;j++){
        const z=4.4*j;
        shadow(k*6,z,12,5.3);
        box(6*k,.865,z,7.6,.14,1.48,oak);box(6*k,.738,z,7.3,.13,1.28,dark);
        for(const s of sides)for(const b of sides)box(k*6+s*3.5,.363,z+b*.52,.17,.726,.17,oak);
        for(let i=0;i<6;i++){
          const x=k*(2.96+i*1.22);
          cyl(x,1.18,z,.03,.55,gold);cyl(x,.957,z,.14,.05,brass);
          box(x,1.43,z,.72,.13,.25,light); box(x,1.526,z,.76,.08,.28,brass);
          for(const s of sides){
            box(x,.49,z+s*1.08,.58,.09,.57,oak);
            box(x,.78,z+s*1.35,.57,.56,.075,oak);
            for(const b of sides)box(x+.24*b,.24,z+s*1.27,.06,.48,.06,dark);
            const reading=rand()<.105 || (j===3 && k===1 && i===0 && s===1);
            if(reading){
              const n=(i+2*j+k+3*s+25)%5;
              seated(x,z+s*1.08,s,n);
              if(n===2 || n===4){
                box(x,.945,z+s*.47,.36,.017,.261,0xb1afb0);
                box(x,1.056,z+s*.314,.36,.225,.012,0x606064,0,0,-s*.23);
                box(x,1.056,z+s*.324,.34,.205,.006,'#e6ebf6',0,0,-s*.23);
              }else{
                box(x,.948,z+s*.45,.417,.019,.284,0x632929);
                for(const b of sides){
                  box(x+b*.102,.97,z+s*.45,.191,.022,.269,0xf6e8ce,0,b*.055);
                  for(let l=-3;l<=3;l++)box(x+b*.102,.983,z+s*.45+l*.028,.144,.002,.003,0x93836d,0,b*.055);
                }
              }
            }else if(rand()<.28)box(x,.955,z+s*.46,.42,.034,.31,0xefe4cd,rand()*.23);
          }
        }
      }
    }
    views=[['Rose Main Reading Room',0,26,0,16],['Reading lamps',1.44,15.39,.86,6],['Painted ceiling',0,6,0,67]];
    allowed=(x,z)=>Math.abs(x)<10.22&&Math.abs(z)<43&&(Math.abs(x)<1.96||Math.abs(z)>41.3||Math.abs(z/4.4-Math.round(z/4.4))>.373);

  } else if(museum){
    floor(42,42,'#d0cbc2','#d4d0c9',2.4);
    const polar=(a,r,y)=>[sin(a)*r,y,cos(a)*r];
    const white=0xf9f4eb;
    sheet(120,1,(u,v)=>polar(tau*u,16.5+v*1.75,v*29),0xddd8ce);
    // Continuous six-turn rise. Soft underside, deep reveals, bright lip.
    const helix=(u,r,h)=>polar(turns*u,radius(u*turns)+r,rise(u*turns)+h);
    for(const [r1,y1,r2,y2,c] of [[0,-.34,4.8,-.46,0xcabfae],[0,-.34,0,1.15,white],[0,1.15,.21,1.15,0xffffff],[.21,1.15,.21,0,white],[.21,0,4.86,0,0xbeb6a5],[4.86,0,4.86,3.74,0xfbf7ec],[4.86,3.74,3.24,3.71,'#fff9e9']]){
      sheet(576,1,(u,v)=>helix(u,r1+v*(r2-r1),y1+v*(y2-y1)),c);
    }
    for(let i=0;i<84;i++){
      const a=i*tau/14, u=i/84;
      box(...helix(u,4.24,1.89),.23,4.1,2.2,white,a);
      // Abstract geometric canvases drawn specifically for this study.
      const q=(i+.5)/84;
      box(...helix(q,4.68,1.76),2.25,1.68,.08,0x583f32,a+pi/14);
      box(...helix(q,4.57,1.76),2.16,1.59,.12,0xffefd4,a+pi/14);
      const angle=a+pi/14;
      if(i%2)put(tube,...helix(q,4.47,1.91),.49,.04,.49,0xc44926,angle,0,pi/2);
      box(...helix(q,4.39,1.76),.44,1.16,.08,[0x154b78,0x24232c,0xb14b25][i%3],angle,rand()*2);
      box(...helix(q,4.33,1.6),1.28,.28,.025,0xd9a23d,angle,rand()-.5);
      box(...helix(q+.003,4.62,1.4),.26,.16,.08,0xe2daca,angle);
    }
    cyl(0,27,0,18.35,.5,white);
    // Shade the outer approach under the first slope.
    sheet(120,1,(u,v)=>polar(tau*u,15.7,.02+v*4),0xb3a899);
    const sky=(a,r)=>polar(a,r,26.56-2.93*(r/10.2)**2);
    sheet(144,16,(u,v)=>sky(tau*u,10.2*v), '#ecfaff');
    for(let j=0;j<36;j++)for(let i=0;i<12;i++){
      const a=j*tau/36,r=i*.85;
      line(sky(a,r),sky(a,r+.85),j%3?.068:.22,j%3?0x968d7f:white);
      if(i%3===0 && i)line(sky(a,r),sky(a+tau/36,r),.122,0x978e80);
    }
    sheet(144,1,(u,v)=>polar(tau*u,10.2+v*8,23.6+v*3.1),white);
    shadow(-3.1,-2.8,7,7);
    cyl(-3.1,.17,-2.8,2.22,.34,white);cyl(-3.1,.348,-2.8,1.96,.025,0x65919b);
    pool(0,16,0,0xfffdf7,74,26);
    views=[['The rotunda',0,8.35,0,29],['Skylight',0,.1,0,87],['Up the ramp',0,radius(tau)+1.65,pi/2+.06,4,tau]];
    allowed=(x,z)=>Math.hypot(x,z)<10.04&&Math.hypot(x+3.1,z+2.8)>2.52;
  } else if(theatre){
    const red=0x8a1b23, plaster=0xeecb91;
    floor(22,30,'#771f21','#72181b',.45);walls(11,15,16,0x843a29);
    box(0,16,0,22,.4,30,plaster);
    box(0,.5,-12.2,20,1,5.6,dark);
    // Stage machinery. Two velvet travelers gather into the wings. Behind
    // them the river, lamps, silhouette flats and ferry are separate pieces.
    flush(scene);
    const halves=[];
    for(const k of sides){
      const group=new T.Group();scene.add(group); halves.push(group);
      for(let i=0;i<39;i++){
        cyl(k*(i+.5)*.21,5.9,-11.46+.084*sin(i*2.7),.17,9.85,i%2?red:0x9b1b2e);
      }
      flush(group);
    }
    const backdrop=paint(1024,640,(p,w,h)=>{
      const sky=p.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#0d1234');sky.addColorStop(.43,'#403872');
      sky.addColorStop(.68,'#d56769');sky.addColorStop(.83,'#ffd38b');
      p.fillStyle=sky;p.fillRect(0,0,w,h);
      for(let i=0;i<330;i++){
        p.fillStyle=i%3?'#fff4bd99':'#b4ccff99';
        p.fillRect(rand()*w,rand()*h*.59,1+rand()*1.6,2);
      }
      const halo=p.createRadialGradient(662,211,52,662,211,175);
      halo.addColorStop(0,'#fff2b76e');halo.addColorStop(1,'#fff2b700');
      p.fillStyle=halo;p.fillRect(0,0,w,h);
      p.fillStyle='#fff1bd';p.beginPath();p.arc(662,211,52,0,tau);p.fill();
    });
    panel(0,6.42,-14.85,18,10.81,backdrop);
    for(const k of sides)box(k*8.61,5.7,-13.46,.5,9.6,3.05,0x191322);
    const cutout=(x,y,z,w,h,c)=>{
      box(x,y+h/2,z,w,h,.16,c);
      for(let i=0;i<Math.floor(w/.116);i++){
        for(let j=.12;j<h-.12;j+=.176){
          if(rand()>.42)continue;
          box(x-w*.5+.09+i*.116,y+j,z+.098,.054,.085,.02,rand()<.2?'#ffc467':'#ffe8a7');
        }
      }
    };
    for(let j=0;j<2;j++){
      for(let x=-8.7;x<8.8;){
        const w=.39+rand()*.79;
        cutout(x+w/2,2.28,-14.52+j*.61,w,(1.56-j*.63)+rand()*2.15,['#574471','#29284f'][j]);
        x+=w+.02;
      }
    }
    // An Art Deco tower with a stepped illuminated crown.
    for(const [w,y,h] of [[1.74,2.2,2.5],[1.4,4.7,.48],[1.2,5.18,1.75],[1,6.93,.4],[.69,7.33,.27]]){
      cutout(-1.64,y,-13.53,w,h,'#262040');
      for(const k of sides)box(-1.64+k*(w/2-.054),y+h/2,-13.425,.043,h,.014,'#ffbb76');
    }
    cyl(-1.64,7.81,-13.56,.172,.44,'#ffe5ad');
    cyl(-1.64,8.34,-13.56,.042,.88,'#ffd69c'); orb(-1.64,8.79,-13.56,.054,'#ff542d');
    for(const k of sides){
      cutout(k*5.27,2.28,-13.51,.96,3.66,'#171c39');
      for(let j=0;j<4;j++)box(k*5.27,6.02+j*.16,-13.51,.78-j*.17,.176,.18,j%2?'#312552':'#ffbb69');
    }
    box(0,1.67,-13.25,17.4,1.42,.06,'#17244b');
    for(let i=0;i<400;i++){
      const y=1.1+rand()*1.22,x=(rand()-.5)*17;
      box(x,y,-13.2,.04+rand()*.36,.012+rand()*.018,.02,Math.abs(x-2.38)<rand()*1.36?'#ffad61':'#38476e');
    }
    // Suspension bridge with two lancet openings in each pier.
    for(const k of sides){
      const x=3.75*k;
      for(const dx of [-.52,0,.52])box(x+dx,3.28,-12.9,.152,2.65,.18,'#131730');
      for(const s of sides)for(const d of sides)
        line([x+s*.26+d*.22,4.05,-12.9],[x+s*.26,4.32,-12.9],.103,'#131730');
      box(x,4.48,-12.9,1.24,.34,.18,'#131730');
      box(x,2.6,-12.9,1.4,1.35,.18,'#101429');
      for(const dx of [-.54,.54])orb(x+dx,4.7,-12.9,.046,light);
    }
    for(let i=-45;i<=45;i++){
      const x=i*.182, y=3.32+1.29*Math.pow(Math.max(0,1-Math.abs(Math.abs(x)-3.75)/3.75),2);
      box(x,3.1+(y-3.1)*.5,-12.78,.026,y-3.1,.035,'#1c1932');
      orb(x,y,-12.76,.037,light);
    }
    box(0,3.1,-12.85,17,.165,.39,'#171a34');
    box(0,3.19,-12.71,17,.032,.06,light);
    flush(scene);
    const ferry=new T.Group();scene.add(ferry);
    box(0,0,0,2.05,.21,.41,'#f47d2b');
    box(0,.227,0,1.71,.26,.32,'#ff932e');
    box(0,.402,0,1.49,.09,.29,'#ffe0aa');
    for(let i=-5;i<=5;i++)box(i*.144,.24,.168,.097,.135,.02,'#ffeacc');
    for(const k of sides){
      box(k*.53,.535,0,.35,.17,.21,'#ffe9ab');
      box(k*.53,.53,.119,.23,.082,.02,'#233052');
      cyl(k*.27,.601,0,.072,.31,'#1c2347');
    }
    box(0,.687,0,.024,.63,.024,light);orb(0,1.01,0,.031,light);
    for(let i=0;i<12;i++)box(-1-rand(),-.096-rand()*.087,rand()*.11,rand()*.38,.024,.024,'#c2e5ef');
    flush(ferry);
    // River ferry crosses the stage once. With reduced motion it is docked.
    let progress=0,elapsed=0;
    stage={
      open:false,
      advance(dt,still){
        const target=stage.open?1:0;
        const move=progress!==target || stage.open && elapsed<19;
        if(!move)return false;
        progress=still?target:limit(progress+(target?dt:-dt)*.55,0,1);
        const p=progress*progress*(3-2*progress);
        halves.forEach((g,i)=>{
          g.position.x=(i?1:-1)*p*6.85;
          g.scale.x=1-.82*p;
        });
        if(stage.open)elapsed=still?19:Math.min(19,elapsed+dt);
        else if(!progress)elapsed=0;
        ferry.position.set(still?-1.65:-8+elapsed*.94,1.72+.033*sin(elapsed*2.86),-12.04);
        ferry.rotation.z=.018*sin(elapsed*2.51);
        return true;
      }
    };
    ferry.position.set(-8,1.72,-12.04);
    for(let i=-38;i<=38;i++){
      const x=i*.21;
      orb(x,10.15-.63*cos(x*1.23),-11,.66,0x781320);
      orb(x,9.55-.63*cos(x*1.23),-10.76,.102,gold);
      if(i%3===0)orb(x,1.03,-9.58,.077,light);
    }
    for(let i=0;i<5;i++) {
      for(const k of sides)box(k*(7.51+i*.31),6,-10.65,.34,12,.69,i%2?gold:plaster);
      box(0,10.52+.3*i,-10.65,15.2+i*.62,.33,.7,i%2?gold:plaster);
    }
    for(let i=-16;i<=16;i++)orb(i*.51,11.65+.76*cos(i*.099),-10.25,.25,gold);
    for(const k of sides){
      for(const z of [-7,-2,3,8,13]) {
        box(k*10.48,7.36,z,1.34,14.71,.6,plaster);
        for(const y of [2.8,6.55,10.3]){
          box(k*10.79,y+1.7,z+2.5,.53,3.4,4.35,0x34121a);
          box(k*9.48,y,z+2.47,3.02,1.1,4.82,plaster);
          for(const b of sides)box(k*9.45,y+b*.52,z+2.47,3.16,.119,4.93,gold);
          for(let j=-3;j<=3;j++)orb(k*7.96,y,z+2.47+.64*j,.192,brass);
          orb(k*9.6,y+1.32,z,.198,light);
        }
      }
      for(let j=0;j<17;j++){
        const z=j*1.2-6.9;
        shadow(k*4.12,z,10,2.85);
        for(let i=0;i<9;i++){
          const x=k*(1.47+i*.704),Z=z-.008*x*x;
          box(x,.26,Z,.52,.52,.5,dark);
          box(x,.51,Z,.65,.15,.62,red);
          box(x,.783,Z+.31,.66,.69,.17,red);
          orb(x,1.077,Z+.31,.241,red);
          box(x+k*.333,.625,Z,.065,.12,.64,brass);
        }
      }
      pool(5*k,3,-9,0xffbd79,34,10);
      chandelier(k*4.8,10,1,16,1.58);
    }
    for(const y of [4.5,8.75]){
      box(0,y,11,22,.55,8,plaster);
      for(let i=-29;i<=29;i++){
        const z=5.85-.013*i*i/5;
        box(i*.355,y+.43,z,.4,1.38,4.85,plaster);
        orb(i*.355,y+.61,z-2.44,.155,gold);
        box(i*.355,y+1.2,z,.4,.18,4.95,brass);
      }
    }
    views=[['Lyceum Theatre',0,3,0,14],['Orchestra',-5.8,-8.44,2.4,19],['The balconies',0,-8.42,pi,21]];
    allowed=(x,z)=>Math.abs(x)<7.44&&z>-9&&z<14&&(Math.abs(x)<.96||z<-8);
  } else {
    // A composite of New York diners. Daylight and a row of walk-ups outside.
    const red=0xbf3532,chrome=0xbac8c6, jade=0x39736e,wall=0xffdfb1;
    floor(8,21,'#eee9d4','#313338',.395);
    box(0,3.64,0,8,.2,21,wall);box(4,1.75,0,.2,3.55,21,wall);
    for(const k of sides)box(0,1.75,k*10.5,8,3.55,.2,jade);
    box(-4,.5,0,.21,1,21,jade);box(-4,3.24,0,.21,.61,21,jade);
    for(let i=-5;i<=5;i++)box(-4,1.9,i*2,.19,2,.12,chrome);
    for(let i=-8;i<=8;i++){
      box(-19,4,i*6,4,18,5.99,[0x8e4632,0xb3794e,0xc2a585][Math.abs(i)%3]);
      for(let j=0;j<4;j++)for(const k of [-2,0,2]){
        box(-16.96,1.66+j*3.25,i*6+k,.12,2,1.12,0x44525e);box(-16.91,.58+j*3.25,i*6+k,.29,.16,1.38,wall);
      }
      box(-16.1,3.05,i*6,2,.21,5.96,i%2?jade:red);
    }
    box(-10,-.22,0,15,.19,55,0x857a6b);
    for(const k of [-1,1]){
      box(0,3.39,k*10.28,7.97,.09,.11,chrome);
      panel(0,2.2,k*10.36,4.52,.81,sign('OPEN  24  HOURS','#8c2529','#fffcd5'),k>0?pi:0);
    }
    box(1.96,.54,0,.9,1.07,17,jade);box(1.98,1.1,0,1.29,.1,17.2,chrome);
    box(1.98,1.17,0,1.28,.05,17.2,wall);
    box(3.58,.61,0,.66,1.21,20,chrome);
    // An order up at the counter, with a blue Greek-key takeout cup.
    const blue=0x275179, cream=0xfff6e1, top=1.195;
    const coffee=paint(768,384,p=>{
      p.fillStyle='#205392';p.fillRect(0,0,768,384);
      p.strokeStyle=p.fillStyle='#fff3d7';p.lineWidth=7;
      for(const y of [19,322]){
        for(let i=0;i<16;i++){
          const x=48*i;
          p.beginPath();p.moveTo(x,y);p.lineTo(x+39,y);p.lineTo(x+39,y+31);
          p.lineTo(x+16,y+31);p.lineTo(x+16,y+15);p.lineTo(x+25,y+15);p.stroke();
        }
        p.fillRect(0,y+44,768,6);
      }
      p.font='bold 51px Georgia';p.textAlign='center';
      for(const x of [0,384,768]){
        p.fillText('HOT',x,166);p.fillText('COFFEE',x,228);
        p.fillStyle='#ffc554';p.fillText('•   •   •',x,287);p.fillStyle='#fff3d7';
      }
    },1,1,true);
    const cup=keep(new T.CylinderGeometry(.054,.041,.14,32,1,true));
    for(const [x,z] of [[1.57,1.08],[1.61,-3.1],[1.84,4.91]]){
      put(cup,x,top+.07,z,1,1,1,coffee,pi/2);
      cyl(x,top+.14,z,.057,.008,cream);
      cyl(x,top+.145,z,.05,.004,0x371b10);
    }
    const px=1.59,pz=1.39;
    cyl(px,top+.015,pz,.182,.027,cream);
    cyl(px,top+.03,pz,.17,.004,blue);cyl(px,top+.033,pz,.165,.004,cream);
    for(const s of sides){
      const z=pz+s*.058;
      put(ball,px-.045,top+.043,z,.083,.013,.069,cream);
      put(ball,px-.051,top+.054,z,.037,.022,.037,0xffae16);
      box(px+.062,top+.05,z,.106,.026,.103,0x9e5623,.2*s);
      box(px+.062,top+.065,z,.095,.005,.09,0xe4a858,.2*s);
    }
    box(px,top+.005,pz+.25,.248,.009,.099,cream,.06);
    box(px-.018,top+.013,pz+.25,.154,.006,.014,chrome);
    for(let i=-2;i<2;i++)box(px+.079,top+.013,pz+.25+i*.007,.049,.006,.004,chrome);
    // Twin warming plates and coffee pots behind the counter.
    for(const z of [1.38,-4.8]){
      box(3.693,1.537,z,.32,.651,.93,chrome);
      box(3.535,1.831,z,.634,.225,.95,0x3b3734);
      box(3.21,1.84,z,.022,.14,.881,chrome);
      for(const s of sides){
        const Z=z+s*.21;
        box(3.194,1.844,Z,.021,.044,.092,'#a0271b');
        cyl(3.38,1.24,Z,.161,.063,dark);
        put(ball,3.38,1.399,Z,.148,.143,.148,0x38221c);
        cyl(3.38,1.498,Z,.126,.041,s===1?0xe78332:0x292a2a);
        cyl(3.38,1.538,Z,.091,.043,chrome);
        box(3.38,1.45,Z+s*.16,.043,.183,.049,0x373434);
        box(3.38,1.52,Z+s*.13,.046,.04,.092,0x373434);
      }
    }
    for(const z of [-2.2,3.5,6.4])for(let i=0;i<9;i++)
      cyl(3.58,1.24+.033*i,z,.186,.028,cream);

    for(let j=-4;j<=4;j++){
      const z=j*2.1;
      shadow(-3.1,z,3.7,4.3);shadow(1.97,z,2.8,5.4);
      box(-3.04,.795,z,1.84,.102,.87,chrome);box(-3.04,.851,z,1.83,.04,.86,wall);
      cyl(-3,.39,z,.106,.78,chrome);
      for(const k of sides){
        box(-3.04,.32,z+k*.744,1.83,.62,.52,red);
        box(-3.04,.855,z+k*.962,1.83,.68,.152,red);
        box(-3.04,1.16,z+k*.962,1.84,.037,.172,wall);
        if((j===2||j===-2) || (k===1 && j===-4) || (k===-1 && j===0)){
          const x=-2.55, Z=z+k*.222;
          seated(x,z+k*.744,k,(j+5+(k>0?1:0))%5);
          // Blue-rimmed china, short stack, pat of butter and black coffee.
          cyl(x,.891,Z,.154,.028,0x275179);cyl(x,.908,Z,.144,.015,0xfff8ed);
          for(let t=0;t<3;t++)cyl(x+t*.005,.926+t*.023,Z,.107-.004*t,.023,t%2?0xe3a04f:0xb96b2f);
          box(x,.996,Z,.046,.014,.043,0xffe992,.23);
          cyl(x+.244,.884,Z,.088,.018,wall);
          cyl(x+.244,.949,Z,.054,.119,wall);cyl(x+.244,1.009,Z,.045,.004,dark);
          box(x+.308,.96,Z,.036,.055,.02,wall);
        }
      }
      for(const x of [-2.86,1.96]){
        const y=x<0?.87:1.2;
        box(x,y+.102,z,.165,.21,.13,chrome);
        box(x-.081,y+.109,z,.018,.08,.105,0xfff9ed);
        cyl(x-.16,y+.105,z,.037,.21,red);cyl(x-.16,y+.23,z,.019,.052,wall);
        cyl(x-.27,y+.094,z,.035,.19,0xe9b633);
        cyl(x-.42,y+.055,z+.135,.051,.11,0xfff8e8); cyl(x-.42,y+.111,z+.135,.042,.008,dark);
        cyl(x,2.985,z,.014,1.05,dark);orb(x,2.46,z,.213,light);cyl(x,2.58,z,.26,.125,jade);
      }
      for(const s of sides){
        const Z=z+s*.52;
        shadow(.94,Z,1.32,1.33);
        cyl(.94,.365,Z,.074,.73,chrome);cyl(.94,.04,Z,.247,.08,chrome);
        cyl(.94,.726,Z,.272,.085,chrome);cyl(.94,.818,Z,.266,.12,red);
      }
      if(j)panel(3.87,2.29,z,2.04,.397,sign(['EGGS  •  TOAST','SOUP OF THE DAY','COFFEE','HOT CAKES'][Math.abs(j)-1]),-pi/2);
    }
    clock(3.83,2.3,0,.48,-pi/2);
    pool(-1.65,2.5,0,0xffefd3,4,8);
    views=[['The lunch counter',-.46,7.98,.06,1],['Coffee break',.46,1.06,1.79,-12],['Window booths',-.42,-6.52,-2.62,0]];
    allowed=(x,z)=>x> -1.86&&x<.48&&Math.abs(z)<10;
  }
  function flush(target){
    for(const [g,batches] of groups) for(const [mat,list] of batches){
      const mesh=keep(new T.InstancedMesh(g,mat,list.length));
      list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m); mesh.setColorAt(i,tint.set(c))});
      target.add(mesh);
    }
    groups.clear();
  }
  flush(scene);
  return {views,allowed,scene,stage,dispose:()=>{for(const o of owned)o.dispose()}};
}

// The named viewpoints always land in a clear aisle. Drag with one finger
// while holding a direction with the other. No idle draws or timer loops.
export function createRooms(R,dialog,draw,resume) {
  const $=id=>dialog.querySelector('#'+id);
  const camera=new T.PerspectiveCamera(67,1,.045,130);
  const view=$('roomView'),picker=$('venue'),pressed=new Set();
  const curtain=$('curtain'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let stageTime=0;
  let room,index,x,z,yaw,pitch,ramp,drag,hold,last=0,dirty=true,minute;
  addEventListener("resize",()=>{dirty=true});
  const setLink=id=>{
    const u=new URL(location.href);
    if(id)u.searchParams.set('inside',id);else u.searchParams.delete('inside');
    if(id && index>0)u.searchParams.set('roomView',index+1);
    else u.searchParams.delete('roomView');
    history.replaceState(history.state,'',u);
  };
  const stop=()=>{drag=hold=null;pressed.clear()};
  function jump(i){
    index=i;stop();
    let label;
    [label,x,z,yaw,pitch,ramp]=room.views[index]; pitch*=pi/180;
    $('roomLabel').textContent=label;
    dirty=true;
  }
  function change(start=0){
    const next=build(picker.value,minute);
    room?.dispose();room=next;
    jump(start); setLink(picker.value);
    curtain.hidden=!room.stage;
    curtain.textContent='Open curtain';
    curtain.setAttribute('aria-pressed','false');
    stageTime=0;
  }
  picker.onchange=()=>{change();view.focus({preventScroll:true})};
  $('roomNext').onclick=()=>{
    jump((index+1)%room.views.length);
    setLink(picker.value);
  };
  curtain.onclick=()=>{
    if(!room?.stage)return;
    if(index!==0 || Math.abs(yaw)>.65 || z<-.5 || pitch<-.3 || pitch>.69)jump(0);
    setLink(picker.value);
    room.stage.open=!room.stage.open;
    curtain.textContent=room.stage.open?'Close curtain':'Open curtain';
    curtain.setAttribute('aria-pressed',room.stage.open);
    dirty=true;
  };
  $('roomExit').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    if(dialog.open)return;
    stop(); room?.dispose();room=null; setLink(null);resume();
  };
  addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{stop();dirty=true});
  view.onpointerdown=e=>{
    if(drag)return;
    view.setPointerCapture(e.pointerId);view.focus({preventScroll:true});
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
  };
  view.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const gain=2/Math.min(innerHeight,innerWidth);
    yaw=drag.yaw+(drag.x-e.clientX)*gain;
    pitch=limit(drag.pitch+(e.clientY-drag.y)*gain,-1.46,1.55);dirty=true;
  };
  view.onlostpointercapture=()=>{drag=null};
  dialog.onkeydown=e=>{
    if(e.target===picker||e.altKey||e.metaKey||e.ctrlKey)return;
    if(/^(Arrow(Up|Down|Right|Left)|Key[WASDQE]|PageUp|PageDown)$/.test(e.code)){
      pressed.add(e.code);e.preventDefault();e.stopPropagation();
    }
  };
  dialog.onkeyup=e=>pressed.delete(e.code);
  function travel(dx,dz){
    const u=dx*cos(yaw)+dz*sin(yaw), v=dx*sin(yaw)-dz*cos(yaw);
    if(ramp!=null){
      // Unwrap the angle so crossing due south doesn't drop a whole floor.
      const a=Math.atan2(x+u,z+v);
      const next=limit(a+tau*Math.round((ramp-a)/tau),.05,turns-.06);
      const r=limit(Math.hypot(x+u,z+v),radius(next)+.66,radius(next)+3.25);
      yaw-=next-ramp;
      if(drag)drag.yaw-=next-ramp;
      ramp=next; x=r*sin(next); z=r*cos(next);
    } else {
      if(room.allowed(x+u,z))x+=u;
      if(room.allowed(x,z+v))z+=v;
    }
    dirty=true;
  }
  for(const btn of dialog.querySelectorAll('[data-step]')){
    const dir=+btn.dataset.step;
    btn.onpointerdown=e=>{
      if(hold || e.button!==0)return;
      travel(0,dir*.12);
      btn.setPointerCapture(e.pointerId);
      hold={id:e.pointerId,dir};
    };
    btn.oncontextmenu=e=>e.preventDefault();
    btn.onlostpointercapture=e=>{if(e.pointerId===hold?.id)hold=null};
    btn.onclick=e=>{if(!e.detail)travel(0,dir*.32)};
  }
  return {
    open(id,time){
      const page=new URL(location.href);
      const i=page.searchParams.get('inside')===id?Number(page.searchParams.get('roomView')):0;
      minute=time;picker.value=id;change(i===2||i===3?i-1:0);
      dialog.showModal(); view.focus({preventScroll:true});
    },
    frame(t){
      const dt=limit((t-last)/1000,0,.08);last=t;
      const key=k=>Number(pressed.has(k));
      if(pressed.size||hold){
        yaw+=dt*1.58*(key('ArrowRight')-key('ArrowLeft')+key('KeyE')-key('KeyQ'));
        pitch=limit(pitch+dt*(key('PageUp')-key('PageDown')),-1.46,1.55);
        travel(2.5*dt*(key('KeyD')-key('KeyA')),dt*3*((hold?.dir||0)+key('ArrowUp')-key('ArrowDown')+key('KeyW')-key('KeyS')));
      }
      if(room.stage && t-stageTime>=1000/30){
        if(room.stage.advance(Math.min(.12,(t-stageTime)/1000),reduced.matches))dirty=true;
        stageTime=t;
      }
      const aspect=R.domElement.width/R.domElement.height;
      if(!dirty&&camera.aspect===aspect)return;
      camera.aspect=aspect;camera.fov=aspect<1?82:68;camera.updateProjectionMatrix();
      camera.position.set(x,1.62+(ramp==null?0:rise(ramp)),z);camera.rotation.set(pitch,-yaw,0,'YXZ');
      draw(room.scene,camera);
      dirty=false;
    }
  };
}
