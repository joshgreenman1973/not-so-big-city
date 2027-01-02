// One address on a page: sun at the front through the year, mapped flooding, people. bake/address.py works out the sun and the floods ahead of time.
import { towerNotes } from './towers.js';
import { CL, ft, placeName, tc, esc, ord, kindOf, placeRows, designated } from './names.js';
import { normalize, schoolQuery, cityAddresses, alternate, PJ, nicknames } from './search.js';
import { day as dated, short, stage, facts as planFacts, page as planPage, inside, area as rounded } from './paper.js';
import { utcOffset, daysIn, nyNow, dayNumber, dateValue, clockValue } from './time.js';
const $ = s => document.querySelector(s), BORO = ['', 'Manhattan', 'the Bronx', 'Brooklyn', 'Queens', 'Staten Island'], RAD = Math.PI / 180, now = nyNow();
function readLight() {
  const value = new URLSearchParams(location.search).get('light');
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return;
  const [year,month,date,hour,minute] = value.split(/[-T:]/).map(Number);
  if (year < 2007 || month < 1 || month > 12 || date < 1 || date > 31 || minute > 59) return;
  const day = dayNumber(year,month,date), min = hour*60+minute;
  if (dateValue(year,day)!==value.slice(0,10) || min<T0 || min>=T1) return;
  return {year,day,row:Math.floor((min-T0)/STEP)};
}
const T0 = 285, T1 = 1275, STEP = 3;
const shared = readLight(), YEAR = shared?.year || now.year, DAYS = daysIn(YEAR);
const unzip = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }, rows = async u => JSON.parse(new TextDecoder().decode(await unzip(u)));
const dayOf = (m, d) => Math.round((Date.UTC(YEAR, m, d) - Date.UTC(YEAR, 0, 0)) / 864e5), dateOf = n => new Date(Date.UTC(YEAR, 0, n)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' });
const hm = m => { m = Math.round(m); const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`; };
const span = n => { n = Math.round(n / 30) * 30; if (!n) return 'less than half an hour'; const h = Math.floor(n / 60), m = n % 60; if (!h) return 'about half an hour'; return `about ${m ? h + '½' : h} hour${h > 1 || m ? 's' : ''}`; };
function sunAt(day, minutes) { // the model's own formula, for City Hall
  const lat = 40.7128 * RAD, h = minutes / 60 - offsets[day-1], g = 2 * Math.PI / DAYS * (day - 1 + h / 24), d = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g), eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g)), ha = ((h * 60 + eq + 4 * -74.006) / 4 - 180) * RAD;
  return { alt: Math.asin(Math.sin(lat) * Math.sin(d) + Math.cos(lat) * Math.cos(d) * Math.cos(ha)) / RAD, az: (Math.atan2(-Math.sin(ha), Math.tan(d) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha)) / RAD + 360) % 360 };
}
const FL = [['r1', 'Rain at 1.77 inches an hour, today’s sea level'], ['r2', 'Rain at 2.13 inches an hour, today’s sea level'], ['r3', 'Rain at 2.13 inches an hour, 2050s sea level'], ['r4', 'Rain at 3.66 inches an hour, 2080s sea level'], ['t50', 'An ordinary high tide in the 2050s'], ['t80', 'An ordinary high tide in the 2080s'], ['t100', 'An ordinary high tide in 2100'], ['sandy', 'Hurricane Sandy, Oct. 29, 2012']];
const ord2 = n => n === 14 ? 'Midtown South' : n === 18 ? 'Midtown North' : n === 22 ? 'Central Park' : n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
async function load(k, bin) {
  const [b, D, ab] = await Promise.all([unzip(`a/${k}.bin`), rows(`d/${k}.bin`), rows(`about/${k}.bin`).catch(() => null)]), n = new Uint32Array(b, 0, 1)[0]; let p = 4; const take = (T, c) => { const w = T.BYTES_PER_ELEMENT * c, a = new T(b, p, c); p += w; return a; };
  const bins = take(Uint32Array, n), id = take(Uint16Array, n), year = take(Uint16Array, n), hgt = take(Uint16Array, n), fl = take(Uint16Array, n), cls = take(Uint16Array, n), x = take(Int16Array, n), y = take(Int16Array, n), good = take(Uint8Array, n), src = take(Uint8Array, n), band = take(Uint8Array, n * 8), deep = take(Uint8Array, n * 6), sky = take(Uint8Array, n * 51), i = bins.indexOf(bin); if (i < 0) return null;
  const [ti, tj] = k.split('-').map(Number), pick = (a, m) => Array.from({ length: m }, (_, q) => a[q * n + i]);
  return { k, bin, row: D[id[i]], here: ab?.p[id[i]], lms: ab?.l[id[i]] || [], where: ab?.z[ab.i[id[i]]], year: year[i], hgt: hgt[i] / 10, floors: fl[i] / 10, cls: cls[i], x: x[i] / 10 + ti * 500, y: y[i] / 10 + tj * 500, good: good[i], src: src[i], band: pick(band, 8), deep: pick(deep, 6).map(v => v / 10), sky: pick(sky, 51).map(v => v * 1.5) };
}
// This grid begins after both of New York's clock changes. One offset per
// date is enough for all 330 samples, including the solstices.
const offsets = Array.from({length:DAYS}, (_,i)=>utcOffset(YEAR,i+1,720));
const H = (T1-T0)/STEP;
function samples(A, day) {
  const cache = A.samples ??= [];
  if (cache[day]) return cache[day];
  const grid = new Uint8Array(H);
  const r = [];
  let a = null, n = 0;
  for(let m=T0-60;m<T1;m+=STEP){
    const s=sunAt(day,m);
    const status=s.alt<.3 ? 0 : A.sky[Math.max(0,Math.min(50,Math.round((s.az-55)/5)))] < s.alt ? 2 : 1;
    if(m>=T0) grid[(m-T0)/STEP]=status;
    if(status===2){ n+=STEP; a??=m; }
    else if(a!==null){ if(m-a>=9) r.push([a,m]); a=null; }
  }
  if(a!==null && T1-a>=9) r.push([a,T1]);
  return cache[day]={grid,n,r};
}
function modelLink(A,day,min,flood='',rate=0,year=YEAR,overview=false) {
  const x=Math.round(A.x), y=Math.round(A.y), d=Math.round(Math.max(230,A.hgt*4));
  return './#'+[x,y,overview?Math.max(1800,d):d,overview?0:20,overview?90:34,0,day,Math.round(min),flood?'f~'+flood:'f',year,rate,A.bin,x,y].join(',');
}
const list = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const when = q => !q.r.length ? 'almost no direct sun' : 'direct sun ' + (q.r.length > 3 ? `off and on from ${hm(q.r[0][0])} to ${hm(q.r.at(-1)[1])}` : list(q.r.map(s => `from ${hm(s[0])} to ${hm(s[1])}`)));
function rank(P, v) { let lo = 0; while (lo < P.length && P[lo] < v) lo++; let hi = lo; while (hi < P.length && P[hi] <= v) hi++; return (lo + hi) / 2 / (P.length - 1) * 100; }
function than(P, v) { const r = Math.round(rank(P, v) / 5) * 5; return r > 55 ? `more than at ${Math.min(95, r)}% of the city’s buildings` : r < 45 ? `less than at ${Math.min(95, 100 - r)}% of the city’s buildings` : 'close to the middle for the city’s buildings'; }
function chart(A) {
  const c=$('#sun'), g=c.getContext('2d'), im=g.createImageData(DAYS,H);
  const colors=[[10,12,18],[70,96,127],[255,198,41]];
  c.width=DAYS; c.height=H;
  for(let d=0;d<DAYS;d++){
    const {grid}=samples(A,d+1);
    for(let q=0;q<H;q++){
      const k=colors[grid[q]], o=(q*DAYS+d)*4;
      im.data[o]=k[0]; im.data[o+1]=k[1]; im.data[o+2]=k[2]; im.data[o+3]=255;
    }
  }
  g.putImageData(im,0,0);
  const cap=$('#cap'), plot=$('.plot'), readout=$('#reading'), link=$('#seeLight');
  const dates=[...document.querySelectorAll('[data-day]')];
  const state=['Sun is down','In shade','Direct sun'];
  const date = $('#sunDate'), time = $('#sunTime');
  function pin() {
    pinned=[day,row];
    const url=new URL(location.href);
    url.searchParams.set('light',dateValue(YEAR,day)+'T'+clockValue(T0+row*STEP));
    if (url.href!==location.href) history.replaceState(history.state,'',url);
    $('#copy').textContent='Copy link';
  }
  let day, row, pinned;
  function show(d,q) {
    d=Math.max(1,Math.min(DAYS,d)); q=Math.max(0,Math.min(H-1,q));
    if(document.activeElement!==date) date.value=dateValue(YEAR,d);
    if(document.activeElement!==time) time.value=clockValue(T0+q*STEP);
    if(day===d && q===row) return;
    const result=samples(A,d), min=T0+q*STEP;
    if(d!==day) {
      cap.textContent=(YEAR===now.year && d===now.day?'Today, ':'')+dateOf(d)+' · '+when(result);
      plot.style.setProperty('--day',(d-.5)/DAYS);
      for(const b of dates) b.setAttribute('aria-pressed',String(+b.dataset.day===d));
    }
    day=d; row=q;
    plot.style.setProperty('--time',100*(row+.5)/H+'%');
    readout.textContent=hm(min)+' · '+state[result.grid[row]];
    c.setAttribute('aria-valuenow',day);
    c.setAttribute('aria-valuetext',dateOf(d)+' '+readout.textContent);
    link.href=modelLink(A,day,min);
  }
  function pickDay(d, save=true){
    const {r}=samples(A,d);
    const longest=r.reduce((a,b)=>b[1]-b[0]>a[1]-a[0]?b:a,[720,720]);
    show(d,Math.round(((longest[0]+longest[1])/2-T0)/STEP));
    if (save) pin();
  }
  for (const b of dates) b.onclick=()=>pickDay(+b.dataset.day);
  if (shared) show(shared.day,shared.row);
  else pickDay(now.day,false);
  pinned=[day,row];
  date.onchange = () => {
    if (!date.validity.valid) return;
    const [year,m,d]=date.value.split('-').map(Number);
    show(dayNumber(year,m,d),row);
    pin();
  };
  time.onchange = () => {
    if (!time.validity.valid) return;
    show(day, Math.round((time.valueAsNumber/60000-T0)/STEP));
    pin();
  };
  date.onblur=()=>{date.value=dateValue(YEAR,day);};
  time.onblur=()=>{time.value=clockValue(T0+row*STEP);};
  const move=e=>{
    const r=c.getBoundingClientRect();
    show(1+Math.floor((e.clientX-r.left)/r.width*DAYS),Math.floor((e.clientY-r.top)/r.height*H));
  };
  // A vertical scroll through the chart must not change the shared selection.
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId); move(e);};
  c.onpointerup=e=>{move(e); pin();};
  c.onpointercancel=()=>show(...pinned);
  c.onpointerleave=e=>{if(e.pointerType==='mouse') show(...pinned);};
  c.onpointermove=e=>{if(e.pointerType==='mouse'||c.hasPointerCapture(e.pointerId)) move(e);};
  c.onkeydown=e=>{
    const delta={ArrowLeft:-1,ArrowRight:1,PageUp:-30,PageDown:30,Home:1-day,End:DAYS-day};
    const step=e.shiftKey?20:5;
    if(Object.hasOwn(delta,e.key)) show(day+delta[e.key],row);
    else if(e.key==='ArrowUp'||e.key==='ArrowDown') show(day,row+(e.key==='ArrowUp'?-step:step));
    else return;
    pin();
    e.preventDefault();
  };
}
function draw(A, city, man) {
  const [addr, nameOnFile, , arch, style, , hd, bbl, units, folks, fk] = A.row, nm = towerNotes[A.bin]?.[0] || nameOnFile, name = ord(tc(addr)), boro = BORO[Math.floor(A.bin / 1e6)], cl = man.classes[A.cls] || '', kind = cl === 'H8' ? 'Dormitory' : cl === 'I6' ? 'Nursing home' : CL[cl[0]] || '', S = samples(A, dayOf(5, 21)), W = samples(A, dayOf(11, 21)), wet = A.band.filter(Boolean).length, jail = +bbl === 2026050040;
  document.title = `${name} | The (not so) big city`;
  const people = fk === 5 ? '' : folks ? `About ${folks.toLocaleString()} ${folks === 1 ? 'person lives' : 'people live'} here${fk === 1 ? ' when it’s full' : ''}` : '';
  const deep = i => { const v = A.deep[i] * 3.28084; return v < .9 ? 'Water at its walls, under a foot' : `Water at its walls, up to about ${Math.round(v)} f${Math.round(v) === 1 ? 'oot' : 'eet'}`; }, say = (b, i) => !b ? 'Not mapped at its walls' : b === 3 ? deep(i - 2) : b === 2 ? 'A foot or more at its walls' : '4 inches to a foot at its walls';
  const now3d = modelLink(A,now.day,Math.max(600,Math.min(960,now.min)),'',1,now.year), facts = [['Height', `${ft(A.hgt)} feet`]]; if (A.floors) facts.push(['Floors', String(A.floors)]); if (units > 0) facts.push(['Homes on the lot', units.toLocaleString()]);
  if (A.year > 1700 && !jail) facts.push([A.year < 1950 ? 'Year on file' : 'Built', A.year < 1950 ? `${A.year}. City records are very unreliable before the mid-20th century` : String(A.year)]); if (arch && !/determin/i.test(arch)) facts.push(['Architect', arch]); if (style && !/determin/i.test(style)) facts.push(['Style', style]); if (A.lms.length) facts.push(['Landmark', `${A.lms[0][0]}, designated ${designated(A.lms[0][1])}${hd && !/individual/i.test(hd) ? '. ' + hd : ''}`]); else if (hd) facts.push(['Landmark', hd]); if (A.lms[0]?.[3] && !(arch && !/determin/i.test(arch))) facts.push(['Architect and style', A.lms[0][3].replace(' · ', '. ')]);
  const here = placeRows(A.here), W8 = A.where, spots = [];
  if (W8) { const [n, cd, cc, pct, sd, es, ms, ev, low] = W8; if (n) spots.push(['Neighborhood', n]); if (cd && cd % 100 < 20) spots.push(['Community board', `${BORO[Math.floor(cd / 100)].replace(/^the /, '')} ${cd % 100}`]); if (cc) spots.push(['City Council district', String(cc)]); if (pct) spots.push(['Police precinct', ord2(pct)]); if (sd) spots.push(['School district', String(sd)]); if (es) spots.push(['Elementary school zone, 2024–25', es]); if (ms) spots.push(['Middle school zone, 2024–25', ms]); if (ev) spots.push(['Hurricane evacuation zone', (/[1-6]/.test(ev) ? `Zone ${ev}` : 'Not in a zone') + (low ? `. Part of the building is in Zone ${low}` : '')]); }
  const M = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'], dl = a => `<dl>${a.map(r => `<dt>${r[3] ? `<a href="${modelLink(A,now.day,780,r[3],0,now.year)}">${esc(r[0])}</a>` : esc(r[0])}</dt><dd${r[2] ? ' class="wet"' : ''}>${esc(r[1])}</dd>`).join('')}</dl>`;
  const title = nm ? placeName(tc(nm)) : A.here?.length===1 ? A.here[0][1] : '';
  const neighborhood = modelLink(A,now.day,780,'',0,now.year,true);
  $('#page').innerHTML = `<div class="addressHead"><div><h1>${esc(name)}</h1><p class="sub">${title ? `<strong>${esc(title)}</strong>` : ''}${esc([boro.replace(/^the /, 'The '), kind].filter(Boolean).join(' · '))}</p></div>
<a class="locator" href="${neighborhood}" aria-label="See the neighborhood from above" title="See the neighborhood from above"><img src="city.svg" width="160" height="160" alt=""><i style="left:${A.x/480}%;top:${100-A.y/480}%"></i></a>
<p class="acts"><a href="${now3d}">See it in the model</a><button id="copy">Copy link</button></p></div>
<nav id="sections" aria-label="On this page"><a href="#sunlight">Sunlight</a><a href="#floods">Floods</a><a href="#building">Building</a>${spots.length ? '<a href="#districts">Districts</a>':''}<a href="#plans">Plans</a><a href="#top" aria-label="Back to top">↑</a></nav>
<h2 id="sunlight">Sun at the front</h2>${A.good ? `<p>On June 21, the front of this building gets ${S.n ? span(S.n)+' of' : 'no'} direct sun if the sky is clear, ${than(city.pct.jun, S.n)}. On Dec. 21, it gets ${W.n < 8 ? `none. Neither do the fronts of about ${Math.round(city.pct.dec.filter(v => v < 8).length / city.pct.dec.length * 100)}% of the city’s buildings` : span(W.n) + ', ' + than(city.pct.dec, W.n)}.</p>
<figure><div class="dates" role="group" aria-label="Choose a day">${YEAR===now.year?`<button data-day="${now.day}">Today</button>`:`<a href="address.html?t=${A.k}&b=${A.bin}#sunlight">Today</a>`}<button data-day="${dayOf(5,21)}">June 21</button><button data-day="${dayOf(11,21)}">Dec. 21</button></div>
<div class="sunFields"><label>Date<input type="date" id="sunDate" min="${YEAR}-01-01" max="${YEAR}-12-31" required></label><label>New York time<input type="time" id="sunTime" min="04:45" max="21:12" required></label></div>
<figcaption id="cap"></figcaption><div class="plot"><canvas id="sun" tabindex="0" role="slider" aria-label="Sun at the front, day of year" aria-valuemin="1" aria-valuemax="${DAYS}" aria-describedby="sunHelp"></canvas>${[6, 9, 12, 15, 18, 21].map(h => `<span class="hr" style="top:${(h * 60 - T0) / (T1 - T0) * 100}%">${h === 12 ? 'Noon' : (h % 12) + (h < 12 ? ' a.m.' : ' p.m.')}</span>`).join('')}<span class="now"></span><span class="sun-point"></span></div><div class="mo" aria-hidden="true">${M.map((m, i) => `<span style="--d:${new Date(Date.UTC(YEAR, i + 1, 0)).getUTCDate()}">${m}</span>`).join('')}</div>
<div class="readout"><strong id="reading"></strong><a id="seeLight">See this time in 3D ↗</a></div>
<p class="note" id="sunHelp">Pick a point or enter a time. The chart samples every three minutes. Arrow keys move by day or by 15 minutes. Copy link saves your selection.</p>
<ul class="key"><li><i style="background:var(--sun)"></i>Direct sun</li><li><i style="background:var(--shade)"></i>In the shade of a building or a hill</li><li><i style="background:#0a0c12;outline:1px solid #666"></i>Sun is down</li></ul></figure><p class="note">Worked out for a spot at eye level just outside the wall facing the nearest street. Trees, awnings, elevated tracks and buildings in New Jersey aren’t counted, so the true hours can be shorter.</p>` : '<p>The model has no clear spot in front of this building to measure from.</p>'}
<h2 id="floods">Flooding</h2><p>${wet ? `${wet === 8 ? 'All eight' : ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][wet] + ' of the eight'} mapped floods in the model ${wet === 1 ? 'reaches' : 'reach'} this building’s walls.` : 'None of the eight mapped floods in the model reaches this building’s walls.'} Select a flood to see its extent in the model.</p>${dl(FL.map((f, i) => [f[1], say(A.band[i], i), A.band[i],f[0]]))}<p class="note">The city and federal maps show where water could stand outside. They don’t show basements, backed-up drains or whether water got indoors. Depths given in feet are this model’s estimates. Check the city’s <a href="https://www.floodhelpny.org/">flood help site</a> or an insurer before making a decision.</p>
<h2 id="building">${people || 'The building'}</h2>${people ? `<p>${fk === 1 ? 'It was finished after the 2020 census, so this multiplies its homes by the people per home nearby.' : fk === 4 ? 'Nearly all of them are in jail. The count is from the 2020 census.' : `The 2020 census counts people by block. This model shares each block’s count among its buildings, mostly by number of homes${fk === 2 ? ', and counts student housing' : fk === 3 ? ', and counts the nursing home' : ''}.${units >= 10 && folks < units * .2 ? ' This number is low for the homes on file. The building may have been mostly empty when the census was taken.' : ''}`}</p>` : ''}${dl(facts)}${here.length ? `
<h2>In this building</h2>${dl(here)}<p class="note">From public lists of schools, houses of worship, arts venues, libraries, colleges and hospitals. The lists aren’t complete, and places move and close.</p>` : ''}${spots.length ? `
<h2 id="districts">Neighborhood and districts</h2>${dl(spots)}<p class="note">School zones are the latest the city has published, for the 2024–25 school year. Confirm a zone with the city’s <a href="https://schoolsearch.schools.nyc/">school search</a> and an evacuation zone with its <a href="https://maps.nyc.gov/hurricane/">zone finder</a>.</p>` : ''}
<h2 id="plans">Plans and zoning</h2><div id="planned"><p>Loading the city’s planning records.</p></div>
<footer><p>These figures are estimates from public surveys and maps. <a href="method.html#address-pages">How they’re worked out</a></p>${bbl ? `<p><a href="https://zola.planning.nyc.gov/bbl/${bbl}">City property record</a></p>` : ''}${A.lms[0]?.[2] ? `<p><a href="${esc(A.lms[0][2])}">Landmark designation report</a></p>` : ''}</footer>`;
  if(U.has('alias')) {
    // Display only names we can verify against this building in our own index.
    index('aliases').then(rows=>{
      const other=rows.find(h=>h.bin===A.bin && h.name===U.get('alias'));
      if(!other) return;
      const note=document.createElement('p');
      note.className='note';
      note.textContent=other.name+' is another address for this building. The city lists '+name+' on the tax lot.';
      $('#page .sub').after(note);
    }).catch(()=>{});
  }
  const anchors = [...document.querySelectorAll('#sections a:not([href="#top"])')];
  const sections = anchors.map(a=>$(a.hash));
  let active=-1, frame;
  function sectionUI() {
    frame=0;
    let i=0;
    while(i+1<sections.length && sections[i+1].getBoundingClientRect().top<=80) i++;
    if(innerHeight+scrollY>=document.documentElement.scrollHeight-2) i=sections.length-1;
    if(i===active) return;
    anchors[active]?.removeAttribute('aria-current');
    anchors[i].setAttribute('aria-current','location');
    active=i;
  }
  addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(sectionUI);},{passive:true});
  addEventListener('resize',sectionUI);
  if (A.good) chart(A);
  if (sections.some(el=>'#'+el.id===location.hash)) $(location.hash).scrollIntoView();
  sectionUI();
  planned(A);
  let copyTimer;
  $('#copy').onclick = async e => {
    try {
      await navigator.clipboard.writeText(location.href);
      clearTimeout(copyTimer);
      e.target.textContent = 'Copied';
      copyTimer=setTimeout(()=>e.target.textContent='Copy link',2200);
    } catch { prompt('Copy this link', location.href); }
  };
}
// ---------- proposals in public review within a 10-minute walk, and floor area the zoning allows here that nobody has built
async function planned(A) {
  const box = $('#planned'); try {
    const [v, z] = await Promise.all([rows('review.bin'), rows('rights.bin?v=9cb1a5a2')]), i = z.bin.indexOf(A.bin), sq = n => rounded(n).toLocaleString() + ' square feet';
    const far = p => p.r.some(r => inside(A.x, A.y, r)) ? 0 : Math.hypot(p.x - A.x, p.y - A.y), list = v.p.map(p => [far(p), p]).filter(q => q[0] < 800).sort((a, b) => a[0] - b[0]).slice(0, 5);
    const plan = ([d, p]) => { const what = planFacts(p).find(r => r[0] === 'Plan'), next = p.next && ` Next: ${esc(dated(p.next[0]))}.`; return `<li><a href="${planPage(p)}"><strong>${esc(short(p))}</strong></a>${d ? `, about ${d < 161 ? 'a tenth of a mile or less' : (d / 1609).toFixed(1) + ' miles'} away` : ', which takes in this spot'}. ${esc(stage(p))}.${what ? ` ${esc(what[1])}${/[.]$/.test(what[1]) ? '' : '.'}` : ''}${next || ''}</li>`; };
    box.innerHTML = `${list.length ? `<p>Proposals within half a mile that are in public review or about to enter it, as of ${dated(v.read)}:</p><ul class="plans">${list.map(plan).join('')}</ul>` : `<p>No proposal within half a mile was in public review or about to enter it on ${dated(v.read)}.</p>`}${i >= 0 ? `<p>The zoning here (${esc(z.zones[z.z[i]])}) allows about ${sq(z.allow[i])} of floor area on this lot. ${z.built[i] ? `About ${sq(z.built[i])} is built` : 'Nothing is built'}, which leaves about ${sq(z.free[i])} unused.</p>` : ''}<p class="note">Proposals come from <a href="https://zap.planning.nyc.gov/projects">City Planning’s records</a>. ${i >= 0 ? 'Unused zoning is an estimate from the city’s tax-lot file. Height limits, or rights already sold to a neighbor, can leave less.' : 'The model lists unused zoning only for private lots with room for 10,000 square feet or more.'} <a href="method.html#plans-and-zoning">How it’s worked out</a></p>`;
  } catch { box.innerHTML = '<p>The planning records couldn’t load. Try reloading the page.</p>'; }
}
// ---------- finding another address
const q=$('#find input'), res=$('#res'), cache=new Map();
let turn=0, hits=[], cur=-1, timer, remote;
function index(key) {
  if(!cache.has(key)){
    if(cache.size>=8) cache.delete(cache.keys().next().value);
    const request=rows('search/'+key+'.bin').then(data=>data.map(row=>{
      if(key==='aliases') return alternate(row);
      const place=key==='places', named=place||key==='names';
      const [label,x,y,bin,,address]=place?[row[0],...row.slice(3)]:row;
      const borough=BORO[Math.floor(bin/1e6)]?.replace(/^the /,'') || '';
      const name=named ? placeName(label) : ord(tc(label));
      const meta=[place && kindOf(row[1],row[2]),named && address && ord(tc(address)),borough].filter(Boolean).join(' · ');
      return {name,x,y,bin,meta,match:normalize(name+' '+borough),title:normalize(name)};
    })).catch(err=>{ cache.delete(key); throw err; });
    cache.set(key,request);
  }
  return cache.get(key);
}
function reset() {
  clearTimeout(timer);
  remote?.abort();
  turn++;
  cur=-1; hits=[];
  q.removeAttribute('aria-activedescendant');
  q.setAttribute('aria-expanded','false');
  res.replaceChildren();
}
function note(text) {
  const p=document.createElement('p');
  p.textContent=text;
  res.replaceChildren(p);
  q.setAttribute('aria-expanded','true');
}
async function go(h) {
  reset();
  const id=turn;
  note('Finding the address…');
  // Search coordinates can fall across a tile boundary. Check only the
  // building-number column before navigating. The page loads the details.
  for(const [di,dj] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]) {
    const k=(Math.floor(h.x/500)+di)+'-'+(Math.floor(h.y/500)+dj);
    try {
      const b=await unzip('a/'+k+'.bin');
      if(id!==turn) return;
      const n=new Uint32Array(b,0,1)[0];
      if(new Uint32Array(b,4,n).includes(h.bin)) {
        location.href='address.html?t='+k+'&b='+h.bin+(h.alias?'&alias='+encodeURIComponent(h.name):'');
        return;
      }
    } catch { if(id!==turn) return; }
  }
  note('No address page found for this building. Try another place.');
}
function light(i) {
  res.querySelector('[aria-selected=true]')?.setAttribute('aria-selected','false');
  cur=i;
  const e=res.children[i];
  if(e){ e.setAttribute('aria-selected','true'); e.scrollIntoView({block:'nearest'}); q.setAttribute('aria-activedescendant',e.id); }
}
async function look(){
  remote?.abort();
  const my=++turn, value=q.value.trim(), v=normalize(value), number=/^\d+[a-z]+\d/.test(v)?null:v.match(/^\d+/)?.[0];
  if(v.length<3) return;
  const short=v.replace(/ (?:the )?(?:manhattan|bronx|brooklyn|queens|staten island)$/,'');
  const aliases=Object.entries(nicknames).find(([name,terms])=>terms.includes(short) || normalize(name)===short);
  const titles=aliases ? [normalize(aliases[0]),...aliases[1]] : [];
  const suffix=v.slice(short.length).replace(/^ the /,' ');
  const school=schoolQuery(v);
  const keys=number && !aliases?[Number(number)%100]:['places','names'];
  if(number && !aliases && v.includes(' ')) keys.push('aliases');
  if(number && !aliases && /[a-z]{3}/.test(v)) keys.push('places');
  const lists=await Promise.allSettled(keys.map(index));
  if(my!==turn) return;
  const seen=new Set(), candidates=[];
  const landmark=h=>titles.length && titles.includes(h.title) && (!suffix || h.match.endsWith(suffix));
  for(const [i,result] of lists.entries()){
    if(result.status!=='fulfilled') continue;
    for(const h of result.value){
      const start=h.match.indexOf(v);
      if(start===0 || landmark(h) || h.plain?.startsWith(v) || (start>0 && (keys[i]==='names' || keys[i]==='places')) || school?.(h.title,h.bin)) candidates.push(h);
    }
  }
  const rank=h=>landmark(h)?-1:h.title===v?0:h.match.startsWith(v)?1:2;
  hits=candidates.sort((a,b)=>rank(a)-rank(b)||a.match.indexOf(v)-b.match.indexOf(v)||a.name.length-b.name.length)
    .filter(h=>!seen.has(h.bin)&&seen.add(h.bin)).slice(0,8);
  // A city address can point to a building with a different lot address.
  // Use only results with a building identifier. go() verifies it in the model.
  if(!hits.length && number && v.includes(' ')) {
    note('Checking NYC addresses…');
    remote=new AbortController();
    try {
      const city=await cityAddresses(value,AbortSignal.any([remote.signal,AbortSignal.timeout(6000)]));
      if(my!==turn) return;
      hits=city.filter(r=>r.bin && !seen.has(r.bin) && seen.add(r.bin))
        .map(r=>({...r,...PJ(...r.coords),meta:[r.meta,'NYC address'].filter(Boolean).join(' · ')}));
    } catch {
      if(my!==turn) return;
      return note('The city address service is unavailable. Try a building name or the address on the tax lot.');
    }
  }
  if(!hits.length) return note(lists.some(r=>r.status==='rejected')?'The list didn’t load. Try again.':'No match. Try a street number and name, or a school or venue.');
  res.innerHTML=hits.map((h,i)=>`<button type="button" id="h${i}" role="option" aria-selected="false" tabindex="-1">${esc(h.name)}<small>${esc(h.meta)}</small></button>`).join('');
  q.setAttribute('aria-expanded','true');
  [...res.children].forEach((b,i)=>{const hit=hits[i]; b.onclick=()=>go(hit);});
}
q.oninput=()=>{reset();timer=setTimeout(look,/^\d/.test(q.value.trim())?250:150);};
q.onkeydown=e=>{
  if(e.key==='Escape') return reset();
  if(e.key!=='ArrowDown' && e.key!=='ArrowUp') return;
  e.preventDefault();
  if(hits.length) light(e.key==='ArrowDown'?(cur+1)%hits.length:cur<=0?hits.length-1:cur-1);
};
$('#find').onsubmit=async e=>{
  e.preventDefault();clearTimeout(timer);
  if(!hits.length) {
    if(normalize(q.value).length<3) return note('Type at least three letters or numbers.');
    const pending=look(), expected=turn;
    await pending;
    if(turn!==expected) return;
  }
  if(hits.length) go(hits[Math.max(0,cur)]);
};
document.addEventListener('keydown',e=>{
  if(e.key==='/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches('input,textarea,select')){
    e.preventDefault(); q.focus(); q.select();
  }
});
res.onmousedown=e=>e.preventDefault();
document.addEventListener('pointerdown',e=>{ if(!$('#find').contains(e.target)) reset(); });
$('#find').onfocusout=e=>{ if(!$('#find').contains(e.relatedTarget)) reset(); };
// ---------- start
const U = new URLSearchParams(location.search), k = U.get('t') || '', bin = +U.get('b');
if (!/^\d+-\d+$/.test(k) || !bin) $('#page').innerHTML = '<h1>Any address in New York City</h1><p>Type a house number and street, school or venue above to see how much sun it gets, which mapped floods reach it and about how many people live there.</p>';
else Promise.all([load(k, bin), fetch('a/city.json').then(r => r.json()), fetch('manifest.json').then(r => r.json())]).then(([A, c, m]) => { if (!A) throw Error('none'); draw(A, c, m); }).catch(e => { console.error(e); $('#page').innerHTML = '<h1>This page didn’t load</h1><p>The building may not be in the model, or the connection dropped. Try again, or search for the address above.</p>'; });
