// node bake/streetcheck.mjs — no city files, browser or network required.
import assert from 'node:assert/strict';
import { treeBatch } from '../site/trees.js';
import { windowUnits } from '../site/fronts.js';

// Walk past the same trees in both directions. A draw's instance number
// changes whenever a neighbour crosses a detail threshold.
for (const small of [false,true]) {
  const p=[], q=[], species=[], draws=[];
  for (let i=0;i<40;i++) {
    p.push(i*10,0,0,12);
    q.push(30,i%3,i+1,0);
    species.push(i+5);
  }
  const make=(kind,base,attrs)=>{
    const mesh={kind,set:{uPickTile:3333},geometry:{attributes:attrs}};
    draws.push(mesh);
    return mesh;
  };
  const see=treeBatch({p,q,species},make,{},small);
  const seen=new Set();
  for(const x of [0,45,100,400,850,1800,30,0]) {
    see(x,1,2,x,1);
    for(const mesh of draws) {
      if (!mesh.visible || mesh.set.uPickTile<16384) continue;
      const slot=mesh.set.uPickTile>>14;
      seen.add(slot);
      assert.equal(mesh.set.uPickTile%16384,3333);
      for(let i=0;i<mesh.geometry.instanceCount;i++) {
        const row=mesh.geometry.attributes.aA.array[i*4]/10;
        const tree=see.lookup(slot,i);
        assert.equal(tree.species,species[row]);
        assert.equal(tree.diameter,row+1);
        assert.equal(tree.source,row%3);
      }
    }
  }
  assert.equal(seen.size,3);
}

// Generate a row of 6 m residential fronts as worker.js packs them.
function street(use,year) {
  const P=[], W=[], N=[], data=[], bin=[];
  for(let i=0;i<30;i++) {
    const x=i*300;
    P.push(x,0,-32768,i,x+300,0,-32768,i,x+300,0,-31568,i,x,0,-31568,i);
    W.push(0,120,120,120,120,120,0,120);
    for(let k=0;k<4;k++) N.push(0,-127,0,1);
    data.push(0,year,1,0,0,4,12,use*16); bin.push(3000000+i);
  }
  const attributes={aPos:{array:P},aNrm:{array:N},aWal:{array:W}};
  return {b:{geometry:{attributes}},tab:{image:{data}},info:{bin}};
}
assert.equal(windowUnits(street(3,1910),false).length,0);
assert.equal(windowUnits(street(2,2020),false).length,0);
for(const small of [true,false]) {
  const [units,boxes]=windowUnits(street(2,1910),small);
  assert.ok(units && boxes);
  assert.equal(boxes.nearby(90,-4,1,14),false);
  const occupied=new Set();
  for(const batch of [units,boxes]) {
    assert.equal(batch.nearby(90,-4,1,175),true);
    const A=batch.attributes.aA.array;
    for(let i=0;i<batch.instanceCount*4;i+=4) {
      assert.equal(A[i]%2,1); // centres of the three window bays
      assert.ok(A[i+2]>3 && A[i+2]<12);
      const key=[A[i],A[i+2]].join();
      assert.ok(!occupied.has(key));
      occupied.add(key);
    }
    assert.equal(batch.nearby(600,-4,1,175),false);
    assert.equal(batch.nearby(90,-4,1,175),true);
  }
  assert.equal(boxes.nearby(90,-4,1,310),false);
}
console.log('Tree identity, window placement, seasonal visibility and distance checks passed.');
