import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, sample } from '../src/timeline.js';
import { camera, fades } from '../src/camera.js';
import { cal, fixture, level } from './load.js';

const levels = () => [fixture('gap-pass'), level('twin'), level('b002'), level('b003'), level('b004'), level('b004alt'), level('b005'), level('b006')];
const snap = (tl, t) => {
  const s = sample(tl, t), c = camera(tl, t);
  return JSON.stringify([s.p, s.v, s.yaw, s.pose, c.pos, c.quat, c.fov, [...fades(tl, t)]]);
};

test('determinism: sample t, then other times, then t again gives the same frame', () => {
  for (const lv of levels()) {
    const tl = compile(lv, cal), ts = [0, 0.37, tl.total / 3, tl.total / 2, tl.total - 0.01, tl.total];
    const first = ts.map(t => snap(tl, t));
    for (let k = 0; k < 40; k++) snap(tl, ((k * 7919) % 1000) / 1000 * tl.total); // scrub forward and back
    assert.deepEqual(ts.map(t => snap(tl, t)), first);
    assert.deepEqual(ts.map(t => snap(compile(lv, cal), t)), first, 'a fresh compile gives the same frames');
  }
});

test('segments join: each segment starts where the last one ended', () => {
  for (const lv of levels()) {
    const tl = compile(lv, cal);
    for (let i = 1; i < tl.segments.length; i++) {
      const a = tl.segments[i - 1].at(tl.segments[i - 1].dur).p, b = tl.segments[i].at(0).p;
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6, `${lv.id} join ${i}`);
    }
  }
});

test('camera has no cuts: it moves less than 0.6 m per 1/60 s', () => {
  for (const lv of levels()) {
    const tl = compile(lv, cal); let prev = camera(tl, 0).pos, worst = 0, at = 0;
    for (let t = 1 / 60; t <= tl.total; t += 1 / 60) {
      const p = camera(tl, t).pos, d = Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
      if (d > worst) { worst = d; at = t; }
      prev = p;
    }
    assert.ok(worst < 0.6, `${lv.id}: camera jumps ${worst.toFixed(2)} m at t=${at.toFixed(2)}`);
  }
});

// level id -> ['rule step', ...] for errors that wait on a director redesign.
// Both come from the 3.8 m mantle reach (809d1ab CLIMB_SCRAMBLE_REACH), sent to the director 2026-12-02.
const KNOWN = { b002: ['scramble 7'], b006: ['breach 15'] };
test('every level passes the checker with no errors except the known ones', async () => {
  const { check } = await import('../src/checker.js');
  for (const id of ['twin', 'b002', 'b003', 'b004', 'b004alt', 'b005', 'b006'])
    assert.deepEqual(check(compile(level(id), cal)).filter(r => r.sev === 'error').map(r => `${r.rule} ${r.seg}`), KNOWN[id] ?? [], id);
});

test('a sled is a pure function of time: it speeds up, holds its speed, brakes to rest, and carries the rider', async () => {
  const { level } = await import('./load.js');
  const tl = compile(level('b005'), cal), [s1, s2] = tl.sleds;
  const q = t => JSON.stringify([s1.pose(t), sample(tl, t).p]);
  const a = q(12.3); q(3); q(25); assert.equal(q(12.3), a);
  const v = t => Math.hypot(...s1.vel(t));
  assert.ok(Math.abs(v(s1.tStart + 6) - 12) < 0.05, 'cruise at 12 m/s');
  const v2 = t => Math.hypot(...s2.vel(t));
  assert.ok(Math.abs(v2(s2.tStart + 6) - 14) < 0.05, 'line 2 at 14 m/s');
  assert.equal(s1.dist(s1.endTime() + 1), s1.L, 'sled 1 stops at the path end');
  assert.ok(v(s1.endTime() - 0.02) < 0.1, 'and brakes to rest');
  // The rider keeps her place on the deck through the ride.
  const ride = tl.segments.filter(s => s.verb === 'RIDE' && s.action.sled === 'S1'), l = t => s1.toLocal(s1.pose(t), sample(tl, t).p);
  const l0 = l(ride[0].t0 + 0.01), l1 = l(ride[2].t0 + ride[2].dur - 0.01);
  assert.ok(Math.hypot(l0[0] - l1[0], l0[1] - l1[1], l0[2] - l1[2]) < 1e-6);
});

test('a mantle after a pipe release scales its exit by the speed on the last grounded frame, not the release speed', () => {
  const tl = compile(level('b002'), cal), i = tl.segments.findIndex((s, k) => s.verb === 'MANTLE' && tl.segments[k - 1].verb === 'DISMOUNT');
  const ground = tl.segments.slice(0, i).filter(s => s.verb === 'RUN').pop().end.speed, m = tl.segments[i];
  assert.ok(Math.abs(m.end.speed - Math.max(tl.C.mantle.exitMin, tl.C.mantle.exitRatio * ground)) < 1e-9, `${m.end.speed} vs ground ${ground}`);
});
