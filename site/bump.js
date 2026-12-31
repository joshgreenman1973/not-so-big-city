// What a visitor in Walk can't pass through: vehicles, tree trunks, railings around tree beds, stoops, fences, poles, carts, tables, shelters, subway entrances and other people.
// Each is a box, a circle or a line on the ground. depth() says how far inside one a spot is, in meters, so someone who
// starts inside (or has a car pull up on them) can always step out.
// LENS is the room the camera needs: any nearer and the face of a car or a trunk is cut away and you see through it.
const BODY = .3, LENS = .44, NEAR = 9, fr = v => v - Math.floor(v);
// the railings of front yards, the sides of stoops and the fences between lots, as line segments
export function railings(tiles, x, y, reach, fences, stoops, least = 1.3) {
  const out = [];
  const edge = (X, Y, U, V) => {
    if (Math.min(X,U) > x+reach || Math.max(X,U) < x-reach || Math.min(Y,V) > y+reach || Math.max(Y,V) < y-reach) return;
    const u = U-X, v = V-Y; out.push({ X, Y, u, v, n: 1/(u*u+v*v || 1) });
  };
  for (const t of tiles) {
    if (Math.abs(x-t.x) > reach+320 || Math.abs(y-t.y) > reach+320) continue;
    const F = fences && t.yard?.fence?.attributes.aA.array;
    if (F) for (let i = 0; i < F.length; i += 4) edge(t.x+F[i]*.01, t.y+F[i+1]*.01, t.x+F[i+2]*.01, t.y+F[i+3]*.01);
    const S = stoops && t.front?.stoops?.attributes; if (!S) continue;
    const A = S.aA.array, B = S.aB.array, G = S.aG.array;
    for (let i = 0; i < A.length; i += 4) {
      const X = t.x+A[i], Y = t.y+A[i+1]; let d = G[i+1], a = G[i+2], b = G[i+3];
      if (Math.abs(X-x) > reach+20 || Math.abs(Y-y) > reach+20) continue;
      if (d <= 1.3) { if (least >= 1.3) continue; d = G[i]; a = b = B[i+1]*.5+.42; if (d < least) continue; } // steps with no yard around them
      const u = Math.cos(A[i+3]), v = Math.sin(A[i+3]);
      edge(X+u*d+v*a, Y+v*d-u*a, X+u*d-v*b, Y+v*d+u*b);
      for (const l of [-a, b]) edge(X-v*l, Y+u*l, X+u*d-v*l, Y+v*d+u*l);
    }
  }
  return out;
}
export const off = (e, a, b) => { const dx = a-e.X, dy = b-e.Y, k = Math.max(0, Math.min(1, (dx*e.u+dy*e.v)*e.n)); return Math.hypot(dx-e.u*k, dy-e.v*k); };

