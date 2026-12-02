// Rule checker: tests every segment of the perfect run against the calibrated limits. No play needed.
// Each finding: {sev: 'error'|'warning'|'info', rule, section, beat, seg, verb, t, geo, msg}. 'info' reports a margin; it never fails.
import { supportAt, capsuleHit, sdist, byId, topOf, occluders, solid } from './geom.js';
import { sample, segmentAt } from './timeline.js';
import { camera } from './camera.js';
import { add, sub, dot, norm, cross, quatForward, deg } from './math.js';

const GROUND = new Set(['RUN', 'SPRINT', 'WALK', 'PIPE', 'SLIDE', 'CHUTE', 'WAIT', 'EQUIP', 'RECOVER', 'RIDE']);
const WALL = new Set(['WALLRUN', 'SCRAMBLE', 'CLIMB', 'CATCH', 'ROTATE', 'MANTLE', 'HANG']);
const STEP = 1 / 30;

export function check(tl, { aspect = 4 / 3 } = {}) {
  const C = tl.C, R = C.rules, G = tl.geometry, out = [];
  const add_ = (sev, rule, seg, t, geo, msg) => out.push({ sev, rule, section: tl.level.id, beat: seg.beat, seg: seg.i, verb: seg.verb, t: +t.toFixed(3), geo: geo ?? null, msg });
  const S = tl.segments;

  for (const seg of S) {
    const a = seg.action, next = S[seg.i + 1], tEnd = seg.t0 + seg.dur;

    if (seg.info.unreachable) add_('error', 'reach', seg, seg.t0, a.land ?? null,
      `cannot reach the landing height: needs +${seg.info.unreachable.needed.toFixed(2)} m, apex is +${seg.info.unreachable.apex.toFixed(2)} m`);

    // Reach margin: how much of the reliable range the gap uses.
    if (seg.air && a.gap == null && !seg.info.unreachable) {
      const landY = seg.end.p[1], hz = seg.end.h, vmax = seg.verb === 'JUMP' || seg.verb === 'DROP' ? C.run.topSpeed : seg.end.speed;
      const g = seg.verb === 'JUMP' || seg.verb === 'DROP' ? C.air.gravity : C.air.ctlGravity, vy0 = seg.verb === 'JUMP' ? g * C.air.jumpAirtime / 2 : seg.verb === 'DROP' ? 0 : seg.verb === 'WALLJUMP' || seg.verb === 'ZIGZAG' ? C.walljump.up : C.pipe.releaseUp;
      const dy = landY - seg.start.p[1], disc = vy0 * vy0 - 2 * g * dy, reach = vmax * (vy0 + Math.sqrt(Math.max(0, disc))) / g;
      // Gap = distance from takeoff to the first support at landing height after leaving the takeoff surface.
      const from = supportAt(G, seg.start.p)?.id;
      let gap = null;
      for (let d = 0; d <= reach + 0.01; d += 0.05) {
        const sup = supportAt(G, [seg.start.p[0] + hz[0] * d, landY, seg.start.p[2] + hz[1] * d]);
        if (sup && sup.id !== from) { gap = d; break; }
      }
      if (gap != null && gap > 0.3) {
        const limit = a.optional ? R.optionalReach : R.requiredReach, ratio = gap / reach;
        const what = `${a.optional ? 'optional' : 'required'} gap ${gap.toFixed(2)} m uses ${(ratio * 100).toFixed(0)}% of the ${reach.toFixed(2)} m reach`;
        const land = supportAt(G, [seg.start.p[0] + hz[0] * gap, landY, seg.start.p[2] + hz[1] * gap]);
        if (ratio > limit) add_('error', 'reach', seg, seg.t0, land?.id, `${what} (limit ${(limit * 100).toFixed(0)}%)`);
        else if (!a.optional && ratio > R.requiredTarget) add_('warning', 'reach', seg, seg.t0, land?.id, `${what} (target ≤ ${(R.requiredTarget * 100).toFixed(0)}%)`);
      }
    }

    // Landing support: an airborne segment that hands over to a ground verb must end on something.
    if (seg.air && next && GROUND.has(next.verb)) {
      const sup = supportAt(tl.posed(tEnd), seg.end.p);
      if (!sup) add_('error', 'landing', seg, tEnd, a.land ?? null, `lands on nothing at (${seg.end.p.map(v => v.toFixed(2)).join(', ')})`);
      else if (sup.edge < R.edgeWarn && byId(G, sup.id)?.type !== 'pipe') add_('warning', 'landing', seg, tEnd, sup.id, `lands ${sup.edge.toFixed(2)} m from the edge`);
    }

    // Ground verbs: feet supported the whole way.
    if (GROUND.has(seg.verb)) {
      for (let tau = 0; tau <= seg.dur + 1e-9; tau += Math.max(0.1, seg.dur / 40)) {
        const p = seg.at(Math.min(tau, seg.dur)).p;
        if (!supportAt(tl.posed(seg.t0 + Math.min(tau, seg.dur)), p, seg.verb === 'CHUTE' ? 0.35 : 0.12)) { add_('error', 'support', seg, seg.t0 + tau, null, `${seg.verb} runs on air at (${p.map(v => v.toFixed(2)).join(', ')})`); break; }
      }
    }

    // Mantle height and ledge reach.
    // Pipe climb: the game stops the feet `topGap` under the pipe top, and a pipe has no mantle exit (only a release).
    if (seg.verb === 'CLIMB') {
      const pipe = byId(G, a.pipe), top = pipe && Math.max(pipe.a[1], pipe.b[1]) - C.pipe.topGap;
      if (pipe && seg.end.p[1] > top + 1e-6) add_('error', 'climb', seg, tEnd, pipe.id, `climb ends with the feet at ${seg.end.p[1].toFixed(2)} m; the game stops them at ${top.toFixed(2)} m (${C.pipe.topGap} m under the pipe top)`);
    }
    if (seg.verb === 'MANTLE' && ['CLIMB', 'ROTATE', 'HANG', 'CATCH'].includes(S[seg.i - 1]?.verb))
      add_('error', 'climb', seg, seg.t0, a.ledge, `mantle straight from a pipe: the game has no pipe-top mantle, the only exit is a release (DISMOUNT)`);
    if (seg.verb === 'MANTLE') {
      const h = seg.info.height;
      if (h > C.mantle.maxLedge) add_('error', 'mantle', seg, seg.t0, a.ledge ?? a.land, `ledge is ${h.toFixed(2)} m above the feet (limit ${C.mantle.maxLedge} m)`);
      if (h < 0) add_('error', 'mantle', seg, seg.t0, a.ledge ?? a.land, `ledge is below the feet (${h.toFixed(2)} m)`);
      // 036i (B-220): with no Jump or scramble first, a grounded run climbs only waist and chest ledges.
      if (h > C.mantle.chestMax && (seg.i === 0 || GROUND.has(S[seg.i - 1].verb))) add_('error', 'mantle', seg, seg.t0, a.ledge ?? a.land, `ledge is ${h.toFixed(2)} m above the feet from a grounded run; with no Jump or scramble first the game climbs only up to ${C.mantle.chestMax} m (036i)`);
      const ledge = byId(G, a.ledge ?? a.land);
      if (ledge?.tag === 'slick') add_('error', 'slick', seg, seg.t0, ledge.id, `mantle onto ${ledge.id}, a slick surface (refuses mantle)`);
      if (ledge && sdist(ledge, add(seg.start.p, [0, Math.min(h, topOf(ledge) - seg.start.p[1]) - 0.2, 0])) > C.body.radius + C.walljump.contactDist)
        add_('error', 'mantle', seg, seg.t0, ledge.id, `ledge is out of reach (${sdist(ledge, seg.start.p).toFixed(2)} m away)`);
    }

    // Wallrun: limit, release speed, and a wall on the stated side.
    if (seg.info.wallrun) {
      if (seg.info.clock > C.wallrun.limit + 1e-6) add_('error', 'wallrun', seg, seg.t0, a.wallId, `wallrun clock ${seg.info.clock.toFixed(2)} s is longer than the ${C.wallrun.limit} s limit`);
      if (seg.info.exitSpeed < C.wallrun.releaseSpeed) add_('error', 'wallrun', seg, tEnd, a.wallId, `speed falls to ${seg.info.exitSpeed.toFixed(2)} m/s, below the ${C.wallrun.releaseSpeed} m/s release`);
      if (seg.info.v0 < C.wallrun.minEntry && seg.start.wr == null) add_('warning', 'wallrun', seg, seg.t0, a.wallId, `entry speed ${seg.info.v0.toFixed(2)} m/s is under ${C.wallrun.minEntry} m/s (provisional)`);
      const side = a.wall === 'L' ? -1 : 1;
      for (const u of [0.05, 0.5, 0.95]) {
        const s = seg.at(seg.dur * u), h = [Math.sin(s.yaw), Math.cos(s.yaw)], r = [-h[1] * side, h[0] * side];
        const probe = [s.p[0] + r[0] * (C.body.radius + 0.15), s.p[1] + 1, s.p[2] + r[1] * (C.body.radius + 0.15)];
        const wall = G.find(g => g.tag !== 'distant' && sdist(g, probe) < 0.2);
        if (!wall) { add_('error', 'wallrun', seg, seg.t0 + seg.dur * u, a.wallId, `no wall on the ${a.wall === 'L' ? 'left' : 'right'}`); break; }
        if (wall.tag === 'slick') { add_('error', 'slick', seg, seg.t0 + seg.dur * u, wall.id, `wall-run on ${wall.id}, a slick wall (refuses wall-run)`); break; }
      }
    }

    // A scramble wall that is not the way up (no mantle onto it next) must be out of mantle reach from the peak.
    if (seg.verb === 'SCRAMBLE' && a.wallId && !(next?.verb === 'MANTLE' && next.action.ledge === a.wallId)) {
      const wall = byId(G, a.wallId), over = wall ? topOf(wall) - seg.end.p[1] : Infinity;
      if (over <= C.mantle.maxLedge) add_('error', 'scramble', seg, tEnd, a.wallId, `wall top is ${over.toFixed(2)} m over the scramble peak: a player can mantle it (limit ${C.mantle.maxLedge} m)`);
    }

    // Grabs and wall contacts at the end of a gap flight.
    if (seg.verb === 'TRANSFER') {
      const ratio = a.gap / C.pipe.transferReach, limit = a.optional ? R.optionalReach : R.requiredReach;
      const what = `transfer gap ${a.gap} m uses ${(ratio * 100).toFixed(0)}% of the measured ${C.pipe.transferReach} m`;
      if (ratio > limit) add_('error', 'reach', seg, seg.t0, a.pipe, `${what} (limit ${(limit * 100).toFixed(0)}%)`);
      else if (!a.optional && ratio > R.requiredTarget) add_('warning', 'reach', seg, seg.t0, a.pipe, `${what} (target ≤ ${(R.requiredTarget * 100).toFixed(0)}%)`);
      const pipe = G.find(g => g.type === 'pipe' && sdist(g, add(seg.end.p, [0, 1.2, 0])) < C.pipe.grabReach + C.body.radius);
      if (!pipe) add_('error', 'grab', seg, tEnd, null, `no pipe within ${C.pipe.grabReach} m grab reach`);
    }
    if ((seg.verb === 'WALLJUMP' || seg.verb === 'ZIGZAG') && a.gap != null) {
      const wallAt = add(seg.end.p, [seg.end.h[0] * C.body.radius, 1, seg.end.h[1] * C.body.radius]);
      const wall = G.find(g => g.tag !== 'distant' && sdist(g, wallAt) < C.walljump.contactDist);
      if (!wall) add_('error', 'grab', seg, tEnd, null, `no wall within ${C.walljump.contactDist} m at the end of the walljump`);
      else if (wall.tag === 'slick') add_('error', 'slick', seg, tEnd, wall.id, `wall-jump off ${wall.id}, a slick wall (refuses wall-jump)`);
    }

    // Capsule against the geometry (contact allowed up to `penetration`).
    const allow = [a.wallId, a.pipe, a.ledge, a.land, ...(a.allow || []), seg.verb === 'RIDE' && tl.sleds.find(x => x.id === a.sled)?.deck, ...tl.breaks.filter(b => b.t <= seg.t0).map(b => b.id)].filter(Boolean);
    const height = seg.verb === 'SLIDE' || seg.verb === 'CHUTE' ? C.slide.height : a.pose === 'crouch' ? C.body.crouch : C.body.height;
    const reported = new Set();
    for (let tau = 0; tau <= seg.dur; tau += STEP) {
      const hit = capsuleHit(tl.posed(seg.t0 + tau), seg.at(tau).p, C.body.radius, height, allow);
      if (hit && hit.overlap > R.penetration && !reported.has(hit.id)) {
        reported.add(hit.id);
        add_(WALL.has(seg.verb) ? 'warning' : 'error', 'capsule', seg, seg.t0 + tau, hit.id, `body overlaps ${hit.id} by ${hit.overlap.toFixed(2)} m`);
      }
    }

    // Camera sees the landing at takeoff or during the first half of the flight.
    if (seg.air && a.gap == null) {
      let why = 'outside the view';
      for (const u of [0, 0.25, 0.5]) { why = sees(tl, seg.t0 + seg.dur * u, add(seg.end.p, [0, 0.3, 0]), aspect); if (!why) break; }
      if (why) add_('warning', 'camera', seg, seg.t0, null, `camera cannot see the landing (${why})`);
    }
  }

  // Sightlines: a point the player must see at the start of a step (an exit, a lit gap).
  for (const v of tl.level.sightlines || []) {
    const seg = S[v.step], why = sees(tl, seg.t0, v.p, aspect);
    if (why) add_('warning', 'sightline', seg, seg.t0, v.geo, `${v.id} is not visible from the camera (${why})`);
  }

  for (const h of tl.hazards || []) hazardRules(tl, h, add_);
  for (const c of tl.collapses || []) collapseRules(tl, c, add_);
  if (tl.level.falls) fallRules(tl, tl.level.falls, add_);
  for (const sl of tl.sleds || []) sledRules(tl, sl, add_);
  holdRule(tl, add_);
  if (tl.level.breach) breachRule(tl, tl.level.breach, add_);
  return out.sort((x, y) => x.t - y.t);
}

