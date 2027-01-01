// © City of New York, NYC OTI 2024, CC BY 4.0. Near roofs only.
// https://gis.nyc.gov/tiles/ · Four requests at a time, and only after settling.
// Keep the preceding frame registered to the world until its replacement is ready.
import * as THREE from './vendor/three.module.min.js';
import { PJ } from './search.js';
const root='https://tiles.arcgis.com/tiles/yG5s3afENB5iO9fj/arcgis/rest/services/NYC_Orthos_2024/MapServer/tile/';
const ll = (x,y,n) => PJ(360*x/n-180, Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI);

// Project tile centres back through the viewer's own State Plane transform.
// Local derivatives include grid convergence (noticeable in outer Queens).
export function tileFrame(x,y,z) {
  const n=2**z;
  let i=.2945*n, j=.376*n;
  for(let k=0;k<3;k++) {
    const p=ll(i,j,n), a=ll(i+1,j,n), b=ll(i,j+1,n);
    const u=a.x-p.x,v=a.y-p.y,w=b.x-p.x,r=b.y-p.y,D=u*r-v*w;
    i+=((x-p.x)*r-(y-p.y)*w)/D;
    j+=((y-p.y)*u-(x-p.x)*v)/D;
  }
  i=Math.round(i); j=Math.round(j);
  const p=ll(i,j,n), a=ll(i+2,j,n), b=ll(i,j-2,n);
  const u=a.x-p.x,v=a.y-p.y,w=b.x-p.x,r=b.y-p.y,D=2*(u*r-v*w);
  return {i,j,z,key:[i,j,z].join('/'),x:p.x,y:p.y,basis:[r/D,-v/D,-w/D,u/D]};
}

export function rooftops(U,poke,checkbox) {
  const cache=new Map(), size=1024;
  let location, tex, drawn='', target='', task, pending, retry=0;
  function stop(){
    clearTimeout(pending); pending=null;
    task?.abort(); task=null; target='';
  }
  async function update(frame) {
    const ctrl=task=new AbortController(), {signal}=ctrl;
    const {i,j,z,key}=frame, sheet=document.createElement('canvas');
    sheet.width=sheet.height=size;
    const g=sheet.getContext('2d');
    let count=0, next=0;
    const cells=Array.from({length:16},(_,k)=>[k%4,Math.floor(k/4)])
      .sort(([x,y],[a,b])=>(x-1.5)**2+(y-1.5)**2-(a-1.5)**2-(b-1.5)**2);
    async function fill(){
      while(next<16 && !signal.aborted){
        const [a,b]=cells[next++], url=root+z+'/'+(j-2+b)+'/'+(i-2+a);
        let tile=cache.get(url);
        if(!tile){
          try {
            const r=await fetch(url,{signal,priority:'low',referrerPolicy:'no-referrer'});
            if(!r.ok) continue;
            tile=await createImageBitmap(await r.blob());
            if(signal.aborted || tile.width!==256){ tile.close(); continue; }
          } catch { continue; }
        }
        cache.delete(url); cache.set(url,tile);
        g.drawImage(tile,a*256,b*256); count++;
        if(cache.size>32){ const oldest=cache.keys().next().value; cache.get(oldest).close(); cache.delete(oldest); }
      }
    }
    await Promise.all(Array.from({length:4},fill));
    if(signal.aborted) return;
    task=null;
    if(count<16) { retry=performance.now()+45000; target=''; }
    if(!count) return;
    if(!tex) { tex=new THREE.CanvasTexture(sheet); tex.anisotropy=2; U.uRoofs.value=tex; }
    else { tex.image=sheet; tex.needsUpdate=true; }
    U.uRoofMap.value.set(...frame.basis);
    U.uAerial.value.set(frame.x-24000,frame.y-24000,1,checkbox.checked?1:0);
    drawn=count===16?key:'';
    if(count===16) retry=0;
    poke();
  }
  return (s,show) => {
    const active=show && checkbox.checked && !s.walk && s.d<=2100 && s.tilt>=9 && s.x>0 && s.x<48000 && s.y>0 && s.y<48000;
    U.uAerial.value.w=active && tex?1:0;
    if(!active){ if(target || task) stop(); return; }
    const z=s.d<445?18:s.d<975?17:16;
    if(!location || location.x!==s.x || location.y!==s.y || location.z!==z)
      location={x:s.x,y:s.y,z,f:tileFrame(s.x,s.y,z)};
    const f=location.f;
    if(f.key===target) return;
    stop();
    if(f.key===drawn || performance.now()<retry) return;
    target=f.key;
    pending=setTimeout(()=>update(f).catch(()=>{
      if(target===f.key){stop();retry=performance.now()+45000;}
    }),410);
  };
}
