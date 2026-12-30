// Landmarks and street life that belong to one neighborhood. Positions are in
// meters on the neighborhood's own grid. Signs in lights are invented.
const TSQ=1022581,FLAT=1016278,LIFE=1016741,APOLLO=1058654,RETAIL=2012125,HALL=5000063;
const zUp=z=>st.top?0:Math.round(z*Z);
// A block with any footprint, seen from the current side.
function prism(g,pts,z0,z1,top,side,ox,oy){
  const P=pts.map(p=>T(...p)),a=zUp(z0),b=zUp(z1);
  if(b>a){
    const mid=P.reduce((n,p)=>n+p[1],0)/P.length;
    P.map((p,i)=>[p,P[(i+1)%P.length]]).filter(([p,q])=>(p[1]+q[1])/2>mid-.01).sort((u,v)=>u[0][1]+u[1][1]-v[0][1]-v[1][1])
      .forEach(([p,q])=>{const slope=(q[1]-p[1])/(q[0]-p[0]||1);fillP(g,[[p[0],p[1]-b],[q[0],q[1]-b],[q[0],q[1]-a],[p[0],p[1]-a]],tone(side,Math.abs(slope)>.3?slope>0?.1:-.14:0),ox,oy)})
  }
  fillP(g,P.map(p=>[p[0],p[1]-b]),top,ox,oy)
}
const boxAt=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
function solidItem(parts,plain){
  const Q=parts.flatMap(p=>p[0].flatMap(q=>{const [x,y]=T(...q);return [[x,y-zUp(p[1])],[x,y-zUp(p[2])]]}));
  const x0=Math.floor(Math.min(...Q.map(q=>q[0])))-2,x1=Math.ceil(Math.max(...Q.map(q=>q[0])))+2,y0=Math.floor(Math.min(...Q.map(q=>q[1])))-2,y1=Math.ceil(Math.max(...Q.map(q=>q[1])))+2;
  const [c,g]=cv(x1-x0,y1-y0),front=p=>Math.max(...p[0].map(q=>T(...q)[1]));
  for(const p of [...parts].sort((a,b)=>(a[5]||0)-(b[5]||0)||(st.top?a[2]-b[2]:front(a)-front(b)||a[2]-b[2])))prism(g,p[0],p[1],p[2],p[3],p[4],-x0,-y0);
  return {c:plain?c:outline(c),x:x0-(plain?0:1),y:y0-(plain?0:1),k:Math.max(...parts.map(front))}
}
const STEPS={x0:179,x1:194,y0:357,n:9};
function redSteps(){
  const parts=[];
  for(let i=0;i<STEPS.n;i++)parts.push([boxAt(STEPS.x0,STEPS.y0+i*1.8,STEPS.x1,STEPS.y0+i*1.8+1.8),0,.5+i*.55,i%2?'#e8283c':'#f63f50','#a01428']);
  parts.push([boxAt(STEPS.x0,STEPS.y0+STEPS.n*1.8,STEPS.x1,STEPS.y0+STEPS.n*1.8+1.2),0,STEPS.n*.55+.9,'#f8f4f0','#c81c30']);
  return solidItem(parts)
}
// ---------- building fronts
const FRONTS={
  [FLAT](b,w,h,o){
    const [c,g]=cv(w,h),wins=[],S='#dccdaa',li='#f4e8c8',d='#b8a47c',dk='#8c7a58',r=rng(171+w);
    R(g,0,0,w,h,S);
    for(let y=24;y<h-30;y+=5)R(g,0,y,w,1,tone(S,-.07));
    // the base: big shop windows between stone piers
    R(g,0,h-34,w,34,tone(S,-.05));R(g,0,h-36,w,3,li);R(g,0,h-33,w,1,dk);
    const n=Math.max(1,Math.round(w/15)),p=w/n;
    for(let i=0;i<n;i++){
      const x=i*p+3|0,q=p-6|0;
      R(g,x,h-26,q,24,'#283c50');R(g,x,h-26,q,4,'#4c4438');wins.push([x,h-22,q,19,.05,3]);
      for(let y=h-46,f=0;y>30;y-=11,f++){
        const top=y<44,bay=i%3===1&&f>2&&!top;
        if(bay){R(g,x-1,y-4,q+2,11,li);R(g,x+q,y-4,1,11,d)}
        for(const k of [0,(q>>1)+1]){const W=Math.max(2,(q>>1)-1);R(g,x+k,y,W,6,r()<.4?'#5c6c74':'#34485c');R(g,x+k,y,W,1,'#1c2838');if(top)R(g,x+k+1,y-1,W-2,1,'#34485c');wins.push([x+k,y,W,6,r(),0])}
        if(f%4===0)R(g,i*p,y+8,p+1,2,li)
      }
    }
    // the heavy cornice
    R(g,0,14,w,3,d);for(let x=1;x<w;x+=5)R(g,x,10,3,5,li);R(g,0,5,w,5,li);R(g,0,9,w,1,dk);R(g,0,0,w,5,S);
    for(let x=2;x<w;x+=6)R(g,x,1,3,3,d);
    return [c,wins]
  },
  [APOLLO](b,w,h,o){
    const [c,wins]=face(b,w,h,o),g=c.getContext('2d');
    if(o.dir!==3||w<60||!o.main)return [c,wins];
    wins.length=0;R(g,0,0,w,h,'#e8dcc4');for(let y=4;y<h;y+=6)R(g,0,y,w,1,'#d4c6a8');
    for(let i=0;i<3;i++){const x=14+i*(w-28)/3|0,q=(w-28)/3-6|0;R(g,x-2,34,q+4,46,'#fff4dc');R(g,x,37,q,42,'#34485c');R(g,x+(q>>1),37,1,42,'#d4c6a8');R(g,x,56,q,2,'#d4c6a8');wins.push([x,37,q,42,.3+i*.1,0])}
    R(g,0,0,w,6,'#fff4dc');R(g,0,6,w,2,'#a89470');
    // doors under the marquee
    R(g,6,h-27,w-12,27,'#302028');for(let x=10;x<w-14;x+=13){R(g,x,h-23,10,23,'#a83028');R(g,x+2,h-20,6,12,'#f0c878')}wins.push([10,h-20,w-20,12,.01,3]);
    return [c,wins]
  }
};
// Boards in lights, one drawing per design and moment.
const AD=[
  ['#1838a8','#f8e048',(g,w,h,f)=>{big(g,'NEW',w/2-11,h*.2|0,'#fff',2);big(g,'YORK',w/2-15,h*.2+14|0,'#f8e048',2);for(let i=0;i<w/8;i++)R(g,i*8+(f*2)%8,h-7,4,4,i%2?'#f84868':'#48d8f8')}],
  ['#d81830','#fff',(g,w,h,f)=>{const x=w/2|0;R(g,x-5,h*.35|0,10,h*.5|0,'#481018');R(g,x-3,h*.18|0,6,h*.2|0,'#481018');R(g,x-5,h*.5|0,10,8,'#f8f0e0');for(let i=0;i<7;i++)disc(g,x-14+(i*11)%28,h-4-((f*4+i*13)%Math.max(8,h-8)),1+i%2,'#f8a0a8')}],
  ['#101020','#f848b0',(g,w,h,f)=>{for(let i=0;i<4;i++){const x=(i+.5)*w/4|0,k=(f+i)%4;R(g,x-2,h*.45|0,5,h*.3|0,['#f848b0','#48e0f0','#f8e048','#80f060'][i]);disc(g,x,h*.36|0,3,'#f0c8a0');R(g,x-2+(k<2?-3:0),h*.72|0,2,h*.2|0,'#e8e8f8');R(g,x+1+(k<2?0:3),h*.72|0,2,h*.2|0,'#e8e8f8');R(g,x+(k<2?3:-6),h*.38|0,4,2,'#f0c8a0')}}],
  ['#f8b020','#c03018',(g,w,h,f)=>{const x=w/2|0,y=h*.55|0;for(let i=0;i<9;i++){const q=Math.sqrt(81-i*i)*1.5|0;R(g,x-q,y-i-3,q*2,1,'#d88038')}R(g,x-15,y-3,30,3,'#58a838');R(g,x-14,y,28,3,'#682818');R(g,x-15,y+3,30,2,'#f8e048');R(g,x-13,y+5,26,4,'#d88038');if(f%4<2)big(g,'HOT',x-11,4,'#c03018',2)}],
  ['#e8f0f8','#3050c8',(g,w,h,f)=>{const x=w/2+Math.sin(f*.785)*5|0,y=h*.62|0;R(g,x-14,y-3,28,7,'#e84838');R(g,x-14,y-12,11,10,'#e84838');R(g,x-15,y+4,31,3,'#fff');R(g,x-15,y+7,31,1,'#808898');for(let i=0;i<3;i++)R(g,x-3+i*4,y-4,2,5,'#fff');R(g,3,6,w-6,2,'#3050c8')}],
  ['#080818','#40e0d0',(g,w,h,f)=>{for(let x=0;x<w;x+=3)for(let y=0;y<h;y+=3){const q=(Math.sin(x*.12+f*.8)+Math.sin(y*.16-f*.8)+2)/4;R(g,x,y,2,2,`hsl(${(q*220+f*22)%360|0},85%,${38+q*25|0}%)`)}}],
  ['#681898','#f8d868',(g,w,h,f)=>{big(g,'ON',w/2-7,h*.18|0,'#f8d868',2);big(g,'STAGE',w/2-tw('STAGE'),h*.18+13|0,'#fff',2);for(let i=0;i<w*2+h*2;i+=6){const on=(i/6+f)%3<1,p=i<w?[i,0]:i<w+h?[w-2,i-w]:i<w*2+h?[w*2+h-i,h-2]:[0,w*2+h*2-i];R(g,p[0],p[1],2,2,on?'#fff8c0':'#a05828')}}]
];
const adArt=(k,w,h,f)=>sprite('ad'+[k,w,h,f],w,h,g=>{R(g,0,0,w,h,AD[k][0]);AD[k][2](g,w,h,f);g.globalAlpha=.16;for(let y=1;y<h;y+=2)R(g,0,y,w,1,'#000');g.globalAlpha=1});
// called for each wall as a building is painted, in the picture's own pixels
function dressWall(g,B,q,wins,ox,oy){
  const b=B.b,{x,w,H,dir,street,front}=q,Y=i=>Math.round(q.pr[Math.max(0,Math.min(q.pr.length-1,q.s+i|0))])+oy;
  if(D.id==='times'&&street&&H>70){
    const r=rng(b.bin+dir*7);B.ads=B.ads||[];
    for(let i=5;i<w-34;){
      const W=Math.min(w-i-4,40+(r()*4|0)*14),[u]=TI(x+i+W/2-ox,Y(i+W/2)-oy);
      if(W<32)break;
      if(u>140&&u<258)for(let z=34;z<Math.min(H-44,b.bin===TSQ||b.bin===1024757?400:62+r()*150);){
        const h=36+(r()*4|0)*12;if(z+h>H-4)break;
        const X=x+i-ox|0,V=Y(i+W/2)-oy-z-h;
        R(g,X+ox-2,V+oy-2,W+4,h+4,'#181820');R(g,X+ox-1,V+oy+h+1,W+2,1,'#585868');
        B.ads.push([X,V,W,h,r()*AD.length|0,r()*8|0]);z+=h+5
      }
      i+=W+6
    }
  }
  const sign=(s,X,y,k,bg,fg,hot)=>{const n=tw(s)*k+8,h=5*k+6;X=X-n/2|0;R(g,X-1,y-1,n+2,h+2,INK);R(g,X,y,n,h,bg);R(g,X,y,n,1,tone(bg,.35));big(g,s,X+4,y+3,fg,k);if(hot)wins.push([X-ox,y-oy,n,h,0,6,s,k,bg,fg])};
  if(b.bin===APOLLO&&dir===3&&w>60&&q.main){
    const X=x+w/2,y=Y(w/2);
    sign('LIVE TONIGHT',X,y-46,2,'#fff8e8','#c02020',1);
    // the blade
    const L='APOLLO',X0=X-9|0,y0=y-H-30,h=L.length*15+10;R(g,X0-1,y0-1,20,h+2,INK);R(g,X0,y0,18,h,'#c02028');R(g,X0,y0,18,2,'#f86858');R(g,X0+1,y0+2,1,h-4,'#f8d048');R(g,X0+16,y0+2,1,h-4,'#f8d048');
    [...L].forEach((c,i)=>big(g,c,X0+9-GL[c].length/5*1.5,y0+6+i*15,'#fff4c0',c==='O'||c==='A'||c==='P'||c==='L'?3:3));
    wins.push([X0-ox,y0-oy,18,h,0,7,L])
  }
  if(b.bin===RETAIL&&dir===2&&w>40&&q.main)sign('ARTHUR AVENUE',x+w/2,Y(w/2)-H+4,2,'#f8f0d8','#288048',1),sign('RETAIL MARKET',x+w/2,Y(w/2)-H+22,2,'#288048','#fff8e0',1);
  if(b.bin===5135204&&dir===3&&w>60&&q.main)sign('ST. GEORGE',x+w*.4,Y(w*.4)-44,3,'#c02838','#fff4c0',1);
  markWall(g,B,q,wins,ox,oy,sign,Y);
  if(b.bin===RETAIL||b.bin===APOLLO)return;
  // painted walls around Bedford Avenue
  if(D.id==='williamsburg'&&!street&&!front&&w>70&&H>46&&N2(b.bin,4)<.34)g.drawImage(mural(b.bin,Math.min(w-12,150),H-14),x+6,Y(w/2)-H+8)
}
function mural(seed,w,h){
  return sprite('mural'+[seed,w,h],w,h,g=>{
    const r=rng(seed),P=[['#283878','#f85878','#f8c848','#48c8c0'],['#f0e8d0','#e85838','#3878a8','#284050'],['#58307c','#f89838','#f8e8a8','#e84880']][seed%3];
    R(g,0,0,w,h,P[0]);
    for(let k=0;k<4;k++){const a=6+r()*12,f=.03+r()*.05,p=r()*6,y0=h*(.3+k*.2);for(let x=0;x<w;x++)R(g,x,y0+Math.sin(x*f+p)*a,1,h*.13+3,P[1+k%3])}
    // three big flowers
    for(let k=0;k<3;k++){const x=w*(.2+k*.3)|0,s=Math.min(w*.13,h*.2)|0,y=h*(k%2?.36:.5)|0,q=P[1+(k+seed)%3];R(g,x-1,y,3,h-y,'#48905c');for(let i=0;i<7;i++){const a=i*Math.PI*2/7;disc(g,x+Math.cos(a)*s*.75|0,y+Math.sin(a)*s*.75|0,Math.max(2,s*.45|0),i%2?q:tone(q,.18))}disc(g,x,y,Math.max(2,s*.4|0),'#f8e8a8')}
  })
}
// moving pictures and clocks on top of a painted building
function dressBuilding(g,B,cx,cy,lit){
  for(const [x,y,w,h,k,p] of B.ads||[]){
    if(x>cx+VW||x+w<cx||y>cy+VH||y+h<cy)continue;
    const c=adArt(k,w,h,reduced.matches?0:((st.t*3|0)+p)%8);g.drawImage(c,x-cx,y-cy);
    if(lit){Lg.drawImage(c,x-cx,y-cy);Lg.drawImage(c,x-cx,y-cy)}
  }
  markBuild(g,B,cx,cy,lit);
  const L=B.b.L,roof=()=>{const l=L?L.reduce((a,q)=>q.t>a.t?q:a):{pt:B.b.pt,t:B.b.h},P=l.pt.map(p=>T(...p)),X=P.map(p=>p[0]),Y=P.map(p=>p[1]);return [(Math.min(...X)+Math.max(...X))/2-cx|0,Math.max(...Y)-tz(B.b,l.t)-cy|0,(Math.min(...Y)+Math.max(...Y))/2-tz(B.b,l.t)-cy|0]};
  if(B.b.bin===1024757&&st.view===0){
    // the sign tower at the head of the square
    const [x,y]=T(182,397);let top=y-40;
    for(const [i,h] of [48,72,56,64].entries()){
      const w=112-i*6,k=[0,3,5,1][i],X=Math.round(x-w/2);top-=h+4;if(top+h<cy||top>cy+VH||X>cx+VW||X+w<cx)continue;
      const c=adArt(k,w,h,reduced.matches?0:((st.t*3|0)+i*2)%8);R(g,X-cx-2,top-cy-2,w+4,h+4,'#181820');g.drawImage(c,X-cx,Math.round(top)-cy);
      if(lit)for(let j=0;j<2;j++)Lg.drawImage(c,X-cx,Math.round(top)-cy)
    }
  }
  if(B.b.bin===TSQ){
    // The ball waits on its pole and comes down in the last ten minutes of a winter night.
    const [x,,y]=roof(),m=st.min,drop=st.season==='winter'&&m>1430?(m-1430)/10:0,by=y-66+drop*50|0;
    R(g,x-1,y-74,3,74,'#c8d0e0');R(g,x-6,y-4,13,5,'#8890a0');
    disc(g,x,by,8,INK);for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)if(i*i+j*j<50){const q=(i*3+j*5+(reduced.matches?0:st.t*6|0)&7)/8;R(g,x+i,by+j,1,1,`hsl(${(q*90+st.t*25)%360|0},75%,${62+q*30|0}%)`)}
    if(lit)Lg.drawImage(glow(40,'#d8e0f8'),x-40,by-40)
  }
  if(B.b.bin===LIFE||B.b.bin===HALL){
    const tall=B.b.bin===LIFE,[x,y]=roof(),r=tall?10:5;
    if(tall){for(let i=0;i<14;i++)R(g,x-(15-i),y-14-i*2,(15-i)*2+1,2,i>9?'#f0c848':i%3?'#c8bfa8':'#e8e0cc');R(g,x-1,y-52,3,12,'#f0c848');if(lit)Lg.drawImage(glow(22,'#f8e098'),x-22,y-68)}
    else {for(let i=0;i<11;i++)R(g,x-(12-i),y-i*2-2,(12-i)*2+1,2,i%3?'#587868':'#78988a');R(g,x,y-34,1,12,'#d8d0b8')}
    clockAt(g,x,y+(tall?26:9),r,lit)
  }
}
function clockAt(g,x,y,r,lit){
  disc(g,x,y,r+2,'#786848');disc(g,x,y,r,lit?'#ffdf91':'#fffcde');
  const hand=(a,n)=>{for(let i=0;i<=n;i+=.5)R(g,x+Math.round(Math.sin(a)*i),y-Math.round(Math.cos(a)*i),1,1,INK)};
  if(r>7)for(let j=0;j<12;j++)R(g,x+Math.round((r-1)*Math.sin(j*Math.PI/6)),y+Math.round((r-1)*Math.cos(j*Math.PI/6)),1,1,'#986734');
  hand(st.min*Math.PI/360,r*.5);hand(st.min*Math.PI/30,r*.78);
  if(lit){Lg.drawImage(glow(22,'#e8af68'),x-22,y-22);disc(Lg,x,y,r,'#ffe1a6')}
}
// ---------- tables, stands and strings overhead
const STALL={
  produce:['#388848','#f8f0d8',(g,x,i)=>{const c=['#f88830','#e83838','#58b840','#f8d838','#a858b0','#f8f0c0'][i%6];for(let k=0;k<5;k++)R(g,x+k*2-(k>2?5:0),k>2?-3:-1,2,2,k%2?c:tone(c,.22))}],
  fish:['#2870a8','#f8f8f8',(g,x,i)=>{R(g,x,-1,7,2,'#e0f0f8');R(g,x+1,-3,5,2,i%2?'#90a8b8':'#f08868');R(g,x+5,-4,2,3,i%2?'#708898':'#d86848')}],
  bread:['#b83028','#f8f0d8',(g,x,i)=>{for(let k=0;k<3;k++)R(g,x+k*2,-5+k%2,2,6,k%2?'#d89848':'#b87830')}],
  books:['','',(g,x,i)=>{for(let k=0;k<4;k++)R(g,x+k*2,-4+(k*i)%2,2,5-(k*i)%2,TOPS[(i*3+k)%TOPS.length])}],
  scents:['','',(g,x,i)=>{for(let k=0;k<3;k++){R(g,x+k*2,-3,1,4,['#d8a040','#885028','#a85878'][(i+k)%3]);R(g,x+k*2,-4,1,1,INK)}}]
};
function stall(kind,d){
  const [a,b,goods]=STALL[kind],side=d%2,W=side?16:44;
  return sprite('stall'+kind+d,W,36,g=>{
    const y=24;R(g,2,y,W-4,3,'#a87848');R(g,2,y+3,W-4,7,'#805838');for(let x=4;x<W-4;x+=6)R(g,x,y+4,1,6,'#684428');
    g.save();g.translate(0,y);if(d!==2)for(let i=0;i<(W-6)/8-.3;i++)goods(g,4+i*8,i);g.restore();
    R(g,2,y+10,2,2,INK);R(g,W-4,y+10,2,2,INK);
    if(a){for(const x of [2,W-3])R(g,x,8,1,17,'#686870');for(let x=0;x<W;x++)R(g,x,2,1,8+(x%6<3?1:0),(x/4|0)%2?a:b);R(g,0,2,W,1,st.season==='winter'?'#fff':tone(a,.3))}
  })
}
const STALLS=[],STRINGS=[],EXTRAS=[],AROUND={};
{
  const near=(kinds,kind,every)=>{let n=0;for(const s of D.shops)if(kinds.includes(KIND[s[5]])&&n++%every===0){const x=s[0]+DX[s[2]]*1.1,y=s[1]+DY[s[2]]*1.1;if(!STALLS.some(q=>Math.hypot(q[0]-x,q[1]-y)<7)&&gnd(x+DX[s[2]]*2.4,y+DY[s[2]]*2.4)===2)STALLS.push([x,y,s[2],kind])}};
  if(D.id==='chinatown'){
    near(['market','deli','produce'],'produce',1);near(['phones','shop'],'fish',4);
    for(const [a,b] of [[205,176],[202,196],[204,216],[205,236],[203,128],[205,108]])STRINGS.push([a-8,b,a+8,b,'lantern',6]);
    for(const y of [170,192,214,236,118,96])STRINGS.push([196,y,196,y+18,'lantern',5.4]);
    for(const x of [140,162,184,222,244,262])STRINGS.push([x,160,x+18,160,'lantern',5.4])
  }
  if(D.id==='flushing')near(['market','deli','produce'],'produce',1),near(['quick'],'bread',4);
  if(D.id==='belmont'){
    near(['market','deli'],'produce',2);near(['cafe'],'bread',2);
    for(const y of [18,46,74,126,150,176,238,262])STRINGS.push([184+(y>100?4:0),y,206+(y>100?6:0),y,'tricolor',6.4]);
    for(const y of [20,44,68,120,146,172])STRINGS.push([209,y,209,y+22,'tricolor',5.6])
  }
  if(D.id==='harlem')for(const [i,x] of [104,128,152,214,238,262,300,322].entries())for(let y=146;y<166;y+=.5)if(gnd(x,y)===2&&gnd(x,y-1)!==2){STALLS.push([x,y+1.1,3,i%2?'scents':'books']);break}
  if(D.id==='williamsburg')for(const y of [38,62,78,128,150,212,236])for(let x=190;x<215;x+=.5)if(gnd(x,y)===2&&gnd(x-1,y)===1){STALLS.push([x+1.1,y,2,'books']);break}
}
function string(g,q,cx,cy,dyn,lit){
  const [x0,y0,x1,y1,kind,z]=q,[a,b]=T(x0,y0),[c,d]=T(x1,y1),n=Math.max(4,Math.hypot(c-a,d-b)/(kind==='lantern'?17:7)|0);
  if(!st.top&&Math.abs(c-a)<Math.abs(d-b))return; // end on, a string is only a line
  if(Math.max(a,c)<cx-20||Math.min(a,c)>cx+VW+20||Math.max(b,d)<cy||Math.min(b,d)-90>cy+VH)return;
  const at=u=>[a+(c-a)*u,b+(d-b)*u-zUp(z)+(st.top?0:Math.sin(u*Math.PI)*9)];
  const wind=reduced.matches?0:Math.sin(st.t*1.3+x0)*1.2;
  const paint_=()=>{
    for(let i=0;i<=n*6;i++){const [x,y]=at(i/n/6);R(g,x-cx,y-cy,1,1,'#383040')}
    for(let i=0;i<n;i++){
      const [x,y]=at((i+.5)/n),X=Math.round(x+wind*.6)-cx,Y=Math.round(y)-cy;
      if(kind==='lantern'){R(g,X-1,Y+1,3,1,'#f0c040');R(g,X-3,Y+2,7,6,'#d82028');R(g,X-2,Y+2,2,6,'#f85848');R(g,X-4,Y+3,9,4,'#d82028');R(g,X-2,Y+3,1,4,'#f88868');R(g,X-1,Y+8,3,1,'#f0c040');R(g,X,Y+9,1,3,'#f0c040')}
      else {const k=(kind==='azure'?['#2868b8','#f8f8f0','#58a0e0']:['#289048','#f8f8f0','#d83030'])[i%3];R(g,X-2,Y+1,5,3,k);R(g,X-1,Y+4,3,2,k);R(g,X,Y+6,1,1,k)}
    }
  };
  if(dyn){
    dyn.push({k:Math.max(b,d)+3,f:paint_});
    if(lit&&kind==='lantern')for(let i=0;i<n;i+=2){const [x,y]=at((i+.5)/n);dyn.push({li:[x,y+5,18,'#e86848'],k:Math.max(b,d)+3})}
  }else paint_()
}
// ---------- the Long Island Rail Road over Main Street, along the mapped track
const LIRR=D.id==='flushing'?[[6,18],[60,31],[128,49],[182,63],[190,65],[219,73],[226,75],[257,82.5],[272,86],[303,92],[335,96],[388,99.5]]:null;
const RAILZ=4.6;
const railAt=s=>{for(let i=1;i<LIRR.length;i++){const [a,b]=LIRR[i-1],[c,d]=LIRR[i],l=Math.hypot(c-a,d-b);if(s<=l||i===LIRR.length-1)return [a+(c-a)*s/l,b+(d-b)*s/l,(c-a)/l,(d-b)/l];s-=l}};
const RLEN=LIRR?LIRR.reduce((n,p,i)=>i?n+Math.hypot(p[0]-LIRR[i-1][0],p[1]-LIRR[i-1][1]):0,0):0;
const band=(s0,s1,w)=>{const a=railAt(s0),b=railAt(s1),q=([x,y,u,v],k)=>[x-v*k,y+u*k];return [q(a,-w),q(b,-w),q(b,w),q(a,w)]};
// the side of the line nearer the viewer, where a wall hides the wheels
const nearSide=s=>{const [x,y,u,v]=railAt(s),a=T(x-v,y+u),b=T(x+v,y-u);return a[1]>b[1]?1:-1};
const overMain=s=>{const x=railAt(s)[0];return x>193&&x<225};
const strip=(s0,s1,k0,k1)=>{const a=railAt(s0),b=railAt(s1),q=([x,y,u,v],k)=>[x-v*k,y+u*k];return [q(a,k0),q(b,k0),q(b,k1),q(a,k1)]};
function railWall(s,e,k){
  const over=overMain((s+e)/2),parts=[[strip(s,e,k*4.7,k*5.2),over?RAILZ-1.4:RAILZ-.2,RAILZ+1.3,over?'#78b0b8':'#d8ccb8',over?'#3c7484':'#a89c88']];
  if(over)for(let t=s;t<e;t+=2)parts.push([strip(t,Math.min(e,t+.35),k*4.7,k*5.45),RAILZ-1.4,RAILZ+1.4,'#98c8cc','#28586a',1]);
  return solidItem(parts,1)
}
function bridge(){
  const items=[];
  for(let s=0;s<RLEN-1;s+=8){
    const e=Math.min(RLEN,s+8),over=overMain((s+e)/2),parts=[[strip(s,e,-5,5),over?RAILZ-1.4:0,RAILZ,'#94867a',over?'#3c7484':'#a09484']];
    for(const c of [-2.1,2.1]){
      for(let t=s;t<e;t+=1.6)parts.push([strip(t,Math.min(e,t+.7),c-1.35,c+1.35),RAILZ,RAILZ,'#5c4638','#5c4638',1]);
      for(const k of [c-.75,c+.75])parts.push([strip(s,e,k-.14,k+.14),RAILZ,RAILZ+.12,'#e8ecf0','#484850',2])
    }
    items.push(solidItem(parts,1));
    for(const k of [-1,1])items.push(railWall(s,e,k))
  }
  return items
}
function commuter(g,cx,cy,dyn,lit){
  if(dyn){ // the bridge's shadow on Main Street
    let a=0,b=0;for(let s=0;s<RLEN;s+=2)if(overMain(s)){a=a||s;b=s}
    const P=strip(a,b,-5,5).map(p=>T(p[0]+1.5,p[1]-2.5));
    dyn.push({k:-1e9,f:()=>{g.globalAlpha=.42;fillP(g,P,'#181830',-cx,-cy);g.globalAlpha=1}})
  }
  const t=st.t%46,dir=(st.t/46|0)%2,s=t*24-156;if(reduced.matches&&!st.run)return;
  for(let i=0;i<6;i++){
    let a=s+i*26,b=a+25;if(b<0||a>RLEN)continue;
    a=Math.max(0,a);b=Math.min(RLEN,b);if(b-a<2)continue;
    if(dir)[a,b]=[RLEN-b,RLEN-a];
    const c=dir?-2.1:2.1,q=strip(a,b,c-1.5,c+1.5),P=q.map(p=>T(...p)),k=Math.max(...P.map(p=>p[1]));
    if(P.every(p=>p[0]<cx-9)||P.every(p=>p[0]>cx+VW+9)||P.every(p=>p[1]-70>cy+VH)||P.every(p=>p[1]<cy))continue;
    const nose=i===5||i===0;
    const draw=()=>{
      const z=RAILZ,block=(p,z0,z1,top,side)=>prism(g,p,z+z0,z+z1,top,side,-cx,-cy);
      block(q,.4,1.4,'#c0c8d0','#98a2ae');block(q,1.4,1.75,'#c0c8d0','#1c50a8');block(q,1.75,3,'#c0c8d0','#1c2634');block(q,3,3.7,'#c0c8d0','#c4ccd4');
      if(!st.top){
        // panes, doors and a yellow nose
        const n=nearSide((a+b)/2),y0=c+n*1.5;
        for(let u=a+1.2;u<b-2;u+=2.3){const W=strip(u,Math.min(b,u+1.5),y0,y0).map(p=>T(...p)),A=W[0],B=W[1];fillP(g,[[A[0],A[1]-zUp(z+2.8)],[B[0],B[1]-zUp(z+2.8)],[B[0],B[1]-zUp(z+1.95)],[A[0],A[1]-zUp(z+1.95)]],lit?'#ffe298':'#88b8d0',-cx,-cy);if(lit)fillP(Lg,[[A[0],A[1]-zUp(z+2.8)],[B[0],B[1]-zUp(z+2.8)],[B[0],B[1]-zUp(z+1.95)],[A[0],A[1]-zUp(z+1.95)]],'#ffe298',-cx,-cy)}
        for(const u of [a+(b-a)*.27,a+(b-a)*.72]){const W=strip(u,u+1.5,y0,y0).map(p=>T(...p)),A=W[0],B=W[1];fillP(g,[[A[0],A[1]-zUp(z+3)],[B[0],B[1]-zUp(z+3)],[B[0],B[1]-zUp(z+.6)],[A[0],A[1]-zUp(z+.6)]],'#e4e8ec',-cx,-cy)}
      }
      // the roof: ribs, a raised spine and the air conditioners
      block(strip(a,b,c-1.5,c-1.2),3.7,3.7,'#8c98a6','#8c98a6');block(strip(a,b,c+1.2,c+1.5),3.7,3.7,'#8c98a6','#8c98a6');
      for(let u=a+.6;u<b-.4;u+=1.1)block(strip(u,u+.18,c-1.2,c+1.2),3.7,3.7,'#a4aeba','#a4aeba');
      for(const u of [a+(b-a)*.2,a+(b-a)*.66]){const A=strip(u,Math.min(b,u+3.2),c-.9,c+.9);block(A,3.7,4,'#7c8896','#566270');block(strip(u+.5,Math.min(b,u+2.7),c-.45,c+.45),4,4,'#444e5c','#444e5c')}
      if(nose&&b-a>20){const at=(i===5)!==!!dir?[b-1.1,b]:[a,a+1.1];block(strip(at[0],at[1],c-1.5,c+1.5),.4,3.75,'#f0c030','#d8a020')}
      if(!st.top)for(let u=Math.floor(a/8)*8;u<b;u+=8){const w=_p.wall=_p.wall&&_p.wall.v===st.view?_p.wall:{v:st.view},j=w[u]=w[u]||railWall(u,Math.min(RLEN,u+8),nearSide(u+1));g.drawImage(j.c,j.x-cx,j.y-cy)}
    };
    if(dyn)dyn.push({k:k+22,f:draw});else draw()
  }
}
// ---------- people who belong here
const SITTERS=[];
if(D.id==='times'){
  const r=rng(47);for(let i=0;i<26;i++){const s=1+(r()*7|0);SITTERS.push({w:who(900+i),x:STEPS.x0+1.2+r()*12.6,y:STEPS.y0+s*1.8+.7,z:.5+s*.55})}
  for(const [i,q] of [[205.5,331],[199,338],[195.4,346]].entries())EXTRAS.push({kind:'suit',x:q[0]-8,y:q[1],i})
}
if(D.id==='chinatown'){
  const r=rng(88);for(let i=0,n=0;i<400&&n<8;i++){const x=70+r()*46,y=62+r()*74;if(!solid(x,y)&&gnd(x,y)>2&&!EXTRAS.some(q=>Math.hypot(q.x-x,q.y-y)<8)){EXTRAS.push({kind:'game',x,y,i:n++,a:who(700+n),b:who(740+n),c:who(780+n)})}}
}
function suit(i,f,d){ // plush characters nobody owns
  const [a,b]=[['#e84858','#f8b0a0'],['#4888d8','#b8e0f8'],['#58b858','#e0f0a0']][i];
  return sprite('suit'+[i,f,d],24,34,g=>{
    const h=f%2;R(g,6,14,12,13,a);R(g,8,17,8,8,b);for(const x of [6,13])R(g,x,27+(x<9?h:1-h),5,5,a);
    R(g,2,14-(f>1?6:0),4,10,a);R(g,18,14,4,10,a);
    disc(g,12,9,7,a);for(const x of [6,17])disc(g,x,3,2,a);
    if(d!==2)for(const x of [8,14]){R(g,x-1,6,4,4,'#fff');R(g,x+(d===1),7,2,2,INK)}
    if(d!==2)R(g,9,12,6,2,b)
  })
}
function gameTable(){
  return sprite('table',22,16,g=>{R(g,1,3,20,8,'#b8b4b0');R(g,1,3,20,1,'#e0dcd8');R(g,1,11,20,2,'#787470');R(g,9,13,4,3,'#585450');for(let i=0;i<8;i++)R(g,5+i%4*3,4+(i>3?3:0),2,2,i%2?'#d83838':'#f8f0d8')})
}
// ---------- hooks for the two views
function localAssemble(put){
  for(const [x,y,d,k] of STALLS){const q=rel(d);if(q===2)continue;const c=outline(stall(k,q));put(c,x,y,c.width>>1,c.height-3)}
  if(D.id==='times')items.push(redSteps());
  if(LIRR)for(const q of bridge())items.push(q);
  markAssemble(put)
}
function localDraw(g,cx,cy,dyn,lit){
  for(const q of STRINGS)string(g,q,cx,cy,dyn,lit);
  if(LIRR)commuter(g,cx,cy,dyn,lit);
  markDraw(g,cx,cy,dyn,lit);
  const cold=st.season==='winter',busy=st.min>540&&!st.wet;
  const deck_=D.id==='times'?Math.max(...boxAt(STEPS.x0,STEPS.y0,STEPS.x1,STEPS.y0+STEPS.n*1.8+1.2).map(p=>T(...p)[1])):0;
  if(lit&&D.id==='times'){
    // the square is never dark: light spills from the signs and through the red glass
    for(const [i,q] of [[170,60],[222,70],[168,110],[226,130],[172,170],[222,190],[176,235],[224,250],[172,300],[222,310],[164,350],[212,352],[186,350],[186,385]].entries()){
      const [x,y]=T(...q);if(!hid(x,y-60,cx-90,cy-60)||!hid(x,y,cx,cy))dyn.push({li:[x,y,96,['#884060','#405888','#886838','#407870'][(i+(reduced.matches?0:st.t*.5|0))%4]],k:y-9e3})
    }
    for(let i=0;i<4;i++){const [x,y]=T(STEPS.x0+2+i*3.7,STEPS.y0+4+(i%2)*7);dyn.push({li:[x,y-18,52,'#a04848'],k:deck_+.05})}
  }
  if(busy)for(const s of SITTERS){const [x,y]=T(s.x,s.y);if(!hid(x,y,cx,cy))dyn.push({c:person(s.w,rel(3),0,cold,'sit'),x:Math.round(x)-12,y:Math.round(y)-30-zUp(s.z)+3,k:deck_+.1+(y-deck_)/1e4})}
  for(const e of EXTRAS){
    const [x,y]=T(e.x,e.y);if(hid(x,y,cx,cy))continue;
    if(e.kind==='suit'){if(!busy)continue;const f=reduced.matches?0:(st.t*2.4+e.i)%4|0,c=outline(suit(e.i,f,rel(3)));dyn.push({c,x:Math.round(x)-13,y:Math.round(y)-33,k:y})}
    else {
      const c=gameTable();dyn.push({c,x:Math.round(x)-11,y:Math.round(y)-13,k:y});
      if(st.min>480&&st.min<1140&&!st.wet){dyn.push({c:person(e.a,1,0,cold,'sit'),x:Math.round(x)-32,y:Math.round(y)-30,k:y-.1});dyn.push({c:person(e.b,3,0,cold,'sit'),x:Math.round(x)+7,y:Math.round(y)-30,k:y-.1});if(e.i%2)dyn.push({c:person(e.c,0,0,cold,''),x:Math.round(x)-12,y:Math.round(y)-40,k:y-8})}
    }
  }
}
const hid=(x,y,cx,cy)=>x<cx-50||x>cx+VW+50||y<cy-10||y>cy+VH+70;
function localTop(g,cx,cy,lit){
  markDraw(g,cx,cy,null,lit);
  for(const [x,y,d,k] of STALLS){const [X,Y]=T(x,y),side=rel(d)%2,w=side?10:40,h=side?40:12,a=STALL[k][0]||'#a87848',b=STALL[k][1]||'#c89868';if(hid(X,Y,cx,cy))continue;R(g,X-cx-w/2-1,Y-cy-h/2-1,w+2,h+2,INK);for(let i=0;i<(side?h:w);i+=4)side?R(g,X-cx-w/2,Y-cy-h/2+i,w,4,i/4%2?a:b):R(g,X-cx-w/2+i,Y-cy-h/2,4,h,i/4%2?a:b)}
  if(D.id==='times'){const q=_p.steps&&_p.steps.v===st.view?_p.steps:_p.steps=Object.assign(redSteps(),{v:st.view});g.drawImage(q.c,q.x-cx,q.y-cy);if(st.min>540&&!st.wet)for(const s of SITTERS){const [x,y]=T(s.x,s.y),c=personT(s.w,aim(0,-1),0,st.season==='winter','sit');g.drawImage(c,Math.round(x-c.width/2)-cx,Math.round(y-c.height/2)-cy)}}
  if(LIRR){const q=_p.rail&&_p.rail.v===st.view?_p.rail:_p.rail={v:st.view,i:bridge()};for(const c of q.i)if(!hid(c.x,c.y,cx-60,cy-60))g.drawImage(c.c,c.x-cx,c.y-cy);commuter(g,cx,cy,null,lit)}
  for(const e of EXTRAS){const [x,y]=T(e.x,e.y);if(hid(x,y,cx,cy))continue;if(e.kind==='game'){R(g,x-cx-8,y-cy-6,16,12,INK);R(g,x-cx-7,y-cy-5,14,10,'#c8c4c0');for(let i=0;i<4;i++)R(g,x-cx-5+i*3,y-cy-1,2,2,i%2?'#d83838':'#f8f0d8')}else {const X=x-cx|0,Y=y-cy|0,k=['#e84858','#4888d8','#58b858'][e.i];disc(g,X,Y,9,INK);disc(g,X,Y,8,tone(k,-.18));for(const j of [-5,5]){disc(g,X+j,Y-5,3,INK);disc(g,X+j,Y-5,2,k)}disc(g,X,Y-1,6,k);R(g,X-3,Y+2,2,2,'#fff');R(g,X+2,Y+2,2,2,'#fff')}}
  for(const q of STRINGS)string(g,q,cx,cy,null,lit)
}
