// ---------- towers, landmarks, inside views and wheels at any angle
const span=(P,y)=>{const X=[];for(let i=0,n=P.length;i<n;i++){const a=P[i],b=P[(i+1)%n];if(a[1]<=y!==b[1]<=y)X.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))}return X.sort((a,b)=>a-b)};
const fillP=(g,P,c,ox=0,oy=0)=>{let a=1e9,b=-1e9;for(const p of P){a=Math.min(a,p[1]);b=Math.max(b,p[1])}g.fillStyle=c;for(let y=Math.round(a);y<Math.round(b);y++){const X=span(P,y+.5);for(let i=0;i+1<X.length;i+=2)g.fillRect(Math.round(X[i])+ox,y+oy,Math.round(X[i+1])-Math.round(X[i]),1)}};
const big=(g,s,x,y,c,k)=>{g.fillStyle=c;for(const ch of s){const b=GL[ch],w=b.length/5;for(let i=0;i<b.length;i++)if(b[i]==='1')g.fillRect(x+i%w*k|0,y+(i/w|0)*k|0,k,k);x+=(w+1)*k}};
const GCT=1035381,CHR=1036156,MET=1085630,OFFICE=/^(O|RC|RB|K|U|L|E|F|V|H|J|Y|G)/;
const wallOf=b=>({1016278:'#dccdaa',1016741:'#dcd4c4',5000063:'#a85440',5000064:'#d8d0c0',1022581:'#686c78'}[b.bin])||b.k||(b.bin===CHR?'#d0ccc8':b.bin===1036152?'#b89870':b.y&&b.y<1945?pick(['#b8a48c','#a88c70','#c8b8a0','#a07058'],rng(b.bin)()):pick(['#8898a0','#7090a0','#a0a098','#607078'],rng(b.bin)()));
function faceT(b,w,h,o){const[c,g]=cv(w,h),wins=[],r=rng(b.bin*3+o.dir*17+w+h),base=wallOf(b),L=rgb(base),blue=L[2]>L[0]+8,glass=b.bin!==MET&&(b.y>=1945||!b.y&&(blue||L[0]<80)),d1=tone(base,-.16),dk=tone(base,-.4),li=tone(base,.35),gr=o.tier?0:26,n=Math.max(1,Math.floor((h-gr-5)/9)),y0=h-gr-n*9;
  R(g,0,0,w,h,base);
  if(b.bin===MET){for(let i=0;i<n;i++)for(let x=2;x<w-4;x+=6){R(g,x,y0+i*9+2,4,6,'#485868');R(g,x,y0+i*9+2,4,1,'#283848');wins.push([x,y0+i*9+2,4,6,r(),0])}R(g,0,0,w,12,tone(base,.15));for(const q of[.33,.66])R(g,0,h*q|0,w,5,'#484c54');if(o.tier&&w>200&&h>60)big(g,'METLIFE',w/2-56|0,1,'#f8f8f8',4)}
  else if(glass){const G=blue?base:L[0]<80?'#384048':tone(base,-.45),G2=tone(G,.28),mu=blue?tone(base,.4):base;R(g,0,y0,w,n*9,G);for(let i=0;i<n;i++)for(let x=1;x<w-3;x+=8){const y=y0+i*9,q=r(),u=((x+i*13)%130)/130;if(u<.22)R(g,x,y+1,7,6,G2);else if(q<.1)R(g,x,y+1,7,3,tone(G,.45));else if(q<.2)R(g,x,y+1,7,6,tone(G,-.2));wins.push([x,y+2,7,5,r(),0])}for(let i=0;i<=n;i++)R(g,0,y0+i*9-1,w,blue?1:3,mu);for(let x=0;x<w;x+=blue?8:16)R(g,x,0,1,h-gr,mu);R(g,0,0,w,4,mu);R(g,0,0,w,1,tone(mu,.5))}
  else if(b.bin!==1036151&&(b.bin===CHR||rng(b.bin+8)()<.62)){const sty=b.bin===CHR?0:b.bin%3,p=sty===0?11:sty===1?15:12,ww=sty===0?5:sty===1?4:8,m=Math.max(1,Math.floor((w-4)/p)),x0=(w-m*p)>>1,sp=sty===0?tone(base,-.55):tone(base,-.24),ch=b.bin===CHR;
    for(let k=0;k<m;k++){const x=x0+k*p+(p-ww>>1);if(sty===0){R(g,x,5,ww,h-gr-6,sp);R(g,x-2,5,1,h-gr-6,tone(base,.25));R(g,x+ww+1,5,1,h-gr-6,tone(base,-.2))}for(let i=0;i<n;i++){const y=y0+i*9+2;for(const q of sty===1?[-3,3]:[0]){R(g,x+q,y,ww,6,r()<.5?'#384c64':'#30405c');R(g,x+q,y,ww,1,'#1c2838');if(r()<.22)R(g,x+q,y,ww,3,'#d8d0bc');if(sty===2)R(g,x+q+4,y,1,6,tone(base,-.1));wins.push([x+q,y,ww,6,r(),0])}if(sty===1)R(g,x-4,y+6,p-3,1,tone(base,.28))}}
    if(sty===2)for(let i=0;i<n;i+=4)R(g,0,y0+i*9,w,2,tone(base,.22));if(sty===1)for(let i=0;i<n;i+=6)R(g,0,y0+i*9-1,w,1,d1);if(ch){for(let y=8;y<h-gr;y+=27)for(const e of[0,w-14])if(w>60)R(g,e,y,14,4,'#706c78')}
    R(g,0,0,w,4,li);R(g,0,4,w,1,dk);for(let x=3;x<w-4;x+=sty===2?18:9){R(g,x,1,3,3,tone(base,-.3))}}
  else{const p=8,m=Math.max(1,Math.floor((w-4)/p)),x0=(w-m*p)>>1;for(let i=0;i<n;i++)for(let k=0;k<m;k++){const x=x0+k*p+2,y=y0+i*9+2;R(g,x,y-2,4,9,d1);R(g,x,y,4,6,r()<.5?'#384c64':'#30405c');R(g,x,y,4,1,'#1c2838');if(r()<.25)R(g,x,y,4,3,'#d8d0bc');wins.push([x,y,4,6,r(),0])}
    for(let k=0;k<=m;k++){const x=x0+k*p-1;R(g,x,0,k%3?1:2,h-gr,tone(base,k%3?.14:.28));if(k%3===0)R(g,x+2,3,1,h-gr-3,d1)}R(g,0,0,w,3,li);R(g,0,3,w,1,dk);for(let x=x0;x<w-5;x+=p*3){R(g,x,0,5,6,li);R(g,x+2,1,1,6,dk)}}
  R(g,0,0,1,h,li);R(g,w-1,0,1,h,dk);
  if(gr){const y=h-gr,st=glass?'#586068':tone(base,-.2);R(g,0,y,w,gr,st);R(g,0,y,w,2,li);R(g,0,h-3,w,3,'#403c44');for(let x=5;x<w-14;x+=18){R(g,x,y+5,13,17,'#283c54');R(g,x,y+5,13,2,'#101c2c');for(let i=0;i<6;i++)R(g,x+9-i,y+9+i,1,1,'#88a8c0');wins.push([x,y+5,13,17,.03+r()*.3,0])}
    if(w>60){const x=w/2-14|0;R(g,x-3,y+1,34,25,glass?'#c0c8cc':'#c09848');R(g,x,y+4,28,22,'#182838');R(g,x+1,y+5,26,3,'#f8d888');for(const q of[2,16]){R(g,x+q,y+11,10,14,'#486880');R(g,x+q+4,y+11,2,14,'#c0a060')}wins.push([x,y+4,28,21,.02,3])}
    for(const s of o.shops||[])shopfront(g,wins,s,Math.max(0,s.x-s.w/2|0),Math.min(w,s.w)|0,h,r,o.season)}
  return[c,wins]}
