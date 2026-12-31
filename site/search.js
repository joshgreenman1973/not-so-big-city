// Small, independently compressed address shards keep search off the initial load.
const boroughs = ['', 'Manhattan', 'Bronx', 'Brooklyn', 'Queens', 'Staten Island'];
const aliases = {street:'st',saint:'st',theatre:'theater',avenue:'av',ave:'av',road:'rd',boulevard:'blvd',place:'pl',drive:'dr',lane:'ln',court:'ct',east:'e',west:'w',north:'n',south:'s',parkway:'pkwy',square:'sq'};
// Shared by the viewer and the standalone address page. Same origin in model metres.
const RAD = Math.PI / 180;
export const PJ = (() => { const a = 6378137, f = 1 / 298.257222101, e = Math.sqrt(2 * f - f * f), m = p => Math.cos(p) / Math.sqrt(1 - e * e * Math.sin(p) ** 2), t = p => Math.tan(Math.PI / 4 - p / 2) / Math.pow((1 - e * Math.sin(p)) / (1 + e * Math.sin(p)), e / 2), p1 = (41 + 2 / 60) * RAD, p2 = (40 + 40 / 60) * RAD, p0 = (40 + 10 / 60) * RAD, n = Math.log(m(p1) / m(p2)) / Math.log(t(p1) / t(p2)), F = m(p1) / (n * t(p1) ** n), r = p => a * F * t(p) ** n; return (lon, lat) => { const th = n * (lon + 74) * RAD, q = r(lat * RAD); return { x: 300000 + q * Math.sin(th) - 912000 * .3048006096, y: r(p0) - q * Math.cos(th) - 119000 * .3048006096 }; }; })();
const ordinals = 'zero first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split(' ');
export async function cityAddresses(value, signal) {
  const r=await fetch('https://geosearch.planninglabs.nyc/v2/autocomplete?size=6&text='+encodeURIComponent(value),{signal});
  if(!r.ok) throw new Error(r.status);
  const {features}=await r.json();
  return features.filter(f=>f.geometry?.coordinates?.every(Number.isFinite) && f.properties?.name)
    .map(({properties:p,geometry:g})=>({name:p.name,meta:p.borough,coords:g.coordinates,bin:Number(p.addendum?.pad?.bin)||0}));
}
export function normalize(s) {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/(\d+)(st|nd|rd|th)\b/g,'$1').replace(/[.’']/g,'')
    .replace(/[^a-z0-9]+/g,' ').trim()
    .replace(/\b([a-z]+)(?= (?:ave?|avenue|st|street)\b)/g,w=>ordinals.indexOf(w)>0?ordinals.indexOf(w):w)
    .replace(/\b(?:public school|p\s*s)\s*0*(\d+)\b/g,'ps $1')
    .replace(/\b([imj])\s*(?:h\s*)?s\s*0*(\d+)\b/g,'$1s $2')
    .split(' ').map(w=>Object.hasOwn(aliases,w)?aliases[w]:w).join(' ');
}
// Shared by the map and address pages so a short name finds the same building.
export const nicknames = {
  'Bedford-Stuyvesant':['bed stuy','bedstuy'], 'Upper East Side':['ues'],
  'Upper West Side':['uws'], 'Long Island City':['lic'], 'Lower East Side':['les'],
  'Financial District':['fidi'], 'The Bronx':['bronx'], 'Hell’s Kitchen':['hells kitchen'],
  'Verrazzano-Narrows Bridge':['verrazano bridge','verrazzano bridge'],
  'RFK Bridge':['triborough bridge','robert f kennedy bridge'],
  'George Washington Bridge':['gwb'], 'Queensboro Bridge':['59th street bridge'],
  'Met Museum':['metropolitan museum of art','the metropolitan museum of art','the met','met museum of art'], 'Museum of Modern Art':['moma','museum of modern art moma'],
  'Empire State Building':['empire','empire state','esb'], 'Chrysler Building':['chrysler'],
  'Madison Square Garden':['msg','madison sq garden'], 'Grand Central Terminal':['grand central','grand central station','gct'],
  'One World Trade Center':['one wtc','1 wtc','freedom tower'], 'United Nations':['un headquarters'],
  'Guggenheim Museum':['guggenheim','the guggenheim'], 'Radio City Music Hall':['radio city'],
  'Barclays Center':['barclays'], 'Arthur Ashe Stadium':['arthur ashe'],
  'National Tennis Center':['us open','us open tennis','usta','billie jean king national tennis center','usta billie jean king national tennis center']
};
// A numbered school often has a longer official name between its number
// and borough, e.g. “P.S. 321 William Penn” for “ps321 brooklyn”.
export function schoolQuery(term) {
  const match = /^((?:ps|is|js|ms) [0-9]+) (?:the )?(manhattan|bronx|brooklyn|queens|staten island)$/.exec(term);
  if (!match) return null;
  const borough = boroughs.findIndex(name => name.toLowerCase() === match[2]);
  return (name, bin) => Math.floor(bin/1e6) === borough && (' '+name+' ').includes(' '+match[1]+' ');
}
export function businessName(s) {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/[.’']/g,'').replace(/[^a-z0-9]+/g,' ').replace(/ and(?= |$)/g,'').trim();
}
export function businessKey(word) {
  return (word.charCodeAt(0)*961+word.charCodeAt(1)*31+word.charCodeAt(2))%96;
}
import { kindOf, ord, tc } from './names.js';
export function alternate([address,x,y,bin,h,lot,building]) {
  const name=ord(tc(address)), borough=boroughs[Math.floor(bin/1e6)];
  // The same address typed without its Queens hyphen isn't another address.
  const alias=normalize(address)!==normalize(lot);
  const meta=[building,borough,alias && 'Lot address '+ord(tc(lot))].filter(Boolean).join(' · ');
  const match=normalize(name+' '+borough), plain=/^\d+-\d/.test(address) ? match.replace(' ','') : '';
  return {name,x,y,bin,h,meta,match,plain,title:normalize(name),alias};
}
export function search({places, stations, work, format, visit, focus, vessels, mapMatches, nearby}) {
  const stores=new Map();
  async function storefronts(value) {
    const query=businessName(value), word=query.split(' ').find(w=>w.length>=3);
    if(!word || /^\d+$/.test(word)) return [];
    const key=businessKey(word);
    if(!stores.has(key)) {
      if(stores.size>=4) stores.delete(stores.keys().next().value);
      stores.set(key,work({t:'json',url:'storesearch/'+key+'.bin'}).then(rows=>
        rows.map(([name,bin,x,y,a,w,h,address])=>({
          name,bin,x:x/50,y:y/50,a:a/1000,w:w/20,h:h/20,store:true,match:businessName(name),
          meta:[address && format(address),boroughs[Math.floor(bin/1e6)]].filter(Boolean).join(' · ')
        }))).catch(e=>{stores.delete(key);throw e;}));
    }
    const rows=await stores.get(key), pos=focus();
    const distance=r=>(r.x-pos.x)**2+(r.y-pos.y)**2;
    const score=r=>r.match===query?0:r.match.startsWith(query)?1:2;
    const seen=new Set();
    return rows.filter(r=>(' '+r.match).includes(' '+query))
      .sort((a,b)=>score(a)-score(b)||distance(a)-distance(b))
      .filter(r=>{ const k=r.bin+'|'+r.match; if(seen.has(k)) return false; seen.add(k); return true; })
      .slice(0,5);
  }
  const form = document.querySelector('#find'), q = form.querySelector('input');
  const drop=form.querySelector('#drop');
  // Phone keyboards often shrink only the visual viewport, leaving dvh unchanged.
  function fitResults() {
    const vv=window.visualViewport;
    if (!vv || !form.classList.contains('on')) return;
    const room=Math.floor(vv.offsetTop+vv.height-drop.getBoundingClientRect().top-8);
    drop.style.maxHeight=Math.min(510,Math.max(0,room))+'px';
  }
  window.visualViewport?.addEventListener('resize',fitResults);
  window.visualViewport?.addEventListener('scroll',fitResults);
  const results = form.querySelector('#res'), feedback = form.querySelector('#feedback');
  // Keep only chosen destinations, in memory for this page. Never store typed queries.
  const recent = [], forget = form.querySelector('#forgetPlaces');
  let hits = [], current = -1, generation = 0, submitted = -1, pending = false, timer, remote;
  const cache = new Map();
  function shard(key) {
    if (!cache.has(key)) {
      if(cache.size >= 6) cache.delete(cache.keys().next().value);
      cache.set(key, work({t:'json',url:'search/'+key+'.bin'}).then(rows => key==='aliases' ? rows.map(alternate) : rows.map(([label,x,y,bin,h,address])=>{
        const borough = boroughs[Math.floor(bin/1e6)] || '';
        const name = key==='names' && /^\d+[A-Z]+\d/.test(label) ? label : format(label);
        return {name,x,y,bin,h,meta:borough,match:normalize(name+' '+borough),address};
      })).catch(e=>{cache.delete(key);throw e;}));
    }
    return cache.get(key);
  }
  // schools, houses of worship, arts venues, libraries, colleges and hospitals; fetched the first time a name is typed
  let named;
  const institutions=()=>named??=work({t:'json',url:'search/places.bin'}).then(rows=>rows.map(([name,k,d,x,y,bin,h,address])=>({
    name,x,y,bin,h,civic:k,match:normalize(name),meta:[kindOf(k,d),address&&format(address),boroughs[Math.floor(bin/1e6)]].filter(Boolean).join(' · ')
  }))).catch(e=>{named=null;throw e;});
  function highlight(index) {
    results.querySelector('[aria-selected=true]')?.setAttribute('aria-selected','false');
    current=index;
    const el=document.getElementById('hit-'+index);
    if (!el) return q.removeAttribute('aria-activedescendant');
    el.setAttribute('aria-selected','true');
    el.scrollIntoView({block:'nearest'});
    q.setAttribute('aria-activedescendant',el.id);
  }
  function draw(groups, note='', partial=false) {
    pending=partial;
    const active=hits[current];
    hits=[]; results.replaceChildren();
    for (const [title,rows] of groups) {
      if(!rows.length) continue;
      const h=document.createElement('div'); h.className='group'; h.textContent=title; h.setAttribute('role','presentation'); results.append(h);
      for(const item of rows) {
        const b=document.createElement('button'), span=document.createElement('span'), small=document.createElement('small');
        b.id='hit-'+hits.length; b.type='button'; b.tabIndex=-1; b.setAttribute('role','option'); b.setAttribute('aria-selected','false');
        span.textContent=item.name; small.textContent=item.meta||''; b.append(span,small);
        b.onclick=()=>choose(item); results.append(b); hits.push(item);
      }
    }
    highlight(hits.indexOf(active)); feedback.textContent=note;
    // Enter can beat the compressed local index or the address service.
    // A later edit or closing the list invalidates that submission.
    if(!partial && submitted===generation && hits.length) choose(hits[0]);
  }
  function cancel() { generation++; clearTimeout(timer); remote?.abort(); }
  function close() { cancel(); form.classList.remove('on'); q.setAttribute('aria-expanded','false'); highlight(-1); }
  function choose(hit) {
    close();
    if(!hit.ship && !hit.pix && !hit.film && !hit.distance){
      const i=recent.findIndex(r=>r.name===hit.name && r.meta===hit.meta && r.bin===hit.bin);
      if(i>=0) recent.splice(i,1);
      recent.unshift(hit);
      if(recent.length>5) recent.pop();
    }
    q.value=hit.name; q.blur(); visit(hit);
  }
  async function find() {
    cancel(); current=-1;
    const id=generation, value=q.value.trim(), term=normalize(value);
    if (!form.classList.contains('on')) {
      form.classList.add('on');
      q.setAttribute('aria-expanded','true');
      fitResults();
    }
    drop.scrollTop=0; forget.hidden=true;
    if(!term) {
      const explore=['Explore the city',places.filter(p=>!p.secret && !recent.includes(p))];
      const request=nearby?.();
      if (!request) {
        forget.hidden=!recent.length;
        return draw([['Recent places',recent],explore]);
      }
      draw([],'Looking near the center of the map…');
      try {
        const list=await request;
        if(id!==generation) return;
        if (!list.length) return draw([], 'No named places found in the selected layers.');
        return draw([['Named places · straight-line distance from map center',list],explore]);
      } catch {
        if(id===generation) draw([explore],'Nearby places couldn’t load.');
        return;
      }
    }
    const matches = items => items.filter(x => x.match.includes(term)).sort((a,b)=>(b.match===term)-(a.match===term)||a.match.indexOf(term)-b.match.indexOf(term));
    const local=matches(places).slice(0,5);
    const stops=(stations()||[]).map(s=>({name:s.n,meta:s.r.replace(/_/g,' '),station:s,match:normalize(s.n)}));
    const train=matches(stops).slice(0,4);
    const ships=term.length>=3 && /[a-z]/.test(term) ? vessels?.(term) || [] : [];
    const groups=[['Places',local],['Stations',train]];
    if(term.length<2) return draw(groups);
    draw(groups,'Searching…',true);
    const mapped=mapMatches ? mapMatches(term,focus(),local).catch(()=>[]) : [];
    let failed=false;
    const school=schoolQuery(term);
    const shops=storefronts(value).catch(()=>[]), inst=/[a-z]{2}|^[ij]?ps? ?\d/.test(term)&&term.length>2?institutions().then(r=>r.filter(x=>x.match.includes(term)||school?.(x.match,x.bin))).catch(()=>[]):[];
    // Names such as 53W53 start with a number but live in the name index.
    const number=/^\d+[a-z]+\d/.test(term) ? null : /^(\d+)/.exec(term);
    const other=number && term.includes(' ') ? shard('aliases').catch(()=>[]) : [];
    try {
      const rows=await shard(number ? Number(number[1])%100 : 'names');
      if(id!==generation) return;
      const found=(number ? rows.filter(x=>x.match.startsWith(term)) : matches(rows));
      const seen=new Set(local.filter(p=>p.seaside&&p.bin).map(p=>p.bin));
      const list=found.filter(x=>!seen.has(x.bin)&&seen.add(x.bin)).slice(0,6);
      groups.splice(1,0,[number?'Tax lot addresses':'Buildings',list]);
    } catch { failed=true; }
    const extra=(await other).filter(r=>(r.match.startsWith(term)||r.plain.startsWith(term))&&!groups.some(g=>g[1].some(v=>v.bin===r.bin)));
    if(extra.length) {
      extra.sort((a,b)=>(b.title===term)-(a.title===term)||a.name.length-b.name.length);
      groups.splice(2,0,['Other addresses',extra.slice(0,5)]);
    }
    let businesses=await shops, civic=await inst, areas=await mapped;
    if(id!==generation) return;
    const near=focus(), dist=r=>(r.x-near.x)**2+(r.y-near.y)**2, rank=r=>r.match===term?0:r.match.startsWith(term)?1:2, known=groups.flatMap(g=>g[1]);
    civic=civic.filter(r=>!known.some(h=>h.bin&&h.bin===r.bin&&(h.match.startsWith(r.match)||r.match===normalize(h.name)))).sort((a,b)=>rank(a)-rank(b)||dist(a)-dist(b)).slice(0,5);
    businesses=businesses.filter(s=>!civic.some(r=>r.bin===s.bin&&businessName(r.name)===s.match));
    // Keep a landmark's aliases and ranking when the building index has the
    // same record. A generic building row would lose both.
    const buildings=groups.find(g=>g[0]==='Buildings');
    if(buildings) buildings[1]=buildings[1].filter(q=>!areas.some(p=>p.bin && p.bin===q.bin && normalize(q.name)===p.match));
    areas=areas.filter(p=>!local.some(q=>q.bin && q.bin===p.bin));
    if (areas.length) groups.push(['On the map',areas]);
    groups.splice(number?2:1,0,['Schools, worship, culture and health',civic],['Storefronts',businesses]);
    if(ships.length) groups.splice(ships[0].rank===0?1:groups.length,0,['Ships in the recording',ships]);
    if(train.some(x=>x.match.startsWith(term))) { const i=groups.findIndex(g=>g[0]==='Stations'); groups.splice(1,0,groups.splice(i,1)[0]); }
    // A group led by exactly what was typed comes first: the Empire State
    // Building before a hotel with those words in its name.
    // Keep exact vessel / shop names findable, but surface a landmark
    // prefix ahead of the many storefronts that borrow the same name.
    const priority=([group,rows])=>{
      if(!rows.length) return 3;
      const name=normalize(rows[0].name);
      if(group==='On the map' && rows[0].terms.includes(term)) return -1;
      if(name===term) return 0;
      if(group==='On the map' && rows[0].terms.some(n=>n.startsWith(term))) return 1;
      if(!number && group==='Buildings' && name.startsWith(term+' ')) return 1;
      return 2;
    };
    if(!number || extra[0]?.title===term || areas[0]?.terms.includes(term)) groups.sort((a,b)=>priority(a)-priority(b));
    if(id!==generation) return;
    draw(groups);
    if(id!==generation) return;
    if(value.length<3 || local.length || (!number && hits.length) || hits.length>=6) {
      if(!hits.length) feedback.textContent=failed?'Local index unavailable.':'Keep typing to narrow your search.';
      return;
    }
    feedback.textContent='Checking NYC addresses…';
    timer=setTimeout(async()=>{
      remote=new AbortController();
      try {
        const city=await cityAddresses(value,remote.signal);
        if(id!==generation)return;
        const rows=city
          .filter(a=>!hits.some(h=>(a.bin && a.bin===h.bin)||normalize(h.name+' '+h.meta)===normalize(a.name+' '+a.meta)));
        draw([...groups,['NYC addresses',rows]]);
        if(!hits.length) feedback.textContent='No match. Try a street number and name.';
      } catch {
        if(id===generation) feedback.textContent=hits.length?'':'NYC address service unavailable. Try a building or station name.';
      }
    },280);
  }
  q.onfocus=()=>{q.select(); find();};
  q.oninput=find;
  q.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();q.blur();return;}
    if(!hits.length||!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    highlight(e.key==='ArrowDown'?(current+1)%hits.length:current<=0?hits.length-1:current-1);
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(hits.length && (!pending || current>=0)) choose(hits[Math.max(0,current)]);
    else if(q.value.trim()) submitted=generation;
  };
  const clear=form.querySelector('#clearSearch');
  clear.onmousedown=e=>e.preventDefault();
  clear.onclick=()=>{
    q.value='';
    if(document.activeElement===q) find();
    else q.focus();
  };
  forget.onmousedown=e=>e.preventDefault();
  forget.onclick=()=>{recent.length=0;if(document.activeElement===q)find();else q.focus()};
  results.onmousedown=e=>e.preventDefault();
  form.onfocusout=e=>{if(!form.contains(e.relatedTarget))close();};
  document.addEventListener('pointerdown',e=>{if(!form.contains(e.target))close();});
  return {close,institutions,clear(){close();q.value='';}};
}
