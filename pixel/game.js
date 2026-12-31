const D=HOOD,TILT=D.coast?7:4;let SY=TILT;const SL=D.id==='slope',WW=D.W,HH=D.H,S=8,Z=D.coast?6.4:7.8,pz=h=>h<=20?h*Z:20*Z+2.7*Math.pow(h-20,.78),tz=(b,h)=>b.bin===CHR&&h>92?pz(92)+(h-92)*1.75:pz(h),RES=D.RES,GW=WW*RES,GH=HH*RES,GR=new Uint8Array(GW*GH);{let i=0;for(let k=0;k<D.ground.length;k+=2){GR.fill(D.ground[k],i,i+=D.ground[k+1])}}
const gnd=(x,y)=>x<0||y<0||x>=WW||y>=HH?9:GR[(y*RES|0)*GW+(x*RES|0)];
const st={view:D.view||0,season:D.coast?'summer':'fall',wet:0,min:15*60+30,run:1,zoom:3,cx:200,cy:150,t:0,follow:1,lbl:null};Object.assign(st,KEEP);
const Q=new URLSearchParams(FIRST?location.hash.slice(1):'');FIRST=0;
const SEAS=['spring','summer','fall','winter'];
const num=(k,min,max,fallback)=>Q.has(k)&&Number.isFinite(+Q.get(k))?Math.max(min,Math.min(max,+Q.get(k))):fallback;
if(SEAS.includes(Q.get('season')))st.season=Q.get('season');
st.view=Math.round(num('view',0,3,st.view));
st.min=num('hour',0,24,st.min/60)*60%1440;
st.wet=num('wet',0,1,st.wet);st.intensity=num('strength',.08,1,st.intensity??.6);
if(Q.get('precip')==='rain'||Q.get('precip')==='snow')st.precip=Q.get('precip');
const snowing=()=>st.precip?st.precip==='snow':st.season==='winter';
st.day=Math.round(num('day',1,366,st.day||0));
st.year=Math.round(num('year',2007,9999,st.year||new Date().getFullYear()));
if(Q.get('stop'))st.run=0;
if(Q.get('top'))st.top=1;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
// world metres to picture pixels, for each of the four ways of facing
const T=(x,y,v=st.view)=>v===0?[x*S,(HH-y)*SY]:v===1?[y*S,x*SY]:v===2?[(WW-x)*S,y*SY]:[(HH-y)*S,(WW-x)*SY];
const TI=(X,Y,v=st.view)=>{X/=S;Y/=SY;return v===0?[X,HH-Y]:v===1?[Y,X]:v===2?[WW-X,Y]:[WW-Y,HH-X]};
const size=(v=st.view)=>v%2?[HH*S,WW*SY]:[WW*S,HH*SY];
const rel=(d,v=st.view)=>(d-(v+3)%4+4)%4; // 0 toward you, 1 right, 2 away, 3 left
// where you can't walk
const SOLID=new Uint8Array(GW*GH);
for(const b of D.b){b.pt=[];for(let i=0;i<b.p.length;i+=2)b.pt.push([b.p[i],b.p[i+1]]);if(b.bin===GCT){b.h=32;b.L=null}if(b.L){b.L.sort((a,q)=>a.z-q.z);for(const l of b.L){l.pt=[];for(let i=0;i<l.p.length;i+=2)l.pt.push([l.p[i],l.p[i+1]])}}let y0=1e9,y1=0;for(const p of b.pt){y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}const G=b.pt.map(p=>[p[0]*RES,p[1]*RES]);for(let y=Math.max(0,y0*RES|0);y<Math.min(GH,y1*RES);y++){const X=span(G,y+.5);for(let i=0;i+1<X.length;i+=2)SOLID.fill(1,y*GW+Math.max(0,Math.min(GW,X[i]|0)),y*GW+Math.max(0,Math.min(GW,X[i+1]+1|0)))}b.c0=[b.pt.reduce((a,p)=>a+p[0],0)/b.pt.length,b.pt.reduce((a,p)=>a+p[1],0)/b.pt.length];b.doors=[];b.shops=[]}
if(D.coast){
  // The foreshore is walkable down to the last few feet of wash.
  for(let i=0;i<GW;i++){
    const u=i/(2*RES),k=u|0,y=D.coast[k]+(u-k)*(D.coast[k+1]-D.coast[k]);
    for(let j=0;j<(y-1.6)*RES;j++)SOLID[j*GW+i]=1;
    for(let j=244*RES;j<440*RES;j++){
      const x=i/RES,v=j/RES;
      if((Math.abs(x-346)<21&&Math.abs(v-324+.24*(x-346))<6.5)||
        (v>296&&v<440&&Math.abs(x-476-.24*(v-367))<(v<320||v>408?14:10)))SOLID[j*GW+i]=1;
      if(GR[j*GW+i]===0)GR[j*GW+i]=6
    }
  }
}
if(D.water)for(let i=0;i<GR.length;i++)if(GR[i]===7)SOLID[i]=1;
if(D.id==='times')for(let j=357*RES;j<375*RES;j++)SOLID.fill(1,j*GW+178.6*RES|0,j*GW+194.4*RES|0);
const solid=(x,y)=>x<1||y<1||x>=WW-1||y>=HH-1||SOLID[(y*RES|0)*GW+(x*RES|0)];
const near=(x,y,t)=>{let q=null,m=t;for(const b of D.b){for(let i=0;i<b.pt.length;i++){const a=b.pt[i],c=b.pt[(i+1)%b.pt.length],dx=c[0]-a[0],dy=c[1]-a[1],l=dx*dx+dy*dy||1,u=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/l)),d=Math.hypot(a[0]+dx*u-x,a[1]+dy*u-y);if(d<m){m=d;q=b}}}return q};
const DX=[1,0,-1,0],DY=[0,1,0,-1];
for(const s of D.shops){if(/floor|llc|corp|summit events/i.test(s[6]))s[6]='';if(!s.fx){s[2]=(s[2]+3)%4;s.fx=1}const b=near(s[0]-DX[s[2]]*.6,s[1]-DY[s[2]]*.6,4);if(b)b.shops.push(s)}
if(D.id==='midtown')for(let i=0;i<GR.length;i++)if(GR[i]===0||GR[i]===3)GR[i]=2;
for(const s of D.shops)for(let o=.1;o<7;o+=.15)for(let w=-s[3]/2-1.5;w<s[3]/2+1.5;w+=.15){const x=s[0]+DX[s[2]]*o+DY[s[2]]*w,y=s[1]+DY[s[2]]*o+DX[s[2]]*w;if(gnd(x,y)===0&&!solid(x,y))GR[(y*RES|0)*GW+(x*RES|0)]=2}
if(SL){const q=D.b.find(b=>b.bin===3019597).pt,X=q.map(p=>p[0]),Y=q.map(p=>p[1]);for(let y=Math.min(...Y)-14;y<Math.max(...Y)+14;y+=.2)for(let x=Math.min(...X)-9;x<Math.max(...X)+14;x+=.2)if(gnd(x,y)===0)GR[(y*RES|0)*GW+(x*RES|0)]=3}
for(const d of D.doors){const b=near(d[0]-DX[d[2]]*.6,d[1]-DY[d[2]]*.6,3);if(b)b.doors.push({x:d[0],y:d[1],dir:d[2],h:d[3],w:d[4],col:d[5],s:d[6],out:d[7],kind:d[8]})}
for(const b of D.b){const len=[0,0,0,0];b.pt.forEach((a,i)=>{const c=b.pt[(i+1)%b.pt.length],dx=c[0]-a[0],dy=c[1]-a[1],L=Math.hypot(dx,dy);if(b.e[i]===2)len[Math.abs(dy)>Math.abs(dx)?(dy>0?0:2):(dx>0?3:1)]+=L});b.st=len;b.front=b.doors[0]?b.doors[0].dir:b.shops[0]?b.shops[0][2]:Math.max(...len)>2?(b.a.match(/ (5|6) Ave/i)&&(len[0]>3||len[2]>3)?(len[0]>len[2]?0:2):len.indexOf(Math.max(...len))):-1;
  if(!b.doors.length&&b.front>=0&&b.a&&!b.shops.length){let e=-1e9;for(const p of b.pt)e=Math.max(e,p[0]*DX[b.front]+p[1]*DY[b.front]);const f=b.front%2,v=b.pt.map(p=>p[f?0:1]),lo=Math.min(...v),hi=Math.max(...v),row=b.y&&b.y<1910&&hi-lo<9,t=hi-lo>10?.5:b.bin%2?.26:.74,k=lo+(hi-lo)*t;e-=row?.5:0;const p=f?[k,e*DY[b.front]]:[e*DX[b.front],k];b.doors.push({x:p[0],y:p[1],dir:b.front,h:row?1.2+b.bin%5*.1:.2,w:row?1.3:1.1,col:0,s:b.bin%64,out:row?2.8:0,kind:row?1+(b.bin%3>1):0})}}

