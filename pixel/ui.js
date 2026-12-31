// The building card points back into the original projected city grid.
const cap1=s=>s[0].toUpperCase()+s.slice(1);
function city(x,y){
  const [a,b]=D.grid,u=x-WW/2-(D.offset||0),v=y-HH/2;
  return [a+u*Math.cos(ANG)-v*Math.sin(ANG),b+u*Math.sin(ANG)+v*Math.cos(ANG)].map(n=>+n.toFixed(1))
}
const bearing=()=>Math.round(720-D.ang-90*st.view)%360;
function mapPoint(u,v,[d,az=bearing(),t=36]){
  const [x,y]=city(u,v);
  return {c0:[u,v],guide:{x,y,d,az,t},point:true}
}
function in3D(b){
  const day=st.day||[114,195,290,20][SEAS.indexOf(st.season)];
  const wet=st.wet?(snowing()?'n':'')+(st.intensity<.42?'i':st.intensity>.8?'m':snowing()?'':'r'):'';
  const ride=b.bin===3347224||b.bin===3326898;
  const angle=ride?(b.bin===3347224?354:90):bearing();
  if(b.guide){
    const v=b.guide,scale=Math.max(1,Math.min(1.85,innerHeight/innerWidth));
    return home+'#'+[v.x,v.y,Math.round(v.d*(b.point?Math.min(scale,1.24):scale)),v.az,v.t,0,day,st.min|0,'f'+wet,st.year,b.point?+!!st.run:1].join(',')
  }
  const [x,y]=city(...b.c0),d=Math.max(165,Math.round(3.9*(b.H||b.h)));
  return home+'#'+[x,y,d,angle,ride?22:39,0,day,st.min|0,'f'+wet,st.year,ride?1:0,...(ride?[]:[b.bin,x,y])].join(',')
}
// Frame the elevated train and the person below it at the same time.
function lookUp(){
  if(st.top)return 0;
  if(seaside)return seaside.look();
  let offset=14;
  if(el&&!(st.view%2))offset+=Math.max(0,39-Math.abs(me.y-el.y)*.85);
  const look={flatiron:[216,172,2,120],stgeorge:[217,140,3,110],times:[186,346,0,130],harlem:[179,158,0,40],washsq:[198,170,0,92],wall:[250,184,0,60],dumbo:[202,118,0,164],stadium:[316,402,2,218]}[D.id];
  if(look&&st.view===look[2])offset+=Math.max(0,look[3]-1.6*Math.hypot(me.x-look[0],me.y-look[1]));
  if(D.id==='midtown'&&st.view===0)offset+=Math.max(0,51-Math.hypot(me.x-100,me.y-150));
  return Math.min(offset,VH*(look?.3:.18))
}
function followPoint(){
  let [x,y]=T(me.x,me.y);
  // Frame the skaters and the player together, easing back as you walk away.
  if(D.id==='rock'&&!st.top&&!st.view)x-=Math.min(96,VW*.28)*Math.max(0,1-Math.hypot(me.x-211,me.y-179)/25);
  return [x,y-lookUp()]
}
function center(){[st.cx,st.cy]=followPoint()}
function locate(){st.follow=1;center();me.mark=st.t+3;say('')}
function redo(all){
  SY=st.top?8:TILT;[SW,SHH]=size();ground=null;
  if(st.top)assembleTop();else{HI=[];LOW=[];OVER=[];HM=Sc=null;assemble()}
  if(all)center();ui()
}
function badge(name){
  const g=$('#'+name+' canvas').getContext('2d'),w=name==='weather';
  g.clearRect(0,0,12,12);
  if(w&&!st.wet){
    R(g,3,3,6,6,'#ffa433');R(g,4,4,4,4,'#ffde65');
    for(const x of [1,5,9])for(const y of [1,5,9])if(x!==5||y!==5)R(g,x,y,2,2,'#ffdf76')
  }else if(!w&&st.season==='winter'){
    for(let i=1;i<11;i++){R(g,i,5,1,2,'#b2eafa');R(g,5,i,2,1,'#b2eafa');if(i>1&&i<10){R(g,i,i,1,1,'white');R(g,i,11-i,1,1,'white')}}
  }else if(w){
    R(g,1,4,10,3,'#9baecf');R(g,3,2,5,4,'#fff4ef');R(g,7,3,3,3,'#dae4ff');
    for(let x=2;x<11;x+=4){R(g,x,8,1,2,'#95cfff');R(g,x-1,10,snowing()?3:1,1,snowing()?'white':'#95cfff')}
  }else if(st.season==='spring'){
    R(g,5,5,2,7,'#72bc51');R(g,1,8,4,2,'#94d05b');R(g,7,7,4,2,'#50ac54');
    R(g,2,2,8,4,'#f385ad');R(g,4,0,4,8,'#ffb4c8');R(g,4,3,4,2,'#ffdc55')
  }else{
    const fall=st.season==='fall';
    R(g,5,7,2,5,'#d89a6a');R(g,1,4,10,4,fall?'#d3532c':'#34975b');R(g,3,2,6,7,fall?'#ef802c':'#5fbb4b');R(g,4,1,4,4,fall?'#ffce56':'#c1da55')
  }
}
function ui(){
  const w=st.wet?(snowing()?'Snowing':'Raining'):'Clear';
  for(const [k,v] of [['weather',w],['season',cap1(st.season)]]){
    const b=$('#'+k);
    b.querySelector('span').textContent=v;
    b.title=v+' · Change '+k;b.setAttribute('aria-label',b.title);badge(k)
  }
  $('#top').textContent=st.top?'Street':'Overhead';
  const b=$('#play');b.classList.toggle('paused',!st.run);
  b.title=st.run?'Pause clock':'Run clock';b.setAttribute('aria-label',b.title);
  $('#out').disabled=st.zoom<=1;$('#in').disabled=st.zoom>=6
}
let lastMinute=-1;
function clock(){
  const m=Math.floor(st.min/10)*10,h=m/60|0;
  if(lastMinute===m)return;
  lastMinute=m;
  const s=(h%12||12)+':'+String(m%60).padStart(2,'0')+' '+(h<12?'a.m.':'p.m.');
  $('#time').textContent=s;$('#hour').value=m;$('#hour').setAttribute('aria-valuetext',s)
}
function zoom(d,manual=true){
  const z=Math.max(1,Math.min(6,st.zoom+d));
  if(z!==st.zoom){if(manual)st.zoomChosen=true;st.zoom=z;fitView();ui()}
}
function changeView(top){
  const point=TI(st.ox+VW/2,st.oy+VH/2);
  if(top){
    st.top=st.top?0:1;
    if(st.top){st.streetZoom=st.zoom;zoom(-1,false)}
    else zoom(st.zoom===1&&st.streetZoom===1?0:1,false);
  }else st.view=(st.view+1)%4;
  redo(st.follow);
  if(!st.follow)[st.cx,st.cy]=T(...point);
  say('')
}
let hintTimer;
function say(a,b='',building=null,tip=false){
  clearTimeout(hintTimer);
  $('#card').hidden=!a;$('#card').classList.toggle('tip',tip);
  $('#card b').textContent=a;$('#card span').textContent=b;
  $('#model').hidden=!building?.bin&&!building?.guide;
  if(building?.bin||building?.guide){
    $('#model').textContent=building.point?'See this spot in 3D':'See in 3D';
    $('#model').href=in3D(building);
    $('#model').onclick=()=>{$('#model').href=in3D(building)};
  }else $('#model').onclick=null;
  if(tip)hintTimer=setTimeout(()=>{if(ME===RUN)say('')},6200)
}
function quiet(on){
  document.body.classList.toggle('quiet',on);measureBars();say('');
  (on?$('#show'):$('#hide')).focus({preventScroll:true})
}
$('#hide').onclick=()=>quiet(true);$('#show').onclick=()=>quiet(false);
$('#dismiss').onclick=()=>say('');$('#locate').onclick=locate;
$('#season').onclick=()=>{st.day=0;st.precip=null;st.season=SEAS[(SEAS.indexOf(st.season)+1)%4];redo()};
$('#weather').onclick=()=>{st.wet=+!st.wet;ui()};
$('#turn').onclick=()=>changeView(false);$('#top').onclick=()=>changeView(true);
$('#in').onclick=()=>zoom(1);$('#out').onclick=()=>zoom(-1);
$('#play').onclick=()=>{st.run^=1;ui()};
$('#hour').oninput=e=>{st.min=+e.target.value;clock()};
const KEYS={ArrowLeft:'l',ArrowRight:'r',ArrowUp:'u',ArrowDown:'d',a:'l',d:'r',w:'u',s:'d',Shift:'run'};
const key=e=>e.key.length===1?e.key.toLowerCase():e.key;
addEventListener('keydown',e=>{
  if(!$('#load').hidden||$('#facts').open||e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='SELECT')return;
  const n=key(e),k=KEYS[n];
  if(e.target.type==='range'&&n.startsWith('Arrow'))return;
  if(k){me.key[k]=1;e.preventDefault();return}
  if(e.repeat)return;
  if(n==='Escape'){cancelWalk();say('');if(document.body.classList.contains('quiet'))quiet(false)}
  if(n==='h')quiet(!document.body.classList.contains('quiet'));
  if(n==='c')locate();
  if(n==='v'||n==='t')changeView(n==='v');
  if(n==='+'||n==='-')zoom(n==='+'?1:-1)
},SIG);
addEventListener('keyup',e=>{const k=KEYS[key(e)];if(k)me.key[k]=0},SIG);
addEventListener('blur',()=>me.key={},SIG);
let drag=null,pts=new Map(),pin=0;
function pan(x,y){
  cancelWalk();st.follow=0;
  st.cx=SW>VW?Math.max(VW/2,Math.min(SW-VW/2,x)):SW/2;
  st.cy=SHH>VH?Math.max(VH/2,Math.min(SHH-VH/2,y)):SHH/2;
  if($('#card').classList.contains('tip'))say('')
}
view.onpointerdown=e=>{
  view.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pts.size===2){const[a,b]=[...pts.values()];pin=Math.hypot(a[0]-b[0],a[1]-b[1]);drag=null}
  else drag={x:e.clientX,y:e.clientY,cx:st.ox+VW/2,cy:st.oy+VH/2,m:0}
};
view.onpointermove=e=>{
  if(!pts.has(e.pointerId))return;
  pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pts.size===2&&pin){
    const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(d>pin*1.35||d<pin/1.35){zoom(d>pin?1:-1);pin=d}
    return
  }
  if(!drag)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)>7)drag.m=1;
  if(drag.m)pan(drag.cx-dx/st.zoom,drag.cy-dy/st.zoom)
};
view.onpointercancel=e=>{pts.delete(e.pointerId);drag=null};
view.onpointerup=e=>{
  pts.delete(e.pointerId);const q=drag;drag=null;
  if(!q||q.m)return;
  tap(st.ox+e.clientX/st.zoom,st.oy+e.clientY/st.zoom)
};
view.addEventListener('wheel',e=>{
  e.preventDefault();
  if(e.ctrlKey){if(Math.abs(e.deltaY)>3)zoom(e.deltaY<0?1:-1);return}
  pan(st.cx+e.deltaX/st.zoom,st.cy+e.deltaY/st.zoom)
},{passive:false,...SIG});
let last=0,cl=0,ft=[];
function frame(t){
  if(RUN!==ME)return;
  const dt=last?Math.min(.05,(t-last)/1000):0;
  last=t;const a=performance.now();
  step(dt);st.top?drawTop():draw();
  ft.push(performance.now()-a);if(ft.length>90)ft.shift();
  if(t-cl>200){cl=t;clock()}
  requestAnimationFrame(frame)
}
function switchPlace(key){
  if(!Object.hasOwn(PLACES,key)||!$('#load').hidden||key===D.id)return;
  KEEP={year:st.year,day:st.day,season:st.season,wet:st.wet,precip:st.precip,intensity:st.intensity,min:st.min,run:st.run,top:st.top};
  const params=new URLSearchParams({place:key,season:st.season,hour:(st.min/60).toFixed(3)});
  if(st.zoomChosen){
    Object.assign(KEEP,{zoom:st.zoom,zoomChosen:true,streetZoom:st.streetZoom});
    params.set('zoom',st.zoom)
  }
  if(st.wet){params.set('wet','1');params.set('strength',st.intensity);params.set('precip',snowing()?'snow':'rain')}
  if(st.day)params.set('day',st.day);
  params.set('year',st.year);
  if(!st.run)params.set('stop','1');if(st.top)params.set('top','1');
  visit(key,params)
}
const crest=$('#crest').getContext('2d');
for(const [x,w,h] of [[0,4,5],[5,4,9],[10,5,12],[16,3,6],[20,3,8]]){
  R(crest,x,15-h,w,h,'#90acf0');
  for(let y=16-h;y<15;y+=3)R(crest,x+1,y,1,1,'#ffcf60')
}
R(crest,12,0,1,4,'#fff2cb');R(crest,11,2,3,1,'#fff2cb');
addEventListener('resize',fitView,SIG);
const z=innerWidth<700?2:innerWidth>1800?4:3;
// Fit each neighborhood's opening shot until the visitor chooses a zoom level.
const wide=['midtown','village','times','flatiron','stgeorge','washsq','rock','dumbo'].includes(D.id)||el;
const street=['stadium','dumbo'].includes(D.id)||D.id==='washsq'&&innerHeight<740?1:wide?Math.min(2,z):z;
st.zoomChosen=!!KEEP.zoomChosen||Q.has('zoom');
st.zoom=Math.round(num('zoom',1,6,KEEP.zoom||Math.max(1,street-(st.top?1:0))));
if(st.top&&!st.streetZoom)st.streetZoom=street;
// Wait until all the hand-drawn landmarks have updated the walking mask.
function startHere(){
  if(Q.has('at')){
    const [x,y]=Q.get('at').split(',').map(Number);
    if(Number.isFinite(x+y)&&free(x,y)){me.x=x;me.y=y;return true}
  }
  if(!Q.has('city')||seaside)return false;
  const [a,b]=Q.get('city').split(',').map(Number),dx=a-D.grid[0],dy=b-D.grid[1];
  const x=WW/2+(D.offset||0)+dx*Math.cos(ANG)+dy*Math.sin(ANG),y=HH/2+dy*Math.cos(ANG)-dx*Math.sin(ANG);
  if(!Number.isFinite(x+y)||x<2||y<2||x>WW-2||y>HH-2)return false;
  // Prefer the closest sidewalk to a traffic lane or an enclosed yard.
  let best=12,point;
  for(let j=-24;j<=24;j++)for(let i=-24;i<=24;i++){
    const u=x+i/2,v=y+j/2,k=gnd(u,v);
    const d=Math.hypot(i,j)/2+(k===1?9:k===0?4:0);
    if(d<best&&k!==7&&free(u,v)){best=d;point=[u,v]}
  }
  if(!point||!route(...point))return false;
  cancelWalk();[me.x,me.y]=point;
  return true
}
const positioned=startHere();
$('#pier').hidden=!seaside;
if(seaside){
  const picker=$('#rides');
  picker.length=1;
  for(const [label,entries] of [['Coasters and flume',seaside.guide.filter(r=>r.ride.pts)],['Midway',seaside.guide.filter(r=>!r.ride.pts)]]){
    const group=document.createElement('optgroup');group.label=label;
    entries.sort((a,b)=>a.name.localeCompare(b.name));
    for(const r of entries)group.append(new Option(r.name,r.id));
    picker.append(group)
  }
  picker.addEventListener('change',()=>{if(picker.value)seaside.jump(picker.value);picker.selectedIndex=0;picker.blur()},SIG);
  if(!positioned)seaside.jump(Q.get('spot')||'wheel',true);
  for(const b of document.querySelectorAll('#pier button'))b.addEventListener('click',()=>seaside.jump(b.dataset.spot),SIG)
}
fitView();
const a=performance.now();redo(1);
window.__p={builds:()=>builds,inside,isSchool,LIGHTS,lanes,st,me,cars,folk,ft,D,T,items:()=>items,ms:()=>performance.now()-a,built:performance.now()-a,redo,zoom,tap,center,step,route,free,city};
const run=st.run;st.run=0;for(let i=0;i<60;i++)step(.05);st.run=run;
center();clock();$('#load').hidden=true;
$('#place').value=D.id;$('#place').onchange=e=>{e.target.blur();switchPlace(e.target.value)};
say('');seaside?.focusRide();
if(!seaside&&(!Q.has('stop')||Q.has('tip'))&&RUN===1){
  say(matchMedia('(pointer:coarse)').matches?'Tap to walk. Drag to look around.':'Walk with the arrow keys',
    'Drag to explore. Tap a building, tree or subway entrance for a closer look.',null,true)
}
requestAnimationFrame(frame);