// Grand Central's 42nd Street front
function faceGC(b,w,h,o){const[c,g]=cv(w,h),wins=[],S='#c8baa0',li='#e8dcc4',d='#a09078',dk='#685c50',r=rng(5);R(g,0,0,w,h,S);for(let y=2;y<h;y+=6){R(g,0,y,w,1,tone(S,-.08));for(let x=(y%12)*2;x<w;x+=24)R(g,x,y,1,6,tone(S,-.08))}
  R(g,0,0,w,4,li);R(g,0,4,w,2,d);R(g,0,16,w,3,li);R(g,0,19,w,2,dk);for(let x=2;x<w;x+=6)R(g,x,21,3,2,d);
  const gate=o.dir===3&&w>300,y1=h-34;if(gate){const m=w/2,aw=66,gap=112;const s='GRAND CENTRAL TERMINAL';txt(g,s,m-tw(s)/2|0,10,'#504438');
    for(const k of[-1,0,1]){const x=m+k*gap-aw/2|0,top=34;R(g,x-6,top-2,aw+12,y1-top+2,li);for(let y=top;y<y1;y++){const q=y-top<aw/2?Math.sqrt(Math.max(0,1-((aw/2-(y-top))/(aw/2))**2))*aw/2|0:aw/2;R(g,m+k*gap-q,y,q*2,1,'#304860')}for(let i=0;i<6;i++)R(g,x+i*(aw/5)-1,top+(i===0||i===5?30:6),2,y1-top-(i===0||i===5?30:6),'#506858');for(let y=top+18;y<y1;y+=12)R(g,x+2,y,aw-4,1,'#506858');for(let y=top+3;y<y1-3;y+=7){const u=y-top<aw/2?Math.sqrt(Math.max(0,1-((aw/2-(y-top))/(aw/2))**2))*aw/2|0:aw/2-3;if(u>4)for(const e of[-1,0,1]){const a=Math.max(-u+2,e*20-9),z=Math.min(u-2,e*20+9);if(z-a>3)wins.push([m+k*gap+a|0,y,z-a|0,5,.02,5])}}}
    for(const k of[-1.5,-.5,.5,1.5])for(const e of[-9,3]){const x=m+k*gap+e|0;R(g,x,28,8,y1-28,li);R(g,x+5,28,3,y1-28,d);R(g,x+2,30,1,y1-32,'#fff4dc');R(g,x-1,25,10,4,li);R(g,x-1,y1-4,10,4,d)}
    for(const e of[0,w-120|0])for(let i=0;i<4;i++)for(let j=0;j<3;j++){const x=e+14+i*26,y=32+j*32;R(g,x-2,y-3,14,3,li);R(g,x,y,10,18,'#384c64');R(g,x,y,10,2,'#1c2838');R(g,x+5,y,1,18,'#605040');wins.push([x,y,10,18,.2+r()*.5,0])}}
  else for(let x=8;x<w-14;x+=22)for(let y=30;y<y1-12;y+=30){R(g,x-2,y-3,14,3,li);R(g,x,y,10,20,'#384c64');R(g,x,y,10,2,'#1c2838');R(g,x+5,y,1,20,'#605040');wins.push([x,y,10,20,.2+r()*.6,0])}
  R(g,0,y1,w,3,li);R(g,0,y1+3,w,1,dk);R(g,0,h-3,w,3,dk);for(let x=6;x<w-16;x+=22){R(g,x,y1+9,15,22,'#203040');R(g,x,y1+9,15,4,'#a87838');R(g,x+7,y1+13,1,18,'#a87838');wins.push([x,y1+13,15,17,.02,3])}for(const s of o.shops||[])if(Math.abs(s.x-w/2)>150)shopfront(g,wins,s,Math.max(0,s.x-s.w/2|0),Math.min(w,s.w)|0,h,r,o.season);return[c,wins]}
