// Theater marquees and arena signs. bake/venues.py says where each one hangs and bake/tonight.py what is on; the lettering is plain type drawn here, for the date on the clock.
import * as THREE from './vendor/three.module.min.js';
import { COMMON, LIGHT, HID } from './shaders.js';
const vs = COMMON + `
in vec3 position,normal; in vec2 uv; in vec3 face; out vec3 vW,vN; out vec2 vT,vP; flat out vec3 vF; in vec2 at;
void main(){ vW=position; vN=normal; vT=uv; vP=at; vF=face; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fs = COMMON + LIGHT + HID + `
uniform sampler2D uSay; uniform float uBeat; in vec3 vW,vN; in vec2 vT,vP; flat in vec3 vF; layout(location=0) out vec4 o;
void main(){
  if(hid()) discard; vec3 n=normalize(vN),c=vec3(.085,.08,.075); float self=0.,k=vF.z; vec2 m=min(vP,vF.xy-vP);
  float bulb=0.; if(k>.5&&k<2.5){ vec2 g=vec2(vP.x<.16||vP.x>vF.x-.16?vP.y:vP.x,min(m.x,m.y)); float i=floor(g.x/.24); bulb=step(min(m.x,m.y),.16)*smoothstep(.085,.05,length(vec2(fract(g.x/.24)-.5,(g.y-.08)/.24)*.24))*(.55+.45*step(.5,fract((i+floor(uBeat*3.))/3.))); }
  if(k>.5&&k<2.5&&min(m.x,m.y)>.16||k>3.5&&min(m.x,m.y)>.12){ c=texture(uSay,vT).rgb; self=k>3.5?mix(.5,1.35,uNight):mix(.06,.92,uNight); }
  else if(k>.5&&k<2.5){ c=mix(vec3(.45,.05,.05),vec3(1.,.86,.55),bulb); self=bulb*mix(.2,1.5,uNight); }
  else if(k>2.5&&k<3.5){ vec2 q=fract(vP/.6)-.5; float b=smoothstep(.16,.08,length(q)*.6); c=mix(vec3(.75,.68,.55),vec3(1.,.9,.68),b); self=(.25+b)*uNight; }
  o=finish(lit(c,n,vW,shadow(vW,n))*(k>3.5?.45:1.)+lin(c)*(.04+self),vW);
}`;
const MON = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'], say = d => `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8)}`, apart = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5, FONT = '"Helvetica Neue",Helvetica,Arial,sans-serif';
export function marquees({ R, U, cam, poke, small, today }) {
  const scene = new THREE.Scene(), uniforms = { ...U, uD: { value: null }, uNF: { value: null }, uSay: { value: null }, uBeat: { value: 0 } }, me = { on: true, drawn: 0 }, ray = new THREE.Raycaster(), W = 2048, k = small ? .5 : 1;
  let V, D, asked = false, mesh, tex, ctx, shown, H, owner;
  // what a sign says on one date
  const what = (v, d) => {
    const n = v[0]; if (v[8] === 'b') return { tall: n.startsWith('Radio') ? 'RADIO CITY' : 'APOLLO' };
    if (v[8] === 'm') { const s = D.shows[n]; if (!s || s.b && d > s.b || s.a && apart(d, s.a) > 120) return { name: n }; return s.a && d < s.a ? { name: n, t: s.t, sub: `Opens ${say(s.a)}`, s } : { name: n, t: s.t, s }; }
    const G = D.games[v[8]] || [], on = G.filter(g => g[0] === d).map(g => g[1]), next = G.find(g => g[0] > d); return on.length ? { top: 'Today', t: on.join(' / '), on: true } : next && apart(d, next[0]) < 200 && d >= G[0][0] ? { top: `Next here: ${say(next[0])}`, t: next[1] } : { top: '', t: n };
  };
  const slot = []; // where each sign's lettering sits on the shared sheet
  function layout() { let x = 0, y = 0; for (const big of [true, false]) { x = 0; V.forEach((v, i) => { if ((v[8].length > 1) !== big) return; const h = big ? 384 : 96; if (x + 1024 > W) { x = 0; y += h; } slot[i] = [x, y, 1024, h]; x += 1024; }); y += big ? 384 : 96; } H = y; }
  function lines(g, t, wide, tall, max) { // the largest type that fits, on up to max lines
    let best = [0, [t]]; const q = t.split(' '); g.font = `900 100px ${FONT}`;
    for (let n = 1; n <= Math.min(max, q.length); n++) { const goal = g.measureText(t).width / n, L = ['']; for (const w of q) { const l = L[L.length - 1], u = l ? l + ' ' + w : w; if (l && L.length < n && g.measureText(u).width > goal * 1.12) L.push(w); else L[L.length - 1] = u; } const f = Math.min(wide / Math.max(...L.map(l => g.measureText(l).width)) * 100, tall / L.length / .98); if (f > best[0]) best = [f, L]; }
    return best;
  }
  function put(g, t, x, y, wide, tall, max, color) { const [f, L] = lines(g, t, wide, tall, max); g.font = `900 ${f}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; L.forEach((l, i) => g.fillText(l, x, y + (i - (L.length - 1) / 2) * f * .98 + f * .355)); }
  function panel(g, x, y, w, h, wm, hm, f) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(w / wm / 100, h / hm / 100); f(g, wm * 100, hm * 100); g.restore(); }
  function paint(d) {
    V.forEach((v, i) => {
      const [x, y, w, h] = slot[i], s = what(v, d);
      if (v[8] === 'b') panel(ctx, x, y, w, h, v[6], v[7], (g, a, b) => { g.fillStyle = '#7d0f17'; g.fillRect(0, 0, a, b); const L = [...s.tall], u = (a - 60) / L.length; g.fillStyle = '#ffd98a'; g.textAlign = 'center'; g.font = `900 ${Math.min(u * 1.12, b * .8)}px ${FONT}`; L.forEach((c, j) => { g.save(); g.translate(30 + (j + .5) * u, b / 2); g.rotate(-Math.PI / 2); g.fillText(c, 0, Math.min(u * 1.12, b * .8) * .355); g.restore(); }); });
      else if (v[8] === 'm') {
        const face = (g, a, b, end) => { g.fillStyle = '#fbf6e6'; g.fillRect(0, 0, a, b); const m = 24, N = s.name.replace(/ Theat(re|er)$/, '').toUpperCase(); if (!s.t) return put(g, s.name.toUpperCase(), a / 2, b / 2, a - 2 * m - 20, b - 2 * m, end ? 3 : 1, '#8f1119'); if (end) return put(g, s.t.toUpperCase(), a / 2, b / 2, a - 2 * m - 10, b - 2 * m, 3, '#141311'); g.fillStyle = '#a3131d'; g.fillRect(0, 0, a, b * .33); put(g, N + (s.sub ? '  ·  ' + s.sub.toUpperCase() : ''), a / 2, b * .235, a - 90, b * .19, 1, '#fff3cf'); put(g, s.t.toUpperCase(), a / 2, b * .62, a - 2 * m - 20, b * .5, s.t.length > 26 ? 2 : 1, '#141311'); };
        panel(ctx, x, y, 760, h, v[5], v[6], (g, a, b) => face(g, a, b)); panel(ctx, x + 760, y, 264, h, v[7], v[6], (g, a, b) => face(g, a, b, true));
      } else panel(ctx, x, y, w, h, v[5], v[6], (g, a, b) => { g.fillStyle = s.on ? '#12266e' : '#0b0d12'; g.fillRect(0, 0, a, b); if (s.top) put(g, s.top.toUpperCase(), a / 2, b * .17, a * .8, b * .13, 1, '#ffc91c'); put(g, s.t.toUpperCase(), a / 2, s.top ? b * .59 : b / 2, a * .88, b * (s.top ? .62 : .7), 3, '#ffffff'); });
    });
    tex.needsUpdate = true; shown = d;
  }
  function build() {
    layout(); const cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k; ctx = cv.getContext('2d'); ctx.scale(k, k); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; tex.minFilter = THREE.LinearMipmapLinearFilter; uniforms.uSay.value = tex;
    const P = [], N = [], T = [], F = [], Q = []; owner = [];
    V.forEach((v, i) => {
      if (v[9]) { // a screen that curves around an opening
        const [x, y, w, h] = slot[i], L = v[9], far = [0]; for (let j = 1; j < L.length; j++) far.push(far[j - 1] + Math.hypot(L[j][0] - L[j - 1][0], L[j][1] - L[j - 1][1])); const all = far[far.length - 1];
        for (let j = 1; j < L.length; j++) { const A = L[j - 1], B = L[j], l = far[j] - far[j - 1], n = [-(B[1] - A[1]) / l, (B[0] - A[0]) / l, 0], at = [[all - far[j - 1], 0], [all - far[j], 0], [all - far[j], v[6]], [all - far[j - 1], v[6]]], p = [[...A, v[3]], [...B, v[3]], [...B, v[3] + v[6]], [...A, v[3] + v[6]]]; for (const q of [0, 1, 2, 0, 2, 3]) { P.push(p[q][0] - 24000, p[q][1] - 24000, p[q][2]); N.push(...n); T.push((x + w * at[q][0] / all) / W, 1 - (y + h - h * at[q][1] / v[6]) / H); Q.push(...at[q]); F.push(all, v[6], 4); } owner.push(i, i); }
        return;
      }
      const [x, y, w, h] = slot[i], c = Math.cos(v[4]), s = Math.sin(v[4]), X = v[1] - 24000, Y = v[2] - 24000, Z = v[3], b = v[8] === 'b', m = v[8] === 'm', a = b ? .5 : v[5], out = v[7], up = v[6], pt = (u, o, z) => [X - s * u + c * o, Y + c * u + s * o, Z + z];
      const quad = (A, B, C, E, n, wide, tall, kind, r) => { const uv = r ? r : [[0, 0], [0, 0], [0, 0], [0, 0]], at = [[0, 0], [wide, 0], [wide, tall], [0, tall]], p = [A, B, C, E]; for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...p[j]); N.push(...n); T.push(...uv[j]); Q.push(...at[j]); F.push(wide, tall, kind); } owner.push(i, i); };
      const box = (x0, x1) => [[x0 / W, 1 - (y + h) / H], [x1 / W, 1 - (y + h) / H], [x1 / W, 1 - y / H], [x0 / W, 1 - y / H]], side = [[(x + w) / W, 1 - (y + h) / H], [(x + w) / W, 1 - y / H], [x / W, 1 - y / H], [x / W, 1 - (y + h) / H]], R_ = [-s, c, 0], L_ = [s, -c, 0], O = [c, s, 0], h2 = a / 2, tk = m ? 2 : 0;
      quad(pt(-h2, out, 0), pt(h2, out, 0), pt(h2, out, up), pt(-h2, out, up), O, a, up, b ? 0 : m ? 1 : 4, b ? null : box(x, x + (m ? 760 : w)));     // front
      quad(pt(h2, out, 0), pt(h2, 0, 0), pt(h2, 0, up), pt(h2, out, up), R_, out, up, b ? 1 : tk, b ? side : m ? box(x + 760, x + 1024) : null);
      quad(pt(-h2, 0, 0), pt(-h2, out, 0), pt(-h2, out, up), pt(-h2, 0, up), L_, out, up, b ? 1 : tk, b ? side : m ? box(x + 760, x + 1024) : null);
      quad(pt(-h2, out, up), pt(h2, out, up), pt(h2, 0, up), pt(-h2, 0, up), [0, 0, 1], a, out, 0); quad(pt(-h2, 0, 0), pt(h2, 0, 0), pt(h2, out, 0), pt(-h2, out, 0), [0, 0, -1], a, out, m ? 3 : 0);
    });
    const G = new THREE.BufferGeometry(); for (const [n, L, z] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['face', F, 3], ['at', Q, 2]]) G.setAttribute(n, new THREE.Float32BufferAttribute(L, z));
    mesh = new THREE.Mesh(G, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, side: THREE.DoubleSide })); mesh.frustumCulled = false; scene.add(mesh);
  }
  me.draw = (d, depth, nf) => {
    me.seen = me.on && d < 3200 * (small ? .7 : 1); if (!me.seen) return;
    if (!mesh) { if (!asked) { asked = true; Promise.all(['venues.json', 'tonight.json'].map(u => fetch(u).then(r => { if (!r.ok) throw r.status; return r.json(); }))).then(([a, b]) => { V = a; D = b; build(); poke(); }).catch(() => setTimeout(() => { asked = false; poke(); }, 15000)); } return; }
    const t = today(); if (t !== shown) paint(t); uniforms.uBeat.value = performance.now() / 1000 % 3600; uniforms.uD.value = depth; uniforms.uNF.value = nf; R.render(scene, cam); me.drawn = V.length;
  };
  me.hit = (px, py, w, h, far) => {
    if (!me.seen || !mesh) return null; ray.setFromCamera({ x: px / w * 2 - 1, y: 1 - py / h * 2 }, cam); const q = ray.intersectObject(mesh)[0]; if (!q || q.distance > far * 1.02 + 4) return null;
    const v = V[owner[q.faceIndex]], s = what(v, today()), m = v[8] === 'm', S = s.s, src = `<a href="https://en.wikipedia.org/wiki/${m && v[0] !== 'Radio City Music Hall' ? 'Broadway_theatre' : encodeURIComponent(v[0].replace(/ /g, '_'))}" target="_blank" rel="noopener">Wikipedia</a>`, as = `${say(D.asof)}, ${D.asof.slice(0, 4)}`;
    const line = S ? `${S.t}. ${s.sub ? s.sub + '.' : `Opened ${say(S.a)}, ${S.a.slice(0, 4)}${S.b ? `, and listed to run through ${say(S.b)}, ${S.b.slice(0, 4)}` : ''}.`} Listing from ${src}, checked ${as}.` : v[8].length > 1 ? `${s.on ? 'Listed for this date: ' + s.t : s.top ? `${s.top}, ${s.t}` : 'Nothing listed for this date'}. ${v[8] === 'msg' ? 'Only games are listed here; concerts aren’t.' : ''} From ${v[8] === 'barclays' ? '<a href="https://www.barclayscenter.com/events" target="_blank" rel="noopener">Barclays Center</a> and ' : ''}Wikipedia’s season pages, checked ${as}.` : 'This sign shows only the name, because no listing for this date was found that the model may use.';
    return { x: v[1], y: v[2], z: v[3], info: [v[0], `${line} The sign’s size and plain lettering are drawn, not copied.`] };
  };
  return me;
}
