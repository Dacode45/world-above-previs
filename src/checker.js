// Rule checker: tests every segment of the perfect run against the calibrated limits. No play needed.
// Each finding: {sev: 'error'|'warning'|'info', rule, section, beat, seg, verb, t, geo, msg}. 'info' reports a margin; it never fails.
import { supportAt, capsuleHit, sdist, byId, topOf, occluders, solid } from './geom.js';
import { sample, segmentAt } from './timeline.js';
import { camera } from './camera.js';
import { add, sub, dot, norm, cross, quatForward, deg } from './math.js';

const GROUND = new Set(['RUN', 'SPRINT', 'WALK', 'PIPE', 'SLIDE', 'CHUTE', 'WAIT', 'EQUIP', 'RECOVER']);
const WALL = new Set(['WALLRUN', 'SCRAMBLE', 'CLIMB', 'ROTATE', 'MANTLE']);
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
      const g = C.air.gravity, vy0 = seg.verb === 'JUMP' ? g * C.air.jumpAirtime / 2 : seg.verb === 'DROP' ? 0 : seg.verb === 'WALLJUMP' || seg.verb === 'ZIGZAG' ? C.walljump.up : C.pipe.releaseUp;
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
      const sup = supportAt(G, seg.end.p);
      if (!sup) add_('error', 'landing', seg, tEnd, a.land ?? null, `lands on nothing at (${seg.end.p.map(v => v.toFixed(2)).join(', ')})`);
      else if (sup.edge < R.edgeWarn && byId(G, sup.id)?.type !== 'pipe') add_('warning', 'landing', seg, tEnd, sup.id, `lands ${sup.edge.toFixed(2)} m from the edge`);
    }

    // Ground verbs: feet supported the whole way.
    if (GROUND.has(seg.verb)) {
      for (let tau = 0; tau <= seg.dur + 1e-9; tau += Math.max(0.1, seg.dur / 40)) {
        const p = seg.at(Math.min(tau, seg.dur)).p;
        if (!supportAt(G, p, seg.verb === 'CHUTE' ? 0.35 : 0.12)) { add_('error', 'support', seg, seg.t0 + tau, null, `${seg.verb} runs on air at (${p.map(v => v.toFixed(2)).join(', ')})`); break; }
      }
    }

    // Mantle height and ledge reach.
    if (seg.verb === 'MANTLE') {
      const h = seg.info.height;
      if (h > C.mantle.maxLedge) add_('error', 'mantle', seg, seg.t0, a.ledge ?? a.land, `ledge is ${h.toFixed(2)} m above the feet (limit ${C.mantle.maxLedge} m)`);
      if (h < 0) add_('error', 'mantle', seg, seg.t0, a.ledge ?? a.land, `ledge is below the feet (${h.toFixed(2)} m)`);
      const ledge = byId(G, a.ledge ?? a.land);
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
        if (!G.some(g => g.tag !== 'distant' && sdist(g, probe) < 0.2)) { add_('error', 'wallrun', seg, seg.t0 + seg.dur * u, a.wallId, `no wall on the ${a.wall === 'L' ? 'left' : 'right'}`); break; }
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
      if (!G.some(g => g.tag !== 'distant' && sdist(g, wallAt) < C.walljump.contactDist)) add_('error', 'grab', seg, tEnd, null, `no wall within ${C.walljump.contactDist} m at the end of the walljump`);
    }

    // Capsule against the geometry (contact allowed up to `penetration`).
    const allow = [a.wallId, a.pipe, a.ledge, a.land, ...(a.allow || []), ...tl.breaks.filter(b => b.t <= seg.t0).map(b => b.id)].filter(Boolean);
    const height = seg.verb === 'SLIDE' || seg.verb === 'CHUTE' ? C.slide.height : C.body.height;
    const reported = new Set();
    for (let tau = 0; tau <= seg.dur; tau += STEP) {
      const hit = capsuleHit(G, seg.at(tau).p, C.body.radius, height, allow);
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