// null when the camera at time t sees the point (in view and not blocked), else the reason.
function sees(tl, t, p, aspect) {
  const c = camera(tl, t), f = quatForward(c.quat), dn = norm(sub(p, c.pos));
  const vHalf = c.fov / 2 * deg, hHalf = Math.atan(Math.tan(vHalf) * aspect);
  const right = norm([-f[2], 0, f[0]]), up = cross(right, f), z = dot(dn, f);
  if (!(z > 0 && Math.abs(Math.atan2(dot(dn, right), z)) < hHalf && Math.abs(Math.atan2(dot(dn, up), z)) < vHalf)) return 'outside the view';
  const blockers = occluders(tl.geomAt(t), c.pos, p);
  return blockers.length ? `blocked by ${blockers.join(', ')}` : null;
}

// Smallest gap between a box moved down by `drop` and the body capsule with its feet at p.
function boxToBody(g, drop, p, C) {
  const moved = { ...g, p: [g.p[0], g.p[1] - drop, g.p[2]] }, r = C.body.radius;
  let d = Infinity;
  for (let k = 0; k <= 4; k++) d = Math.min(d, sdist(moved, [p[0], p[1] + r + (C.body.height - 2 * r) * k / 4, p[2]]) - r);
  return d;
}

// Falling hazard fairness (design B003): clear the perfect run by rules.hazardClear, still clear a player
// rules.hazardLag s slower, fall through the floor (never come to rest on the route), and keep the retry short.
function hazardRules(tl, h, add_) {
  const C = tl.C, R = C.rules, seg = tl.segments[h.seg], g = h.geo;
  const floorY = Math.min(...tl.segments.map(s => Math.min(s.start.p[1], s.end.p[1]))) - 3;
  const tGone = h.tFall + Math.sqrt(2 * Math.max(0, g.p[1] - floorY) / h.g);
  // The slow player is `lag` s behind the perfect path from the trigger on: at time t it is where the perfect run was at t - lag.
  const clearance = lag => {
    let best = { d: Infinity, t: h.tFall };
    for (let t = h.tFall; t <= tGone; t += 1 / 120) {
      const d = boxToBody(g, h.drop(t), sample(tl, Math.max(h.tTrig, t - lag)).p, C);
      if (d < best.d) best = { d, t };
    }
    return best;
  };
  const fast = clearance(0), slow = clearance(R.hazardLag), at = t => segmentAt(tl, t);
  if (fast.d < R.hazardClear) add_('error', 'hazard', at(fast.t), fast.t, h.id, `${h.id} passes ${fast.d.toFixed(2)} m from the perfect run (needs ≥ ${R.hazardClear} m)`);
  if (slow.d <= 0) add_('error', 'hazard', at(slow.t), slow.t, h.id, `${h.id} hits a player ${R.hazardLag} s slower than the perfect run`);
  add_('info', 'hazard', seg, h.tTrig, h.id, `${h.id}: trigger at t=${h.tTrig.toFixed(2)} s, falls at ${h.tFall.toFixed(2)} s. Clearance: ${fast.d.toFixed(2)} m at perfect pace, ${slow.d.toFixed(2)} m at +${R.hazardLag} s`);
  // Sweep the bottom face down: the first solid it meets must be one it breaks through.
  const hx = g.s[0] / 2, hz = g.s[2] / 2, a = -(g.yaw || 0) * Math.PI / 180, through = h.through || [];
  const pts = [];
  for (const u of [-1, -0.5, 0, 0.5, 1]) for (const w of [-1, -0.5, 0, 0.5, 1]) {
    const x = u * hx * 0.98, z = w * hz * 0.98; pts.push([g.p[0] + x * Math.cos(a) + z * Math.sin(a), g.p[1] - g.s[1] / 2, g.p[2] - x * Math.sin(a) + z * Math.cos(a)]);
  }
  const hits = new Set();
  for (let y = 0.05; y <= g.p[1] - floorY; y += 0.05) for (const p of pts) for (const o of tl.geometry)
    if (o !== g && solid(o) && !through.includes(o.id) && sdist(o, [p[0], p[1] - y, p[2]]) < -0.01) hits.add(o.id);
  for (const id of hits) add_('error', 'hazard', seg, h.tFall, id, `${h.id} would hit ${id} on its fall and could block the route (list it in "through" only if the plate breaks through it)`);
  // Retry cost: from the respawn checkpoint to the moment the plate falls.
  const cp = tl.checkpoints.find(c => c.id === h.respawn);
  if (cp && h.maxRetry != null && h.tFall - cp.t > h.maxRetry) add_('warning', 'hazard', seg, h.tFall, h.id, `a death to ${h.id} costs ${(h.tFall - cp.t).toFixed(1)} s from ${cp.id} (limit ${h.maxRetry} s)`);
}