// the Park Avenue Viaduct, one length at a time
function deck(w,d,h,front,label){const[c,g]=cv(w,d+h),win=0;R(g,0,0,w,d,'#58585f');for(let i=0;i<w*d/30;i++)R(g,N1(i,w)*w,N1(i,d)*d,2,1,i%2?'#50505a':'#64646c');for(const s of front?[[0,0,5,d],[w-5,0,5,d]]:[[0,0,w,5],[0,d-5,w,5]])R(g,...s,'#b8ac98');if(front){R(g,(w>>1)-1,0,1,d,'#e0b040');R(g,(w>>1)+1,0,1,d,'#e0b040');for(let y=2;y<d;y+=8)for(const x of[1,w-3])R(g,x,y,2,3,'#7c7468')}else{R(g,0,(d>>1)-1,w,1,'#e0b040');R(g,0,(d>>1)+1,w,1,'#e0b040')}
  R(g,0,d,w,h,'#48584c');R(g,0,d,w,3,'#90a490');R(g,0,d+3,w,2,'#304038');for(let x=0;x<w;x++){const u=Math.abs(x/w-.5)*2,t=8+u*u*(h-14)|0;g.clearRect(x,d+t,1,h-t);R(g,x,d+t-2,1,2,'#7c9480')}if(label){const s='PERSHING SQUARE';R(g,w/2-tw(s)/2-3,d+3,tw(s)+6,8,'#284038');txt(g,s,w/2-tw(s)/2|0,d+5,'#f0e8d0')}return c}
