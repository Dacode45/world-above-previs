// Rule checker: tests every segment of the perfect run against the calibrated limits. No play needed.
// Each finding: {sev: 'error'|'warning', rule, section, beat, seg, verb, t, geo, msg}.
import { supportAt, capsuleHit, sdist, byId, topOf, occluders } from './geom.js';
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
      const land = add(seg.end.p, [0, 0.3, 0]); let seen = false, why = 'outside the view';
      for (const u of [0, 0.25, 0.5]) {
        const c = camera(tl, seg.t0 + seg.dur * u), d = sub(land, c.pos), f = quatForward(c.quat);
        const vHalf = c.fov / 2 * deg, hHalf = Math.atan(Math.tan(vHalf) * aspect), dn = norm(d);
        const right = norm([-f[2], 0, f[0]]), up = cross(right, f), z = dot(dn, f);
        const inView = z > 0 && Math.abs(Math.atan2(dot(dn, right), z)) < hHalf && Math.abs(Math.atan2(dot(dn, up), z)) < vHalf;
        if (!inView) continue;
        const blockers = occluders(tl.geomAt(seg.t0 + seg.dur * u), c.pos, land);
        if (!blockers.length) { seen = true; break; }
        why = `blocked by ${blockers.join(', ')}`;
      }
      if (!seen) add_('warning', 'camera', seg, seg.t0, null, `camera cannot see the landing (${why})`);
    }
  }
  return out.sort((x, y) => x.t - y.t);
}

export const summary = report => ({ errors: report.filter(r => r.sev === 'error').length, warnings: report.filter(r => r.sev === 'warning').length });