export const summary = report => ({ errors: report.filter(r => r.sev === 'error').length, warnings: report.filter(r => r.sev === 'warning').length });

// ---- Rules for taking the floor away (design B005, B006) ----

// Simulate one player input from state {p, v} until the feet land on a solid top (or fall below `floorY`).
// The stick steers the horizontal velocity toward `dir` (unit, or null = released) at top speed with the
// engine's air acceleration (rules.airAccel, from code, not measured). Walls stop horizontal motion.
// G may be a function of the time since the start (moving sleds). The stick steers relative to `base` (a sled's [vx, vz]).
// `settle`: ignore landings this early (a jump off a deck that moves away).
export function simulateFall(Gin, C, p0, v0, dir, { floorY = -50, maxT = 8, base = [0, 0], settle = 0 } = {}) {
  const Gof = typeof Gin === 'function' ? Gin : () => Gin;
  let G = Gof(0);
  const dt = 1 / 120, g = C.air.gravity, dvMax = C.rules.airAccel * dt;
  let p = [...p0], v = [...v0], peak = p0[1];
  // Geometry the body already touches at the start (the takeoff surface) does not block it.
  const r = C.body.radius, pen = C.rules.penetration, hs = [r, C.body.height / 2, C.body.height - r];
  // Deepest contact of the body capsule at q: {g, c (sphere centre), o (overlap)}.
  const worst = q => {
    let w = null;
    for (const g of G) if (solid(g)) for (const h of hs) {
      const c = [q[0], q[1] + h, q[2]], o = r - sdist(g, c);
      if (o > pen && (!w || o > w.o)) w = { g, c, o };
    }
    return w;
  };
  const normal = (g, c) => { const e = 1e-3, n = [0, 1, 2].map(i => { const a = [...c], b = [...c]; a[i] += e; b[i] -= e; return sdist(g, a) - sdist(g, b); }); return norm(n); };
  for (let t = 0; t < maxT; t += dt) {
    G = Gof(t + dt);
    if (dir) { // constant air acceleration toward the stick velocity (top speed)
      const dx = base[0] + dir[0] * C.run.topSpeed - v[0], dz = base[1] + dir[1] * C.run.topSpeed - v[2], m = Math.hypot(dx, dz);
      if (m > 1e-9) { const k = Math.min(1, dvMax / m); v[0] += dx * k; v[2] += dz * k; }
    }
    v[1] -= g * dt;
    let q = [p[0] + v[0] * dt, p[1] + v[1] * dt, p[2] + v[2] * dt];
    const sup = v[1] < 0 && t >= settle && supportAt(G, q, 0.2);
    if (sup) return { land: sup.id, p: q, t, drop: peak - q[1] };
    const w = worst(q);
    if (w) { // slide along the surface: drop the velocity into it, then push the body out
      const n = normal(w.g, w.c), vn = dot(v, n);
      if (n[1] > 0.5 && t >= settle) return { land: w.g.id, p: q, t, drop: peak - q[1] }; // touched a walkable top: landed
      if (vn < 0) v = v.map((x, i) => x - vn * n[i]);
      q = p.map((x, i) => x + v[i] * dt + n[i] * (w.o - pen / 2));
      if (worst(q)) { q = [...p]; v = [0, Math.min(v[1], 0), 0]; }
    }
    p = q; peak = Math.max(peak, p[1]);
    if (p[1] < floorY) return { land: null, p, t, drop: peak - p[1] };
  }
  return { land: null, p, t: maxT, drop: peak - p[1] };
}

