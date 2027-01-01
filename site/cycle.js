// Start on the same offset from a mapped street as simulated riders. Prefer
// a dedicated lane, then a local street. Don't pull a visitor across a park.
export function bikeStart(paths,x,y,az,z,blocked){
  const rad=Math.PI/180, hx=Math.sin(az*rad),hy=Math.cos(az*rad);
  let best=null, score=Infinity;
  for(const road of paths){
    if(!road.bike || !road.kind || road.kind===3 || Math.hypot(road.x-x,road.y-y)>road.length+40) continue;
    const p=road.points;
    for(let j=3;j<p.length;j+=3){
      const dx=p[j]-p[j-3],dy=p[j+1]-p[j-2],L=Math.hypot(dx,dy);
      if(L<.5) continue;
      const u=dx/L,v=dy/L, t=Math.min(L,Math.max(0,(x-p[j-3])*u+(y-p[j-2])*v));
      const X=p[j-3]+t*u+v*road.side,Y=p[j-2]+t*v-u*road.side;
      const d=Math.hypot(X-x,Y-y), elevation=p[j-1]+(p[j+2]-p[j-1])*t/L;
      if(d>26 || Math.abs(elevation-z)>4) continue;
      const cost=d+4*(1-u*hx-v*hy)+(road.bike===2?0:10);
      if(cost>=score||blocked(X,Y)||blocked(X+u*2,Y+v*2)) continue;
      score=cost;
      best={x:X,y:Y,az:(360+Math.atan2(u,v)/rad)%360};
    }
  }
  return best;
}

// Speeds in metres/second. Let go to stop, including on focus loss. The
// same quarter-metre collision steps as Walk keep a low frame rate safe.
export function bicycle(st,step,poke,save,guide){
  const bike={speed:0,bank:0}, reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const bar=document.querySelector('#wh'), button=bar.querySelector('#bikeMode'), hold=bar.querySelector('#stride');
  const kb=bar.querySelector('.kb'),tc=bar.querySelector('.tc'),meter=bar.querySelector('#speed');
  const walk=[hold.textContent,hold.title,hold.getAttribute('aria-label'),kb.textContent,tc.innerHTML];
  bike.brake=()=>{ bike.speed=bike.bank=0; meter.textContent='0 mph'; };
  bike.set=on=>{
    st.bike=on; st.go=null;
    bike.brake();
    button.setAttribute('aria-pressed',on);
    button.title=on?'Get off the bike':'Ride a bike';
    button.textContent=on?'Walk':'Bike';
    bar.classList.toggle('cycling',on);
    hold.textContent=on?'Hold to ride':walk[0];
    hold.title=on?'Hold to pedal, slide sideways to steer':walk[1];
    hold.setAttribute('aria-label',on?hold.title:walk[2]);
    kb.textContent=on?'↑ Pedal · ← → Steer · ↓ Brake':walk[3];
    tc.innerHTML=on?'Slide to steer.<br>Release to stop.':walk[4];
  };
  bike.move=(dt,keys,holdTurn)=>{
    const key=(a,b)=>keys.has(a)||keys.has(b);
    const pedal=holdTurn!=null || key('ArrowUp','KeyW'),brake=key('ArrowDown','KeyS') || keys.has('Space');
    const turn=holdTurn ?? (Number(key('ArrowRight','KeyD')||keys.has('KeyE'))-Number(key('ArrowLeft','KeyA')||keys.has('KeyQ')));
    if(!pedal&&!turn&&!bike.speed&&!bike.bank) return;
    const want=!pedal||brake?0:key('ShiftLeft','ShiftRight')?8.2:5.3;
    bike.speed+=Math.max(-dt*(brake?15:10),Math.min(dt*3.9,want-bike.speed));
    if(turn)bike.manual=1;
    else if(bike.manual>0)bike.manual-=dt;
    else if(bike.speed>1 && pedal && guide){
      const err=guide(st.ex,st.ey,st.az*Math.PI/180);
      st.az+=Math.max(-dt*13,Math.min(dt*13,err*dt*165));
    }
    st.az=(st.az+turn*(78-3*bike.speed)*dt+360)%360;
    bike.bank+=((reduced.matches?0:turn*bike.speed*.010)-bike.bank)*Math.min(1,dt*8);
    if(Math.abs(bike.bank)<.0003) bike.bank=0;
    if(bike.speed){
      const a=st.az*Math.PI/180,x=st.ex,y=st.ey,d=dt*bike.speed;
      step(Math.sin(a)*d,Math.cos(a)*d);
      if(Math.hypot(st.ex-x,st.ey-y)<d*.45) bike.speed=0;
    } else if(turn) save();
    const mph=Math.round(bike.speed*2.23694)+' mph';
    if(meter.textContent!==mph) meter.textContent=mph;
    poke();
  };
  return bike;
}

