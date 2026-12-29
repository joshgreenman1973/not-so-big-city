// Cemeteries that answer a tap: outlines, facts and the people buried there.
// Built by bake/graves.py from the author's cemetery map. Loaded the first time they're needed.
import { normalize } from './search.js';

let list, names;
const get = url => fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
export const graves = () => list ??= get('graves.json?v=b7666b45').then(rows => rows.map((g, i) => ({ ...g, at: i }))).catch(e => { list = null; throw e; });
const buried = i => (names ??= get('buried.json?v=78e780d6').catch(e => { names = null; throw e; })).then(all => all[i] || []);

function inside(rings, x, y) {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
    if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
}
// Burial grounds can overlap: a family plot inside a larger cemetery, or a churchyard laid over an older ground.
// One with names comes first, then the smallest. The card links to the rest. A few have no outline, only a spot.
const at = async (x, y) => (await graves().catch(() => []))
  .filter(g => g.r ? inside(g.r, x, y) : Math.hypot(g.x - x, g.y - y) < 12)
  .sort((a, b) => !!b.p - !!a.p || (a.a || 0) - (b.a || 0));
export async function graveAt(x, y) {
  const [g, ...also] = await at(x, y);
  return g && { ...g, also };
}
export const graveNear = async (x, y) => (await graves()).find(g => Math.abs(g.x - x) < 2 && Math.abs(g.y - y) < 2);
export const burialPlaces = () => graves().then(rows => rows.map(g => {
  const n = normalize(g.n);
  return { name: g.n, x: g.x, y: g.y, d: g.d, t: 52, az: 20, k: 'cem', rank: Math.sqrt(g.a || 0), meta: 'Cemetery · ' + g.b, match: n, terms: [n, n + ' ' + normalize(g.b)] };
})).catch(() => []);

const FEW = 8, link = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const wiki = t => 'https://en.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_'));
export async function graveCard(g, card, esc, close) {
  const also = (g.also || (await at(g.x, g.y))).filter(o => o.at !== g.at);
  const rows = [];
  if (g.q) rows.push(['Buried here', `${esc(g.q[0])}, according to ${link(esc(g.q[2]), esc(g.q[1]))}`]);
  else if (g.i) rows.push(['Buried here', `Counted with ${esc(g.i)}`]);
  if (g.ft) rows.push(['Opened', esc(g.ft)]);
  rows.push(['Burials', g.s ? 'Still taking them' : g.c ? `Ended ${esc(g.c)}, according to Meade’s catalogue` : 'No longer taking them']);
  if (g.a) rows.push(['Mapped size', g.a < 1 ? 'Less than an acre' : g.a < 1.5 ? 'About an acre' : `About ${Math.round(g.a).toLocaleString('en-US')} acres`]);
  card.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(g.n)}</h2><p class="sub">${esc(g.k)}, ${esc(g.b === 'Bronx' ? 'the Bronx' : g.b)}</p>
<dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>${g.q?.[4] ? `<p class="how">${esc(g.q[4])}</p>` : ''}
<section id="buried"><h3>Notable people buried here</h3>${g.p ? '<p class="how" role="status">Loading names…</p>' : '<p class="how">None are recorded in Wikidata. Its records are incomplete.</p>'}</section>${also.length ? `<p class="links also">Also here: ${also.map((o, i) => `<button type="button" data-also="${i}">${esc(o.n)}</button>`).join('')}</p>` : ''}
<p class="how">${g.p ? `The names come from Wikidata, whose records are incomplete and can be wrong. ` : ''}Dates and status come mostly from Elizabeth D. Meade’s ${link('https://www.cemeteriesofnyc.com/map', 'Cemeteries of New York City')}. <a href="method.html#cemeteries">How it works</a></p>
<p class="links">${g.w ? link(esc(g.w), 'Cemetery website') : ''}${g.wp ? link(wiki(g.wp), 'Wikipedia') : ''}${link('https://joshgreenman1973.github.io/nyc-cemeteries/', 'All the city’s cemeteries')}</p>`;
  card.hidden = false; card.scrollTop = 0; card.querySelector('.x').onclick = close;
  for (const b of card.querySelectorAll('[data-also]')) b.onclick = () => graveCard({ ...also[b.dataset.also], also: [g, ...also] }, card, esc, close);
  if (!g.p) return;
  const box = card.querySelector('#buried'), who = await buried(g.at).catch(() => null);
  if (!box.isConnected) return;
  if (!who) return void (box.querySelector('p').textContent = 'The names couldn’t load.');
  const row = ([n, d, b, x, w]) => `<li><b>${w ? link(wiki(w), esc(n)) : esc(n)}</b><span>${esc([b || x ? `${b || '?'}–${x || '?'}` : '', d].filter(Boolean).join('. '))}</span></li>`;
  const draw = all => {
    box.innerHTML = `<h3>Notable people buried here</h3><ul class="who">${(all ? who : who.slice(0, FEW)).map(row).join('')}</ul>${who.length > FEW && !all ? `<button type="button" class="wide">Show all ${who.length}</button>` : ''}${all && g.t > who.length ? `<p class="how">These are the ${who.length} who appear in the most Wikipedia editions and related sites, out of ${g.t} on record.</p>` : ''}`;
    const more = box.querySelector('.wide');
    if (more) more.onclick = () => { draw(true); box.querySelectorAll('.who li')[FEW].querySelector('a')?.focus({ preventScroll: true }); };
  };
  draw(false);
}
