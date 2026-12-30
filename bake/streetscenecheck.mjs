// Run with node bake/streetscenecheck.mjs. Uses the same asset as the viewer.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Scene } from '../site/vendor/three.module.min.js';
import { statues } from '../site/statues.js';
import { sweepers } from '../site/sweepers.js';

const scene = new Scene(), poke = () => {};
const layer = statues({scene, poke});
let requests = 0;
globalThis.fetch = async () => new Response(readFileSync('site/statues.json'), {status: ++requests === 1 ? 503 : 200});
await assert.rejects(layer.load());
const [list, search] = await Promise.all([layer.load(), layer.load()]);
assert.equal(list, search);
assert.equal(await layer.load(), list);
assert.equal(requests, 2);
let across = 0;
for (const o of list) {
  const [distance, az, tilt] = o.view;
  assert(distance >= 45 && az >= 0 && az < 360 && tilt > 0 && tilt < 90);
  for (const d of [-.999, .999]) {
    const x = o.x + d * o.r, y = o.y + d * o.r;
    assert(layer.at(x, o.y) && layer.at(o.x, y), o.name);
    if (Math.floor(x/250) !== Math.floor(o.x/250) || Math.floor(y/250) !== Math.floor(o.y/250)) across++;
  }
}
const fountain = list.find(o => o.extra === 8);
const drawn = [];
layer.draw(fountain.x, fountain.y, 45, true, drawn, poke);
assert.equal(new Set(layer.near.map(o => o.i)).size, drawn.length);
assert.equal(drawn.filter(o => o.info[0] === fountain.name).length, 1);
assert.equal(scene.children.length, 1);
layer.draw(0, 0, 0, false);
assert(!scene.children[0].visible);
layer.draw(0, 0, 45, true, [], poke);
assert.equal(scene.children.length, 0);
assert(!fountain.g);

// A Tuesday-only curb, with a suspension in one year and a different weekday in another.
globalThis.fetch = async () => Response.json({tiles:['1_1'],off:['20260106']});
const work = async () => ({rules:[[1<<2,480,600]],runs:[],zones:[[0,[24000,24000,100,0]]]});
const w = sweepers({poke,work,year:2026}), car = {x:2405, y:2402};
for(let i=0;i<3;i++){ w.plan(2400,2400,100); await new Promise(resolve=>setImmediate(resolve)); }
const clock = (year, day, snow=false) => w.clock(day, new Date(Date.UTC(year,0,day)).getUTCDay(), 9*3600, snow, year);
clock(2026,6); assert(!w.live);
clock(2027,6); assert(w.live);
clock(2026,13); assert(w.moved(car));
clock(2027,13); assert(!w.moved(car));
clock(2026,13,true); assert(!w.live && !w.moved(car));
clock(2028,360); assert(!w.live); // Christmas in a leap year
console.log(list.length,'monuments,',across,'tests across cell boundaries. Sweep days, snow and year changes passed.');
