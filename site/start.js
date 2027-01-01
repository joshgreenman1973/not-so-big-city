// A picture of the opening view stands in while the city downloads, by day or night.
if (!location.hash && !new URLSearchParams(location.search).has('at') && !document.documentElement.classList.contains('hold')) {
  const menu = new URLSearchParams(location.search).has('show-only'); // the link to the Show only menu skips the introduction
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date()).map(q => [q.type, +q.value]));
  const RAD = Math.PI / 180, day = (p.month - 1) * 30.44 + p.day, tilt = -23.44 * Math.cos((day + 10) * 2 * Math.PI / 365.25) * RAD, half = Math.acos(-Math.tan(40.7 * RAD) * Math.tan(tilt)) / RAD / 15;
  const noon = 11.93 + (day > 68 && day < 306 ? 1 : 0), h = p.hour + p.minute / 60, dark = h < noon - half || h > noon + half + .1;
  const el = document.querySelector('#still'); el.style.backgroundImage = `url(still/${innerWidth < innerHeight ? 'tall' : 'wide'}-${dark ? 'night' : 'day'}.webp)`; el.hidden = false;
  document.querySelector('#intro').hidden = menu;
}
const icons = {
  previous: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  next: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2.3c-1.5 1-2 1.3-2 2.7m0 3v.1"/>',
  share: '<path d="m4 12 16-9-5 18-4-7-7-2Zm7 2 9-11"/>',
  cloud: '<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.9 4.35 4.35 0 0 0 7 18.5Z"/>',
  rain: '<path d="M7 14.5h10a3.7 3.7 0 0 0 .6-7.35A5.6 5.6 0 0 0 6.6 6.5 4.05 4.05 0 0 0 7 14.5ZM8 17.5l-1 3M12.5 17.5l-1 3M17 17.5l-1 3"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  fog: '<path d="M4 8h13M7 12h14M3 16h12M18 16h2M19.5 8h1"/>',
  drop: '<path d="M12 2.8c3.6 4.3 6.2 7.6 6.2 11a6.2 6.2 0 0 1-12.4 0c0-3.4 2.6-6.7 6.2-11zM9 14.4a3 3 0 0 0 2.6 2.9"/>',
  bus: '<path d="M4 5h16v13H4zM4 12h16M7 18v2.5M17 18v2.5M7 15h1.5M15.5 15H17M9 7.5h6"/>',
    skyline: '<path d="M2 21h20M4 21V10h5m0 11V5h6v16m0-8h5v8M12 5V2"/>',
  compass: '<circle cx="12" cy="12" r="9.5"/><path d="m15.8 8.2-2 5.6-5.6 2 2-5.6z"/>',
  filter: '<path d="M3 4h18l-7 8.5V20l-4-2v-5.5z"/>',
  camera: '<path d="M3 7.5h4.2L9 5h6l1.8 2.5H21V19H3z"/><circle cx="12" cy="13" r="3.6"/>',
  layers: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  car: '<path d="M3 11l2.5-6h13l2.5 6v7H3zM3 11h18M6 14.5h2m8 0h2M5 18v2m14-2v2"/>',
  train: '<rect x="5" y="2" width="14" height="17" rx="4"/><path d="M5 11h14M12 2v9M8 19l-2 3m10-3 2 3M9 15h.1m5.9 0h.1"/>',
  walk: '<circle cx="14" cy="4" r="1.8"/><path d="m5 13 2-4 5-2 4 5 4 1m-8-6-2 7 5 3 1 5m-6-8-2 5-4 3"/>',
  ruler: '<path d="M2 16 16 2l6 6L8 22Zm4-4 2 2m1-5 3 3m0-6 2 2"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.3 2.3m11.4 11.4L20 20M4 20l2.3-2.3M17.7 6.3 20 4"/>',
  moon: '<path d="M21 14A9.4 9.4 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z"/>',
  sound: '<path d="M3 9v6h4l6 5V4L7 9z"/><path class="waves" d="M16.5 8.5a5 5 0 0 1 0 7M19.3 5.7a9 9 0 0 1 0 12.6"/><path class="mute" d="m16.5 9 6 6m0-6-6 6"/>',
  chevron: '<path d="m6 15 6-6 6 6"/>',
  plus: '<path d="M4 12h16M12 4v16"/>', minus: '<path d="M4 12h16"/>',
  home: '<path d="m2 11 10-9 10 9m-17-2v12h5v-7h4v7h5V9"/>',
  full: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>'
};
export function icon(el, name) {
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = icons[name];
}
for (const el of document.querySelectorAll('[data-icon]')) icon(el, el.dataset.icon);
const guide = document.querySelector('#guide');
document.querySelector('#help').onclick = () => guide.showModal();
for (const dialog of document.querySelectorAll('dialog:not(#inside)')) {
  dialog.querySelector('.x').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
}
// Controls are already visible while the module graph and manifest load.
// Keep one current intent. Never let an early Enter submit a blank form.
const startup = new AbortController(), initial = {signal:startup.signal,capture:true};
const form = document.querySelector('#find'), query = form.querySelector('#q');
let earlyAction;
const cancelAction = () => {
  if (earlyAction?.button) earlyAction.button.removeAttribute('aria-busy');
  earlyAction = null;
};
document.addEventListener('pointerdown',cancelAction,initial);
document.addEventListener('keydown',cancelAction,initial);
query.addEventListener('input',cancelAction,initial);
form.addEventListener('submit', e=>{
  e.preventDefault();
  if (query.value.trim()) earlyAction={value:query.value};
},initial);
document.addEventListener('click',e=>{
  if (e.target.closest('#clearSearch')) {
    query.value=''; query.focus();
    return;
  }
  const button=e.target.closest('#intro button, #when button, #explore, #isolate, #share, #bar button, #maptools button');
  if (!button) return;
  e.preventDefault(); e.stopPropagation();
  cancelAction();
  earlyAction={button};
  button.setAttribute('aria-busy','true');
},initial);
export function controlsReady(){
  startup.abort();
  const pending=earlyAction;
  cancelAction();
  if (pending?.button) return pending.button.click();
  if (document.activeElement===query || pending?.value===query.value) {
    if (document.activeElement!==query) query.focus();
    else query.dispatchEvent(new Event('input'));
    document.querySelector('#intro').hidden=true;
    if (pending?.value===query.value) form.requestSubmit();
  }
}

