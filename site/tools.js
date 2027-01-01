// Ways of looking: the view from a window or roof, the sun at one spot, the city by year built, places to start and saving a picture.
import * as THREE from './vendor/three.module.min.js';
const C0 = 24000, RAD = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), v3 = (x, y, z) => new THREE.Vector3(x, y, z), $ = s => document.querySelector(s);
export function tools(X) {
  const { R, U, st, scene, objs, Lw, pass, lodBoxes, applyCam, groundZ, setWalk, select, notify, hashSoon, closeMenus, poke, esc, ft, hm, sunOn, YEAR, clock, canvas, small, go, leave } = X, me = { past: 0 };
  // ---------- measuring the scene itself: how far it is to whatever lies in each direction from a point
  const eye = new THREE.PerspectiveCamera(90, 1, .15, 40000);
  function look(p, d, up, n, trees) {
    eye.position.set(p.x - C0, p.y - C0, p.z); eye.up.copy(up); eye.lookAt(eye.position.x + d.x, eye.position.y + d.y, eye.position.z + d.z); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
    U.uCam.value.copy(eye.position); lodBoxes(1); pass('pick'); if (!trees) for (const m of objs) if (/tree|grove|bush/.test(m.kind)) m.layers.mask = 0;
    const T = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), b = new Uint8Array(n * n * 4); Lw.value = 1; R.setRenderTarget(T); R.setClearColor(0, 0); R.clear(); R.render(scene, eye); R.readRenderTargetPixels(T, 0, 0, n, n, b); R.setRenderTarget(null); T.dispose();
    applyCam(); poke(); return { b, n, m: eye.matrixWorldInverse.clone() };
  }
  const dist = (b, i) => (b[i] + b[i + 1] * 256 + b[i + 2] * 65536 + b[i + 3] * 16777216) / 50;
  const below = (x, y, z) => { const q = look({ x, y, z }, v3(0, 0, -1), v3(0, 1, 0), 3), d = dist(q.b, 16); return d ? z - d : groundZ(x, y); };
  // ---------- the view from a window or a roof
  me.perch = async (h, t) => {
    const n = h.n || { x: 0, y: 0, z: 1 }, roof = n.z > .6, I = t?.tile?.info, i = t?.id, base = I ? I.base[i] / 20 : 0, gr = I ? base + I.gr[i] / 20 : groundZ(h.x, h.y), floors = I ? (I.fl[i] & 65535) / 10 : 0; let x = h.x, y = h.y, z = h.z + 1.7;
    if (!roof) { const l = Math.hypot(n.x, n.y) || 1; x += n.x / l * .55; y += n.y / l * .55; z = Math.max(h.z, groundZ(x, y) + 1.6); }
    const top = roof ? h.z : below(h.x - n.x * .9, h.y - n.y * .9, 700), hgt = I ? base + I.top[i] - gr : top - gr, per = floors > 1 ? clamp(hgt / floors, 2.6, 6) : 3.2;
    select(null); st.pinfo = { gr, per, floors, roof, top }; if (st.walk) setWalk(false); if (!roof) { st.az = (Math.atan2(n.x, n.y) / RAD + 360) % 360; } setWalk(true, { x, y, z }); st.look = roof ? -6 : -8; say(); hashSoon(); poke();
  };
  me.height = up => {
    if (st.pz == null) return; const p = st.pinfo || (st.pinfo = { gr: groundZ(st.ex, st.ey), per: 3.2, floors: 0, roof: false, top: 1e3 }); if (p.lo === undefined) p.lo = below(st.ex, st.ey, st.pz + .2) + 1.65;
    let z = st.pz + up * p.per; if (z < p.lo) { const g = below(st.ex, st.ey, st.pz + .2) + 1.65; z = Math.max(z, p.lo = g); } if (z > p.top + 1.7 && up > 0) z = Math.max(st.pz, p.top + 1.7); st.pz = z; say(); hashSoon(); poke();
  };
  function say() {
    const on = st.walk && st.pz != null; $('#whp').hidden = !on; $('#wh').classList.toggle('perch', on); if (!on) return; const p = st.pinfo || {}, up = Math.max(0, st.pz - (p.gr ?? groundZ(st.ex, st.ey))), roof = p.roof || p.top && st.pz > p.top + .5, f = p.floors > 1 ? Math.floor((up - .3) / p.per) + 1 : 0, th = k => k + (k % 100 > 10 && k % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] || 'th');
    $('#whp b').textContent = roof ? `The roof, ${ft(up)} feet up` : f > 1 ? `About the ${th(f)} floor, ${ft(up)} feet up` : `${ft(up)} feet up`;
  }
  me.say = say; $('#hiF').onclick = () => me.height(1); $('#loF').onclick = () => me.height(-1); $('#sunHere').onclick = () => sunCard({ x: st.ex, y: st.ey, z: st.pz ?? groundZ(st.ex, st.ey) + 1.5 }, st.pz != null ? 'at this window' : 'here');
  addEventListener('keydown', e => { if (st.pz == null || !st.walk || e.metaKey || e.ctrlKey || e.target.matches('input,select')) return; if (e.code === 'ArrowUp' || e.code === 'KeyW') me.height(1); else if (e.code === 'ArrowDown' || e.code === 'KeyS') me.height(-1); });
  // ---------- direct sun at one spot, from what stands around it
  function horizon(p) {
    const Z = v3(0, 0, 1), F = [v3(0, 1, 0), v3(1, 0, 0), v3(0, -1, 0), v3(-1, 0, 0)].map(d => ({ d, ...look(p, d, Z, 256) })); F.push({ d: Z, ...look(p, Z, v3(0, 1, 0), 256) }); const q = v3();
    return d => { let f = F[0], s = -2; for (const g of F) { const k = g.d.dot(d); if (k > s) { s = k; f = g; } } q.copy(d).transformDirection(f.m); const x = clamp((q.x / -q.z * .5 + .5) * f.n | 0, 0, f.n - 1), y = clamp((q.y / -q.z * .5 + .5) * f.n | 0, 0, f.n - 1); return dist(f.b, (y * f.n + x) * 4) > 0; };
  }
  const toward = s => v3(Math.sin(s.az) * Math.cos(s.alt), Math.cos(s.az) * Math.cos(s.alt), Math.sin(s.alt));
  me.sunAt = p => { // minutes of direct sun by day, in steps
    const hit = horizon(p), lit = (day, m) => { const s = sunOn(day, m); return s.alt < .004 ? 0 : hit(toward(s)) ? 1 : 2; };
    const day = d => { let n = 0, up = 0, a = null; const runs = []; for (let m = 200; m < 1300; m += 4) { const k = lit(d, m); if (k) up += 4; if (k === 2) { n += 4; if (a === null) a = m; } else if (a !== null) { runs.push([a, m]); a = null; } } return { n, up, runs }; };
    let open = 0; const N = 3000; for (let i = 0; i < N; i++) { const z = (i + .5) / N, r = Math.sqrt(1 - z * z), a = i * 2.399963; if (!hit(v3(r * Math.cos(a), r * Math.sin(a), z))) open++; } return { lit, day, open: open / N };
  };
  const span = n => { const h = Math.floor(n / 60), m = Math.round(n % 60 / 5) * 5, H = m === 60 ? h + 1 : h, M = m === 60 ? 0 : m; return [H ? `${H} hour${H > 1 ? 's' : ''}` : '', M ? `${M} minutes` : ''].filter(Boolean).join(' ') || 'None'; };
  function sunCard(p, where) {
    select(null); const s = me.sunAt(p), dayOf = (m, d) => Math.round((Date.UTC(YEAR(), m, d) - Date.UTC(YEAR(), 0, 0)) / 864e5), now = s.day(st.day), rows = [[clock.today() ? 'Today' : 'This day', now], ['June 21', s.day(dayOf(5, 21))], ['Dec. 21', s.day(dayOf(11, 21))]], big = now.runs.filter(r => r[1] - r[0] >= 12).slice(0, 4), C = $('#card');
    C.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>Direct sun ${esc(where)}</h2><p class="sub">If the sky is clear</p><dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1].n ? `${span(r[1].n)} of ${span(r[1].up)}` : 'None'}</dd>`).join('')}${big.length ? `<dt>When</dt><dd>${big.map(r => `${hm(r[0])} to ${hm(r[1])}`).join('<br>')}</dd>` : ''}<dt>Open sky</dt><dd>${Math.round(s.open * 100)}% of the sky is in view</dd></dl><canvas id="sunYear" width="292" height="150" role="img" aria-label="Direct sun by hour through the year"></canvas><div class="ends"><span>Jan.</span><span>April</span><span>July</span><span>Oct.</span><span>Dec.</span></div>${[['#ffcf46', 'Direct sun'], ['#4c6072', 'Daylight, in shade'], ['#16222e', 'Night']].map(k => `<div class="k"><i style="background:${k[0]}"></i>${k[1]}</div>`).join('')}<p class="how">Worked out from the model’s buildings, bridges and ground, about five feet up. Trees and sheds aren’t counted. Clock times jump an hour when daylight time starts and ends.</p>`;
    const g = $('#sunYear').getContext('2d'), W = 292, H = 150, a = 300, b = 1260; for (let i = 0; i < 73; i++) for (let j = 0; j < 80; j++) { const k = s.lit(Math.min(1 + i * 5, 365), a + (j + .5) * (b - a) / 80); g.fillStyle = ['#16222e', '#4c6072', '#ffcf46'][k]; g.fillRect(i * W / 73, H - (j + 1) * H / 80, W / 73 + .5, H / 80 + .5); }
    g.font = '600 11px "Helvetica Neue",Helvetica,Arial,sans-serif'; g.textBaseline = 'middle'; for (const [m, t] of [[540, '9 a.m.'], [720, 'Noon'], [900, '3 p.m.'], [1080, '6 p.m.']]) { const y = H - (m - a) / (b - a) * H; g.fillStyle = '#0c151d40'; g.fillRect(0, y, W, 1); g.lineWidth = 3; g.strokeStyle = '#101922cc'; g.strokeText(t, 5, y); g.fillStyle = '#f9f8f2'; g.fillText(t, 5, y); } g.fillStyle = '#ffffffcc'; g.fillRect((st.day - .5) / 365 * W, 0, 1.5, H);
    C.hidden = false; C.scrollTop = 0; $('#card .x').onclick = () => select(null); return s;
  }
  me.sunCard = sunCard;
  // ---------- buildings standing today, by the year they went up
  let yrs = null, run = 0, y = 2027; const LAST = new Date().getFullYear();
  me.year = v => { // 0 or this year for today
    const was = me.past; me.past = v && v < LAST ? clamp(v, 1800, LAST) : 0; U.uYr.value = me.past || 9999; if (me.past) y = me.past; if (!was !== !me.past) X.pastMode(!!me.past); $('#yrb').hidden = !me.past; if (me.past) { const k = Math.floor(me.past); $('#yr').value = k; $('#yrn').textContent = k; if (yrs) $('#yrc').textContent = `${yrs.n[k - 1800].toLocaleString()} of today’s buildings`; } X.redraw(); hashSoon(); poke();
  };
  me.loadYears = async () => { if (!yrs) yrs = await (await fetch('years.json')).json(); };
  const play = on => { run = on ? 1 : 0; $('#yrp').textContent = on ? 'Pause' : 'Play'; };
  let told = 0;
  me.tick = el => { if (st.walk && st.pz != null && !st.pinfo && (told += el) > .5) { told = 0; say(); } if (!run || !me.past) return; y += el * (y < 1880 ? 14 : 7); if (y >= LAST) { play(0); me.year(LAST - .001); return; } me.year(y); };
  me.grow = async (v = 1800, p = true) => { leave(); await me.loadYears().catch(() => { }); me.year(v); play(p); };
  $('#yrGo').onclick = () => me.grow(1800); $('#yrp').onclick = () => { if (!run && me.past > LAST - 1) me.year(1800); play(!run); }; $('#yr').oninput = e => { play(0); me.year(Math.min(+e.target.value, LAST - .001)); }; $('#yrx').onclick = () => { play(0); me.year(0); };
  // ---------- places to start
  let loadingTour = false, stops, request=0;
  async function tourList(){
    if(!stops){
      const r=await fetch('tour.json?v=8e13fb37');
      if(!r.ok)throw Error(r.status);
      stops=await r.json();
    }
    return stops;
  }
  me.moment=async id=>{
    const chosen=++request;
    try {
      const place=(await tourList()).find(t=>t.img===id);
      if(!place)throw Error(id);
      if(chosen===request)go(place.view);
    } catch {notify('Couldn’t load this view. Try Explore again.')}
  };
  me.tour = async () => {
    const D = $('#tour'), L = $('#stops'), status = $('#tourStatus');
    if (!D.open) { D.showModal(); D.scrollTop = 0; }
    if (L.children.length || loadingTour) return;
    loadingTour = true;
    status.hidden = false;
    status.textContent = 'Loading places…';
    try {
      const T = await tourList();
      L.innerHTML = T.map((t, i) => `<button data-i="${i}"${t.film ? ' class="wide1"' : ''}><img src="tour/${t.img}.webp" alt="" width="400" height="250" loading="lazy"><span><b>${esc(t.name)}</b><span>${esc(t.text)}</span></span></button>`).join(''); L.onclick = e => { const b = e.target.closest('button'); if (!b) return; D.close(); const t = T[b.dataset.i]; t.film ? X.film() : go(t.view); };
      status.hidden = true;
    } catch {
      status.textContent = 'Couldn’t load the places below. ';
      const retry = document.createElement('button');
      retry.textContent = 'Try again';
      retry.onclick = me.tour;
      status.append(retry);
    } finally {
      loadingTour = false;
    }
  };
  $('#explore').onclick = () => me.tour();
  // ---------- save what's on screen
  $('#snap').onclick = () => { X.show(0); const P = document.querySelector('#paint'); (P.hidden ? canvas : P).toBlob(b => { if (!b) return notify('The picture couldn’t be saved.'); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `not-so-big-city-${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); notify('Picture saved to your downloads.'); }); };
  return me;
}
