// Verify the generated details against the data used by the viewer.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { businessKey, businessName } from '../site/search.js';
const read = path => JSON.parse(gunzipSync(readFileSync('site/'+path)));
const meta = JSON.parse(readFileSync('site/curbs/index.json'));
const totals = {b:0,p:0,s:0,c:0}, poles = new Set();
for (const file of readdirSync('site/roads').filter(f=>f.endsWith('.bin'))) {
  const {stops=[]}=read('roads/'+file);
  for(let i=0;i<stops.length;i+=4) poles.add(stops.slice(i,i+4).join());
}
for(const key of meta.tiles) {
  const data=read('curbs/'+key+'.bin');
  for(const [kind,rows] of Object.entries(data)){
    totals[kind]+=rows.length;
    for(const r of rows) {
      assert.equal(Math.floor(r[0]/10000)+'_'+Math.floor(r[1]/10000),key);
      assert(r.slice(0,4).every(Number.isInteger));
      if(kind==='b') {
        assert(poles.has(r.slice(0,4).join()),'Route sign missing its pole');
        assert(r[4] && r[5].length && r[5].every(s=>typeof s==='string' && s.length));
        assert(r[6].length===r[5].length && r[6].every(s=>typeof s==='string' && s.length && !/ via /i.test(s)));
      } else if(kind==='p'){
        assert(r[4].length && r[4].every(s=>/^(NO (PARKING|STANDING|STOPPING)|\d+ HMP)/.test(s)));
      } else if(kind==='s'){
        assert(r[4] && r[6] && r[4]!==r[6] && Number.isInteger(r[5]) && (r.length===7 || r[7].includes('Historic District')));
      } else {
        assert(r.every(Number.isInteger) && [0,1].includes(r[6]));
        const length=Math.hypot(r[3]-r[0],r[4]-r[1]);
        assert(length>25 && length<=440);
      }
    }
  }
}
assert.deepEqual(totals,meta.counts);
const destinations=new Set();
for(let i=0;i<96;i++){
  for(const [name,bin,x,y,a,w,h] of read('storesearch/'+i+'.bin')) {
    assert(businessName(name).split(' ').some(word=>word.length>=3 && businessKey(word)===i));
    assert([bin,x,y,a,w,h].every(Number.isFinite) && w>0 && h>0);
    destinations.add([bin,x,y].join());
  }
}
assert(destinations.size>0);
console.log(totals,destinations.size,'searchable storefront locations');
