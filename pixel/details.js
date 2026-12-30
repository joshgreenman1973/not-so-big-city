// Small scenes in the same world coordinates as the buildings.
const el=(()=>{
  if(!D.station)return null;
  const [name,x,y,z,ground]=D.station,dx=x-D.grid[0],dy=y-D.grid[1];
  return {name,x:WW/2+(D.offset||0)+dx*Math.cos(ANG)+dy*Math.sin(ANG),
    y:HH/2+dy*Math.cos(ANG)-dx*Math.sin(ANG),z:z-ground}
})();
const EL=el&&{709:{l:['7'],c:['#ac45b0','#fff'],s:'82 ST',b:'82 ST-JACKSON HTS',name:'7 - 82 St-Jackson Hts',t:'82 St-Jackson Heights',x:'7 train · Roosevelt Avenue. Local trains stop on the two outside tracks.'},
  R04:{l:['N','W'],c:['#f8c830','#28202c'],s:'30 AV',b:'30 AV',name:'N, W - 30 Av',t:'30 Av',x:'N and W trains · 31st Street.'},
  414:{l:['4'],c:['#189050','#fff'],s:'161 ST',b:'161 ST-YANKEE STADIUM',name:'4 - 161 St-Yankee Stadium',t:'161 St-Yankee Stadium',x:'4 train · River Avenue. The B and D stop here too, underground.'}}[D.elevated];
