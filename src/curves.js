// One closed-form curve per traversal verb. Each verb takes the entry state and returns
// { dur, at(τ) -> {p, yaw, pose, lean}, end: state, air, info }. Pure: no hidden state.
// State: { p:[x,y,z], h:[hx,hz] unit heading, speed (horizontal m/s), vy }.
import { add, scale, clamp, deg, yawOf, turn } from './math.js';

// Flatten calibration.json to plain numbers: C.run.topSpeed === 10.1.
export function numbers(cal) {
  const out = {};
  for (const [k, grp] of Object.entries(cal)) if (typeof grp === 'object' && !Array.isArray(grp) && !k.startsWith('_'))
    out[k] = Object.fromEntries(Object.entries(grp).map(([n, v]) => [n, v.value]));
  return out;
}

// "F", "B", "180", "L90", "R45", "B/U". The vertical part after "/" is a label only.
export function parseTurn(dir = 'F') {
  const d = String(dir).split('/')[0].toUpperCase();
  if (d === 'B' || d === '180') return Math.PI;
  const m = d.match(/^([LR])(\d+)?$/);
  if (m) return (m[1] === 'R' ? 1 : -1) * (m[2] ? +m[2] : 90) * deg;
  return 0;
}

const at3 = (p, h, fwd, up) => [p[0] + h[0] * fwd, p[1] + up, p[2] + h[1] * fwd];

// Time to cover `dist` for a monotone distance function x(t) on [0, tMax]. Bisection: deterministic.
function solveTime(x, dist, tMax) {
  let a = 0, b = tMax;
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (x(m) < dist) a = m; else b = m; }
  return (a + b) / 2;
}

// Ballistic flight: horizontal speed vx along h, vertical vy0, gravity g.
// Ends where it falls to landY, or after horizontal distance `gap` (grab or wall contact).
export function ballistic(s, h, vx, vy0, g, { landY, gap }) {
  let dur, info = {};
  if (gap != null) dur = gap / vx;
  else {
    const dy = landY - s.p[1], disc = vy0 * vy0 - 2 * g * dy;
    if (disc < 0) { dur = vy0 / g; info.unreachable = { needed: dy, apex: vy0 * vy0 / (2 * g) }; }
    else dur = (vy0 + Math.sqrt(disc)) / g;
  }
  const at = τ => ({ p: at3(s.p, h, vx * τ, vy0 * τ - g * τ * τ / 2), yaw: yawOf(h), pose: 'air' });
  const endP = at(dur).p;
  return { dur, at, air: true, info, end: { p: endP, h, speed: vx, vy: vy0 - g * dur } };
}

// Run toward a target speed with the measured 0->90% time: v(t) = vt - (vt - v0) e^(-t/τc).
function runCurve(s, a, C, vt) {
  const h = turn(s.h, parseTurn(a.dir)), tc = C.run.accelTime90 / Math.LN10, v0 = s.speed;
  const x = t => vt * t - (vt - v0) * tc * (1 - Math.exp(-t / tc));
  const v = t => vt - (vt - v0) * Math.exp(-t / tc);
  const dur = a.dur ?? solveTime(x, a.dist, 120);
  return { dur, at: τ => ({ p: at3(s.p, h, x(τ), 0), yaw: yawOf(h), pose: vt > 3 ? 'run' : 'walk', phase: x(τ) }),
    end: { p: at3(s.p, h, x(dur), 0), h, speed: v(dur), vy: 0 } };
}