// ---------- ground
let ground,SW,SHH;const N2=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
let left,above;
function pavement(g,cx,cy){
  if(!ground || cx<left&&left>0 || cy<above&&above>0 ||
     cx+VW>left+ground.width&&left+ground.width<SW ||
     cy+VH>above+ground.height&&above+ground.height<SHH){
    const w=Math.min(VW+448,SW),h=Math.min(VH+448,SHH);
    left=Math.max(0,Math.min(SW-w,cx-224));above=Math.max(0,Math.min(SHH-h,cy-224));
    paintGround(w,h);
  }
  g.drawImage(ground,left-cx,above-cy);
}
function paintGround(w,h){
  const[c,g]=cv(w,h),im=g.createImageData(w,h),P=new Uint32Array(im.data.buffer),se=st.season,win=se==='winter';
  const u=h=>{const[r,G,b]=rgb(h);return 255<<24|b<<16|G<<8|r},A=l=>l.map(u),sea=A(['#2c6c94','#347ca4','#4890b4','#58a0c0']);
  const road=A(win?['#585868','#606070','#686878','#787888']:['#484858','#50505f','#585868','#606070']),walk=A(win?['#c0c0c8','#c8c8d0','#d0d0d8','#e0e4ec']:['#b0a8a0','#b8b0a8','#c0b8b0','#c8c0b8']),jt=u(win?'#a8a8b8':'#989090'),grass=A({spring:['#58a048','#68b050','#78c058','#a0d868'],summer:['#408848','#509850','#60a858','#88c060'],fall:['#889048','#98a050','#a8a858','#c8b060'],winter:['#d8e0ec','#e0e8f0','#e8f0f8','#f8fcff']}[se]),dirt=A(win?['#d0d8e4','#d8e0ec','#e0e8f0','#f0f4f8']:['#886048','#906850','#987058','#a88068']),pat=A(win?['#c8d0dc','#d0d8e4','#d8e0ec','#e8f0f8']:['#a07868','#a88070','#b08878','#b89080']),play=A(win?['#c0c8d4','#c8d0dc','#d0d8e4','#dce4ec']:['#888890','#909098','#9898a0','#a0a0a8']),curbL=u('#d8d4d0'),curbD=u('#787078');
  const stride=w+12,code=new Uint8Array(stride*(h+12)),xs=new Int32Array(stride);
  // T is an axis permutation. Calculate the two parts of the grid address once per row and column.
  const v=st.view;
  for(let j=0;j<stride;j++){
    const a=(left-6+j+.5)/S;
    xs[j]=v===0?a*RES|0:v===1?(a*RES|0)*GW:v===2?(WW-a)*RES|0:((HH-a)*RES|0)*GW;
  }
  for(let i=0;i<h+12;i++){
    const a=(above-6+i+.5)/SY;
    const off=v===0?((HH-a)*RES|0)*GW:v===1?a*RES|0:v===2?(a*RES|0)*GW:(WW-a)*RES|0;
    for(let j=0;j<stride;j++)code[i*stride+j]=GR[off+xs[j]];
  }
  for(let y=above,z=0;y<above+h;y++)for(let x=left,i=(y-above+6)*stride+6;x<left+w;x++,i++){
    const k=code[i],n=N2(x,y),m=N2(x>>1,y>>1);let q;
    if(k===1){q=road[m<.12?0:n<.05?3:m<.3?2:1];if(y&&code[i-stride]===2)q=curbD;else if(y>1&&code[i-2*stride]===2)q=road[0]}
    else if(k===2){q=walk[n<.05?0:m<.1?2:m>.95?3:1];if(x%12===0||y%12===0)q=jt;const e=(x&&code[i-1]===1)||(x<SW-1&&code[i+1]===1)||(y<SHH-1&&code[i+stride]===1)||(y&&code[i-stride]===1);if(e)q=curbL;else if(win&&((y<SHH-7&&code[i+6*stride]===1)||(x>5&&code[i-5]===1)||(x<SW-6&&code[i+5]===1))&&n<.8)q=grass[2+(n<.3)]}
    else if(k===7){q=sea[m<.1?0:n<.05?3:(y+(N2(x>>4,y>>2)*6|0))%9===0&&m<.6?2:1]}
    else if(k===4&&D.lawn||k===3&&D.lawn>1){const t=N2(x+3>>2,y>>2);q=grass[t<.16?2:n<.12?0:n>.96?3:1];if(se==='fall'&&N2(x>>1,y>>1)>.955)q=dirt[2]}
    else if(k===3||k===4||k===5||k===6){q=play[n<.04?0:m<.1?2:1]}
    else{const z=N2(x/40|0,y/56|0),t=N2(x+3>>2,y>>2);if(z<.52){q=grass[t<.16?2:n<.12?0:n>.96?3:1];if(!win&&N2(x>>1,y>>2)>.975&&n<.6)q=u(se==='spring'?'#f8e070':se==='fall'?'#d88838':'#f0f0d8')}else if(z<.78)q=dirt[n<.1?0:m<.12?2:1];else{q=pat[N2(x+(y>>2)%2*4>>3,y>>2)<.3?0:1];if(y%4===0||(x+(y>>2)%2*4)%8===0)q=pat[3]}}
    P[z++]=q}
  g.putImageData(im,0,0);g.translate(-left,-above);
  // paint on the street
  const L=(x0,y0,x1,y1,w,c,dash)=>{const[a,b]=T(x0,y0),[e,f]=T(x1,y1);if(Math.abs(a-e)>Math.abs(b-f)){for(let x=Math.min(a,e)|0;x<Math.max(a,e);x+=dash?16:1)R(g,x,b+(f-b)*(x-a)/(e-a),dash?8:1,w,c)}else for(let y=Math.min(b,f)|0;y<Math.max(b,f);y+=dash?16:1)R(g,a+(e-a)*(y-b)/(f-b),y,w,dash?8:1,c)};
  for(const p of D.paths){const q=p.p,n=q.length,two=p.first>1;if(!two)continue;const dx=q[n-2]-q[0],dy=q[n-1]-q[1],l=Math.hypot(dx,dy);if(l<20||dx+dy<0)continue;const m=10/l;for(const o of[-.12,.14])L(q[0]+dx*m+dy/l*o,q[1]+dy*m-dx/l*o,q[n-2]-dx*m+dy/l*o,q[n-1]-dy*m-dx/l*o,1,win?'#a89860':'#e0b040')}
  for(const[a,b,c1,d1]of D.cross){const[x0,y0]=T(a,b),[x1,y1]=T(c1,d1),l=Math.hypot(c1-a,d1-b)||1,ux=(c1-a)/l,uy=(d1-b)/l;for(let Y=Math.max(above,Math.min(y0,y1)-16|0);Y<Math.min(above+h,Math.max(y0,y1)+16);Y++)for(let X=Math.max(left,Math.min(x0,x1)-16|0);X<Math.min(left+w,Math.max(x0,x1)+16);X++){if(code[(Y-above+6)*stride+X-left+6]!==1)continue;const[p,q]=TI(X+.5,Y+.5),u=(p-a)*ux+(q-b)*uy,v=(p-a)*uy-(q-b)*ux;if(u<.3||u>l-.3||Math.abs(v)>1.5||(u+90)%1.15>.55||N2(X,Y)<.12)continue;R(g,X,Y,1,1,'#d8d8d8')}}
  // the schoolyard
  for(const q of D.courts){const wide=Math.abs(Math.cos(q[3]))>.7,l=q[4]*.4,w=q[5]*.4,ex=(wide?l:w)/2,ey=(wide?w:l)/2,[x0,y0]=T(q[0]-ex,q[1]-ey),[x1,y1]=T(q[0]+ex,q[1]+ey),x=Math.min(x0,x1)|0,y=Math.min(y0,y1)|0,a=Math.abs(x1-x0)|0,b=Math.abs(y1-y0)|0;if(q[2]===17){const k=pick(['#c06850','#5088a8','#589068','#c89048'],N2(x,7));R(g,x,y,a,b,win?tone(k,.55):k);for(let i=0;i<a*b/14;i++)R(g,x+N2(i,1)*a,y+N2(i,2)*b,1,1,tone(k,win?.8:i%2?.2:-.2))}else if(q[2]===0){R(g,x,y,a,b,win?'#b0bcd0':'#507890');const c='#e8e8e0';R(g,x,y,a,1,c);R(g,x,y+b-1,a,1,c);R(g,x,y,1,b,c);R(g,x+a-1,y,1,b,c);const long=a>b;for(const k of l>15?[0,1]:[q[3]>0?1:0]){const W=(long?b:a)*.32|0,K=(long?a:b)*(l>15?.2:.5)|0,X=long?(k?x+a-K:x):x+(a-W>>1),Y=long?y+(b-W>>1):(k?y+b-K:y),A_=long?K:W,B_=long?W:K;g.strokeStyle=c;R(g,X,Y,A_,1,c);R(g,X,Y+B_-1,A_,1,c);R(g,X,Y,1,B_,c);R(g,X+A_-1,Y,1,B_,c)}if(l>15)long?R(g,x+a/2,y,1,b,c):R(g,x,y+b/2,a,1,c)}}
  if(SL)for(let i=0;i<9;i++){const[x,y]=T(207+i%2*.9-(i%3===2?0:0),128-i*1.0);R(g,x-3,y-3,7,7,'#f0e8d8');R(g,x-2,y-2,5,5,win?'#c0c8d4':'#889098');txt(g,String(i+1),x-1,y-2,'#f0e8d8')}
  // shade beside the buildings, and under the trees
  if(!st.top)for(const b of D.b)fillP(g,b.pt.map(p=>T(...p)),'rgba(40,24,80,.26)',b.h>30?26:b.h>8?12:6,0);
  for(const t of D.trees){const[x,y]=T(t[0],t[1]);if(x<left-160||y<above-160||x>left+w+160||y>above+h+160)continue;if(gnd(t[0],t[1])===2){R(g,x-6,y-5,13,10,win?'#e8eef4':'#785848');R(g,x-6,y-5,13,1,'#686070')}const r=Math.max(10,t[3]*6)|0;g.fillStyle='rgba(40,24,80,.22)';if(!st.top)for(let j=-r>>1;j<=r>>1;j++){const w=Math.sqrt(Math.max(0,1-(j/(r*.5))**2))*r|0;g.fillRect((x|0)-w+4,(y|0)+j,w*2,1)}if(se==='fall'||se==='spring'&&/pear|cherry/i.test(D.species[t[4]]))for(let i=0;i<34;i++){const a=N2(i,x|0)*6.28,m=N2(i,y|0)*r*1.7,X=x+Math.cos(a)*m,Y=y+Math.sin(a)*m*.7;R(g,X,Y,i%3?1:2,1,se==='spring'?'#f8f0f0':pick(['#d89030','#c06028','#e8c040','#a04828'],N2(i,3)))}}
  if(seaside)seaside.ground(g,w,h);ground=c}

// ---------- buildings, drawn once for each way of facing and season
let items=[],builds=[];
function build(b){if(b.skip)return null;const P=b.pt.map(p=>T(p[0],p[1]).map(Math.round)),H=Math.max(12,Math.round(pz(b.h)));let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of P){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}if(x1-x0<3)return null;let HT=H;if(b.L)for(const l of b.L)HT=Math.max(HT,Math.round(b.bin===CHR?tz(b,204)+290:pz(l.t)));const up=HT+(b.bin===GCT?60:b.bin===APOLLO?70:34),n=x1-x0,tp=new Float32Array(n).fill(1e9),pr=new Float32Array(n).fill(-1);P.forEach((a,i)=>{const q=P[(i+1)%P.length];if(a[0]===q[0])return;const lo=Math.min(a[0],q[0]),hi=Math.max(a[0],q[0]);for(let x=lo;x<hi;x++){const y=a[1]+(x+.5-a[0])*(q[1]-a[1])/(q[0]-a[0]);tp[x-x0]=Math.min(tp[x-x0],y);pr[x-x0]=Math.max(pr[x-x0],y)}});return{b,P,H,HT,up,tp,pr,x:x0-30,y:y0-up,w:n+60,hh:y1-y0+up+44,k:y1-1,x0,x1,y0:y0-HT,y1,base0:y0,cut:0,wins:[]}}
// one stage of a tower
function stage(g,b,pt,z0,z1,ox,oy,wins,rf,win){const V=st.view,dn=(V+3)%4,P=pt.map(p=>T(p[0],p[1]).map(Math.round)),h0=Math.round(tz(b,z0)),h1=Math.round(tz(b,z1)),H=h1-h0;if(H<2)return;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of P){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}const n=x1-x0;if(n<3)return;const pr=new Float32Array(n).fill(-1),wall=wallOf(b);P.forEach((a,i)=>{const q=P[(i+1)%P.length];if(a[0]===q[0])return;const lo=Math.min(a[0],q[0]),hi=Math.max(a[0],q[0]);for(let x=lo;x<hi;x++){const y=a[1]+(x+.5-a[0])*(q[1]-a[1])/(q[0]-a[0]);if(y>pr[x-x0])pr[x-x0]=y}});
  fillP(g,P,'rgba(30,18,60,.3)',ox+7,oy-h0+3);fillP(g,P,win?'#ffffff':tone(wall,.3),ox,oy-h1);g.fillStyle=rf;for(let y=y0+3;y<y1-1;y++){const X=span(P,y+.5);for(let i=0;i+1<X.length;i+=2)if(X[i+1]-X[i]>7)g.fillRect(Math.round(X[i])+3+ox,y+oy-h1,Math.round(X[i+1])-Math.round(X[i])-6,1)}
  for(let i=0,s=0;i<=n;i++)if(i===n||i>s&&Math.abs(pr[i]-pr[i-1])>5){const w=i-s;if(w>2){const tall=H>11,[f,wn]=tall?(b.c[0]==='D'||b.c[0]==='C'||/^R[MR0-9]/.test(b.c)?face(b,w,H,{front:0,street:1,shops:[],doors:[],dir:dn,season:st.season,raise:0,tier:1}):faceT(b,w,H,{tier:1,dir:dn,season:st.season})):[null,[]];for(let k=0;k<w;k++){const y=Math.round(pr[s+k])+oy-h1;if(f)g.drawImage(f,k,0,1,H,x0+s+k+ox,y,1,H);else R(g,x0+s+k+ox,y,1,H,tone(wall,-.1));const sl=pr[Math.min(n-1,s+k+3)]-pr[Math.max(0,s+k-3)];if(Math.abs(sl)>1.2&&Math.abs(sl)<18)R(g,x0+s+k+ox,y,1,H,sl>0?'rgba(255,240,196,.13)':'rgba(34,18,58,.24)')}for(const q of wn){const k=Math.max(0,Math.min(n-1,s+q[0]+(q[2]>>1)));wins.push([x0+s+q[0],Math.round(pr[k])-h1+q[1],q[2],q[3],q[4],q[5],q[6]])}}s=i}
  if(n>50&&y1-y0>40)for(let i=0;i<3;i++){const X=x0+ox+n*(.25+i*.22)|0,Y=y0+oy-h1+(y1-y0)*.45|0;R(g,X,Y-6,14,12,INK);R(g,X+1,Y-5,12,10,'#a8acb4');R(g,X+3,Y-4,8,5,'#606470');R(g,X+1,Y+3,12,2,'#787c88')}}
