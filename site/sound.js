// Sound, off until someone turns it on. Nothing here is a recording: each sound is made in the browser from noise and tones,
// and its loudness, side and pace come from what the model has near the viewer at that moment.
export function build(ctx, out) {
  const now = () => ctx.currentTime, rate = ctx.sampleRate, node = (k, o = {}) => { const n = ctx['create' + k](); for (const q in o) if (n[q] && n[q].setValueAtTime) n[q].value = o[q]; else n[q] = o[q]; return n; }, chain = (...a) => { for (let i = 1; i < a.length; i++) a[i - 1].connect(a[i]); return a[a.length - 1]; };
  const all = node('Gain', { gain: .62 }), soft = node('BiquadFilter', { type: 'lowpass', frequency: 16000, Q: .1 }), limit = node('DynamicsCompressor', { threshold: -14, knee: 12, ratio: 8, attack: .004, release: .25 }); chain(all, soft, limit, out);
  const noise = (brown, sec) => { const b = ctx.createBuffer(1, rate * sec, rate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; } const f = Math.floor(rate * .05); for (let i = 0; i < f; i++) d[i] = d[i] * i / f + d[d.length - f + i] * (1 - i / f); const s = node('BufferSource', { buffer: b, loop: true, loopEnd: sec - .05 }); s.start(); return s; };
  const white = noise(false, 5), brown = noise(true, 7), to = (p, v, k = .25) => p.setTargetAtTime(v, now(), k);
  const bed = (src, ...f) => { const g = node('Gain', { gain: 0 }), p = node('StereoPanner'); chain(src, ...f, g, p, all); return { g: g.gain, p: p.pan, f }; }, filt = (type, frequency, Q = .5) => node('BiquadFilter', { type, frequency, Q });
  const hum = bed(brown, filt('lowpass', 260)), road = bed(white, filt('bandpass', 620, .45), filt('lowpass', 1500)), engine = bed(brown, filt('bandpass', 95, .8)), wind = bed(white, filt('bandpass', 330, .7), filt('lowpass', 700)), rain = bed(white, filt('highpass', 1900), filt('lowpass', 9000)), plane = bed(brown, filt('lowpass', 420)), horns = node('Gain'); horns.connect(all);
  const trains = [0, 1, 2].map(() => { const g = node('Gain', { gain: 0 }), p = node('StereoPanner'), roll = node('Gain', { gain: .55 }), ring = node('Gain', { gain: .12 }), click = node('Gain', { gain: 0 }); chain(brown, filt('bandpass', 110, .7), roll, g); chain(white, filt('bandpass', 1350, 5), ring, g); chain(white, filt('bandpass', 420, 1.6), click, g); chain(g, p, all); return { g: g.gain, p: p.pan, click: click.gain, next: 0 }; });
  const wail = node('Oscillator', { type: 'triangle', frequency: 900 }), lfo = node('Oscillator', { type: 'sine', frequency: .24 }), deep = node('Gain', { gain: 370 }), sg = node('Gain', { gain: 0 }), sp = node('StereoPanner'); chain(lfo, deep, wail.frequency); chain(wail, filt('lowpass', 1700), sg, sp, all); wail.start(); lfo.start();
  const me = {
    set(s) { // levels, 0 to about 1
      to(hum.g, s.hum * .55, .8); to(road.g, s.road * .34); to(road.p, s.roadPan || 0); to(engine.g, s.road * .9); to(wind.g, s.wind * .4, 1); to(rain.g, s.rain * .2, .8); to(plane.g, s.plane * 1.3, .6); to(plane.p, s.planePan || 0, .6); to(sg.gain, s.siren * .08, .5); to(sp.pan, s.sirenPan || 0, .5); to(soft.frequency, s.snow ? 3200 : 16000, .8);
      trains.forEach((t, i) => { const q = s.trains[i]; to(t.g, q ? q.a * 1.5 : 0, q ? .2 : .5); if (!q) return; to(t.p, q.pan, .2); // wheels crossing joints: two quick beats for each truck, at the train's own speed
        if (q.v > 2) { const gap = 18 / q.v; if (t.next < now()) t.next = now() + .02; while (t.next < now() + .5) { for (const d of [0, Math.min(.16, 2.1 / q.v)]) { t.click.setValueAtTime(.0001, t.next + d); t.click.linearRampToValueAtTime(3.2, t.next + d + .006); t.click.setTargetAtTime(0, t.next + d + .008, .022); } t.next += gap; } } });
    },
    gull(a, pan = 0) { // a run of falling cries
      const n = 2 + Math.floor(Math.random() * 4), base = 1050 + Math.random() * 350; let t = now() + .02; const p = node('StereoPanner', { pan }), g = node('Gain', { gain: a * .38 }); chain(p, g, all);
      for (let i = 0; i < n; i++) { const L = .2 + Math.random() * .16, o = node('Oscillator', { type: 'sawtooth' }), e = node('Gain', { gain: 0 }), k = base * (1 - i * .025); o.frequency.setValueAtTime(k * .72, t); o.frequency.linearRampToValueAtTime(k * 1.25, t + L * .22); o.frequency.exponentialRampToValueAtTime(k * .7, t + L); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(1, t + .035); e.gain.setTargetAtTime(0, t + L * .7, .05); chain(o, filt('bandpass', k * 1.9, 1.3), e, p); o.start(t); o.stop(t + L + .4); t += L + .07 + Math.random() * .1; }
    },
    horn(a, pan = 0) { // one long blast, five seconds
      const t = now() + .05, p = node('StereoPanner', { pan }), g = node('Gain', { gain: 0 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * .2, t + .35); g.gain.setValueAtTime(a * .2, t + 4.6); g.gain.setTargetAtTime(0, t + 4.6, .45);
      const f = filt('lowpass', 750, .8); chain(f, g, p, horns); for (const [k, d] of [[98, 0], [98, 5], [147, -4], [196, 3]]) { const o = node('Oscillator', { type: 'sawtooth', frequency: k, detune: d }); o.connect(f); o.start(t); o.stop(t + 8); }
    }
  };
  return me;
}
export function sound({ look, button }) {
  const me = { on: false }; let ctx, a, timer, was = new Map(), ferry = new Map(), last = 0, gullAt = 0;
  const pan = (dx, dy, az) => { const l = Math.hypot(dx, dy) || 1; return (dx * Math.cos(az) - dy * Math.sin(az)) / l * Math.min(1, l / 60) * .8; };
  me.step = () => { // four times a second
    const s = look(), ear = s.ear, far = (x, y, z = 0) => Math.hypot(x - ear.x, y - ear.y, z - ear.z), t = performance.now() / 1000, dt = t - last; last = t; const run = s.speed > 0 && s.speed <= 12 ? 1 : 0;
    const o = { hum: Math.min(1, .15 + s.busy * .85) * Math.max(0, 1 - ear.z / 5000), road: 0, wind: Math.min(1, .06 + ear.z / 1600), rain: s.rain, snow: s.snow, plane: 0, siren: 0, trains: [] };
    let L = 0, R = 0; if (run) for (const c of s.cars) { const d = far(c.x, c.y), g = Math.min(1, Math.abs(c.v) / 14) * (12 / (12 + d)) ** 2; const p = pan(c.x - ear.x, c.y - ear.y, ear.az); L += g * (1 - p); R += g * (1 + p); } o.road = Math.min(1, Math.sqrt((L + R) / 2) * .9); o.roadPan = L + R ? (R - L) / (L + R) * .8 : 0;
    const seen = new Map(), T = []; for (const v of s.moving) { const d = far(v.x, v.y, v.z); if (d > (v.boat ? 4000 : 700)) continue; const p = was.get(v.id), sp = p && dt > .05 && dt < 1.5 ? Math.hypot(v.x - p[0], v.y - p[1]) / dt / Math.max(1, s.speed) : 0, q = p ? p[2] * .6 + sp * .4 : sp; seen.set(v.id, [v.x, v.y, q]); if (!run) continue;
      if (v.train) { const g = (40 / (40 + d)) ** 1.5 * Math.min(1, .12 + q / 14); if (g > .02) T.push({ a: g, v: q, pan: pan(v.x - ear.x, v.y - ear.y, ear.az), id: v.id }); }
      else if (v.boat) { const f = ferry.get(v.id); if (q < .15) ferry.set(v.id, t); else if (f && q > .6 && p) { ferry.delete(v.id); if (t - f < 20) a.horn(Math.min(1, (250 / (250 + d)) ** 1.2), pan(v.x - ear.x, v.y - ear.y, ear.az)); } } }
    was = seen; T.sort((x, y) => y.a - x.a); const slots = me.slots || [], keep = slots.map(id => T.slice(0, 3).find(q => q.id === id) || null); for (const q of T.slice(0, 3)) if (!keep.includes(q)) { const i = [0, 1, 2].find(i => !keep[i]); keep[i] = q; } o.trains = keep; me.slots = [0, 1, 2].map(i => keep[i]?.id);
    if (run) for (const v of s.planes) { const g = (220 / (220 + far(v.x, v.y, v.z))) ** 1.5; if (g > o.plane) { o.plane = g; o.planePan = pan(v.x - ear.x, v.y - ear.y, ear.az); } }
    if (run && s.siren) { const d = far(s.siren[0], s.siren[1]); o.siren = (60 / (60 + d)) ** 1.1; o.sirenPan = pan(s.siren[0] - ear.x, s.siren[1] - ear.y, ear.az); }
    if (run && s.gulls && t > gullAt) { if (gullAt) a.gull(Math.max(.15, 1 - ear.z / 500) * (.4 + Math.random() * .6), Math.random() * 1.6 - .8); gullAt = t + 5 + Math.random() * 14; }
    me.levels = o; a.set(o);
  };
  const wake = () => { clearInterval(timer); if (!ctx) return; if (me.on && !document.hidden) { ctx.resume(); last = performance.now() / 1000; timer = setInterval(me.step, 250); } else ctx.suspend(); };
  me.toggle = () => { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; me.on = !me.on; if (me.on && !ctx) { ctx = new C(); a = build(ctx, ctx.destination); } wake(); button.setAttribute('aria-pressed', me.on); button.title = button.ariaLabel = me.on ? 'Turn sound off' : 'Turn sound on'; button.classList.toggle('on', me.on); };
  button.onclick = me.toggle; document.addEventListener('visibilitychange', wake); return me;
}
