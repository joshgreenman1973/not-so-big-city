// Isolation uses the same 3D meshes, depth buffer and picks as the model.
// The optional index follows the vertex/instance order in bake/only.py.
import { mapPlaces } from './mapplaces.js';
import * as THREE from './vendor/three.module.min.js';

const $ = s => document.querySelector(s);
const kinds = [
  [1,'Schools','#ffcf46'], [2,'Libraries','#69d9ff'],
  [4,'Hospitals','#ff6b71'], [2048,'Houses of worship','#56dcc8'],
  [64,'Parks','#62cf86'], [4096,'Cemeteries','#c9a27a'],
  [512,'Subway stations','#fff'], [256,'Trains & stations','#c6b0ff'],
  [1024,'Buses','#9dceff'], [128,'Bridges','#ff974c'],
  [32,'Skyscrapers','#82a4ff'], [8192,'Historic districts','#f763ad'],
  [8,'Housing','#e2a6e4'], [16,'Single-family homes','#f5c797']
];
const tags = {value:null}, areas = {value:null}, mask = {value:0}, cutoff = {value:30};
let index, records, loading, wanted = 0, change, restoring;
const stories = tag => tag>>5 & 255, placeBits = tag => tag & 7 | (tag & 8192) >> 2; // a house of worship is bit 13 in the file and 2048 here
const styles = new WeakMap(), hits = [], point = new THREE.Vector3();
let marks;
const civicBits = {s:1,l:2,h:4,w:2048};
const nearBits = 1|2|4|32|64|128|256|512|2048|4096|8192;
let filtered=[], pending, version=0, tagByBin;
function includes(p) {
  if (p.civic) return !!(mask.value & civicBits[p.civic] & placeBits(tagByBin?.get(p.bin) || 0));
  if (p.station) return only.trains || (only.stations && p.station.subway);
  if (p.bin && mask.value&32) return stories(tagByBin?.get(p.bin) || 0)>cutoff.value;
  return false;
}
function civicLabel(p) {
  // Search stores heights in feet. The map uses metres.
  const title=p.name.replace(/^The /,'').replace(/ (?:Branch )?Library$/i,' Library');
  return {...p,k:'c',title,z:(p.h||0)*.3048,rank:8,ink:kinds.find(k=>k[0]===civicBits[p.civic])[2]};
}
async function collect(institutions) {
  const flags=mask.value, out=[];
  if (flags & 4096) for (const [x,y,name,year,acres] of index.cems) {
    out.push({x,y,name,k:'cem',title:name+(year ? ', '+year : ''),meta:'Cemetery',z:0,rank:Math.sqrt(acres||0)*2,d:1300,t:55,az:20});
  }
  if (flags & 8192) for (const [x,y,name,year,acres,boro] of index.hist) {
    out.push({x,y,name:/ (Extension|Amendment)/.test(name) ? name.replace(/ (Extension|Amendment)/,' Historic District $1') : name+' Historic District',k:'hd',title:name+', '+year,meta:'Historic district · '+boro,z:8,rank:Math.min(30,Math.sqrt(acres)*1.6),d:Math.max(420,Math.min(2400,Math.sqrt(acres)*170)),t:50,az:20,ink:'#ffe0ef'});
  }
  if (flags & (64|128|32)) {
    for (const p of await mapPlaces().catch(()=>[])) {
      if (p.k==='p' && flags&64 || p.k==='b' && flags&128) out.push(p);
      if (p.k==='l' && includes(p)) out.push({...p,ink:'#a6c2ff'});
    }
  }
  if (flags & (1|2|4|2048)) {
    // The same branch can appear in multiple directories under spelling variants.
    const seen=new Set();
    for (const p of await institutions()) {
      if (!p.civic || !includes(p)) continue;
      const key=[p.bin,p.civic,p.match.replace(/\band\b/g,'').replace(/ +/g,' ')].join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(civicLabel(p));
    }
  }
  return out;
}
async function load() {
  const r = await fetch('only.bin?v=98224ac3');
  if (!r.ok) throw new Error('only.bin ' + r.status);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const len = new DataView(buf).getUint32(0,true);
  const offsets = JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len)));
  const n = offsets.size, h = Math.ceil(n/2048);
  if (buf.byteLength !== len + 4 + n*2 + 4096*4096) throw new Error('Invalid layer index');
  // Both textures are nearest-neighbour data. Padding the final row borrows
  // the first few bytes of the following raster, which are never sampled.
  records = new Uint16Array(buf,len+4,n);
  tags.value = new THREE.DataTexture(new Uint8Array(buf,len+4,h*2048*2),2048,h,THREE.RGFormat);
  areas.value = new THREE.DataTexture(new Uint8Array(buf,len+4+n*2),4096,4096,THREE.RedFormat);
  tags.value.needsUpdate = areas.value.needsUpdate = true;
  index = offsets;
}

