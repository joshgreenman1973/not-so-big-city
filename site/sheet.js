// One picture holding everything the street objects need printed on them: countdown digits, the walk signal's hand and person,
// LinkNYC's name and Wi-Fi mark, and four kiosk screens. All drawn here, in the pixel places site/shaders.js looks them up.
import * as THREE from './vendor/three.module.min.js';
export function sheet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const path = (w, ...p) => { g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }, box = (x, y, w, h, f, r = 0) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  // two-digit counters light up seven bars to a digit
  const on = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111], bar = [[16, 14, 48, 14], [13, 18, 13, 60], [51, 18, 51, 60], [16, 64, 48, 64], [13, 68, 13, 110], [51, 68, 51, 110], [16, 114, 48, 114]];
  on.forEach((m, d) => bar.forEach(([a, b, e, f], i) => { if (m >> i & 1) path(9, [d * 64 + a, b], [d * 64 + e, f]); }));
  { const x = 640; g.beginPath(); g.roundRect(x + 40, 56, 48, 56, 18); g.fill(); for (const [a, t] of [[46, 24], [58, 14], [70, 16], [82, 26]]) path(10.5, [x + a, 70], [x + a, t]); path(12, [x + 46, 96], [x + 26, 72], [x + 23, 62]); }
  { const x = 768; g.beginPath(); g.arc(x + 70, 18, 11, 0, 7); g.fill(); path(19, [x + 65, 42], [x + 62, 66]); path(10, [x + 66, 40], [x + 84, 54], [x + 98, 60]); path(10, [x + 62, 40], [x + 44, 52], [x + 38, 68]); path(12, [x + 64, 70], [x + 79, 90], [x + 82, 114]); path(12, [x + 61, 70], [x + 52, 92], [x + 34, 111]); }
  { const x = 960; g.beginPath(); g.arc(x, 98, 9, 0, 7); g.fill(); for (const r of [30, 54, 78]) { g.lineWidth = 12; g.beginPath(); g.arc(x, 98, r, -Math.PI * .75, -Math.PI * .25); g.stroke(); } }
  g.textBaseline = 'middle'; g.font = '700 54px "Helvetica Neue",Helvetica,Arial,sans-serif'; g.fillStyle = '#4c8fb8'; g.fillText('Link', 6, 162); const w = g.measureText('Link').width; g.fillStyle = '#3c4248'; g.fillText('NYC', 6 + w, 162);
  const words = (x, y, size, lines, f = '#fff') => { g.fillStyle = f; g.font = `700 ${size}px "Helvetica Neue",Helvetica,Arial,sans-serif`; lines.forEach((t, i) => g.fillText(t, x, y + i * size * 1.12)); };
  box(0, 192, 180, 320, '#1257b8'); words(16, 228, 27, ['Free', 'super-fast', 'Wi-Fi']); g.strokeStyle = '#8fd0ff'; for (const r of [26, 50, 74]) { g.lineWidth = 11; g.beginPath(); g.arc(90, 452, r, -Math.PI * .75, -Math.PI * .25); g.stroke(); } box(82, 444, 16, 16, '#8fd0ff', 8);
  for (let i = 0; i < 10; i++) box(180, 192 + i * 32, 180, 33, ['#2b1457', '#3a1a6b', '#5a2380', '#842c86', '#b03a7c', '#d5506a', '#ee7257', '#f99a4c', '#fdc04f', '#ffe07a'][i]); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(270, 420, 34, 0, 7); g.fill(); [[180, 60], [204, 92], [222, 70], [246, 120], [262, 84], [286, 104], [304, 66], [326, 88], [344, 54]].forEach(([x, h]) => box(x, 512 - h, 20, h, '#170a33'));
  box(360, 192, 180, 320, '#f4f1e8'); words(376, 230, 27, ['Free calls', 'to anywhere', 'in the U.S.'], '#15202b'); box(376, 372, 148, 100, '#0a8f6c', 14); words(398, 424, 46, ['311'], '#fff');
  box(540, 192, 180, 320, '#ffcf46'); for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) if ((i * 7 + j * 5) % 3) { g.fillStyle = ['#d5402b', '#17384f', '#0f7c8c'][(i + j) % 3]; g.beginPath(); if ((i + j) % 2) g.arc(558 + i * 36, 210 + j * 36, 15, 0, 7); else g.rect(543 + i * 36, 195 + j * 36, 30, 30); g.fill(); }
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.save(); g.translate(796, 272); g.scale(1, 2.5); g.font = '700 66px "Helvetica Neue",Helvetica,Arial,sans-serif'; g.fillText('BUS', 0, 3, 136); g.translate(150, 0); g.fillText('ONLY', 0, 3, 138); g.restore();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
