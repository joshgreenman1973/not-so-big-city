// Court lights at the national tennis center in Flushing Meadows: at full strength for the U.S. Open, at a quarter of it on nights when the public rents the courts.
// x, y: the court's middle in map meters. hw, hl: half the evenly lit area. fall: meters over which the light dies away. top: height of the lamps.
const field = (n, x, y, fall = 6) => ({ n, x, y, hw: 9, hl: 17, fall, top: 15, kind: 0 });
const COURTS = [
  { n: 'Arthur Ashe Stadium', bin: 4467715, x: 34939.4, y: 28503.4, hw: 40, hl: 40, fall: 14, top: 37, kind: 2 },
  { n: 'Louis Armstrong Stadium', bin: 4615049, x: 35078, y: 28625.1, hw: 42, hl: 36, fall: 12, top: 30, kind: 3 },
  { n: 'Grandstand', bin: 4595628, x: 34866, y: 28299.5, hw: 14, hl: 20, fall: 18, top: 27, kind: 1 },
  field(4, 34827.3, 28374), field(5, 34855.5, 28386.5), field(6, 34883.7, 28399), field(7, 34938, 28297.9), field(8, 34963.3, 28308.9), field(9, 34988.7, 28320.4), field(10, 35058.6, 28416.2, 9), field(11, 35086.1, 28428.6, 9),
  field(12, 34924.5, 28356.8, 8), field(13, 35042.6, 28344.3), field(14, 35068.1, 28355.6), field(15, 35093.1, 28366.9), field(16, 35118.4, 28378.2), { ...field(17, 35149.6, 28426.5, 12), top: 20 },
  ...[[34800, 28427.6], [34813, 28433.3], [34826, 28438.9], [34839, 28444.7], [34852, 28450.4]].map((p, i) => ({ ...field('P' + (i + 1), ...p, 3), hw: 5.5, hl: 12 })),
];
export const NCOURT = COURTS.length, courtLight = new Float32Array(NCOURT);
const MID = [34975, 28465, 330];
const days = (y, m, d) => Math.floor(Date.UTC(y, m, d) / 864e5);
// The men's final is the Sunday after Labor Day, and the main draw starts two weeks before it
export function finalDay(year) { const s = days(year, 8, 1), labor = s + (8 - new Date(s * 864e5).getUTCDay()) % 7; return labor + 6; }
const rand = (a, b) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/* date: the evening's own date, as days since 1970. h: hours, running from noon to noon. Returns whether any court is lit */
export function setCourts(date, h, wet, off) {
  let any = false; const now = new Date(date * 864e5), F = finalDay(now.getUTCFullYear()), left = F - date, m = now.getUTCMonth() + now.getUTCDate() / 31, open = left >= 0 && left <= 14, trials = left >= 17 && left <= 20;
  COURTS.forEach((c, i) => { // each court's lights go off at a time of their own
    const r = rand(date, i), q = rand(date + 7, i), field_ = typeof c.n === 'number' || c.kind === 1; let on = 0, end = 0;
    if (off) on = 0;
    else if (open) { if (c.kind === 2) { on = 1; end = left < 2 ? 20.5 : 23.5 + 1.5 * r; } else if (c.kind === 3) { on = 1; end = left >= 6 ? 23 + 1.5 * r : 20.5; } else if (field_) { on = 1; end = left >= 7 ? 21 + 2 * r : left > 2 ? 19.5 + 1.5 * r : 0; } else { on = 1; end = 21; } }
    else if (trials) { if (field_) { on = 1; end = 20.5 + 2 * r; } else if (!c.kind) { on = 1; end = 21; } }
    else if (!wet && !c.kind && m >= 3 && m < 10.97 && !(m > 6.8 && m < 8.8)) { on = q < .6 ? .25 : 0; end = Math.min(now.getUTCDay() === 0 ? 23 : 24, 21 + 3.4 * r); }
    courtLight[i] = h < end ? on : 0; any ||= courtLight[i] > 0;
  }); return any;
}
const f = v => v.toFixed(3), list = (t, g) => `const ${t} ${g[0]}[${NCOURT}]=${t}[${NCOURT}](${COURTS.map(c => `${t}(${g[1](c).map(f).join()})`).join()});`;
export const COURTV = `uniform float uCourtOn; bool byCourts(vec2 w){ return uCourtOn>0.&&distance(w,vec2(${f(MID[0] - 24000)},${f(MID[1] - 24000)}))<${f(MID[2])}; }`;
// light from lamps above a court, on a surface facing n at height h over its ground
export const COURTF = `uniform float uCourt[${NCOURT}]; float ctGround=0.;
${list('vec4', ['CT_AT', c => [c.x - 24000, c.y - 24000, c.fall, c.kind]])}
${list('vec3', ['CT_SZ', c => [c.hw, c.hl, c.top]])}
vec3 courts(vec3 w,vec3 n,float h,vec3 col){ float L=0., E=0.; for(int i=0;i<${NCOURT};i++){ float on=uCourt[i]; if(on<=0.) continue; vec4 c=CT_AT[i]; if(ctGround>.5&&c.w>.5) continue; vec3 z=CT_SZ[i]; vec2 d=c.xy-w.xy; float far_=length(d); if(far_>length(z.xy)+c.z*2.6) continue;
    vec2 q=max(abs(vec2(dot(d,vec2(.913,.408)),dot(d,vec2(-.408,.913))))-z.xy,0.); float a=length(q)/c.z, k=exp(-a*a*1.1)*(1.-smoothstep(z.z-.5,z.z+.5,h)), in_=dot(n.xy,d/max(far_,.1));
    L+=on*k*(n.z>.35?1.:n.z<-.2?.12*step(0.,in_):max(in_,0.)*.75);
    if(c.w>1.5&&c.w<2.5&&h>41.5&&n.z>.15) E+=on*.16; // the closed fabric roof glows a little
    if(c.w<1.5&&h>z.z&&min(col.r,min(col.g,col.b))>.9&&n.z<.5&&a<2.) E=max(E,on*2.2); } // the lamps, hooded on top
  return (lin(col)*L*.8+E)*vec3(.95,1.,1.05)*uDusk; }`;
export const courtRow = bin => { const i = COURTS.findIndex(c => c.bin === bin), kind = i < 0 ? 'field' : i < 2 ? 'show' : 'grand';
  return ['Court lights', kind === 'show' ? 'On for night sessions at the U.S. Open, which start at 7 p.m. When they go off is an estimate' : `Full strength for the U.S. Open${kind === 'field' ? ', a quarter of that when the public rents the courts' : ''}. Which nights and hours they’re on is an estimate`]; };
