// The parks around the Wheel and the Cyclone, from the same list of rides,
// tracks and stands as the 3D model. Each kind of ride has its own drawing.
function parkScene({local,stroke,sign,drawAt,stall,open,shut,walker}){
  const {COASTERS,RIDES,KARTS,GOLF,STANDS,FRONTS,smooth,course,motor,visitors}=MIDWAY,TAU=Math.PI*2,cos=Math.cos,sin=Math.sin;
  const navy='#242448',cream='#fff4cd',gold='#ffbb31',metal='#435476',hex=c=>'#'+c.toString(16).padStart(6,'0'),skin=['#efa06c','#8a4f35','#ffcf9e','#bb7550'],shirt=['#ec353a','#167ddb','#ffbb31','#168894','#dc4580','#fc6b32'];
  const inside=(x,y)=>x>1&&x<WW-1&&y>1&&y<HH-1,put=q=>{const [x,y]=local([q.x,q.y,0]);return {...q,x,y}};
  const rides=RIDES.map(put).filter(r=>inside(r.x,r.y)),stands=STANDS.map(put).filter(r=>inside(r.x,r.y));
  const tracks=COASTERS.map(m=>{const s=course(m,1.1);s.p=s.p.map(local);const X=s.p.map(p=>p[0]),Y=s.p.map(p=>p[1]);return {...m,s,x:(Math.min(...X)+Math.max(...X))/2,y:Math.min(...Y),x0:Math.min(...X),x1:Math.max(...X),y1:Math.max(...Y)}}).filter(m=>m.x0>0);
  const karts=KARTS.map(k=>{const s=smooth(k,1.5);s.p=s.p.map(local);return s});
  const guests=visitors().map(p=>{const [x,y]=local([p.x,p.y,0]);return {...p,x,y,q:p.q-.1396}}).filter(p=>inside(p.x,p.y));
  const at=(x,y,z=0)=>{const [u,v]=T(x,y);return [Math.round(u),Math.round(v-(st.top?0:z*6.3))]};
  const memo=new Map(),keep=(k,f)=>{if(!memo.has(k)){if(memo.size>160)memo.clear();memo.set(k,f())}return memo.get(k)};
  // A striped tent top, seen from in front or from straight above
  const tent=(r,c,c2,n=12)=>keep(['t',r,c,c2,n,!!st.top].join(),()=>{
    const h=st.top?r:Math.round(r*.72),[k,g]=cv(2*r+4,2*h+16),a=st.top?0:-r*.42;
    for(let y=-h;y<h+(st.top?0:10);y++)for(let x=-r;x<r;x++){
      const e=(x+.5)**2/r/r+(y+.5)**2/h/h,low=y>0&&!st.top&&(x+.5)**2/r/r+(y-8.5)**2/h/h<1;
      if(e>1&&!low)continue;
      const skirt=e>1,q=skirt?Math.atan2(h*Math.sqrt(Math.max(0,1-x*x/r/r))-a,x):Math.atan2(y-a,x),i=Math.floor((q/TAU+1)*n)&1;
      const edge=e>1-3/r&&!skirt,b=i?c2:c;
      R(g,x+r+2,y+h+4,1,1,skirt?tone(b,-.3):edge&&st.top?navy:x+y*.6<-r*.45?tone(b,.14):x>r*.4?tone(b,-.12):b)
    }
    if(!st.top){R(g,r,2+h+a-4|0,4,9,navy);R(g,r+1,1+h+a-6|0,7,4,gold)}
    else disc(g,r+2,r+4,4,gold);
    return [k,r+2,h+4]
  });
  const head=(g,x,y,i,sit)=>{if(!open()||N2(i,64)<.2)return;R(g,x-3,y-6,7,7,navy);R(g,x-2,y-2,5,4,shirt[i%6]);R(g,x-2,y-6,5,4,skin[i%4]);R(g,x-2,y-6,5,1,['#3a2620','#784828','#d8a850'][i%3])};
  const lamp=(g,x,y,r=10,c='#ffd070')=>Lg.drawImage(glow(r,c),x-r,y-r);
  const car=(g,x,y,w,h,c)=>{R(g,x-w/2-1,y-h/2-1,w+2,h+2,navy);R(g,x-w/2,y-h/2,w,h,c);R(g,x-w/2,y-h/2,w,2,tone(c,.34));R(g,x-w/2,y+h/2-2,w,2,tone(c,-.3))};
  function ground(g,near){
    const O=p=>T(p[0],p[1]);
    if(near(0,240,406,480)){
      for(const s of karts){
        const p=s.p.map(O),n=p.length;
        for(let i=0;i<n;i++)stroke(g,p[i],p[(i+1)%n],60,'#4c4a62');for(let i=0;i<n;i++)stroke(g,p[i],p[(i+1)%n],54,'#77758a');
        for(let i=0;i<n;i+=3)stroke(g,p[i],p[(i+1)%n],2,'#d8d4d0');
        for(let i=0;i<n;i++)for(const e of [-1,1]){const a=s.p[i],b=s.p[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,q=(o,p_)=>O([o[0]-(b[1]-a[1])/l*3.5*e,o[1]+(b[0]-a[0])/l*3.5*e]);stroke(g,q(a),q(b),5,navy);stroke(g,q(a),q(b),3,i>>1&1?'#ec353a':cream)}
      }
      const c=[[23704.5,8992],[23735,8991.4],[23735,9027],[23705,9027.4]].map(p=>O(local([...p,0])));
      fillP(g,c,'#8a6a4c');fillP(g,c.map(([x,y])=>[x+(x<c[0][0]+9?4:-4),y]),'#d9bd86');
      for(const [x,y,w,l,i] of GOLF){
        const [X,Y]=O(local([x,y,0])),r=Math.round(Math.max(8,Math.min(w,l)*4)),k=Math.round(Math.max(0,(Math.max(w,l)-Math.min(w,l))*4)),dir=(w>l)===!(st.view&1);
        for(const [e,q] of [[r+3,'#7a5a3c'],[r+1,'#2f7a4c'],[r-1,'#5cb868']])for(let j=-k;j<=k;j+=3)disc(g,X+(dir?j:0),Y+(dir?0:j),e,q);
        disc(g,X,Y,2,navy);for(let j=0;j<3;j++){const u=X+(N2(i,j)-.5)*70|0,v=Y+(N2(i,j+7)-.5)*60|0;disc(g,u,v,5,'#6e6878');disc(g,u-1,v-2,3,'#a8a0a8')}
      }
    }
    for(const r of rides){
      if(r.k==='tower'||r.k==='ropes'||r.k==='boost'||r.k==='sling'||r.k==='half')continue;
      const [x,y]=O([r.x,r.y]),q=Math.round(((r.deck??r.r)+1)*8),c=hex(r.floor?0xc88872:0xd8cbb0);
      if(r.ry){for(const [e,k] of [[3,navy],[0,c]]){const a=Math.round((r.r+1)*8)+e,b=Math.round((r.ry+1)*8)+e,[A,B]=st.view&1?[b,a]:[a,b];for(let j=-B;j<B;j++){const w=A*Math.sqrt(1-((j+.5)/B)**2);R(g,x-w,y+j,2*w,1,k)}}continue}
      disc(g,x,y,q+3,navy);disc(g,x,y,q,cream);disc(g,x,y,q-4,c);
      if(r.floor)for(let i=0;i<8;i+=2)for(let k=0;k<q-6;k+=2){const a=i*TAU/8,w=k*.38;stroke(g,[x+k*cos(a),y+k*sin(a)],[x+k*cos(a+w/k||0),y+k*sin(a+w/k||0)],3,'#e8d8b0')}
    }
  }
  function track(m){
    return keep(['c',m.n,st.view,!!st.top].join(),()=>{
      const p=m.s.p.map(q=>at(...q)),X=p.map(q=>q[0]),Y=p.map(q=>q[1]),x=Math.min(...X)-14,y=Math.min(...Y)-14,[c,g]=cv(Math.max(...X)-x+14,Math.max(...Y)-y+(st.top?14:260));g.translate(-x,-y);
      const n=p.length,rail=hex(m.rail),post=hex(m.post),wide=m.flume?13:9;
      if(!st.top)for(let i=0,run=9;i<n;i++){const q=m.s.p[i],e=m.s.p[(i+1)%n],h=Math.hypot(e[0]-q[0],e[1]-q[1]);run+=h;if(run<4.4||q[2]<1.8||h<.45)continue;run=0;const f=at(q[0],q[1]);stroke(g,p[i],f,5,navy);stroke(g,p[i],f,3,post);R(g,f[0]-4,f[1]-2,9,4,navy)}
      if(!st.top&&/Steeple|Eagle|Tickler/.test(m.n)){const H=m.h*.6;for(let j=0;j<=6;j++){const y_=m.y+(m.y1-m.y)*j/6,a=at(m.x0,y_,H),b=at(m.x1,y_,H);stroke(g,a,b,4,navy);stroke(g,a,b,2,post);for(const u of [m.x0,m.x1]){const t=at(u,y_,H),f=at(u,y_);stroke(g,t,f,4,navy);stroke(g,t,f,2,post)}}}
      const order=p.map((_,i)=>i).sort((i,j)=>m.s.p[i][2]-m.s.p[j][2]);
      for(const i of order){const a=p[i],b=p[(i+1)%n];stroke(g,a,b,wide+3,navy);stroke(g,a,b,wide,m.flume?rail:tone(rail,-.36));if(m.flume)stroke(g,a,b,7,'#8fdcec');else{if(i%3===0)R(g,a[0]-4,a[1]-1,9,2,tone(rail,.3));}}
      if(!m.flume)for(const i of order){const a=p[i],b=p[(i+1)%n];for(const o of [-3,3])stroke(g,[a[0],a[1]+o],[b[0],b[1]+o],2,o<0?tone(rail,.24):rail)}
      return {c,x,y}
    })
  }
  function ride(g,cx,cy,r,i,t,lit){
    const [A,B]=r.c.map(hex),n=r.n2,h=r.h,w=t*(.5+.13*(i%4))*(i%3?1:-1)+i,P=(dx,dy,z)=>{const [x,y]=at(r.x+dx,r.y+dy,z);return [x-cx,y-cy]},[X,Y]=P(0,0,0),spots=(k,q,z,o=0)=>Array.from({length:k},(_,j)=>{const a=w+o+j*TAU/k;return [...P(q*cos(a),q*sin(a),typeof z==='function'?z(a,j):z),j]}).sort((a,b)=>a[1]-b[1]);
    const mast=(z,wd,c1,c2)=>{if(st.top){disc(g,X,Y,Math.max(8,wd),navy);disc(g,X,Y,Math.max(6,wd-2),c1);return}const [,y]=P(0,0,z);R(g,X-wd/2-1,y,wd+2,Y-y,navy);R(g,X-wd/2,y,wd,Y-y,c1);for(let q=y;q<Y-6;q+=12){stroke(g,[X-wd/2,q],[X+wd/2-1,q+6],2,c2);stroke(g,[X+wd/2-1,q+6],[X-wd/2,q+12],2,c2)}if(lit)for(let q=y+4;q<Y;q+=24)if(((q>>3)+(t*4|0))%3)lamp(g,X,q,12)};
    if(r.k==='canopy'){
      const [c,ox,oy]=tent(Math.round((r.r+.25)*8),A,r.c[0]===r.c[1]?'#d8e4e8':cream),[,y]=P(0,0,h-1.9);
      if(!st.top){for(const e of [-1,1])R(g,X+e*r.r*6-2,y,4,Y-y+8,metal);R(g,X-5,y,11,Y-y,navy);R(g,X-4,y,9,Y-y,gold);
        for(const [a,b,j] of spots(n,r.r*.72,(a,j)=>.8+(n>9&&open()?.35*sin(t*2+j*2):0))){R(g,a,b-26,2,26,gold);car(g,a,b,13,8,[A,cream,'#a56a44','#f0c552'][j%4]);head(g,a,b-5,j+i*7)}}
      g.drawImage(c,X-ox,y-oy);if(lit)for(let j=0;j<10;j++){const a=j*TAU/10;lamp(g,X+(ox-6)*cos(a),y+(oy-4)*sin(a)+4,14)}
    }else if(r.k==='chairs'||r.k==='planes'&&!r.tilt){
      const ch=r.k==='chairs',H=ch?h>20?4+(h-5)*(open()?.5+.44*sin(t*.16):.1):h*.9:h*.6,q=ch?r.r*(open()?.9:.6):r.r*.92,z=ch?H-(h>20?3:h*.4):(a,j)=>1+(h*.75-1)*(open()?.5+.45*sin(t*.5+a+i):.06);
      const L=spots(n,q,z),m=P(0,0,H),back=L.filter(s=>s[1]<(st.top?1e9:m[1]+(H*3))),draw=([a,b,j])=>{
        stroke(g,m,[a,b-(ch?2:0)],ch?2:5,ch?metal:navy);if(!ch)stroke(g,m,[a,b],3,B);
        if(r.round){disc(g,a,b-13,9,navy);disc(g,a,b-13,7,shirt[j%6]);R(g,a-4,b-17,3,3,'#fff8')}
        if(ch)car(g,a,b,h>20?15:10,5,A);else if(h>9){R(g,a-17,b-3,34,6,navy);R(g,a-16,b-2,32,4,B);car(g,a,b,12,12,j%2?A:tone(A,.24))}else car(g,a,b,15,10,j%2?A:B);
        head(g,a,b-3,j+i*5);if(lit)lamp(g,a,b,12,j%2?'#ff9860':'#ffe080')};
      back.forEach(draw);mast(h,h>20?18:12,tone(A,-.1),cream);L.filter(s=>!back.includes(s)).forEach(draw);
      const [k,ox,oy]=tent(r.top?30:h>20?14:12,A,cream,8),y=r.top?P(0,0,h)[1]:m[1];g.drawImage(k,X-ox,y-oy)
    }else if(r.k==='planes'){ // a wheel of seats that tips up on its edge
      const q=open()?.62*(.5-.5*cos(t*.13)):0,z=a=>2+r.r*sin(q)+r.r*sin(a)*sin(q),L=Array.from({length:n},(_,j)=>{const a=w+j*TAU/n;return [...P(r.r*cos(a),r.r*sin(a)*cos(q),z(a)),j]}),m=P(0,0,2+r.r*sin(q));
      for(const [a,b,j] of L){stroke(g,m,[a,b],4,navy);stroke(g,m,[a,b],2,B)}L.forEach((s,j)=>{const e=L[(j+1)%n];stroke(g,s,e,6,navy);stroke(g,s,e,3,A)});for(const [a,b,j] of L){car(g,a,b,13,9,j%2?B:'#ec353a');head(g,a,b-3,j);if(lit)lamp(g,a,b,13)}disc(g,...m,13,navy);disc(g,...m,11,B);disc(g,...m,6,gold)
    }else if(r.k==='cups')for(const [a,b,j] of spots(n,r.r*.64,.7)){
      const e=Math.round(r.r*1.75),c=[A,B,tone(A,.4)][j%3];disc(g,a,b,e+2,navy);disc(g,a,b,e,c);disc(g,a,b-1,e-3,tone(c,-.32));for(let q=0;q<2;q++)head(g,a+(e-6)*cos(w*2.4+j+q*3.1)*.7,b+(e-6)*sin(w*2.4+j+q*3.1)*.4+2,j*2+q+i);if(!st.top){R(g,a-e+2,b+e*.4,2*e-4,3,tone(c,.3))}if(lit)lamp(g,a,b,18,'#ffc878')
    }else if(r.k==='track'){
      let p;for(let j=0;j<=30;j++){const a=j*TAU/30,q=P(r.r*cos(a),r.ry*sin(a),0);if(p){stroke(g,p,q,7,navy);stroke(g,p,q,3,'#b8b0b8')}p=q}
      const L=[];for(let j=0;j<n;j++){const a=(open()?t*.42:0)+(/Convoy|Train/.test(r.n)?j*1.9/Math.max(r.r,r.ry):j*TAU/n)+i;L.push([...P(r.r*cos(a),r.ry*sin(a),.5),j])}
      for(const [a,b,j] of L.sort((a,b)=>a[1]-b[1])){car(g,a,b,15,11,j%2?A:B);R(g,a-6,b+5,4,3,navy);R(g,a+3,b+5,4,3,navy);head(g,a,b-4,j+i*3)}
    }else if(r.k==='ship'){
      const q=open()?.85*sin(t*1.05+i):0,H=h*.82,L=h*.6,f=(u,v)=>P(0,u*cos(q)-v*sin(q),H+u*sin(q)+v*cos(q)),k=P(0,0,H),W=r.r*.62;
      if(!st.top)for(const e of [-1,1]){const a=P(0,e*W*.9,0);const u=st.view&1?0:e*14;stroke(g,[a[0]+u,a[1]],k,6,navy);stroke(g,[a[0]+u,a[1]],k,3,B)}
      const side=st.view&1,s=(u,v)=>side?f(u,v):(()=>{const [a,b]=P(u*cos(q)-v*sin(q),0,H+u*sin(q)+v*cos(q));return [a,b]})();
      for(const e of [-1,1]){stroke(g,k,s(e*W*.6,-L),2,cream)}
      for(let j=-6;j<=6;j++){const u=j/6*W,a=s(u,-L+.12*u*u*3/r.r),b=s(u*.86,-L-1.1);stroke(g,a,b,Math.max(7,W*3|0),navy)}for(let j=-6;j<=6;j++){const u=j/6*W,a=s(u,-L+.12*u*u*3/r.r),b=s(u*.86,-L-1);stroke(g,a,b,Math.max(4,W*3-3|0),j&1?A:B)}
      for(let j=-2;j<=2;j++){const a=s(j/3*W,-L+.4);head(g,a[0],a[1]-1,j+9+i)}disc(g,...k,7,navy);disc(g,...k,5,gold);if(lit)lamp(g,...k,26)
    }else if(r.k==='tower'){
      const f=(t*.09+i*.3)%1,q=open()?f<.6?f/.6:f<.68?1:Math.max(0,1-((f-.68)/.12)**2):0,[,b]=P(0,0,1.4+(h-3)*q);mast(h,h>20?18:12,B,A);
      const e=h>20?25:r.pads?21:15;if(st.top){disc(g,X,Y,e,navy);disc(g,X,Y,e-2,A);disc(g,X,Y,8,gold)}else{car(g,X,b,2*e,14,A);for(let j=-2;j<=2;j++){R(g,X+j*e*.4-3,b-3,7,12,navy);R(g,X+j*e*.4-2,b-2,5,10,B);head(g,X+j*e*.4,b,j+8)}if(r.pads&&h<20){disc(g,X,b-24,17,navy);disc(g,X,b-24,15,A);R(g,X-13,b-26,26,6,cream);disc(g,X-5,b-31,4,tone(A,.4))}}
      if(!st.top){const [,y]=P(0,0,h);R(g,X-9,y-9,19,10,navy);R(g,X-7,y-7,15,6,gold);if(lit){lamp(g,X,y-4,30,'#ff8060');lamp(g,X,b,34)}}
    }else if(r.k==='half'){
      const f=q=>P(q*r.r*-.05,q*r.r,1+13.4*Math.abs(q)**2.6),o=[-1,1];
      if(!st.top)for(let j=-10;j<=10;j+=2)if(Math.abs(j)>3){const a=f(j/10),b=P(0,j/10*r.r,0);stroke(g,a,b,5,navy);stroke(g,a,b,3,B)}
      for(let j=-14;j<14;j++){const a=f(j/14),b=f((j+1)/14);stroke(g,a,b,20,navy)}for(let j=-14;j<14;j++){const a=f(j/14),b=f((j+1)/14);stroke(g,a,b,16,tone(A,-.3));for(const e of o)stroke(g,st.view&1?[a[0],a[1]+6*e]:[a[0]+6*e,a[1]],st.view&1?[b[0],b[1]+6*e]:[b[0]+6*e,b[1]],3,A);if(j%2===0)R(g,a[0]-5,a[1]-1,11,2,cream)}
      const [a,b]=f(open()?.86*sin(t*.85):0);disc(g,a,b-4,27,navy);disc(g,a,b-4,25,A);disc(g,a,b-4,19,gold);disc(g,a,b-4,14,tone(A,-.2));for(let j=0;j<8;j++)head(g,a+20*cos(w*2+j*TAU/8),b-2+16*sin(w*2+j*TAU/8),j);if(lit)lamp(g,a,b-4,46,'#ff9060')
    }else if(r.k==='ropes'){
      const X_=[-6,0,6],Y_=[-10.6,-3.5,3.5,10.6];for(const z of st.top?[h]:[4,8,h]){for(const v of Y_){const a=P(-6,v,z),b=P(6,v,z);stroke(g,a,b,5,navy);stroke(g,a,b,3,z===h?cream:A)}for(const u of X_){const a=P(u,-10.6,z),b=P(u,10.6,z);stroke(g,a,b,5,navy);stroke(g,a,b,3,z===h?cream:A)}}
      if(!st.top)for(const u of X_)for(const v of Y_){const a=P(u,v,0),b=P(u,v,h);stroke(g,a,b,5,navy);stroke(g,a,b,3,A)}
      if(open())for(let j=0;j<4;j++){const a=P(-5+((t*.8+j*3)%10),Y_[j],j%2?4:8);head(g,a[0],a[1]-2,j+30)}
    }else if(r.k==='boost'){
      if(!st.top)for(const e of [-1,1]){const a=P(3.2*e,-1,0),b=P(0,0,h);stroke(g,a,b,11,navy);stroke(g,a,b,7,B)}
      const q=open()?motor(t):0,flat=st.view&1,e=[1,-1].map(s=>{const u=s*r.r*cos(q),z=h+s*r.r*sin(q);return flat?P(0,u,z):P(u,0,z)});
      stroke(g,e[0],e[1],13,navy);stroke(g,e[0],e[1],9,A);for(let j=1;j<12;j++){const a=e[0][0]+(e[1][0]-e[0][0])*j/12|0,b=e[0][1]+(e[1][1]-e[0][1])*j/12|0;R(g,a-1,b-1,3,3,cream);if(lit&&((j+(t*8|0))%3))lamp(g,a,b,14)}
      const m=P(0,0,h);disc(g,...m,14,navy);disc(g,...m,12,gold);e.forEach((s,j)=>{car(g,s[0],s[1],30,17,B);head(g,s[0]-7,s[1]-4,j*2+3);head(g,s[0]+7,s[1]-4,j*2+4)})
    }else if(r.k==='sling'){
      const f=t%16,q=open()?f<2?0:Math.max(0,Math.exp(-(f-2)*.17)*(1-cos((f-2)*1.9))*.62):0,z=1.6+q*h*.82,m=P(0,0,z),side=st.view&1,hi=[-1,1].map(s=>P(side?0:s*1.5,s*14.6,h)),lo=[-1,1].map(s=>P(side?0:s*1.5,s*14.6,0));
      for(const j of [0,1]){if(!st.top){stroke(g,hi[j],lo[j],15,navy);stroke(g,hi[j],lo[j],11,A);for(let u=hi[j][1];u<lo[j][1]-8;u+=14)stroke(g,[hi[j][0]-4,u],[hi[j][0]+4,u+7],3,B)}else{disc(g,...lo[j],10,navy);disc(g,...lo[j],8,A)}stroke(g,m,hi[j],2,navy);if(lit)lamp(g,...hi[j],30,'#ff7050')}
      disc(g,...m,13,navy);disc(g,...m,11,A);R(g,m[0]-9,m[1]-3,19,6,cream);head(g,m[0]-4,m[1]-3,5);head(g,m[0]+4,m[1]-3,8)
    }
  }
  function shed(g,a,b,s,i,lit){
    const side=st.view&1,l=Math.abs(s.l*cos(s.a))+Math.abs(s.d*sin(s.a)),d=Math.abs(s.d*cos(s.a))+Math.abs(s.l*sin(s.a)),w=Math.round((side?d:l)*8),e=Math.round((side?l:d)*SY),z=st.top?0:Math.round(s.h*6.3),c=hex(s.c);
    if(s.h<1){for(const [q,k] of [[0,navy],[3,'#3f86d0'],[14,'#f3d392']])R(g,a-w/2+q,b-e/2+q,w-2*q,e-2*q,k);return}
    if(s.roof==='tent'){const [k,ox,oy]=tent(Math.round(Math.max(l,d)*5),c,tone(c,.3),8);if(!st.top)for(const u of [-1,1])for(const v of [-1,1]){R(g,a+u*w*.4-2,b+v*e*.34-z,4,z,navy)}g.drawImage(k,a-ox,b-z-oy);return}
    if(!st.top){R(g,a-w/2-1,b+e/2-z-1,w+2,z+2,navy);R(g,a-w/2,b+e/2-z,w,z,tone(c===hex(0xf4efe2)?'#e8dcc4':c,-.12));for(let j=6;j<w-14;j+=20){R(g,a-w/2+j,b+e/2-z+8,12,z-12,navy);R(g,a-w/2+j+1,b+e/2-z+9,10,6,lit?'#ffd880':'#5a86a8')}}
    R(g,a-w/2-3,b-e/2-z-2,w+6,e+4,navy);R(g,a-w/2-1,b-e/2-z,w+2,e,c);for(let j=5;j<w;j+=6)R(g,a-w/2+j,b-e/2-z,1,e,tone(c,-.14));R(g,a-w/2-1,b-e/2-z,w+2,3,tone(c,.3))
  }
  function draw(g,cx,cy,t,lit,crowd){
    const run=open()?t:0,wide=(w,h)=>[w,h];
    for(const m of tracks){
      const [a,b]=T(m.x,st.view===0?m.y+2:st.view===2?m.y1-2:(m.y+m.y1)/2),R_=Math.max(m.x1-m.x0,m.y1-m.y)*8;
      const paint=()=>{
        const k=track(m);if(k.x-cx>VW||k.y-cy>VH||k.x+k.c.width<cx||k.y+k.c.height<cy)return;g.drawImage(k.c,k.x-cx,k.y-cy);
        if(lit)for(let i=0;i<m.s.p.length;i+=9){const [x,y]=at(...m.s.p[i]),u=x-cx,v=y-cy;if(u>-9&&v>-9&&u<VW+9&&v<VH+9&&((i/9+(run*5|0))%4))lamp(g,u,v,9,'#ffe098')}
        for(let e=0;e<m.s.trains;e++){
          const u=m.s.lead(t,e,open());
          for(let j=m.cars;j--;){
            const v=u-j*2.05,[a,b]=at(...m.s.at(v)),[A,B]=at(...m.s.at(v+.7));
            const x=a-cx,y=b-cy-(st.top?0:m.hang?-9:8);
            if(x< -22||x>VW+22||y< -22||y>VH+22)continue;
            let angle=Math.atan2(B-b,A-a);
            if(m.spin)angle=open()?t*1.7*(e-1.4):0;
            else if(A<a)angle+=Math.PI;
            g.save();g.translate(x,y);g.rotate(angle);
            car(g,0,0,m.spin?18:15,m.spin?14:11,hex(m.car));
            if(j===0&&!m.spin)R(g,-3,-2,6,3,cream);
            head(g,m.spin?-4:0,-5,j*3+m.n.length+e);
            if(m.spin)head(g,4,-4,j+e+4);
            g.restore()
          }
        }
      };
      if(dynPush)dynPush(b,paint);else paint()
    }
    rides.forEach((r,i)=>{const e=((r.deck??Math.max(r.r,r.ry??0))+4)*8;drawAt(r.x,r.y,e,e+r.h*7+40,()=>ride(g,cx,cy,r,i,run,lit))});
    stands.forEach((s,i)=>{if(s.s&&s.l*s.d<90)stall(s.x,s.y,s.s,i,hex(s.c));else drawAt(s.x,s.y,140,190,(a,b)=>shed(g,a,b,s,i,lit))});
    FRONTS.forEach(([p,q,s,c],i)=>{const a=local([...p,0]),b=local([...q,0]);if(a[0]>0&&b[0]<WW){const w=Math.round((b[0]-a[0])*3.9);let n=s.replace('’',"'").toUpperCase();if(tw(n)+4>w)n=n.split(' ')[0];stall((a[0]+b[0])/2,Math.min(a[1],b[1],246.5)-.4,n,i,hex(c),w)}});
    karts.forEach((s,k)=>{for(let i=0;i<9;i++){const p=s.at((open()?t*(5.4+.5*N2(i,k)):0)+i*s.len/9);drawAt(p[0],p[1],20,24,(a,b)=>{car(g,a,b-3,16,10,shirt[(i+k)%6]);for(const u of [-8,5])R(g,a+u,b+1,4,4,navy);head(g,a,b-6,i+k*4)})}});
    if(open()&&!st.wet&&st.min>=660&&st.min<1380)for(const p of guests){
      if(N2(p.k,31)>crowd)continue;
      const L=p.l/1.05,f=((t+p.k*3)%(2*L))/L,b=p.still?0:f<1?f:2-f,q=p.q+(f<1?0:Math.PI),d=((Math.round(q/(TAU/4))%4)+4)%4;
      walker(p.x+cos(p.q)*p.l*b,p.y+sin(p.q)*p.l*b,p.k,d)
    }
  }
  let dynPush=null;
  const note=q=>(q.note||'One of the rides beside the boardwalk.')+shut();
  function inspect(X,Y){
    const x=X,y=Y;let best=null,d=1e9;
    for(const r of rides){if(!r.n)continue;const [a,b]=at(r.x,r.y),e=(r.k==='boost'||r.k==='sling'||r.k==='half'?5:r.r)*8,h=st.top?0:r.h*6.3;if(Math.abs(x-a)<e&&y>b-h-e*.6&&y<b+e){const q=Math.abs(x-a)+Math.max(0,b-h-y)+(h>120?30:0);if(q<d){d=q;best=r}}}
    if(!best)for(const m of tracks){const k=memo.get(['c',m.n,st.view,!!st.top].join());if(k&&m.s.p.some(p=>{const [a,b]=at(...p);return Math.abs(a-x)<9&&Math.abs(b-y)<10})){best=m;break}}
    if(!best)return false;
    const guide=MIDWAY.rideGuide.find(r=>r.name===best.n);
    say(best.n,note(best),{guide,c0:[best.x,best.y]});return true
  }
  return {ground,draw,inspect,busy:(x,y)=>rides.some(r=>!['boost','sling','half'].includes(r.k)&&Math.hypot((x-r.x)/((r.deck??r.r)+1.5),(y-r.y)/((r.deck??r.ry??r.r)+1.5))<1)||stands.some(s=>Math.abs(x-s.x)<s.l/2+1&&Math.abs(y-s.y)<s.d/2+1),push(f){dynPush=f}}
}