// Horizontal wallrun (03A/03B model): speed(t)=v0(1-k(t/T)^p); gravity ramps g0->g1 over T; fall capped.
// The clock keeps running across faces: a WALLRUN or wall CORNER right after a wallrun resumes at s.wr.
// A wall CORNER (CORNER with `wall`) wraps an outside corner on an arc of radius r (default: body clearance).
export function wallrunCurve(s, a, C) {
  const W = C.wallrun, T = W.limit, k = W.decayK, pw = W.decayP, c0 = s.wr ?? 0;
  const v0 = s.wr != null ? s.v0 : s.speed, side = a.wall === 'L' ? -1 : 1;
  const X = t => v0 * (t - k * T * Math.pow(t / T, pw + 1) / (pw + 1));
  const speed = t => v0 * (1 - k * Math.pow(t / T, pw));
  const dg = W.gravityEnd - W.gravityStart;
  const vyRaw = t => W.gravityStart * t + dg * t * t / (2 * T);
  const dropRaw = t => W.gravityStart * t * t / 2 + dg * t * t * t / (6 * T);
  const tc = solveTime(vyRaw, W.maxFall, 100);    // when the fall speed reaches the cap
  const D = t => t <= tc ? dropRaw(t) : dropRaw(tc) + W.maxFall * (t - tc);
  const x = t => X(c0 + t) - X(c0), drop = t => D(c0 + t) - D(c0);
  const ang = a.verb === 'CORNER' ? parseTurn(a.dir || 'L90') : 0, r = a.r ?? C.body.radius + 0.1;
  const len = ang ? Math.abs(ang) * r : a.dist;
  const dur = a.dur ?? (len != null ? solveTime(x, len, T) : T - c0);
  // Horizontal place after distance d: straight along h, or on the arc around the corner edge.
  const h0 = turn(s.h, ang ? 0 : parseTurn(a.dir)), sgn = Math.sign(ang);
  const rt = [-h0[1] * sgn * r, h0[0] * sgn * r], ctr = [s.p[0] + rt[0], s.p[2] + rt[1]];
  const place = d => {
    if (!ang) return { xz: [s.p[0] + h0[0] * d, s.p[2] + h0[1] * d], h: h0 };
    const th = sgn * d / r, o = turn([-rt[0], -rt[1]], th);
    return { xz: [ctr[0] + o[0], ctr[1] + o[1]], h: turn(h0, th) };
  };
  const at = τ => { const q = place(x(τ)); return { p: [q.xz[0], s.p[1] - drop(τ), q.xz[1]], yaw: yawOf(q.h), pose: 'wallrun', lean: side, phase: x(τ) }; };
  const info = { v0, clock: c0 + dur, exitSpeed: speed(c0 + dur), distance: x(dur), drop: drop(dur), wallrun: true };
  return { dur, info, at, end: { p: at(dur).p, h: ang ? turn(h0, ang) : h0, speed: speed(c0 + dur), vy: -Math.min(vyRaw(c0 + dur), W.maxFall), wr: c0 + dur, v0 } };
}

// Airborne turn around an exposed corner: quarter circle of radius r, ballistic in y.
function cornerCurve(s, a, C) {
  const ang = parseTurn(a.dir || 'R90'), r = a.r ?? 1.5, v = Math.max(s.speed, 1), sign = Math.sign(ang);
  const right = [-s.h[1], s.h[0]], c = [s.p[0] + right[0] * r * sign, s.p[2] + right[1] * r * sign];
  const dur = Math.abs(ang) * r / v, g = C.air.gravity;
  const at = τ => {
    const th = (v * τ / r) * sign, h = turn(s.h, th), o = [s.p[0] - c[0], s.p[2] - c[1]], ro = turn(o, th);
    return { p: [c[0] + ro[0], s.p[1] + s.vy * τ - g * τ * τ / 2, c[1] + ro[1]], yaw: yawOf(h), pose: 'air' };
  };
  return { dur, at, air: true, end: { p: at(dur).p, h: turn(s.h, ang), speed: v, vy: s.vy - g * dur } };
}

// Vertical moves against a wall or pipe keep the heading (facing the surface).
function riseCurve(s, vy0, g, dur, pose) {
  return { dur, at: τ => ({ p: add(s.p, [0, vy0 * τ - g * τ * τ / 2, 0]), yaw: yawOf(s.h), pose }),
    end: { p: add(s.p, [0, vy0 * dur - g * dur * dur / 2, 0]), h: s.h, speed: 0, vy: 0 } };
}

// Mantle (036g), by ledge height dh over the feet: waist-high vault in one move; chest-high catch, pull-up, step-over;
// high adds a scramble (ease-out) up to ledge - catchBelow first. The catch dips and comes back up.
// Exit speed is a share of the entry speed `vIn`: the speed on the last grounded frame (ParkourController lastGroundH).
const EASE = { out: u => 1 - (1 - u) * (1 - u), smooth: u => u * u * (3 - 2 * u), lin: u => u };
function mantleCurve(s, a, C, landY) {
  const M = C.mantle, dh = landY - s.p[1], vIn = s.vIn ?? s.speed;
  let ph, kind, exit;   // phase: [dur, y at end, forward at end, ease, pose, dip]
  if (dh <= M.vaultMax) { kind = 'vault'; exit = M.vaultExit; ph = [[M.vaultTime, dh, M.overDist, 'smooth', 'mantle', 0]]; }
  else {
    const high = dh > M.chestMax, cy = high ? Math.max(0, dh - M.catchBelow) : 0, P = high ? 'high' : 'chest';
    kind = P; exit = M.exitRatio;
    ph = [[M[P + 'Catch'], cy, 0, 'lin', 'mantle', M[P + 'Dip']], [M[P + 'Pull'], dh, 0, 'smooth', 'mantle', 0], [M[P + 'Step'], dh, M.overDist, 'smooth', 'mantle', 0]];
    if (high) ph.unshift([M.scrambleMin + (M.scrambleMax - M.scrambleMin) * clamp((cy - 0.5) / 1.0, 0, 1), cy, 0, 'out', 'scramble', 0]);
  }
  const dur = ph.reduce((t, q) => t + q[0], 0);
  const at = τ => {
    let t0 = 0, y = 0, f = 0;
    for (const [i, [d, y1, f1, e, pose, dip]] of ph.entries()) {
      if (τ < t0 + d || i === ph.length - 1) {
        const u = clamp((τ - t0) / d, 0, 1), k = EASE[e](u);
        return { p: at3(s.p, s.h, f + (f1 - f) * k, y + (y1 - y) * k - dip * Math.sin(Math.PI * u)), yaw: yawOf(s.h), pose };
      }
      t0 += d; y = y1; f = f1;
    }
  };
  return { dur, at, info: { height: dh, mantle: kind }, end: { p: at(dur).p, h: s.h, speed: Math.max(M.exitMin, exit * vIn), vy: 0 } };
}

