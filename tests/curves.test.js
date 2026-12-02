import test from 'node:test';
import assert from 'node:assert/strict';
import { VERBS, numbers } from '../src/curves.js';
import { cal } from './load.js';

const C = numbers(cal), V = k => cal.wallrun[k].value;
const st = v => ({ p: [0, 0, 0], h: [0, 1], speed: v, vy: 0 });
const ctx = { landY: (a, s) => (typeof a.land === 'number' ? a.land : s.p[1]) };
const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, `${what}: got ${got.toFixed(3)}, want ${want} ± ${tol}`);

test('wallrun: full 2.2 s run drops ~6.44 m (P02) and exits at 45% speed', () => {
  const [T, , drop] = V('expect_P02'), w = VERBS.WALLRUN(st(10), {}, C);
  near(w.dur, T, 1e-9, 'duration'); near(w.info.drop, drop, 0.1, 'drop'); near(w.info.exitSpeed, 4.5, 0.05, 'exit speed');
  near(-w.end.vy, 6.0, 1e-6, 'exit fall speed');
});
test('wallrun: 03B turbine run, 9.6 m/s for 2.07 s, ~15.56 m and ~5.63 m drop (within 5%)', () => {
  const [v0, T, dist, drop] = V('expect_03B'), w = VERBS.WALLRUN(st(v0), { dur: T }, C);
  near(w.info.distance, dist, dist * 0.05, 'distance'); near(w.info.drop, drop, drop * 0.05, 'drop');
});
test('wallrun: P02 13.95 m was before decay; with decay ~14 m needs ~8 m/s entry', () => {
  const w = VERBS.WALLRUN(st(8.05), {}, C); near(w.info.distance, V('expect_P02')[1], 0.3, 'distance');
});
test('jump: 0.91 m apex, 1.02 s air, 03B distances', () => {
  for (const [v, d] of [[3.3, 3.36], [5.4, 5.49], [9.6, 9.73]]) {
    const j = VERBS.JUMP(st(v), {}, C, ctx);
    near(j.dur, 1.02, 1e-9, 'airtime'); near(j.end.p[2], d, 0.1, `distance at ${v}`); near(j.at(j.dur / 2).p[1], 0.91, 0.01, 'apex');
  }
});
test('jump: an unreachable height is flagged', () => {
  assert.ok(VERBS.JUMP(st(9), { land: 2 }, C, ctx).info.unreachable);
});
test('run: 0 to 90% top speed in 0.45 s', () => near(VERBS.RUN(st(0), { dur: 0.45 }, C).end.speed, 0.9 * C.run.topSpeed, 0.01, 'speed'));
test('slide: 9.5 m/s entry ends at 3.8 m/s after ~1.72 s and ~11 m', () => {
  const s = VERBS.SLIDE(st(9.5), {}, C); near(s.dur, 1.72, 0.03, 'time'); near(s.end.p[2], 11.0, 0.5, 'distance'); near(s.end.speed, 3.8, 1e-6, 'exit');
});
test('scramble: peak ~+2.75 m (P02 measured +2.9..3.35 with some entry speed)', () => near(VERBS.SCRAMBLE(st(0), {}, C).end.p[1], 2.75, 0.05, 'peak'));
test('mantle (036g): high 1.21 s with a 0.06 m catch dip, chest 0.70 s, waist vault 0.35 s', () => {
  const run = st(10), M = C.mantle;
  const hi = VERBS.MANTLE(run, { land: 2.3 }, C, ctx);         // scramble rise 0.6 m -> 0.315 s
  near(hi.dur, 1.215, 0.02, 'high total (T-33 measured 1.207-1.217)'); assert.equal(hi.info.mantle, 'high');
  near(hi.end.p[1], 2.3, 1e-9, 'top'); near(hi.end.p[2], M.overDist, 1e-9, 'over'); near(hi.end.speed, 7, 1e-9, 'exit 0.7 x 10');
  const tc = hi.dur - M.highStep - M.highPull - M.highCatch / 2;  // middle of the catch
  near(hi.at(tc).p[1], 0.6 - 0.06, 1e-9, 'catch dip');
  assert.equal(hi.at(0.1).pose, 'scramble');
  const ch = VERBS.MANTLE(run, { land: 1.3 }, C, ctx);
  near(ch.dur, 0.70, 1e-9, 'chest total'); assert.equal(ch.info.mantle, 'chest');
  const wa = VERBS.MANTLE(run, { land: 0.8 }, C, ctx);
  near(wa.dur, 0.35, 1e-9, 'vault'); near(wa.end.speed, 8.5, 1e-9, 'vault exit 0.85 x 10');
  near(VERBS.MANTLE(st(0), { land: 2.3 }, C, ctx).end.speed, M.exitMin, 1e-9, 'standing start exit');
  for (const m of [hi, ch, wa]) for (let t = 0; t < m.dur; t += 0.01)   // no jump between phases
    assert.ok(Math.hypot(...m.at(t + 0.01).p.map((v, i) => v - m.at(t).p[i])) < 0.15, `jump at ${t}`);
});
test('pipe transfer: 5.5 m covered with ~-0.55 m height change (03A)', () => {
  const t = VERBS.TRANSFER(st(0), { gap: 5.5 }, C, ctx); near(t.end.p[1], -0.55, 0.05, 'height'); near(-t.end.p[2], 5.5, 1e-9, 'gap');
});
test('chute: speed capped at 16.7 m/s, ends at the stated drop', () => {
  const c = VERBS.CHUTE(st(9.75), { len: 71.3, drop: 15.5 }, C); assert.ok(c.end.speed <= 16.7);
  near(c.end.p[1], -15.5, 1e-6, 'drop');
});
test('pipe rotate: a quarter turn keeps the distance to the pipe axis', () => {
  const r = VERBS.ROTATE(st(0), { dir: 'R90' }, C), rr = C.pipe.radius + C.body.radius;
  near(Math.hypot(r.end.p[0], r.end.p[2] - rr), rr, 1e-9, 'radius'); near(r.dur, 0.22, 1e-9, 'time');
});
test('every curve starts at the entry point and ends at its end state', () => {
  for (const [verb, a] of [['RUN', { dist: 5 }], ['WALLRUN', {}], ['JUMP', {}], ['SLIDE', {}], ['CHUTE', { len: 10, drop: 2 }], ['CORNER', { dir: 'R90' }], ['CLIMB', { height: 3 }], ['WALLJUMP', { gap: 4 }]]) {
    const c = VERBS[verb](st(8), a, C, ctx), p0 = c.at(0).p, p1 = c.at(c.dur).p;
    assert.ok(Math.hypot(...p0) < 1e-9, `${verb} start`);
    assert.ok(Math.hypot(p1[0] - c.end.p[0], p1[1] - c.end.p[1], p1[2] - c.end.p[2]) < 1e-9, `${verb} end`);
  }
});