// Mercury, Hercules, Minerva and the clock
function mercury(){
  const [c,g]=cv(120,54),light='#fff0d4',stone='#d9cdb4',mid='#b8a990',shade='#89775e';
  const stroke=(x,y,X,Y,w,col)=>{
    const n=Math.max(Math.abs(X-x),Math.abs(Y-y),1);
    for(let i=0;i<=n;i++)R(g,Math.round(x+(X-x)*i/n),Math.round(y+(Y-y)*i/n),w,w,col)
  };
  function limb(x,y,u,v,r){
    stroke(x,y,u,v,r,shade);stroke(x,y,u,v,r-1,stone);stroke(x,y,u,v,1,light)
  }
  for(const side of [0,1]){
    g.save();if(side){g.translate(120,0);g.scale(-1,1)}
    // Drapery and seated figures flanking the dial.
    for(let i=0;i<8;i++){
      R(g,11+i*3,44-i*2,36-i*2,5,mid);
      R(g,12+i*3,44-i*2,28-i*2,1,light)
    }
    limb(25,33,24,24,9);limb(27,34,37,34,7);limb(38,34,44,43,5);
    limb(23,26,19,35,4);limb(19,35,12,42,4);
    limb(30,25,34,30,4);limb(34,30,42,27,4);
    disc(g,28,21,5,mid);R(g,25,18,6,6,stone);R(g,30,21,3,2,stone);
    R(g,25,18,6,2,light);R(g,29,20,2,1,shade);
    if(side){limb(24,16,29,15,4);stroke(24,14,20,20,2,mid);limb(42,23,32,24,3)}
    else {R(g,27,24,4,3,mid);limb(16,34,14,46,3)}
    for(let i=0;i<4;i++)stroke(27+i*3,37,22+i*5,45,1,shade);
    // The central figure stands above the glass clock.
    limb(58,20,53,30,5);limb(54,31,49,35,4);
    g.restore()
  }
  limb(56,11,56,21,8);limb(55,11,46,17,4);limb(46,17,38,15,3);
  limb(62,11,70,16,4);limb(70,16,74,10,3);
  stroke(73,6,74,26,2,mid);stroke(70,5,76,10,1,light);stroke(76,5,70,10,1,stone);
  disc(g,60,7,4,stone);R(g,57,4,6,2,light);R(g,57,7,3,1,shade);
  for(const s of [-1,1])for(let j=0;j<3;j++)stroke(59+s*3,5+j,59+s*(7-j),1+j,1,light);
  R(g,9,46,102,7,mid);R(g,9,46,102,2,light);R(g,9,51,102,1,shade);
  disc(g,60,40,13,shade);disc(g,60,39,12,light);disc(g,60,40,10,'#a97531');
  disc(g,60,40,9,'#f6d27a');disc(g,60,40,8,'#584435');
  return outline(c)
}
function crown(W){const n=7,st=17,H=n*st+62,[c,g]=cv(W+28,H+92),cx=(W+28)/2|0,S='#b8c4d0',li='#f4f8fc',d='#7c8898',dd='#505c70',wins=[],by=H+92,top=by-(n-1)*st-40;
  for(let y=0;y<100;y++){const q=Math.max(1,(100-y)/13|0);R(g,cx-q,top+8-y,q*2+1,1,S);R(g,cx-q,top+8-y,1,1,li);R(g,cx+q,top+8-y,1,1,d)}
  for(let k=n-1;k>=0;k--){const w=W*(1-k*.128),t=by-k*st,h=k===n-1?46:52+(n-k)*2;for(let y=0;y<h;y++){const q=Math.sqrt(1-(y/h)**2)*w/2|0;if(q<1)continue;R(g,cx-q,t-y,q*2,1,S);R(g,cx-q,t-y,2,1,li);R(g,cx-q+2,t-y,1,1,dd);R(g,cx+q-2,t-y,2,1,d);R(g,cx+q-3,t-y,1,1,dd)}
    for(let i=0;i<=80;i++){const a=i/80*Math.PI,C=Math.cos(a),s=Math.sin(a);R(g,cx+C*(w/2-1),t-s*(h-1),2,2,li);R(g,cx+C*(w/2-5),t-s*(h-5),2,1,dd)}
    const m=Math.max(3,11-k);for(let i=0;i<m;i++){const a=(i+.5)/m*Math.PI,x=cx+Math.cos(a)*(w/2-11)|0,y=t-Math.sin(a)*(h-12)|0;if(y>t-5)continue;for(let j=0;j<7;j++)R(g,x-(j>>1),y-3+j,(j>>1)*2+1,1,'#283850');wins.push([x-2,y,5,4,.1,4]);wins.push([x-1,y-3,3,3,.1,4])}}
  for(const s of[-1,1]){const x=cx+s*(W/2);R(g,s>0?x:x-12,by-8,12,4,li);R(g,s>0?x:x-12,by-4,12,2,d);R(g,s>0?x+9:x-13,by-11,4,5,S)}return[outline(c),wins]}

