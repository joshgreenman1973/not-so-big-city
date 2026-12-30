// Landmarks lit from outside after dark, each from night photographs. Positions are in the building's own frame: x along its long side, u that side's direction.
// box: the part that is lit. soft: extra meters over which its edges fade. bands: height the light starts at, meters over which it fades, for up to two rows of lamps. color: linear light.
export const FLOODS = [
  { bin: 3029667, name: 'Brooklyn Museum', c: [25088.5, 19725.9], u: [.9657, -.2596], box: [-24, 8, 7, 60], bands: [2, 34], color: [.44, .47, .47], say: 'White light on the front' },
  { bin: 3029667, name: 'Brooklyn Museum', c: [25088.5, 19725.9], u: [.9657, -.2596], box: [-84, 26, 84, 40], bands: [2, 22], color: [.15, .16, .16] },
  { bin: 1035381, name: 'Grand Central Terminal', c: [23944.1, 28807.7], u: [.8729, -.4879], box: [-49, -50, 49, 46], bands: [5, 60], color: [.50, .35, .17], say: 'Warm light on the walls' },
  { bin: 1016278, name: 'Flatiron Building', c: [22892.8, 27513.8], u: [.1058, .9944], box: [-36, -16, 36, 16], bands: [69, 9, 17.4, 3.2], color: [.72, .50, .22], say: 'Warm light on the crown and above the fourth floor' },
  { bin: 1083810, name: 'Metropolitan Museum of Art', c: [25098.9, 31779.9], u: [.4818, .8763], box: [-156, -104, 156, -66], bands: [3, 42], color: [.52, .42, .25], say: 'Warm light on the Fifth Avenue front' },
  { bin: 1084820, name: 'James A. Farley Building', c: [22369.3, 28676.3], u: [.8738, -.4863], box: [92, -61, 124, 61], bands: [5, 20, 21.5, 5], color: [.42, .35, .23], say: 'Warm light on the Eighth Avenue columns and cornice' },
  { bin: 1078981, name: 'New York Stock Exchange', c: [21069.5, 23721.2], u: [.8873, -.4611], box: [12, -23, 30, 23], bands: [7, 34], color: [.50, .40, .47], say: 'Pale pink and white light on the Broad Street columns' },
  { bin: 1079147, name: 'City Hall', c: [21515.4, 24368.1], u: [.8324, -.5542], box: [-11, -24, 11, 12], bands: [2, 60], color: [.42, .43, .44], say: 'White light on the entrance and cupola' },
  { bin: 1079147, name: 'City Hall', c: [21515.4, 24368.1], u: [.8324, -.5542], box: [-35, -24, 35, 22], bands: [2, 16], color: [.11, .11, .10] },
  { bin: 3000256, name: 'Brooklyn Borough Hall', c: [22842.1, 22149.7], u: [.9976, -.0699], box: [-14, 0, 14, 30], bands: [3, 26], color: [.50, .33, .13], say: 'Warm light on the columns. The colors change for holidays' },
  { bin: 1083861, name: 'Radio City Music Hall', c: [23771.9, 29596], u: [.8752, -.4837], box: [-94, -52, -40, 14], bands: [11, 14], color: [.24, .013, .068], soft: 16, say: 'Red light around the Radio City signs' },
];
const f = v => Number(v).toFixed(4), n = FLOODS.length, list = (t, g) => `const ${t} ${g[0]}[${n}]=${t}[${n}](${FLOODS.map(q => `${t}(${g[1](q).map(f).join()})`).join()});`;
// GLSL: which of them a corner is near, and the light on a point of it. World coordinates have the map's middle, 24000, taken off.
export const FLOODV = `${list('vec3', ['FL_AT', q => [q.c[0] - 24000, q.c[1] - 24000, Math.hypot(Math.max(-q.box[0], q.box[2]), Math.max(-q.box[1], q.box[3])) + 12]])}
float floodOf(vec2 w){ if(uNight<=0.||uMode>.5) return -1.; for(int i=0;i<${n};i++) if(distance(w,FL_AT[i].xy)<FL_AT[i].z) return float(i); return -1.; }`;
export const FLOODF = `${list('vec4', ['FL_ON', q => [q.c[0] - 24000, q.c[1] - 24000, ...q.u]])}
${list('vec4', ['FL_BOX', q => q.box])}
${list('vec4', ['FL_BAND', q => [q.bands[0], q.bands[1], q.bands[2] ?? -1, q.bands[3] ?? 1]])}
${list('vec4', ['FL_RGB', q => [...q.color, q.soft || 0]])}
vec3 flood(float at,vec3 w,vec3 n,float h){ vec3 L=vec3(0.); if(at<0.) return L; float hours=uDusk*(1.-smoothstep(25.75,26.25,uClk)); if(hours<=0.) return L;
  for(int i=int(at+.5);i<${n};i++){ vec4 f=FL_ON[i]; if(distance(f.xy,FL_ON[int(at+.5)].xy)>1.) break; vec2 d=w.xy-f.xy, q=vec2(dot(d,f.zw),dot(d,vec2(-f.w,f.z))); vec4 b=FL_BOX[i], g=FL_BAND[i]; vec2 e=min(q-b.xy,b.zw-q); float in_=smoothstep(-.2,3.2+FL_RGB[i].w,e.x)*smoothstep(-.2,.6+FL_RGB[i].w,e.y); if(in_<=0.) continue;
    float k=smoothstep(g.x-1.6-FL_RGB[i].w*.4,g.x+.6+FL_RGB[i].w*.3,h)*exp(-max(h-g.x,0.)/g.y); if(g.z>=0.) k+=smoothstep(g.z-.5,g.z+.3,h)*exp(-max(h-g.z,0.)/g.w);
    L+=FL_RGB[i].rgb*k*in_*(n.z>.6?.18:n.z<-.4?1.15:1.); }
  return L*hours*1.35; }`;
export const floodRow = bin => { const q = FLOODS.find(q => q.bin === bin && q.say); return q ? ['Floodlights', `${q.say}, from night photographs. The hours, dusk to about 2 a.m., are an estimate`] : null; };