function paint(B){const{b,P,H,x0,x1,y1,up}=B,y0=B.base0,V=st.view,dn=(V+3)%4,n=x1-x0;
  B.ads=null;const pad=30,dnp=44,[c,g]=cv(n+pad*2,y1-y0+up+dnp),ox=pad-x0,oy=up-y0,pr=new Float32Array(n).fill(-1),tp=new Float32Array(n).fill(1e9),ed=new Int16Array(n),sl_=new Float32Array(n),r=rng(b.bin),win=st.season==='winter',wins=[],se=st.season,tl=b.h>30||b.L&&b.L[b.L.length-1].t>45,tall=tl&&!(b.c[0]==='D'||b.c[0]==='C'||/^R[MR0-9]/.test(b.c));
  P.forEach((a,i)=>{const q=P[(i+1)%P.length];if(a[0]===q[0])return;const lo=Math.min(a[0],q[0]),hi=Math.max(a[0],q[0]);for(let x=lo;x<hi;x++){const y=a[1]+(x+.5-a[0])*(q[1]-a[1])/(q[0]-a[0]);if(y>pr[x-x0]){pr[x-x0]=y;ed[x-x0]=b.e[i];sl_[x-x0]=(q[1]-a[1])/(q[0]-a[0])}tp[x-x0]=Math.min(tp[x-x0],y)}});
  // roof
  const rf=win?'#e8eef6':pick(['#807c84','#6c6874','#98949c','#b8b4b4','#585460','#887870'],r()),wall=tall?wallOf(b):b.k||'#a07860',cap=win?'#ffffff':tone(b.m===2?'#8c5c48':wall,.28);fillP(g,P,cap,ox,oy-H);
  {g.fillStyle=rf;for(let y=y0+3;y<y1-1;y++){const X=span(P,y+.5);for(let i=0;i+1<X.length;i+=2)if(X[i+1]-X[i]>7)g.fillRect(Math.round(X[i])+3+ox,y+oy-H,Math.round(X[i+1])-Math.round(X[i])-6,1)}for(let i=0;i<n*(y1-y0)/70;i++){const X=x0+5+r()*(n-12),Y=y0+6+r()*(y1-y0-12),I=span(P,Y);if(I.length>1&&X>I[0]+4&&X<I[1]-6)R(g,X+ox,Y+oy-H,2+r()*3,1,tone(rf,r()<.5?-.12:.14))}
    for(let y=y0+3;y<y0+5;y++){const X=span(P,y+.5);if(X.length>1)R(g,X[0]+3+ox,y+oy-H,X[1]-X[0]-6,1,tone(rf,-.28))}for(let y=y0+4;y<y1-2;y++){const X=span(P,y+.5);if(X.length>1&&X[1]-X[0]>8)R(g,Math.round(X[0])+3+ox,y+oy-H,2,1,tone(rf,-.22))}}
  const D_=y1-y0,mx=x0+n/2+ox,my=y0+D_/2+oy-H;if(b.a&&b.f>1&&n>20&&D_>30&&!b.L&&b.bin!==GCT){const col=tone(wall,-.1);
    for(const s of[0,1])if(r()<.62){const X=s?x1+ox-9:x0+ox+2,Y=y0+oy-H+D_*(.2+r()*.5);R(g,X-1,Y-9,9,14,INK);R(g,X,Y-8,7,12,col);R(g,X+5,Y-8,2,12,tone(col,-.25));R(g,X-1,Y-10,9,2,win?'#fff':tone(col,.3));for(const k of[1,4])R(g,X+k,Y-12,2,3,'#b06848')}
    const Y=my-D_*.18|0;if(r()<.6){R(g,mx-6,Y,11,8,INK);R(g,mx-5,Y+1,9,6,'#78a0b8');R(g,mx-5,Y+1,9,1,'#c0e0f0');R(g,mx,Y+1,1,6,'#e0e8e8')}else{R(g,mx-5,Y-3,9,11,INK);R(g,mx-4,Y-2,7,9,'#907868');R(g,mx-4,Y+2,7,5,'#685048')}
    const q=r(),y2=my+D_*.16|0;if(q<.18){for(let i=0;i<3;i++)for(let j=0;j<2;j++){R(g,mx-15+i*10,y2+j*7,9,6,'#203868');R(g,mx-15+i*10,y2+j*7,9,1,'#5080b8');R(g,mx-11+i*10,y2+j*7,1,6,'#4068a0')}}else if(q<.36){R(g,mx-14,y2-3,28,14,'#a87850');for(let i=0;i<14;i+=3)R(g,mx-14,y2-3+i,28,1,'#886040');R(g,mx-10,y2-2,6,5,se==='winter'?'#7a9068':'#489048');R(g,mx+5,y2+1,5,4,'#e8e0d0');R(g,mx+6,y2-7,1,8,'#606068');if(se!=='winter'){R(g,mx+1,y2-10,11,3,'#d85848');R(g,mx+4,y2-11,5,1,'#e88878')}}else if(q<.6){R(g,mx-6,y2-2,12,9,INK);R(g,mx-5,y2-1,10,7,'#b8bcc0');R(g,mx-3,y2,6,4,'#686c78');R(g,mx-1,y2+1,2,2,'#404450')}}
  if(!b.L&&!tl&&b.bin!==GCT&&(b.t||b.h>19&&b.a)){const X=mx-n*.22|0,Y=y0+oy-H+18;for(const k of[0,6,12])R(g,X+k,Y,2,10,'#403840');R(g,X-2,Y-17,18,18,INK);R(g,X-1,Y-16,16,16,'#a07048');for(let i=0;i<16;i+=3)R(g,X-1+i,Y-16,1,16,'#805838');R(g,X-1,Y-11,16,1,'#584038');R(g,X-1,Y-4,16,1,'#584038');for(let i=0;i<6;i++)R(g,X-1+i*1.4,Y-17-i,16-i*2.8,1,win?'#fff':'#685058')}
  // walls that face you
  for(let i=0;i<n;i++)if(pr[i]>0)R(g,x0+i+ox,Math.round(pr[i])-H+oy,1,H,tone(wall,-.22));const segs=[];for(let i=0,s=0;i<=n;i++)if(i===n||i>s&&(Math.abs(pr[i]-pr[i-1])>5||i-s>9&&n-i>9&&Math.abs(sl_[i]-sl_[i-1])>.3||(ed[i]===0)!==(ed[i-1]===0)&&Math.abs(pr[i]-pr[i-1])>2)){if(i-s>2)segs.push([s,i]);s=i}
  const F=b.front===dn;let best=segs.length?segs.reduce((a,q)=>{const w=q[1]-q[0]+(pr[q[0]+q[1]>>1]>y1-10?40:0);return w>a[0]?[w,q]:a},[0,null])[1]:null;
  for(const sg of segs){const[s,e]=sg,w=e-s,cnt=[0,0,0,0];for(let i=s;i<e;i++)cnt[ed[i]]++;const street=cnt[2]>w*.3||cnt[3]>w*.5,front=F&&sg===best,party=!street&&!front&&cnt[0]>w*.8,md=pr[(s+e)>>1],inr=(X)=>X>=x0+s-3&&X<=x0+e+3;
    const ds=front?b.doors.filter(d=>d.dir===dn).map(d=>({...d,sx:T(d.x,d.y)[0]})).filter(d=>inr(d.sx)).map(d=>({...d,x:d.sx-x0-s})):[],sh=b.shops.filter(q=>q[2]===dn).map(q=>Object.assign([...q],{x:T(q[0],q[1])[0]-x0-s,w:Math.max(24,Math.round(q[3]*S))})).filter(q=>inr(q.x+x0+s)).sort((a,b)=>!!b[6]-!!a[6]).reduce((a,q)=>{if(!a.some(k=>Math.abs(k.x-q.x)<(k.w+q.w)*.42))a.push(q);return a},[]);
    const raise=ds[0]&&ds[0].kind>0&&ds[0].h>.6?Math.round(ds[0].h*7):0,[f,wn]=(b.bin===GCT?faceGC:FRONTS[b.bin]||(tall&&!party?faceT:face))(b,w,H,{main:sg===best,front,street:street||front,party,rear:!street&&!front,shops:sh,doors:ds,dir:dn,season:se,raise});
    for(let i=0;i<w;i++){const y=Math.round(pr[s+i]);g.drawImage(f,i,0,1,H,x0+s+i+ox,y-H+oy,1,H);const sl=(pr[Math.min(n-1,s+i+3)]-pr[Math.max(0,s+i-3)]);if(Math.abs(sl)>1.2&&Math.abs(sl)<9)R(g,x0+s+i+ox,y-H+oy,1,H,sl>0?'rgba(255,240,196,.13)':'rgba(34,18,58,.24)')}
    R(g,x0+s+ox-(s?0:0),md-H+oy,1,H,tone(wall,-.4));
    for(const q of wn){const k=Math.max(0,Math.min(n-1,s+q[0]+(q[2]>>1)));wins.push([x0+s+q[0],Math.round(pr[k])-H+q[1],q[2],q[3],q[4],q[5],q[6]])}
    dressWall(g,B,{x:x0+s+ox,s,w,H,dir:dn,street:street||front,front,pr,main:sg===best},wins,ox,oy);
    // stoops and the little front yards
    if(front&&!sh.length){let dep=0;{const[X,Y]=[x0+(s+e)/2,y1];for(let k=4;k<60;k++){const[a,q]=TI(X,Y+k);const z=gnd(a,q);if(z===2){dep=k;break}if(z===1)break}}
      const stp=ds.filter(d=>raise&&d.out>0).slice(0,1),yb=Math.round(y1)+oy;if(dep>9&&dep<44){const xa=x0+s+ox,gap=stp[0]?stp[0].px+xa:-99;R(g,xa,yb,w,dep,win?'#e4ecf4':pick(['#a08878','#908078','#789058'],r()));for(let i=2;i<w-3;i+=5)if(Math.abs(xa+i-gap)>11&&r()<.7){const h=3+r()*5|0;R(g,xa+i-1,yb+dep*.45-h,5,h+1,win?'#d8e4ec':'#386840');R(g,xa+i,yb+dep*.45-h,3,h-1,win?'#f4f8fc':'#58904c');if(!win&&r()<.4)R(g,xa+i+1,yb+dep*.45-h+1,1,1,pick(se==='fall'?['#e88030','#d04838','#e8c040']:['#f07898','#f8e060','#f0f0f0','#a878d8'],r()))}
        if(se==='fall'&&r()<.45){const X=xa+(gap>xa+w/2?4:w-10);R(g,X,yb+dep-9,6,5,'#e07828');R(g,X+1,yb+dep-9,1,5,'#f0a050');R(g,X+2,yb+dep-11,1,2,'#588040')}if(r()<.4){const X=xa+(gap>xa+w/2?w*.25:w*.6)|0;for(const k of[0,8]){R(g,X+k,yb+dep-14,7,9,INK);R(g,X+k+1,yb+dep-13,5,8,k?'#3868a0':'#484850');R(g,X+k,yb+dep-15,7,2,k?'#5088c0':'#606068')}}
        for(let i=0;i<w;i+=3)if(Math.abs(xa+i-gap)>10)R(g,xa+i,yb+dep-8,1,8,'#282430');for(const k of[-7,-2])for(let i=0;i<w;i++)if(Math.abs(xa+i-gap)>10)R(g,xa+i,yb+dep+k,1,1,'#383440')}
      for(const d of stp){const X=x0+s+ox+d.px|0,Y0=Math.round(pr[Math.min(n-1,s+d.px|0)])+oy-raise,out=Math.min(22,Math.max(13,d.out*SY*.85))|0,tot=raise+out,ns=Math.max(4,Math.round(tot/4)),bs=b.m===2||b.y<1895?'#8c6050':'#b0a498',rail=d.kind===2;for(let i=0;i<ns;i++){const a=Y0+i*tot/ns|0,q=Y0+(i+1)*tot/ns|0;R(g,X-7,a,15,q-a,tone(bs,-.32));R(g,X-7,a,15,Math.max(1,q-a-2),win?'#f0f4f8':tone(bs,.2))}for(const k of[-10,8]){for(let i=0;i<tot;i++)R(g,X+k,Y0+i-(rail?4:0),3,1,rail?tone(bs,k<0?.12:-.1):'rgba(0,0,0,0)');if(rail)R(g,X+k,Y0+tot-5,3,6,tone(bs,-.15));else{for(let i=0;i<tot;i+=3)R(g,X+k+1,Y0+i-8,1,9,'#302830');for(let i=0;i<tot;i++)R(g,X+k+1,Y0+i-9,1,1,'#483c48')}R(g,X+k-1,Y0+tot-(rail?9:12),5,rail?5:13,INK);R(g,X+k,Y0+tot-(rail?8:11),3,rail?4:12,rail?tone(bs,.1):'#403848');R(g,X+k,Y0+tot-(rail?9:13),3,2,rail?tone(bs,.35):'#584c58')}
        if(se==='winter'&&d.s%3===0)for(let i=0;i<tot;i+=3)R(g,X+(i%2?-9:9),Y0+i-9,1,1,pick(['#f04848','#f8d048','#58c868','#58a8f0'],i/9%1));if(d.s%5===1){const m=critter('cat'+d.s%3,1,0);g.drawImage(m,X-4,Y0+tot*.35-6|0)}b.stoop=[X-ox,Y0-oy+tot]}}}
  // awnings and stoops on the walls you see edge-on
  for(const k of[1,3]){const sd=(dn+k)%4;for(const s of b.shops)if(s[2]===sd){const kd=KIND[s[5]],[X,Y]=T(s[0],s[1]),w=Math.max(16,s[3]*SY-4)|0,a=pick(['#c03838','#388058','#e8b838','#3868a8','#a05088'],hs(s[6]||'v')%97/97);if(kd==='vacant')continue;for(let i=0;i<w;i++)R(g,X+ox+(k===1?0:-8),Y-w/2+i+oy-17,8,1,win?'#f0f4f8':i%8<4?a:'#f4ecdc');R(g,X+ox+(k===1?7:-8),Y-w/2+oy-17,1,w,tone(a,-.4));R(g,X+ox+(k===1?0:-8),Y+w/2+oy-17,8,3,tone(a,-.25))}
    for(const d of b.doors)if(d.dir===sd&&d.kind>0&&d.h>.6){const[X,Y]=T(d.x,d.y),ns=6,rs=Math.round(d.h*7),bs='#8c6050';for(let i=0;i<ns;i++){const xx=k===1?X+i*4:X-4-i*4,h=rs*(1-i/ns)|0;R(g,xx+ox,Y+oy-8-h,4,15,win?'#f0f4f8':tone(bs,.22-i*.03));R(g,xx+ox+(k===1?3:0),Y+oy-8-h,1,15,tone(bs,-.25));R(g,xx+ox,Y+oy+7-h,4,h+1,tone(bs,-.3))}R(g,(k===1?X:X-24)+ox,Y+oy-10-rs*.5,24,1,'#302830');R(g,(k===1?X:X-24)+ox,Y+oy+3-rs*.5,24,1,'#302830')}}
  if(b.L)for(const l of b.L){if(b.bin===CHR&&l.z>=200)continue;stage(g,b,l.pt,l.z,l.t,ox,oy,wins,rf,win)}
  if(b.bin===CHR){const l=b.L.filter(l=>l.z<200).pop(),q=l.pt.map(p=>T(...p)),a=Math.min(...q.map(p=>p[0])),e=Math.max(...q.map(p=>p[0])),f=Math.max(...q.map(p=>p[1])),[m,wn]=crown((e-a)*.86|0),X=(a+e)/2-m.width/2|0,Y=f-tz(b,204)-m.height+4|0;g.drawImage(m,X+ox,Y+oy);for(const w of wn)wins.push([w[0]+X+1,w[1]+Y+1,...w.slice(2)])}
  if(b.bin===GCT){R(g,x0+ox+60,y0+oy-H+60,n-120,(y1-y0)-150,win?'#e8f0f4':'#688878');for(let i=0;i<n-120;i+=8)R(g,x0+ox+60+i,y0+oy-H+60,1,(y1-y0)-150,win?'#d0dce4':'#587868');if(dn===3)g.drawImage(mercury(),(x0+x1)/2-60+ox|0,y1-H-50+oy|0)}
  B.c=c;B.wins=B.ads?wins.filter(w=>!B.ads.some(q=>w[0]+w[2]>q[0]-2&&w[0]<q[0]+q[2]+2&&w[1]+w[3]>q[1]-2&&w[1]<q[1]+q[3]+2)):wins;B.nb=-1;}