const DIRS = { F: 0, FL: -45, L: -90, BL: -135, B: 180, BR: 135, R: 90, FR: 45 };
const steer = (h, a) => { const r = a * deg, c = Math.cos(r), s = Math.sin(r); return [h[0] * c - h[1] * s, h[0] * s + h[1] * c]; };
const P = p => `(${p.map(x => x.toFixed(1)).join(', ')})`;

// Collapse fairness (design B005).
function collapseRules(tl, c, add_) {
  const C = tl.C, R = C.rules, seg = tl.segments[c.seg], G = tl.geometry, at = t => segmentAt(tl, t);
  const s0 = sample(tl, c.tTrig), h = [Math.sin(s0.yaw), Math.cos(s0.yaw)];
  // 1. No solid floor other than the panel within collapseEdge of trigger B, in 16 directions (walls stop the search).
  for (let k = 0; k < 16; k++) {
    const d = steer(h, k * 22.5);
    for (let r = 0.1; r <= R.collapseEdge; r += 0.1) {
      const q = [s0.p[0] + d[0] * r, s0.p[1], s0.p[2] + d[1] * r];
      if (capsuleHit(G, add(q, [0, 0.2, 0]), C.body.radius, C.body.height, [c.id, c.to])) break; // a wall (feet lifted clear of the floor)
      const sup = supportAt(G.filter(g => g.id !== c.id && g.id !== c.to), q);
      if (sup) { add_('error', 'collapse', seg, c.tTrig, sup.id, `solid floor ${sup.id} is ${r.toFixed(1)} m from trigger ${c.trigger} (needs ≥ ${R.collapseEdge} m)`); break; }
    }
  }
  // 2. The warning (trigger A) fires early enough at sprint pace.
  if (c.tWarn != null) {
    const lead = c.tTrig - c.tWarn;
    add_(lead < R.collapseLead ? 'error' : 'info', 'collapse', at(c.tWarn), c.tWarn, c.warn.trigger, `warning trigger ${c.warn.trigger} fires ${lead.toFixed(2)} s before ${c.trigger} at the perfect pace (needs ≥ ${R.collapseLead} s)`);
  }
  // 3. The drop does not depend on speed: a trigger volume and a fixed delay. A walker gets the same collapse.
  add_('info', 'collapse', seg, c.tTrig, c.trigger, `${c.trigger} fires at t=${c.tTrig.toFixed(2)} s; ${c.id} drops ${(c.tDrop - c.tTrig).toFixed(2)} s later at any speed (volume trigger, fixed delay)`);
  // 4. Every way off the panel lands in the chute: inputs from trigger B to the drop, then fall or jump.
  const Gd = G.filter(g => g.id !== c.id), floorY = Math.min(...tl.segments.map(x => x.end.p[1])) - 30, lands = c.lands || [c.to];
  const tc = C.run.accelTime90 / Math.LN10, dt = c.tDrop - c.tTrig, e = Math.exp(-dt / tc);
  const starts = [{ who: 'perfect run', v: [s0.v[0], s0.v[2]] }, { who: 'walker', v: [h[0] * C.run.walkSpeed, h[1] * C.run.walkSpeed] }];
  const bad = [], seen = [];
  for (const st of starts) for (const [name, ang] of [['released', null], ...Object.entries(DIRS)]) for (const jump of [false, true]) {
    // Ground run model on the panel: v -> target exponentially; position is its integral.
    const tv = ang == null ? [0, 0] : steer(h, ang).map(x => x * C.run.topSpeed);
    const v = st.v.map((x, i) => tv[i] + (x - tv[i]) * e), dp = st.v.map((x, i) => tv[i] * dt + (x - tv[i]) * tc * (1 - e));
    const p = [s0.p[0] + dp[0], s0.p[1], s0.p[2] + dp[1]], vy = jump ? C.air.gravity * C.air.jumpAirtime / 2 : 0;
    const r = simulateFall(Gd, C, p, [v[0], vy, v[1]], ang == null ? null : steer(h, ang), { floorY });
    seen.push(r);
    if (!lands.includes(r.land)) bad.push(`${st.who}, stick ${name}${jump ? ', jump' : ''}: ${r.land ? `lands on ${r.land}` : 'falls into the void'} at ${P(r.p)}`);
  }
  // Wall-run from the panel along each side wall (perfect-run speed), then fall when it ends or meets a wall.
  for (const side of [-1, 1]) {
    const right = [-h[1] * side, h[0] * side];
    let p = null;
    for (let r = 0; r < 4; r += 0.05) {
      const q = [s0.p[0] + right[0] * r, s0.p[1] + 0.5, s0.p[2] + right[1] * r];
      if (capsuleHit(G, q, C.body.radius + 0.05, C.body.height, [c.id, c.to])) break;
      p = q;
    }
    if (!p || Math.hypot(p[0] - s0.p[0], p[2] - s0.p[2]) > 3.9) continue; // no wall on this side
    const v0 = Math.hypot(s0.v[0], s0.v[2]), W = C.wallrun;
    let q = p;
    for (let t = 0; t < W.limit; t += 1 / 60) {
      const sp = v0 * (1 - W.decayK * Math.pow(t / W.limit, W.decayP)), n = [q[0] + h[0] * sp / 60, p[1] - W.gravityStart * t * t / 2, q[2] + h[1] * sp / 60];
      if (capsuleHit(Gd, n, C.body.radius, C.body.height)) break;
      q = n;
    }
    const r = simulateFall(Gd, C, q, [0, 0, 0], null, { floorY });
    seen.push(r);
    if (!lands.includes(r.land)) bad.push(`wall-run on the ${side < 0 ? 'left' : 'right'} wall: ${r.land ? `lands on ${r.land}` : 'falls into the void'} at ${P(r.p)}`);
  }
  for (const b of bad) add_('error', 'collapse', seg, c.tDrop, null, `escapes the collapse: ${b}`);
  const ok = seen.filter(r => lands.includes(r.land)), drops = ok.map(r => r.drop);
  if (ok.length) add_('info', 'collapse', seg, c.tDrop, lands.join(', '), `${ok.length} of ${seen.length} simulated inputs (stick 8 ways or released, with and without a jump, perfect run and walker, wall-run on each side) land in ${lands.join(' / ')}; drops ${Math.min(...drops).toFixed(1)}–${Math.max(...drops).toFixed(1)} m`);
}

