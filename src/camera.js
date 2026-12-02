// Authored camera rigs. camera(tl, t) is a pure function of t: {pos, quat, fov, rig, target}.
// Rigs: follow, close, reveal, exterior, track, vista. Blends: position lerp + quaternion slerp.
// Memo caches live on tl._cam and only store values that are themselves pure functions of grid time.
import { sample } from './timeline.js';
import { occluders } from './geom.js';
import { add, sub, scale, norm, vlerp, lerp, slerp, lookQuat, smooth, deg, headingOf, angleLerp } from './math.js';
import { parseTurn } from './curves.js';

const GRID = 1 / 30, PULL_RATE = 6, MIN_ARM = 1.2; // m/s: the arm never changes length faster than this

const memo = (tl, name, key, fn) => {
  const m = (tl._cam ??= {})[name] ??= new Map();
  if (!m.has(key)) m.set(key, fn());
  return m.get(key);
};

// Smoothed heading: facing yaw over [t-1, t+anticipation], unwrapped, then averaged.
// A 180° reversal turns into a steady orbit instead of a snap. The samples sit on a fixed time grid and the
// weights fall to 0 at both window ends, so a step in the yaw moves the heading smoothly, not in jumps.
function heading(tl, t) {
  const A = tl.C.camera.anticipation, step = (A + 1) / 16; let prev = null, sum = 0, wsum = 0;
  for (let j = Math.ceil((t - 1) / step); j * step <= t + A; j++) {
    const dt = j * step - t, y = sample(tl, j * step).yaw, u = prev == null ? y : angleLerp(prev, y, 1);
    const w = dt < 0 ? 1 + dt : 1 - dt / (A + 1e-9); sum += u * w; wsum += w; prev = u;
  }
  return headingOf(wsum > 0 ? sum / wsum : sample(tl, t).yaw);
}

const back = (dir, pitch) => [-dir[0] * Math.cos(pitch), Math.sin(pitch), -dir[1] * Math.cos(pitch)];

// Arm rigs return {target, look, off (unit), len, fov}; fixed rigs return {pos, look, fov}.
const RIGS = {
  follow(tl, t, c) {
    const K = tl.C.camera, s = sample(tl, t), target = add(s.p, [0, c.height ?? K.targetHeight, 0]); // height: lower for a slide
    return { target, look: target, off: back(heading(tl, t), (c.pitch ?? K.pitch) * deg), len: c.arm ?? K.arm, fov: c.fov ?? K.fov };
  },
  close(tl, t, c) { return RIGS.follow(tl, t, { arm: 2.6, pitch: 8, fov: 55, ...c }); },
  // Show what lies in direction `look` (relative to the heading when the rig starts; "B" = behind),
  // or toward a world point. For side looks the camera swings out so it never sits between the player and a wall.
  reveal(tl, t, c) {
    const K = tl.C.camera, s = sample(tl, t), target = add(s.p, [0, K.targetHeight, 0]);
    let dir;
    if (c.target) { const d = sub(c.target, s.p), l = Math.hypot(d[0], d[2]) || 1; dir = [d[0] / l, d[2] / l]; }
    else { const h0 = headingOf(sample(tl, c.t).yaw), a = parseTurn(c.look || 'F'); dir = [h0[0] * Math.cos(a) - h0[1] * Math.sin(a), h0[0] * Math.sin(a) + h0[1] * Math.cos(a)]; }
    const sw = c.swing ?? (c.look === 'F' ? 0 : 0.8), sgn = c.side === 'L' ? -1 : 1, right = [-dir[1] * sgn, dir[0] * sgn];
    const pitch = (c.pitch ?? 22) * deg;
    const off = norm([-dir[0] * (1 - sw) + right[0] * sw, Math.tan(pitch), -dir[1] * (1 - sw) + right[1] * sw]);
    const lead = c.lead ?? (c.look === 'F' ? 0 : 6);
    return { target, look: add(target, [dir[0] * lead, -lead / 12, dir[1] * lead]), off, len: c.arm ?? 6.5, fov: c.fov ?? 65 };
  },
  // Fixed outside anchor; follows the player vertically (shaft through windows, slot from the side).
  exterior(tl, t, c) {
    const s = sample(tl, t), target = add(s.p, [0, 1.2, 0]);
    return { pos: [c.anchor[0], c.follow === false ? c.anchor[1] : s.p[1] + (c.dy ?? 2), c.anchor[2]], look: target, fov: c.fov ?? 60 };
  },
  track(tl, t, c) { const s = sample(tl, t), target = add(s.p, [0, 1.2, 0]); return { pos: add(target, c.offset), look: target, fov: c.fov ?? 60 }; },
  vista(tl, t, c) { return { pos: c.drift ? add(c.pos, scale(c.drift, t - c.t)) : c.pos, look: c.target, fov: c.fov ?? 50 }; },
};

