const KIND=['shop','restaurant','cafe','quick','bar','deli','market','pharmacy','bank','salon','laundry','clothes','phones','liquor','home','clinic','office','gym','smoke','auto','produce','theater','vacant','unknown'];
const KNAME={shop:'Shop',restaurant:'Restaurant',cafe:'Cafe',quick:'Counter-service food',bar:'Bar',deli:'Deli',market:'Market',pharmacy:'Pharmacy',bank:'Bank',salon:'Salon',laundry:'Laundry',clothes:'Clothing',phones:'Phones',liquor:'Wine and liquor',home:'Home goods',clinic:'Clinic',office:'Office',gym:'Gym',smoke:'Smoke shop',auto:'Auto',produce:'Produce',vacant:'Vacant storefront',unknown:'Shop'};
const OPEN={shop:[10,19],restaurant:[11,23],cafe:[7,18],quick:[10,22],bar:[16,26],deli:[6,24],market:[7,22],pharmacy:[8,21],bank:[9,17],salon:[10,19],laundry:[7,20],clothes:[10,19],liquor:[11,22],home:[9,18],clinic:[9,17],office:[9,17],gym:[5,23],smoke:[10,24],produce:[7,21]};
// Everything drawn, one pixel at a time. No pictures are loaded.
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,w|0);c.height=Math.max(1,h|0);const g=c.getContext('2d');g.imageSmoothingEnabled=false;return[c,g]};
const rng=s=>{s=s|0||7;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const hs=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hex=c=>'#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v/8)*8)).toString(16).padStart(2,'0')).join('');
// light leans warm, shade leans violet
const _t={},tone=(h,t)=>_t[h+t]||(_t[h+t]=(()=>{const c=rgb(h),k=t<0?[34,18,58]:[255,240,196],a=Math.abs(t);return hex(c.map((v,i)=>v+(k[i]-v)*a))})());
const R=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x|0,y|0,w|0,h|0)};
const pick=(a,r)=>a[Math.floor(r*a.length)%a.length];
const INK='#281830';
const GL={A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'11111',J:'001001001101010',K:'101101110101101',L:'100100100100111',M:'1000111011101011000110001',N:'10011101101110011001',O:'010101101101010',P:'110101110100100',Q:'010101101110011',R:'110101110101101',S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'1000110001101011101110001',X:'101101010101101',Y:'101101010010010',Z:'111001010100111',0:'111101101101111',1:'0111010101',2:'110001010100111',3:'110001010001110',4:'101101111001001',5:'111100110001110',6:'011100110101010',7:'111001010010010',8:'111101111101111',9:'010101011001110','&':'010101010101011',"'":'11000','.':'00001','-':'000000111000000','/':'001001010100100',' ':'0000000000','+':'000010111010000'};
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[’`]/g,"'").replace(/[^A-Z0-9&'.\-/ +]/g,'');
const tw=s=>{let w=0;for(const c of s)w+=GL[c].length/5+1;return w-1};
const txt=(g,s,x,y,c)=>{g.fillStyle=c;for(const ch of s){const b=GL[ch],w=b.length/5;for(let i=0;i<b.length;i++)if(b[i]==='1')g.fillRect(x+i%w|0,y+(i/w|0)|0,1,1);x+=w+1}};
// fit a name on one or two lines, never cutting a word
const fit=(s,w)=>{const W=clean(s).split(/\s+/).filter(Boolean),L=[];while(W.length&&L.length<2){let l=W.shift();if(tw(l)>w)break;while(W.length&&tw(l+' '+W[0])<=w)l+=' '+W.shift();L.push(l)}if(L.length&&/^(&|AND|THE|ON|OF|DE|DELLA)$/.test(L[L.length-1].split(' ').pop())){const q=L[L.length-1].split(' ');q.pop();L[L.length-1]=q.join(' ')}return L.length&&L.join('').length<3?[]:L.filter(Boolean)};
const outline=(c,col=INK)=>{const[o,g]=cv(c.width+2,c.height+2);for(const[x,y]of[[0,1],[2,1],[1,0],[1,2]])g.drawImage(c,x,y);g.globalCompositeOperation='source-in';R(g,0,0,o.width,o.height,col);g.globalCompositeOperation='source-over';g.drawImage(c,1,1);return o};
const flip=c=>{const[o,g]=cv(c.width,c.height);g.translate(c.width,0);g.scale(-1,1);g.drawImage(c,0,0);return o};

// ---------- people
const SKIN=['#f8d0a8','#e8b088','#d09068','#a86848','#805038','#583828'],HAIR=['#281818','#483028','#704828','#a87038','#e0b860','#b04828','#b0a8a8','#e8e0d8'],TOPS=['#c83838','#e07830','#e8b838','#489848','#308888','#3868b8','#6848a0','#c85888','#e8e0d0','#505868','#282838','#88a860','#d8a0a0','#90c0d8'],LEGS=['#384878','#282838','#587090','#806848','#a09880','#484848'];
function who(seed,o={}){const r=rng(seed),s={skin:pick(SKIN,r()),hair:pick(HAIR.slice(0,r()<.75?5:8),r()),top:pick(TOPS,r()),leg:pick(LEGS,r()),style:Math.floor(r()*8),hat:r()<.22?1+Math.floor(r()*5):0,skirt:r()<.16,beard:r()<.14,glass:r()<.22,bag:r()<.5?1+Math.floor(r()*5):0,kid:0,coat:r(),shoe:pick(['#e8e0d8','#282028','#784830','#c83838'],r()),hc:pick(TOPS,r()),stripe:r()<.18,seed};return Object.assign(s,o)}
const _p={};
// d: 0 toward you, 1 right, 2 away, 3 left. f: 0-3 a step. a: '' | 'sit'
function person(p,d,f,cold,a=''){
  const key=p.seed+'|'+d+f+cold+a;if(_p[key])return _p[key];if(d===3)return _p[key]=flip(person(p,1,f,cold,a));
  const[c,g]=cv(22,30),k=p.kid,H=k?k:0,s=[0,1,0,-1][f],up=f%2?0:0,x=7,leg=(k?4:6)-(a?3:0),body=k?6:8,ft=29,hipy=ft-leg,by=hipy-body,hy=by-7+(f%2?1:0),yb=by+(f%2?1:0);
  const top=p.top,t1=tone(top,-.28),t2=tone(top,.25),sk=p.skin,s1=tone(sk,-.22),L=p.leg,l1=tone(L,-.3),coat=cold&&p.coat>.25;
  if(d===1){ // side
    if(!a){R(g,x+2-s*2,hipy,3,leg-1,l1);R(g,x+2-s*2,ft-1,4,1,tone(p.shoe,-.3));R(g,x+3+s*2,hipy,3,leg-1,L);R(g,x+3+s*2,ft-1,4,1,p.shoe)}else{R(g,x+3,hipy,6,3,L);R(g,x+7,hipy+1,2,5,L);R(g,x+7,hipy+5,3,1,p.shoe)}
    if(p.skirt||coat)R(g,x+1,hipy-1,6,3,p.skirt&&!coat?L:top);
    R(g,x+1,yb,6,body,top);R(g,x+1,yb,2,body,t1);R(g,x+5,yb,1,body-1,t2);if(p.stripe)for(let i=1;i<body;i+=3)R(g,x+1,yb+i,6,1,tone(top,.5));
    R(g,x+3+s,yb+1,2,body-3,t1);R(g,x+3+s*2,yb+body-2,2,2,cold?p.hc:sk);
    if(p.bag===1){R(g,x-2,yb+1,3,6,p.hc);R(g,x-2,yb+1,1,6,tone(p.hc,-.3))}
    R(g,x+1,hy,7,7,sk);R(g,x+7,hy+4,1,1,s1);R(g,x+5,hy+3,1,2,INK);if(p.glass){R(g,x+4,hy+3,3,1,'#403848')}
    if(p.beard)R(g,x+3,hy+5,5,2,p.hair);
    const h=p.hair,h2=tone(h,.25);if(p.style!==7){R(g,x,hy-1,7,3,h);R(g,x,hy,3,p.style===2||p.style===3?9:5,h);R(g,x+2,hy-1,3,1,h2);if(p.style===4)R(g,x-2,hy-2,4,4,h);if(p.style===5){R(g,x-1,hy-3,9,5,h);R(g,x-1,hy,3,5,h)}if(p.style===6){R(g,x-2,hy+1,2,6,h)}}
  }else{
    const b=d===2;
    if(!a){R(g,x+1,hipy,3,leg-1-(s>0?1:0),L);R(g,x+1,ft-1-(s>0?1:0),3,1,p.shoe);R(g,x+4,hipy,3,leg-1-(s<0?1:0),l1);R(g,x+4,ft-1-(s<0?1:0),3,1,p.shoe)}else{R(g,x+1,hipy,3,4,L);R(g,x+4,hipy,3,4,l1);R(g,x+1,hipy+4,3,2,l1);R(g,x+4,hipy+4,3,2,l1);R(g,x+1,hipy+5,3,1,p.shoe);R(g,x+4,hipy+5,3,1,p.shoe)}
    if(p.skirt||coat)R(g,x,hipy-1,8,3,p.skirt&&!coat?L:top);
    R(g,x,yb,8,body,top);R(g,x+6,yb,2,body,t1);R(g,x+1,yb,2,body-2,t2);if(p.stripe)for(let i=1;i<body;i+=3)R(g,x,yb+i,8,1,tone(top,.5));if(coat&&!b)R(g,x+4,yb,1,body+1,t1);
    R(g,x-2,yb+1,2,body-3+(s>0?1:0),t1);R(g,x+8,yb+1,2,body-3+(s<0?1:0),t1);R(g,x-2,yb+body-2+(s>0?1:0),2,2,cold?p.hc:sk);R(g,x+8,yb+body-2+(s<0?1:0),2,2,cold?p.hc:sk);
    if(p.bag===1){if(b){R(g,x+1,yb+1,6,7,p.hc);R(g,x+2,yb+3,4,1,tone(p.hc,-.3));R(g,x+1,yb+1,6,1,tone(p.hc,.3))}else{R(g,x+1,yb,1,5,p.hc);R(g,x+6,yb,1,5,p.hc)}}
    if(p.bag===2){R(g,x+9,yb+body-1,4,5,p.hc);R(g,x+10,yb+body-3,2,2,tone(p.hc,-.3))}
    if(p.bag===3&&!b){R(g,x-3,yb+body-4,2,3,'#f0e8d8');R(g,x-3,yb+body-5,2,1,'#704828')}
    if(p.bag===4){R(g,x+9,yb+body-1,4,5,'#d8a868');R(g,x+10,yb+body-3,2,2,'#58a048')}
    if(cold&&p.coat>.5)R(g,x,yb,8,2,p.hc);
    R(g,x,hy,8,7,sk);R(g,x+7,hy+1,1,5,s1);
    if(!b){R(g,x+2,hy+3,1,2,INK);R(g,x+5,hy+3,1,2,INK);R(g,x+1,hy+5,1,1,tone('#e87878',.2));R(g,x+6,hy+5,1,1,tone('#e87878',.1));if(p.glass){R(g,x+1,hy+3,2,1,'#403848');R(g,x+3,hy+3,1,1,'#403848');R(g,x+4,hy+3,3,1,'#403848')}if(p.beard){R(g,x,hy+5,8,2,p.hair);R(g,x+3,hy+5,2,1,s1)}}
    const h=p.hair,h2=tone(h,.25);if(p.style!==7){R(g,x,hy-1,8,b?6:3,h);R(g,x+1,hy-1,4,1,h2);R(g,x-1,hy,1,p.style===2||p.style===3?9:4,h);R(g,x+8,hy,1,p.style===2||p.style===3?9:4,h);if(p.style===3&&b)R(g,x,hy+5,8,5,h);if(p.style===4)R(g,x+2,hy-4,4,3,h);if(p.style===5){R(g,x-1,hy-4,10,5,h);R(g,x-2,hy-2,12,5,h);R(g,x,hy+(b?0:2),8,b?6:5,b?h:sk);if(!b){R(g,x+2,hy+3,1,2,INK);R(g,x+5,hy+3,1,2,INK)}R(g,x+1,hy-3,3,1,h2)}if(p.style===6){R(g,x-3,hy+1,2,6,h);R(g,x+9,hy+1,2,6,h)}}
  }
  const q=p.hat||(cold&&p.coat>.45?2:0),z=d===1?x:x;if(q===1){R(g,z-1,hy-2,9,3,p.hc);R(g,z,hy-3,7,1,p.hc);if(d===0)R(g,z,hy+1,8,1,tone(p.hc,-.35));if(d===1)R(g,z+6,hy,4,1,tone(p.hc,-.35))}
  if(q===2){R(g,z-1,hy-2,10,3,p.hc);R(g,z,hy-4,8,2,p.hc);R(g,z-1,hy,10,1,tone(p.hc,.35));R(g,z+3,hy-6,2,2,'#f8f0e0')}
  if(q===3){R(g,z-3,hy-1,14,1,'#c89850');R(g,z,hy-4,8,3,'#e0b868');R(g,z,hy-2,8,1,'#a04838')}
  if(q===4){R(g,z-1,hy-2,10,d===0?3:5,p.hc);R(g,z-1,hy,2,9,p.hc);if(d===0)R(g,z+7,hy,2,9,p.hc);R(g,z,hy+6,8,2,p.hc)}
  if(q===5){R(g,z-2,hy-1,12,1,'#403840');R(g,z,hy-4,8,3,'#584848');R(g,z,hy-2,8,1,'#282028')}
  return _p[key]=outline(c);
}
const DOGC=[['#c08850','#f0d8b0'],['#e8e0d0','#b8a890'],['#382830','#605058'],['#a85830','#e8c8a0'],['#807880','#c8c0c8'],['#d8a858','#f8e8c0']];
function dog(seed,right,f){const k='d'+seed+right+f;if(_p[k])return _p[k];if(!right)return _p[k]=flip(dog(seed,1,f));const r=rng(seed*77+3),[a,b]=pick(DOGC,r()),z=r(),long=z<.25,big=z>.6,[c,g]=cv(18,14),L=long?9:big?8:6,lh=long?1:big?4:2,y=13-lh-(big?5:4),x=3,s=f%2;
  R(g,x,y,L,big?5:4,a);R(g,x+1,y+(big?4:3),L-2,1,b);R(g,x+(s?0:1),13-lh,1,lh,tone(a,-.2));R(g,x+(s?2:1),13-lh,1,lh,a);R(g,x+L-(s?1:2),13-lh,1,lh,a);R(g,x+L-(s?3:2),13-lh,1,lh,tone(a,-.2));
  R(g,x+L-1,y-3,4,4,a);R(g,x+L+3,y-1,2,2,b);R(g,x+L+4,y-1,1,1,INK);R(g,x+L+1,y-2,1,1,INK);if(r()<.5)R(g,x+L-1,y-3,1,4,tone(a,-.3));else R(g,x+L-1,y-5,1,2,tone(a,-.3));R(g,x-1,y-(s?2:1),1,2,a);R(g,x-2,y-(s?3:1),1,1,a);if(r()<.4)R(g,x+L-1,y+1,2,1,'#d83838');if(r()<.3)R(g,x+2,y,3,2,b);return _p[k]=outline(c)}
function stroller(col,d){const k='s'+col+d;if(_p[k])return _p[k];if(d===3)return _p[k]=flip(stroller(col,1));const[c,g]=cv(18,16),t=tone(col,-.3);if(d===1){R(g,2,2,1,4,'#484048');R(g,3,5,2,3,'#484048');R(g,4,6,9,5,col);R(g,4,10,9,1,t);R(g,4,2,6,5,col);R(g,4,2,6,1,tone(col,.3));R(g,10,5,2,2,'#f0c8a0');R(g,4,12,3,3,'#302830');R(g,11,12,3,3,'#302830')}else{R(g,4,3,9,8,col);R(g,4,3,9,1,tone(col,.3));if(d===0){R(g,6,6,5,3,'#f0c8a0');R(g,7,7,1,1,INK);R(g,9,7,1,1,INK)}R(g,4,10,9,2,t);R(g,3,12,2,3,'#302830');R(g,12,12,2,3,'#302830')}return _p[k]=outline(c)}
function pigeon(f,right,fly){const k='pg'+f+right+fly;if(_p[k])return _p[k];const[c,g]=cv(8,7);if(fly){R(g,2,3,4,2,'#8088a0');R(g,6,2,1,2,'#588078');R(g,f%2?2:3,f%2?0:4,3,3,'#a0a8b8')}else{R(g,1,3,4,2,'#8088a0');R(g,0,3,1,1,'#505870');R(g,4,f%4===1?4:2,2,2,'#588078');R(g,6,f%4===1?5:3,1,1,'#e8a050');R(g,2,5,1,1,'#d86858')}return _p[k]=right?c:flip(c)}
function critter(kind,right,f){const k=kind+right+f;if(_p[k])return _p[k];const[c,g]=cv(14,10);if(kind==='squirrel'){R(g,4,5,5,3,'#908078');R(g,8,3,3,3,'#908078');R(g,10,4,1,1,INK);R(g,1,f%2?1:2,3,5,'#a89890');R(g,5,8,1,1,'#605048');R(g,8,8,1,1,'#605048')}else if(kind==='rat'){R(g,3,6,6,2,'#585058');R(g,9,6,2,1,'#585058');R(g,0,f%2?6:7,3,1,'#c89098')}else{const a=kind==='cat0'?'#e09048':kind==='cat1'?'#302830':'#c8c0b8';R(g,3,4,5,4,a);R(g,7,2,4,4,a);R(g,7,1,1,1,a);R(g,10,1,1,1,a);R(g,8,3,1,1,'#f8e060');R(g,10,3,1,1,'#f8e060');R(g,1,f%2?2:4,2,f%2?4:3,a);R(g,3,8,1,1,a);R(g,7,8,1,1,a)}return _p[k]=right?outline(c):flip(outline(c))}

// ---------- wheels. Side view faces right.
const CARC=['#c03030','#3858a8','#e8e8e8','#404048','#909aa0','#2c5848','#d8c8a0','#702838','#78a8c8'];
function car(kind,col,d){const k='c'+kind+col+d;if(_p[k])return _p[k];if(d===3&&kind!=='bus')return _p[k]=flip(car(kind,col,1));if(kind!=='bus'){}const cc=kind==='bus'?'#2868b8':col,t=tone(cc,-.3),l=tone(cc,.35),G='#385070',G2='#88b0c8',W='#201820';
  const S=kind==='bus'?[96,34]:kind==='school'?[78,32]:kind==='truck'?[62,34]:kind==='van'?[44,27]:kind==='suv'?[38,20]:[37,17];let c,g;
  if(d===1||d===3){const[w,h]=S;[c,g]=cv(w,h);const wh=(x,r=7)=>{R(g,x+1,h-r,r-2,r,W);R(g,x,h-r+1,r,r-2,W);R(g,x+2,h-r+2,r-4,r-4,'#b0b0b8')};
    if(kind==='bus'){R(g,1,2,w-2,h-6,'#2868b8');R(g,2,0,w-6,2,'#d8e0e8');R(g,1,2,w-2,3,'#183878');R(g,1,h-9,w-2,2,'#f0c030');R(g,1,h-7,w-2,3,'#183878');for(let x=4;x<w-10;x+=11){R(g,x,8,9,10,G);R(g,x,8,9,2,G2);R(g,x+6,10,1,7,'#5878a0')}for(const x of d===1?[w-14,46]:[6,42]){R(g,x,8,8,18,'#c8d8e0');R(g,x+1,9,3,15,G);R(g,x+4,9,3,15,G)}R(g,d===1?56:20,1,24,7,'#181018');txt(g,col,d===1?60:24,2,'#f8a830');wh(12,8);wh(w-26,8);return _p[k]=outline(c)}
    if(kind==='school'){R(g,0,3,w-13,h-8,'#f0b020');R(g,w-13,12,13,h-17,'#f0b020');R(g,1,2,w-16,1,'#f8d868');R(g,0,16,w,1,W);R(g,0,20,w-13,1,W);for(let x=4;x<w-20;x+=9){R(g,x,6,7,7,G);R(g,x,6,7,2,G2)}txt(g,'SCHOOL BUS',14,h-11,W);R(g,w-3,17,3,3,'#f8f0b0');wh(9,8);wh(w-18,8);return _p[k]=outline(c)}
    if(kind==='truck'){R(g,0,0,43,h-6,col);R(g,0,0,43,2,l);R(g,0,h-9,43,3,t);R(g,44,8,17,h-14,'#e8e8e0');R(g,49,10,9,8,G);R(g,49,10,9,2,G2);R(g,59,21,3,3,'#f8e890');wh(7,8);wh(29,8);wh(48,8);return _p[k]=outline(c)}
    if(kind==='van'){R(g,1,1,w-9,h-6,col);R(g,w-12,6,11,h-11,col);R(g,2,1,w-12,2,l);R(g,1,h-8,w-3,2,t);R(g,w-13,6,7,7,G);R(g,w-13,6,7,2,G2);R(g,w-3,h-11,2,3,'#f8e890');wh(6);wh(w-14);return _p[k]=outline(c)}
    const u=kind==='suv',y=u?0:0,hh=h-4;R(g,1,8,w-2,hh-8,col);R(g,0,10,w,hh-11,col);R(g,u?3:7,y+1,u?26:20,8,col);R(g,u?4:9,y,u?23:16,1,l);R(g,u?5:9,y+2,8,6,G);R(g,u?15:18,y+2,u?11:7,6,G);R(g,u?5:9,y+2,8,2,G2);R(g,u?15:18,y+2,u?11:7,2,G2);R(g,1,8,w-3,1,l);R(g,1,hh-2,w-2,2,t);R(g,w-2,10,2,3,'#f8f0b0');R(g,0,10,2,3,'#d83030');if(kind==='taxi'){R(g,14,y-0,8,1,'#f8f8e0');for(let x=4;x<w-4;x+=4)R(g,x,11,2,1,W)}wh(5);wh(w-12);return _p[k]=outline(c)}
  // from the front (0) or back (2): the roof seen from above, then the end of the car
  const wide=kind==='bus'||kind==='truck'||kind==='school'?21:kind==='van'?17:15,len=Math.round((kind==='bus'?88:kind==='school'?70:kind==='truck'?52:kind==='van'?30:24)*TILT/7),end=kind==='bus'||kind==='truck'||kind==='school'?24:kind==='van'?18:11;[c,g]=cv(wide,len+end);const b=kind==='bus'?'#d8e0e8':kind==='school'?'#f0b020':col;
  R(g,0,1,wide,len,b);R(g,1,0,wide-2,1,b);R(g,0,1,2,len,tone(b,.3));R(g,wide-2,1,2,len,tone(b,-.25));
  if(len<40){const m=d===0?0:0;R(g,2,3,wide-4,3,G);R(g,2,len-7,wide-4,6,G);R(g,2,len-7,wide-4,2,G2);R(g,1,8,1,len-16,G);R(g,wide-2,8,1,len-16,G);if(kind==='taxi')R(g,5,9,5,2,'#f8f8e0')}else{R(g,6,14,9,8,tone(b,-.12));R(g,6,len-24,9,8,tone(b,-.12))}
  const e=kind==='bus'?'#2868b8':b,y=len;R(g,0,y,wide,end-3,e);R(g,0,y+end-6,wide,3,tone(e,-.35));R(g,1,y+end-3,3,3,W);R(g,wide-4,y+end-3,3,3,W);const L=d===0?'#f8f0b0':'#e03030';R(g,1,y+end-9,3,2,L);R(g,wide-4,y+end-9,3,2,L);if(end>14){R(g,2,y+5,wide-4,8,G);R(g,2,y+5,wide-4,2,G2);if(kind==='bus'){R(g,2,y,wide-4,5,W);txt(g,col,11-(tw(col)>>1),y,'#f8a830')}}else R(g,5,y+end-8,wide-10,2,'#f0f0e0');return _p[k]=outline(c)}
function biker(p,d,f,bag){const k='b'+p.seed+d+f+bag;if(_p[k])return _p[k];if(d===3)return _p[k]=flip(biker(p,1,f,bag));const[c,g]=cv(28,34),W='#282028',m=person(p,d,0,0,'sit');if(d===1){for(const x of[2,17]){R(g,x+2,25,4,1,W);R(g,x+2,32,4,1,W);R(g,x,27,1,4,W);R(g,x+7,27,1,4,W);R(g,x+1,26,1,1,W);R(g,x+6,26,1,1,W);R(g,x+1,31,1,1,W);R(g,x+6,31,1,1,W)}R(g,6,27,13,1,'#38a070');R(g,18,20,1,8,'#38a070');R(g,17,19,4,1,W);g.drawImage(m,1,-2);if(bag){R(g,0,12,8,9,'#e07830');R(g,0,12,8,1,'#f0a860')}}else{R(g,12,20,2,13,W);R(g,8,18,10,1,W);g.drawImage(m,1,-2);if(bag&&d===2)R(g,8,10,10,10,'#e07830')}return _p[k]=c}

// ---------- trees
const LEAF={summer:['#1c4838','#2c6c40','#509048','#88b850'],oak:['#1c4038','#305c38','#487c40','#78a048'],light:['#285840','#409050','#70b050','#b0d060'],spring:['#2c6848','#58a050','#90c858','#d0e878'],white:['#8898a8','#c0c8d0','#e8e8e8','#ffffff'],pink:['#985070','#d07898','#f0a8b8','#ffd8d8'],gold:['#a06020','#d89828','#f0c838','#f8e878'],orange:['#803020','#c05828','#e08838','#f8c058'],red:['#602030','#a03030','#d05038','#f08850'],rust:['#583020','#905030','#b87840','#d8a860'],pine:['#183838','#285448','#387050','#609060']};
const _tr={};
function tree(sp,r,h,season,v){const n=sp.toLowerCase(),kind=/pine|spruce|cedar|arborvitae|yew/.test(n)?'pine':/ginkgo|maidenhair/.test(n)?'gink':/pear/.test(n)?'pear':/cherry|crab|redbud|dogwood|magnolia/.test(n)?'cherry':/oak/.test(n)?'oak':/maple/.test(n)?'maple':/locust|zelkova|linden|elm/.test(n)?'light':'mix';
  r=Math.max(12,Math.min(34,Math.round(r*8*.78/4)*4));h=Math.max(r+14,Math.min(96,Math.round(h*5.5*.8/8)*8));const key=[kind,r,h,season,v].join();if(_tr[key])return _tr[key];
  const q=rng(hs(key.replace(season,''))),W=r*2+8,H=h+10,[c,g]=cv(W,H),cx=W/2|0,bark=kind==='mix'&&v===0?'#a89880':'#604840',tw_=r>22?5:r>16?4:3;
  const trunk=y=>{R(g,cx-tw_/2,y,tw_,H-y,bark);R(g,cx-tw_/2+tw_-1,y,1,H-y,tone(bark,-.35));R(g,cx-tw_/2,y,1,H-y,tone(bark,.25));R(g,cx-tw_/2-1,H-2,tw_+2,2,tone(bark,-.2))};
  if(season==='winter'&&kind!=='pine'){trunk(H-h*.55);const br=(x,y,a,l,w)=>{for(let i=0;i<l;i++){x+=Math.cos(a);y+=Math.sin(a);R(g,x,y,w,1,w>1?bark:tone(bark,-.1));if(i%3===0&&w<3&&Math.abs(Math.cos(a))>.35)R(g,x,y-1,1,1,'#f0f4f8')}if(l>5)for(const s of[-1,1])if(q()<.93)br(x,y,a+s*(.3+q()*.4),l*(.66+q()*.14),w-1||1)};for(const a of[-2.3,-1.9,-1.45,-1.1,-.75])br(cx,H-h*.5,a,r*.62,2);return _tr[key]=c}
  const pal=LEAF[kind==='pine'?'pine':season==='spring'?(kind==='pear'?'white':kind==='cherry'?'pink':'spring'):season==='fall'?({gink:'gold',light:'gold',maple:v===1?'orange':'red',oak:'rust',pear:'red',cherry:'orange'}[kind]||(v===0?'rust':v===1?'gold':'orange')):kind==='oak'?'oak':kind==='light'||kind==='gink'?'light':'summer'];
  trunk(H-h*.5);const B=[],ry=Math.min(r*.95,h*.42),cy=ry+3;
  if(kind==='pine')for(let i=0;i<5;i++)for(let j=0;j<=i;j++)B.push([cx+(j-i/2)*r*.42,4+ry*.2+i*h*.17,r*.26+i*1.3]);
  else{for(let i=0;i<9;i++){const a=i/9*6.283+q()*.5;B.push([cx+Math.cos(a)*r*.62,cy+Math.sin(a)*ry*.58,r*(.3+q()*.12)])}for(let i=0;i<7;i++){const a=q()*6.28,m=q()*.42;B.push([cx+Math.cos(a)*r*m,cy+Math.sin(a)*ry*m-2,r*(.28+q()*.14)])}}
  B.sort((a,b)=>a[1]-b[1]);const im=g.getImageData(0,0,W,H),P=pal.map(rgb),D=rgb(tone(pal[0],-.4)),T=new Int8Array(W*H).fill(-1);
  for(const[bx,by,br]of B)for(let y=Math.max(0,by-br|0);y<Math.min(H,by+br+1);y++)for(let x=Math.max(0,bx-br|0);x<Math.min(W,bx+br+1);x++){const dx=(x-bx)/br,dy=(y-by)/br,m=dx*dx+dy*dy;if(m>1-(q()<.3?.14:0))continue;let l=-dx*.42-dy*.72+(cy-y)/ry*.45+((x+y&1)?.13:-.13)+(q()-.5)*.22;T[y*W+x]=l<-.32?0:l<.22?1:l<.78?2:3}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(T[i]<0)continue;const e=x<1||y<1||x>W-2||y>H-2||T[i-1]<0||T[i+1]<0||T[i-W]<0||T[i+W]<0,k=e?D:P[T[i]];const f=season==='winter'&&T[i]>1&&y%5<2,p=i*4;im.data[p]=f?232:k[0];im.data[p+1]=f?240:k[1];im.data[p+2]=f?248:k[2];im.data[p+3]=255}
  g.putImageData(im,0,0);return _tr[key]=c}

// ---------- walls. A flat drawing of one side of a building, w by h; wins collects the panes to light at night
function pane(g,wins,x,y,w,h,r,o){const G=r()<.5?'#38587c':'#304868',sea=o.season;R(g,x-1,y-1,w+2,h+2,o.trim||'#e8e0d0');R(g,x,y,w,h,G);R(g,x,y,w,2,tone(G,-.35));g.fillStyle='#80a8c8';for(let i=0;i<Math.min(w,h)-3;i++)if(i%5<2)g.fillRect(x+w-2-i,y+3+i,1,1);
  const k=r();if(k<.30){R(g,x,y,2,h,'#e8dcc8');R(g,x+w-2,y,2,h,'#d0c0b0')}else if(k<.45)R(g,x,y,w,h*.45,'#e8e0c8');else if(k<.53){for(let i=0;i<h;i+=2)R(g,x,y+i,w,1,'#b8c0c8')}
  if(h>8)R(g,x,y+(h>>1),w,1,o.trim||'#e8e0d0');const m=r();if(o.rear&&m<.26||m<.07){R(g,x+1,y+h-5,w-2,5,'#c8c8c0');R(g,x+2,y+h-4,w-4,1,'#888890');R(g,x+2,y+h-2,w-4,1,'#888890')}else if(m<.36&&sea!=='winter'){R(g,x-1,y+h-1,w+2,2,'#784830');for(let i=0;i<w+1;i++)if((i*7+w)%3)R(g,x-1+i,y+h-2-(i%2),1,1+(i%2),i%3===1&&!o.rear?pick(['#e85878','#f8d048','#f0f0f0','#e07030'],r()):'#489048')}else if(m<.42){const q=pick(['#e09048','#302830','#d8d0c8'],r());R(g,x+2,y+h-4,4,4,q);R(g,x+2,y+h-6,3,3,q);R(g,x+2,y+h-7,1,1,q);R(g,x+4,y+h-7,1,1,q)}else if(m<.48){R(g,x+w/2-1,y+h-4,3,4,'#489048');R(g,x+w/2,y+h-6,1,3,'#68b058')}
  R(g,x-2,y+h+1,w+4,1,o.sill||'#d8ccb8');if(sea==='winter'){R(g,x-2,y+h,w+4,1,'#f4f8fc');if(!o.rear&&r()<.3){R(g,x+w/2-1,y+3,3,3,'#308040');R(g,x+w/2,y+4,1,1,'#d83030')}}wins.push([x,y,w,h,r(),o.shop?1:0])}
const SHOPC={cafe:'#386858',restaurant:'#902838',bar:'#283048',deli:'#d8a020',market:'#388040',produce:'#58a040',pharmacy:'#c03038',salon:'#a05088',laundry:'#4080b0',clothes:'#403840',bank:'#284880',quick:'#d06028',liquor:'#582848',clinic:'#4898a0',gym:'#303038',smoke:'#385848',home:'#786048',phones:'#5060a0',office:'#505868',shop:'#3c5078'};
function shopfront(g,wins,s,x,w,h,r,season){const kind=KIND[s[5]]||'shop',H=hs(s[6]||'x'+x),rr=rng(H),c0=SHOPC[kind]||'#485060',c=rr()<.55?c0:pick(['#a83038','#285888','#e8d8b0','#306850','#e0a030','#383040','#c86040'],rr()),dk=rgb(c).reduce((a,b)=>a+b)<380,y=h-24,L=s[6]?fit(s[6],w-6):[],sh=L.length>1?14:9;
  R(g,x,y,w,24,tone(c,-.35));R(g,x+1,y+sh,w-2,24-sh-2,'#304058');const vac=kind==='vacant';
  // goods in the window
  const gy=h-4;for(let i=x+3;i<x+w-3;i+=3){const q=rr();if(vac)continue;if(/cafe|bar|restaurant|quick/.test(kind)){if(i%9<3)R(g,i,gy-3,4,1,'#c89058'),R(g,i+1,gy-2,1,3,'#704830');else if(q<.35)R(g,i,gy-6,2,3,pick(SKIN,q*2.8)),R(g,i,gy-3,3,3,pick(TOPS,rr()))}else if(/market|produce|deli/.test(kind)){R(g,i,gy-1,3,2,pick(['#e04838','#f0a030','#70b048','#f0d850'],q));R(g,i,gy-6,2,3,pick(TOPS,rr()))}else if(kind==='laundry'){if(i%6<3)R(g,i,gy-5,5,6,'#e0e8f0'),R(g,i+1,gy-4,3,3,'#5088b0')}else if(/clothes|shop|salon/.test(kind)){if(q<.45)R(g,i,gy-7,2,2,'#d8b898'),R(g,i-1,gy-5,4,5,pick(TOPS,rr()))}else if(q<.6)R(g,i,gy-4,2,4,pick(TOPS,rr()))}
  if(vac)for(let i=x+2;i<x+w-3;i++)R(g,i,y+sh+1,1,24-sh-3,i%7?'#a89878':'#907858');
  for(let i=0;i<8;i++)R(g,x+w-6-i,y+sh+2+i,1,1,'#a8c8d8');wins.push([x+1,y+sh,w-2,22-sh,rr(),2,kind]);
  const dx=x+(rr()<.5?3:w-11);R(g,dx,y+sh,8,24-sh,tone(c,-.15));R(g,dx+1,y+sh+1,6,20-sh,'#486888');R(g,dx+6,h-7,1,2,'#f0d070');R(g,x,h-2,dx-x,2,tone(c,-.45));R(g,dx+8,h-2,x+w-dx-8,2,tone(c,-.45));
  R(g,x,y,w,sh,c);R(g,x,y,w,1,tone(c,.35));R(g,x,y+sh-1,w,1,tone(c,-.35));L.forEach((l,i)=>txt(g,l,x+(w-tw(l)>>1),y+2+i*6,dk?'#f8f0d8':'#302030'));
  if(!vac&&(/cafe|restaurant|deli|market|produce|salon|quick/.test(kind)?rr()<.75:rr()<.3)){const a=rr()<.5?c:pick(['#c03838','#388058','#e8b838','#3868a8'],rr());for(let i=0;i<w;i++){const k=i%8<4?a:'#f4ecdc';R(g,x+i,y+sh,1,4,tone(k,-.05));R(g,x+i,y+sh+4,1,i%4===0||i%4===3?1:2,tone(k,-.2))}if(season==='winter')R(g,x,y+sh,w,1,'#f4f8fc')}
  if(season==='winter'&&!vac)for(let i=1;i<w;i+=3)R(g,x+i,y+(i%2),1,1,pick(['#f04848','#f8d048','#58c868','#58a8f0'],i/7%1))}
function iron(g,x,w,y0,y1,fh,seed){for(let y=y0;y<=y1;y+=fh){R(g,x,y,w,1,'#302838');R(g,x,y-5,w,1,'#403848');for(let i=0;i<=w;i+=3)R(g,x+i,y-5,1,5,'#403848');if(y+fh<=y1+1)for(let i=0;i<fh;i++){const u=(y-y0)/fh%2<1?i:fh-i;R(g,x+3+u*(w-6)/fh,y+i,2,1,'#383040')}}if(seed<.5)R(g,x+2,y0-7,3,2,'#58a048')}
function face(b,w,h,o){const[c,g]=cv(w,h),wins=[],r=rng(b.bin*3+o.dir*17+w),fr=o.front,st=o.street,cl=b.c[0],shops=o.shops,season=o.season;
  const brick=['#a8503c','#944838','#b86848','#8c5444','#c09070','#7c4840','#b05c50'],base=o.party?'#8c5a4c':fr||st?(b.k&&r()<.8?b.k:b.m===2?pick(['#8c5c48','#7c5040','#9c6850'],r()):b.m===1||b.m===0?pick(brick,rng(b.bin)()):pick(['#c0a888','#b89c80','#a88070'],rng(b.bin)())):pick(['#a06050','#945848','#b07860','#c0a890','#a89c90'],rng(b.bin+5)()),smooth=(fr||st)&&(b.m===2||b.m>2)&&!shops.length;
  R(g,0,0,w,h,base);const d1=tone(base,-.14),d2=tone(base,.12),dk=tone(base,-.35),li=tone(base,.35);
  if(smooth){for(let y=h-26;y<h;y+=6)R(g,0,y,w,1,d1);for(let i=0;i<w*h/90;i++)R(g,r()*w,r()*h,3,1,r()<.5?d1:d2)}else for(let y=1;y<h;y+=3)for(let x=(y%2)*2;x<w;x+=5){const q=r();if(q<.2)R(g,x,y,4,2,d1);else if(q<.3)R(g,x,y,4,2,d2)}
  R(g,w-1,0,1,h,d1);if(o.party){return[c,wins]}
  const school=cl==='W'&&w>90,church=cl==='M',big=w>76||cl==='D'||b.c==='C1',ch=fr||st?(b.y&&b.y<1935?8:4):3;
  const trim=fr||st?(smooth?tone(base,.3):pick(['#e8dcc8','#d8ccb8','#c8b8a0',tone(base,.4)],rng(b.bin+9)())):'#b8a898',frame=pick(['#f0e8d8','#302830','#484038','#e8e0d0','#2c4840'],rng(b.bin+2)());
  if(church&&(fr||st)){R(g,0,h-6,w,6,dk);const n=Math.max(1,Math.round(w/26));for(let i=0;i<n;i++){const x=(i+.5)*w/n-5|0,H=h*.5|0,y=h*.26|0;for(let k=0;k<5;k++)R(g,x+4-k,y-5+k,2+k*2,1,trim);R(g,x-1,y,12,H,trim);for(let j=0;j<H-2;j+=3)for(let u=0;u<9;u+=3)R(g,x+u,y+j,3,3,pick(['#3860a8','#a83048','#d8a838','#388060','#6848a0'],r()));wins.push([x,y,10,H-2,.2,0])}if(fr){const x=w/2-9|0;R(g,x-2,h-28,22,28,trim);R(g,x,h-25,18,25,'#a02830');R(g,x+8,h-25,2,25,'#601828');R(g,x+6,h-12,1,2,'#f0d070');R(g,x+11,h-12,1,2,'#f0d070')}R(g,0,0,w,4,trim);R(g,0,4,w,1,dk);return[c,wins]}
  const top=ch+4,gl=o.raise?Math.max(9,o.raise+2):shops.length?25:school?10:5,n=Math.max(1,Math.round((h-top-gl)/19)),fh=(h-top-gl)/n;
  if(school){R(g,0,h-12,w,12,'#c8b898');R(g,0,h-12,w,1,'#e8dcc0');for(let i=0;i<n;i++)for(let x=8;x<w-24;x+=34)for(let k=0;k<2;k++)pane(g,wins,x+k*13,top+i*fh+3|0,11,Math.min(14,fh-6)|0,r,{trim:'#e8e0d0',season});R(g,0,2,w,5,'#c8b898');R(g,0,7,w,1,dk);if(fr||st&&w>100){const x=w/2-15|0;R(g,x-3,h-34,36,34,'#d8c8a8');R(g,x,h-22,14,22,'#284878');R(g,x+16,h-22,14,22,'#284878');R(g,x+2,h-19,10,8,'#6890b0');R(g,x+18,h-19,10,8,'#6890b0');R(g,x-1,h-32,32,8,'#284030');txt(g,'P.S. 282',x+2,h-30,'#f8f0d8')}return[c,wins]}
  // cornice
  if(fr||st&&w>30){const cc=b.y&&b.y<1935?pick([tone(base,-.2),'#48403c','#385048','#d8ccb0','#704038'],rng(b.bin+4)()):trim;R(g,0,0,w,ch,cc);R(g,0,0,w,1,tone(cc,.45));R(g,0,1,w,1,tone(cc,.2));if(ch>5){for(let x=2;x<w-2;x+=6){R(g,x,3,3,4,tone(cc,-.3));R(g,x,3,1,3,tone(cc,.25))}R(g,0,ch,w,1,dk)}}else{R(g,0,0,w,2,'#b8b0a8');R(g,0,2,w,1,dk)}
  const cols=fr||st?Math.max(1,w>40||w<30?Math.round(w/(big?19:15.5)):2):Math.max(1,Math.round(w/(o.rear?20:26))),ww=fr?8:7,cw=w/cols;let dc=-1;
  if(fr&&!shops.length&&o.doors.length)dc=Math.min(cols-1,Math.floor(o.doors[0].x/cw));
  for(let i=0;i<n;i++)for(let k=0;k<cols;k++){const x=(k+.5)*cw-ww/2|0,y=top+i*fh+2|0,par=i===n-1&&o.raise;if(!fr&&!st&&r()<.12)continue;if(i===n-1&&k===dc)continue;const wh=Math.min(fh-5,par?15:12)|0;
    if(fr||st){if(b.y<1890&&b.y){R(g,x-2,y-3,ww+4,2,trim);R(g,x-2,y-1,1,2,trim);R(g,x+ww+1,y-1,1,2,trim);R(g,x-2,y-4,ww+4,1,tone(base,-.25))}else if(b.y<1905&&b.y&&i===0){for(let q=0;q<3;q++)R(g,x-1+q,y-2-q,ww+2-q*2,1,trim)}else R(g,x-1,y-3,ww+2,2,trim)}else R(g,x-1,y-2,ww+2,1,dk);
    pane(g,wins,x,y,ww,Math.max(5,wh),r,{trim:frame,sill:trim,rear:!fr&&!st,season})}
  if(o.raise){R(g,0,h-gl-1,w,1,li);for(let k=0;k<cols;k++)if(k!==dc){const x=(k+.5)*cw-4|0;pane(g,wins,x,h-gl+2,8,gl-5,r,{trim:'#403840',season:''});for(let i=0;i<8;i+=2)R(g,x+i,h-gl+2,1,gl-5,'#302838')}}
  if(o.rear&&b.u>3&&w>26)iron(g,3,Math.min(22,w-8),top+fh-1|0,h-gl-fh+4,fh|0,r());if((fr||st)&&(big||b.u>6)&&!smooth&&w>34&&b.y<1930)iron(g,(cols>2?cw*(cols>>1):0)+3|0,Math.min(30,cw*2-4)|0,top+fh-1|0,h-gl-2,fh|0,r());
  if(!fr&&!st){R(g,w-4,3,1,h-3,'#686068');if(r()<.4){R(g,w*.4,h-15,9,15,'#584848');R(g,w*.4+1,h-13,7,6,'#486078')}}
  if(shops.length){R(g,0,h-25,w,1,trim);for(const s of shops)shopfront(g,wins,s,Math.max(0,s.x-s.w/2|0),Math.min(w,s.w)|0,h,r,season)}
  if(fr)for(const d of shops.length?o.doors.slice(0,1):o.doors.slice(0,big?1:2)){const dw=d.w>1.2?11:9,x=Math.max(1,Math.min(w-dw-1,(dc>=0&&d===o.doors[0]?(dc+.5)*cw:d.x)-dw/2))|0,y=h-(o.raise||1)-21,D=pick(['#683828','#282830','#385848','#a03838','#305070','#d8b048','#583048'],d.s*.6180339%1);d.px=x+dw/2;R(g,x-2,y-3,dw+4,24,trim);R(g,x-3,y-5,dw+6,2,li);R(g,x-3,y-3,dw+6,1,dk);R(g,x,y,dw,21,D);R(g,x,y,dw,4,'#486888');R(g,x+1,y+1,dw-2,1,'#90b8c8');for(const q of dw>10?[1,6]:[2]){R(g,x+q,y+6,dw>10?4:5,6,tone(D,-.3));R(g,x+q,y+14,dw>10?4:5,5,tone(D,-.3))}R(g,x+dw-2,y+12,1,2,'#f8d868');wins.push([x+1,y+1,dw-2,3,.05,3]);if(season==='winter'&&d.s%3){R(g,x+dw/2-3,y+5,6,6,'#388048');R(g,x+dw/2-1,y+7,2,2,D);R(g,x+dw/2-1,y+10,2,1,'#e03838')}if(big&&!shops.length){R(g,x-5,y-9,dw+10,5,'#284838');R(g,x-5,y-5,dw+10,1,'#183028')}}
  for(const s of shops)if(/stonewall/i.test(s[6])){const x=s.x-s.w/2|0;R(g,x+3,h-14,s.w-14,6,'#d83048');R(g,x+4,h-13,s.w-16,4,'#f87898');['#e03838','#f08830','#f8d838','#48a048','#3868c8','#8048a8'].forEach((k,i)=>{for(const q of[2,s.w-10])R(g,x+q,h-44+i*3,9,3,k)})}
  return[c,wins]}