// Fall fairness (design B006): from the end of step `from`, every stick input (8 ways or released, with and without a
// jump) lands on one of `lands`, and the last drop is at most softDrop. The perfect run's own landing must be there too.
function fallRules(tl, f, add_) {
  const C = tl.C, seg = tl.segments[f.from], t = seg.t0 + seg.dur, s0 = sample(tl, t - 1e-3), G = tl.geometry.filter(g => !(f.ignore || []).includes(g.id));
  const h = [seg.end.h[0], seg.end.h[1]], floorY = s0.p[1] - 40, bad = [], ok = [], again = [];
  for (const [name, ang] of [['released', null], ...Object.entries(DIRS)]) for (const jump of [false, true]) {
    const v = [s0.v[0], s0.v[1] + (jump ? C.air.gravity * C.air.jumpAirtime / 2 : 0), s0.v[2]];
    const r = simulateFall(G, C, add(s0.p, [0, 0.06, 0]), v, ang == null ? null : steer(h, ang), { floorY }), what = `stick ${name}${jump ? ', jump' : ''}`;
    if ((f.again || []).includes(r.land)) { again.push(what); continue; }
    if (!f.lands.includes(r.land)) bad.push(`${what}: ${r.land ? `lands on ${r.land}` : 'falls into the void'} at ${P(r.p)}`);
    else { ok.push(r); if (r.drop > C.rules.softDrop) bad.push(`${what}: drops ${r.drop.toFixed(1)} m onto ${r.land} (soft limit ${C.rules.softDrop} m)`); }
  }
  for (const b of bad) add_('error', 'fall', seg, t, null, b);
  if (again.length) add_('info', 'fall', seg, t, f.again.join(', '), `${again.join('; ')}: back onto ${f.again.join(' / ')}, which slides out again`);
  if (ok.length) add_('info', 'fall', seg, t, f.lands.join(', '), `${ok.length} of 18 stick inputs at the end of step ${f.from} land on ${f.lands.join(' / ')}: x ${Math.min(...ok.map(r => r.p[0])).toFixed(1)}…${Math.max(...ok.map(r => r.p[0])).toFixed(1)}, z ${Math.min(...ok.map(r => r.p[2])).toFixed(1)}…${Math.max(...ok.map(r => r.p[2])).toFixed(1)}, drops up to ${Math.max(...ok.map(r => r.drop)).toFixed(1)} m`);
  // The perfect run's landing after step `from`.
  const land = tl.segments.find(x => x.i > f.from && x.air && GROUND.has(tl.segments[x.i + 1]?.verb));
  if (land) {
    const sup = supportAt(tl.geometry, land.end.p);
    if (!sup || !f.lands.includes(sup.id)) add_('error', 'fall', land, land.t0 + land.dur, sup?.id ?? null, `the perfect run lands on ${sup?.id ?? 'nothing'}, not on ${f.lands.join(' / ')}`);
    const top = Math.max(...tl.segments.filter(x => x.i > f.from && x.i <= land.i).map(x => Math.max(x.start.p[1], x.end.p[1])));
    if (top - land.end.p[1] > C.rules.softDrop) add_('error', 'fall', land, land.t0, sup?.id ?? null, `the perfect run drops ${(top - land.end.p[1]).toFixed(1)} m (soft limit ${C.rules.softDrop} m)`);
  }
}