// ---------- schools: classrooms with blackboards, a library, a lunchroom and an art room
const isSchool=b=>/^W/.test(b.c)&&!/Comfort Station/i.test(b.n||'')&&b.bin!==4619850;
// How full a school is: classes, then after-school programs, then nobody. Closed on weekends and in summer
function schoolFull(){const h=st.min/60,d=st.day?new Date(st.year||2026,0,st.day).getDay():1;if(st.season==='summer'||d===0||d===6)return 0;return h>=8+1/3&&h<14+2/3?1:h>=14+2/3&&h<18?.35:0}
function classrooms(g,b,P,{x0,x1,y0,y1,ox,oy,r,full}){
  const old=/^W[5-7]/.test(b.c),RW=138,RH=118,ok=(x,y,w,h)=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].every(([a,q])=>{const X=span(P,q);for(let i=0;i+1<X.length;i+=2)if(a>X[i]+4&&a<X[i+1]-4)return 1;return 0}),
    at=(p,d,x,y,pose)=>g.drawImage(person(p,d,0,0,pose),x+ox-12|0,y+oy-(pose?26:30)|0),kid=(x,y,d,pose)=>at(who(b.bin%9999+x*7+y|0,{hat:0,bag:0,...old?{}:{kid:1,beard:0}}),d,x,y,pose),teacher=(x,y)=>at(who(b.bin%9999+x*5+y|0,{hat:0,bag:0}),0,x,y,''),
    box=(x,y,w,h,c)=>R(g,x+ox|0,y+oy|0,w,h,c),desk=(x,y)=>{box(x,y,20,7,'#d8a860');box(x,y,20,2,'#f0cc88');box(x,y+7,2,5,'#8890a0');box(x+18,y+7,2,5,'#8890a0');box(x+4,y+2,7,4,'#f8f8f0');box(x+13,y+3,4,1,pick(TOPS,r()))},
    shelf=(x,y)=>{box(x,y,24,19,'#805030');for(const v of[2,11])for(let i=0;i<7;i++)box(x+2+i*3,y+v,2,6,pick(TOPS,r()));box(x,y+8,24,2,'#a87848')};
  const cols=Math.max(1,Math.round((x1-x0-8)/RW)),rows=Math.max(1,Math.round((y1-y0-10)/RH)),w=(x1-x0-8)/cols,h=(y1-y0-10)/rows;let n=0;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const X=Math.round(x0+4+i*w),Y=Math.round(y0+4+j*h),mx=Math.round(X+w/2);if(!ok(mx-8,Y+h/2-8,16,16))continue;
    // the wall between rooms, with a doorway, and the wall at the front that holds the blackboard
    if(j)for(let x=X;x<X+w;x++)if(ok(x,Y-12,1,14)){box(x,Y-14,1,14,'#c8d0b0');box(x,Y-14,1,2,'#f0f0dc');box(x,Y-2,1,2,'#98a080')}
    if(i)for(let y=Y;y<Y+h-34;y++)if(ok(X-1,y,3,1)){box(X-1,y-8,3,9,'#a8b090');box(X-1,y-8,3,1,'#f0f0dc')}
    const k=n++,kind=k%7===2?'library':k%7===4?'lunch':k%7===5?'art':'class',on=q=>r()<q*full;
    const front=(d=0)=>ok(mx-34,Y+4,68,8)&&!d;
    if(kind==='class'&&w>84){
      if(front()){box(mx-33,Y-13,66,13,'#805030');box(mx-31,Y-11,62,9,'#285040');txt(g,pick(old?['MIDTERM FRI','CHAPTER 6','QUIZ TODAY']:['ABC 123','1 2 3 4 5','READ PG 12','HELLO','CAT HAT BAT','MAPS TODAY','QUIZ FRI'],(k*3%7+.5)/7),mx+ox-26|0,Y+oy-10|0,'#e8f0e0');box(mx-31,Y-2,62,1,'#d8a860')}
      box(mx+18,Y+15,26,9,'#905830');box(mx+18,Y+15,26,2,'#b88048');box(mx+22,Y+11,5,5,'#d83838');box(mx+36,Y+9,6,6,'#4888c0');box(mx+38,Y+11,2,2,'#58a048');if(full)teacher(mx-6,Y+32);
      for(let y=Y+42;y<Y+h-24;y+=30)for(let x=X+12;x<X+w-24;x+=28){if(!ok(x,y,22,24))continue;desk(x,y);if(on(.88))kid(x+10,y+24,2,'sit');else box(x+5,y+13,10,6,'#4878a8')}
    }else if(kind==='library'){
      for(let x=X+8;x<X+w-28;x+=26)if(ok(x,Y+2,24,18))shelf(x,Y+1);const a=mx-34,c=Y+26,H=ok(a,c,68,40)?40:28;if(ok(a,c,68,H)){box(a,c,68,H,'#b84848');box(a+3,c+3,62,H-6,'#e0a850');box(a+7,c+7,54,H-14,'#4878a8');if(full)teacher(mx,c+16);for(let q=0;q<5;q++)if(on(.9))kid(a+8+q*13,c+H+(q%2)*3,2,'sit')}
    }else if(kind==='lunch'){
      for(let y=Y+20;y<Y+h-30;y+=40)if(ok(X+14,y,w-32,26)){for(let x=X+20;x<X+w-24;x+=20)if(on(.7))kid(x+4,y+4,0,'sit');box(X+14,y,w-32,9,'#e8e4d8');box(X+14,y+9,w-32,2,'#a8a498');for(let x=X+20;x<X+w-28;x+=20){box(x,y+3,10,4,pick(['#d86048','#58a048','#e0b040'],r()));box(x+11,y+2,2,4,'#f8f8f8')}for(let x=X+24;x<X+w-24;x+=20)if(on(.6))kid(x+4,y+26,2,'sit')}
    }else if(kind==='art'){
      for(let y=Y+20;y<Y+h-34;y+=38)for(let x=X+14;x<X+w-26;x+=36){if(!ok(x,y,22,30))continue;box(x+2,y+14,2,9,'#805030');box(x+16,y+14,2,9,'#805030');box(x,y-2,20,17,'#a87848');box(x+2,y,16,13,'#f8f8f0');const c=pick(TOPS,r());box(x+4,y+6,12,5,c);box(x+10,y+2,4,4,'#f0c038');if(on(.8))kid(x+10,y+36,2,'')}
    }
    if(ok(X+6,Y+h-32,12,24)&&kind!=='lunch'){box(X+7,Y+h-20,8,8,'#a86848');box(X+4,Y+h-32,14,12,'#488848');box(X+6,Y+h-31,5,4,'#70b060')}
  }}

