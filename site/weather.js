// Weather you can pick, or the weather now in Central Park. It changes the light, the haze and what's on the ground. It doesn't change traffic or flooding.
import * as THREE from './vendor/three.module.min.js';
import * as S from './shaders.js';
// sun and sky: how much light gets through, by day. air: color of the haze, how far it takes over the sky, its strength at the distance you're looking, and the shortest it can cut the view (m). lamps: how far lights come on by day
export const WX = {
  clear: { name: 'Clear', key: '', icon: '', sun: 1, sky: [1, 1, 1], gnd: 1, lamps: 0, air: null },
  cloudy: { name: 'Cloudy', key: 'c', icon: 'cloud', sun: .16, sky: [1.36, 1.25, 1.12], gnd: 1.6, lamps: .05, air: [[.40, .45, .50], .55, .05, 9000] },
  rain: { name: 'Rain', key: 'r', icon: 'rain', sun: .05, sky: [1.02, .97, .9], gnd: 1.3, lamps: .32, air: [[.33, .38, .425], .8, .15, 3200] },
  snow: { name: 'Snow', key: 'n', icon: 'snow', sun: .08, sky: [1.62, 1.5, 1.34], gnd: 1.5, lamps: .2, air: [[.70, .735, .77], .88, .3, 1300] },
  fog: { name: 'Fog', key: 'g', icon: 'fog', sun: .07, sky: [1.28, 1.19, 1.07], gnd: 1.5, lamps: .3, air: [[.60, .635, .66], .97, 1.35, 260] } };
