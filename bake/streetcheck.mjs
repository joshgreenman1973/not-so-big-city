// node bake/streetcheck.mjs — no city files, browser or network required.
import assert from 'node:assert/strict';
import { treeBatch } from '../site/trees.js';
import { facadeTable, towerGroups, windowUnits } from '../site/fronts.js';

// Keep estimated colors, short buildings, older windows and roofs on the
// ordinary renderer. Changing programs must never drop or reverse a face.
{
  const tab=new Float32Array(8*5);
  [108,48,108,108,168].forEach((m,i)=>tab.set([0,i===2?1975:2020,m,0,0,10,i===3?24:55,0],8*i));
  assert.equal(facadeTable(tab,{gr:[0,0,0,0,0],bin:[1,2,3,4,5]}),true);
  assert.deepEqual([0,1,2,3,4].map(i=>tab[8*i+7]>>19),[10,0,0,0,10]);
  const idx=Uint16Array.from({length:15},(_,i)=>i);
  const pos=new Int16Array(60), nrm=new Int8Array(60), wal=new Uint16Array(30);
  for(let i=0;i<15;i++){
    const j=Math.floor(i/3);
    pos[4*i+3]=j;
    nrm[4*i+3]=j===2 || j===3 ? 4 : 1;
    wal[2*i]=j===2 ? 60 : j===3 ? 58 : 0;
    nrm[4*i+2]=j===4 ? 127 : 0;
  }
  const split=towerGroups({pos,nrm,wal,idx,tab});
  assert.equal(split,9);
  const faces=a=>Array.from({length:a.length/3},(_,i)=>a.slice(3*i,3*i+3).join()).sort();
  assert.deepEqual(faces(idx.slice(0,split)),['12,13,14','3,4,5','9,10,11']);
  assert.deepEqual(faces(idx.slice(split)),['0,1,2','6,7,8']);
}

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

// A 12 m mesh with a 2 m foundation has four 2.5 m stories. Every
// hanging fixture should now meet the sill of its corresponding floor.
const hill=street(2,1910), table=hill.tab.image.data;
facadeTable(table,{bin:hill.info.bin,gr:hill.info.bin.map(()=>40)});
assert.equal(table[7]&255,32);
for(const batch of windowUnits(hill,false)){
  assert.ok(batch.nearby(90,-4,1,175));
  const pos=batch.attributes.aA.array;
  for(let i=0;i<batch.instanceCount;i++){
    const floor=(pos[i*4+2]-2-.015)/2.5-.27;
    assert.ok(Math.abs(floor-Math.round(floor))<.001 && floor>.99 && floor<3.01);
  }
}
console.log('Foundation offset and sill heights verified.');

// A facade code can share the existing float texel without changing
// building uses, the mixed-use bit or the grade.
const codes=new Float32Array(5*8);
for(let i=0;i<5;i++){ codes[i*8+6]=130; codes[i*8+7]=235; }
facadeTable(codes,{gr:[7,119,2047,2080,0],bin:[1082908,4536844,2114490,1015862,1]});
for(let i=0;i<5;i++){
  const packed=codes[i*8+7];
  assert.equal(packed&255,235);
  assert.equal(packed>>8&2047,[7,119,2047,2047,0][i]);
  assert.equal(packed>>19,(i+1)%5);
}
console.log('Venue and tower facade codes verified.');
