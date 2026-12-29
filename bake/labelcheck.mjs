// Run from the project root after baking place labels and building names.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { mapMatches, mapPlaces } from '../site/mapplaces.js';
import { normalize } from '../site/search.js';

const data=JSON.parse(readFileSync('site/labels.json'));
const names=s=>s.toLowerCase().replace(/^the /,'').replace(/[^a-z0-9]/g,'');
const buildings=new Map(JSON.parse(gunzipSync(readFileSync('site/search/names.bin')))
  .map(([name,x,y,bin,h])=>[bin+"|"+names(name),[name,x,y,h]]));
const fetch=globalThis.fetch;
globalThis.fetch=async url=>{
  assert.match(url,/^labels\.json\?v=/);
  return {ok:true,json:async()=>data};
};
const places=await mapPlaces().finally(()=>{ globalThis.fetch=fetch; });
const match=(query,preferred=[])=>mapMatches(normalize(query),{x:24131,y:21506},preferred);
let linked=0;
for (const p of places) {
  if (p.k==='h') assert.match(p.meta,/ · (Manhattan|Brooklyn|Queens|Bronx|The Bronx|Staten Island)$/,p.name);
  if (!p.bin) continue;
  const [name,x,y,h]=buildings.get(p.bin+"|"+names(p.name));
  assert.equal(names(name),names(p.name));
  assert.deepEqual(p.coordsXY,{x,y});
  assert.equal(p.h,h);
  assert.ok(Math.hypot(p.x-x,p.y-y)<150,p.name);
  linked++;
}
for (const [query,name] of [
  ['bed stuy','Bedford-Stuyvesant'],['Fort Greene','Fort Greene'],['LIC','Long Island City'],
  ['59th street bridge','Queensboro Bridge'],['Triborough Bridge','RFK Bridge']
]) assert.equal((await match(query))[0].name,name);
for (const borough of ['Manhattan','Queens'])
  assert.equal((await match('Murray Hill '+borough))[0].meta,'Neighborhood · '+borough);
assert.equal((await match('Empire State Building'))[0].bin,1015862);
assert.equal((await match('Barclays Center'))[0].bin,3398156);
assert.equal((await match('Hudson River')).filter(p=>p.name==='Hudson River').length,1);
assert.ok(!(await match('central park',[{name:'Central Park'}])).some(p=>p.name==='Central Park'));
console.log(places.length,'label locations,',linked,'building links. Place search checks passed.');
