// Verify the show and the water lights without a GPU.
import assert from 'node:assert/strict';
import {fireworks} from '../site/fireworks.js';
import {seaUniforms} from '../site/sea.js';
const U=seaUniforms(),cam={position:{x:0,y:0}};
let shells;
const R={domElement:{height:800},render(scene){
  const g=scene.children[0].geometry;
  const values=name=>{
    const a=g.attributes[name];
    assert(g.instanceCount<=a.count);
    return a.array.slice(0,g.instanceCount*a.itemSize);
  };
  shells=[values('spot'),values('shell'),values('tint')];
}};
const fx=fireworks({U,cam,R,ground:()=>0});
function frame(min){
  fx.prepare(6,4,min,true);
  assert(fx.on && fx.shells>0);
  fx.draw(null,null);
  const lights=U.uFirelight.value.slice(0,U.uBursts.value).map(v=>v.toArray());
  return {lights,shells};
}
const a=frame(1309.05);
assert.equal(a.lights.length,7);
assert.notDeepEqual(a,frame(1309.5));
assert.deepEqual(a,frame(1309.05));
const before=frame(1308.99999),after=frame(1309);
assert.deepEqual(before.shells[0].slice(0,4),after.shells[0].slice(0,4));
assert(Math.abs(before.shells[1][0]-after.shells[1][0])<.001);
for(const args of [[6,4,1310,true],[6,4,1284,true],[6,4,1309,false],[0,1,20,true]]){
  fx.prepare(...args);
  assert(!fx.on && !fx.shells && !U.uBursts.value);
}
fx.prepare(0,1,19.08,true);
assert(fx.on && U.uBursts.value===3);
cam.position.x=20000;
fx.prepare(6,4,1309.05,true);
assert(!fx.on && !fx.shells && !U.uBursts.value);
console.log('Passed finale transition, replay, lighting, both show schedules and distance cutoff.');