const OFF=[.12,.08,.06,.06,.08,.15,.3,.6,.85,.9,.9,.9,.9,.9,.9,.9,.9,.88,.75,.55,.42,.32,.24,.16];let NB=0;
// the lit panes, kept as one picture until enough of them have changed
function night(B,h){const o=OFFICE.test(B.b.c),A=o?OFF:LOAD,v=A[h|0]+(A[((h|0)+1)%24]-A[h|0])*(h%1),q=Math.round(v*24)*100+(h*2|0);if(B.nb===q&&B.nc||B.nc&&NB--<=0)return;B.nb=q;const c=B.nc||(B.nc=cv(B.c.width,B.c.height)[0]),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);for(const w of B.wins){const X=w[0]-B.x,Y=w[1]-B.y;let on;if(w[5]===6){R(g,X,Y,w[2],w[3],w[8]);big(g,w[6],X+4,Y+3,w[9],w[7]);continue}if(w[5]===7){R(g,X,Y,w[2],w[3],'#d82830');[...w[6]].forEach((k,i)=>big(g,k,X+9-GL[k].length/5*1.5,Y+6+i*15,'#fff4c0',3));continue}if(w[5]===2){const o=OPEN[w[6]];on=o&&(h>=o[0]&&h<o[1]||h+24<o[1])||w[4]<.12}else if(w[5]>=3)on=1;else on=w[4]<v;if(!on)continue;const col=w[5]===2?'#f8d890':w[5]===4?'#f8f4e0':w[5]===5?'#f0b860':w[5]===3?'#f0c070':o?pick(['#f0c878','#e8d098','#d0d8c0','#f0b868'],w[4]*37%1):pick(['#f8c868','#f8d888','#f0b050','#f8e8b0','#90b8f0'],w[4]*37%1);if(w[5]===2){g.globalAlpha=.45;R(g,X,Y,w[2],w[3],col);g.globalAlpha=1}else{R(g,X,Y,w[2],w[3],col);if(w[3]>7){R(g,X,Y,w[2],2,tone(col,-.2));R(g,X,Y+(w[3]>>1),w[2],1,tone(col,-.4));if(w[4]*91%1<.16){R(g,X+2,Y+w[3]-5,4,5,'#584050');R(g,X+3,Y+w[3]-8,3,3,'#684858')}}}}}

// ---------- things on the sidewalk
const LAMPH=46;const SPR={
  hydrant:()=>{const[c,g]=cv(9,12);R(g,2,2,5,9,'#383840');R(g,2,2,2,9,'#585860');R(g,3,0,3,3,'#c8c8d0');R(g,0,5,9,2,'#484850');R(g,1,10,7,2,'#282830');return c},
  basket:()=>{const[c,g]=cv(10,12);R(g,1,2,8,10,'#305040');for(let x=1;x<9;x+=2)R(g,x,2,1,10,'#589070');R(g,0,1,10,2,'#407058');R(g,2,0,3,2,'#e8e8e0');R(g,6,0,2,2,'#c89058');return c},
  lamp:()=>{const[c,g]=cv(20,LAMPH+2);R(g,3,6,2,LAMPH-4,'#586060');R(g,3,6,1,LAMPH-4,'#889090');R(g,2,LAMPH-6,4,8,'#484c54');R(g,4,3,8,1,'#687070');R(g,3,4,3,3,'#586060');R(g,10,3,8,3,'#707880');R(g,11,6,6,1,'#f8f0c8');return c},
  bench:()=>{const[c,g]=cv(18,11);R(g,0,2,18,2,'#a87048');R(g,0,5,18,2,'#b88058');R(g,1,7,2,4,'#404048');R(g,15,7,2,4,'#404048');R(g,0,1,18,1,'#c89868');return c},
  rack:()=>{const[c,g]=cv(8,10);R(g,1,1,6,1,'#788088');R(g,1,1,1,9,'#788088');R(g,6,1,1,9,'#586068');return c},
  bike:()=>{const[c,g]=cv(15,12),k=pick(['#d04838','#3868a8','#58a068','#e8b838'],Math.random());for(const x of[0,8]){R(g,x+1,5,4,1,INK);R(g,x+1,11,4,1,INK);R(g,x,6,1,5,INK);R(g,x+5,6,1,5,INK)}R(g,3,6,7,1,k);R(g,4,3,1,5,k);R(g,9,2,1,5,k);R(g,3,3,3,1,INK);R(g,9,1,3,1,INK);return c},
  dock:()=>{const[c,g]=cv(9,22);R(g,2,14,5,8,'#505860');R(g,3,3,3,14,'#2060b8');R(g,1,5,7,2,'#282838');R(g,2,0,5,3,'#383848');R(g,3,12,3,8,'#282830');R(g,3,3,1,10,'#58a0e8');return c},
  meter:()=>{const[c,g]=cv(7,17);R(g,1,2,5,14,'#586878');R(g,1,2,1,14,'#8898a8');R(g,2,4,3,3,'#98c0a8');R(g,2,0,3,2,'#3870b0');return c},
  link:()=>{const[c,g]=cv(8,28);R(g,0,0,8,28,'#383c48');R(g,1,2,6,18,'#58a8d8');R(g,2,4,4,5,'#f8d858');R(g,2,12,4,1,'#fff');R(g,2,14,3,1,'#fff');return c},
  alarm:()=>{const[c,g]=cv(8,18);R(g,3,8,2,10,'#902828');R(g,1,1,6,8,'#d03838');R(g,3,3,2,3,'#f8f0e0');R(g,2,0,4,1,'#e87868');return c}};