// ---------- a building with its upper floors lifted off
function inside(b,P,o){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of P){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}const wh=17,[c,g]=cv(x1-x0+8,y1-y0+wh+14),ox=4-x0,oy=wh+6-y0,r=rng(b.bin+3),n=x1-x0,sh=b.shops[0],cl=b.c,home=/^[ABCDRSZ]/.test(cl)&&!/^R[BCK]/.test(cl),kd=b.bin===GCT?'gct':/^M/.test(cl)?'church':isSchool(b)?'school':sh&&n<420?'shop':home?'home':'office',kk=sh?KIND[sh[5]]:'';
  const fl={school:'#d0bc90',gct:'#d8ccb0',church:'#a87850',shop:pick(['#c8a878','#d0c8b8','#a87850','#b8b0a8'],r()),home:pick(['#b88858','#a87848','#c89868'],r()),office:pick(['#b8b8bc','#8898a0','#a8a090','#c0b8a8'],r())}[kd],wl=kd==='home'?pick(['#d8c8a8','#b8c8b8','#c8b0a8','#a8b8c8'],r()):kd==='shop'?pick(['#e8dcc8','#b86050','#508078','#d8b060'],r()):'#d8d4cc';
  fillP(g,P,fl,ox,oy);const wood=kd==='home'||kd==='church';for(let y=Math.round(y0)+2;y<y1-1;y+=wood?5:12){const X=span(P,y+.5);for(let i=0;i+1<X.length;i+=2){R(g,X[i]+ox,y+oy,X[i+1]-X[i],1,tone(fl,-.13));if(wood)for(let x=X[i]+(y*7%23);x<X[i+1]-1;x+=23)R(g,x+ox,y+oy,1,5,tone(fl,-.13))}}if(!wood)for(let x=Math.ceil(x0/12)*12;x<x1;x+=12)for(let y=Math.round(y0);y<y1;y++){const X=span(P,y+.5);for(let i=0;i+1<X.length;i+=2)if(x>X[i]&&x<X[i+1])R(g,x+ox,y+oy,1,1,tone(fl,-.1))}
  // the far wall, seen from inside, and a low edge all round
  const tp=new Float32Array(n+1).fill(1e9),pr=new Float32Array(n+1).fill(-1e9);P.forEach((a,i)=>{const q=P[(i+1)%P.length];if(a[0]===q[0]){for(let y=Math.min(a[1],q[1]);y<Math.max(a[1],q[1]);y++){R(g,a[0]+ox-(q[1]>a[1]?2:0),y+oy-6,3,7,tone(wl,-.35));R(g,a[0]+ox-(q[1]>a[1]?2:0),y+oy-6,3,1,tone(wl,.3))}return}const lo=Math.min(a[0],q[0]),hi=Math.max(a[0],q[0]);for(let x=lo;x<hi;x++){const y=a[1]+(x+.5-a[0])*(q[1]-a[1])/(q[0]-a[0]),k=x-x0|0;tp[k]=Math.min(tp[k],y);pr[k]=Math.max(pr[k],y)}});
  for(let i=0;i<n;i++){const y=Math.round(tp[i])+oy;R(g,i+4,y-wh,1,wh+1,wl);R(g,i+4,y-wh,1,2,tone(wl,.5));R(g,i+4,y-2,1,2,tone(wl,-.35));if(i%46>30&&i%46<40&&kd!=='gct'){R(g,i+4,y-13,1,8,i%46===31||i%46===39?'#604830':pick(['#5888a8','#c87850','#68a068'],N1(i/46|0,b.bin)))}}
  const ok=(x,y,w,h)=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].every(([a,q])=>{const X=span(P,q);for(let i=0;i+1<X.length;i+=2)if(a>X[i]+4&&a<X[i+1]-4)return 1;return 0}),put=(q,x,y)=>g.drawImage(q,x+ox|0,y+oy|0),sit=(x,y,d=0)=>put(person(who(b.bin%9999+x*7+y|0,{hat:0,bag:0}),d,0,0,'sit'),x-12,y-26),stand=(x,y,d=0)=>put(person(who(b.bin%9999+x*5+y|0),d,0,0),x-12,y-30);
  if(kd==='gct'){const mx=(x0+x1)/2,my=y1-150;for(let y=-26;y<=26;y++){const q=Math.sqrt(676-y*y)|0;R(g,mx-q+ox,my+y*.7+oy,q*2,2,'#c8b890')}R(g,mx-14+ox,my-12+oy,28,18,INK);R(g,mx-13+ox,my-11+oy,26,16,'#c09848');R(g,mx-13+ox,my-11+oy,26,3,'#f0d088');R(g,mx-11+ox,my-6+oy,22,6,'#304860');R(g,mx-2+ox,my-22+oy,4,11,'#c09848');R(g,mx-5+ox,my-31+oy,10,10,'#f0d088');R(g,mx-3+ox,my-29+oy,6,6,'#f8f8f0');R(g,mx+ox,my-28+oy,1,3,INK);for(let i=0;i<90;i++){const x=x0+20+r()*(n-40),y=y0+20+r()*(y1-y0-40);if(ok(x-6,y-4,12,6)&&Math.hypot(x-mx,y-my)>34)stand(x|0,y|0,r()*4|0)}}
  else if(kd==='school')classrooms(g,b,P,{x0,x1,y0,y1,ox,oy,r,full:o.full??1});
  else{const sx=kd==='office'?34:30,sy=kd==='church'?22:32;let lift=0;for(let y=Math.round(y0)+12;y<y1-24;y+=sy)for(let x=Math.round(x0)+8;x<x1-24;x+=sx){if(!ok(x,y,26,22)||r()<.16)continue;const X=x+ox,Y=y+oy,q=r();
    if(kd==='church'){R(g,X,Y+8,28,6,'#704020');R(g,X,Y+8,28,2,'#986038');if(q<.2)sit(x+14,y+9,2)}
    else if(kd==='office'){if(!lift&&y>y0+(y1-y0)*.35){lift=1;for(let i=0;i<3;i++){R(g,X+i*11,Y-6,10,18,'#586068');R(g,X+i*11+1,Y-3,8,15,'#a8b0b8');R(g,X+i*11+5,Y-3,1,15,'#586068')}continue}if(q<.7){R(g,X+2,Y+8,22,8,'#b08858');R(g,X+2,Y+8,22,2,'#d0a878');R(g,X+2,Y+16,22,3,'#705030');R(g,X+9,Y+1,8,7,INK);R(g,X+10,Y+2,6,5,'#68b0d8');if(q<.42)sit(x+13,y+6)}else if(q<.8){R(g,X+8,Y+10,7,8,'#a86848');R(g,X+5,Y,13,11,'#488848');R(g,X+7,Y+1,5,4,'#70b060')}else if(q<.9){R(g,X+2,Y+4,20,12,'#4870a0');R(g,X+2,Y+4,20,3,'#6890c0');R(g,X+2,Y+13,20,3,'#305078')}else stand(x+13,y+18,r()*4|0)}
    else if(kd==='shop'){if(/cafe|restaurant|bar|quick/.test(kk)){if(q<.82){R(g,X+7,Y+6,13,9,'#a86838');R(g,X+7,Y+6,13,2,'#d09860');R(g,X+12,Y+15,3,5,'#604028');R(g,X+9,Y+8,3,2,'#f8f8f0');R(g,X+15,Y+9,2,2,'#d04838');if(q<.5)sit(x+3,y+14,1);if(q>.2&&q<.6)sit(x+24,y+14,3)}else stand(x+12,y+18)}else{if(q<.75){R(g,X+2,Y,24,18,'#786048');for(const v of[2,10])for(let i=0;i<7;i++)R(g,X+3+i*3+(i>3?1:0),Y+v,2,5,pick(TOPS,r()));R(g,X+2,Y+7,24,1,'#a88868');R(g,X+2,Y+15,24,1,'#a88868')}else stand(x+13,y+18,r()*4|0)}}
    else if(q<.2){R(g,X+3,Y,16,22,'#f0ece0');R(g,X+3,Y+8,16,14,pick(TOPS,r()));R(g,X+5,Y+2,12,5,'#ffffff');R(g,X+3,Y-3,16,4,'#805030')}else if(q<.4){const k=pick(['#a04848','#486890','#688858','#a88858'],r());R(g,X+1,Y+2,24,7,tone(k,-.2));R(g,X+1,Y+8,24,8,k);R(g,X+1,Y+8,24,2,tone(k,.3));if(q<.3)sit(x+12,y+12)}else if(q<.55){R(g,X+5,Y+5,16,11,'#a87040');R(g,X+5,Y+5,16,2,'#c89868');R(g,X+9,Y+7,5,3,'#e8e0d0')}else if(q<.68){R(g,X+2,Y-2,20,14,'#704828');for(let i=0;i<8;i++)R(g,X+3+i*2+(i>>2),Y,2,5,pick(TOPS,r()));for(let i=0;i<8;i++)R(g,X+3+i*2+(i>>2),Y+6,2,5,pick(TOPS,r()))}else if(q<.8){R(g,X,Y+2,25,16,pick(['#b04848','#4868a0','#c89848'],r()));R(g,X+3,Y+5,19,10,'#e8d8b8');if(q<.74){const m=critter('cat'+(q*50|0)%3,1,0);g.drawImage(m,X+7,Y+4)}}else if(q<.88){R(g,X+3,Y,9,16,'#e8ecf0');R(g,X+3,Y+6,9,1,'#a0a8b0');R(g,X+13,Y+5,11,11,'#d8d8d0');R(g,X+14,Y+6,3,3,INK);R(g,X+19,Y+6,3,3,INK)}else stand(x+12,y+18,r()*4|0)}}
  for(let i=0;i<n;i++){const y=Math.round(pr[i])+oy;R(g,i+4,y-5,1,6,tone(wallOf(b),-.12));R(g,i+4,y-6,1,2,tone(wallOf(b),.4))}
  return{c,x:x0-4,y:y0-wh-6}}
