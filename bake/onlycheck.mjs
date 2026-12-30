// Check Show only after rebuilding the city, before publishing a new index.
// node bake/onlycheck.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const read = path => readFileSync('site/'+path);
function header(data) {
  const pos = 4+data.readUInt32LE(0);
  return [JSON.parse(data.toString('utf8',4,pos)),data.subarray(pos)];
}
const [keys, raw] = header(gunzipSync(read('only.bin')));
const man = JSON.parse(read('manifest.json'));
// worker.js can apply a table only if it covers the entire tile in order.
// A monument appended to a tile must have a row even when the value is 0.
const tables=['facade','mixed'].map(name=>{
  const [index,bytes]=header(gunzipSync(read(name+'.bin')));
  let end=0;
  for(const [key,[offset,count]] of Object.entries(index)){
    assert.equal(offset,end,name+' offset at '+key);
    end+=count;
  }
  assert.equal(end,bytes.length,name+' length');
  return {name,index};
});
const tags = new Uint16Array(raw.buffer,raw.byteOffset,keys.size);
assert.equal(raw.length,keys.size*2+4096**2);
const places = new Map();
for (const [,kind,,,,bin] of JSON.parse(gunzipSync(read('search/places.bin')))) {
  const bit = {s:1,l:2,h:4,w:8192}[kind];
  if (bit && bin%1000000) places.set(bin,(places.get(bin)||0)|bit);
}
let start=0, empire=false;
function verify(key,count) {
  if (!count) return;
  assert.equal(keys[key],start,'Stale index at '+key);
  start+=count;
}
for (const key of man.tiles) {
  const [{s},body] = header(gunzipSync(read('t/'+key+'.bin')));
  if (!s.bin) continue;
  const [base,n]=s.bin;
  verify(key,n);
  for(const {name,index} of tables){
    if(name==='mixed'&&!index[key])continue; // tiles without any stores are omitted
    assert.equal(index[key]?.[1],n,name+' building count at '+key);
  }
  for (let i=0;i<n;i++) {
    const bin=body.readUInt32LE(base+4*i), value=tags[keys[key]+i];
    assert.equal(value&8199,body[s.fc[0]+i]===1 ? 0 : places.get(bin)||0);
    if (value&16) assert.ok(value&8);
    if (bin===1015862) { assert.equal(value>>5&255,102); empire=true; }
    if (bin===3428738) assert.equal(value>>5&255,0);
  }
}
assert(empire);
assert.equal(start,keys.nearEnd);
const far=read('city0.bin');
for(const [x,y,at,n,small] of man.blocks) {
  const k=x+'_'+y;
  const [{s}]=header(gunzipSync(far.subarray(at,at+n)));
  if(s.nr) verify(k,s.nr[1]);
  if(s.bx) verify(k+':0',s.bx[1]/2);
  if(small) verify(k+':1',header(gunzipSync(read('far/'+k+'.bin')))[0].s.bx[1]/2);
}
assert.equal(start,keys.size);
for(const group of [1,2,4,32,8192,16384]) {
  const hits=tag=>group===32 ? (tag>>5&255)>30 : !!(tag&group);
  const count=tags.subarray(0,keys.nearEnd).filter(hits).length;
  // The far view keeps a few footprints that the close view drops or merges
  const away=tags.subarray(keys.nearEnd).filter(hits).length;
  if(group===16384) { assert(count>20000 && Math.abs(away-count)<count*.01,away+' '+count); continue; }
  assert.equal(away,count);
  assert.equal(keys.dots.filter(row=>hits(row[2])).length,count);
}
// The largest cemetery, Green-Wood, should be marked on the ground; Central Park should not
const cell=(x,y)=>raw[keys.size*2+Math.floor(y*4096/48000)*4096+Math.floor(x*4096/48000)];
assert(keys.cems.length>150 && keys.cems.slice(0,20).every(c=>cell(c[0],c[1])&4));
assert(keys.hist.length>150 && keys.hist.every(h=>cell(h[0],h[1])&8 || h[4]<3));
console.log('Show only verified',start,'building records and',keys.dots.length,'map markers.');