const _s={},spr=k=>_s[k]||(_s[k]=outline(SPR[k]()));
function sign(a,b,brown){const f=s=>clean(s.replace(/Avenue/,'Av').replace(/Street/,'St').replace(/Place/,'Pl').replace(/St\. Johns/,'St Johns').replace(/(\d)(st|nd|rd|th)/i,'$1')),A=f(a),B=f(b),w=Math.max(tw(A),tw(B))+4,[c,g]=cv(w,44),bg=brown?'#6f2a20':'#1c6848';R(g,w/2-1,8,2,36,'#687078');R(g,w/2-1,8,1,36,'#98a0a8');const L=(s,y)=>{const q=tw(s)+4;R(g,(w-q)/2,y,q,brown?10:8,bg);if(brown)R(g,(w-q)/2,y,q,2,'#181018');txt(g,s,(w-q>>1)+2,y+(brown?4:2),'#fff')};L(A,0);L(B,brown?12:10);return outline(c)}
function busLine(q){return clean(q[4].find(t=>/^(?:Q|B|M|BX|S)\d+/.test(t))||q[4][0]).slice(0,5)}
function busstop(rt){
  const w=Math.max(16,tw(rt[0])+4),x=w>>1,[c,g]=cv(w,38);
  R(g,x-1,2,2,36,'#2c5848');
  for(let y=-6;y<=6;y++){const r=Math.sqrt(40-y*y)|0;R(g,x-r,y+6,2*r+1,1,'#2972be')}
  R(g,x-3,3,7,6,'#fff');R(g,x-2,4,5,2,'#285098');
  R(g,0,13,w,9,'#faf6e8');txt(g,rt[0],x-(tw(rt[0])>>1),15,'#154898');
  return outline(c)
}
function tower(k){const[c,g]=cv(64,62),a=pick(['#d84838','#e0a028','#3888b8','#58a048'],N2(k,1)),b=pick(['#e8c038','#3868b0','#c84878','#e07028'],N2(k,2));const post=x=>{R(g,x,14,2,46,'#6850a0');R(g,x,14,1,46,'#9078c8')};for(const x of[6,24,40])post(x);R(g,6,36,20,3,a);R(g,24,30,18,3,a);for(let x=8;x<24;x+=3)R(g,x,29,1,7,'#e8d060');for(let x=26;x<40;x+=3)R(g,x,23,1,7,'#e8d060');for(let i=0;i<9;i++){R(g,5+i,13-i,20-i*2,1,b);R(g,23+i,13-i,20-i*2,1,tone(b,i<5?-.12:0))}R(g,5,13,38,2,tone(b,-.3));for(let i=0;i<26;i++)R(g,42+i*.72,31+i*1.05,5,3,i%6<1?tone(a,.5):tone(a,.12));for(let y=40;y<60;y+=4)R(g,8,y,14,1,'#c8c8d0');R(g,8,38,1,22,'#a0a0a8');R(g,21,38,1,22,'#a0a0a8');if(st.season==='winter'){for(let i=0;i<3;i++){R(g,10+i,7-i,10-i*2,1,'#fff');R(g,28+i,7-i,10-i*2,1,'#fff')}R(g,8,35,14,1,'#fff')}return outline(c)}
const parked=[];{const r=rng(5),hy=D.fix.hydrants||[],bs=D.fix.bus||[];for(const p of D.paths){const q=p.p,n=q.length,L=Math.hypot(q[n-2]-q[0],q[n-1]-q[1]);if(L<24)continue;const ux=(q[n-2]-q[0])/L,uy=(q[n-1]-q[1])/L;for(const sd of[-1,1])for(let s=11+r()*3;s<L-12;s+=5.7+r()*.7){const x=q[0]+ux*s,y=q[1]+uy*s;let c=0;for(let k=2;k<9;k+=.2)if(gnd(x+uy*sd*k,y-ux*sd*k)===2){c=k;break}if(c<3.7||c-1.15<Math.abs(p.first)+(p.lanes-1)*p.w+1.75||r()<.13)continue;const X=x+uy*sd*(c-1.15),Y=y-ux*sd*(c-1.15);if(X<3||Y<3||X>WW-3||Y>HH-3||hy.some(h=>Math.hypot(h[0]-X,h[1]-Y)<4.6)||bs.some(h=>Math.hypot(h[0]-X,h[1]-Y)<13)||parked.some(h=>Math.hypot(h.x-X,h.y-Y)<4.9))continue;const z=r();parked.push({x:X,y:Y,kind:z<.5?'suv':z<.93?'sedan':'van',col:pick(CARC,r()),d:Math.abs(ux)>.7?(r()<.5?0:2):(r()<.5?1:3),u:[ux,uy]})}}
  const sc=D.b.find(b=>b.bin===3019597);if(sc){const k=parked.filter(p=>Math.hypot(p.x-sc.c0[0],p.y-sc.c0[1])<48&&p.d%2===0).sort((a,b)=>a.x-b.x)[2];if(k){for(let i=parked.length;i--;)if(parked[i]!==k&&Math.abs(parked[i].y-k.y)<2&&Math.abs(parked[i].x-k.x)<9)parked.splice(i,1);k.kind='school'}}}
const clus=[];for(const q of D.gear)if(q[2]>=7&&q[2]<=11){const c=clus.find(k=>Math.hypot(k[0]/k[2]-q[0],k[1]/k[2]-q[1])<5.5);if(c){c[0]+=q[0];c[1]+=q[1];c[2]++}else clus.push([q[0],q[1],1])}
const STEAM=[],EXTRA=[];if(D.id==='midtown'){for(const i of[9,31])if(parked[i])parked[i].kind='steam'}
// how far a direction is off the screen's own axes, or null when it runs with them
function slant(ux,uy){const o=T(0,0),q=T(ux*10,uy*10),a=Math.atan2(q[1]-o[1],q[0]-o[0]),m=Math.abs(a)%(Math.PI/2);return Math.min(m,Math.PI/2-m)<.2?null:a}
function assemble(){STEAM.length=0;builds=D.b.map(build).filter(Boolean);items=[];const put=(c,x,y,dx,dy,o={})=>{const[X,Y]=T(x,y);items.push({c,x:Math.round(X)-dx,y:Math.round(Y)-dy,k:Y+(o.kb||0),...o})};
  for(const b of builds)items.push({x:b.x,y:b.y,k:b.k,B:b});
  for(const q of D.vend||[])put(cart(q[3]),q[0],q[1],20,43);for(const q of D.entr||[]){
    const up=q[3]===1,c=up?elStairs(q):stairs(q[5]);
    put(c,q[0],q[1],(c.width>>1)-1,c.height-(up?3:8),{entr:q})
  }
  if(D.id==='midtown')for(let i=0;i<8;i++){const y0=i*18.6,y1=y0+18.6,[a,b]=T(95,y0),[c,d]=T(109,y1),x=Math.min(a,c),w=Math.abs(a-c),t=Math.min(b,d),dd=Math.abs(b-d),fr=st.view%2===0;items.push({c:deck(w|0,dd|0,fr&&i%2?14:40,fr,fr&&i===5),x:Math.round(x),y:Math.round(t)-40,k:Math.max(b,d)-2,via:1})}
  if(D.id==='village'){for(const[x,y,s]of[[186,143,0],[187.6,143.2,0],[193,142,1],[194.4,142,1]])put(figure(s),x,y,7,28);for(const[x,y]of[[176,146.5],[202,147.5]])put(flagpole(),x,y,4,46,{flag:x})}
  localAssemble(put);
  for(const q of D.fix.newsstands||[]){const[c,g]=cv(44,34);R(g,0,6,44,28,'#385048');R(g,0,3,44,4,'#507868');R(g,3,10,38,14,'#283038');for(let i=0;i<12;i++)R(g,4+i*3,11+(i%2)*6,2,5,pick(TOPS,N2(i,4)));R(g,3,24,38,2,'#a88858');for(let i=0;i<9;i++)R(g,5+i*4,26,3,6,pick(TOPS,N2(i,9)));txt(g,'NEWS',14,0,'#f8f0d8');put(outline(c),q[0],q[1],23,33)}
  // Keep the sort anchor at the trunk. The crown is expensive and many
  // thousands of its leaves can be nowhere near the screen.
  for(const t of D.trees)put(null,t[0],t[1],0,0,{tree:t})
  const F=D.fix;for(const[k,n,dx,dy]of[['hydrants','hydrant',5,12],['baskets','basket',6,13],['benches','bench',9,11],['meters','meter',4,18],['links','link',5,29],['links5','link',5,29],['alarms','alarm',5,19],['docks','dock',5,22]])for(const q of F[k]||[])put(spr(n),q[0],q[1],dx,dy);
  (F.racks||[]).forEach((q,i)=>{put(spr('rack'),q[0],q[1],5,11);if(i%3)put(outline(SPR.bike()),q[0],q[1],8,10,{kb:1})});
  for(const q of F.lamps||[]){const d=rel(q[2]),L=spr('lamp');put(d===3?_s.lampL||(_s.lampL=flip(L)):L,q[0],q[1],d===3?17:5,LAMPH+1,{lamp:d===3?-10:10})}
  for(const q of F.bus||[]){const c=busstop([busLine(q)]);put(c,q[0],q[1],c.width>>1,39,{stop:q})}
  for(const q of D.corners){const c=sign(q[2],q[3],q[4]);put(c,q[0],q[1],c.width>>1,c.height-1)}
  for(const p of parked){if(p.kind==='steam'){put(steamer(),p.x,p.y,7,38);STEAM.push([p.x,p.y]);continue}const sa=slant(...p.u);if(sa!==null){const c=carA(p.kind,p.col,sa);put(c,p.x,p.y,c.ax,c.ay,{kb:8});continue}const d=rel(p.d),c=car(p.kind,p.col,p.kind==='school'&&d===3?3:d);d%2?put(c,p.x,p.y,c.width>>1,c.height-6,{kb:5}):put(c,p.x,p.y,c.width>>1,c.height*.62|0,{kb:c.height*.36})}
  clus.forEach((q,i)=>{if(q[2]>2)put(tower(i),q[0]/q[2],q[1]/q[2],30,52)});
  for(const q of D.gear)if(q[2]===0&&q[5]>=0){const[c,g]=cv(16,30);R(g,7,4,2,26,'#606870');R(g,1,0,14,9,'#f0f0f0');R(g,1,0,14,1,'#a0a8b0');R(g,5,3,6,4,'#d84838');R(g,6,4,4,3,'#f0f0f0');R(g,5,9,6,1,'#e87030');for(let i=0;i<3;i++)R(g,5+i,10+i,1,1,'#f8f8f8'),R(g,10-i,10+i,1,1,'#f8f8f8');put(outline(c),q[0],q[1],9,30)}
  items.sort((a,b)=>a.k-b.k);}

