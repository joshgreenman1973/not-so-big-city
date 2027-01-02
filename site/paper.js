// Words and helpers for planning records, shared by the model and the address pages.
const M = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
export const day = s => { const [y, m, d] = s.split('-').map(Number); return `${M[m - 1]} ${d}, ${y}`; };
const BORO = { M: 'Manhattan', K: 'Brooklyn', Q: 'Queens', X: 'Bronx', R: 'Staten Island' };
export const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const a = r[i] / 10, b = r[i + 1] / 10, e = r[j] / 10, f = r[j + 1] / 10; if (b > y !== f > y && x < (e - a) * (y - b) / (f - b) + a) c = !c; } return c; };
export const short = p => p.n.replace(/ Rezoning$/, '').replace(/ Commercial Overlay$/, '').replace(/ \(HPD ELURP\)$/, '');
// the stage in words, and the facts for a card or an address page
export const stage = p => p.s ? `With the ${['', 'community board', 'borough president', 'City Planning Commission', 'City Council'][p.s]}` : 'Notice given. Review hasn’t begun';
export function facts(p) {
  const rows = [['Stage', stage(p)]], what = p.w || [p.fl && `up to ${p.fl} stories`, p.du && `about ${p.du.toLocaleString()} homes`].filter(Boolean).join(', ');
  if (what) rows.push(['Plan', what[0].toUpperCase() + what.slice(1)]); if (p.was && p.now) rows.push(['Zoning', `${p.was} to ${p.now}`]); rows.push(['Asks for', p.a.join(', ').replace(/^./, c => c.toUpperCase())]);
  if (p.cb) rows.push(['Community board', p.cb]); if (p.bp) rows.push(['Borough president', p.bp]); if (p.next) rows.push(['Next date', `${day(p.next[0])}: ${p.next[1].replace(/^Community Board/, 'community board').replace(/^Borough President/, 'borough president')}`]);
  if (p.cd?.length && p.cd.length < 4) rows.push(['Community district', p.cd.map(c => `${BORO[c[0]]} ${+c.slice(1)}`).join(', ')]); return rows;
}
export const page = p => `https://zap.planning.nyc.gov/projects/${p.id}`;
export const area = n => Math.round(n / (n < 1e5 ? 100 : 1000)) * (n < 1e5 ? 100 : 1000);
