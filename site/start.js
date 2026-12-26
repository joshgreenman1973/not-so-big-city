const icons = {
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2.3c-1.5 1-2 1.3-2 2.7m0 3v.1"/>',
  share: '<path d="m4 12 16-9-5 18-4-7-7-2Zm7 2 9-11"/>',
  layers: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  car: '<path d="M3 11l2.5-6h13l2.5 6v7H3zM3 11h18M6 14.5h2m8 0h2M5 18v2m14-2v2"/>',
  train: '<rect x="5" y="2" width="14" height="17" rx="4"/><path d="M5 11h14M12 2v9M8 19l-2 3m10-3 2 3M9 15h.1m5.9 0h.1"/>',
  walk: '<circle cx="14" cy="4" r="1.8"/><path d="m5 13 2-4 5-2 4 5 4 1m-8-6-2 7 5 3 1 5m-6-8-2 5-4 3"/>',
  ruler: '<path d="M2 16 16 2l6 6L8 22Zm4-4 2 2m1-5 3 3m0-6 2 2"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.3 2.3m11.4 11.4L20 20M4 20l2.3-2.3M17.7 6.3 20 4"/>',
  moon: '<path d="M21 14A9.4 9.4 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z"/>',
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
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.x').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target === dialog && !dialog.matches(':hover')) dialog.close();
  });
}
function failure(message) {
  const el = document.querySelector('#load');
  el.hidden = false;
  el.textContent = message + ' ';
  const retry = document.createElement('a');
  retry.href = location.href;
  retry.onclick = e => { e.preventDefault(); location.reload(); };
  retry.textContent = 'Reload';
  el.append(retry);
}
document.querySelector('#c').addEventListener('webglcontextlost', () => failure('The graphics connection was interrupted.'));
// Fetch the code a few files at a time, trying again when a connection drops, so the import below finds everything ready.
const files = ['app.js', 'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/earcut.js', 'shaders.js', 'worker.js', 'traffic.js', 'flow.js', 'props.js', 'move.js', 'live.js', 'trees.js', 'search.js', 'time.js'];
const pause = ms => new Promise(r => setTimeout(r, ms));
async function warm() { for (let f; (f = files.shift());) for (let i = 0; i < 5; i++) { try { const r = await fetch('./' + f); if (r.ok) { await r.arrayBuffer(); break; } if (r.status === 404) break; } catch { } await pause(250 * 2 ** i); } }
const tries = () => { try { return +sessionStorage.getItem('tries') || 0; } catch { return 9; } };
await Promise.all([warm(), warm(), warm()]);
import('./app.js').then(() => { try { sessionStorage.removeItem('tries'); } catch { } }).catch(async error => {
  console.error(error); const gl = error.message === 'no webgl2', n = tries();
  if (!gl && n < 2) { try { sessionStorage.setItem('tries', n + 1); await pause(400); location.reload(); return; } catch { } } // a dropped connection usually clears on the next try
  failure(gl ? 'This map needs WebGL 2. Check hardware acceleration in your browser.' : 'New York couldn’t load. Check your connection and try again.');
});
