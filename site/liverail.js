// Where the MTA says every subway, Long Island Rail Road and Metro-North train is. The feeds give the time each train reaches its next stations, not a spot on a map,
// so a train is placed between two stations by those times, along the same tracks the timetable's trains use. When a feed fails, the timetable takes over for its lines.
import { glide } from './move.js';
const BASE = 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/', FEEDS = [...['', '-ace', '-bdfm', '-g', '-jz', '-nqrw', '-l', '-si'].map(k => ({ id: 'sub', url: BASE + 'nyct%2Fgtfs' + k })), { id: 'lirr', url: BASE + 'lirr%2Fgtfs-lirr' }, { id: 'mnr', url: BASE + 'mnr%2Fgtfs-mnr' }];
const LINES = [/^([1-7]X?|6X|GS)$/, /^(A|C|E|H|FS)$/, /^(B|D|F|FX|M)$/, /^G$/, /^(J|Z)$/, /^(N|Q|R|W)$/, /^L$/, /^SI$/], ALIAS = { '5X': '5', SS: 'SI', FX: 'FX' }, DWELL = 20;
// just enough of the feeds' packed format (protocol buffers) to read what's needed
const txt = new TextDecoder();
export function unpack(b) {
  const o = {}; let i = 0; const vi = () => { let r = 0, m = 1, c; do { c = b[i++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; };
  while (i < b.length) { const k = vi(), f = Math.floor(k / 8), w = k & 7; let v; if (w === 0) v = vi(); else if (w === 2) { const n = vi(); v = b.subarray(i, i + n); i += n; } else if (w === 5) { i += 4; continue; } else if (w === 1) { i += 8; continue; } else throw new Error('feed'); (o[f] || (o[f] = [])).push(v); } return o;
}
const sub = (o, f) => o[f] ? unpack(o[f][0]) : null, str = (o, f) => o?.[f] ? txt.decode(o[f][0]) : '';
export function parse(buf) { // trips: id, route, start time, cancelled or not, stops with times, and when the train last reported
  const m = unpack(new Uint8Array(buf)), at = sub(m, 1)?.[3]?.[0] || 0, T = new Map();
  for (const e of m[2] || []) { const u = unpack(e), tu = sub(u, 3), vp = sub(u, 4), eid = str(u, 1);
    if (tu) { const d = sub(tu, 1), id = str(d, 1), q = T.get(id) || { id }; q.route = str(d, 5); q.start = str(d, 2); q.off = d[4]?.[0] === 3; q.stops = (tu[2] || []).map(x => { const s = unpack(x), a = sub(s, 2)?.[2]?.[0] || 0, z = sub(s, 3)?.[2]?.[0] || 0; return s[5]?.[0] === 1 ? null : [str(s, 4), a || z, z || a]; }).filter(x => x && x[1]); T.set(id, q); if (vp) q.seen = vp[5]?.[0] || at; q.eid = eid; }
    else if (vp) { const d = sub(vp, 1), id = str(d, 1); if (!id) continue; const q = T.get(id) || { id }; q.seen = vp[5]?.[0] || at; T.set(id, q); } }
  return { at, trips: [...T.values()].filter(q => q.stops) };
}
export function liveRail({ mv, small, wanted, changed }) {
  const EVERY = small ? 60000 : 30000, OLD = 240000, me = { trains: new Map(), feeds: FEEDS.map((f, i) => ({ ...f, i, got: -1e9, next: 0, fails: 0, ok: false, at: 0 })), state: 'off', n: 0 }, now = () => performance.now(), sec = () => Date.now() / 1000; let busy = false, codes = null, ix = null, key = '';
  // stopping patterns by line and by station, and how long each usually takes
  function index() {
    ix = {}; for (const [k, s] of [['sub', mv.sub], ['rail', mv.rail]]) { const N = s.pn.length, run = new Float32Array(N), by = new Map(), st = new Map(), starts = []; for (let p = 0; p < N; p++) { let a = 0, c = 0; const l = []; for (let q = s.to[p]; q < s.to[p + 1]; q++) { a += s.td[q]; c++; l.push(s.ts[q]); } run[p] = c ? a / c : 1800; starts.push(l); const r = s.h.routes[s.pr[p]][0]; (by.get(r) || by.set(r, []).get(r)).push(p); const own = new Set(); for (let i = 0; i < s.pn[p]; i++) { const n = s.h.stops[s.ps[s.po[p] + i]]; if (n) own.add(n); } for (const n of own) { const g = k === 'sub' ? n : r + '|' + n; (st.get(g) || st.set(g, []).get(g)).push(p); } } ix[k] = { s, run, by, st, starts }; }
  }
  const stopsOf = (s, p) => { const a = s.po[p], r = []; for (let i = 0; i < s.pn[p]; i++) r.push(s.h.stops[s.ps[a + i]]); return r; };
  // which places in a pattern a list of stops lands on, in order; -1 from the first one it doesn't make. A rerouted train that no one pattern covers follows one as far as it goes, then another
  function fit(P, S) { const o = []; let i = 0; for (const n of S) { let j = i; while (j < P.length && P[j] !== n) j++; if (j === P.length) break; o.push(j); i = j + 1; } while (o.length < S.length) o.push(-1); return o; }
  const memo = new Map();
  function match(X, S, line, name, t0, group) { // the pattern that makes these stops with the least left over
    const k = [group, line, name, S.join()].join('|'), was = memo.get(k); if (was !== undefined) return was; const s = X.s; let best = null, bs = 1e9; const pre = group === 'sub' ? '' : group + '|', all = new Set(X.by.get(line) || []); if (group === 'sub') for (const p of X.st.get(S[0]) || []) all.add(p); else for (const p of X.st.get(pre + S[0]) || []) all.add(p);
    for (const p of all) { const P = stopsOf(s, p), f = fit(P, S), miss = f.filter(v => v < 0).length; if (f[0] < 0) continue; const hit = f.filter(v => v >= 0), a = hit[0], b = hit[hit.length - 1], r = s.h.routes[s.pr[p]]; let c = miss * 40 + (b - a + 1 - hit.length) * 6; const end = P.length - 1 - b; if (group === 'sub') c += (r[0] !== line ? 9 : 0) + Math.min(end, 4) * 1.5; else c += (r[2] !== name ? 3 : 0) + (P[P.length - 1] === '' ? 0 : Math.min(end, 4) * 1.5); if (c > bs + 1) continue; let near = 43200; for (const x of X.starts[p]) { const d = Math.abs(((x - t0 + 43200) % 86400 + 86400) % 86400 - 43200); if (d < near) near = d; } c += near / 43200; if (c < bs) { bs = c; best = p; } }
    if (memo.size > 6000) memo.clear(); memo.set(k, best); return best;
  }
  const midnight = t => { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(t * 1000)).reduce((a, x) => (a[x.type] = +x.value, a), {}); return p.hour * 3600 + p.minute * 60 + p.second; };
  function take(F, { at, trips }) {
    if (!ix) index(); const isSub = F.id === 'sub', X = isSub ? ix.sub : ix.rail, s = X.s, C = isSub ? null : codes[F.id], live = new Set(), t = sec(), day = midnight(t); F.trips = 0;
    for (const q of trips) {
      if (q.off || !q.stops.length) continue; const first = q.stops[0][1], last = q.stops[q.stops.length - 1][2]; if (last < t - 60) continue;
      // under way: the subway says so by giving the train a position report; the railroads list every trip, with its past stops
      if (isSub ? !q.seen || t - q.seen > 1500 || q.seen > t + 90 : F.id === 'mnr' ? first > t + 120 && !(q.seen && t - q.seen < 300 && first < t + 900) : first > t + 120) continue;
      const S = [], A = []; for (const [id, a, d] of q.stops) { const n = isSub ? id.slice(0, 3) : C.s[id]; if (!n || !isSub && !X.st.has(F.id + '|' + n)) continue; S.push(n); A.push([a, d]); } if (!S.length) continue;
      const line = isSub ? ALIAS[q.route] || q.route : F.id, name = isSub ? '' : C.r[q.route] || '', id = F.i + ':' + q.id; let b = me.trains.get(id), P = b && stopsOf(s, b.p), f = P && fit(P, S);
      if (!b || f.slice(0, 3).some(v => v < 0)) { const m = /^(\d{6})_/.exec(q.id), p = match(X, S, line, name, m ? +m[1] * .6 : (day + A[0][0] - t + 86400) % 86400, F.id === 'sub' ? 'sub' : F.id); if (p === null) { me.lost.push([id, line, S.join()]); continue; } P = stopsOf(s, p); f = fit(P, S); if (!b || b.p !== p) b = { id, s, p, k: new Map(), feed: F.i, group: F.id, d: null, was: 0 }; }
      for (const k of b.k.keys()) if (k >= f[0]) b.k.delete(k); f.forEach((v, i) => { if (v >= 0) b.k.set(v, A[i]); }); b.ks = [...b.k.keys()].sort((x, y) => x - y);
      const ri = isSub ? s.h.routes.findIndex(r => r[0] === line) : s.pr[b.p]; b.r = ri < 0 ? s.pr[b.p] : ri; b.name = name; const L = q.stops[q.stops.length - 1]; b.to = isSub ? s.h.stopname[L[0].slice(0, 3)] || '' : C.s[L[0]] || ''; b.end = L[1]; b.stamp = (q.seen || at) * 1000; b.first = q.stops[0]; me.trains.set(id, b); live.add(id); F.trips++;
    }
    for (const [id, b] of me.trains) if (b.feed === F.i && !live.has(id)) me.trains.delete(id); F.at = at;
  }
  me.lost = [];
  const runs = (b, i, j) => { const X = b.group === 'sub' ? ix.sub : ix.rail, s = X.s, a = s.po[b.p]; return Math.max(15, (s.pa[a + j] - s.pb[a + i]) * X.run[b.p]); };
  function aim(b, t) { // metres along its path, and the last stop it left
    const s = b.s, a = s.po[b.p], K = b.ks, D = i => s.pd[a + i], run = (i, k, t, T) => D(i) + glide(t, T, D(k) - D(i)); let n = 0; while (n < K.length && b.k.get(K[n])[0] <= t) n++;
    if (n === K.length) { const j = K[n - 1], [ar, dp] = b.k.get(j), go = Math.max(dp, ar + DWELL); if (j === s.pn[b.p] - 1 || s.h.stops[s.ps[a + j + 1]] !== '') { return t > go + 75 ? null : [D(j), j]; } if (t < go) return [D(j), j]; const T = runs(b, j, j + 1); return t - go >= T ? null : [run(j, j + 1, t - go, T), j]; }
    const k = K[n], ar = b.k.get(k)[0]; let j, go; if (n) { j = K[n - 1]; const v = b.k.get(j); go = Math.min(Math.max(v[1], v[0] + DWELL), Math.max(v[0], ar - 15)); } else if (!k) return [D(0), 0]; else { j = k - 1; go = ar - runs(b, j, k); if (s.h.stops[s.ps[a + j]] === '' && t < go) return null; }
    return t <= go ? [D(j), j] : [run(j, k, t - go, Math.max(1, ar - go)), j];
  }
  // a train never jumps back: when a new report puts it behind where it's drawn, it brakes and waits; ahead, it hurries a little, and never faster than it could
  me.where = b => {
    const c = now(); if (b.last === c && b.W !== undefined) return b.W; const g = aim(b, sec()); b.last = c; if (!g) return b.W = null; const el = (c - b.was) / 1000; b.was = c;
    const top = b.group === 'sub' ? 22 : 38, pace = el > 0 ? Math.max(0, Math.min(top, (g[0] - (b.g ?? g[0])) / el)) : 0; b.g = g[0]; const gap = g[0] - b.d;
    if (b.d === null || el > 4 || Math.abs(gap) > 1500) { b.d = g[0]; b.v = pace; }
    else if (el > 0) { const v = gap > 0 ? Math.min(top, (b.v || 0) + 1.4 * el, Math.max(pace * 1.3 + 1, Math.sqrt(2 * gap))) : Math.max(0, (b.v || 0) - 1.6 * el), i = b.s.po[b.p] + Math.min(b.s.pn[b.p] - 1, g[1] + 1), to = gap > 0 ? Math.min(g[0], b.d + v * el) : Math.max(b.d, Math.min(b.s.pd[i], b.d + v * el)); b.v = (to - b.d) / el; b.d = to; b.vs = (b.vs ?? b.v) + (b.v - (b.vs ?? b.v)) * Math.min(1, el * 2); }
    const m = mv.at(b.s, b.s.pp[b.p], b.d); return b.W = { v: b.vs ?? b.v ?? 0, x: m[0], y: m[1], z: m[2], kd: m[3], d: b.d, k: g[1], p: b.p, n: b.s.pn[b.p] };
  };
  const good = f => f.ok && now() - f.got < OLD;
  me.good = id => me.state !== 'off' && me.feeds.some(f => (!id || f.id === id) && good(f));
  // does a live feed cover this line of the timetable?
  me.covers = (s, r) => { if (me.state === 'off') return false; const n = s.h.routes[r][0]; if (s.kind === 2) return (n === 'lirr' || n === 'mnr') && me.good(n); for (let i = 0; i < 8; i++) if (LINES[i].test(n)) return good(me.feeds[i]); return false; };
  me.list = s => me.state === 'off' ? [] : [...me.trains.values()].filter(b => b.s === s && good(me.feeds[b.feed]));
  me.next = b => { const t = sec(), k = b.ks.find(i => b.k.get(i)[0] > t); return k === undefined ? null : { name: b.group === 'sub' ? b.s.h.stopname[b.s.h.stops[b.s.ps[b.s.po[b.p] + k]]] : b.s.h.stops[b.s.ps[b.s.po[b.p] + k]], at: b.k.get(k)[0] }; };
  async function one(F) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20000);
    try { const r = await fetch(F.url, { signal: stop.signal }); if (!r.ok) throw new Error(r.status); const q = parse(await r.arrayBuffer()); if (Date.now() / 1000 - q.at > 420) throw new Error('old'); if (!wanted()) return; take(F, q); F.fails = 0; F.ok = true; F.got = now(); F.next = now() + EVERY; }
    catch (e) { F.fails++; F.err = String(e); F.next = now() + Math.min(240000, 15000 * 2 ** F.fails); if (!good(F)) F.ok = false; } clearTimeout(timer);
  }
  const tell = () => { me.n = me.trains.size; const k = me.state + me.feeds.map(f => +good(f)).join(''); me.at = Math.max(0, ...me.feeds.map(f => f.at)); if (k !== key) { key = k; } changed(); };
  async function poll() {
    busy = true; if (!codes) { try { codes = await (await fetch('railstops.json')).json(); } catch { } } const L = me.feeds.filter(f => now() >= f.next && (codes || f.id === 'sub') && (f.id === 'sub' || mv.rail)); me.lost.length = 0;
    for (let i = 0; i < L.length; i += 5) await Promise.all(L.slice(i, i + 5).map(one)); if (wanted()) me.state = me.feeds.some(good) ? 'live' : 'failed'; busy = false; tell();
  }
  setInterval(() => { if (!mv.sub) return; if (!wanted()) { if (me.state !== 'off') { me.state = 'off'; me.trains.clear(); for (const f of me.feeds) { f.ok = false; f.next = 0; f.fails = 0; } tell(); } return; } if (!busy && !document.hidden && me.feeds.some(f => now() >= f.next)) { if (me.state === 'off') { me.state = 'loading'; tell(); } poll(); } }, 700);
  return me;
}