// Held down: consecutive steps marked `hold` (no control) last at most maxHold.
function holdRule(tl, add_) {
  const R = tl.C.rules; let run = null;
  const flush = () => {
    if (!run) return;
    const len = run.t1 - run.seg.t0;
    add_(len > R.maxHold ? 'error' : 'info', 'hold', run.seg, run.seg.t0, null, `player held down ${len.toFixed(1)} s after impact (limit ${R.maxHold} s)`);
    run = null;
  };
  for (const seg of tl.segments) {
    if (seg.action.hold) { run ??= { seg }; run.t1 = seg.t0 + seg.dur; } else flush();
  }
  flush();
}

// Breach out of reach (design B006): climb from `from` to every solid box whose lowest top point is within
// jump + mantle of a reached top; slick boxes refuse the mantle. The highest reach must stay `breachMargin` below the rim.
function breachRule(tl, b, add_) {
  const C = tl.C, reach = C.air.jumpHeight + C.mantle.maxLedge, G = tl.geometry.filter(g => solid(g) && g.type === 'box' && g.tag !== 'slick');
  const tops = g => { // lowest and highest point of the top face (pitched boxes slope)
    const a = (g.pitch || 0) * deg, ys = [-1, 1].map(w => g.p[1] + Math.cos(a) * g.s[1] / 2 + Math.sin(a) * w * g.s[2] / 2);
    return [Math.min(...ys), Math.max(...ys)];
  };
  // Horizontal gap between two boxes' footprints (axis-aligned bound of the rotated box).
  const foot = g => { const a = (g.yaw || 0) * deg, ex = Math.abs(Math.cos(a)) * g.s[0] / 2 + Math.abs(Math.sin(a)) * g.s[2] / 2, ez = Math.abs(Math.sin(a)) * g.s[0] / 2 + Math.abs(Math.cos(a)) * g.s[2] / 2 * Math.cos((g.pitch || 0) * deg); return [g.p[0] - ex, g.p[0] + ex, g.p[2] - ez, g.p[2] + ez]; };
  const gapH = (a, c) => { const A = foot(a), B = foot(c); return Math.hypot(Math.max(0, A[0] - B[1], B[0] - A[1]), Math.max(0, A[2] - B[3], B[2] - A[3])); };
  // Up onto a higher top: from right beside it (jump + mantle). Down or level: a running jump away.
  const jumpFar = C.run.topSpeed * C.air.jumpAirtime, start = byId(tl.geometry, b.from), got = new Map([[start.id, tops(start)[1]]]);
  for (let grew = true; grew;) {
    grew = false;
    for (const g of G) if (!got.has(g.id) && tops(g)[0] < b.rim && [...got].some(([id, y]) => {
      const d = gapH(byId(tl.geometry, id), g);
      return tops(g)[0] <= y ? d <= jumpFar : tops(g)[0] <= y + reach && d <= C.mantle.overDist + C.body.radius;
    })) { got.set(g.id, tops(g)[Math.abs(g.pitch || 0) >= C.chute.slideFrom ? 0 : 1]); grew = true; } // a steep top slides the player to its low end
  }
  let best = start.id; for (const [id, y] of got) if (y > got.get(best)) best = id;
  const top = got.get(best), gap = b.rim - (top + reach), seg = tl.segments[tl.segments.length - 1];
  add_(gap < C.rules.breachMargin ? 'error' : 'info', 'breach', seg, seg.t0, best,
    `highest reachable top: ${best} at y ${top.toFixed(2)}; jump + mantle reach y ${(top + reach).toFixed(2)}, ${gap.toFixed(2)} m short of the breach rim y ${b.rim} (needs ≥ ${C.rules.breachMargin} m). Reachable: ${[...got.keys()].join(', ')}`);
}