const N1=(a,b)=>{let h=Math.imul(a+7,374761393)+Math.imul(b,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};

// ---------- wheels at any angle: thin slices stacked up
const CLEN={sedan:37,suv:38,van:44,truck:62,bus:96,taxi:37,school:78};
function carA(kind,col,a){const q=((Math.round(a/(Math.PI/12))%24)+24)%24,k='ca'+kind+col+q;if(_p[k])return _p[k];a=q*Math.PI/12;const L=CLEN[kind]||37,W=L>50?20:16,big=L>50||kind==='van',hb=big?4:7,ht=big?(L>50?24:18):13,M=Math.ceil(Math.hypot(L,W))+4,[c,g]=cv(M,M+ht),cx=M/2,cy=M/2+ht,b=kind==='bus'?'#2868b8':col,C=Math.cos(a),S=Math.sin(a),box=(u0,u1,v0,v1,z,cl)=>fillP(g,[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>[cx+u*C-v*S,cy+(u*S+v*C)*TILT/7-z]),cl),l=L/2,w=W/2;
  for(let z=0;z<3;z++)for(const u of[-l*.62,l*.62])for(const v of[-w+1,w-3])box(u-3,u+3,v-1,v+3,z,'#201820');
  for(let z=2;z<=hb;z++)box(-l,l,-w,w,z,z<4?tone(b,-.32):z===hb?tone(b,.18):b);for(const v of[-w+1,w-4]){box(l-2,l+1,v,v+3,5,'#f8f0b0');box(-l-1,-l+2,v,v+3,5,'#d83030')}
  const f=big?[-l,kind==='truck'?l*.42:l]:[-l*.78,l*.42];for(let z=hb+1;z<=ht;z++){const m=(z-hb)/(ht-hb),win=kind==='truck'?0:big?m>.35&&m<.8:m<.85;box(f[0]+(big?0:z-hb),f[1]-(big?0:z-hb),-w+(big?0:1),w-(big?0:1),z,z===ht?(kind==='bus'?'#d8e0e8':tone(b,.3)):win?(z%2||big?'#385070':'#486888'):b)}if(kind==='truck')for(let z=hb;z<17;z++)box(l*.48,l,-w,w,z,z>9&&z<15?'#385070':'#e8e8e0');if(kind==='taxi')for(let z=ht;z<ht+3;z++)box(-7,1,-3,3,z,'#f8f8e0');
  const o=outline(c);o.ax=cx+1;o.ay=cy+1;return _p[k]=o}

// ---------- street furniture of Midtown and the Village
function cart(kind){const[c,g]=cv(40,44),[a,b]={halal:['#d83838','#f0c838'],hotdog:['#3868b8','#f0c030'],coffee:['#388060','#f0e8d8'],fruit:['#58a048','#e85838']}[kind]||['#c84878','#f0e8d8'];for(let i=0;i<11;i++)R(g,19-i*1.7,1+i,2+i*3.4,1,(i/3|0)%2?b:a);R(g,2,12,36,2,tone(a,-.3));R(g,19,12,2,14,'#a0a0a8');R(g,5,25,30,13,'#d0d4d8');R(g,5,25,30,2,'#f8f8f8');R(g,5,35,30,3,'#888c98');R(g,7,28,14,6,a);txt(g,kind==='halal'?'HAL':kind==='fruit'?'FRT':'HOT',8,29,'#fff');for(const x of[7,28]){R(g,x,37,5,6,INK);R(g,x+1,39,3,2,'#a8a8a8')}for(let i=0;i<5;i++)R(g,23+i*2,23,2,2,pick(['#e04838','#f0c030','#c88838'],i/5));return outline(c)}
// Shared route colors for the subway stairs, elevated entrances and platforms.
function routeBadge(g,l,x,y,r){
  const color='123'.includes(l)?'#e03830':'456'.includes(l)?'#189050':l==='7'?'#ac45b0':
    'ACE'.includes(l)?'#3058b0':'BDFM'.includes(l)?'#ef7228':'NQRW'.includes(l)?'#f8c830':
    'JZ'.includes(l)?'#986039':l==='G'?'#88bf42':l==='L'?'#9da4a9':'#747980';
  disc(g,x,y,r,color);
  txt(g,l,x-Math.ceil(tw(l)/2),y-3,'NQRWL'.includes(l)?'#181820':'#fff')
}
function stairs(lines){
  const routes=lines.split(' '),cols=Math.min(routes.length,6),rows=Math.ceil(routes.length/cols);
  const [c,g]=cv(cols===6?52:46,40+8*(rows-1));g.translate((c.width-46)/2,8*(rows-1));
  const G='#2c6048';R(g,3,16,38,20,'#282430');for(let i=0;i<7;i++)R(g,5,18+i*2.6,34,1,i%2?'#686470':'#504c58');for(let x=2;x<43;x+=4)R(g,x,12,1,14,G);R(g,1,11,42,2,'#408868');for(const x of[1,41]){R(g,x,10,2,27,G);R(g,x-2,4,6,6,'#48a868');R(g,x-1,5,2,2,'#c0f0c8')}const left=23-cols*4;
  R(g,left-2,2-rows*8+8,cols*8+3,rows*8+1,'#181820');
  routes.forEach((l,i)=>routeBadge(g,l,left+3+i%cols*8,6+(1-rows+Math.floor(i/cols))*8,3));
  return outline(c)}
function steamer(){const[c,g]=cv(12,40);for(let y=8;y<38;y++)R(g,2,y,8,1,(y/6|0)%2?'#e87030':'#f0f0e8');R(g,2,8,2,30,'rgba(255,255,255,.25)');R(g,1,6,10,3,'#c0b8b0');R(g,0,36,12,4,'#484048');return outline(c)}
function figure(sit){const[c,g]=cv(12,28),a='#f4f4f4',b='#c0c4d0',d='#9098a8';R(g,4,1,5,6,a);R(g,8,2,1,5,b);R(g,5,4,1,1,d);R(g,7,4,1,1,d);R(g,5,7,3,1,b);R(g,2,8,8,sit?8:9,a);R(g,8,8,2,sit?8:9,b);R(g,1,9,2,6,a);R(g,3,12,6,1,b);if(sit){R(g,2,16,8,3,b);R(g,2,19,3,7,a);R(g,7,19,3,7,b)}else{R(g,3,17,3,9,a);R(g,7,17,2,9,b);R(g,6,17,1,9,d)}return outline(c,'#687088')}
function flagpole(){const[c,g]=cv(20,46);R(g,2,2,2,44,'#a0a8b0');['#e03838','#f08830','#f8d838','#48a048','#3868c8','#8048a8'].forEach((k,i)=>{R(g,4,3+i*2,14,2,k);R(g,9,3+i*2+(i===5?1:0),4,1,tone(k,-.15))});return outline(c)}