// ---------- walkers
const seg=[],node=[];const nid=(x,y)=>{let i=node.findIndex(n=>Math.hypot(n.x-x,n.y-y)<5);if(i<0){node.push({x,y,e:[]});i=node.length-1}return i};
for(const w of D.walks){const p=[];for(let i=5;i<w.length;i+=2)p.push([w[i],w[i+1]]);let l=0;const a=[0];for(let i=1;i<p.length;i++)a.push(l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));if(l<3)continue;const m=at_({p,a,l},l/2),x=l<30&&gnd(m[0],m[1])===1,s={p,a,l,x,h:Math.abs(p[p.length-1][0]-p[0][0])>Math.abs(p[p.length-1][1]-p[0][1]),n:[nid(...p[0]),nid(...p[p.length-1])],w:Math.max(80,w[3]+w[4])};seg.push(s);node[s.n[0]].e.push([s,0]);node[s.n[1]].e.push([s,1])}
function at_(s,d){d=Math.max(0,Math.min(s.l,d));let i=1;while(i<s.a.length-1&&s.a[i]<d)i++;const u=(d-s.a[i-1])/(s.a[i]-s.a[i-1]||1),a=s.p[i-1],b=s.p[i];return[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,b[0]-a[0],b[1]-a[1]]}
const phase=()=>{const t=st.t%30;return t<12?1:t<15?-1:t<27?0:-1}; // 1: the avenues go. 0: the side streets go
const folk=[];{const r=rng(99),tot=seg.reduce((a,s)=>a+s.w*s.l,0);for(let i=0;i<D.people;i++){let u=r()*tot,s=seg[0];for(const q of seg)if((u-=q.w*q.l)<0){s=q;break}const p={w:who(1000+i),s,d:r()*s.l,v:r()<.5?1:-1,sp:.9+r()*.75,o:(r()-.5)*2.6,f:r()*4};const z=i%25;if(z<4)p.dog=i*3+1;else if(z===4)p.dogs=[i,i+1,i+2];else if(z<8){p.str=pick(TOPS,r());p.w.bag=0}else if(z<11)p.kid=who(3000+i,{kid:1,bag:1});else if(z===11){p.w.top='#7898c0';p.w.leg='#404868';p.w.hat=1;p.w.hc='#485880';p.cart=1;p.w.bag=0}else if(z===12){p.w.skirt=1;p.w.hair='#e8e0d8';p.sp=.6}else if(z===13){p.run=1;p.sp=3;p.w.bag=0;p.w.top='#58d088';p.w.leg='#282838'}else if(z===14)p.w.bag=4;else if(D.id==='midtown'&&z<21){const k=pick(['#283040','#404048','#485068','#706050'],r());p.w.top=k;p.w.leg=k;p.w.stripe=0;p.w.bag=2;p.w.hc='#583828';p.w.hat=0;p.w.shoe='#282028'}else if(D.id==='village'&&z===20)p.w.hair=pick(['#e048a0','#40a8c8','#60c060','#9050d0'],r());p.vis=r();folk.push(p)}}
const spots=[];{const r=rng(12);for(const q of(D.fix.benches||[]))spots.push({x:q[0],y:q[1],w:who(77+q[0]|0,{hair:'#e8e0d8'}),sit:1});if(!SL)for(let i=0,n=0;i<4000&&n<26;i++){const x=r()*WW,y=r()*HH;if(gnd(x,y)>2&&gnd(x,y)<7&&!solid(x,y)){n++;spots.push({x,y,w:who(6000+i),stand:1,d:r()*4|0})}}if(SL)for(let i=0;i<16;i++)spots.push({x:172+r()*52,y:92+r()*50,kid:1,w:who(5000+i,{kid:1,bag:0}),tx:0,ty:0,wait:0});if(SL)for(let i=0;i<7;i++)spots.push({x:158+r()*28,y:100+r()*38,w:who(6000+i),stand:1,d:r()*4|0})}
const sweeper={w:who(41,{hat:3,skirt:0,top:'#3868b8'}),sweep:1};
const swings=[];for(const q of D.gear)if(q[2]===14)for(const s of[-.8,.8])swings.push({x:q[0]+s,y:q[1],w:who(8000+swings.length,{kid:1}),ph:swings.length*1.3,on:swings.length!==3});
const birds=[];{const r=rng(31);for(let f=0;f<7;f++){const s=seg[r()*seg.length|0],p=at_(s,r()*s.l);if(s.x)continue;for(let i=0;i<5+r()*5;i++)birds.push({x:p[0]+(r()-.5)*4,y:p[1]+(r()-.5)*2.4,hx:p[0],hy:p[1],f:r()*9,r:r()<.5,fly:0,z:0})}}
const crit=[];{const r=rng(17);for(const t of D.trees)if((gnd(t[0],t[1])===0||D.lawn&&gnd(t[0],t[1])===4)&&r()<.13&&!solid(t[0]+1,t[1]))crit.push({k:'squirrel',x:t[0]+1,y:t[1]+.5,hx:t[0],hy:t[1],f:r()*9,r:1,go:0});for(const q of D.fix.baskets||[])crit.push({k:'rat',x:q[0]+1,y:q[1],hx:q[0],hy:q[1],f:r()*9,r:1,go:0,night:1})}
const me={x:D.start[0],y:D.start[1],d:0,f:0,w:who(7,{skin:'#e8b088',hair:'#483028',top:'#c83838',leg:'#384878',style:0,hat:1,hc:'#2860a8',bag:0,skirt:0,beard:1,glass:1,coat:.6}),go:null,key:{}};
// ---------- traffic
const lanes=[];for(const p of D.paths)for(let k=0;k<p.lanes;k++){const pt=[];for(let i=0;i<p.p.length;i+=2)pt.push([p.p[i],p.p[i+1]]);let l=0;const a=[0];for(let i=1;i<pt.length;i++)a.push(l+=Math.hypot(pt[i][0]-pt[i-1][0],pt[i][1]-pt[i-1][1]));const e=pt[pt.length-1],b=pt[0];lanes.push({p:pt,a,l,o:p.first+k*p.w,ux:(e[0]-b[0])/l,uy:(e[1]-b[1])/l,next:[],prev:0,cars:[],sig:0,rt:''})}
const LIGHTS=D.lights.map(q=>[q[0],q[1],Math.abs(Math.sin(q[2]))>.707?1:0]);for(const l of lanes){const e=l.p[l.p.length-1];l.sig=LIGHTS.some(q=>Math.hypot(q[0]-e[0],q[1]-e[1])<19);for(const b of D.fix.bus||[])for(let s=0;s<l.l;s+=4){const q=at_(l,s);if(Math.hypot(q[0]-b[0],q[1]-b[1])<13&&!l.rt)l.rt=busLine(b)}}
for(const a of lanes){const e=a.p[a.p.length-1];for(const b of lanes)if(b!==a&&Math.hypot(b.p[0][0]-e[0],b.p[0][1]-e[1])<4&&a.ux*b.ux+a.uy*b.uy>(SL?.85:.6)&&Math.abs(a.o-b.o)<3){a.next.push(b);b.prev++}}
const cars=[];let cseed=rng(404);const LEN={sedan:4.7,suv:4.9,van:5.6,truck:7.8,bus:12,taxi:4.7,bike:2};
function spawn(l,s){const r=cseed(),tx=D.id==='midtown'?.5:.32,kind=l.rt&&r<.13?'bus':r<.22?'bike':r<tx?'taxi':r<tx+.08?'van':r<tx+.15?'truck':r<.8?'suv':'sedan';const c={l,s,v:0,kind,col:kind==='bus'?l.rt:kind==='taxi'?(cseed()<.8?'#f0b820':'#78b848'):kind==='truck'?pick(['#e8e8e8','#3868a0','#b87838'],cseed()):kind==='van'?pick(['#e8e8e8','#805838','#3878b0'],cseed()):pick(CARC,cseed()),w:who(cseed()*9999|0,{hat:1,bag:0,skirt:0}),bag:cseed()<.75,f:0,top:kind==='bike'?5:6+cseed()*2};l.cars.push(c);cars.push(c)}
for(const l of lanes)if(l.l>30&&cseed()<.8)spawn(l,cseed()*(l.l-22)+4);
function traffic(dt){const ph=phase();for(const l of lanes)if(!l.prev&&l.l>5&&cars.length<(SL?34:52)&&!l.cars.some(c=>c.s<16)&&cseed()<dt*.09)spawn(l,0);
  for(const l of lanes)l.cars.sort((a,b)=>b.s-a.s);
  for(let i=cars.length;i--;){const c=cars[i],l=c.l,vert=Math.abs(l.uy)>.7?1:0,j=l.cars.indexOf(c);let gap=1e9;const lead=l.cars[j-1];if(lead)gap=lead.s-c.s-(LEN[lead.kind]+LEN[c.kind])/2-1.6;else for(const n of l.next){const q=n.cars[n.cars.length-1];if(q)gap=Math.min(gap,l.l-c.s+q.s-(LEN[q.kind]+LEN[c.kind])/2-1.6)}
    if(l.sig){const line=l.l-10-LEN[c.kind]/2;if(l.next.length&&ph!==vert&&c.s<=line+1)gap=Math.min(gap,line-c.s)}
    const p=at_(l,c.s),x=p[0]+l.uy*l.o,y=p[1]-l.ux*l.o;const ax=me.x-x,ay=me.y-y,f=ax*l.ux+ay*l.uy;if(f>0&&f<10&&Math.abs(ax*l.uy-ay*l.ux)<1.7)gap=Math.min(gap,f-LEN[c.kind]/2-1.6);
    const want=Math.max(0,Math.min(c.top,Math.sqrt(Math.max(0,gap)*5)));c.v+=Math.max(-9*dt,Math.min(2.6*dt,want-c.v));if(gap<.15)c.v=0;c.s+=c.v*dt;c.f+=c.v*dt;c.x=x;c.y=y;
    if(c.s>=l.l){l.cars.splice(l.cars.indexOf(c),1);if(l.next.length){const n=l.next[0];c.s-=l.l;c.l=n;n.cars.push(c)}else cars.splice(i,1)}else if(x<-9||y<-9||x>WW+9||y>HH+9){if(l.next.length===0){l.cars.splice(l.cars.indexOf(c),1);cars.splice(i,1)}}}}
const DIRW=(dx,dy)=>Math.abs(dx)>Math.abs(dy)?(dx>0?0:2):(dy>0?1:3);
function crowd(){const h=st.min/60;return(h<6?.08:h<8?.4:h<20?1:h<23?.5:.2)*(st.wet?1-st.intensity*.65:1)}
function people(dt){const ph=phase(),cr=crowd();for(const p of folk){p.on=p.vis<cr;if(!p.on)continue;const s=p.s;let sp=p.sp*dt;
    if(p.wait){if(ph===(p.wait[0].h?0:1)&&st.t%15<7){p.s=p.wait[0];p.v=p.wait[1]?-1:1;p.d=p.wait[1]?p.s.l:0;p.wait=null}else{p.still=1;continue}}
    p.still=0;p.d+=p.v*sp*(s.x?1.35:1);p.f+=sp*3.4;if(p.d<0||p.d>s.l){const n=node[p.v>0?s.n[1]:s.n[0]],o=n.e.filter(e=>e[0]!==s);const e=o.length?o[Math.random()*o.length|0]:[s,p.v>0?1:0];if(e[0].x)p.wait=e;else{p.s=e[0];p.v=e[1]?-1:1;p.d=e[1]?p.s.l:0}}
    const q=at_(p.s,p.d),L=Math.hypot(q[2],q[3])||1,o=p.o*(p.s.x?.6:1);const nx=q[0]-q[3]/L*o,ny=q[1]+q[2]/L*o;p.x=p.x===undefined?nx:p.x+(nx-p.x)*Math.min(1,dt*5);p.y=p.y===undefined?ny:p.y+(ny-p.y)*Math.min(1,dt*5);p.dir=DIRW(q[2]*p.v,q[3]*p.v);if(D.coast&&p.y<221)p.on=false}
  const day=st.min>450&&st.min<1140&&!st.wet;for(const s of spots){s.on=day&&(!D.coast||s.y>=221);if(!s.kid)continue;s.f=(s.f||0)+dt*7;if(s.wait>0){s.wait-=dt;s.still=1;continue}const dx=s.tx-s.x,dy=s.ty-s.y,l=Math.hypot(dx,dy);if(!s.tx||l<.5){s.tx=170+Math.random()*58;s.ty=88+Math.random()*50;if(gnd(s.tx,s.ty)<3||solid(s.tx,s.ty))s.tx=0;s.wait=Math.random()<.3?1.5:0;continue}s.still=0;const v=2.4*dt/l,X=s.x+dx*v,Y=s.y+dy*v;if(solid(X,Y)){s.tx=0;continue}s.x=X;s.y=Y;s.dir=DIRW(dx,dy)}
  for(const b of birds){b.f+=dt*5;const d=Math.hypot(b.x-me.x,b.y-me.y);if(!b.fly&&d<2.6){b.fly=1;b.vx=(b.x-me.x)*2+(Math.random()-.5)*4;b.vy=(b.y-me.y)*2+(Math.random()-.5)*4;b.t=0}if(b.fly){b.t+=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z=Math.sin(Math.min(1,b.t/2.6)*3.14)*70;if(b.t>1.3){b.vx+=(b.hx-b.x)*dt*2;b.vy+=(b.hy-b.y)*dt*2;b.vx*=.97;b.vy*=.97}if(b.t>2.6){b.fly=0;b.z=0}}else if(Math.random()<dt*.5){b.x+=(Math.random()-.5)*.6;b.y+=(Math.random()-.5)*.4;b.r=Math.random()<.5;b.x+=(b.hx-b.x)*.1;b.y+=(b.hy-b.y)*.1}}
  for(const c of crit){c.f+=dt*8;if(c.go>0){c.go-=dt;const X=c.x+c.vx*dt,Y=c.y+c.vy*dt;if(!solid(X,Y)){c.x=X;c.y=Y}c.r=T(c.vx,c.vy)[0]-T(0,0)[0]>0}else if(Math.random()<dt*.5){c.go=.5+Math.random()*.6;const a=Math.random()*6.28;c.vx=Math.cos(a)*2.4+(c.hx-c.x)*.6;c.vy=Math.sin(a)*2.4+(c.hy-c.y)*.6}}}
