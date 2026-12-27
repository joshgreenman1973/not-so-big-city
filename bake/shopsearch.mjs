// Run after baking shops and search. Only a single shard is needed for a query.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { businessName, businessKey } from '../site/search.js';
const read = file => JSON.parse(gunzipSync(readFileSync('site/'+file+'.bin')));
const stores=[], address=new Map(), buckets=Array.from({length:96},()=>[]);
for(const k of JSON.parse(readFileSync('site/shops/index.json')).tiles){
  const t=read('shops/'+k), [i,j]=k.split('-').map(Number);
  t.n.forEach((name,v)=>{
    if(!name || t.k[v]&64) return;
    address.set(t.b[v],'');
    stores.push([name,t.b[v],25000*i+t.x[v],25000*j+t.y[v],t.a[v],t.w[v],t.h[v]]);
  });
}
for(let i=0;i<100;i++) for(const [a,,,bin] of read('search/'+i)){
  if(address.has(bin) && !address.get(bin)) address.set(bin,a);
}
for(const row of stores) {
  row.push(address.get(row[1]));
  const keys=new Set(businessName(row[0]).split(' ').filter(s=>s.length>=3).map(businessKey));
  for(const k of keys) buckets[k].push(row);
}
mkdirSync('site/storesearch',{recursive:true});
const sizes=buckets.map((b,i)=>{
  const data=gzipSync(JSON.stringify(b),{level:9});
  writeFileSync('site/storesearch/'+i+'.bin',data);
  return data.length;
});
console.log(stores.length,'named facades,',sizes.reduce((a,b)=>a+b),'bytes total, largest shard',Math.max(...sizes));
console.log(stores.filter(r=>r[0].toLowerCase().includes('katz')).slice(0,4));