const mix = (a, b, k) => a + (b - a) * k, blend = (a, b, k) => Array.isArray(a) ? a.map((v, i) => blend(v, b[i], k)) : mix(a, b, k);
// Rain runs from a drizzle to a downpour. A light rain looks much like a cloudy day; the numbers above for rain are a heavy one, and those for snow a heavy snow.
const FALLS = ['sun', 'sky', 'gnd', 'lamps', 'air'], graded = (id, amt) => { const w = WX[id]; if (id !== 'rain' && id !== 'snow') return w; const k = amt ** (id === 'rain' ? .8 : .6), o = { ...w }; for (const f of FALLS) o[f] = blend(WX.cloudy[f], w[f], k); if (id === 'rain') o.air = [o.air[0], o.air[1], o.air[2], 9000 * (3200 / 9000) ** k]; else o.air = [o.air[0], o.air[1], o.air[2], 9000 * (1300 / 9000) ** k]; return o; };
export const RAINS = { light: .25, rain: .6, heavy: 1 };
export function weather({ R, U, cam, small }) {
  const me = { id: 'clear', amt: .6, now: WX.clear, get w() { return me.now; } }, still = matchMedia('(prefers-reduced-motion:reduce)'), scene = new THREE.Scene(), D = { uD: { value: null }, uNF: { value: new THREE.Vector2() }, uT: { value: 0 }, uBox: { value: 60 }, uAmt: { value: .6 } };
  const seeds = (n, two) => { const g = new THREE.BufferGeometry(), a = new Float32Array(n * (two ? 6 : 3)), e = new Float32Array(n * (two ? 2 : 1)); for (let i = 0; i < n; i++) { const p = [Math.random(), Math.random(), Math.random()]; a.set(p, i * (two ? 6 : 3)); if (two) { a.set(p, i * 6 + 3); e[i * 2 + 1] = 1; } } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1)); return g; };
  const mat = (v, f) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...D }, transparent: true, depthTest: false, depthWrite: false, vertexShader: v, fragmentShader: f }), rain = new THREE.LineSegments(seeds(small ? 2600 : 6000, true), mat(S.rainVS, S.rainFS)), snow = new THREE.Points(seeds(small ? 2600 : 6500), mat(S.snowVS, S.snowFS)); for (const m of [rain, snow]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  // what the last hourly report amounts to, as one of the five kinds of weather
  me.kind = p => { const say = [p.textDescription, ...(p.presentWeather || []).map(w => w.weather)].join(' ').toLowerCase(), see = p.visibility?.value, sky = (p.cloudLayers || []).map(l => l.amount); return /snow|sleet|ice[ _]pellets|flurr/.test(say) ? 'snow' : /rain|drizzle|shower|thunder/.test(say) ? 'rain' : /fog/.test(say) || see && see < 1200 ? 'fog' : sky.some(a => a === 'OVC' || a === 'BKN') || /overcast|mostly cloudy/.test(say) ? 'cloudy' : 'clear'; };
  // how hard it is coming down, 0 to 1. The report's own light, moderate or heavy sets the band; the last hour's rainfall, when it is given, places it within the band. The bands are the Weather Service's: 2.5 and 7.6 mm an hour
  me.level = p => { const W = (p.presentWeather || []).filter(w => /rain|drizzle|shower|thunder|snow|ice_pellets|sleet/.test(w.weather || '')), say = (p.textDescription || '').toLowerCase(), band = /heavy/.test(say) ? 2 : /light|flurr/.test(say) ? 0 : 1,
    hard = W.map(w => w.intensity === 'heavy' ? 2 : w.intensity === 'light' ? 0 : w.intensity === 'moderate' ? 1 : band), b = hard.length ? Math.max(...hard) : band, mm = me.hour(p), at = (lo, hi) => mm === null ? .5 : Math.min(1, Math.max(0, (mm - lo) / (hi - lo)));
    const a = b === 2 ? .85 + .15 * at(7.6, 20) : b === 1 ? .45 + .3 * at(2.5, 7.6) : .14 + .26 * at(0, 2.5); return /drizzle/.test(say) && !/rain/.test(say) ? a * .55 : a; };
  // rain in the hour before a regular hourly report, mm. Reports in between give a part of an hour, so they don't count
  me.hour = p => { const v = p.precipitationLastHour?.value, m = new Date(p.timestamp).getUTCMinutes(); return typeof v === 'number' && v >= 0 && m > 48 && m < 57 ? v : null; };
  me.wind = (speed, from) => { const k = speed === null ? null : Math.max(0, speed), a = (from ?? 0) * Math.PI / 180; U.uSeaAmp.value = k === null ? 1 : Math.min(1.7, .5 + k / 9); if (k === null) U.uBlow.value.set(.07, .03); else U.uBlow.value.set(-Math.sin(a) * k * .045, -Math.cos(a) * k * .045); };
  me.falling = () => (me.id === 'rain' || me.id === 'snow') && !me.hold && !still.matches && !document.hidden;
  me.set = (id, amt) => { me.id = WX[id] ? id : 'clear'; if (amt !== undefined) me.amt = amt; me.now = graded(me.id, me.amt); D.uAmt.value = me.amt; rain.visible = id === 'rain'; snow.visible = id === 'snow'; rain.geometry.setDrawRange(0, 2 * Math.round((small ? 2600 : 6000) * me.amt ** 1.2)); snow.geometry.setDrawRange(0, Math.round((small ? 2600 : 6500) * (.15 + .85 * me.amt))); };
  // called when the light is worked out
  me.light = plain => { const w = plain ? WX.clear : me.w; U.uRain.value = !plain && me.id === 'rain' ? .4 + .6 * me.amt : 0; U.uSnow.value = !plain && me.id === 'snow' ? 1 : 0; U.uSunCol.value.multiplyScalar(w.sun); U.uSky.value.set(U.uSky.value.x * w.sky[0], U.uSky.value.y * w.sky[1], U.uSky.value.z * w.sky[2]); U.uGnd.value.multiplyScalar(w.gnd); U.uDusk.value = Math.max(U.uDusk.value, w.lamps); };
  // called for each full drawing, once the clear-day sky and haze are set. d: distance to what you're looking at
  me.air = (d, plain) => { const a = !plain && me.w.air; if (!a) return; const [c, k, f, near] = a, n = 1 - .84 * U.uNight.value, b = U.uBg.value; b.set(b.x + (c[0] * n - b.x) * k, b.y + (c[1] * n - b.y) * k, b.z + (c[2] * n - b.z) * k); U.uFog.value = Math.max(U.uFog.value, Math.min(f / d, 1 / near)); };
  me.draw = (d, depth, nf) => { if (!me.falling()) return; D.uD.value = depth; D.uNF.value.copy(nf); D.uT.value = performance.now() / 1000 % 4096; D.uBox.value = 26 * 2 ** Math.round(Math.log2(Math.min(700, Math.max(26, d * .62)) / 26)); R.render(scene, cam); };
  return me;
}
