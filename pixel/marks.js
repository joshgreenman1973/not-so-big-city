// ---------- the second batch: landmarks drawn whole, and what goes on around them
const MARKS=[],EV=[],zz=h=>h<=20?h:20+(h-20)*.42,bx=(x0,y0,x1,y1,z0,z1,top,side,o)=>[boxAt(x0,y0,x1,y1),z0,z1,top,side,o];
const skip=(bin,free)=>{const b=D.b.find(b=>b.bin===bin);if(!b)return null;b.skip=1;if(free)for(let j=0;j<GH;j++)for(let i=0;i<GW;i++)if(SOLID[j*GW+i]&&inP(b.pt,(i+.5)/RES,(j+.5)/RES))SOLID[j*GW+i]=0;return b.pt};
const block=pts=>{let a=1e9,b=0,c=1e9,d=0;for(const p of pts){a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])}for(let j=Math.max(0,c*RES|0);j<Math.min(GH,d*RES);j++)for(let i=Math.max(0,a*RES|0);i<Math.min(GW,b*RES);i++)if(inP(pts,(i+.5)/RES,(j+.5)/RES))SOLID[j*GW+i]=1};
const mark=(name,text,pts,z,solids,o={})=>{const X=pts.map(p=>p[0]),Y=pts.map(p=>p[1]);MARKS.push({name,text,pts,z,solids,x:(Math.min(...X)+Math.max(...X))/2,y:(Math.min(...Y)+Math.max(...Y))/2,...o})};
let PANES=[];
// one picture for a landmark, with details painted on the walls that face you
function make(parts,fn,o={}){
  const win=st.season==='winter'&&!o.bare,it=solidItem(win?parts.map(p=>p[1]===p[2]?p:[p[0],p[1],p[2],'#eef2f8',p[4],p[5]]):parts,1),g=it.c.getContext('2d');
  const L=PANES=[];
  if(fn&&(!st.top||o.over))fn(g,(x,y,z=0)=>{const [a,b]=T(x,y);return [Math.round(a)-it.x,Math.round(b-zUp(z))-it.y]});
  return {c:o.plain?it.c:outline(it.c),x:it.x-(o.plain?0:1),y:it.y-(o.plain?0:1),k:it.k+(o.kb||0),via:o.via,panes:L,flood:o.flood}
}
// a wall along one side: painted only when that side is toward the viewer
const wall=(P,x0,y0,x1,y1,d,f)=>{if(rel(d)!==0)return;const A=P(x0,y0),B=P(x1,y1),x=Math.min(A[0],B[0]);f(x,Math.abs(A[0]-B[0]),z=>A[1]-zUp(z))};
function pyr(cx,cy,r,z0,z1,n,top,side,o=0){const q=[];for(let i=0;i<n;i++){const s=r*(1-i/n);q.push(bx(cx-s,cy-s,cx+s,cy+s,z0+(z1-z0)*i/n,z0+(z1-z0)*(i+1)/n,top,i%2?side:tone(side,.08),o))}return q}
function gable(x0,y0,x1,y1,z0,z1,n,top,side,alongX,o=0){const q=[];for(let i=0;i<n;i++){const u=i/n/2;q.push(alongX?bx(x0,y0+(y1-y0)*u,x1,y1-(y1-y0)*u,z0+(z1-z0)*i/n,z0+(z1-z0)*(i+1)/n,i%2?top:tone(top,-.08),side,o):bx(x0+(x1-x0)*u,y0,x1-(x1-x0)*u,y1,z0+(z1-z0)*i/n,z0+(z1-z0)*(i+1)/n,i%2?top:tone(top,-.08),side,o))}return q}
const lancet=(g,x,y,w,h,c,c2)=>{R(g,x,y-h,w,h,c);R(g,x+1,y-h-1,w-2,1,c);if(w>4)R(g,x+(w>>1)-1,y-h-2,2,1,c);if(c2)R(g,x,y-h,1,h,c2);if(w<21&&h<90)PANES.push([x,y-h,w,h])};
const person_=(C,w,x,y,d,f=0,a='',lift=0)=>{const [X,Y]=T(x,y),cold=st.season==='winter';if(hid(X,Y,C.cx,C.cy))return;if(C.dyn)C.dyn.push({c:person(w,rel(d),f&3,cold,a),x:Math.round(X)-12,y:Math.round(Y)-30-Math.round(lift),k:Y});else{const c=personT(w,aim(DX[d],DY[d]),f&3,cold,a);C.g.drawImage(c,Math.round(X-c.width/2)-C.cx,Math.round(Y-c.height/2)-C.cy)}};
const thing=(C,x,y,f,kb=0)=>{const [X,Y]=T(x,y);if(hid(X,Y,C.cx,C.cy))return;const u=Math.round(X)-C.cx,v=Math.round(Y)-C.cy;if(C.dyn)C.dyn.push({k:Y+kb,f:()=>f(C.g,u,v)});else f(C.g,u,v)};
const shine=(C,x,y,z,r,c)=>{if(C.lit&&C.dyn){const [X,Y]=T(x,y);if(!hid(X,Y-zUp(z),C.cx-60,C.cy-60))C.dyn.push({li:[X,Y-zUp(z),r,c],k:Y})}};
const beat=n=>reduced.matches?0:st.t*n;
const daytime=()=>st.min>540&&st.min<1260&&!st.wet;
// ---------- statues, from the city's lists
const BRZ=['#587868','#3c5a50','#80a08c'];
function statue(k,h){
  const F=Math.max(14,Math.min(34,h*7.8*.8))|0,B=k==='bust'?16:k==='group'?9:15,w=k==='horse'||k==='group'?40:22,H=F+B+2;
  return sprite('stat'+[k,F],w,H,g=>{
    const m=w>>1,[a,d,l]=BRZ;R(g,m-(w>30?14:7),H-B,w>30?28:14,B,'#b8b0a8');R(g,m-(w>30?14:7),H-B,w>30?28:14,2,'#dcd6cc');R(g,m-(w>30?16:9),H-3,w>30?32:18,3,'#989088');
    const man=(x,y,F)=>{const q=F/20;R(g,x-3*q,y-F*.72,6*q,F*.42,a);R(g,x-3*q,y-F*.32,2.6*q,F*.32,d);R(g,x+.5*q,y-F*.32,2.6*q,F*.32,a);disc(g,x,y-F*.84|0,Math.max(2,3*q)|0,a);R(g,x-1,y-F*.95,2,1,l);R(g,x+3*q,y-F*.7,1.6*q,F*.34,d);R(g,x-4.4*q,y-F*.7,1.6*q,F*.3,l)};
    if(k==='bust'){disc(g,m,H-B-7,4,a);R(g,m-5,H-B-3,10,3,d);R(g,m-2,H-B-10,2,2,l)}
    else if(k==='horse'){const y=H-B;R(g,m-11,y-F*.55,20,F*.26,a);R(g,m-10,y-F*.3,3,F*.3,d);R(g,m+5,y-F*.3,3,F*.3,d);R(g,m+7,y-F*.8,4,F*.34,a);R(g,m+9,y-F*.84,6,4,a);man(m-1,y-F*.3,F*.72)}
    else if(k==='group')for(const x of [-9,0,9])man(m+x,H-B,F*(x?.86:1));
    else man(m,H-B,F)
  })
}
function pole(z){return sprite('pole'+z,30,z+4,g=>{R(g,2,2,2,z+2,'#d0d4d8');R(g,1,0,4,3,'#f0c848');R(g,0,z,6,4,'#908880')})}
const flagUS=(g,x,y,seed,c)=>{const p=beat(6)+seed;for(let i=0;i<16;i++){const a=Math.round(Math.sin(i*.5-p)*i*.12);if(c){for(let j=0;j<3;j++)R(g,x+i,y+a+j*3,1,3,c[j])}else for(let j=0;j<10;j+=1)R(g,x+i,y+a+j,1,1,i<7&&j<5?((i+j)%2?'#fff':'#304888'):j%2?'#f8f4f0':'#c83040')}};
const STAT=(D.stat||[]).filter(q=>!(D.id==='village'&&q[2]==='group'));
for(const q of STAT)if(!/stele/.test(q[2]))for(let a=0;a<6.3;a+=.5)for(let r=0;r<1.2;r+=.2){const x=q[0]+Math.cos(a)*r,y=q[1]+Math.sin(a)*r;if(x>0&&y>0&&x<WW&&y<HH)SOLID[(y*RES|0)*GW+(x*RES|0)]=1}
// ---------- each place
if(D.id==='washsq'){
  skip(1088400,1);const S='#f4efe2',E='#ddd5c2',X0=188.8,X1=208.2,Y0=184,Y1=191.2,A=194.3,B=202.7;
  block(boxAt(X0,Y0,A,Y1));block(boxAt(B,Y0,X1,Y1));
  // The footprint texture under the arch is missing. Continue the plaza through it.
  for(let j=182*RES;j<193*RES;j++)GR.fill(2,j*GW+188*RES,j*GW+209*RES);
  D.trees=D.trees.filter(t=>!(t[0]>192&&t[0]<205&&t[1]>172&&t[1]<194));
  mark('Washington Square Arch','Marble, 77 feet tall, finished in 1892.',boxAt(X0,Y0,X1,Y1),21,()=>[make([bx(X0,Y0,A,Y1,0,15,S,E),bx(B,Y0,X1,Y1,0,15,S,E),bx(X0-.3,Y0-.3,A+.2,Y1+.3,0,1.2,S,'#cfc6b2',-1),bx(B-.2,Y0-.3,X1+.3,Y1+.3,0,1.2,S,'#cfc6b2',-1),bx(X0,Y0,X1,Y1,15,20.3,S,E,2),bx(X0-.5,Y0-.5,X1+.5,Y1+.5,15.6,16.3,S,'#efe8d8',3),bx(X0-.6,Y0-.6,X1+.6,Y1+.6,20.1,21.1,'#faf6ec','#efe8d8',4)],(g,P)=>{
    for(const [d,y] of [[3,Y0],[1,Y1]])wall(P,X0,y,X1,y,d,(x,w,z)=>{
      const m=x+w/2,r=(B-A)*4,sh='#b8ae98';for(let i=-r;i<r;i++){const c=10.9+Math.sqrt(Math.max(0,r*r-i*i))/8*1.0;R(g,m+i,z(15),1,Math.max(0,z(c)-z(15)),E);R(g,m+i,z(c)-3,1,3,S);R(g,m+i,z(c),1,1,sh)}
      R(g,m-3,z(15.4),6,10,S);R(g,m-2,z(15.2),4,7,sh);
      for(const u of [.14,.86]){const c=x+w*u|0;R(g,c-13,z(13.6),26,z(9.4)-z(13.6),'#cfc5b0');disc(g,c,z(11.6),12,S);disc(g,c,z(11.6),8,'#d4cab4');R(g,c-10,z(8.8),20,2,sh);R(g,c-7,z(8.2),14,z(2.6)-z(8.2),'#c4baa4');if(d===1){disc(g,c,z(7.2),4,'#fbf8f0');R(g,c-4,z(6.7),8,z(3)-z(6.7),'#f8f4ea');R(g,c+1,z(6.7),3,z(3)-z(6.7),'#d8cfbc')}}
      for(let i=6;i<w-6;i+=9)R(g,x+i,z(16.9),5,2,'#cbc1ac');R(g,x+18,z(19.6),w-36,z(17.6)-z(19.6),'#e6dfce');for(let j=0;j<3;j++)R(g,x+26,z(19.2)+j*4,w-52-(j===2?20:0),1,'#a89e8a')
    })},{via:2,flood:.62})]);
  const f=[199.2,131.7],R0=12;block(Array.from({length:24},(_,i)=>[f[0]+R0*Math.cos(i*Math.PI/12),f[1]+R0*Math.sin(i*Math.PI/12)]));
  const ring=r=>Array.from({length:28},(_,i)=>[f[0]+r*Math.cos(i*Math.PI/14),f[1]+r*Math.sin(i*Math.PI/14)]);
  mark('The fountain','The jets run from spring into fall.',ring(R0),1,()=>[make([[ring(R0),0,.7,'#dcd4c4','#b8b0a0',0],[ring(R0-1),.7,.7,st.season==='winter'?'#c8ccd4':'#58a0c8','#58a0c8',1],[ring(1.4),.7,1.3,'#dcd4c4','#a8a090',2]])]);
  EV.push(C=>{if(st.season==='winter')return;thing(C,f[0],f[1],(g,x,y)=>{const t=beat(1);
    if(!C.dyn){for(let i=0;i<90;i++){const a=i*2.4,r=((i*.37+t*1.4)%1)*30;R(g,x+Math.cos(a)*r,y+Math.sin(a)*r,2,2,i%3?'#d8f0fc':'#fff')}return}
    for(let i=0;i<70;i++){const u=(i*.137+t*.75)%1,s=((i*37)%11-5);R(g,x+s*u*2.4,y-6-Math.sin(u*Math.PI)*78,2,3,i%3?'#d0ecfa':'#fff')}
    for(let k=0;k<10;k++){const a=k*Math.PI/5;for(let i=0;i<7;i++){const u=(i/7+t*.8+k*.1)%1;R(g,x+Math.cos(a)*70*(1-u*.8),y+Math.sin(a)*34*(1-u*.8)-Math.sin(u*Math.PI)*24-4,2,2,'#e4f6fe')}}},R0*8+2)});
  // the piano that turns up on fair days, chess in the corner, the dog run
  EV.push(C=>{if(!daytime())return;const x=205,y=163;thing(C,x,y,(g,u,v)=>{if(!C.dyn){R(g,u-9,v-12,18,20,INK);R(g,u-8,v-11,16,18,'#28202c');R(g,u-8,v+3,16,4,'#f8f4e8');return}R(g,u-14,v-24,30,16,INK);R(g,u-13,v-23,28,8,'#38303c');R(g,u-13,v-23,28,1,'#786c80');R(g,u-13,v-15,28,3,'#f8f4e8');for(let i=0;i<9;i++)R(g,u-12+i*3,v-15,1,2,INK);R(g,u-12,v-10,3,10,INK);R(g,u+11,v-10,3,10,INK);for(let i=0;i<3;i++){const q=(beat(.45)+i/3)%1,X=u-4+i*8+Math.sin(q*9)*4,Y=v-26-q*34;R(g,X,Y,1,6,INK);R(g,X-2,Y+5,3,2,INK);R(g,X,Y,4,1,INK)}});person_(C,who(8101,{top:'#283048',leg:'#283048'}),x,y-1.6,1,0,'sit');for(const [i,q] of [[-3.4,2.2],[-1,3.4],[1.6,3.1],[3.8,1.6]].entries())person_(C,who(8110+i),x+q[0],y+q[1],q[0]<-2?0:q[0]>3?2:3)});
  for(const [i,q] of [[60,84],[64,80],[69,77],[56,89]].entries())EXTRAS.push({kind:'game',x:q[0],y:q[1],i,a:who(8200+i),b:who(8220+i),c:who(8240+i)});
  const dogs=[0,1,2,3,4].map(i=>[214+i*6,78+(i*7)%11,i]);EV.push(C=>{if(!daytime())return;for(const [x,y,i] of dogs){const t=beat(.7)+i*1.7,X=x+Math.cos(t)*4,Y=y+Math.sin(t*1.3)*3,[u,v]=T(X,Y);if(hid(u,v,C.cx,C.cy))continue;if(C.dyn)C.dyn.push({c:dog(i%4,T(1,0)[0]*-Math.sin(t)>0,t*6&3),x:Math.round(u)-9,y:Math.round(v)-14,k:v});else {const c=dogT(i%4,aim(-Math.sin(t),1.3*Math.cos(t*1.3)),t*6);C.g.drawImage(c,Math.round(u-c.width/2)-C.cx,Math.round(v-c.height/2)-C.cy)}}});
  EV.push(C=>{for(const x of [191.5,205.5])shine(C,x,182,5,60,'#d8c090');shine(C,198.5,182,14,70,'#c8a870')})
}
const NYSE=1000816,FED=1001020,RCMH=1083862,SAKS=1081145;
if(D.id==='wall'){
  const pts=skip(1001028),S='#8c6654',E='#74503f',r='#5c4c50';
  mark('Trinity Church','Brownstone, finished in 1846. The spire is 281 feet tall.',pts,zz(86),()=>[make([[pts,0,7,'#6c5c5c','#8c6654',-1],bx(62,196.5,111,211.5,0,12,r,E),...gable(62,199,111,209,12,20,7,r,E,1,1),bx(111,198.5,120,209.5,0,zz(40),S,E,2),...[[111.7,199.2],[119.3,199.2],[111.7,208.8],[119.3,208.8]].flatMap(p=>pyr(p[0],p[1],.9,zz(40),zz(56),5,S,E,3)),...pyr(115.5,204,4,zz(40),zz(86),15,S,E,4)],(g,P)=>{
    const dk='#38283a',gl='#c89868';
    for(const [d,y] of [[3,196.5],[1,211.5]])wall(P,62,y,111,y,d,(x,w,z)=>{for(let i=8;i<w-10;i+=38){lancet(g,x+i+8,z(2.5),12,z(2.5)-z(9.5),dk);R(g,x+i+13,z(9.5),2,z(2.5)-z(9.5),E);for(let k=0;k<5;k++)R(g,x+i+9+k%2*6,z(3)-k*10-4,4,4,['#6878b8','#c85858','#d8a848'][k%3]);R(g,x+i-4,z(11),6,z(0)-z(11),'#9c7460')}});
    for(const [d,a] of [[0,[120,198.5,120,209.5]],[3,[111,198.5,120,198.5]],[1,[111,209.5,120,209.5]],[2,[111,198.5,111,209.5]]])wall(P,...a,d,(x,w,z)=>{const m=x+w/2|0;for(const u of [2,w-6])R(g,x+u,z(zz(40)),4,z(0)-z(zz(40)),'#9c7460');lancet(g,m-9,z(zz(31)),7,34,dk,gl);lancet(g,m+2,z(zz(31)),7,34,dk,gl);clockAt(g,m,z(zz(27)),8,0);lancet(g,m-6,z(9.5),12,40,dk,gl);if(d===0){lancet(g,m-13,z(0),26,48,'#4c3430');R(g,m-10,z(0)-36,9,36,'#a87848');R(g,m+1,z(0)-36,9,36,'#8c5c38')}})
    },{via:2,flood:.3})]);
  // the churchyard
  const rr=rng(1846),STN=[];for(let i=0;i<900&&STN.length<130;i++){const x=56+rr()*74,y=154+rr()*130;if(gnd(x,y)===3&&!solid(x,y)&&!STN.some(q=>Math.abs(q[0]-x)<1.7&&Math.abs(q[1]-y)<1.8))STN.push([x,y,rr()*4|0])}
  EV.stones=STN;
  mark('Fearless Girl','Bronze, about four feet tall, by Kristen Visbal.',boxAt(247.6,102,249.4,104),1.6,()=>[]);
  EV.push(C=>{thing(C,248.5,103,(g,u,v)=>{if(!C.dyn){R(g,u-3,v-3,7,6,INK);R(g,u-2,v-2,5,4,'#a07840');return}R(g,u-5,v-2,11,3,'#807870');R(g,u-3,v-8,2,6,'#6c4c28');R(g,u+2,v-8,2,6,'#6c4c28');R(g,u-4,v-13,9,6,'#a07840');R(g,u-6,v-12,2,4,'#8c6430');R(g,u+5,v-12,2,4,'#8c6430');disc(g,u,v-16,3,'#a87c44');R(g,u+3,v-17,3,4,'#8c6430')});if(daytime())for(const [i,q] of [[-3,3.4],[0,4.6],[2.6,3.8]].entries())person_(C,who(8300+i),248.5+q[0]*.7+1,103+q[1]*(i%2?-1:1)*.7,i%2?1:3)});
  mark('George Washington','He took the oath as president on this site in 1789. The statue is from 1883.',boxAt(264.6,191,267.4,193.6),6,()=>[]);
  EV.push(C=>{const [X,Y]=T(266,192.2);if(hid(X,Y,C.cx,C.cy))return;const c=statue('figure',4);if(C.dyn)C.dyn.push({c,x:Math.round(X)-(c.width>>1),y:Math.round(Y)-c.height,k:Y});else{R(C.g,X-C.cx-6,Y-C.cy-6,13,13,INK);R(C.g,X-C.cx-5,Y-C.cy-5,11,11,'#b8b0a8');disc(C.g,X-C.cx|0,Y-C.cy|0,3,BRZ[0])}});
  block(boxAt(264.6,191,267.4,193.6));
  EV.push(C=>{if(st.season==='winter')xmas(C,248,121,7.5)})
}
// a lit tree: the real ones go up around Thanksgiving
function xmas(C,x,y,h){
  thing(C,x,y,(g,u,v)=>{
    const f=beat(3)|0,K=['#f84848','#f8d848','#48a8f8','#f868c8','#f8f8f0','#58e078'];
    if(!C.dyn){const r=h*2.7|0;for(const [q,c] of [[r+1,INK],[r,'#2c6c48'],[r*.66|0,'#388058'],[r*.34|0,'#489868']])disc(g,u,v,q,c);for(let i=0;i<h*9;i++){const a=i*2.4,q=r*Math.sqrt(N2(i,3));R(g,u+Math.cos(a)*q,v+Math.sin(a)*q,2,2,K[(i+f)%6])}disc(g,u,v,3,'#fff4a8');return}
    const H=h*7.8|0;R(g,u-3,v-8,7,8,'#684428');for(let j=0;j<H;j++){const s=1-j/H,w=Math.max(1,(s*.78+(((H-j)%14)/14)*.16)*h*3.1)|0;R(g,u-w-1,v-8-j,w*2+2,1,INK);R(g,u-w,v-8-j,w*2,1,j%14<4?'#1c5038':'#2c6c48');R(g,u-w,v-8-j,w*.7,1,j%14<4?'#286048':'#3c8058')}
    for(let i=0;i<h*13;i++){const j=N2(i,7)*H*.96,w=(1-j/H)*h*2.7,X=u+(N2(i,8)*2-1)*w,k=K[(i+(f>>(i%3)))%6];R(g,X,v-9-j,2,2,k);if(C.lit)R(Lg,X,v-9-j,2,2,k)}
    const t=v-8-H;R(g,u-1,t-9,3,12,'#fff4a8');R(g,u-5,t-5,11,3,'#fff4a8');R(g,u-3,t-7,7,7,'#fff8d0')
  });
  shine(C,x,y,h*.5,h*9|0,'#c0a060');shine(C,x,y,h,40,'#fff0b0')
}
if(D.id==='rock'){
  const pts=skip(1081150),S='#e8e4de',E='#cfcac4',r='#8c94a0';
  mark('St. Patrick’s Cathedral','The spires, finished in 1888, reach 330 feet.',boxAt(322,234,440,280),zz(100),()=>[make([bx(332,239,424,275,0,14,r,E),bx(424,250,439,264,0,13,r,E),bx(330,247,424,267,14,zz(28),r,E,1),bx(384,234,398,280,0,zz(28),r,E,1),...gable(328,247,424,267,zz(28),zz(43),8,r,S,1,2),...gable(384,234,398,280,zz(28),zz(41),7,r,S,0,2),bx(324,249,331,265,0,zz(34),S,E,3),...gable(324,249,331,265,zz(34),zz(48),8,S,E,1,3),
    ...[238,265].flatMap(y=>[bx(322,y,333,y+11,0,zz(46),S,E,4),...[[322.8,y+.8],[332.2,y+.8],[322.8,y+10.2],[332.2,y+10.2]].flatMap(p=>pyr(p[0],p[1],1,zz(46),zz(62),5,S,E,5)),...pyr(327.5,y+5.5,4.3,zz(46),zz(100),16,S,E,6)])],(g,P)=>{
    const dk='#4c5468',W=(x,y,w,h)=>{lancet(g,x,y,w,h,dk);R(g,x+(w>>1),y-h,1,h,E)};
    for(const [d,y,Y] of [[3,239,247],[1,275,267]]){wall(P,398,y,424,y,d,(x,w,z)=>{for(let i=8;i<w-16;i+=32)W(x+i,z(3),14,z(3)-z(11))});wall(P,333,y,384,y,d,(x,w,z)=>{for(let i=8;i<w-16;i+=32){W(x+i+4,z(3),14,z(3)-z(11));R(g,x+i-6,z(16),5,z(0)-z(16),S)}});wall(P,333,Y,384,Y,d,(x,w,z)=>{for(let i=12;i<w-16;i+=32)W(x+i,z(16),12,z(16)-z(20))});wall(P,384,d===3?234:280,398,d===3?234:280,d,(x,w,z)=>{const m=x+w/2|0;W(m-24,z(9),12,56);W(m+12,z(9),12,56);W(m-9,z(8),18,82);lancet(g,m-14,z(0),28,40,'#5c4438')})}
    wall(P,322,238,322,276,2,(x,w,z)=>{const m=x+w/2|0;lancet(g,m-15,z(0),30,58,'#5c4438');R(g,m-12,z(0)-44,11,44,'#a08050');R(g,m+1,z(0)-44,11,44,'#886840');disc(g,m,z(16),24,S);disc(g,m,z(16),21,dk);for(let i=0;i<12;i++){const a=i*Math.PI/6;for(let q=5;q<20;q+=1)R(g,m+Math.cos(a)*q,z(16)+Math.sin(a)*q,1,1,E)}disc(g,m,z(16),6,'#6888b8');for(const u of [44,w-44]){lancet(g,x+u-11,z(0),22,40,'#5c4438');W(x+u-9,z(9),18,58);W(x+u-9,z(zz(27)),7,40);W(x+u+2,z(zz(27)),7,40);for(const k of [-42,38])R(g,x+u+k,z(zz(46)),4,z(0)-z(zz(46)),S)}});
    for(const y of [238,265])for(const [d,Y] of [[3,y],[1,y+11]])wall(P,322,Y,333,Y,d,(x,w,z)=>{const m=x+w/2|0;W(m-10,z(9),20,50);W(m-9,z(zz(27)),7,40);W(m+2,z(zz(27)),7,40)})
  },{via:2,flood:.5})]);
  const K=[188,162.5,204.5,198.5],[a,b,c,d]=K,cx=(a+c)/2,cy=(b+d)/2;block(boxAt(a,b,c,d));
  const ice=()=>st.season==='winter'||st.season==='fall';
  mark('The Rink at Rockefeller Center','Ice from fall into spring, roller skates and tables in the warm months.',boxAt(a,b,c,d),1,()=>[make([bx(a-1,b-1,c+1,d+1,0,0,'#b8a898','#b8a898'),bx(a-.4,b-.4,c+.4,d+.4,0,0,'#e8d8b0','#e8d8b0',1),bx(a,b,c,d,0,0,ice()?'#d8ecf8':'#c8a078','#d8ecf8',2),bx(a+.6,b+.6,c-.6,d-.6,0,0,ice()?'#e8f6fe':'#d8b088','#e8f6fe',3)],0,{plain:1,bare:1,kb:-900})]);
  EV.push(C=>{const open=st.min>510||st.min<30;if(!open||st.wet&&!snowing())return;for(let i=0;i<13;i++){const v=.32+N2(i,4)*.34,t=beat(v)+i*1.3,r=.4+(i%4)*.18,x=cx+Math.cos(t)*r*7,y=cy+Math.sin(t)*r*16,dx=-Math.sin(t)*7,dy=Math.cos(t)*16,q=Math.abs(dx)>Math.abs(dy)?dx>0?0:2:dy>0?1:3;person_(C,who(8400+i,i%5===0?{kid:1}:{}),x,y,i===7?beat(6)&3:q,(beat(1.4)+i)%2<1?1:0,'',i===7?3:0)}});
  // flags around the plaza, Prometheus, the tree and Atlas
  const F=[];for(let y=b-1.5;y<=d+1.6;y+=5)F.push([c+2,y]);for(let x=a+1;x<c;x+=3)F.push([x,b-2],[x,d+2]);
  const FC=[['#d03840','#f8f8f0','#304890'],['#288850','#f8f8f0','#d03840'],['#f0c838','#304890','#d03840'],['#f8f8f0','#4890d0','#f8f8f0'],['#d03840','#f0c838','#d03840'],['#304890','#f0c838','#304890']];
  EV.push(C=>{for(const [i,q] of F.entries())thing(C,q[0],q[1],(g,u,v)=>{if(!C.dyn){flagUS(g,u,v-4,i,FC[i%6]);R(g,u-1,v-1,3,3,'#e8e8f0');return}R(g,u,v-46,1,46,'#d8dce0');R(g,u-1,v-47,3,2,'#f0c848');flagUS(g,u+1,v-44,i,FC[i%6])})});
  EV.push(C=>{thing(C,a+.4,cy,(g,u,v)=>{const G='#f0b830',L='#ffe080',K2='#b87818';if(!C.dyn){R(g,u-6,v-10,14,20,'#a84838');disc(g,u,v,6,INK);disc(g,u,v,5,G);R(g,u-2,v-8,3,6,L);return}R(g,u-20,v-6,40,8,'#a84838');R(g,u-14,v-10,28,5,'#786868');for(let i=-13;i<14;i++)R(g,u+i,v-12+Math.abs(i)/5,1,2,K2);R(g,u-10,v-20,18,6,G);R(g,u+5,v-20,9,4,K2);R(g,u-10,v-27,8,9,G);disc(g,u-7,v-30,3,L);R(g,u-2,v-30,9,2,G);disc(g,u+9,v-32,3,'#ff9838');R(g,u+8,v-37,2,4,'#ffd868');R(g,u-15,v-24,6,2,G);if(C.lit)Lg.drawImage(glow(30,'#c89048'),u-30,v-50)},st.view===3?-.5:0)});
  mark('Prometheus','Gilded bronze by Paul Manship, 1934.',boxAt(a-1,cy-3,a+2,cy+3),4,()=>[],{quiet:1});
  EV.push(C=>{if(st.season==='winter')xmas(C,179.5,cy,17)});block(boxAt(177.5,cy-2,181.5,cy+2));
  D.trees=D.trees.filter(t=>Math.hypot(t[0]-279,t[1]-259)>5&&!(t[0]>174&&t[0]<206&&t[1]>158&&t[1]<202));
  mark('Atlas','Bronze by Lee Lawrie, 1937.',boxAt(277,257,281,261),8,()=>[]);
  EV.push(C=>thing(C,279,259,(g,u,v)=>{if(!C.dyn){disc(g,u,v,9,INK);disc(g,u,v,8,BRZ[0]);disc(g,u,v,5,'#b0a898');return}R(g,u-8,v-22,17,22,'#989088');R(g,u-8,v-22,17,2,'#c8c0b8');R(g,u-5,v-38,3,16,BRZ[1]);R(g,u+3,v-36,3,14,BRZ[0]);R(g,u-5,v-50,11,13,BRZ[0]);disc(g,u,v-53,3,BRZ[0]);R(g,u-10,v-56,3,8,BRZ[2]);R(g,u+8,v-56,3,8,BRZ[1]);for(let i=0;i<60;i++){const t=i*Math.PI/30;R(g,u+Math.cos(t)*13,v-66+Math.sin(t)*13,2,1,BRZ[0]);R(g,u+Math.cos(t)*5,v-66+Math.sin(t)*13,1,1,BRZ[1]);R(g,u+Math.cos(t)*13,v-66+Math.sin(t)*4,1,1,BRZ[2])}}));
  // the Channel Gardens, with wire angels for the holidays
  EV.push(C=>{for(let i=0;i<6;i++)for(const s of [-1,1]){const x=226+i*10,y=179+s*3;thing(C,x,y,(g,u,v)=>{const w=st.season==='winter';if(!C.dyn){R(g,u-6,v-4,12,8,'#987858');R(g,u-5,v-3,10,6,w?'#fff':['#e86888','#f8c848','#8858c0'][i%3]);return}if(w){const L='#fffbe8';R(g,u-3,v-13,7,12,L);R(g,u-5,v-3,11,3,L);disc(g,u,v-16,3,'#fff');R(g,u-9,v-17,4,9,'#f0f4ff');R(g,u+6,v-17,4,9,'#f0f4ff');for(let j=0;j<11;j++)R(g,u+s*j*.6,v-15-j,2,1,'#f8d060');if(C.lit)Lg.drawImage(glow(20,'#d8c898'),u-20,v-32)}else{R(g,u-7,v-5,15,6,'#987858');for(let j=0;j<7;j++)R(g,u-6+j*2,v-9+j%2*2,3,4,['#e86888','#f8c848','#8858c0','#58a058'][(j+i)%4])}})}})
}
if(D.id==='dumbo'){
  const L=[[165,436],[206.5,350],[302.7,150.8],[413.7,-78.8]],H=16,TW=43,len=[0];for(let i=1;i<4;i++)len.push(len[i-1]+Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]));
  const at=s=>{let i=1;while(i<3&&s>len[i])i++;const u=(s-len[i-1])/(len[i]-len[i-1]),a=L[i-1],b=L[i],l=len[i]-len[i-1];return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,(b[0]-a[0])/l,(b[1]-a[1])/l]};
  const sp=(s0,s1,k0,k1)=>{const [,,u,v]=at((s0+s1)/2),a=at(s0),b=at(s1),q=(p,k)=>[p[0]-v*k,p[1]+u*k];return [q(a,k0),q(b,k0),q(b,k1),q(a,k1)]};
  const cab=s=>s<len[1]?H+(TW-H)*(1-(len[1]-s)/224)**2:s<len[2]?H+1+(TW-H-1)*(1-(s-len[1])/(len[2]-len[1]))**1.35:H,B='#6890b8',E='#3c6088',l='#88b0d0';
  const seg=s=>{const e=s+12,p=[[sp(s,e,-18,18),H-2.4,H,'#505060',E,0]];for(const k of [-14.5,-11.5,11.5,14.5]){p.push([sp(s,e,k-.9,k+.9),H,H,'#5c4638','#5c4638',1]);for(const j of [-.7,.7])p.push([sp(s,e,k+j-.12,k+j+.12),H,H+.1,'#d0d8e0','#484850',2])}for(const k of [-4.5,0,4.5])p.push([sp(s+2,s+7,k-.12,k+.12),H,H,'#e8e0c8','#e8e0c8',1]);
    for(const k of [-17.6,-9,9,17.6]){for(let t=s;t<e;t+=3)p.push([sp(t,t+.45,k-.2,k+.2),H,H+2.6,l,B,3]);p.push([sp(s,e,k-.25,k+.25),H+2.6,H+3,l,B,4]);if(s<len[2])for(let t=s;t<e;t+=2){const z=cab(t+1);if(z>H+3.2){p.push([sp(t,t+2,k-.3,k+.3),z,z+.7,'#a8c4d8',B,5]);if(t%6<2)p.push([sp(t,t+.2,k-.1,k+.1),H+3,z,'#a8c4d8','#7c9cb8',5])}}}
    return make(p,0,{plain:1,bare:1,via:2})};
  const stone=(s,w,z)=>make([[sp(s-w,s+w,-18,18),0,z,'#c8bca8','#a89c88']],0,{bare:1,via:2});
  mark('Manhattan Bridge','Opened in 1909. The B, D, N and Q trains cross it.',sp(len[1]-86,len[1],-18,18).concat().slice(0,0).concat([sp(0,len[1],-18,18)[0],sp(0,len[1],-18,18)[1],sp(len[1],len[2],-18,18)[1],sp(len[2],len[3],-18,18)[1],sp(len[2],len[3],-18,18)[2],sp(len[1],len[2],-18,18)[2],sp(0,len[1],-18,18)[2],sp(0,len[1],-18,18)[3]]),H+4,()=>{
    const q=[];for(let s=0;s<len[3]-4;s+=12)q.push(seg(s));
    for(let s=len[1]+34;s<len[3]-10;s+=22){const p=at(s),near=D.paths.some(w=>{for(let i=2;i<w.p.length;i+=2)for(let u=0;u<=1;u+=.1){const x=w.p[i-2]+(w.p[i]-w.p[i-2])*u,y=w.p[i-1]+(w.p[i+1]-w.p[i-1])*u,dx=x-p[0],dy=y-p[1];if(Math.abs(dx*p[2]+dy*p[3])<9&&Math.abs(dx*p[3]-dy*p[2])<19)return true}return false});if(!near){if(!st.top)q.push(stone(s,3.2,H-2.4))}}
    const t=len[1],pp=[[sp(t-6,t+6,-23,23),0,3.4,'#c8bca8','#a09480',-1]];for(const k of [-17.6,-9,9,17.6]){pp.push([sp(t-2,t+2,k-1.7,k+1.7),3.4,TW,l,E,1]);pp.push([sp(t-1.6,t+1.6,k-1.3,k+1.3),TW,TW+1.6,'#c8dce8',B,2])}
    for(const z of [H-3,H+8,H+16,TW-3])pp.push([sp(t-1.4,t+1.4,-17.6,17.6),z,z+2,l,B,1]);
    q.push(make(pp,(g,P)=>{for(const [a,b] of [[-17.6,-9],[9,17.6]])for(let z=H+2;z<TW-4;z+=6.5){const p=(k,z)=>{const [x,y,u,v]=at(t);return P(x-v*k,y+u*k,z)},A=p(a,z),C=p(b,z+6),D_=p(b,z),F=p(a,z+6);for(const [q,r] of [[A,C],[D_,F]])for(let i=0;i<=50;i++)R(g,q[0]+(r[0]-q[0])*i/50,q[1]+(r[1]-q[1])*i/50,2,2,i%4?B:l)}},{bare:1,via:2,flood:.4}));return q},{x:248,y:262});
  for(let s=len[1]+34;s<len[3]-10;s+=22)EV.pier=1;
  // a train on the bridge, now and then
  EV.push(C=>{const t=beat(1)%40,rev=(beat(1)/40|0)%2,k=rev?-13:13;for(let i=0;i<8;i++){let s=t*20-200+i*18.5;if(rev)s=len[3]-s;if(s<2||s>len[3]-20)continue;const q=sp(s,s+17.6,k-1.5,k+1.5),P=q.map(p=>T(...p)),y=Math.max(...P.map(p=>p[1]));if(P.every(p=>hid(p[0],p[1]-zUp(H),C.cx-60,C.cy-60)))continue;const d=()=>{const b=(z0,z1,a,c)=>prism(C.g,q,H+z0,H+z1,a,c,-C.cx,-C.cy);b(.3,1.4,'#c0c8d0','#a0a8b4');b(1.4,2.5,'#c0c8d0',C.lit?'#ffe298':'#38485c');b(2.5,3.2,'#d0d6dc','#b8c0c8');if(C.lit&&C.dyn)prism(Lg,q,H+1.4,H+2.5,'#443c28','#ffe298',-C.cx,-C.cy)};if(C.dyn)C.dyn.push({k:y+44,f:d});else d()}});
  // the river: glints, and a ferry
  EV.under=C=>{const g=C.g;for(let i=0;i<420;i++){const x=N2(i,21)*WW,y=205+N2(i,22)*(HH-205);if(gnd(x,y)!==7)continue;const [X,Y]=T(x,y);if(hid(X,Y,C.cx,C.cy))continue;const s=Math.sin(beat(1.5)+i*2.1);if(s>.1)R(g,X-C.cx-4*s,Y-C.cy,8*s+2,1,s>.8?'#c8e8f4':'#78b0cc')}};
  EV.push(C=>{const x=(beat(5)%(WW+120))-60,y=392;const q=[[x,y-3.2],[x+20,y-3.2],[x+25,y],[x+20,y+3.2],[x,y+3.2]],P=q.map(p=>T(...p));if(P.every(p=>hid(p[0],p[1],C.cx-80,C.cy-40)))return;const d=()=>{const b=(p,z0,z1,a,c)=>prism(C.g,p,z0,z1,a,c,-C.cx,-C.cy);b(q,0,1.4,'#e8ecf0','#1c4c88');b(boxAt(x+2,y-2.6,x+18,y+2.6),1.4,3.4,'#f8fafc','#e0e8f0');b(boxAt(x+2.4,y-2.6,x+17.6,y+2.6),2,3,'#f8fafc',C.lit?'#ffe298':'#385878');b(boxAt(x+10,y-1.8,x+17,y+1.8),3.4,5,'#f8fafc','#58a8d0');for(let i=0;i<9;i++){const [X,Y]=T(x-3-i*3,y+Math.sin(i+beat(3))*1.4);R(C.g,X-C.cx-3,Y-C.cy,7,2,'#d8f0f8')}};if(C.dyn)C.dyn.push({k:Math.max(...P.map(p=>p[1])),f:d});else d()});
  // everyone wants the same picture, down Washington Street to the bridge
  EV.push(C=>{if(!daytime())return;const x=203,y=128;person_(C,who(8501,{top:'#f8f8f8',leg:'#f8f8f8',skirt:1,hat:0,bag:0}),x-.7,y+4,3);person_(C,who(8502,{top:'#282838',leg:'#282838',hat:0,skirt:0,bag:0}),x+.8,y+4,3);for(const [i,q] of [[-2,-2],[0,-3.2],[2.2,-2.4],[3.6,.6],[-3.8,0]].entries())person_(C,who(8510+i),x+q[0],y+q[1],1);if((beat(1)%4)<.16)thing(C,x,y-3,(g,u,v)=>{disc(g,u,v-(C.dyn?20:0),5,'#ffffff')},9)})
}
if(D.id==='bedstuy'){
  // double Dutch on the sidewalk, dominoes, and a sprinkler cap in the summer
  let J=null;for(const c of D.courts)if(c[2]===1&&!J)J=[c[0],c[1]-16];
  const find=(x0,y0,ok)=>{for(let r=0;r<30;r+=.5)for(let a=0;a<6.3;a+=.4){const x=x0+Math.cos(a)*r,y=y0+Math.sin(a)*r;if(ok(x,y))return [x,y]}return [x0,y0]};
  const j=find(253,152,(x,y)=>gnd(x,y)===2&&gnd(x-2,y)===2&&gnd(x+2,y)===2&&!solid(x,y)&&!solid(x+2.4,y)&&!solid(x-2.4,y));
  EV.push(C=>{if(!daytime()||st.season==='winter')return;const [x,y]=j,t=beat(5),h=Math.abs(Math.sin(t))*6;person_(C,who(8601,{kid:1,top:'#e84878'}),x-2.8,y,0);person_(C,who(8602,{kid:1,top:'#48a8d8'}),x+2.8,y,2);person_(C,who(8603,{kid:1,top:'#f0c038'}),x,y,3,(t|0)%2?1:3,'',h);thing(C,x,y,(g,u,v)=>{const [a]=T(x-2.4,y),[b]=T(x+2.4,y),[,p]=T(x-2.4,y),[,q]=T(x+2.4,y);for(const s of [0,Math.PI])for(let i=0;i<=30;i++){const w=i/30,z=C.dyn?11+Math.sin(w*Math.PI)*Math.sin(t+s)*17:0,o=C.dyn?0:Math.sin(w*Math.PI)*Math.sin(t+s)*7;R(g,a+(b-a)*w-C.cx+(Math.abs(a-b)<9?o:0),p+(q-p)*w-z+(Math.abs(a-b)<9?0:o)-C.cy,1,1,s?'#f8f8f0':'#f8d848')}},.5)});
  for(const [i,q] of [[130,97],[236,118]].entries()){const p=find(q[0],q[1],(x,y)=>gnd(x,y)===2&&!solid(x,y)&&gnd(x+2,y)===2&&gnd(x-2,y)===2);EXTRAS.push({kind:'game',x:p[0],y:p[1],i,a:who(8620+i),b:who(8630+i),c:who(8640+i)})}
  const hy=(D.fix.hydrants||[]).filter(q=>Math.abs(q[0]-215)<90&&Math.abs(q[1]-150)<70)[0];
  if(hy)EV.push(C=>{if(st.season!=='summer'||!daytime())return;const s=gnd(hy[0]+3,hy[1])===1?[1,0]:gnd(hy[0]-3,hy[1])===1?[-1,0]:gnd(hy[0],hy[1]+3)===1?[0,1]:[0,-1];for(let i=0;i<3;i++){const t=beat(1.2)+i*2.1;person_(C,who(8650+i,{kid:1}),hy[0]+s[0]*(3+i)+s[1]*Math.sin(t)*2.4,hy[1]+s[1]*(3+i)+s[0]*Math.sin(t)*2.4,Math.cos(t)>0?(s[0]?1:0):(s[0]?3:2),beat(6)+i)}thing(C,hy[0]+s[0]*4,hy[1]+s[1]*4,g=>{for(let i=0;i<110;i++){const u=(N2(i,31)+beat(.9))%1,w=(N2(i,32)-.5)*u*6,x=hy[0]+s[0]*u*7+s[1]*w,y=hy[1]+s[1]*u*7+s[0]*w,[X,Y]=T(x,y);R(g,X-C.cx,Y-C.cy-(C.dyn?6+Math.sin(u*Math.PI)*16*(1-u*.2)-u*6:0),2,2,i%3?'#c8ecfc':'#fff')}},4)});
  for(const y of [150,170,190])STRINGS.push([244,y,254,y,'tricolor',6])
}
if(D.id==='astoria'){
  let n=0;for(const s of D.shops){const k=KIND[s[5]];if(['market','deli','produce','cafe'].includes(k)&&n++%2===0){const x=s[0]+DX[s[2]]*1.1,y=s[1]+DY[s[2]]*1.1;if(!STALLS.some(q=>Math.hypot(q[0]-x,q[1]-y)<7)&&gnd(x+DX[s[2]]*2.4,y+DY[s[2]]*2.4)===2)STALLS.push([x,y,s[2],k==='cafe'?'bread':'produce'])}}
  for(const y of [20,42,64,100,122,186,206,226])STRINGS.push([203,y,221,y,'azure',6.4]);
  mark('Athens Square','A park with Greek columns and statues.',boxAt(222,250,298,300),1,()=>[262,265.5,269].map(x=>make([bx(x-.9,281-.9,x+.9,281.9,0,.5,'#f8f4ec','#d8d2c4'),bx(x-.6,280.4,x+.6,281.6,.5,6,'#f8f4ec','#e4ded0'),bx(x-1,280,x+1,282,6,6.6,'#fffcf4','#e4ded0')])).concat([make([bx(261,280,270,282,6.6,7.5,'#fffcf4','#e4ded0')],0,{kb:.1})]))
}
if(D.id==='stadium'){
  const pts=skip(2114490),h=[300,335],u0=-50*Math.PI/180,U=a=>[Math.cos(u0+a),Math.sin(u0+a)],q=(a,r)=>[h[0]+U(a)[0]*r,h[1]+U(a)[1]*r];
  const FD=[[-45,96],[-38,104],[-28,112],[-14,117],[0,124],[14,122],[28,116],[38,106],[45,97]].map(([a,r])=>q(a*Math.PI/180,r));
  const IN=[...FD,q(58*Math.PI/180,78),q(75*Math.PI/180,48),q(100*Math.PI/180,24),q(Math.PI,17),q(-100*Math.PI/180,24),q(-75*Math.PI/180,48),q(-58*Math.PI/180,78)];
  const c=[356,287],ray=(P,a)=>{const x=Math.cos(a),y=Math.sin(a);let m=0;for(let i=0;i<P.length;i++){const A=P[i],B=P[(i+1)%P.length],dx=B[0]-A[0],dy=B[1]-A[1],det=dx*y-dy*x;if(Math.abs(det)<1e-6)continue;const t=(dx*(A[1]-c[1])-dy*(A[0]-c[0]))/det,s=(x*(A[1]-c[1])-y*(A[0]-c[0]))/det;if(t>m&&s>=0&&s<=1)m=t}return m};
  const N=96,al=Array.from({length:N+1},(_,i)=>i*Math.PI*2/N),ri=al.map(a=>ray(IN,a)),ro=al.map(a=>ray(pts,a)),pt=(i,t)=>{const r=ri[i]+(ro[i]-ri[i])*t;return [c[0]+Math.cos(al[i])*r,c[1]+Math.sin(al[i])*r]};
  const out=i=>{const x=Math.cos(al[i]),y=Math.sin(al[i]),d=x*U(0)[0]+y*U(0)[1];return d>.55}; // the bleachers in the outfield
  const game=EV.game=()=>(st.season==='spring'||st.season==='summer')&&st.min>=780&&st.min<1330&&!st.wet;
  mark('Yankee Stadium','Opened in 2009. The game on the field here is invented.',pts,24,()=>{
    const G=game(),F=make([[IN,0,0,'#4c9c50','#4c9c50',0]],0,{plain:1,bare:1}),fg=F.c.getContext('2d'),W=st.season==='winter',at=p=>{const [a,b]=T(...p);return [a-F.x,b-F.y]},poly=(P,k)=>fillP(fg,P.map(at),k);
    if(W)poly(IN,'#e8f0f4');else{for(let r=0;r<130;r+=12)for(let a=-45;a<45;a+=3)if((r/12|0)%2===0)poly([q(a*Math.PI/180,r),q((a+3.1)*Math.PI/180,r),q((a+3.1)*Math.PI/180,Math.min(r+6,a<-36||a>34?95:104)),q(a*Math.PI/180,Math.min(r+6,a<-36||a>34?95:104))],'#58ac58');
      poly([h,...Array.from({length:19},(_,i)=>q((-45+i*5)*Math.PI/180,44))],'#b87848');poly([q(0,5),q(-38*Math.PI/180,24),q(0,34),q(38*Math.PI/180,24)],'#4c9c50');poly(Array.from({length:14},(_,i)=>[h[0]+4*Math.cos(i*.45),h[1]+4*Math.sin(i*.45)]),'#b87848');const m=q(0,18.4);poly(Array.from({length:14},(_,i)=>[m[0]+2.7*Math.cos(i*.45),m[1]+2.7*Math.sin(i*.45)]),'#b87848');
      for(const a of [-45,45])for(let r=2;r<96;r+=.12){const [x,y]=at(q(a*Math.PI/180,r));R(fg,x,y,2,1,'#f8f8f0')}for(const b of [h,q(-Math.PI/4,27.4),q(0,38.8),q(Math.PI/4,27.4)]){const [x,y]=at(b);R(fg,x-2,y-1,5,3,'#fff')}}
    const P=[],lv=[[0,.14,1.2,3],[.14,.3,3.4,6],[.3,.4,8,9],[.42,.6,12,15.5],[.6,.76,16,20]],bl=[[0,.2,1.6,3],[.2,.45,3.6,6]],S='#28448c';
    for(let i=0;i<N;i++){const o=out(i);for(const [a,b,z0,z1] of o?bl:lv)for(let k=0;k<3;k++){const t0=a+(b-a)*k/3,t1=a+(b-a)*(k+1)/3,z=z0+(z1-z0)*(k+1)/3;P.push([[pt(i,t0),pt(i+1,t0),pt(i+1,t1),pt(i,t1)],Math.max(0,z0-1.6),z,(i%8===0)?'#b8bcc4':tone(S,k*.07),'#e4ddcc',0])}
      P.push([[pt(i,o?.45:.76),pt(i+1,o?.45:.76),pt(i+1,1),pt(i,1)],0,o?9:20.6,o?'#d6ccb8':'#d8d0c0',o?'#d6ccb8':'#dcd2be',0]);if(!o)P.push([[pt(i,.7),pt(i+1,.7),pt(i+1,.8),pt(i,.8)],21.6,23,'#f8f8f4','#f8f8f4',1])}
    for(let i=0;i<N;i++)if(out(i)!==out((i+N-1)%N)){const a=pt(i,.76),b=pt(i,1);P.push([[a,b,[b[0]+.4,b[1]+.4],[a[0]+.4,a[1]+.4]],0,20.6,'#d8d0c0','#cfc5b0',0])}
    const ring=make(P,(g,Q)=>{
      const seat=(i,t,z,k)=>{const p=pt(i,t),v=T(p[0]-c[0],p[1]-c[1]),w=T(0,0);if(!st.top&&v[1]-w[1]>-30)return;const [x,y]=Q(p[0]+(N2(i*9,k)-.5)*5,p[1]+(N2(i*9,k+50)-.5)*3,z);R(g,x,y-2,2,2,pick(['#f0c8a0','#a87048','#f8f8f8','#c0c8d8','#e8b088'],N2(k,i)));R(g,x,y,2,1,N2(i,k)<.6?'#142850':'#e8e8f0')};
      if(G)for(let i=0;i<N;i++){const o=out(i);for(const [a,b,z0,z1] of o?bl:lv)for(let k=0;k<26;k++){const u=N2(i*7+k,a*100|0);seat(i,a+(b-a)*u,z0+(z1-z0)*Math.ceil(u*3)/3,k)}}
      if(st.top)return;
      // tall arched windows and the name over the gates
      for(let i=0;i<N;i++){const p=pt(i,1),r=pt(i+1,1),v=T(p[0]-c[0],p[1]-c[1]),w=T(0,0);if(v[1]-w[1]<60)continue;const A=Q(...p),B=Q(...r),n=Math.max(1,Math.abs(B[0]-A[0])/15|0),top=out(i)?6:15;for(let k=0;k<n;k++){const t=(k+.5)/n,x=A[0]+(B[0]-A[0])*t|0,y=A[1]+(B[1]-A[1])*t|0;lancet(g,x-4,y-14,8,top*7-22,'#5c6478');R(g,x-4,y-10,8,10,'#48404c')}for(let s=0;s<=Math.abs(B[0]-A[0]);s++){const t=s/Math.max(1,Math.abs(B[0]-A[0])),x=A[0]+(B[0]-A[0])*t,y=A[1]+(B[1]-A[1])*t;R(g,x,y-(out(i)?66:144),1,2,'#a89c84')}}
      let m=null;for(let i=0;i<N;i++){const p=pt(i,1),d=T(p[0]-c[0],p[1]-c[1])[1]-T(0,0)[1];if(!out(i)&&(!m||d>m[0]))m=[d,p]}if(m&&m[0]>60){const [x,y]=Q(...m[1]);big(g,'YANKEE STADIUM',x-tw('YANKEE STADIUM')*2,y-141,'#d8a838',4)}
    },{via:2,over:1});
    F.k=-1e8;F.flood=G?.75:.1;ring.flood=G?.5:.1;return [F,ring]},{x:h[0]+45,y:h[1]-40});
  const POS=[[0,18.4],[0,-1.6],[-40,31],[-14,44],[14,43],[38,32],[-28,88],[0,98],[28,88]].map(([a,r])=>r<0?[h[0]-U(0)[0]*1.8,h[1]-U(0)[1]*1.8]:q(a*Math.PI/180,r));
  EV.push(C=>{if(!C.dyn)return;const k=st.view+st.season+game();if(!EV.g||EV.g.k!==k){const own=items.filter(i=>i.park);if(!own.length)return;if(EV.g){const n=MARKS.find(m=>m.name==='Yankee Stadium').solids();own.forEach((o,i)=>Object.assign(o,n[i],{park:1,k:o.k}))}EV.g={k}}});
  const pin=C=>{if(!game())return;const t=beat(1)%6,face=p=>DIRW(h[0]-p[0],h[1]-p[1]);
    for(const [i,p] of POS.entries())person_(C,who(8700+i,{top:'#f8f8f8',leg:'#f0f0f4',hat:1,hc:'#182848',skirt:0,bag:0,coat:0,kid:0}),p[0],p[1]+Math.sin(beat(.6)+i)*.5,i===1?0:face(p),t<2&&i===0?beat(5):0);
    person_(C,who(8720,{top:'#a0a8b4',leg:'#a0a8b4',hat:1,hc:'#a83038',skirt:0,bag:0}),h[0]-1.2,h[1]-1,DIRW(...U(0)));
    const b=t<2?null:t<2.7?[q(0,18.4-(t-2)/.7*18),4]:t<4.8&&(beat(1)/6|0)%2?[q(((beat(1)/6|0)%7-3)*.2,(t-2.7)*46),4+Math.sin((t-2.7)/2.1*Math.PI)*90]:null;
    if(b)thing(C,b[0][0],b[0][1],(g,u,v)=>{R(g,u-1,v,3,1,'#28402866');const z=C.dyn?b[1]:0;R(g,u-1,v-z-3,3,3,'#fff')},2e3)};
  EV.push(C=>{if(C.dyn){const m=[];pin({...C,dyn:m});const k=Math.max(...pts.map(p=>T(...p)[1]))+.5;for(const e of m){e.k=k+e.k/1e5;C.dyn.push(e)}if(C.lit&&game())for(const p of [q(0,60),q(-.5,50),q(.5,50),q(0,18),q(-.3,96),q(.3,96)]){const [X,Y]=T(...p);C.dyn.push({li:[X,Y,150,'#b0b8a8'],k:k+1})}}else pin(C)});
  if(D.shops)for(const x of [246,262,282])for(let y=176;y>158;y-=.5)if(gnd(x,y)===2&&gnd(x,y-1)===1){STALLS.push([x,y+1,3,'caps']);break}
  STALL.caps=['#203870','#f8f8f8',(g,x,i)=>{const c=i%3===2?'#c83040':i%3?'#f8f8f8':'#182848';R(g,x,-4,6,4,c);R(g,x+5,-1,3,1,c);R(g,x+2,-3,2,2,i%3===1?'#182848':'#fff')}]
}
if(D.id==='stapleton'){
  const pts=skip(5013729),S='#a85840',E='#984834',r='#5c5868';
  mark('Edgewater Village Hall','A brick hall from 1889 in Tappen Park.',pts,20,()=>[make([bx(204.8,115.2,211.6,130,0,8,r,E),bx(211,116.6,232,128.8,0,8,r,E),...gable(211,116.6,232,128.8,8,13,6,r,S,1,1),...gable(204.8,115.2,211.6,130,8,13.4,6,r,S,0,1),bx(219,114.6,223.4,119,0,16,S,E,2),bx(218.6,114.2,223.8,119.4,15.4,16.2,'#e8dcc4','#d0c0a4',3),...pyr(221.2,116.8,2.5,16.2,23,8,r,'#4c4858',4)],(g,P)=>{
    const W=(x,y,w,h)=>{lancet(g,x-1,y+1,w+2,h+1,'#e0d0b0');lancet(g,x,y,w,h,'#38485c');R(g,x,y-(h>>1),w,1,'#e8dcc8')};
    for(const [d,y] of [[3,116.6],[1,128.8]])wall(P,211.6,y,232,y,d,(x,w,z)=>{for(let i=8;i<w-10;i+=20){W(x+i,z(1),9,18);W(x+i,z(4.6),9,18)}R(g,x,z(4),w,2,'#d0a888')});
    for(const [d,y] of [[3,115.2],[1,130]])wall(P,204.8,y,211.6,y,d,(x,w,z)=>{W(x+9,z(1),12,20);W(x+w-21,z(1),12,20);W(x+(w>>1)-8,z(4.6),16,24)});
    for(const [d,x] of [[2,204.8],[0,232]])wall(P,x,116,x,129,d,(x,w,z)=>{for(let i=8;i<w-10;i+=20){W(x+i,z(1),9,18);W(x+i,z(4.6),9,18)}});
    wall(P,219,114.6,223.4,114.6,3,(x,w,z)=>{const m=x+w/2|0;lancet(g,m-9,z(0),18,24,'#e0d0b0');lancet(g,m-7,z(0),14,22,'#583828');W(m-5,z(5),10,20);clockAt(g,m,z(12.8),8,0)});for(const a of [[1,[219,119,223.4,119]],[2,[219,114.6,219,119]],[0,[223.4,114.6,223.4,119]]])wall(P,...a[1],a[0],(x,w,z)=>clockAt(g,x+w/2|0,z(12.8),8,0))
  },{via:2,flood:.3})]);
  for(const [i,q] of [[250,121],[256,133],[186,128]].entries())if(!solid(...q))EXTRAS.push({kind:'game',x:q[0],y:q[1],i,a:who(8800+i),b:who(8820+i),c:who(8840+i)});
  EV.push(C=>shine(C,221,113,12,40,'#d8b070'))
}
// ---------- fronts for the ones that stay buildings
const temple=(n,S,li,d)=>(b,w,h,o)=>{
  const main=o.main&&(b.bin===NYSE?o.dir===0||o.dir===2:o.dir===3||o.dir===1)&&w>90;if(!main)return faceT(b,w,h,o);
  const [c,g]=cv(w,h),wins=[],dk='#48505c',ph=Math.min(46,w*.17|0),ch=h-ph-34;
  R(g,0,0,w,h,S);R(g,0,h-22,w,22,tone(S,-.08));
  if(b.bin===NYSE){R(g,0,h-34,w,34,tone(S,-.06));for(let i=0;i<7;i++){const x=w*(i+.5)/7|0;lancet(g,x-8,h-2,16,24,'#38404c');wins.push([x-8,h-26,16,24,.2,0])}}
  else for(let i=0;i<9;i++){R(g,w*.04+i*1.5,h-22+i*2.4,w*.92-i*3,2,i%2?li:d)}
  const y0=ph+12,y1=b.bin===NYSE?h-36:h-22;R(g,8,y0,w-16,y1-y0,dk);
  for(let x=12;x<w-12;x+=9)R(g,x,y0,1,y1-y0,'#788898');for(let y=y0+9;y<y1;y+=11)R(g,8,y,w-16,1,'#788898');wins.push([8,y0,w-16,y1-y0,.3,0]);
  for(let i=0;i<n;i++){const x=10+(w-20-13)*i/(n-1)|0;R(g,x,y0,13,y1-y0,li);R(g,x+9,y0,4,y1-y0,d);for(const k of [3,6])R(g,x+k,y0+4,1,y1-y0-8,tone(li,-.12));R(g,x-2,y0-2,17,5,li);R(g,x-2,y1-4,17,4,li);wins.push([x,y0,0,0,2,0])}
  R(g,0,ph,w,10,li);R(g,0,ph+8,w,2,d);for(let x=2;x<w;x+=5)R(g,x,ph+4,2,2,d);
  for(let j=0;j<ph;j++){const q=(j/ph)*w/2;R(g,0,j,w/2-q,1,tone(S,-.2));R(g,w/2+q,j,w/2-q+1,1,tone(S,-.2));R(g,w/2-q,j,q*2,1,j<3||w/2-q<0?li:tone(S,.04));R(g,w/2-q,j,4,1,li);R(g,w/2+q-4,j,4,1,d)}
  if(b.bin===NYSE)for(let i=-5;i<=5;i++){const H=ph*.56*(1-Math.abs(i)/7.5),x=w/2+i*w*.058|0;R(g,x-3,ph-H,6,H,li);R(g,x+1,ph-H,2,H,d);disc(g,x,ph-H-2|0,3,li)}
  return [c,wins]
};
FRONTS[NYSE]=temple(6,'#d8d0c0','#f4efe4','#a89c88');FRONTS[FED]=temple(8,'#ccc6ba','#eeeae0','#9c9484');
FRONTS[RCMH]=(b,w,h,o)=>{const [c,g]=cv(w,h),wins=[],S='#c8bca4';R(g,0,0,w,h,S);for(let x=0;x<w;x+=18){R(g,x,0,2,h,'#dcd2bc');for(let y=16;y<h-52;y+=16){R(g,x+6,y,9,9,'#485464');wins.push([x+6,y,9,9,N2(x,y),0])}}R(g,0,0,w,5,'#e8dfca');R(g,0,h-32,w,32,'#302830');for(let x=6;x<w-12;x+=16){R(g,x,h-24,12,24,'#c89848');R(g,x+2,h-21,8,18,'#f8e0a0');wins.push([x+2,h-21,8,18,.01,3])}return [c,wins]};
function markWall(g,B,q,wins,ox,oy,sign,Y){
  const b=B.b,{x,w,H,dir}=q;
  if(b.bin===NYSE&&(dir===0)&&q.main&&w>90){const y=Y(w/2)-H+58,W=w*.5|0,X=x+(w-W)/2|0,h=H-108;if(h>30){R(g,X-1,y-1,W+2,h+2,INK);for(let i=0;i<13;i++)R(g,X,y+h*i/13,W,Math.ceil(h/13),i%2?'#f8f4f0':'#c83040');R(g,X,y,W*.4,h*7/13,'#304888');for(let i=0;i<50;i++)R(g,X+3+(i%10)*W*.038,y+3+(i/10|0)*h*.1,2,2,'#fff')}}
  if(b.bin===RCMH&&q.main&&w>60&&(dir===2||dir===3)){sign('RADIO CITY',x+w/2,Y(w/2)-54,Math.min(5,w/90|0)||2,'#28183c','#ff5868',1);sign('MUSIC HALL',x+w/2,Y(w/2)-86,2,'#28183c','#58e0f0',1)}
  if(D.id==='bedstuy'&&!q.street&&!q.front&&w>66&&H>50&&N2(b.bin,4)<.3)g.drawImage(mural(b.bin,Math.min(w-12,140),H-16),x+6,Y(w/2)-H+9)
}
function markBuild(g,B,cx,cy,lit){ // the light show on Fifth Avenue
  if(B.b.bin!==SAKS||st.season!=='winter'||(st.view+3)%4!==2||st.min<990&&st.min>30)return;
  const f=beat(4)|0,w=B.x1-B.x0;for(let x=8;x<w-8;x+=9)for(let y=14;y<B.H-40;y+=9){const a=Math.abs(x-w/2)/w,on=((y+a*160|0)/9+f|0)%7;if(on>3)continue;const k=['#ffffff','#78c8f8','#f878c0','#f8d868'][(f/14|0)%4],X=B.x0+x-cx,Y=B.y1-B.H+y-cy;R(g,X,Y,3,3,k);if(lit)R(Lg,X-1,Y-1,5,5,k)}
}
// ---------- hooks
// Overhead and street views use the same game-day test, including rain.
const flat=()=>{
  const v=[st.view,st.season,!!EV.game?.()].join('.');
  return _p.mk?.v===v?_p.mk:_p.mk={v,i:MARKS.flatMap(m=>m.solids())}
};
const stoneArt=i=>sprite('grave'+i,9,12,g=>{const k=['#988c84','#b0a8a0','#7c706c','#a08478'][i];R(g,1,2,7,10,k);R(g,2,1,5,1,k);R(g,1,2,1,10,tone(k,.25));for(let j=0;j<3;j++)R(g,3,4+j*2,4,1,tone(k,-.25))});
const LITUP=[];
function markAssemble(put){
  LITUP.length=0;for(const m of MARKS)for(const i of m.solids()){if(m.name==='Yankee Stadium'){i.park=1;EV.g={k:st.view+st.season+EV.game()}}items.push(i);if(i.flood||i.panes&&i.panes.length)LITUP.push(i)}
  for(const q of EV.stones||[])put(outline(stoneArt(q[2])),q[0],q[1],5,13);
  for(const q of STAT){const [x,y,k,h]=q;if(k==='flag'){const z=Math.min(90,Math.max(50,h*7))|0;put(outline(pole(z)),x,y,3,z+4)}
    else if(k==='obelisk'||k==='column')items.push(make([bx(x-1.6,y-1.6,x+1.6,y+1.6,0,2,'#c8c0b4','#a8a094'),...pyr(x,y,1.1,2,Math.min(17,h),6,'#d8d0c4','#b8b0a4',1)]));
    else if(k==='fountain'){if(D.id==='flatiron')items.push(make([[Array.from({length:20},(_,i)=>[x+5*Math.cos(i*.314),y+5*Math.sin(i*.314)]),0,.6,'#70a8c8','#a8a094'],bx(x-.6,y-.6,x+.6,y+.6,.6,2.4,'#c8c0b4','#a8a094',1)]))}
    else if(k!=='stele'&&k!=='form'){const c=outline(statue(k,h));put(c,x,y,c.width>>1,c.height-2)}}
}
function markDraw(g,cx,cy,dyn,lit){
  const C={g,cx,cy,dyn,lit};
  if(EV.under)EV.under(C);
  if(!dyn){for(const i of flat().i)if(i.x<cx+VW&&i.y<cy+VH&&i.x+i.c.width>cx&&i.y+i.c.height>cy)g.drawImage(i.c,i.x-cx,i.y-cy);
    for(const q of EV.stones||[]){const [X,Y]=T(q[0],q[1]);R(g,X-cx-3,Y-cy-1,6,3,'#a89c94')}
    for(const q of STAT){const [X,Y]=T(q[0],q[1]),x=X-cx|0,y=Y-cy|0;if(q[2]==='stele'||hid(X,Y,cx,cy))continue;R(g,x-6,y-6,13,13,INK);R(g,x-5,y-5,11,11,'#b8b0a8');if(q[2]==='flag')flagUS(g,x,y-5,q[0]);else disc(g,x,y,4,BRZ[0])}}
  else for(const q of STAT)if(q[2]==='flag')thing(C,q[0],q[1],(g,u,v)=>flagUS(g,u+1,v-Math.min(90,Math.max(50,q[3]*7))+1,q[0]),.2);
  if(dyn&&lit)for(const i of LITUP)if(i.x<cx+VW&&i.y<cy+VH&&i.x+i.c.width>cx&&i.y+i.c.height>cy)dyn.push({k:i.k+.02,f:()=>{if(i.flood){Lg.globalAlpha=i.flood;Lg.drawImage(i.c,i.x-cx,i.y-cy);Lg.globalAlpha=1}for(const [x,y,w,h] of i.panes||[]){R(Lg,x+i.x-cx+2,y+i.y-cy+2,Math.max(1,w-2),h-2,'#e8b868')}}});
  for(const e of EV)e(C)
}
function markInspect(X,Y){
  for(const q of STAT){
    const [x,y]=T(q[0],q[1]),height=q[2]==='flag'?Math.min(90,Math.max(50,q[3]*7)):q[2]==='obelisk'?110:46;
    if(Math.abs(X-x)<11&&Y<y+6&&Y>y-(st.top?8:height)){
      say(q[4],q[5],mapPoint(q[0],q[1],q[6]||[55]));return true
    }
  }
  for(const m of MARKS)for(let z=0;z<=(st.top?0:m.z);z+=.8){const [x,y]=TI(X,Y+zUp(z));if(inP(m.pts,x,y)){if(z>0&&!st.top&&m.z>12&&D.b.some(b=>!b.skip&&b.y&&inP(b.pt,...TI(X,Y))))break;
    const radius=Math.max(...m.pts.map(p=>Math.hypot(p[0]-m.x,p[1]-m.y)));
    const d=Math.round(Math.max(60,radius*4,m.z*4.5));
    say(m.name,m.text,mapPoint(m.x,m.y,[d,undefined,st.top?75:radius>m.z?48:31]));return true}}
  return false
}
{const at=(s,x,y)=>NAMES.push({s:clean(s),x,y,p:1});for(const m of MARKS)if(!m.quiet)at(m.name.replace('’',"'"),m.x,m.y);for(const[s,x,y]of({wall:[['New York Stock Exchange',220,103],['Federal Hall',266,222]],rock:[['30 Rockefeller Plaza',90,180],['Radio City Music Hall',78,260],['Saks Fifth Avenue',345,178]],bedstuy:[],dumbo:[['East River',90,330]]}[D.id]||[]))at(s,x,y);if(el)at(EL.name,el.x,el.y);}
