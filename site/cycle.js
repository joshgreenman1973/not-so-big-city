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
export function bicycle(st,step,poke,save){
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
