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
export function wallrunCurve(s, a, C) {
  const W = C.wallrun, T = W.limit, k = W.decayK, pw = W.decayP, v0 = s.speed, h = turn(s.h, parseTurn(a.dir));
  const dur = a.dur ?? T;
  const x = t => v0 * (t - k * T * Math.pow(t / T, pw + 1) / (pw + 1));
  const speed = t => v0 * (1 - k * Math.pow(t / T, pw));
  const dg = W.gravityEnd - W.gravityStart;
  const vyRaw = t => W.gravityStart * t + dg * t * t / (2 * T);
  const dropRaw = t => W.gravityStart * t * t / 2 + dg * t * t * t / (6 * T);
  const tc = solveTime(vyRaw, W.maxFall, 100);    // when the fall speed reaches the cap
  const drop = t => t <= tc ? dropRaw(t) : dropRaw(tc) + W.maxFall * (t - tc);
  const side = a.wall === 'L' ? -1 : 1;
  const info = { v0, exitSpeed: speed(dur), distance: x(dur), drop: drop(dur) };
  return { dur, info, at: τ => ({ p: at3(s.p, h, x(τ), -drop(τ)), yaw: yawOf(h), pose: 'wallrun', lean: side, phase: x(τ) }),
    end: { p: at3(s.p, h, x(dur), -drop(dur)), h, speed: speed(dur), vy: -Math.min(vyRaw(dur), W.maxFall) } };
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

function mantleCurve(s, a, C, landY) {
  const M = C.mantle, dh = landY - s.p[1], t1 = Math.max(0.15, dh / M.riseSpeed), dur = t1 + M.overTime;
  const at = τ => τ < t1
    ? { p: add(s.p, [0, dh * clamp(τ / t1, 0, 1), 0]), yaw: yawOf(s.h), pose: 'mantle' }
    : { p: at3(s.p, s.h, M.overDist * clamp((τ - t1) / M.overTime, 0, 1), dh), yaw: yawOf(s.h), pose: 'mantle' };
  return { dur, at, info: { height: dh }, end: { p: at(dur).p, h: s.h, speed: 2, vy: 0 } };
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
  const K = C.chute, h = turn(s.h, parseTurn(a.dir)), v0 = Math.max(s.speed, 1), L = a.len, drop = a.drop;
  const t1 = Math.max(0, (K.maxSpeed - v0) / K.accel), d1 = v0 * t1 + K.accel * t1 * t1 / 2;
  const x = t => t < t1 ? v0 * t + K.accel * t * t / 2 : d1 + K.maxSpeed * (t - t1);
  const dur = solveTime(x, L, 120), horiz = Math.sqrt(Math.max(0, L * L - drop * drop)) / L, vert = drop / L;
  const at = τ => ({ p: at3(s.p, h, x(τ) * horiz, -x(τ) * vert), yaw: yawOf(h), pose: 'slide' });
  const vEnd = Math.min(K.maxSpeed, v0 + K.accel * dur);
  return { dur, at, end: { p: at(dur).p, h, speed: vEnd * horiz, vy: 0 } };
}

// Pipe: rotate around the pipe axis in quarter turns. The pipe axis is in front of the body.
function rotateCurve(s, a, C) {
  const n = a.turns ?? 1, ang = parseTurn(a.dir || 'R90') * n, rr = C.pipe.radius + C.body.radius;
  const c = [s.p[0] + s.h[0] * rr, s.p[2] + s.h[1] * rr], dur = Math.abs(n) * C.pipe.quarterTurn;
  const at = τ => { const th = ang * clamp(τ / dur, 0, 1), h = turn(s.h, th); return { p: [c[0] - h[0] * rr, s.p[1], c[1] - h[1] * rr], yaw: yawOf(h), pose: 'climb' }; };
  return { dur, at, end: { p: at(dur).p, h: turn(s.h, ang), speed: 0, vy: 0 } };
}

const standCurve = (s, dur, pose = 'stand') => ({ dur, at: () => ({ p: s.p, yaw: yawOf(s.h), pose }), end: { ...s, speed: 0, vy: 0 } });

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
  DROP: (s, a, C, ctx) => ballistic(s, turn(s.h, parseTurn(a.dir)), s.speed, Math.min(0, s.vy), C.air.gravity, { landY: ctx.landY(a, s), gap: a.gap }),
  WALLRUN: wallrunCurve,
  CORNER: cornerCurve,
  WALLJUMP: (s, a, C, ctx) => ballistic(s, turn(s.h, parseTurn(a.dir || 'B')), C.walljump.out, C.walljump.up, C.air.gravity, { landY: ctx.landY(a, s), gap: a.gap }),
  SCRAMBLE: (s, a, C) => { const g = C.air.gravity, v = C.scramble.up; return riseCurve(s, v, g, a.dur ?? v / g, 'scramble'); },
  MANTLE: (s, a, C, ctx) => mantleCurve(s, a, C, ctx.landY(a, s)),
  SLIDE: slideCurve,
  CHUTE: chuteCurve,
  CLIMB: (s, a, C) => { const v = C.pipe.climbSpeed * Math.sign(a.height), dur = Math.abs(a.height) / C.pipe.climbSpeed;
    return { dur, at: τ => ({ p: add(s.p, [0, v * τ, 0]), yaw: yawOf(s.h), pose: 'climb', phase: v * τ }), end: { p: add(s.p, [0, a.height, 0]), h: s.h, speed: 0, vy: 0 } }; },
  ROTATE: rotateCurve,
  // Pipe release: always straight away from the pipe (03A), then ballistic; TRANSFER ends at a grab after `gap`.
  DISMOUNT: (s, a, C, ctx) => ballistic(s, turn(s.h, parseTurn(a.dir || 'B')), C.pipe.releaseOut, C.pipe.releaseUp, C.air.gravity, { landY: ctx.landY(a, s), gap: a.gap }),
  TRANSFER: (s, a, C, ctx) => ballistic(s, turn(s.h, parseTurn(a.dir || 'B')), C.pipe.releaseOut, C.pipe.releaseUp, C.air.gravity, { gap: a.gap }),
  WAIT: (s, a) => standCurve(s, a.dur ?? 1),
  EQUIP: (s, a) => standCurve(s, a.dur ?? 1.2, 'equip'),
};
VERBS.ZIGZAG = VERBS.WALLJUMP;