@WALK@
// ---------- the picture
const view=document.getElementById('view'),vg=view.getContext('2d');let VW=0,VH=0,Lc,Lg;
// Near a map edge let the controls sit over the margin instead of the walker.
let headRoom=0,footRoom=0;
function measureBars(){
  headRoom=Math.ceil($('#head').getBoundingClientRect().bottom/st.zoom);
  footRoom=Math.ceil(($('#bar').offsetHeight+12)/st.zoom)
}
function cameraOrigin(){
  const [x,y]=T(me.x,me.y),up=st.follow?Math.max(0,headRoom+33-y):0;
  const down=st.follow?Math.max(0,footRoom+5+y-SHH):0;
  const cx=SW>VW?Math.max(0,Math.min(SW-VW,Math.round(st.cx-VW/2))):-((VW-SW)>>1);
  const cy=SHH>VH?Math.max(-up,Math.min(SHH-VH+down,st.cy-VH/2)):(SHH-VH)/2;
  st.ox=cx;st.oy=Math.round(cy);
  return [cx,st.oy]
}
function fitView(){measureBars();const z=st.zoom;VW=Math.ceil(innerWidth/z);VH=Math.ceil(innerHeight/z);view.width=VW;view.height=VH;view.style.width=VW*z+'px';view.style.height=VH*z+'px';vg.imageSmoothingEnabled=false;[Lc,Lg]=cv(VW,VH)}
const GLOW={};function glow(r,c,k){const key=r+c;if(!GLOW[key]){const[q,g]=cv(r*2,r*2);const[a,b,d]=rgb(c);for(const[m,al]of[[1,.16],[.8,.17],[.6,.2],[.42,.26],[.25,.3]]){g.fillStyle=`rgba(${a},${b},${d},${al})`;const R_=r*m;for(let y=-R_|0;y<R_;y++){const w=Math.sqrt(R_*R_-y*y)|0;g.fillRect(r-w,r+y*1,w*2,1)}}GLOW[key]=q}return GLOW[key]}
const sky=()=>{const h=st.min/60,K=[[0,'#444c90'],[4.6,'#444c90'],[6,'#9888b0'],[7,'#f0d0b0'],[8.5,'#ffffff'],[15.5,'#ffffff'],[17.2,'#ffe4b8'],[18.6,'#e8a088'],[19.6,'#8870a8'],[20.8,'#5458a0'],[24,'#444c90']];if(st.season==='winter')for(const k of K)if(k[0]>12&&k[0]<24)k[0]-=1.9;if(st.season==='fall')for(const k of K)if(k[0]>12&&k[0]<24)k[0]-=.9;let i=1;while(K[i][0]<h)i++;const u=(h-K[i-1][0])/(K[i][0]-K[i-1][0]),a=rgb(K[i-1][1]),b=rgb(K[i][1]);let c=a.map((v,j)=>Math.round((v+(b[j]-v)*u)/6)*6);if(st.wet)c=c.map((v,j)=>v*(1-[.24,.2,.1][j]*(.4+st.intensity))|0);return c};
const LOAD=[.95,.55,.18,.05,.03,.03,.18,.4,.35,.2,.12,.1,.1,.1,.1,.12,.25,.5,.75,.85,.88,.85,.75,.5];
let FR=0;
function draw(){const g=vg,[cx,cy]=cameraOrigin();g.fillStyle='#181828';g.fillRect(0,0,VW,VH);pavement(g,cx,cy);
  const cold=st.season==='winter',amb=sky(),dark=1-(amb[0]+amb[1]+amb[2])/765,lit=dark>.24,wetp=st.wet&&!snowing(),h=st.min/60,um=(p,x,y,seed)=>{if(!wetp||p.kid||N2(seed,15)>.42+st.intensity*.8)return;const c=pick(['#282838','#c83848','#3868a8','#e8c040','#489870','#8858a0'],N2(seed,5)),X=x-9,Y=y-37;return[c,X,Y]};
  const vis=(x,y,w,H)=>x<cx+VW&&y<cy+VH&&x+w>cx&&y+H>cy,dyn=[];const add=(c,X,Y,k)=>{X=Math.round(X);Y=Math.round(Y);if(vis(X,Y,c.width,c.height))dyn.push({c,x:X,y:Y,k})};
  const sh=[],stand=(p,x,y,dir,f,a,lift=0)=>{const[X,Y]=T(x,y),d=rel(dir),c=person(p,d,f,cold,a);add(c,X-12,Y-30-lift,Y);sh.push([X,Y,p.kid?4:5]);const u=um(p,X,Y,p.seed);if(u&&!a)dyn.push({um:u[0],x:Math.round(X)+[5,4,5,-5][d],y:Math.round(Y),dx:[-3,-2,-3,2][d],skin:cold?p.hc:p.skin,top:p.top,k:Y+.1});return[X,Y,d]};
  for(const p of folk){if(!p.on||p.x===undefined)continue;const coord=T(p.x,p.y);if(!vis(coord[0]-74,coord[1]-72,148,120))continue;const f=p.still?0:p.f&3,[X,Y,d]=stand(p.w,p.x,p.y,p.dir||0,f,'');const hx=[0,1,0,-1][d],hy=[1,0,-1,0][d];
    if(p.str){const c=stroller(p.str,d);add(c,X-9+hx*15,Y-16+hy*10,Y+hy*10+.2)}
    if(p.cart){const c=stroller('#3868a8',d===3?3:1);add(c,X-9+hx*15,Y-16+hy*10,Y+hy*10+.2)}
    if(p.kid){const[a,b]=[X+(hx?-hx*11:11),Y+(hx?1:0)];const c=person(p.kid,d,p.still?0:(p.f+1)&3,cold);add(c,a-12,b-30,b);sh.push([a,b,4])}
    for(const[i,q]of(p.dogs||(p.dog?[p.dog]:[])).entries()){const c=dog(q,hx?hx>0:(q%2===0),p.still?0:p.f*1.6&3),a=X+(hx?hx*(17+i*3):13-i*13),b=Y+(hx?(i-1)*4:hy*8+(i-1)*3);add(c,a-9,b-14,b);sh.push([a,b,5]);dyn.push({ln:[X+(hx?hx*4:5),Y-10,a+(hx?hx*2:0),b-7],k:Math.max(Y,b)+.1})}}
  for(const s of spots){if(!s.on)continue;if(s.sit)stand(s.w,s.x,s.y-.05,(st.view+3)%4,0,'sit',4);else stand(s.w,s.x,s.y,s.kid?(s.dir||0):s.d,s.still||s.stand?0:s.f&3,'')}
  // swings: black toddler seats on one frame
  {const by={};for(const s of swings){const[X,Y]=T(s.x,s.y);(by[Math.round(s.y*2)+'']||(by[Math.round(s.y*2)+'']=[])).push([s,X,Y])}for(const q of Object.values(by)){const hz=Math.abs(q[0][1]-q[q.length-1][1])>8,xs=q.map(v=>v[1]),ys=q.map(v=>v[2]),x0=Math.min(...xs)-8,x1=Math.max(...xs)+8,y0=Math.min(...ys),y1=Math.max(...ys);dyn.push({k:y1+1,f:g=>{const col='#d8a028',X=v=>Math.round(v)-cx,Y=v=>Math.round(v)-cy;if(hz){for(const x of[x0,(x0+x1)/2,x1])for(let i=0;i<30;i++){R(g,X(x)-i/5,Y(y0)-30+i,1,1,col);R(g,X(x)+i/5,Y(y0)-30+i,1,1,tone(col,-.25))}R(g,X(x0),Y(y0)-31,x1-x0+1,2,tone(col,.2))}for(const[s,x,y]of q){const on=s.on&&st.min>450&&st.min<1140&&!st.wet,a=on?Math.sin(st.t*2.6+s.ph):0,yy=Y(y)-9+Math.round(-Math.abs(a)*3),dx=hz?0:Math.round(a*7);for(let i=0;i<18;i++){R(g,X(x)-3+dx*i/18,Y(y)-29+i*(yy-Y(y)+29)/18,1,1,'#a8a8b0');R(g,X(x)+3+dx*i/18,Y(y)-29+i*(yy-Y(y)+29)/18,1,1,'#a8a8b0')}if(on)g.drawImage(person(s.w,hz?0:1,0,cold,'sit'),X(x)-12+dx,yy-28);R(g,X(x)-4+dx,yy-1,9,5,'#181820');R(g,X(x)-4+dx,yy-1,9,1,'#484850');R(g,X(x)-2+dx,yy+2,2,2,on?s.w.leg:'#686870');R(g,X(x)+1+dx,yy+2,2,2,on?s.w.leg:'#686870')}}})}}
  for(const b of birds){if(st.min<360||st.min>1200)break;const[X,Y]=T(b.x,b.y);add(pigeon(b.f&3,b.r,b.fly),X-4,Y-7-b.z,Y+(b.fly?60:0))}
  for(const c of crit){if(c.night?!(h>20||h<6):h<6||h>19)continue;const[X,Y]=T(c.x,c.y);add(critter(c.k,c.r,c.go>0?c.f&3:0),X-7,Y-10,Y)}
  for(const c of cars){if(c.x===undefined)continue;const[X,Y]=T(c.x,c.y);if(!vis(X-100,Y-100,200,200))continue;const d=rel(DIRW(c.l.ux,c.l.uy)),sa=slant(c.l.ux,c.l.uy);if(c.kind==='bike'){const q=biker(c.w,d,c.f*2&3,c.bag);add(q,X-14,Y-33,Y);sh.push([X,Y,9])}else if(sa!==null){const q=carA(c.kind,c.col,sa);add(q,X-q.ax,Y-q.ay,Y+9)}else{const q=car(c.kind,c.col,d);d%2?add(q,X-q.width/2,Y-q.height+6,Y+5):add(q,X-q.width/2,Y-q.height*.62,Y+q.height*.34)}
    if(lit){const f=sa!==null?[Math.cos(sa),Math.sin(sa)]:[[0,1],[1,0],[0,-1],[-1,0]][d],l=LEN[c.kind]*4,a=X+f[0]*(l+16),b=Y+f[1]*(l+12)-4*(1-Math.abs(f[0]));if(vis(a-30,b-30,60,60))dyn.push({li:[a,b,24,'#f8e8a8'],k:Y-3})}}
  {const[X,Y]=stand(me.w,me.x,me.y,me.dir??(st.view+3)%4,me.mv?me.f&3:0,'');me.X=X;me.Y=Y;if(lit)dyn.push({li:[X,Y-10,34,'#8878a8'],k:Y})}
  if(D.id==='midtown')for(let i=0;i<5;i++){const up=i%2,s=(st.t*7+i*33)%149,y=up?s:149-s,[X,Y]=T(up?105:99,y),d=rel(up?1:3),q=car(i===3?'suv':'taxi',i===3?'#404048':'#f0b820',d);dyn.push({c:q,x:Math.round(X-q.width/2),y:Math.round(Y-40-q.height*(d%2?.8:.5)),k:Y+140,via:1})}
  for(const[x,y]of STEAM){const[X,Y]=T(x,y);for(let i=0;i<9;i++){const u=(st.t*.35+i/9)%1,a=Math.round(X+Math.sin(u*5+i)*4+u*16),b=Math.round(Y-38-u*62),z=3+u*11|0;if(vis(a-14,b-14,28,28))dyn.push({k:Y+2,f:g=>{g.fillStyle=`rgba(244,244,248,${(.5*(1-u)).toFixed(2)})`;g.fillRect(a-cx-z,b-cy-(z>>1),z*2,z);g.fillRect(a-cx-(z>>1),b-cy-z,z,z*2)}})}}
  {const ph=phase();for(const[x,y,v]of LIGHTS){const[X,Y]=T(x,y),a=X-cx|0,b=Y-cy|0;if(a<-9||b<-9||a>VW+9||b>VH+50)continue;const go=ph===v,sl=ph===-1&&(st.t%30<15?v===1:v===0);dyn.push({k:Y,f:g=>{R(g,a,b-34,2,34,'#404850');R(g,a-2,b-46,6,14,INK);R(g,a-1,b-45,4,3,!go&&!sl?'#f84838':'#582828');R(g,a-1,b-41,4,3,sl?'#f8c838':'#584828');R(g,a-1,b-37,4,3,go?'#58e078':'#285838')}});if(lit)dyn.push({li:[X,Y-(go?35:sl?39:43),6,go?'#58e078':sl?'#f8c838':'#f84838'],k:Y+.1})}}
  if(seaside)seaside.draw(g,cx,cy,dyn,lit);
  localDraw(g,cx,cy,dyn,lit);streetDetails(g,cx,cy,dyn,lit);routeDots(g,cx,cy);if(me.go){const[X,Y]=T(...me.go);R(g,X-cx-3,Y-cy-1,7,3,'#f8f0c8');R(g,X-cx-1,Y-cy-2,3,5,'#f8f0c8')}
  g.fillStyle='rgba(40,24,80,.3)';for(const[x,y,r]of sh){g.fillRect(Math.round(x)-cx-r,Math.round(y)-cy-1,r*2,2);g.fillRect(Math.round(x)-cx-r+1,Math.round(y)-cy-2,r*2-2,4)}
  dyn.sort((a,b)=>a.k-b.k);let j=0;const glowAt=(x,y,r,c)=>Lg.drawImage(glow(r,c),Math.round(x-cx)-r,Math.round(y-cy)-r),dk=dark>.02;if(dk){Lg.globalCompositeOperation='source-over';Lg.clearRect(0,0,VW,VH);Lg.globalCompositeOperation='lighter'}NB=4;const one=q=>{if(q.li){if(dk)glowAt(...q.li)}else if(q.um){const x=q.x-cx,y=q.y-cy-38,m=x+q.dx;R(g,x,y+7,1,19,'#c8c8d0');for(let i=0;i<7;i++)R(g,m-4-i,y+i,9+i*2,1,i<2?tone(q.um,.25):q.um);for(let i=0;i<21;i+=5)R(g,m-10+i,y+7,3,1,tone(q.um,-.3));R(g,m,y-1,1,1,INK);R(g,x-1,y+25,2,3,q.top);R(g,x-1,y+23,3,2,q.skin)}else if(q.ln){const[a,b,c,d]=q.ln,n=12;for(let i=0;i<=n;i++)R(g,Math.round(a+(c-a)*i/n)-cx,Math.round(b+(d-b)*i/n+Math.sin(i/n*3.14)*2)-cy,1,1,'#483848')}else if(q.f)q.f(g);else g.drawImage(q.c,q.x-cx,q.y-cy)};
  // anything that would stand between you and the street loses its upper floors
  const F=st.follow||Math.abs(me.Y-cy-VH/2)<VH*1.4&&Math.abs(me.X-cx-VW/2)<VW?[me.X,me.Y]:[cx+VW/2,cy+VH/2+14],step_=Math.min(1,(st.dt||.05)*5);FR++;
  for(const q of items){while(j<dyn.length&&dyn[j].k<=q.k)one(dyn[j++]);const B=q.B;
    if(B){if(!vis(B.x,B.y,B.w,B.hh)){B.cut=-1;continue}if(!B.c)paint(B);B.seen=FR;let hide=0;if(B.b.h>13||B.HT>90||me.X>=B.x0&&me.X<B.x1&&me.Y<B.base0&&me.Y>B.y0-20){const a=Math.max(B.x0,cx)-B.x0|0,e=Math.min(B.x1,cx+VW)-B.x0|0;for(let i=a;i<e;i+=4){const t=B.tp[i];if(t>F[1]-5&&t-B.HT<F[1]+34){hide=1;break}if(Math.abs(B.x0+i-F[0])<70&&B.pr[i]>F[1]&&t-B.HT<F[1]+20){hide=1;break}}}
      B.cut=B.cut<0||reduced.matches||FR===1?hide:B.cut+Math.sign(hide-B.cut)*Math.min(step_,Math.abs(hide-B.cut));
      if(B.cut>0){const full=isSchool(B.b)?schoolFull():1;if(!B.lo||B.lf!==full){B.lf=full;const room=inside(B.b,B.P,{full});B.lo=room.c;B.lx=room.x;B.ly=room.y}g.drawImage(B.lo,B.lx-cx,B.ly-cy);if(dk){Lg.globalCompositeOperation='destination-out';Lg.drawImage(B.lo,B.lx-cx,B.ly-cy);Lg.globalCompositeOperation='lighter';if(lit){Lg.globalAlpha=.55;Lg.drawImage(B.lo,B.lx-cx,B.ly-cy);Lg.globalAlpha=1}}}
      if(B.cut<1){let a=1-B.cut;if(me.Y<B.y1&&me.Y>B.base0+4&&me.X>B.x0-6&&me.X<B.x1+6&&B.HT<=90)a=.32;g.globalAlpha=a;g.drawImage(B.c,B.x-cx,B.y-cy);if(dk){Lg.globalAlpha=a;Lg.globalCompositeOperation='destination-out';Lg.drawImage(B.c,B.x-cx,B.y-cy);Lg.globalCompositeOperation='lighter'}
        if(B.b.bin===GCT&&st.view===0)clockFace(g,B,cx,cy,lit);
        if(dark>.1){night(B,h);g.drawImage(B.nc,B.x-cx,B.y-cy);if(dk){Lg.drawImage(B.nc,B.x-cx,B.y-cy);Lg.drawImage(B.nc,B.x-cx,B.y-cy);for(const w of B.wins)if(w[5]===2){const o=OPEN[w[6]];if(o&&(h>=o[0]&&h<o[1]||h+24<o[1])&&vis(w[0]-30,w[1]-30,w[2]+60,80)){Lg.fillStyle='rgba(255,220,150,.8)';Lg.fillRect(w[0]-cx-1,w[1]-cy-14,w[2]+2,w[3]+14);Lg.drawImage(glow(30,'#e8a858'),Math.round(w[0]+w[2]/2-cx)-30,Math.round(w[1]+w[3]/2-cy)-12)}}}}g.globalAlpha=1;Lg.globalAlpha=1
        dressBuilding(g,B,cx,cy,lit);}
      continue}
    if(q.tree&&!q.c){
      if(!vis(q.x-44,q.y-108,88,112))continue;
      const t=q.tree,c=tree(D.species[t[4]],t[3],t[2],st.season,(t[0]*7+t[1]*3|0)%3);
      q.x-=c.width>>1;q.y-=c.height-3;q.c=c;
      q.guard=gnd(t[0],t[1])===2&&N2(t[0]*10|0,t[1]*10|0)<.59
    }
    if(!vis(q.x-46,q.y-46,q.c.width+92,q.c.height+92))continue;const a=q.via&&me.Y<q.k+(q.via===2?-6:30)&&me.Y>q.y+20&&me.X>q.x-8&&me.X<q.x+q.c.width+8?.35:q.tree&&me.Y<q.k&&me.X>q.x&&me.X<q.x+q.c.width&&me.Y>q.y+6?.45:1;if(a<1)g.globalAlpha=a;g.drawImage(q.flag?flagFrame(q.flag):q.c,q.x-cx,q.y-cy);if(a<1)g.globalAlpha=1;
    if(q.guard){
      const x=q.x+(q.c.width>>1)-cx,y=q.y+q.c.height-cy;
      R(g,x-6,y-2,13,1,'#2c2931');R(g,x-6,y-5,13,1,'#474149');
      for(let i=-6;i<=6;i+=3){R(g,x+i,y-6,1,6,'#2c2931');R(g,x+i,y-6,1,1,cold?'#eaefff':'#858780')}
    }
    if(q.lamp&&lit){glowAt(q.x+(q.lamp>0?15:5),q.y+LAMPH-2,46,'#d8a060');glowAt(q.x+(q.lamp>0?15:5),q.y+7,8,'#fff0c8')}}
  while(j<dyn.length)one(dyn[j++]);
  if(FR%30===0){const c=builds.filter(B=>B.c);if(c.length>70){c.sort((a,b)=>a.seen-b.seen);for(const B of c.slice(0,c.length-70))if(B.seen<FR){B.c=B.lo=B.nc=null}}const w=builds.find(B=>!B.c&&vis(B.x-260,B.y-160,B.w+520,B.hh+320));if(w&&c.length<70)paint(w)}
  if(dk){Lg.globalAlpha=1;Lg.fillStyle=`rgb(${amb})`;Lg.fillRect(0,0,VW,VH);g.globalCompositeOperation='multiply';g.drawImage(Lc,0,0);g.globalCompositeOperation='source-over'}
  if(!me.told||st.t<me.mark||me.go||el&&Math.abs(me.y-el.y)<10){const x=me.X-cx|0,y=me.Y-cy-(st.wet?50:41)+(reduced.matches?0:Math.round(Math.sin(st.t*5)*2))|0;for(let i=0;i<4;i++){R(g,x-4+i,y+i,9-i*2,1,INK)}for(let i=0;i<3;i++)R(g,x-2+i,y+i,5-i*2,1,'#f8d868')}
  groundLight(g,cx,cy,lit);weather(g,cx,cy)}