function slideCurve(s, a, C) {
  const S = C.slide, h = turn(s.h, parseTurn(a.dir)), v0 = s.speed;
  let dur = Math.max(0, (v0 - S.exitSpeed) / S.decel);
  const x = t => v0 * t - S.decel * t * t / 2;
  if (a.dist != null) dur = solveTime(x, a.dist, dur || 0.01);
  return { dur, at: τ => ({ p: at3(s.p, h, x(τ), 0), yaw: yawOf(h), pose: 'slide' }),
    end: { p: at3(s.p, h, x(dur), 0), h, speed: v0 - S.decel * dur, vy: 0 } };
}

// Downhill chute of slope length `len` and height loss `drop`: v = min(vmax, v0 + a t) along the slope.
function chuteCurve(s, a, C) {
  const K = C.chute, h = turn(s.h, parseTurn(a.dir)), v0 = Math.max(a.speed ?? s.speed, 1), L = a.len, drop = a.drop;
  const t1 = Math.max(0, (K.maxSpeed - v0) / K.accel), d1 = v0 * t1 + K.accel * t1 * t1 / 2;
  const x = t => t < t1 ? v0 * t + K.accel * t * t / 2 : d1 + K.maxSpeed * (t - t1);
  const dur = solveTime(x, L, 120), horiz = Math.sqrt(Math.max(0, L * L - drop * drop)) / L, vert = drop / L;
  const at = τ => ({ p: at3(s.p, h, x(τ) * horiz, -x(τ) * vert), yaw: yawOf(h), pose: 'slide' });
  const vEnd = Math.min(K.maxSpeed, v0 + K.accel * dur);
  return { dur, at, end: { p: at(dur).p, h, speed: vEnd * horiz, vy: -vEnd * vert } };
}

// Pipe: rotate around the pipe axis in quarter turns. The pipe axis is in front of the body.
function rotateCurve(s, a, C) {
  const n = a.turns ?? 1, ang = parseTurn(a.dir || 'R90') * n, rr = C.pipe.radius + C.body.radius;
  const c = [s.p[0] + s.h[0] * rr, s.p[2] + s.h[1] * rr], dur = Math.abs(n) * C.pipe.quarterTurn;
  const at = τ => { const th = ang * clamp(τ / dur, 0, 1), h = turn(s.h, th); return { p: [c[0] - h[0] * rr, s.p[1], c[1] - h[1] * rr], yaw: yawOf(h), pose: 'climb' }; };
  return { dur, at, end: { p: at(dur).p, h: turn(s.h, ang), speed: 0, vy: 0 } };
}

const pipeTop = g => Math.max(g.a[1], g.b[1]);
// Pipe grab (game startPipe): swing round the axis to the quarter side opposite the approach, at hangRadius,
// in catchTime with a smoothstep, facing the axis. `side` -1 swings left (the game does this when the right arc is blocked).
// shortcut: no blocked-arc test (the capsule check reports a hit), and TRANSFER/JUMP->ROTATE grabs in older levels skip it.
function catchCurve(s, a, C, ctx) {
  const g = ctx.geo(a.pipe), c = [g.a[0], g.a[2]], q = Math.PI / 2, rad = C.pipe.hangRadius;
  const a0 = Math.atan2(s.p[0] - c[0], s.p[2] - c[1]), r0 = Math.hypot(s.p[0] - c[0], s.p[2] - c[1]);
  let mag = Math.round((a0 + Math.PI) / q) * q - a0; while (Math.abs(mag) > Math.PI * 1.25) mag -= Math.sign(mag) * 2 * Math.PI;
  const to = a0 + (a.side ?? 1) * Math.abs(mag), dur = C.pipe.catchTime;
  const at = τ => { const u = clamp(τ / dur, 0, 1), e = u * u * (3 - 2 * u), ang = a0 + (to - a0) * e, r = r0 + (rad - r0) * e;
    return { p: [c[0] + Math.sin(ang) * r, s.p[1], c[1] + Math.cos(ang) * r], yaw: yawOf([-Math.sin(ang), -Math.cos(ang)]), pose: 'climb' }; };
  return { dur, at, end: { p: at(dur).p, h: [-Math.sin(to), -Math.cos(to)], speed: 0, vy: 0 } };
}