// Longest clear arm at grid time gi for cam entry k (binary search against standing geometry).
function rawLen(tl, k, gi) {
  return memo(tl, 'len', k * 1e6 + gi, () => {
    const tt = Math.max(0, gi * GRID), r = RIGS[tl.cams[k].rig](tl, tt, tl.cams[k]), G = tl.geomAt(tt);
    const blocked = L => occluders(G, r.target, add(r.target, scale(r.off, L))).length > 0;
    if (!blocked(r.len)) return r.len;
    let lo = MIN_ARM, hi = r.len;
    for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (blocked(m)) hi = m; else lo = m; }
    return lo;
  });
}

function rig(tl, t, k) {
  const c = tl.cams[k], r = (RIGS[c.rig] || RIGS.follow)(tl, t, c);
  let pos = r.pos;
  if (!pos) {
    // Rate-limited pull-in, looking ahead and back: L(t) = min_j (raw(t_j) + |t - t_j| * rate). Continuous in t.
    const g0 = Math.round(t / GRID), W = Math.ceil((r.len - MIN_ARM) / PULL_RATE / GRID);
    let L = r.len;
    for (let j = g0 - W; j <= g0 + W; j++) L = Math.min(L, rawLen(tl, k, j) + Math.abs(t - j * GRID) * PULL_RATE);
    pos = add(r.target, scale(r.off, L));
  }
  let look = r.look;
  if (c.tilt) { // pitch the view up by `tilt` degrees about the camera position (hazard look-up)
    const d = sub(look, pos), hl = Math.hypot(d[0], d[2]) || 1e-6, L = Math.hypot(hl, d[1]), a = Math.atan2(d[1], hl) + c.tilt * deg;
    look = add(pos, [d[0] / hl * Math.cos(a) * L, Math.sin(a) * L, d[2] / hl * Math.cos(a) * L]);
  }
  return { pos, target: look, fov: r.fov, quat: lookQuat(pos, look), rig: c.tilt ? `${c.rig}+tilt` : c.rig };
}

export function camIndex(tl, t) { let k = 0; for (let i = 0; i < tl.cams.length; i++) if (tl.cams[i].t <= t) k = i; return k; }

// A blend starts from the full previous camera, even if that one is still blending itself.
export function camera(tl, t, k = camIndex(tl, t)) {
  const cur = rig(tl, t, k);
  const B = tl.cams[k].blend ?? tl.C.camera.blend, u = B > 0 ? (t - tl.cams[k].t) / B : 1;
  if (k === 0 || u >= 1) return cur;
  const prev = camera(tl, t, k - 1), w = smooth(u);
  return { pos: vlerp(prev.pos, cur.pos, w), quat: slerp(prev.quat, cur.quat, w), fov: lerp(prev.fov, cur.fov, w),
    target: vlerp(prev.target, cur.target, w), rig: `${prev.rig}→${cur.rig}` };
}

// Occluder fade with hysteresis, still pure: look back over the fixed 30 Hz grid.
// Fade over fadeIn s once something blocks the player; hold fadeHold s after it clears; restore over fadeOut s.
export function fades(tl, t) {
  const K = tl.C.camera, n = Math.ceil((K.fadeHold + K.fadeOut) / GRID) + 1, g0 = Math.floor(t / GRID);
  const occAt = gi => memo(tl, 'occ', gi, () => {
    const tt = Math.max(0, gi * GRID), c = camera(tl, tt), s = sample(tl, tt), G = tl.geomAt(tt);
    return new Set([...occluders(G, c.pos, add(s.p, [0, 1.2, 0])), ...occluders(G, c.pos, add(s.p, [0, 0.3, 0]))]);
  });
  const out = new Map(), seen = new Set();
  for (let k = 0; k <= n; k++) for (const id of occAt(g0 - k)) seen.add(id);
  for (const id of seen) {
    let last = 0; while (!occAt(g0 - last).has(id)) last++;
    let first = last; while (first + 1 <= n && occAt(g0 - first - 1).has(id)) first++;
    const age = last * GRID, run = (first - last + 1) * GRID;
    let amount = smooth(run / K.fadeIn);
    if (age > K.fadeHold) amount *= 1 - smooth((age - K.fadeHold) / K.fadeOut);
    if (amount > 0.001) out.set(id, 1 - 0.85 * amount); // opacity
  }
  return out;
}
