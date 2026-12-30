// Riegelmann Boardwalk. This whole scene shares the map's projection,
// lighting and pedestrian depth order, including after a quarter turn.
const seaside=D.coast?shoreScene():null;
function shoreScene(){
  const ride=coneyRides(),tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
  const local=([x,y,z])=>[WW/2+D.offset+.990268*(x-23775)+.139173*(y-8910),270+.990268*(y-8910)-.139173*(x-23775),z];
  const wc=local(ride.axle).slice(0,2),cc=[476,367],shore=x=>{
    const i=Math.min(WW/2-1,Math.max(0,x/2|0));
    return D.coast[i]+(D.coast[i+1]-D.coast[i])*(x/2-i)
  };
  const spots={wheel:[...D.start,0],cyclone:[501,368,1],boardwalk:[327,232,0],beach:[338,shore(338)+7,2]};
  const navy='#242448',red='#ec353a',cream='#fff4cd',gold='#ffbb31',teal='#168894',metal='#435476',ice='#bce2ef';
  const colors=[red,'#167ddb',gold,teal,'#dc4580','#fc6b32'];
  const guide=MIDWAY.rideGuide.filter(r=>{
    const [x,y]=local([r.x,r.y]);return x>0&&x<WW&&y>0&&y<HH
  });
  let destination;
  function focusRide(){
    if(!destination)return;
    const r=destination,[x,y]=local([r.x,r.y]),[u,v]=T(x,y);
    st.follow=0;st.cx=u;st.cy=v-(st.top?0:r.ride.h*3.1);
    say(r.name,(r.ride.note||'Coney Island midway')+shut(),{guide:r,c0:[x,y]},true)
  }
  function jump(key,initial=false){
    destination=guide.find(r=>r.id===key);
    if(destination){
      const r=destination,[x,y]=local([r.x,r.y]),v=r.side?1:0;
      // Start on an open path near the ride so walking takes over naturally.
      find:for(let i=2;i<50;i++)for(let j=0;j<24;j++){
        const a=j*tau/24,X=x+i*sin(a),Y=y-i*cos(a);
        if(free(X,Y)&&!park.busy(X,Y)){spots[key]=[X,Y,v];break find}
      }
    }
    if(!Object.hasOwn(spots,key))key='wheel';
    const [x,y,v]=spots[key];
    cancelWalk();me.x=x;me.y=y;me.dir=(v+1)%4;st.follow=1;
    if(!initial||!Q.has('view'))st.view=v;
    if(!initial||!Q.has('zoom'))st.zoom=key==='cyclone'?1:key==='wheel'?(innerWidth>=810&&innerHeight>=850?2:1):innerWidth<690?1:2;
    if(destination&&(!initial||!Q.has('zoom'))){
      const {width:w,length:l,ride:r,side}=destination;
      st.zoom=Math.max(1,Math.min(3,Math.floor(Math.min(innerWidth/(8*(side?l:w)+68),Math.max(250,innerHeight-166)/(7*(side?w:l)+r.h*6.3+46)))))
    }
    if(initial)return;
    const p=new URLSearchParams(location.hash.slice(1));p.set('spot',key);
    for(const k of ['at','zoom','view'])p.delete(k);
    history.replaceState(null,'','#'+p);
    fitView();redo(true);say('');me.mark=st.t+1.6;focusRide()
  }
  function look(){
    const d=Math.hypot(me.x-wc[0],me.y-wc[1]);
    if(d<45)return Math.min(VH*.39,14+151*Math.min(1,(45-d)/24));
    if(Math.abs(me.x-cc[0])<49&&Math.abs(me.y-367)<85)return Math.min(206,VH*.32);
    return 14
  }
  const stroke=(g,[x,y],[u,v],w,c)=>{
    const n=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y)))||1;
    g.fillStyle=c;
    for(let i=0;i<=n;i++)g.fillRect(Math.round(x+(u-x)*i/n)-(w>>1),Math.round(y+(v-y)*i/n)-(w>>1),w,w)
  };
  const sign=(g,x,y,s,k,c)=>{
    const w=tw(s)*k;
    big(g,s,x-w/2+1,y+2,navy,k);big(g,s,x-w/2,y,c,k)
  };
  function ground(g,w,h){
    const box=(x,y,u,v,c)=>{
      const [a,b]=T(x,y),[A,B]=T(u,v);
      R(g,Math.round(Math.min(a,A)),Math.round(Math.min(b,B)),Math.round(Math.max(a,A))-Math.round(Math.min(a,A)),Math.round(Math.max(b,B))-Math.round(Math.min(b,B)),c)
    };
    const [ax,ay]=TI(left,above),[bx,by]=TI(left+w,above+h);
    const l=Math.max(0,Math.floor(Math.min(ax,bx))-2),r=Math.min(WW,Math.ceil(Math.max(ax,bx))+2);
    // Brick paving on the midway, an apron below the wheel and the
    // ground the trestles stand on. Keep mapped streets intact.
    if(Math.max(ay,by)>245&&Math.min(ay,by)<433){
      for(let y=246;y<415;y+=.75)for(let x=Math.max(294,l);x<Math.min(446,r);x+=1.5){
        const X=x+(Math.round(y/.75)%2)*.75;
        if(y<333&&gnd(X,y)===6&&gnd(X+1.44,y)===6)box(X,y,X+1.44,y+.68,pick(['#b29282','#be9f87','#c0a38e','#ae9284'],N2(X*4,y*4)))
      }
      const [x,y]=T(...wc);
      disc(g,x,y,147,'#a35749');disc(g,x,y,143,'#efd08e');disc(g,x,y,138,'#766f77');disc(g,x,y,132,'#ba9181');
      for(let j=0;j<32;j++){
        const a=j*tau/32;
        disc(g,x+140*cos(a),y+140*sin(a),2,navy)
      }
      fillP(g,[[447,300],[470,295],[507,433],[479,440]].map(p=>T(...p)),'#9b8879');
    }
    park.ground(g,(x0,y0,x1,y1)=>Math.max(ax,bx)>x0-9&&Math.min(ax,bx)<x1+9&&Math.max(ay,by)>y0-9&&Math.min(ay,by)<y1+9);
    if(Math.min(ay,by)>249)return;
    const winter=st.season==='winter';
    box(l,0,r,222,winter?'#e6dcc3':'#f3d392');
    for(let i=l*8;i<r*8;i++){
      const x=i/8,y=shore(x),d=y+sin(x*.66)*.45+sin(x*1.66)*.21;
      for(const [n,c] of [[4,'#e4ba83'],[1.8,'#cfa77e'],[0,'#83d6cf'],[-2,'#46b8c1'],[-5,'#299ab4'],[-11,'#247fa8'],[-22,'#206694'],[-39,'#205381']])
        box(x,0,x+.125,d+n+sin(x*.16+n)*Math.min(.18*Math.abs(n),1.2),c)
    }
    for(let i=l*60;i<r*60;i++){
      const x=i/60,y=N2(i,54)*220;
      if(y<shore(x)+3)continue;
      const [X,Y]=T(x,y);R(g,X,Y,1+(N2(i,75)*4|0),1,N2(i,22)<.35?'#d9b37f':'#ffebb4')
    }
    // Weathered herringbone planks with a parallel strip along each rail.
    box(l,221,r,246,'#75504b');
    const wood=['#c39270','#ce9d79','#dfb384','#dda97c','#bd8969','#d5a47d'];
    for(let n=0;n<6;n++)for(let i=l*2-10;i<r*2;i++){
      const x=i/2,y=221+n*4,u=x+(n%2?4:-4);
      stroke(g,T(x,y),T(u,y+4),3,pick(wood,N2(i,n)));
      if(i%4===0)stroke(g,T(x,y),T(u,y+4),1,'#a87864')
    }
    for(const y of [221,245])for(let j=0;j<5;j++)box(l,y+j*.2,r,y+j*.2+.14,wood[j]);
    for(let x=12;x<WW;x+=76){
      box(x,164,x+3,221,'#ad7c56');
      for(let y=164;y<221;y+=.4)box(x,y,x+3,y+.29,wood[2])
    }
  }
  function surf(g,cx,cy,t){
    const [a,b]=TI(cx,cy),[e,f]=TI(cx+VW,cy+VH);
    if(Math.min(b,f)>125)return;
    const l=Math.max(0,Math.min(a,e)-4|0),r=Math.min(WW,Math.max(a,e)+4|0);
    for(let x=l;x<r;x+=.25){
      const y=shore(x);
      for(let j=0;j<3;j++){
        const p=(t*.19+j/3+.04*sin(x*.27)+.015*sin(x*1.3))%1;
        const [u,v]=T(x,y+1-16*(1-p)**2+.44*sin(x*.75+t)+.12*sin(3*x-t));
        if(u<cx-6||v<cy-6||v>cy+VH+6||u>cx+VW+6||N2(x*8,j)>.95-Math.abs(p-.6))continue;
        R(g,u-cx,v-cy,3,p>.4?3:1,p>.88||p<.35?'#8fe2da':'#f4fff6')
      }
      for(let j=0;j<6;j++){
        const [u,v]=T(x,shore(x)*N2(x*8,j+12)-2);
        const q=sin(t*2.5+x*31+j*7);
        if(q>.25)R(g,u-cx+q*3,v-cy,q>.9?5:2,1,q>.96?'#fffac3':'#73c6d7')
      }
    }
  }
  const open=()=>st.day?ridesOpen(st.day):st.season!=='winter';
  function wheel(g,cx,cy,t,lit){
    const P=(x,y,d=0)=>{
      const [a,b,z]=local(ride.wheel(x,y,d)),[u,v]=T(a,b);
      return [Math.round(u)-cx,Math.round(v-(st.top?0:z*6.3))-cy]
    };
    const [x,y]=P(0,0);
    function beam(a,b,w,c,d=0){stroke(g,P(...a,d),P(...b,d),w,c)}
    function side(d){
      for(const s of [-1,1]){
        const a=P(s*10,-20,d),b=P(0,0,d);
        stroke(g,a,b,8,navy);stroke(g,a,b,5,metal);stroke(g,[a[0]-2,a[1]],b,2,ice);
        R(g,a[0]-9,a[1]-4,18,6,navy);R(g,a[0]-8,a[1]-4,16,3,cream)
      }
      beam([-6,-12],[6,-12],4,metal,d);beam([-4,-8],[4,-8],2,ice,d)
    }
    const front=st.view===0||st.view===1?-3.6:3.6;
    side(-front);
    const cabins=[];
    ride.rotor(t,(a,b,k)=>{
      if(st.top)return;
      beam(a,b,k?2:3,k?'#3674a0':metal);
      if(!k)beam(a,b,1,ice)
    },(a,b,k,i)=>cabins.push([a,b,k,i]));
    if(!st.top){
      for(const [r,w,c] of [[20.57,6,navy],[20.57,4,red],[19.1,2,gold],[9,3,metal],[8.6,1,ice],[3.5,4,red]]){
        let a=[r,0];for(let i=1;i<=88;i++){const b=[r*cos(i*tau/88),r*sin(i*tau/88)];beam(a,b,w,c);a=b}
      }
      for(let i=0;i<112;i++){
        const a=tau*(i/112+t/62),[X,Y]=P(20.55*cos(a),20.55*sin(a));
        const on=(i+Math.floor(t*7))%6<3;
        R(g,X-1,Y-1,2,2,on?'#ffffc8':'#ff8736');
        if(lit&&on)Lg.drawImage(glow(10,'#ffb85c'),X-10,Y-10)
      }
    }else beam([-21,0],[21,0],15,metal);
    cabins.sort((a,b)=>a[1]-b[1]);
    for(const [a,b,k,i] of cabins){
      const [X,Y]=P(a,b),c=[cream,red,'#237ee8'][k],U=X-10,V=Y-6;
      R(g,U,V,21,18,navy);R(g,U+1,V+1,19,15,c);
      if(!st.top){
        R(g,X-8,Y-3,17,8,'#24345d');
        for(let j=0;j<3;j++){
          const h=X-7+j*6;R(g,h,Y-2,4,4,'#65acce');
          if(open()&&(i+j)%4)R(g,h+1,Y,3,4,'#e3a075')
        }
        R(g,U+1,Y+6,19,2,tone(c,-.32));R(g,X-2,Y+6,4,2,cream)
      }
      R(g,U-1,V-1,23,3,navy);R(g,U,V-1,21,2,tone(c,.28))
    }
    side(front);
    if(!st.top){
      disc(g,x,y,24,navy);disc(g,x,y,21,red);disc(g,x,y,18,gold);
      for(const [j,s] of ['WONDER','WHEEL'].entries()){
        const v=y-19+20*j,w=tw(s)*3;
        R(g,x-w/2-5,v-3,w+10,21,navy);sign(g,x,v,s,3,'#ff5240');
        big(g,s,x-w/2-1,v-1,'#ffec93',3);
        if(lit){big(Lg,s,x-w/2-1,v-1,'#fff6cd',3);Lg.drawImage(glow(62,'#ff6830'),x-62,v-53)}
      }
    }
  }
  let rails=null;
  function coaster(g,cx,cy,t,lit){
    const P=p=>{
      const [x,y,z]=local(p),[X,Y]=T(x,y);
      return [Math.round(X),Math.round(Y-(st.top?0:z*6.5))]
    };
    const key=st.view+4*!!st.top;
    if(rails?.key!==key){
      const pts=ride.track.map(P),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
      const x=Math.min(...xs)-42,y=Math.min(...ys)-68;
      const [c,q]=cv(Math.max(...xs)-x+45,Math.max(...ys)-y+246);
      q.translate(-x,-y);
      const at=i=>pts[(i+pts.length)%pts.length];
      if(!st.top){
        let last;
        for(let i=0;i<pts.length;i+=4){
          const p=ride.track[i],a=at(i),b=P([p[0],p[1],0]);
          stroke(q,a,b,4,'#67586a');stroke(q,a,b,2,'#e2d8bd');
          if(last)for(let j=0;j<b[1]-a[1]-8;j+=28){
            const l=[b[0],b[1]-j],r=[last[0],last[1]-j];
            stroke(q,l,r,2,'#988785');
            stroke(q,l,[r[0],r[1]-26],2,'#eee5c9');stroke(q,r,[l[0],l[1]-26],1,'#a49290')
          }
          last=b
        }
      }
      // The tangents, guard rails and individual ties follow the hills.
      const order=pts.map((_,i)=>i).sort((i,j)=>ride.track[i][2]-ride.track[j][2]);
      for(const i of order){
        const a=at(i),b=at(i+1);
        stroke(q,a,b,12,navy);stroke(q,a,b,9,'#956552');
        if(!(i%2))stroke(q,[a[0],a[1]+4],[a[0],a[1]-4],2,cream)
      }
      for(let i=0;i<pts.length;i++){
        const a=at(i),b=at(i+1);
        for(const j of [-5,4])stroke(q,[a[0],a[1]+j],[b[0],b[1]+j],2,j===4?'#392f42':'#ffeac8');
        if(!st.top){stroke(q,[a[0],a[1]-11],[b[0],b[1]-11],2,'#f5ebdc');if(i%3===0)R(q,a[0],a[1]-11,1,7,metal)}
      }
      rails={key,c,x,y,pts}
    }
    g.drawImage(rails.c,rails.x-cx,rails.y-cy);
    const [x,y]=P([23914,9035,27]),a=x-cx,b=y-cy;
    if(!st.top){
      for(let i=-48;i<=48;i+=24)R(g,a+i,b-38,3,54,metal);
      R(g,a-64,b-46,128,34,navy);R(g,a-62,b-44,124,29,cream);
      sign(g,a,b-40,'CYCLONE',4,red);
      if(lit)big(Lg,'CYCLONE',a-tw('CYCLONE')*2,b-40,'#fff4d0',4)
    }
    for(let i=0;i<rails.pts.length;i+=5){
      const [X,Y]=rails.pts[i],u=X-cx,v=Y-cy-11;
      if(u<0||v<0||u>VW||v>VH)continue;
      R(g,u,v,2,2,gold);if(lit&&((i*.2+(open()?t:0)*6)|0)%4<2)Lg.drawImage(glow(11,'#fff8a8'),u-11,v-11)
    }
    ride.train(Math.max(0,t-3),(p,q,i)=>{
      const [a,b]=P(p),[c,d]=P(q),dx=c-a,dy=d-b;
      const m=Math.max(10,Math.hypot(dx,dy)),u=dx/m,v=dy/m;
      g.save();g.translate(Math.round((a+c)/2)-cx,Math.round((b+d)/2)-cy-(st.top?0:12));
      g.rotate(Math.atan2(v,u)+(u<0?Math.PI:0));
      const w=Math.max(7,m/2|0);
      R(g,-w,-5,w*2,16,navy);R(g,-w+1,-4,w*2-2,12,red);R(g,-w,2,w*2,2,gold);
      for(let j=0;j<4;j++){
        if(!open())break;
        const x=(j-1.5)*w/2|0;
        R(g,x-2,-11,6,9,navy);R(g,x-1,-10,4,4,j%2?'#ffd790':'#bb6c48');R(g,x-1,-6,4,4,colors[(j+i)%6]);
        if(!st.top&&j%2)R(g,x+3,-14,2,10,'#ffbd84')
      }
      g.restore()
    },!open())
  }
  const shut=()=>open()?'':' Closed for the season.';
  const crowds=Array.from({length:208},(_,i)=>who(25000+i));
  // Beachgoers in bright swimwear, without coats or bags
  const bathers=Array.from({length:60},(_,i)=>{const c=[red,'#167ddb',gold,teal,'#dc4580','#fc6b32'][i%6],w=who(26000+i);return Object.assign(w,{top:i%2?w.skin:c,leg:c,bag:0,skirt:0,coat:0,shoe:w.skin,stripe:0,hat:i%4?0:1})});
  // The list of rides needs this frame's own drawing calls.
  const parkTools={},park=parkScene({local,stroke,sign,open:()=>open(),shut:()=>shut(),drawAt:(...a)=>parkTools.drawAt(...a),stall:(...a)=>parkTools.stall(...a),walker:(...a)=>parkTools.walker(...a)});
  // No parked cars under a tent or inside the ropes course
  for(let i=parked.length;i--;)if(park.busy(parked[i].x,parked[i].y))parked.splice(i,1);
  { // and no traffic on a street end that a ride stands on
    const shutLane=l=>{for(let s=0;s<=l.l;s+=2){const p=at_(l,s);if(park.busy(p[0]+l.uy*l.o,p[1]-l.ux*l.o))return true}return false},off=new Set(lanes.filter(shutLane));
    for(let i=cars.length;i--;)if(off.has(cars[i].l))cars.splice(i,1);
    for(const l of lanes){l.next=l.next.filter(n=>!off.has(n));if(off.has(l)){l.cars.length=0;l.prev=l.prev||1}}
  }
  function draw(g,cx,cy,dyn,lit){
    const t=reduced.matches?4:st.t,h=st.min/60,summer=st.season==='summer',sunny=summer&&!st.wet&&h>8&&h<19.7;
    const drawAt=(x,y,w,H,f)=>{
      const [a,b]=T(x,y),u=Math.round(a)-cx,v=Math.round(b)-cy;
      if(u<-w||u>VW+w||v<-H||v>VH+H)return;
      const paint=()=>f(u,v);
      if(dyn)dyn.push({k:b,f:paint});else paint()
    };
    // Nobody walks through a wall, or over a booth's roof in the overhead view.
    const inside=(x,y)=>solid(x,y)||y>252&&park.busy(x,y);
    const walker=(x,y,i,dir,sit=false)=>(sit||!inside(x,y))&&drawAt(x,y,14,35,(a,b)=>{
      const L=sit?bathers:crowds,w=L[i%L.length],f=sit?0:(t*6+i)&3;
      const c=st.top?personT(w,aim(DX[dir],DY[dir]),f,!summer,sit?'sit':''):person(w,rel(dir),f,st.season==='winter',sit?'sit':'');
      R(g,a-6,b-2,13,3,'#59375755');g.drawImage(c,a-(c.width>>1),b-(st.top?c.height>>1:30))
    });
    surf(g,cx,cy,t);
    // Umbrellas, striped towels and a swim close to shore. Leave the
    // beach empty in the off-season, with walkers up on the boards.
    if(sunny)for(let i=0;i<WW*.75;i++){
      const x=3+N2(i,136)*(WW-6),y=shore(x),k=N2(i,88);
      if(k<.18){
        if(h<10||h>=18)continue;
        drawAt(x,y-3-8*N2(i,77),9,9,(a,b)=>{
          const v=b+Math.round(2*sin(t*3+i));
          R(g,a-6,v,14,1,ice);disc(g,a,v-2,3,i%2?'#a55838':'#efa06c');R(g,a-2,v-6,5,2,navy)
        });continue
      }
      if((x-10)%76<7)continue;
      const v=y+6+(204-y)*N2(i,83),c=colors[i%6];
      if(i%3)walker(x+2.4,v-1.2,i,3,true);
      drawAt(x,v,27,36,(a,b)=>{
        R(g,a-7,b,14,21,cream);for(let j=0;j<20;j+=4)R(g,a-7,b+j,14,2,c);
        if(k>.66)return;
        R(g,a-9,b-3,26,8,'#4f30414f');
        if(!st.top)R(g,a,b-20,2,21,navy);
        const m=st.top?b:b-20;
        for(let j=-10;j<9;j++){
          const r=Math.round(Math.sqrt(100-j*j)*1.6);
          R(g,a-r,m+j,2*r,1,j>5?tone(c,-.24):c);
          R(g,a-r*.64,m+j,Math.ceil(r*.28),1,cream);R(g,a+r*.36,m+j,Math.ceil(r*.28),1,cream)
        }
        R(g,a-1,m-12,3,4,navy)
      })
    }
    for(let x=35;x<WW;x+=108){
      if(!summer)continue;
      const y=shore(x)+20;
      drawAt(x,y,25,65,(a,b)=>{
        for(const j of [-1,1])stroke(g,[a+14*j,b],[a+9*j,b-27],3,cream);
        for(let k=0;k<6;k++)R(g,a-9,b-6*k,19,2,cream);
        R(g,a-14,b-34,29,12,red);txt(g,'GUARD',a-9,b-31,cream);R(g,a-11,b-58,2,24,metal);
        R(g,a-10,b-58,13,8,sunny?gold:red);
        if(sunny){R(g,a-4,b-45,9,11,red);disc(g,a,b-48,4,'#c87748');R(g,a-5,b-52,12,3,cream)}
      })
    }
    // Railings, paired globe lights, concessions and a strand of pennants.
    for(let x=1;x<WW;x+=3)if((x+64)%76>5)drawAt(x,222,30,15,(a,b)=>{
      const [u,v]=T(x+3,222);R(g,a-1,b-10,3,11,metal);
      for(const j of [4,10])stroke(g,[a,b-j],[u-cx,v-cy-j],2,j===10?cream:metal)
    });
    for(let x=6;x<WW;x+=22)drawAt(x,224,24,64,(a,b)=>{
      R(g,a-2,b-43,5,43,navy);R(g,a-4,b-7,9,7,metal);
      R(g,a-10,b-45,21,3,metal);
      for(const dx of [-9,9]){disc(g,a+dx,b-49,6,navy);disc(g,a+dx,b-49,5,cream)}
      if(lit)Lg.drawImage(glow(64,'#ffda7c'),a-64,b-109)
    });
    const stall=(x,y,s,i,tint,half)=>drawAt(x,y,120,95,(a,b)=>{
      const c=tint||colors[i%6],w=half?Math.max(half,tw(s)+4):Math.max(38,tw(s)+10);
      if(st.top){ // the striped roof from above, with its sign lying flat
        R(g,a-w+4,b-14,2*w,38,'#2a204060');R(g,a-w,b-20,2*w,38,navy);
        for(let j=-w+2;j<w-2;j+=8){const k=Math.min(8,w-2-j);R(g,a+j,b-18,k,34,(j+w)%16<8?cream:c);R(g,a+j,b-18,k,3,'#fff6'); }
        R(g,a-tw(s)-5,b-8,2*tw(s)+10,15,navy);sign(g,a,b-5,s,2,cream);
        if(lit)Lg.drawImage(glow(62,'#ffcc70'),a-62,b-62);
        return
      }
      R(g,a-w,b-47,2*w,48,navy);R(g,a-w+3,b-42,2*w-6,39,teal);
      R(g,a-w+7,b-33,2*w-14,20,'#382c49');
      for(let j=0;j<9;j++)R(g,a-w+10+j*6,b-21-(j%3)*2,4,8+(j%3)*2,j%3?gold:red);
      R(g,a-w+2,b-13,w*2-4,3,cream);
      R(g,a-w,b-66,2*w,22,navy);R(g,a-w+3,b-63,2*w-6,16,c);sign(g,a,b-61,s,2,cream);
      for(let j=-w;j<w;j+=8){R(g,a+j,b-45,8,11,(j+w)%16?cream:c);R(g,a+j,b-45,8,3,(j+w)%16?'#fff':tone(c,.34))}
      for(let j=-w+2;j<w;j+=5)R(g,a+j,b-66,2,2,(t*5+j|0)%3?gold:cream);
      if(lit)Lg.drawImage(glow(62,'#ffcc70'),a-62,b-104)
    });
    park.push(dyn&&((k,f)=>dyn.push({k,f})));
    parkTools.stall=stall;parkTools.drawAt=drawAt;parkTools.walker=walker;
    park.draw(g,cx,cy,t,lit,crowd()*(summer?1:.6));
    for(let i=0;i<112;i++){
      if(N2(i,74)>crowd()*(summer?1:.34))continue;
      const dir=i&1?0:2,walk=(N2(i,76)*WW+t*(1.15+N2(i,171)*.75))%WW;
      const x=dir?WW-walk:walk;
      walker(x,226+N2(i,23)*15,i,dir)
    }
    drawAt(...wc,205,364,()=>wheel(g,cx,cy,open()?t:0,lit));
    drawAt(...cc,685,835,()=>coaster(g,cx,cy,t,lit));
    for(let i=0;i<20;i++){
      const x=(N2(i,780)*WW+t*5)%WW,y=shore(x)+N2(i,765)*141;
      drawAt(x,y,18,90,(a,b)=>{
        const h=b-62+sin(i+t)*6;
        for(const j of [-1,1]){
          const m=[a+j*5,h-3];
          stroke(g,[a,h],m,2,cream);stroke(g,m,[a+j*10,h+sin(i+4*t)*4],2,cream);
          R(g,a+j*10,h+sin(i+4*t)*4,2,2,metal)
        }
      })
    }
  }
  function inspect(X,Y){
    const [x,y]=TI(X,Y),[a,b]=T(...wc);
    if(st.top?Math.hypot(x-wc[0],(y-wc[1]+.24*(x-wc[0]))*3)<22:Math.hypot((X-a)/(st.view%2?64:172),(Y-b+146)/148)<1)
      return say("Deno's Wonder Wheel","Sixteen of the 24 cars slide along curved tracks. The other eight stay on the rim."+shut(),{bin:3347224,h:43,c0:wc}),true;
    if((y>295&&y<443&&Math.abs(x-cc[0]-.24*(y-367))<14)||rails?.key===st.view+4*!!st.top&&rails.pts.some(([a,b])=>Math.abs(X-a)<10&&Math.abs(Y+6-b)<15))
      return say('The Cyclone','The first plunge is about 90 feet, according to the city’s landmark report.'+shut(),{bin:3326898,h:55,c0:cc}),true;
    if(y>250&&park.inspect(X,Y))return true;
    if(y<shore(x)-1.6)return say('Atlantic Ocean','Walk along the edge of the surf or head back up to the boardwalk.'),true;
    return false
  }
  return {draw,ground,look,jump,inspect,focusRide,guide}
}
