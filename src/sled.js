// Maglev sled (design B005 draft 2): a kinematic platform on a fixed path at a fixed speed profile.
// The path is a polyline of the deck-top centre. Pose is a pure function of time once the start time is set.
// shortcut: paths run due north (+z) and only pitch (no yaw or roll); add yaw when a line turns.
import { byId } from './geom.js';
import { deg, clamp } from './math.js';

const PITCH_BLEND = 1.5; // m, the deck pitch eases between path pieces over this distance

export function makeSled(def, geometry) {
  const pts = def.path, segs = [];
  let L = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dz = b[2] - a[2], dy = b[1] - a[1], len = Math.hypot(dz, dy, b[0] - a[0]);
    segs.push({ a, b, d0: L, len, pitch: Math.atan2(-dy, dz) / deg }); L += len;
  }
  const v = def.speed, acc = def.accel, dec = def.stop ? def.decel ?? acc : 0;
  const da = v * v / (2 * acc), dd = dec ? v * v / (2 * dec) : 0, ta = v / acc, td = dec ? v / dec : 0;
  const tc = (L - da - dd) / v;
  if (tc < 0) throw new Error(`sled ${def.id}: path ${L.toFixed(1)} m is too short to reach ${v} m/s`);
  const T = ta + tc + td; // run time from start to the end of the path
  const dist = tau => {
    if (tau <= 0) return 0;
    if (tau < ta) return acc * tau * tau / 2;
    if (tau < ta + tc) return da + v * (tau - ta);
    if (tau < T) { const u = tau - ta - tc; return da + v * tc + v * u - (dec * u * u) / 2; }
    return L; // stopped (braked to rest, or jammed at the path end)
  };
  const point = d => {
    const s = segs.find(x => d <= x.d0 + x.len) || segs[segs.length - 1], u = clamp((d - s.d0) / s.len, 0, 1);
    return s.a.map((x, i) => x + (s.b[i] - x) * u);
  };
  const pitchAt = d => { // ease across each joint so the deck does not snap
    let p = segs[0].pitch;
    for (let i = 1; i < segs.length; i++) p += (segs[i].pitch - segs[i - 1].pitch) * clamp((d - segs[i].d0 + PITCH_BLEND / 2) / PITCH_BLEND, 0, 1);
    return p;
  };
  const parts = (def.parts || []).map(id => { const g = byId(geometry, id); if (!g) throw new Error(`sled ${def.id}: no part "${id}"`); return g; });
  const rest = { p: point(0), pitch: pitchAt(0) };
  const sled = {
    ...def, L, T, segs, parts, tStart: null,
    dist(t) { return sled.tStart == null ? 0 : dist(t - sled.tStart); },
    // Time the sled reaches path distance d (bisection on the monotone profile).
    timeAt(d) { let a = 0, b = T; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (dist(m) < d) a = m; else b = m; } return sled.tStart + (a + b) / 2; },
    endTime() { return sled.tStart + T; },
    pose(t) { const d = sled.dist(t); return { d, p: point(d), pitch: pitchAt(d) }; },
    vel(t) { const e = 1e-3, a = sled.pose(t - e).p, b = sled.pose(t + e).p; return b.map((x, i) => (x - a[i]) / (2 * e)); },
    // Deck frame: local [x, y up from the deck top, z forward] <-> world, at pose q.
    toWorld(q, l) { const c = Math.cos(q.pitch * deg), s = Math.sin(q.pitch * deg); return [q.p[0] + l[0], q.p[1] + l[1] * c - l[2] * s, q.p[2] + l[1] * s + l[2] * c]; },
    toLocal(q, w) { const c = Math.cos(q.pitch * deg), s = Math.sin(q.pitch * deg), y = w[1] - q.p[1], z = w[2] - q.p[2]; return [w[0] - q.p[0], y * c + z * s, -y * s + z * c]; },
    rotate(q, l) { const c = Math.cos(q.pitch * deg), s = Math.sin(q.pitch * deg); return [l[0], l[1] * c - l[2] * s, l[1] * s + l[2] * c]; },
    // A part's box at time t: its rest offset carried rigidly with the deck.
    partAt(g, t) {
      const q = sled.pose(t);
      return { ...g, p: sled.toWorld(q, sled.toLocal(rest, g.p)), pitch: (g.pitch || 0) - rest.pitch + q.pitch };
    },
    // The cut (trigger B) and the warning (trigger A) are path distances: the sled fires them, not the player.
    get tCut() { return def.cut ? sled.timeAt(def.cut.at) : null; },
    get tWarn() { return def.cut?.warnAt != null ? sled.timeAt(def.cut.warnAt) : null; },
  };
  return sled;
}

// Geometry with every started sled's parts moved to time t. Levels without sleds get G back unchanged.
export function posed(sleds, G, t) {
  if (!sleds.length) return G;
  const moved = new Map();
  for (const s of sleds) if (s.tStart != null) for (const g of s.parts) moved.set(g.id, s.partAt(g, t));
  return moved.size ? G.map(g => moved.get(g.id) || g) : G;
}
