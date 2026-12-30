// How a bus gets down the street near the camera. The timetable, or the MTA's last report, says about where it should be; here it drives there:
// it stops for red lights and stop signs, waits behind the car ahead, keeps out of an intersection it can't clear, and makes its stops.
// Late, it goes a little faster, up to 25 miles an hour. Early, it slows down and waits at its next stop. It never waits at a green light with a clear road.
// No drawing here. env: pose(q, d) → {x, y, z, h}; ahead(x, y, z, h, id, t) → what's in front; stops(p) → [distances]; need(p, i, id) → riders at a stop; zone(q, d) → the next intersection.
const NOSE = 6.1, TOP = 11.2, LOST = 350;
export function busDriver(env) {
  const me = { all: new Map() }, turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  function start(o, goal, t) { return { q: o.q, p: o.p, d: goal, v: 4, t, i: -1, r: undefined, at: null, last: null, halt: null, stuck: 0, seen: t }; }
  function tick(b, o, goal, t, h) {
    const P = env.pose(b.q, b.d), late = goal - b.d; let want = Math.max(late > -120 ? 4.5 : Math.max(.8, 4.5 + (late + 120) * .02), Math.min(TOP, 6.8 + late * .06)), room = 1e3;
    if (turn(P.h, env.pose(b.q, b.d + 11).h) > .4 || turn(P.h, env.pose(b.q, Math.max(0, b.d - 6)).h) > .4) want = Math.min(want, 4.2);
    const S = o.p >= 0 ? env.stops(o.p) : []; if (b.i < 0) { b.i = 0; while (b.i < S.length && S[b.i] < b.d - .5) b.i++; b.r = undefined; }
    // the next stop: wait there for the people getting on and off, or to get back on schedule
    b.eta = 0; if (b.i < S.length) {
      const g = S[b.i] - b.d; if (!b.r) b.r = env.need(o.p, b.i, o.n); const w = b.r?.w || 0; b.eta = Math.max(0, g) / Math.max(b.v, 3) + b.v * .4;
      if (b.at !== null) { const s = t - b.at; if (s < w || late < -15 && s < 90) { b.v = 0; if (b.r) b.r.w = Math.max(w, s + .5); b.why = 'stop'; return; } b.last = b.r ? { i: b.i, r: b.r, at: b.at } : null; b.at = null; b.i++; b.r = undefined; }
      else if (g < -1) { b.i++; b.r = undefined; }
      else if (w || late < -30 || b.i === S.length - 1) { if (g < .5 && b.v < .8) { b.at = t; b.v = 0; b.d = Math.max(b.d, S[b.i] - .1); return; } room = Math.min(room, Math.max(g, .06)); b.why = 'stop'; }
    }
    const a = env.ahead(P.x, P.y, P.z, P.h, o.id, t); let lead = 1e3, lv = 0; b.light = -1; b.line = 1e3; if (a) {
      if (a.gap < 60 && b.stuck < 45) { lead = a.gap - 1.6; lv = a.v; }
      if (a.line !== null) { const g = a.line - .7; b.line = a.line; b.light = a.light; let hold = false; if (a.light >= 0) hold = a.light !== 2 && g > -1.2 && b.v * b.v / 6.5 < g + 1;
        else if (a.stop && g > -1) { if (b.halt?.m !== a.m) { hold = true; if (g < 1.2 && b.v < .4) b.halt = { m: a.m, t }; } else hold = t - b.halt.t < 1 || t - b.halt.t < 25 && a.busy(); }
        if (hold && g < room) { room = Math.max(g, .02); b.why = 'light'; } }
      if (lead < 40 && lv < 1.5) { const z = env.zone(b.q, b.d); if (z && z[0] >= b.d - .5 && z[0] - b.d < 16 && b.d + lead < z[1] - 1) { const g = Math.max(.02, z[0] - b.d); if (g < room) { room = g; b.why = 'box'; } } }
    }
    if (lead < room) { room = Math.max(.02, lead); b.why = 'car'; } else lv = 0;
    b.stuck = b.why === 'car' && b.v < .3 && lead < 3 ? b.stuck + h : b.v > 1 ? 0 : b.stuck; if (room > 900) b.why = '';
    const safe = Math.sqrt(2 * 1.5 * Math.max(0, room - .02) + lv * lv), v = Math.max(0, Math.min(want, safe, b.v + 1.15 * h)); b.v = Math.max(v, b.v - 4.5 * h); const go = Math.min(b.v * h, room); if (go < b.v * h) b.v = go / h; b.d = Math.min(b.d + go, env.end(b.q));
  }
  // where bus o = {id, q: route line, p: list of stops, n: a number of its own} is at t, given where it should be
  me.drive = (o, goal, t) => {
    let b = me.all.get(o.id); const dt = b ? t - b.t : 0; if (!b || b.q !== o.q || dt < 0 || dt > 45 || Math.abs(goal - b.d) > LOST) me.all.set(o.id, b = start(o, goal, t));
    else if (dt > 0) { const n = Math.min(10, Math.ceil(dt / .34)); for (let i = 1; i <= n; i++) tick(b, o, goal, t - (n - i) * dt / n, dt / n); } b.p = o.p; b.goal = goal; b.t = b.seen = t; return b;
  };
  // the stop it last made and the next one, with the seconds since it got there, or until it will
  me.calls = (b, f) => { const l = b.last; if (l) { const s = b.t - l.at; if (s < l.r.w + 30 && s >= 0) f(l.i, l.r, s); else b.last = null; } if (b.r?.w) f(b.i, b.r, b.at !== null ? b.t - b.at : -b.eta); };
  me.sweep = t => { for (const [k, b] of me.all) if (Math.abs(t - b.seen) > 3) me.all.delete(k); };
  return me;
}
