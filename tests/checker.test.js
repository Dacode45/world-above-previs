import test from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../src/timeline.js';
import { check, summary } from '../src/checker.js';
import { cal, fixture } from './load.js';

test('a 5.2 m gap at a run passes', () => {
  const r = check(compile(fixture('gap-pass'), cal));
  assert.deepEqual(r.filter(x => x.sev === 'error'), []);
});
test('a 9.5 m gap fails with a reach error naming the section, beat, segment, time and geometry', () => {
  const r = check(compile(fixture('gap-fail'), cal)), e = r.find(x => x.rule === 'reach' && x.sev === 'error');
  assert.ok(e, JSON.stringify(r));
  assert.equal(e.section, 'gap-fail'); assert.equal(e.beat, 'T1'); assert.equal(e.seg, 1); assert.equal(e.geo, 'B'); assert.equal(typeof e.t, 'number');
  assert.ok(summary(r).errors >= 1);
});
test('a mantle above 2.3 m fails, and a wallrun with no wall fails', () => {
  const lv = {
    id: 'x', start: { p: [0, 0, 0] },
    geometry: [{ id: 'F', type: 'box', p: [0, -0.5, 0], s: [4, 1, 4] }, { id: 'L', type: 'box', p: [0, 1.5, 1.85], s: [4, 3, 1] }],
    sentence: [{ beat: 'T', verb: 'RUN', dist: 1 }, { verb: 'MANTLE', ledge: 'L' }, { verb: 'WALLRUN', wall: 'R', dur: 1 }],
  };
  const r = check(compile(lv, cal));
  assert.ok(r.some(x => x.rule === 'mantle' && x.sev === 'error' && x.geo === 'L' && x.msg.includes('above the feet')), JSON.stringify(r));
  assert.ok(r.some(x => x.rule === 'wallrun' && x.msg.includes('no wall')));
});
test('a scramble wall that is not mantled must sit more than 2.3 m over the scramble peak', () => {
  const lv = h => ({
    id: 'x', start: { p: [0, 0, 0] },
    geometry: [{ id: 'F', type: 'box', p: [0, -0.5, 0], s: [4, 1, 6] }, { id: 'W', type: 'box', p: [0, h / 2, 1.5], s: [4, h, 0.6] }],
    sentence: [{ beat: 'T', verb: 'RUN', dist: 0.8 }, { verb: 'SCRAMBLE', wallId: 'W', allow: ['W'] }],
  });
  assert.ok(check(compile(lv(3.4), cal)).some(x => x.rule === 'scramble' && x.sev === 'error' && x.geo === 'W'));
  assert.ok(!check(compile(lv(5.5), cal)).some(x => x.rule === 'scramble'));
});
test('a wall corner keeps the wallrun clock running across faces', () => {
  const lv = d2 => ({ id: 'x', start: { p: [0, 0, 0], speed: 9 }, geometry: [],
    sentence: [{ beat: 'T', verb: 'WALLRUN', wall: 'L', dist: 6 }, { verb: 'CORNER', dir: 'L90', wall: 'L' }, { verb: 'WALLRUN', wall: 'L', dist: d2 }] });
  const tl = compile(lv(2.5), cal), [a, b, c] = tl.segments;
  assert.ok(Math.abs(b.info.clock - (a.dur + b.dur)) < 1e-9 && Math.abs(c.info.clock - (a.dur + b.dur + c.dur)) < 1e-9);
  assert.ok(c.info.exitSpeed < a.info.exitSpeed);
  assert.ok(Math.abs(c.end.h[0] - 1) < 1e-9, 'L90 from +z heads +x');
  assert.ok(check(compile(lv(20), cal)).some(x => x.rule === 'wallrun' && x.msg.includes('clock')));
});
test('a falling hazard: hits a player under it, clears one far away, and must fall through the floor', () => {
  const lv = (x, through) => ({ id: 'x', start: { p: [0, 0, 0] },
    geometry: [{ id: 'F', type: 'box', p: [0, -0.5, 0], s: [30, 1, 30] },
      { id: 'T', type: 'box', p: [0, 0.9, 0], s: [2, 2, 2], tag: 'trigger' },
      { id: 'P', type: 'box', p: [x, 6, 0], s: [2, 0.3, 2], tag: 'hazard' }],
    hazards: [{ id: 'P', trigger: 'T', through }], sentence: [{ beat: 'T', verb: 'WAIT', dur: 3 }] });
  const hit = check(compile(lv(0, []), cal)), far = check(compile(lv(10, ['F']), cal));
  assert.ok(hit.some(r => r.rule === 'hazard' && r.sev === 'error' && r.msg.includes('perfect run')), JSON.stringify(hit));
  assert.ok(hit.some(r => r.rule === 'hazard' && r.sev === 'error' && r.msg.includes('slower')));
  assert.ok(hit.some(r => r.rule === 'hazard' && r.geo === 'F' && r.msg.includes('would hit F')));
  assert.deepEqual(far.filter(r => r.sev !== 'info'), []);
  assert.ok(far.some(r => r.sev === 'info' && r.msg.includes('Clearance')));
  const tl = compile(lv(0, []), cal), h = tl.hazards[0];
  assert.equal(h.drop(h.tFall), 0); assert.ok(Math.abs(h.drop(h.tFall + 1) - cal.hazard.gravity.value / 2) < 1e-9);
});
test('a pipe transfer over 70% of the measured 5.34 m fails; 3.0 m passes', () => {
  const lv = gap => ({ id: 'x', start: { p: [0, 0, 0] }, geometry: [],
    sentence: [{ beat: 'T', verb: 'ROTATE', dir: 'R90' }, { verb: 'TRANSFER', gap }] });
  assert.ok(check(compile(lv(4.0), cal)).some(r => r.rule === 'reach' && r.sev === 'error' && r.msg.includes('transfer')));
  assert.ok(!check(compile(lv(3.0), cal)).some(r => r.rule === 'reach'));
});
