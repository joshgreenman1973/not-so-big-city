// node pixel/check.mjs. Check the production HTML and exercise the same
// collision mask and path finder as the browser without a DOM or network.
import { readFileSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';
import assert from 'node:assert/strict';
import {COASTERS, KARTS, rideGuide, course, smooth, motor} from '../site/midway.js';

const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const page=file('../site/16-bit/index.html');
const code=page.split('<script>')[1].split('</script>')[0];
new Script(code);
const index=JSON.parse(code.split('const PLACES=')[1].split(';\n')[0]);
const maps=Object.fromEntries(Object.keys(index).map(id=>[id,JSON.parse(file('../site/16-bit/'+id+'.json'))]));
const places=Object.fromEntries(Object.entries(JSON.parse(file('places.json'))).filter(([,p])=>!p.draft||process.env.DRAFTS));
assert.deepEqual(Object.keys(maps),Object.keys(places));
const section=(a,b)=>{
  const i=code.indexOf(a),j=code.indexOf(b,i);
  assert(i>=0&&j>i);
  return code.slice(i,j)
};
for(const f of ['art','tower','local','marks','walk','ui','details','top','coney','midway'])assert(code.includes(file(f+'.js')),f+' needs repacking');
const engine=[
  section('const span=','const fillP='),
  section('const GCT=','const wallOf='),
  section('const D=HOOD,TILT=','const st='),
  section('const SOLID=','const near='),
  section('const DX=','for(const s of D.shops)'),
  section('const DIRW=','function crowd()'),
  'const me={x:D.start[0],y:D.start[1],key:{},f:0,told:1},st={view:0};',
  'const T=(x,y)=>[x*8,(HH-y)*SY], TI=(x,y)=>[x/8,HH-y/SY];',
  file('walk.js'),
  '({free,me,route,walk,solid})'
].join('\n');
assert.equal(new Set(rideGuide.map(r=>r.id)).size,rideGuide.length);
assert(code.includes(file('../site/midway.js').replaceAll('export ','')));
const coney=maps.coney;
for(const r of [...COASTERS,...KARTS.map(pts=>({pts}))]){
  const s=r.v?course(r,1.1):smooth(r.pts);
  const [a,b]=coney.grid,angle=coney.ang*Math.PI/180;
  s.p=s.p.map(([x,y,z])=>[
    coney.W/2+coney.offset+Math.cos(angle)*(x-a)+Math.sin(angle)*(y-b),
    coney.H/2+Math.cos(angle)*(y-b)-Math.sin(angle)*(x-a),z]);
  for(let i=0;i<s.p.length;i++){
    const v=s.d[i],p=s.at(v);
    assert(Math.hypot(...p.map((u,j)=>u-s.p[i][j]))<.001,'vehicle left local track');
    assert(p[0]>=0&&p[0]<=coney.W&&p[1]>=0&&p[1]<=coney.H,'track outside map');
  }
  if(r.v){
    assert.equal(s.lead(0,0,false),s.lead(60,0,false));
    assert(s.lead(1,0,true)>0);
    for(let i=1;i<=1200;i++){
      const v=s.lead(i/10,0,true),p=s.lead((i-1)/10,0,true);
      assert((v-p+s.len)%s.len<3,'implausible speed or discontinuity');
    }
  }
}
assert(Math.abs(motor(3600.1)-motor(3600))<.09);
let count=0;
for(const [id,d] of Object.entries(maps)){
  const source=JSON.parse(file(id+'.json'));
  for(const key of Object.keys(source))if(!(id==='dumbo'&&key==='ground'))assert.deepEqual(d[key],source[key],id+' / '+key);
  for(const key of Object.keys(places[id]))assert.deepEqual(d[key],places[id][key]);
  assert.equal(d.ground.reduce((a,n,i)=>i%2?a+n:a,0),d.W*d.H*d.RES**2);
  if(d.elevated)assert(d.station[3]>d.station[4]&&d.entr.some(e=>e[4]===d.station[0]));
  const {free,me,route,walk,solid}=runInNewContext(engine,{HOOD:d});
  assert(free(...d.start),id+' starts in a wall');
  assert(!route(-10,-10));
  for(const [x,y] of d.corners.filter(q=>free(...q)).slice(0,7)){
    [me.x,me.y]=d.start;
    assert(route(x,y),id+' has an unreachable corner');
    for(let i=0;i<4000&&me.go;i++){
      walk(.05);
      assert(!solid(me.x,me.y),id+' walked through a wall');
    }
    assert(Math.hypot(me.x-x,me.y-y)<.1,id+' missed a corner');
    count++;
  }
}
console.log('Verified',Object.keys(maps).length,'packed neighborhoods and',count,'walks.');
