// Place names over the map: boroughs, neighborhoods, water, parks, bridges, landmarks and, close in, streets.
// Which show depends on how well known each is and how much of the city is in view (site/labels.json, from bake/labels.py). Anything behind a building stays hidden.
import * as THREE from './vendor/three.module.min.js';
import { mapPlaces } from './mapplaces.js';
import { HID } from './shaders.js';
const C0 = 24000, N = 160, INK = { B: '#ffffff', h: '#ffffff', w: '#86d3ff', p: '#93ee7c', i: '#ffffff', b: '#ff9f68', l: '#ffcf3f', s: '#dfe2dd', cem:'#f4d4b1', hd:'#ffe0ef' }; // areas white, landmarks gold, bridges orange, parks green, water blue. The key in index.html uses the same colors.
// the least-known place of each kind worth naming when the view is this wide, in meters
const least = { h: d => d > 26000 ? 999 : d > 14000 ? 30 : d > 8000 ? 19 : d > 5000 ? 12 : d > 3000 ? 6 : 2, l: d => d > 14000 ? 999 : d > 8000 ? 74 : d > 5000 ? 45 : d > 3000 ? 32 : d > 1800 ? 24 : 15, p: d => d > 26000 ? 999 : d > 12000 ? 80 : d > 7000 ? 30 : d > 4000 ? 13 : d > 2200 ? 8 : 5, b: d => d > 14000 ? 999 : d > 7000 ? 32 : d > 3500 ? 10 : 5, i: d => d > 22000 ? 999 : d > 9000 ? 24 : 8, w: d => d > 60000 ? 999 : d > 20000 ? 55 : d > 9000 ? 40 : 10, B: d => d > 9000 && d < 90000 ? 0 : 999 };
const ORDER = { c: 80, cem: 65, hd: 62, B: 400, w: 60, h: 100, l: 70, b: 70, p: 55, i: 50, s: 0 };
export function labels({ R, cam, groundZ, small, streets, on, only, reserved }) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.id = 'names'; cv.setAttribute('aria-hidden', 'true'); document.querySelector('#c').after(cv);
  const me = { on: true, n: 0 }, live = new Map(); let D = null, asked = false, W = 0, H = 0, dpr = 1, last = '', wait = false, busy = false, blank = true, isolated = false, hovered = null;
  // which anchors are hidden: each is one pixel of a small picture, tested against the scene's depth
  const geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(N * 3), 3); pos.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', pos); geo.setAttribute('slot', new THREE.BufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1));
  const nf = { value: null }, dep = { value: null }, mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uD: dep, uNF: nf }, vertexShader: `precision highp float; uniform mat4 projectionMatrix,viewMatrix; in vec3 position; in float slot; out vec3 vP; void main(){ vec4 q=projectionMatrix*viewMatrix*vec4(position,1.); vP=q.xyz/q.w*.5+.5; gl_PointSize=1.; gl_Position=vec4((slot+.5)/${N}.*2.-1.,0.,0.,1.); }`, fragmentShader: 'precision highp float; precision highp sampler2D;' + HID.split('bool hid')[0] + 'in vec3 vP; layout(location=0) out vec4 o; void main(){ ivec2 z=textureSize(uD,0); float a=lz(vP.z),far=0.; for(int k=0;k<5;k++){ vec2 e=vec2(k==1?-5:k==2?5:0,k==3?-5:k==4?5:0); far=max(far,lz(texelFetch(uD,clamp(ivec2(vP.xy*vec2(z)+e),ivec2(0),z-1),0).r)); } o=vec4(a>far+2.+.004*far?0.:1.); }', depthTest: false, depthWrite: false });
  const pts = new THREE.Points(geo, mat), scene = new THREE.Scene(), rt = new THREE.WebGLRenderTarget(N, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), buf = new Uint8Array(N * 4); pts.frustumCulled = false; scene.add(pts);
  const v = new THREE.Vector3(), M = new THREE.Matrix4(), size = (k, r, d) => { const s = small ? .92 : 1; return s * (k === 'B' ? 22 : k === 'h' ? (d > 5000 && r > 30 ? 17.5 : 16.5) : k === 'i' ? 14 : k === 'w' ? 14 : k === 's' ? 12.5 : 13); }, font = (k, r, d) => `${k === 'w' ? 'italic 500' : k === 's' ? 500 : 700} ${size(k, r, d)}px "Helvetica Neue",Helvetica,Arial,sans-serif`.replace('italic ', '');
  const at = (x, y, z) => { v.set(x - C0, y - C0, z).applyMatrix4(M); return v.z < 1 && v.z > -1 ? [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H] : null; };
  // Label animation and depth readback do not need another city render.
  const canvas = document.querySelector('#c'), hits=[];
  me.hit = (x,y) => hits.find(h=>x>=h.l && x<=h.r && y>=h.t && y<=h.b)?.spot;
  function hover(spot) {
    if (hovered===spot) return;
    hovered=spot;
    canvas.classList.toggle('overName',!!spot);
    me.pending=true;
  }
  canvas.addEventListener('pointermove',e=>{
    if (e.pointerType==='mouse') hover(e.buttons ? null : me.hit(e.clientX,e.clientY));
  });
  for (const e of ['pointerleave','pointerdown']) canvas.addEventListener(e,()=>hover(null));
  // Reserve controls and other layers' station labels before placing text.
  let walls=null;
  me.shift=()=>{ walls=null; last=''; me.pending=true; };
  const controls = document.querySelectorAll('#head,#bar,#maptools,#locator,#scale,#card,#sign,.pan,#ahBoth,#key,#ruler,#yrb,#intro,#drop');
  const observer=new ResizeObserver(me.shift);
  for (const el of controls) observer.observe(el);
  function panels() {
    if (!walls) {
      walls=[];
      for (const el of controls) {
        const r=el.getBoundingClientRect();
        if (r.width && r.height && getComputedStyle(el).visibility!=='hidden')
          walls.push([r.left-4,r.top-4,r.right+4,r.bottom+4]);
      }
    }
    return walls.concat(reserved());
  }
  // Let long institution names wrap at a word boundary. Keep the two lines
  // balanced and measure the same box for placement, drawing and tapping.
  function linesFor(name, k) {
    const limit=small ? 146 : 196;
    if (k!=='c' && k!=='cem' && k!=='hd' || g.measureText(name).width<=limit) return [name];
    const words=name.split(' ');
    let i=1, best=Infinity;
    for (let j=1; j<words.length; j++) {
      const left=g.measureText(words.slice(0,j).join(' ')).width;
      if (left>limit) break;
      const score=Math.abs(left-g.measureText(words.slice(j).join(' ')).width);
      if (score<best) { i=j; best=score; }
    }
    return [words.slice(0,i),words.slice(i)].filter(a=>a.length).map(a=>{
      if (g.measureText(a.join(' ')).width<=limit) return a.join(' ');
      while (a.length>1 && g.measureText(a.join(' ')+'…').width>limit) a.pop();
      return a.join(' ')+'…';
    });
  }
  function choose(f) {
    const d = f.d, L = [], box = panels(), most = small ? 16 : 34, hits = b => box.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
    const tryOne = (id,n,x,y,z,k,r,turn,line,spot) => {
      const p=at(x,y,z);
      if (!p || p[0]<12 || p[1]<12 || p[0]>W-12 || p[1]>H-12) return;
      const old=live.get(id), s=size(k,r,d), cached=old?.w0===s && old.n===n;
      g.font=font(k,r,d);
      const lines=cached ? old.lines : linesFor(n,k);
      const w=cached ? old.w : Math.max(...lines.map(text=>g.measureText(text).width));
      const h=s+(lines.length-1)*s*1.16, c=Math.abs(Math.cos(turn)), q=Math.abs(Math.sin(turn));
      const a=(w*c+h*q)/2+7, b=(w*q+h*c)/2+(k==='s'?5:8);
      const up=k==='l' || k==='c' ? h/2+8 : 0;
      const e=[p[0]-a,p[1]-up-b,p[0]+a,p[1]-up+b];
      if (e[0]<4 || e[2]>W-4 || e[1]<2 || e[3]>H-2 || line && w>line*.94 || hits(e)) return;
      box.push(e);
      L.push({id,n,x,y,z,k,r,turn,w,h,lines,w0:s,up,spot});
      return true;
    };
    const source = only.on ? only.places : D;
    if (source) {
      const R2=(d*2.6)**2, candidates=[];
      for (const o of source) {
        if (o.k==='c' ? d>10500 : o.k==='cem' || o.k==='hd' ? d>26000 : !only.on && o.rank<least[o.k](d) || only.on && d>22000) continue;
        const dist=(o.x-f.x)**2+(o.y-f.y)**2;
        if (dist>R2) continue;
        const id=o.k+':'+o.name+':'+o.x;
        candidates.push([ORDER[o.k]+o.rank+(live.get(id)?.want?14:0)-26*Math.sqrt(dist)/d,id,o]);
      }
      candidates.sort((a,b)=>b[0]-a[0]);
      for (const [,id,o] of candidates) {
        if (L.length>=most) break;
        const z=o.k==='l' ? o.z : o.z+groundZ(o.x,o.y)+(o.k==='h'?14:3);
        tryOne(id,o.title||o.name,o.x,o.y,z,o.k,o.rank,0,null,o);
      }
    }
    if (!only.on && d < 1500 && f.tilt > 16) { // streets: along the block nearest the middle of the view, where the name fits
      const S = streets(f.x, f.y, Math.min(700, d * .75)), by = new Map(); for (const s of S) { if (s.r === 2) continue; const p = s.p; for (let q = 0; q + 3 < p.length; q += 2) { const x = (p[q] + p[q + 2]) / 2, y = (p[q + 1] + p[q + 3]) / 2, z = groundZ(x, y) + .5, l = Math.hypot(p[q + 2] - p[q], p[q + 3] - p[q + 1]); if (l < 28) continue; const a = at(p[q], p[q + 1], z), b = at(p[q + 2], p[q + 3], z); if (!a || !b) continue; let dx = b[0] - a[0], dy = b[1] - a[1]; const len = Math.hypot(dx, dy); if (len < 60) continue; if (dx < 0) { dx = -dx; dy = -dy; } const id = 's' + s.n + (x | 0) + ',' + (y | 0), turn = Math.atan2(dy, dx), e = Math.hypot(x - f.x, y - f.y) / d - (live.get(id)?.want ? .25 : 0) + (Math.abs(turn) > 1.2 ? .25 : 0) - Math.min(.3, len / 1500), A = by.get(s.n) || by.set(s.n, []).get(s.n); A.push({ id, n: s.n, x, y, z, turn, len, e }); } }
      const T = [...by.values()].map(A => A.sort((a, b) => a.e - b.e)).sort((a, b) => a[0].e - b[0].e); let n = 0; for (const A of T) { if (n >= (small ? 7 : 14)) break; for (const o of A.slice(0, 4)) if (tryOne(o.id, o.n, o.x, o.y, o.z, 's', 0, o.turn, o.len)) { n++; break; } } }
    for (const o of live.values()) o.want = false; for (const o of L) { const q = live.get(o.id); if (q) Object.assign(q, o, { want: true }); else if (live.size < N) live.set(o.id, { ...o, want: true, a: 0, see: only.on ? true : null }); }
  }
  me.clear = () => {
    if (!blank) {
      g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,cv.width,cv.height);
      blank=true;
    }
    live.clear(); hits.length=0; me.n=0; last=''; hover(null); me.pending=false;
  };
  // A depth test is needed only when the geometry, viewpoint or candidates change.
  me.draw = (f, tex, near, w, h, t, el, rendered) => {
    if (isolated!==only.on) { me.clear(); isolated=only.on; }
    if (!me.on || !on()) return me.clear();
    if (!asked && !only.on) {
      asked=true;
      mapPlaces().then(rows=>{ D=rows; me.shift(); }).catch(()=>{ setTimeout(()=>{asked=false;},10000); });
    }
    if (rendered) wait=true;
    me.pending=false;
    const r = Math.min(devicePixelRatio || 1, 2); if (W !== w || H !== h || dpr !== r) { W = w; H = h; dpr = r; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; last = ''; }
    M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const key = [Math.round(f.x / f.d * 14), Math.round(f.y / f.d * 14), Math.round(Math.log(f.d) * 10), Math.round(f.az / 5), Math.round(f.tilt / 4), W,H].join(); if (key !== last) { last = key; choose(f); wait = true; }
    // ask the graphics chip which anchors are hidden; the answer comes a frame or two later
    if (!only.on && wait && !busy && live.size) { wait=false; const A = [...live.values()].slice(0, N); A.forEach((o, i) => { pos.array[i * 3] = o.x - C0; pos.array[i * 3 + 1] = o.y - C0; pos.array[i * 3 + 2] = o.z + (o.k === 'l' ? 2 : 0); }); pos.needsUpdate = true; geo.setDrawRange(0, A.length); dep.value = tex; nf.value = near; const was = R.getRenderTarget(), auto = R.autoClear; R.autoClear = false; R.setRenderTarget(rt); R.render(scene, cam); busy = true; R.readRenderTargetPixelsAsync(rt, 0, 0, N, 1, buf).then(() => { let c = false; A.forEach((o, i) => { const s = o.k === 'w' || o.k === 'B' || o.k === 'h' && f.d > 2500 || buf[i * 4] > 127; if (o.see !== s) { o.see = s; c = true; } }); if (c) me.pending=true; }).catch(() => { for (const o of A) o.see = true; me.pending=true; }).finally(() => { busy=false; if (wait) me.pending=true; }); R.setRenderTarget(was); R.autoClear = auto; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; blank = false; hits.length=0; me.n = 0; let moving = false; const k = Math.min(1, el * 5);
    for (const [id, o] of live) {
      const goal = o.want && o.see ? 1 : 0;  if (Math.abs(goal - o.a) > .01) { o.a += Math.sign(goal - o.a) * Math.min(k, Math.abs(goal - o.a)); moving = true; } if (!o.want && o.a <= .01) { live.delete(id); continue; } if (o.a <= .01) continue;
      const p = at(o.x, o.y, o.z); if (!p) continue; let turn = 0; if (o.k === 's') { turn = o.turn; } me.n++; g.globalAlpha = o.a; g.font = font(o.k, o.r, f.d); g.save(); g.translate(p[0], p[1] - o.up); if (turn) g.rotate(turn);
      if (o.spot && o.want && o.a>.45) {
        const half=o.w/2+4, y=p[1]-o.up;
        hits.push({l:p[0]-half,r:p[0]+half,t:y-o.h*.5-5,b:y+o.h*.5+5,spot:o.spot});
      }
      if (o.up) {
        g.fillStyle='rgba(17,19,17,.85)';
        g.fillRect(-2.5,o.h/2,5,o.up-o.h/2+2);
        g.fillStyle=o.spot?.ink || INK[o.k];
        g.fillRect(-1,o.h/2+1,2,o.up-o.h/2);
      }
      g.strokeStyle='rgba(13,17,16,.9)';
      g.lineWidth=o.k==='s' ? 3 : 3.6;
      g.fillStyle=o.spot?.ink || INK[o.k];
      for (let i=0;i<o.lines.length;i++) {
        const y=(i-(o.lines.length-1)/2)*o.w0*1.16;
        g.strokeText(o.lines[i],0,y);
        g.fillText(o.lines[i],0,y);
      }
      if (o.spot && hovered===o.spot) g.fillRect(-o.w/2,o.h/2+1,o.w,1.5);
      g.restore();
    }
    g.globalAlpha=1; if (moving) me.pending=true;
  };
  return me;
}
