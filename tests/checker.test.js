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