export const only = {
  // Reuse a few SVG paths at city scale, never a DOM element per building.
  markers(camera, distance, width, height) {
    if (!index) return;
    hits.length=0;
    const bits = mask.value & (6151 | (cutoff.value>=20 ? 32 : 0));
    if (!bits || distance<11000) {
      if (marks) marks.style.display='none';
      return;
    }
    if (!marks) {
      marks=document.createElementNS('http://www.w3.org/2000/svg','g');
      for (const bit of [2048,4096,1,2,4,32]) {
        const path=document.createElementNS(marks.namespaceURI,'path');
        path.setAttribute('stroke',kinds.find(k=>k[0]===bit)[2]);
        path.setAttribute('data-layer',bit);
        marks.append(path);
      }
      $('#lab').prepend(marks);
    }
    marks.style.display='';
    const paths={1:'',2:'',4:'',32:'',2048:'',4096:''};
    if (bits & 4096) for (const [x,y] of index.cems) {
      point.set(x-24000,y-24000,0).project(camera);
      if (Math.abs(point.x)>1 || Math.abs(point.y)>1 || Math.abs(point.z)>1) continue;
      const px=Math.round((point.x+1)*width/2), py=Math.round((1-point.y)*height/2);
      paths[4096]+='M'+px+' '+py+'h.1'; hits.push([px,py,x,y,0]);
    }
    for (const [x,y,tag,bin] of index.dots) {
      const match=bits & (placeBits(tag) | (stories(tag)>cutoff.value ? 32 : 0));
      if (!match) continue;
      point.set(x-24000,y-24000,0).project(camera);
      if (Math.abs(point.x)>1 || Math.abs(point.y)>1 || Math.abs(point.z)>1) continue;
      const px=Math.round((point.x+1)*width/2), py=Math.round((1-point.y)*height/2);
      paths[match & -match]+='M'+px+' '+py+'h.1';
      hits.push([px,py,x,y,bin]);
    }
    for (const el of marks.children) el.setAttribute('d',paths[el.dataset.layer]);
  },
  // One filtered directory drives both map labels and keyboard search.
  includes,
  get places() { return filtered; },
  refreshPlaces(institutions,changed) {
    const id=++version;
    filtered=[];
    pending=null;
    if (!only.on) return;
    tagByBin ??= new Map(index.dots.map(([, , tag,bin])=>[bin,tag]));
    pending=collect(institutions);
    pending.then(list=>{
      if (id!==version) return;
      filtered=list;
      changed();
    }).catch(()=>{ if (id===version) pending=null; });
  },
  nearby(focus,stations) {
    if (!(mask.value & nearBits)) return;
    const from=focus();
    return Promise.resolve(pending || filtered).then(rows=>{
      const all=rows.slice();
      if (only.stations) for (const s of stations()||[]) {
        if (!only.trains && !s.subway) continue;
        all.push({station:s,name:s.n,x:s.x,y:s.y,meta:'Station · '+s.r.replace(/_/g,' ')});
      }
      return all.map(p=>[Math.hypot(p.x-from.x,p.y-from.y),p])
        .sort((a,b)=>a[0]-b[0]).slice(0,10).map(([d,p])=>{
          const distance=d<160 ? Math.round(d/.3048/10)*10+' ft' : (d/1609.344).toFixed(1)+' mi';
          return {...p,distance,meta:distance+' · '+p.meta};
        });
    });
  },
  hit(x,y) {
    let best=null, d=12*12;
    for (const h of hits) {
      const q=(x-h[0])**2+(y-h[1])**2;
      if (q<d) { d=q; best=h; }
    }
    return best && {x:best[2],y:best[3],bin:best[4]};
  },
  get on() { return mask.value !== 0; },
  get trains() { return !!(mask.value & 256); },
  get stations() { return !!(mask.value & 768); },
  get buses() { return !!(mask.value & 1024); },
  get code() { return wanted ? '!' + wanted + '.' + cutoff.value : ''; },
  clear() { if (wanted) choose(0); },
  read(code) {
    const [bits, n] = (code || '').split('.').map(Number);
    cutoff.value = n >= 1 && n <= 150 ? n : 30;
    $('#stories').value = cutoff.value;
    choose(bits & 16383, true);
  },
  visible(m) {
    switch (m.kind) {
      case 'land': case 'farland': return true;
      case 'pts': case 'span': case 'bar': return mask.value & 128;
      case 'near': case 'far': case 'box':
        return m.set.uDeck ? mask.value & 128 : (mask.value & 10303) && index[m.userData.only] !== undefined;
      default: return false;
    }
  },
  // Use separate programs so an ordinary frame never pays for the extra samplers.
  style(m, base) {
    if (!['near','far','box','land','farland','pts','span','bar'].includes(m.kind)) return base;
    let a = styles.get(base);
    if (!a) {
      a = new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3, defines:{ONLY:1}, vertexShader: base.vertexShader,
        fragmentShader: base.fragmentShader, side: base.side, colorWrite: base.colorWrite,
        polygonOffset:base.polygonOffset, polygonOffsetUnits:base.polygonOffsetUnits, polygonOffsetFactor:base.polygonOffsetFactor,
        uniforms:{...base.uniforms, uTags:tags, uAreas:areas, uOnly:mask, uStories:cutoff, uStart:{value:0}}
      });
      styles.set(base,a);
    }
    return a;
  },
  offset(m) { return index[m.userData.only] || 0; }
};