// Share the actual painted lane centers with pedestrians and riders. Only
// index the nearby stretches, and use the elevation to reject overpasses.
export function bikeLanes(){
  const cells=new Map();
  const cell=(x,y)=>Math.floor(x/10)*65536+Math.floor(y/10);
  let px=Infinity,py=Infinity,loaded;
  function refresh(paths,x,y){
    if(loaded===paths&&Math.abs(x-px)<30&&Math.abs(y-py)<30)return false;
    loaded=paths;px=x;py=y;
    cells.clear();
    for(const r of paths){
      if(r.bike!==2||!r.kind||!r.lane||r.kind===3||Math.abs(r.side)<1.6)continue;
      if(Math.abs(r.x-x)>115+r.length||Math.abs(r.y-y)>115+r.length)continue;
      const p=r.points;
      for(let j=3;j<p.length;j+=3){
        const dx=p[j]-p[j-3],dy=p[j+1]-p[j-2],L=Math.hypot(dx,dy);
        if(L<.1)continue;
        const u=dx/L,v=dy/L,X=p[j-3]+v*r.side,Y=p[j-2]-u*r.side;
        const a={x:X,y:Y,z:p[j-1],slope:(p[j+2]-p[j-1])/L,u,v,L,out:Math.sign(r.side)};
        const x0=Math.floor((X+Math.min(0,dx)-3)/10),x1=Math.floor((X+Math.max(0,dx)+3)/10);
        const y0=Math.floor((Y+Math.min(0,dy)-3)/10),y1=Math.floor((Y+Math.max(0,dy)+3)/10);
        for(let i=x0;i<=x1;i++)for(let k=y0;k<=y1;k++){
          const q=i*65536+k;
          if(!cells.has(q))cells.set(q,[]);
          cells.get(q).push(a);
        }
      }
    }
    return true;
  }
  function nearest(x,y,z,dx,dy,ride){
    const list=cells.get(cell(x,y));
    if(!list)return;
    let best=Infinity,pick;
    for(const a of list){
      const along=(x-a.x)*a.u+(y-a.y)*a.v;
      if(along<-.2||along>a.L+.2||Math.abs(a.z+along*a.slope-z)>2.3)continue;
      const dot=a.u*dx+a.v*dy;
      if(ride?dot<.97:Math.abs(dot)<.81)continue;
      const d=(x-a.x)*a.v-(y-a.y)*a.u;
      if(Math.abs(d)>1.75||Math.abs(d)>=best)continue;
      best=Math.abs(d);pick=a;
    }
    return pick;
  }
  // Only redirect people walking along the lane. Keep crossings, waiting
  // areas, building footprints and the underlying crowd counts intact.
  function sidewalk(p,dx,dy,offset,blocked){
    if(p.g?.sig||p.wait)return;
    const a=nearest(p.x,p.y,p.z,dx,dy,false);
    if(!a)return;
    const side=a.out*((p.x-a.x)*a.v-(p.y-a.y)*a.u);
    const change=1.34+.84*(p.k??.5)-side;
    if(side< -1.03 || change<=0)return;
    const X=offset[0]+change*a.out*a.v,Y=offset[1]-change*a.out*a.u;
    if(!blocked(p.x+X,p.y+Y)){offset[0]=X;offset[1]=Y}
  }
  // Ease towards the center on gentle bends only if already riding in
  // the direction of the lane. Steering by hand always takes precedence.
  function heading(x,y,z,angle){
    const sin=Math.sin(angle),cos=Math.cos(angle),a=nearest(x,y,z,sin,cos,true);
    if(!a)return 0;
    const side=(x-a.x)*a.v-(y-a.y)*a.u;
    if(Math.abs(side)>1.0)return 0;
    return Math.atan2(a.u*cos-a.v*sin,a.u*sin+a.v*cos)-Math.atan(side/4.2);
  }
  return {refresh,sidewalk,heading};
}