// `street(x, y, r)` gives boxes [x, y, z, along x, along y, half length, half width] and circles [x, y, z, radius] near a spot
export function bumps({ near, beds, tables, street, ground, shows, folk }) {
  let bx = 1e9, by = 1e9, at = 0, boxes = [], rounds = [], lines = [], z0 = 0, crowd = [], still = 0;
  function gather(x, y) {
    const now = performance.now(); if (Math.hypot(x-bx, y-by) < 3 && now-at < 200) return; bx = x; by = y; at = now;
    boxes = []; rounds = []; lines = []; const z = z0 = ground(x, y), level = q => Math.abs(q-z) < 2.6, show = shows(), here = (X, Y, r) => Math.abs(X-x) < r && Math.abs(Y-y) < r;
    const S = street(x, y, 24); for (const b of S.boxes) if (level(b[2])) boxes.push([b[0], b[1], b[3], b[4], b[5]+LENS, b[6]+LENS]);
    for (const c of S.rounds) if (level(c[2])) rounds.push([c[0], c[1], c[3]]);
    for (const b of tables(x, y)) if (here(b[0], b[1], NEAR+3) && level(b[2])) boxes.push([b[0], b[1], b[3], b[4], b[7]+BODY-.1, b[8]+BODY-.1]);
    if (show.trees) {
      // a low railing keeps people out of a bed; without one, only the trunk is in the way
      for (const b of beds(x, y)) if (b[9] && here(b[0], b[1], NEAR+2) && level(b[2])) boxes.push([b[0], b[1], b[3], b[4], b[7]+BODY-.08, b[8]+BODY-.08]);
      for (const t of near.values()) { if (!t.trp || !(Math.abs(t.x-x) < 270 && Math.abs(t.y-y) < 270)) continue; const { p, q } = t.trp;
        for (let i = 0; i < p.length; i += 4) { const X = p[i]+t.x, Y = p[i+1]+t.y; if (!here(X, Y, NEAR) || (q[i+1]&3) === 2 && q[i+2] > 254 || !level(p[i+2])) continue; rounds.push([X, Y, (q[i+2] ? q[i+2]*.0127 : .2)+LENS-.06]); } }
    }
    if (show.fences || show.stoops) lines = railings(near.values(), x, y, NEAR, show.fences, show.stoops, .7);
  }
  const me = { round: false };
  me.depth = (x, y) => {
    gather(x, y); let d = 0; me.round = false;
    for (const b of boxes) { const dx = x-b[0], dy = y-b[1], e = Math.min(b[4]-Math.abs(dx*b[2]+dy*b[3]), b[5]-Math.abs(dy*b[2]-dx*b[3])); if (e > d) { d = e; me.round = false; } }
    for (const c of rounds) { const e = c[2]-Math.hypot(x-c[0], y-c[1]); if (e > d) { d = e; me.round = true; } }
    // people move, so they're looked up again for every frame
    { const now = performance.now(); if (now-still > 12 || !crowd.at || Math.hypot(crowd.at[0]-x, crowd.at[1]-y) > 1) { still = now; crowd = folk(x, y, 3); crowd.at = [x, y]; } }
    for (const c of crowd) { if (Math.abs(c[2]-z0) > 1.5) continue; const e = c[3]-Math.hypot(x-c[0], y-c[1]); if (e > d) { d = e; me.round = true; } }
    for (const l of lines) { const e = BODY-off(l, x, y); if (e > d) { d = e; me.round = false; } }
    return d;
  };
  // where a step from (x, y) ends up: ahead if it's clear, along the edge of what's in the way if it's struck at a slant, or nowhere
  me.move = (x, y, dx, dy, shut) => {
    const was = me.depth(x, y), inn = shut(x, y), free = (a, b) => (inn || !shut(x+a*1.6, y+b*1.6)) && (d => d < .001 || d < was-1e-6)(me.depth(x+a, y+b));
    if (free(dx, dy)) return [x+dx, y+dy];
    const wall = shut(x+dx*1.6, y+dy*1.6); me.depth(x+dx, y+dy); const most = me.round ? 84 : 56;
    if (wall) { if (free(dx, 0)) return [x+dx, y]; if (free(0, dy)) return [x, y+dy]; }
    for (let t = 14; t <= most; t += 14) for (const s of [1, -1]) { const c = Math.cos(t*Math.PI/180), n = Math.sin(t*Math.PI/180)*s, a = (dx*c-dy*n)*Math.max(.35, c), b = (dx*n+dy*c)*Math.max(.35, c); if (free(a, b)) return [x+a, y+b]; }
    // only a shoulder caught on a corner: ease to that side and carry on
    const l = Math.hypot(dx, dy) || 1, ux = dx/l, uy = dy/l, open = (a, b) => !shut(x+a, y+b) && me.depth(x+a, y+b) < .001;
    for (const w of [.15, .3, .45]) for (const s of [1, -1]) if (open(-uy*w*s, ux*w*s) && open(ux*.35-uy*w*s, uy*.35+ux*w*s)) { const m = Math.min(l*.6, w)*s; if (free(-uy*m, ux*m)) return [x-uy*m, y+ux*m]; }
    return [x, y];
  };
  // the nearest clear spot to one that's inside something
  me.clear = (x, y, shut) => {
    if (me.depth(x, y) < .001) return [x, y];
    for (let r = .5; r < 7; r += .5) for (let k = 0; k < 16; k++) { const a = k*Math.PI/8, X = x+Math.cos(a)*r, Y = y+Math.sin(a)*r; if (!shut(X, Y) && me.depth(X, Y) < .001) return [X, Y]; }
    return [x, y];
  };
  return me;
}