// ---- Sled rules (design B005 draft 2: downward maglev sleds) ----
// The engine must carry the player with the deck and keep the deck's speed in a jump (open risk in the design).
// These rules assume it does; the stick in the air steers relative to the sled.
function sledRules(tl, sl, add_) {
  const C = tl.C, R = C.rules, rides = tl.segments.filter(s => s.verb === 'RIDE' && s.action.sled === sl.id);
  if (!rides.length) return;
  const first = rides[0], last = rides[rides.length - 1], tEnd = last.t0 + last.dur, own = new Set(sl.parts.map(g => g.id));
  const deck = sl.parts.find(g => g.id === sl.deck) || sl.parts[0], lip = sl.lip ?? 0.15, r = C.body.radius;
  const Gt = t0 => tt => tl.posed(t0 + tt), jumpVy = C.air.gravity * C.air.jumpAirtime / 2, fwd = [0, 1];
  const tRideEnd = sl.cut ? sl.tCut : tEnd;

  // 1. With no input the body stays on the deck (the RIDE steps pass the support rule above). A slow drift
  //    to the sides or the back meets a lip before it leaves the deck.
  const q0 = sl.pose(first.t0), l0 = sl.toLocal(q0, first.start.p), parts = sl.parts.map(g => sl.partAt(g, first.t0));
  const drift = [];
  for (const [name, ang] of Object.entries({ L: -90, R: 90, B: 180, BL: -135, BR: 135 })) {
    const d = steer(fwd, ang);
    for (let k = 0; k < 200; k++) {
      const w = sl.toWorld(q0, [l0[0] + d[0] * k * 0.03, 0, l0[2] + d[1] * k * 0.03]);
      if (capsuleHit(parts.filter(g => g.id !== deck.id), add(w, [0, 0.05, 0]), r, C.body.height)) break;
      if (!supportAt([sl.partAt(deck, first.t0)], w)) { drift.push(name); break; }
    }
  }
  if (drift.length) add_('error', 'sled', first, first.t0, sl.id, `a slow drift ${drift.join(', ')} leaves the ${sl.id} deck: no lip on that side`);
  else add_('info', 'sled', first, first.t0, sl.id, `${sl.id}: with no input the rider stays on the deck from boarding (t=${first.t0.toFixed(2)} s) to ${sl.cut ? 'the cut' : 'the stop'} (t=${tRideEnd.toFixed(2)} s). A slow drift left, right or back meets a ${lip} m lip`);

  // 2. A jump with the stick released, every 0.25 s of the ride up to the cut, lands back on the deck.
  const miss = [];
  let n = 0, maxSlip = 0;
  const pass = (sl.gantries || []).map(gz => gantryPass(tl, sl, gz, first.t0, tEnd)).filter(Boolean);
  let skipped = 0, cutMid = 0;
  for (let t = first.t0 + 0.05; t < tRideEnd - 0.05; t += 0.25) {
    if (pass.some(w => t > w.tHit - C.air.jumpAirtime - 0.1 && t < w.tClear)) { skipped++; continue; } // jumping into the beam is the designed fail
    const s = sample(tl, t), v = sl.vel(t);
    const res = simulateFall(Gt(t), C, add(s.p, [0, 0.06, 0]), [v[0], v[1] + jumpVy, v[2]], null, { floorY: s.p[1] - 40, maxT: 3, settle: 0.1 });
    n++;
    if (own.has(res.land)) { const a = sl.toLocal(sl.pose(t), s.p), b = sl.toLocal(sl.pose(t + res.t), res.p); maxSlip = Math.max(maxSlip, Math.hypot(a[0] - b[0], a[2] - b[2])); }
    else if (sl.cut && t + res.t > sl.tCut && (sl.cut.lands || []).includes(res.land)) cutMid++; // the cut comes mid-jump: rule 4 covers it
    else miss.push({ t, msg: `${res.land ? `lands on ${res.land}` : 'falls into the void'} at ${P(res.p)}` });
  }
  for (const m of miss) add_('error', 'sled', segmentAt(tl, m.t), m.t, sl.id, `a jump on the moving ${sl.id} at t=${m.t.toFixed(2)} s misses the deck: ${m.msg}`);
  add_('info', 'sled', first, first.t0, sl.id, `${n - miss.length - cutMid} of ${n} jumps on ${sl.id} (stick released, every 0.25 s) land back on the deck${cutMid ? ` (${cutMid} more land in the chute: the cut comes mid-jump)` : ''}${skipped ? ` (${skipped} more would meet the gantry: the designed knock-off)` : ''}. The deck moves up to ${maxSlip.toFixed(2)} m under the rider in the air (the sled speeds up or brakes)`);

  // 3. Gantries: a standing rider hits the beam; a crouch started early enough clears it; the warning light shows early.
  for (const gz of sl.gantries || []) {
    const beam = byId(tl.geometry, gz.id), lamp = byId(tl.geometry, gz.lamp), crouchLead = gz.crouchLead ?? 0.3, lightLead = gz.lightLead ?? 2;
    const { tHit, tClear, minGap } = gantryPass(tl, sl, gz, first.t0, tEnd) || {};
    if (tHit == null) { add_('warning', 'sled', first, first.t0, gz.id, `${gz.id} never reaches a standing rider: the crouch is not needed`); continue; }
    const seg = segmentAt(tl, tHit);
    if (minGap < 0) add_('error', 'sled', seg, tHit, gz.id, `a crouching rider (${C.body.crouch} m) still hits ${gz.id} (overlap ${(-minGap).toFixed(2)} m)`);
    const sc = sample(tl, tHit - crouchLead);
    if (sc.seg.verb !== 'RIDE' || sc.seg.action.pose !== 'crouch') add_('error', 'sled', sc.seg, tHit - crouchLead, gz.id, `the perfect run is not crouched ${crouchLead} s before ${gz.id}`);
    let tSeen = null; // earliest time the light stays in view up to the hit
    for (let t = tHit; t >= first.t0; t -= 0.05) { if (sees(tl, t, lamp.p, 4 / 3)) break; tSeen = t; }
    const lead = tSeen == null ? 0 : tHit - tSeen;
    add_(lead < lightLead ? 'warning' : 'info', 'sled', seg, tHit, gz.lamp, `${gz.id}: a standing rider hits it at t=${tHit.toFixed(2)} s (knocked off: respawn at the checkpoint). A ${C.body.crouch} m crouch clears it by ${minGap.toFixed(2)} m. The perfect run crouches ${(tHit - crouchStart(tl, tHit)).toFixed(2)} s before the beam (needs ≥ ${crouchLead} s). The light ${gz.lamp} is in view ${lead.toFixed(2)} s ahead (needs ≥ ${lightLead} s)`);
  }

  // 4. The power cut: trigger A warns early enough; every input at trigger B ends in the chute.
  if (!sl.cut) return;
  const tA = sl.tWarn, tB = sl.tCut, segB = segmentAt(tl, tB), lead = tB - tA, lands = new Set([...own, ...(sl.cut.lands || [])]);
  add_(lead < R.collapseLead ? 'error' : 'info', 'sled', segmentAt(tl, tA), tA, sl.id, `trigger A (${sl.cut.warnAt} m along the path) fires ${lead.toFixed(2)} s before trigger B (${sl.cut.at} m) (needs ≥ ${R.collapseLead} s)`);
  add_('info', 'sled', segB, tB, sl.id, `the cut fires when ${sl.id} reaches ${sl.cut.at} m (t=${tB.toFixed(2)} s). The sled fires it, not the player, so a walker or a still rider gets the same cut`);
  const s0 = sample(tl, tB), l = sl.toLocal(sl.pose(tB), s0.p), half = deck.s[0] / 2 - lip - r, back = -deck.s[2] / 2 + lip + r, front = deck.s[2] / 2;
  const tcRun = C.run.accelTime90 / Math.LN10, dt = 1 / 120, out = [], seen = [], floorY = s0.p[1] - 40;
  for (const [name, ang] of [['released', null], ...Object.entries(DIRS)]) for (const jump of [false, true]) {
    const d = ang == null ? null : steer(fwd, ang), what = `stick ${name}${jump ? ', jump' : ''}`;
    let res;
    if (jump) {
      const v = sl.vel(tB - 0.05); // the jump leaves the live deck; the deck then drops away
      res = simulateFall(Gt(tB), C, add(s0.p, [0, 0.06, 0]), [v[0], v[1] + jumpVy, v[2]], d, { base: [v[0], v[2]], floorY, maxT: 6, settle: 0.1 });
    } else { // run on the deck (lips hold the sides and back; the front is open) until the body leaves the deck or the sled stops
      let x = l[0], z = l[2], vx = 0, vz = 0, t = tB;
      const k = 1 - Math.exp(-dt / tcRun);
      for (; t < sl.endTime(); t += dt) {
        vx += ((d ? d[0] * C.run.topSpeed : 0) - vx) * k; vz += ((d ? d[1] * C.run.topSpeed : 0) - vz) * k; x += vx * dt; z += vz * dt;
        if (Math.abs(x) > half) { x = Math.sign(x) * half; vx = 0; }
        if (z < back) { z = back; vz = 0; }
        if (z > front) break;
      }
      if (t >= sl.endTime()) res = { land: deck.id, p: sl.toWorld(sl.pose(t), [x, 0, z]) };
      else {
        const qq = sl.pose(t), vs = sl.vel(t);
        res = simulateFall(Gt(t), C, sl.toWorld(qq, [x, 0.06, z]), add(vs, sl.rotate(qq, [vx, 0, vz])), d, { base: [vs[0], vs[2]], floorY, maxT: 6 });
      }
    }
    seen.push(res);
    if (!lands.has(res.land)) out.push(`${what}: ${res.land ? `lands on ${res.land}` : 'falls into the void'} at ${P(res.p)}`);
  }
  for (const b of out) add_('error', 'sled', segB, tB, null, `escapes the power cut: ${b}`);
  const ok = seen.filter(x => lands.has(x.land)), onDeck = ok.filter(x => own.has(x.land)).length;
  if (ok.length) add_('info', 'sled', segB, tB, [...lands].join(', '), `${ok.length} of ${seen.length} inputs at trigger B (stick 8 ways or released, with and without a jump) end in the chute: ${onDeck} ride the ${sl.id} deck down, ${ok.length - onDeck} land on ${(sl.cut.lands || []).join(' / ')}`);
}
// Start of the crouch that is active at time t (walks back over consecutive crouched RIDE steps).
function crouchStart(tl, t) {
  let seg = segmentAt(tl, t);
  if (seg.action.pose !== 'crouch') return t;
  while (seg.i > 0 && tl.segments[seg.i - 1].action.pose === 'crouch') seg = tl.segments[seg.i - 1];
  return seg.t0;
}
// When a standing rider on the perfect run meets a gantry beam: {tHit, tClear, minGap (crouched clearance)} or null.
function gantryPass(tl, sl, gz, t0, t1) {
  const C = tl.C, r = C.body.radius, beam = byId(tl.geometry, gz.id);
  let tHit = null, tClear = null, minGap = Infinity;
  for (let t = t0; t <= t1; t += 1 / 120) {
    const p = sample(tl, t).p;
    if (capsuleHit([beam], p, r, C.body.height)) { tHit ??= t; tClear = t; minGap = Math.min(minGap, sdist(beam, add(p, [0, C.body.crouch - r, 0])) - r); }
  }
  return tHit == null ? null : { tHit, tClear, minGap };
}