function weather(g,cx,cy){if(st.wet&&!reduced.matches){const n=VW*VH/520*(.16+1.4*st.intensity)|0;for(let i=0;i<n;i++){if(snowing()){const x=(N2(i,1)*VW+Math.sin(st.t*.8+i)*9-cx*.9)%VW,y=(N2(i,2)*VH+st.t*(16+N2(i,3)*14)-cy*.9)%VH;R(g,(x+VW)%VW,(y+VH)%VH,i%4?1:2,i%4?1:2,'#fff')}else if(st.top){const u=(st.t*2+N2(i,3))%1,k=st.t*2+N2(i,3)|0,x=N2(i,k)*VW|0,y=N2(i,k+7)*VH|0,r=u*4|0;g.fillStyle=`rgba(200,220,240,${(.6*(1-u)).toFixed(2)})`;g.fillRect(x-r,y,1,1);g.fillRect(x+r,y,1,1);g.fillRect(x,y-r,1,1);g.fillRect(x,y+r,1,1)}else{const y=((N2(i,2)*VH+st.t*330-cy)%VH+VH)%VH,x=((N2(i,1)*VW-st.t*70-cx)%VW+VW)%VW;R(g,x,y,1,5,'rgba(190,214,240,.6)');if(i%5===0){R(g,((N2(i,(st.t*5|0)+9)*VW)|0),(N2(i,(st.t*5|0)+4)*VH)|0,3,1,'rgba(200,220,240,.5)')}}}}
  if((st.season==='fall'||st.season==='spring')&&!st.wet&&!reduced.matches){const n=VW*VH/(st.season==='spring'?15000:9000)|0;for(let i=0;i<n;i++){const y=((N2(i,2)*VH+st.t*(9+N2(i,3)*8)-cy)%VH+VH)%VH,x=((N2(i,1)*VW+Math.sin(st.t+i)*12+st.t*5-cx)%VW+VW)%VW;R(g,x,y,2,1,pick(st.season==='spring'?['#f8d8dd','#fff5fc','#ffc7da']:['#e0a030','#c86030','#e8c848'],N2(i,7)))}}}

@LOCAL@
@TOP@
@CONEY@
@DETAILS@
function tap(X,Y){if(seaside?.inspect(X,Y)||inspectDetail(X,Y))return;let hit=null,sT=null;if(st.top){const[x,y]=TI(X,Y);let m=2.4;for(const B of builds){if(inP(B.b.pt,x,y))hit=B;for(const q of B.b.shops){const u=Math.abs((x-q[0])*DX[q[2]]+(y-q[1])*DY[q[2]]),w=Math.abs((x-q[0])*DY[q[2]]+(y-q[1])*DX[q[2]]);if(u<m&&w<q[3]/2){m=u;sT={q};sT.B=B}}}if(sT)hit=sT.B}else for(let i=items.length;i--;){const b=items[i].B;if(!b||!b.c||X<b.x||Y<b.y||X>b.x+b.w||Y>b.y+b.hh)continue;const lo=b.cut>.5,c=lo?b.lo:b.c,p=c.getContext('2d').getImageData(X-(lo?b.lx:b.x)|0,Y-(lo?b.ly:b.y)|0,1,1).data;if(p[3]>200){hit=b;break}}
  if(hit){const b=hit.b,s=st.top?sT:b.shops.map(q=>({q,x:T(q[0],q[1])[0],r:rel(q[2])})).filter(q=>q.r===0&&Y>hit.y1-30&&Math.abs(q.x-X)<q.q[3]*S/2+2)[0];const ad=b.a.replace(/ 5 Avenue/i,' Fifth Avenue').replace(/ 6 Avenue/i,' Sixth Avenue').replace('St Johns','St. Johns').replace(/ 7 Avenue/i,' Seventh Avenue').replace(/ 3 Avenue/i,' Third Avenue');if(s&&(s.q[6]||KIND[s.q[5]]!=='unknown'))return say(s.q[6]||KNAME[KIND[s.q[5]]],[s.q[6]?KNAME[KIND[s.q[5]]]:'',ad].filter(Boolean).join(' · '),b);const nm=b.bin===3019597?'P.S. 282 Park Slope':b.n||ad||'Rear building';return say(nm,[nm!==ad?ad:'',b.y?'Built '+(b.y<1930?'around ':'')+b.y:'',b.s,b.f?b.f+(b.f>1?' floors':' floor'):'',b.H>60||b.h>60?Math.round((b.H||b.h)*3.281)+' feet tall':'',b.u>1?b.u+' homes':''].filter(Boolean).join(' · '),b)}
  say('');const[x,y]=TI(X,Y);if(!solid(x,y)&&!route(x,y))say('No clear path','Try a spot on the sidewalk.',null,true)}

function step(dt){st.dt=dt;st.t+=dt;if(st.run){st.min=(st.min+dt*1.2)%1440}walk(dt);people(dt);traffic(dt);if(st.follow){const[a,b]=followPoint(),k=Math.min(1,dt*7);st.cx+=(a-st.cx)*k;st.cy+=(b-st.cy)*k}}

@UI@