const frames=new Map();
function sprite(k,w,h,draw){
  if(!frames.has(k)){
    const [c,g]=cv(w,h);draw(g);frames.set(k,c)
  }
  return frames.get(k)
}
function flagFrame(seed){
  const phase=reduced.matches?0:(st.t*8+seed|0)%10;
  return sprite('pride'+phase,24,48,g=>{
    R(g,2,2,4,46,INK);R(g,3,1,2,46,'#b3bcc4');R(g,3,1,2,3,'#ffdd78');
    const colors=['#ec3c3c','#fa8c32','#fdd849','#56b257','#3268c4','#8648aa'];
    for(let i=0;i<17;i++){
      const a=Math.sin(i*.47-phase*.628),y=4+Math.round(a*i*.11);
      R(g,5+i,y-1,1,14,INK);
      for(let j=0;j<6;j++)R(g,5+i,y+j*2,1,2,a<-.28?tone(colors[j],-.19):colors[j])
    }
  })
}
// Mercury and the clock on the south side of the terminal. Only the hands move.
function clockFace(g,B,cx,cy,lit){
  const x=Math.round((B.x0+B.x1)/2)-cx+1,y=B.y1-B.H-9-cy;
  if(x<-12||y<-12||x>VW+12||y>VH+12)return;
  const hand=(a,r)=>{for(let i=0;i<=r;i+=.5)R(g,x+Math.round(Math.sin(a)*i),y-Math.round(Math.cos(a)*i),1,1,INK)};
  disc(g,x,y,7,lit?'#ffdf91':'#fffcde');
  for(let j=0;j<12;j++)R(g,x+Math.round(6*Math.sin(j*Math.PI/6)),y+Math.round(6*Math.cos(j*Math.PI/6)),1,1,'#986734');
  hand(st.min*Math.PI/360,3.5);hand(st.min*Math.PI/30,5);
  if(lit){Lg.drawImage(glow(26,'#e8af68'),x-26,y-26);disc(Lg,x,y,7,'#ffe1a6')}
}
// A pair of kids shooting baskets on the actual Park Slope court.
const hoop=SL&&D.courts.find(c=>c[2]===0&&c[4]>38);
const players=[who(741,{kid:1,bag:0,top:'#e44b30'}),who(742,{kid:1,bag:0,top:'#3982e0'})];
function ball(g,cx,cy,over,dyn){
  if(!hoop||st.wet||st.min<480||st.min>1110)return;
  const [x,y]=hoop,t=st.t%7,side=t<3.5?1:-1,k=t%3.5;
  const a=Math.min(1,Math.max(0,(k-1.2)/1.15));
  const [u,v]=T(x-1.5*side,y+side*2.2);
  const [X,Y]=T(x,y+side*(hoop[4]*.2-1.25));
  const bx=Math.round(u+(X-u)*a)-cx,by=Math.round(v+(Y-v)*a)-cy;
  const z=k<1.2?3+8*Math.abs(Math.cos(k*5.24)):k<2.35?11+11*a+18*4*a*(1-a):Math.max(3,22-38*(k-2.35));
  for(let i=0;i<2;i++){
    const s=i?-1:1,[p,q]=T(x-s*1.5,y+s*2.2),d=s>0?1:3;
    if(over){
      const m=personT(players[i],aim(0,s),0,false);
      g.drawImage(m,Math.round(p-m.width/2)-cx,Math.round(q-m.height/2)-cy)
    }else{
      const m=person(players[i],rel(d),0,st.season==='winter','');
      dyn.push({c:m,x:Math.round(p)-12,y:Math.round(q)-30,k:q})
    }
  }
  if(k>3.12)return;
  const draw=()=>{
    const b=by-(over?0:Math.round(z));
    if(!over)R(g,bx-2,by,5,2,'#35254077');
    R(g,bx-2,b-3,5,7,INK);R(g,bx-3,b-2,7,5,INK);
    R(g,bx-2,b-2,5,5,'#ed702e');R(g,bx-2,b,5,1,'#913524');
    R(g,bx-1,b-2,1,5,'#993527');R(g,bx,b-2,1,1,'#ffd575')
  };
  if(over)draw();else dyn.push({k:Math.max(v,Y)+3,f:draw})
}
function elStairs(q){
  // An elevated entrance may be on the map even when its platform isn't.
  const lines=EL?.l||q[5].split(' '),label=EL?.s||clean(q[4].split('-')[0]);
  const w=Math.max(45,lines.length*10+tw(label)+8),[c,g]=cv(w+2,50);
  // Paint the bottom steps last so the risers and metal nosings remain visible.
  for(let i=14;i>=0;i--){
    const x=2+i*2,y=44-i*2;
    R(g,x,y,14,6,'#24453f');R(g,x+1,y,11,2,'#626b70');R(g,x+1,y,11,1,'#c3bda2');
    for(const edge of [0,12]){
      if(i%3===0||i===14)R(g,x+edge,y-9,1,10,'#32574a');
      R(g,x+edge,y-10,2,2,'#779879');R(g,x+edge,y-9,2,1,'#32574a')
    }
  }
  R(g,1,44,2,6,'#32574a');R(g,14,44,2,6,'#32574a');
  R(g,1,4,w,12,'#131b28');R(g,2,5,w-2,1,'#efeeec');
  lines.forEach((l,i)=>routeBadge(g,l,7+i*10,10,4));txt(g,label,5+lines.length*10,8,'white');
  return outline(c)
}
// Roosevelt Avenue. Keep the 82 St station registered to the stop in sub.bin.
// Three tracks, with locals on the outsides. Timings are a short animation.
const carLength=127; // 8 picture pixels per metre, including the coupler
function service(sign){
  const t=(st.t+(sign>0?11:38))%56;
  // Smooth arrival, eight seconds at the platform, then accelerate away.
  const s=t<17?-320*Math.pow((17-t)/17,1.55):t<25?0:320*Math.pow((t-25)/17,1.55);
  const door=Math.min(1,Math.max(0,Math.min(t-17.25,24.75-t)*2));
  return {x:el.x+sign*s,door:Math.round(door*3),sign}
}
function carriage(door,lit,head,over){
  const key='carriage'+[door,+lit,head,+over].join('.');
  return sprite(key,carLength,over?22:34,g=>{
    const steel='#b7c4c8',hi='#edf2ec',lo='#627284';
    R(g,0,10,127,5,INK);R(g,1,0,125,over?22:32,INK);
    if(over){
      R(g,2,1,123,20,steel);R(g,2,1,123,3,hi);R(g,2,18,123,3,lo);
      for(let y=5;y<=16;y+=3)R(g,6,y,115,1,'#929fad');
      for(const x of [13,94]){
        R(g,x,3,20,16,lo);R(g,x,4,19,13,'#d9dfdd');
        for(let i=0;i<7;i++)R(g,x+3+i*2,6,1,8,'#788592')
      }
      for(const x of [15,53,91])for(const y of [0,20])R(g,x+door,y,15-2*door,2,door?INK:'#829ab1')
    }else{
      for(const x of [12,101])R(g,x,30,14,4,INK);
      R(g,2,2,123,28,steel);R(g,4,1,119,2,hi);R(g,2,4,123,3,'#94a7b3');
      R(g,2,8,123,12,'#293449');R(g,2,21,123,2,'#345480');
      for(let y=25;y<30;y+=2)R(g,2,y,123,1,lo);
      for(let i=0;i<12;i++){
        const x=5+10*i;R(g,x,10,8,8,lit?'#ffe395':'#78a6b9');R(g,x,10,8,1,hi);
        if(i%3!==1){R(g,x+3,14,3,3,'#384460');R(g,x+2,16,5,2,'#384460')}
      }
      for(const x of [16,55,94]){
        R(g,x-1,6,18,24,lo);R(g,x,7,16,22,'#263244');
        if(door)R(g,x+7-door*2,8,2+door*4,20,'#ffe2a3');
        for(const u of [x-door*2,x+8+door*2]){
          R(g,u,7,7,22,hi);R(g,u,8,7,20,steel);R(g,u+1,10,5,9,INK);R(g,u+2,11,3,7,'#89aaba')
        }
      }
      R(g,36,8,16,11,'#1b2331');disc(g,43,13,5,EL.c[0]);txt(g,EL.l[0],43-(tw(EL.l[0])>>1),11,EL.c[1]);
      R(g,78,20,9,5,'#e9e3da');for(let i=0;i<3;i++)R(g,78,20+i*2,9,1,'#be4946');R(g,78,20,4,3,'#264579')
    }
    if(head){
      const x=head>0?121:2;
      R(g,x,2,4,over?18:27,'#172d52');
      for(const y of over?[3,16]:[7,24])R(g,x,y,4,3,'#fff7bb')
    }
  })
}
function trackBed(g,x0,x1,y,wide){
  const dark='#142c34',w=x1-x0;
  R(g,x0,y-wide-1,w,2*wide+2,dark);R(g,x0,y-wide,w,wide*2,'#395353');
  for(let x=x0;x<x1;x+=6)R(g,x,y-wide,3,wide*2,'#5a5852');
  for(const u of [-1,1]){R(g,x0,y+u*(wide>>1),w,3,'#262538');R(g,x0,y+u*(wide>>1),w,1,'#bbbec2')}
}
// Longitudinal views use the roof sprites and the same world-space positions
// as the side view. Rotate the drawing plane only in quarter turns.
function railway(g,cx,cy,over,lit){
  const [a,b]=T(el.x,el.y),x=Math.round(a)-cx,y=Math.round(b)-cy;
  const side=!over&&!(st.view%2),rise=over?0:Math.round(el.z*Z);
  const sign=st.view===2?-1:1,space=side?17:31;
  const lo=-Math.round((sign>0?el.x:WW-el.x)*8),hi=lo+WW*8;
  const green='#265249',pale='#588573',cream='#d5c7a1',dark='#142b31';
  g.save();g.translate(x,y-rise);if(!side)g.rotate(st.view*Math.PI/2);
  if(!over&&st.view%2)g.globalAlpha=Math.abs(el.y-me.y)<9?.38:.94;
  // Clear the rail bed behind a pedestrian who would disappear beneath it.
  if(side&&me.Y-b+rise<64&&me.Y-b+rise>-28)g.globalAlpha=.40;
  for(const j of [-1,0,1])trackBed(g,lo,hi,space*j,side?8:15);
  for(const j of [-1,1]){
    const serviceNow=service(j);
    const at=Math.round((serviceNow.x-el.x)*8)*sign;
    if(Math.abs(at)>WW*8)continue;
    for(let i=-5;i<=5;i++){
      const u=at+i*carLength-63;
      if(u<lo-127||u>hi)continue;
      const head=i===5*j*sign?j*sign:0;
      const c=carriage(serviceNow.door,lit,head,!side);
      const v=j*sign*space-(side?28:11);
      g.drawImage(c,u,v);
      if(lit&&side&&u+x+127>0&&u+x<VW){
        // Punch warm windows through the night tint as the cars slide by.
        Lg.fillStyle='rgba(255,210,135,.88)';
        for(const dx of [5,35,45,75,85,115])Lg.fillRect(x+u+dx,y-rise+v+10,8,8);
        if(serviceNow.door)Lg.fillStyle='#ffdf85';
        if(serviceNow.door)for(const dx of [18,57,96])Lg.fillRect(x+u+dx,y-rise+v+9,12,6)
      }
    }
  }
  for(const j of [-1,1]){
    const edge=j*(side?25:46),v=edge+(j<0?(side?-10:-24):0);
    R(g,-710,v,1420,side?10:24,'#948e80');R(g,-710,edge-(j<0?2:0),1420,2,'#ffcd42');
    if(!side){
      for(let i=-700;i<=700;i+=12)R(g,i,v+4,1,16,'#79756c');
      R(g,-330,v,660,23,'#514039');R(g,-330,v+1,660,20,'#836555');
      for(let i=-330;i<330;i+=8)R(g,i,v+1,1,19,'#654736');
      R(g,-330,v+10,660,2,'#bea885');
    }else if(j>0){
      for(let i=-700;i<700;i+=28){
        R(g,i,10,28,18,cream);R(g,i+1,12,26,14,'#b5ac8e');
        R(g,i,9,2,23,green);R(g,i,9,28,2,green);
        if(i%56===0)R(g,i+5,13,16,10,'#3c5153');
      }
      R(g,-340,4,680,6,'#644238');R(g,-340,4,680,2,'#ad8561');
      for(let u=-320;u<340;u+=40)R(g,u,-5,3,36,green);
      for(let u=-550;u<625;u+=196){
        const offset=4+11*EL.l.length,sw=tw(EL.b)+offset+6;
        R(g,u,11,sw,15,'#131c26');R(g,u,12,sw,1,'#fff1cb');
        EL.l.forEach((l,i)=>routeBadge(g,l,u+7+i*11,19,5));
        txt(g,EL.b,u+offset,17,'#fff5dc')
      }
    }
  }
  if(side){
    R(g,lo,30,hi-lo,11,dark);R(g,lo,31,hi-lo,8,green);R(g,lo,30,hi-lo,2,pale);
    for(let i=lo;i<hi;i+=13){
      R(g,i,31,2,9,dark);R(g,i+2,33,1,1,'#8aa189');R(g,i+2,37,1,1,'#8aa189')
    }
    for(let i=-700;i<=700;i+=55)R(g,i,39,8,2,lit?'#ffea92':'#c9c9ae')
  }
  g.restore()
  if(lit&&!over&&side){
    for(let i=-700;i<=700;i+=55){
      const u=x+i,v=y-rise+40;
      if(u>=-30&&u<=VW+30&&v>=-50&&v<VH+20){
        Lg.drawImage(glow(22,'#ffdb85'),u-18,v-18);
        Lg.drawImage(glow(31,'#c6924f'),u-28,v-7);
      }
    }
  }
}
function piers(g,cx,cy){
  const rise=Math.round(el.z*Z);
  for(let x=10;x<WW;x+=14){
    if(D.corners.some(c=>Math.abs(c[1]-el.y)<12&&Math.abs(c[0]-x)<8))continue;
    for(const j of [-1,1]){
      const [a,b]=T(x,el.y+j*4.6),u=Math.round(a)-cx,v=Math.round(b)-cy;
      if(u<-20||u>VW+20||v<0||v>VH+rise+10)continue;
      R(g,u-4,v-rise,9,rise,INK);R(g,u-3,v-rise,7,rise-3,'#245045');
      R(g,u-3,v-rise,2,rise-3,'#4a7560');R(g,u-5,v-5,11,5,'#344642');
      for(let i=0;i<16;i++){R(g,u-17+i,v-rise+i,4,2,'#183630');R(g,u+14-i,v-rise+i,4,2,'#244439')}
      for(let i=4;i<rise;i+=8)R(g,u+1,v-i,1,1,'#85a080')
    }
  }
}
function streetDetails(g,cx,cy,dyn,lit){
  cat(g,cx,cy,dyn);
  ball(g,cx,cy,false,dyn);
  if(!el)return;
  const [x,y]=T(el.x,el.y);
  if(st.view%2?x<cx-100||x>cx+VW+100:y<cy-40||y>cy+VH+135)return;
  if(st.view%2)R(g,x-cx-50,0,100,VH,'#100f274f');else R(g,0,y-cy-39,VW,78,'#100f274f');
  dyn.push({k:y-2,f:()=>piers(g,cx,cy)});
  dyn.push({k:st.view%2?SHH+1:y+37,f:()=>railway(g,cx,cy,false,lit)})
}
function topDetails(g,cx,cy,lit){
  cat(g,cx,cy);
  ball(g,cx,cy,true);
  if(el)railway(g,cx,cy,true,lit)
}
function inspectDetail(X,Y){
  if(kitten){
    const [x,y]=T(kitten[0],kitten[1]);
    if(Math.abs(X-x)<10&&Math.abs(Y-y+5)<9){
      heart=st.t;say(kitten[3],'Prrrrr.',null,true);return true
    }
  }
  const find=(points,h,w=10)=>points?.find(p=>{
    const [u,v]=T(p[0],p[1]);
    return Math.abs(u-X)<=w&&Y>=v-(st.top?9:h)&&Y<=v+(st.top?9:1)
  });
  let q=find(D.entr,49,21);
  if(q){say(q[4],q[5]+' · Subway entrance',mapPoint(q[0],q[1],[65,undefined,55]));return true}
  q=find(D.fix.bus,39,8);
  if(q){say(q[3],q[4].join(' · ')+' bus stop',mapPoint(q[0],q[1],[65,undefined,55]));return true}
  if(el){
    const [u,v]=TI(X,Y+(st.top?0:Math.round(el.z*Z)));
    const stopWidth=st.top||st.view%2?8.6:5.4;
    if(Math.abs(v-el.y)<stopWidth&&Math.abs(u-el.x)<89){
      say(EL.t,EL.x,mapPoint(el.x,el.y,[188,undefined,44]));return true
    }
  }
  if(LIRR){
    const [u,v]=TI(X,Y+zUp(RAILZ));let d=99;for(let s=0;s<RLEN;s+=3){const p=railAt(s);d=Math.min(d,Math.hypot(p[0]-u,p[1]-v))}
    if(d<5.6){say('Long Island Rail Road','Port Washington Branch · crosses Main Street on a bridge');return true}
  }
  if(markInspect(X,Y))return true;
  q=find(D.trees,24,6);
  if(q){say(D.species[q[4]]||'Street tree',Math.round(q[2]*3.281)+' feet tall in the model');return true}
  return false
}

