// Run from the project root with node bake/lanecheck.mjs
import {readdirSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {loadingEdge,unpack} from '../site/flow.js';
import {bikeLanes} from '../site/cycle.js';

const lanes=bikeLanes(), road={kind:1,bike:2,lane:1,x:0,y:40,length:80,
  side:-4.5,points:[0,0,3,0,80,3],first:-1.5,lanes:2,w:3};
const paths=[road];
assert(lanes.refresh(paths,0,40));
assert(!lanes.refresh(paths,1,40));
assert.equal(loadingEdge(road),3);
assert.equal(loadingEdge({...road,lane:0,side:3}),3.38);
function walk(dx,dy,z=3,blocked=false){
  const offset=[0,0];
  lanes.sidewalk({x:-4.5,y:40,z},dx,dy,offset,()=>blocked);
  return offset;
}
assert(walk(0,1)[0]<-1.3 && walk(0,-1)[0]<-1.3);
assert.deepEqual(walk(1,0),[0,0]); // Crossings stay put.
assert.deepEqual(walk(0,1,8),[0,0]); // Another level.
assert.deepEqual(walk(0,1,3,true),[0,0]); // Wall.
assert(lanes.heading(-4.8,40,3,0)>0 && lanes.heading(-4.2,40,3,0)<0);
assert.equal(lanes.heading(-4.8,40,3,Math.PI),0);
assert.equal(lanes.heading(-4.8,40,8,0),0);
assert.equal(lanes.heading(-6,40,3,0),0);
let total=0, left=0;
for(const file of readdirSync('site/roads')){
  if(!file.endsWith('.bin'))continue;
  const data=unpack(JSON.parse(gunzipSync(readFileSync('site/roads/'+file))));
  for(const r of data.paths){
    if(!r.kind || !r.lanes)continue;
    assert(r.w>1,file+' motor lane too narrow');
    if(!r.lane)continue;
    ++total;
    if(r.side<0)++left;
    const last=r.first+(r.lanes-1)*r.w;
    assert(loadingEdge(r)>last && loadingEdge(r)<last+r.w,file+' pickup away from traffic');
  }
}
assert(left>0 && total>left);
console.log('Checked pickup positions on', total,'segments, including',left,'with a lane on the left.');
