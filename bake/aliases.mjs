// Run after explore.py and the shops download. Join by building number, never by nearest street.
// Ship only the additional public addresses, not licensees or contact details.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {PJ,normalize} from '../site/search.js';
import {towerAddresses,towerNotes} from '../site/towers.js';
const data=k=>JSON.parse(gunzipSync(readFileSync('site/search/'+k+'.bin')));
const candidates=new Map(), names=new Map(), rows=new Map();
const labels=data('names'), anchors=new Map();
for (const [,x,y,bin,h,lot] of labels) if(towerNotes[bin]) anchors.set(bin,[x,y,bin,h,lot]);
for (const [name,,,bin] of labels) if (!names.has(bin)) names.set(bin,name);
for (const r of JSON.parse(readFileSync('raw/shops/lic.json'))) {
  if (r.license_status!=='Active' || r.address_type!=='Complete Address' || !+r.bin || !r.address_street_name) continue;
  if (!/^\d+(?:-\d+)?[A-Z]?$/i.test(r.address_building)) continue;
  const street=r.address_street_name.replaceAll('.','').replace(/\s+/g,' ').trim().toUpperCase()
    .replace(/\bAVE?$/,'AVENUE').replace(/\bST$/,'STREET').replace(/\bBLVD$/,'BOULEVARD')
    .replace(/\b(\d+)(ST|ND|RD|TH)\b/g,'$1');
  if (!/^[A-Z0-9][A-Z0-9 '\-]+$/.test(street)) continue;
  const address=r.address_building+' '+street;
  const {x,y}=PJ(+r.longitude,+r.latitude);
  if(!Number.isFinite(x+y)) continue;
  if (!candidates.has(+r.bin)) candidates.set(+r.bin,new Map());
  candidates.get(+r.bin).set(normalize(address),[address,x,y]);
}
for(let i=0;i<100;i++) for(const [lot,x,y,bin,h] of data(i)){
  if(towerNotes[bin]) anchors.set(bin,[x,y,bin,h,lot]);
  const set=candidates.get(bin);
  if(!set)continue;
  for(const [key,[address,a,b]] of set){
    if(key===normalize(lot)||Math.hypot(x-a,y-b)>120)continue;
    // Licenses often drop the hyphen from a Queens number: 8266 for 82-66.
    const dashed=/^\d+-\d/.test(lot) ? address.replace(/^(\d{1,3})(\d\d)(?=[A-Z]? )/,'$1-$2') : address;
    rows.set(bin+'|'+normalize(dashed),[dashed,x,y,bin,h,lot,names.get(bin)||'']);
  }
}
for(const [bin,[name]] of Object.entries(towerNotes)){
  // Some of the towers are indexed under a street without a house number.
  const entry=anchors.get(+bin);
  if(!entry) throw new Error('Missing project BIN '+bin);
  if(!labels.some(([n,,,b])=>b===+bin && n===name)) labels.push([name,...entry]);
  for(const address of towerAddresses[bin] || []){
    const key=bin+'|'+normalize(address);
    rows.set(key,[address,...entry,name]);
  }
}
writeFileSync('site/search/names.bin',gzipSync(JSON.stringify(labels.sort()),{level:9}));
const out=[...rows.values()].sort();
if (!out.length) throw Error('No alternate addresses matched');
const bytes=gzipSync(JSON.stringify(out),{level:9});
writeFileSync('site/search/aliases.bin',bytes);
console.log(out.length, 'alternate addresses in',bytes.byteLength,'bytes');