const standCurve = (s, dur, pose = 'stand') => ({ dur, at: () => ({ p: s.p, yaw: yawOf(s.h), pose }), end: { ...s, speed: 0, vy: 0, wr: undefined } });

// verb -> (state, action, numbers, ctx). ctx.landY(action, state) resolves `land` to a height.
export const VERBS = {
  RUN: (s, a, C) => runCurve(s, a, C, a.speed ?? C.run.topSpeed),
  SPRINT: (s, a, C) => runCurve(s, a, C, a.speed ?? C.run.topSpeed),
  WALK: (s, a, C) => runCurve(s, a, C, a.speed ?? C.run.walkSpeed),
  PIPE: (s, a, C) => runCurve(s, a, C, Math.max(s.speed, 1)),          // run along the top of a pipe or beam, speed held
  JUMP: (s, a, C, ctx) => {
    const g = C.air.gravity, vy0 = g * C.air.jumpAirtime / 2, h = turn(s.h, parseTurn(a.dir));
    return ballistic(s, h, s.speed * C.air.speedHeld, vy0, g, { landY: ctx.landY(a, s), gap: a.gap });
  },
  DROP: (s, a, C, ctx) => ballistic(s, turn(s.h, parseTurn(a.dir)), a.speed ?? s.speed, Math.min(0, s.vy), C.air.gravity, { landY: ctx.landY(a, s), gap: a.gap }),
  WALLRUN: wallrunCurve,
  CORNER: (s, a, C) => a.wall ? wallrunCurve(s, a, C) : cornerCurve(s, a, C),
  WALLJUMP: (s, a, C, ctx) => ballistic(s, turn(s.h, parseTurn(a.dir || 'B')), C.walljump.out, C.walljump.up, C.air.ctlGravity, { landY: ctx.landY(a, s), gap: a.gap }),
  SCRAMBLE: (s, a, C) => { const g = C.air.ctlGravity, v = C.scramble.up; return riseCurve(s, v, g, a.dur ?? v / g, 'scramble'); },
  MANTLE: (s, a, C, ctx) => mantleCurve(s, a, C, ctx.landY(a, s)),
  SLIDE: slideCurve,
  CHUTE: chuteCurve,
  // `height` in metres, or "stop": up to where the game stops the climb (pipe top - topGap).
  CLIMB: (s, a, C, ctx) => { const hgt = a.height === 'stop' ? pipeTop(ctx.geo(a.pipe)) - C.pipe.topGap - s.p[1] : a.height;
    const v = C.pipe.climbSpeed * Math.sign(hgt), dur = Math.abs(hgt) / C.pipe.climbSpeed;
    return { dur, at: τ => ({ p: add(s.p, [0, v * τ, 0]), yaw: yawOf(s.h), pose: 'climb', phase: v * τ }), end: { p: add(s.p, [0, hgt, 0]), h: s.h, speed: 0, vy: 0 } }; },
  CATCH: catchCurve,
  ROTATE: rotateCurve,
  // Pipe release: always straight away from the pipe (03A), then ballistic; TRANSFER ends at a grab after `gap`.
  DISMOUNT: (s, a, C, ctx) => ballistic(s, turn(s.h, parseTurn(a.dir || 'B')), C.pipe.releaseOut, C.pipe.releaseUp, C.air.ctlGravity, { landY: ctx.landY(a, s), gap: a.gap }),
  TRANSFER: (s, a, C, ctx) => ballistic(s, turn(s.h, parseTurn(a.dir || 'B')), C.pipe.releaseOut, C.pipe.releaseUp, C.air.ctlGravity, { gap: a.gap }),
  WAIT: (s, a) => standCurve(s, a.dur ?? 1, a.pose),
  HANG: (s, a) => standCurve(s, a.dur ?? 0.8, 'climb'),                 // hold a pipe or ledge, no move
  RECOVER: (s, a, C) => standCurve(s, C.land.hardRecovery, 'recover'),  // hard-landing recovery
  EQUIP: (s, a) => standCurve(s, a.dur ?? 1.2, 'equip'),
  RIDE: (s, a, C, ctx) => ctx.ride(s, a),                             // stand on a moving sled (timeline.js)
};
VERBS.ZIGZAG = VERBS.WALLJUMP;
// Verbs that keep the feet on the ground. After any other verb the game still uses the last grounded speed (lastGroundH).
export const GROUNDED = new Set(['RUN', 'SPRINT', 'WALK', 'PIPE', 'SLIDE', 'MANTLE', 'WAIT', 'RECOVER', 'EQUIP', 'RIDE']);