// These four cats belong to the illustration. A tap earns a tiny heart.
const kitten={
  slope:[181,152,0,'Penny'],midtown:[86.6,151.9,2,'Metro'],
  village:[197.7,163,1,'Pepper'],jackson:[192.6,139.1,0,'Mango'],
  times:[176.5,352,1,'Broadway'],flatiron:[236,170,0,'Wedge'],harlem:[190,161.5,2,'Ella'],chinatown:[193,176,1,'Dumpling'],
  williamsburg:[193,120,2,'Vinyl'],belmont:[210.5,52,0,'Cannoli'],flushing:[212,126,1,'Lychee'],stgeorge:[219,132,2,'Ferry'],washsq:[212,160,0,'Dylan'],wall:[246,176,1,'Dividend'],rock:[216,176,2,'Rosie'],dumbo:[205,120,1,'Cobble'],bedstuy:[246,133,0,'Stoop'],astoria:[220,120,2,'Feta'],stadium:[252,168,1,'Bunt'],stapleton:[238,112,0,'Skipper']
}[D.id];
let heart=-5;
function cat(g,cx,cy,dyn){
  if(!kitten)return;
  const [x,y]=T(kitten[0],kitten[1]),age=st.t-heart,high=age<.5?Math.sin(age*6.28)*4:0;
  if(x<cx-20||y<cy-10||x>cx+VW+20||y>cy+VH+36)return;
  const draw=()=>{
    const u=Math.round(x)-cx,v=Math.round(y-high)-cy;
    R(g,u-6,Math.round(y)-cy-1,12,2,'#28183066');
    const right=T(me.x,me.y)[0]>x,f=st.t*(age<2?9:1.4)|0;
    g.drawImage(critter('cat'+kitten[2],right,f%2),u-8,v-10);
    if(age<1.7){
      const h=v-20-Math.round(age*7);
      for(const [j,w] of [3,4,4,3,2,1].entries()){
        R(g,u-w,h+j,w*2,1,'#f43d67');
        if(!j)R(g,u-1,h,2,1,'#702247')
      }
      R(g,u-2,h+1,1,1,'#ffe4bc')
    }
  };
  if(dyn)dyn.push({k:y+.1,f:draw});else draw()
}
function groundLight(g,cx,cy,lit){
  if(st.wet&&!snowing()){
    // Glints stay on the roadway as the player walks past.
    for(let i=0;i<D.lights.length;i++){
      const q=D.lights[i],[x,y]=T(q[0],q[1]);
      if(x<cx-90||x>cx+VW+90||y<cy-90||y>cy+VH+90)continue;
      const c=phase()===LIGHTS[i][2]?'#50efad':phase()<0?'#ffbe66':'#ff6a6a';
      for(let j=0;j<14;j++){
        const u=Math.round(x+N2(i,j)*16-8),v=Math.round(y+j*3+Math.sin(st.t*4+j));
        if(gnd(...TI(u,v))===1)R(g,u-cx,v-cy,2+N2(j,i)*6,1,c+(lit?'ab':'4a'))
      }
    }
  }
  if(st.season!=='summer'||st.wet||!lit||reduced.matches)return;
  for(let i=0;i<D.trees.length;i+=3){
    const t=D.trees[i],[x,y]=T(t[0],t[1]);
    if(x<cx-40||y<cy-20||x>cx+VW+40||y>cy+VH+40)continue;
    const u=x-cx+Math.sin(st.t*.77+i)*24,v=y-cy+Math.sin(st.t*1.4+i)*7-9;
    if(Math.sin(st.t*3+i)>.54){R(g,u-1,v-1,4,4,'#d6ff7240');R(g,u,v,2,2,'#f6ff95')}
  }
}