function refresh() {
  const active = [], names = [], colors = [];
  for (const [bit,name,color] of kinds) {
    const on = !!(wanted & bit);
    $('#onlyChoices [data-bit="'+bit+'"]').setAttribute('aria-pressed',on);
    if (on) colors.push(color);
    if (on) names.push(({16:'Houses',32:'>'+cutoff.value+' floors',256:'Trains',512:'Stations',2048:'Worship',8192:'Historic'})[bit] || name);
    if (on) active.push(bit===32 ? 'Over '+cutoff.value+' stories' : name);
  }
  $('#onlyBar').hidden = $('#allLayers').hidden = !wanted;
  $('#storyRow').hidden = !(wanted & 32);
  const edit = $('#onlyEdit');
  edit.replaceChildren();
  if (wanted && !index) edit.textContent = 'Loading…';
  else for (let i=0; i<Math.min(active.length,3); i++) {
    const span=document.createElement('span');
    span.textContent=active.length>1 ? names[i] : active[i];
    span.style.color=colors[i];
    edit.append(span);
  }
  if (active.length>3) edit.append('+'+(active.length-3));
  edit.title = active.join(', ');
  edit.setAttribute('aria-label','Edit layers. Showing only '+active.join(', '));
  $('#onlyCount').textContent = active.length ? active.length+' selected' : 'Choose one or more';
  $('#onlyPanel').classList.toggle('active',!!wanted);
  $('#onlyViews').hidden = !wanted;
  $('#onlyNear').hidden = !(wanted & nearBits);
  const number = $('#onlyNumber');
  number.hidden = !(wanted & 10303) || !index;
  if (!number.hidden) {
    const rows = records, byHeight = wanted & 32, match = wanted & 31 | (wanted & 2048) << 2 | (wanted & 8192) << 1;
    let total = 0;
    for (let i=0; i<index.nearEnd; i++) {
      if (rows[i] & match || byHeight && stories(rows[i])>cutoff.value) total++;
    }
    number.textContent = total.toLocaleString('en-US') + (total===1 ? ' building' : ' buildings') + ' citywide';
  }
}
async function choose(bits, fromLink=false) {
  restoring = fromLink;
  wanted = bits;
  refresh();
  if (wanted && !index) {
    if (loading) return;
    try { await (loading = load()); }
    catch (e) {
      console.warn(e);
      if (wanted) { wanted = 0; change('Couldn’t load these layers. Try again.'); }
    } finally { loading = null; refresh(); }
    if (!wanted) return;
  }
  if (wanted) $('#onlyPanel').open = true;
  if (mask.value || wanted) {
    mask.value = wanted;
    change(null, restoring);
  }
}
export function setupOnly(changed) {
  change = changed;
  const list = $('#onlyChoices');
  for (const [bit,name,color] of kinds) {
    const b = document.createElement('button');
    b.dataset.bit = bit;
    b.style.setProperty('--swatch',color);
    b.textContent = name;
    b.setAttribute('aria-pressed','false');
    b.onclick = () => choose(wanted ^ bit);
    list.appendChild(b);
  }
  $('#stories').oninput = e => {
    if (!e.target.value || !e.target.validity.valid) return;
    cutoff.value = Number(e.target.value);
    refresh();
    if (mask.value & 32) change();
  };
  $('#stories').onchange = e => { e.target.value = cutoff.value; };
  $('#onlyEdit').onclick = () => {
    if (!$('#view').classList.contains('on')) $('#bView').click();
    $('#onlyPanel').open = true;
    $('#view').scrollTop = 0;
    $('#onlyPanel summary').focus({preventScroll:true});
  };
  $('#showAll').onclick = $('#allLayers').onclick = () => {
    only.clear();
    ($('#view').classList.contains('on') ? $('#onlyPanel summary') : $('#bView')).focus({preventScroll:true});
  };
}