function failure(message) {
  document.documentElement.classList.remove('hold');
  document.querySelector('#load').hidden=true;
  const recovery=document.querySelector('#recovery');
  recovery.querySelector('p').textContent=message;
  if(!recovery.open) recovery.showModal();
}
const recovery=document.createElement('dialog');
recovery.id='recovery';
recovery.setAttribute('aria-labelledby','recoveryTitle');
recovery.innerHTML=`<h2 id="recoveryTitle">The 3D view is unavailable</h2><p></p>
  <button type="button" autofocus>Reload the map</button>
  <a href="16-bit/">Explore the city in 16 bits</a>
  <a href="address.html">Look up an address</a>
  <a href="method.html">Read about the model</a>`;
recovery.querySelector('button').onclick=()=>location.reload();
recovery.oncancel=e=>e.preventDefault();
document.body.append(recovery);
document.querySelector('#c').addEventListener('webglcontextlost', () => failure('The graphics connection was interrupted. Reload to return to this view.'));
document.querySelector('#c').addEventListener('webglcontextrestored', () => recovery.close());
// On a retry, warm the cache a few files at a time to help connections
// that dropped a request. A normal visit can load the module graph directly.
const files = ['app.js', 'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/earcut.js', 'shaders.js', 'worker.js', 'traffic.js', 'flow.js', 'props.js', 'move.js', 'live.js', 'trees.js', 'search.js', 'time.js'];
const pause = ms => new Promise(r => setTimeout(r, ms));
const map = JSON.parse(document.querySelector('script[type=importmap]').textContent).imports;
async function warm() { for (let f; (f = files.shift());) for (let i = 0; i < 5; i++) { try { const r = await fetch(map['./' + f] || './' + f); if (r.ok) { await r.arrayBuffer(); break; } if (r.status === 404) break; } catch { } await pause(250 * 2 ** i); } }
const tries = () => { try { return +sessionStorage.getItem('tries') || 0; } catch { return 9; } };
if (tries()) await Promise.all([warm(), warm(), warm()]);
import('./app.js').then(() => { try { sessionStorage.removeItem('tries'); } catch { } }).catch(async error => {
  console.error(error); const gl = error.message === 'no webgl2', n = tries();
  if (!gl && n < 2) { try { sessionStorage.setItem('tries', n + 1); await pause(400); location.reload(); return; } catch { } } // a dropped connection usually clears on the next try
  failure(gl ? 'This map needs WebGL 2. Check hardware acceleration in your browser.' : 'New York couldn’t load. Check your connection and try again.');
});
