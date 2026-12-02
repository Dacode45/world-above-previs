import test from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../src/timeline.js';
import { check, summary } from '../src/checker.js';
import { cal, fixture, level } from './load.js';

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
    geometry: [{ id: 'F', type: 'box', p: [0, -0.5, 0], s: [4, 1, 4] }, { id: 'L', type: 'box', p: [0, 2.25, 1.85], s: [4, 4.5, 1] }],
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
  assert.ok(!check(compile(lv(7), cal)).some(x => x.rule === 'scramble'));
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

// Floor-taking rules (designs B005/B006): break the passing levels on purpose and expect the named error.
const errs = (lv, rule) => check(compile(lv, cal)).filter(x => x.sev === 'error' && x.rule === rule);
const edit = (id, fn) => { const lv = structuredClone(id === 'b005-draft1' ? fixture(id) : level(id)); fn(lv); return lv; };
const geo = (lv, id) => lv.geometry.find(g => g.id === id);

test('collapse: solid floor near trigger B and a late warning both fail', () => {
  assert.deepEqual(errs(fixture('b005-draft1'), 'collapse'), []);
  const near = edit('b005-draft1', lv => { geo(lv, 'B5_F4').s[2] += 7; geo(lv, 'B5_F4').p[2] += 3.5; }); // floor reaches past the panel's back edge
  assert.ok(errs(near, 'collapse').some(e => e.msg.includes('solid floor B5_F4')), 'floor within 5 m');
  const late = edit('b005-draft1', lv => { geo(lv, 'T_A').p[2] += 6; });
  assert.ok(errs(late, 'collapse').some(e => e.msg.includes('warning trigger')), 'trigger A too late');
});
test('collapse: a short panel lets a back-jump escape onto solid floor', () => {
  const lv = edit('b005-draft1', lv => { geo(lv, 'T_B').p[2] -= 6; });  // trigger B 3.5 m from the back edge
  assert.ok(errs(lv, 'collapse').some(e => e.msg.startsWith('escapes the collapse')));
});
test('fall: with the drop-shaft walls gone and the pile 6 m shorter, the 14 m/s chute exit overshoots the pile', () => {
  assert.deepEqual(errs(level('b006'), 'fall'), []);
  const lv = edit('b006', lv => { lv.geometry = lv.geometry.filter(g => !g.id.startsWith('B6_shaft')); geo(lv, 'B6_pile').s[2] -= 6; geo(lv, 'B6_pile').p[2] -= 3; });
  assert.ok(errs(lv, 'fall').length > 0);
});
test('breach, hold and slick: a tall crate, a long hold and a slick wall-run each fail', () => {
  const tall = edit('b006', lv => { lv.geometry.push({ id: 'crate', type: 'box', p: [27, -9.302, 194.839], s: [1, 3, 1] }, { id: 'crate2', type: 'box', p: [27, -7.802, 196.239], s: [1, 6, 1] }); });
  assert.ok(errs(tall, 'breach').length === 1, 'crates chain up to the breach');
  const hold = edit('b006', lv => { lv.sentence.find(a => a.hold).dur += 1; });
  assert.ok(errs(hold, 'hold').length === 1);
  const slick = edit('b005', lv => { geo(lv, 'W_screen').tag = 'slick'; });
  assert.ok(errs(slick, 'slick').some(e => e.geo === 'W_screen'));
});

// Sled rules (design B005 draft 2): the passing level, then one break per rule.
test('sled: b005 passes every sled rule', () => {
  assert.deepEqual(errs(level('b005'), 'sled'), []);
});
test('sled: no lip, a low gantry, no crouch, a late trigger A, a hard start and no parapets each fail', () => {
  const lip = edit('b005', lv => { lv.geometry = lv.geometry.filter(g => g.id !== 'S1_lipL'); lv.sleds[0].parts = lv.sleds[0].parts.filter(id => id !== 'S1_lipL'); });
  assert.ok(errs(lip, 'sled').some(e => e.msg.includes('slow drift L')), 'drift off the side');
  const low = edit('b005', lv => { geo(lv, 'S1_gantry').p[1] -= 0.4; });
  assert.ok(errs(low, 'sled').some(e => e.msg.includes('crouching rider')), 'crouch does not clear');
  const stand = edit('b005', lv => { delete lv.sentence.find(a => a.pose === 'crouch').pose; });
  assert.ok(errs(stand, 'sled').some(e => e.msg.includes('not crouched')), 'no crouch');
  const late = edit('b005', lv => { lv.sleds[1].cut.warnAt = 50; });
  assert.ok(errs(late, 'sled').some(e => e.msg.startsWith('trigger A')), 'trigger A too late');
  const hard = edit('b005', lv => { lv.sleds[0].accel = 8; });
  assert.ok(errs(hard, 'sled').some(e => e.msg.includes('misses the deck')), 'a jump during a hard start misses the deck');
  const open = edit('b005', lv => { lv.geometry = lv.geometry.filter(g => !g.id.startsWith('B5_par')); });
  assert.ok(errs(open, 'sled').some(e => e.msg.startsWith('escapes the power cut')), 'a side jump escapes onto the roof');
});
test('a pipe climb stops topGap under the pipe top, and a pipe has no mantle exit', () => {
  const lv = h => ({
    id: 'x', start: { p: [0, 0, 0] },
    geometry: [{ id: 'F', type: 'box', p: [0, -0.5, 0], s: [4, 1, 4] }, { id: 'P', type: 'pipe', a: [0, 0, 0.7], b: [0, 6, 0.7], r: 0.35 }],
    sentence: [{ beat: 'T', verb: 'CLIMB', height: h, pipe: 'P' }, { verb: 'DISMOUNT', land: 'F' }],
  });
  const climb = r => r.filter(x => x.rule === 'climb');
  assert.deepEqual(climb(check(compile(lv(5 - cal.pipe.topGap.value), cal))), []);
  assert.ok(climb(check(compile(lv(7), cal))).some(x => x.geo === 'P' && x.msg.includes('stops them')));
  const m = lv(3); m.sentence[1] = { verb: 'MANTLE', ledge: 'F' };
  assert.ok(climb(check(compile(m, cal))).some(x => x.msg.includes('no pipe-top mantle')));
});
test('CATCH swings the body to the far side at hangRadius, facing the pipe; CLIMB "stop" ends topGap under the top', () => {
  const lv = {
    id: 'x', start: { p: [0, 0, 0], yaw: 90 },
    geometry: [{ id: 'F', type: 'box', p: [0, -0.5, 0], s: [4, 1, 4] }, { id: 'P', type: 'pipe', a: [1.2, 0, 0], b: [1.2, 6, 0], r: 0.35 }],
    sentence: [{ beat: 'T', verb: 'CATCH', pipe: 'P' }, { verb: 'CLIMB', height: 'stop', pipe: 'P' }],
  };
  const tl = compile(lv, cal), [c, k] = tl.segments, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
  assert.ok(c.start.h[0] > 0.99, 'starts heading +X');
  near(c.end.p[0], 1.2 + cal.pipe.hangRadius.value); near(c.end.p[2], 0); near(c.end.h[0], -1);
  near(c.dur, cal.pipe.catchTime.value);
  near(k.end.p[1], 6 - cal.pipe.topGap.value);
  assert.deepEqual(check(tl).filter(x => x.rule === 'climb'), []);
});
test('a 30 deg top counts as reached at its low end only: the player slides off it', () => {
  const lv = { id: 'x', start: { p: [0, 0, 0] }, breach: { rim: 20, from: 'F' },
    geometry: [{ id: 'F', type: 'box', p: [0, -0.5, 0], s: [4, 1, 4] }, { id: 'R', type: 'box', p: [0, 1.4, 4.7], s: [4, 0.2, 6], pitch: 30 }],
    sentence: [{ beat: 'T', verb: 'RUN', dist: 1 }] };
  const b = check(compile(lv, cal)).find(x => x.rule === 'breach');
  assert.ok(b && b.msg.includes('Reachable: F, R') && +b.msg.match(/at y (-?[\d.]+)/)[1] < 0.5, JSON.stringify(b));
});
test('from a grounded run, a mantle above chest height (1.6 m) fails; 1.2 m passes (036i)', () => {
  const lv = h => ({ id: 'x', start: { p: [0, 0, 0] },
    geometry: [{ id: 'F', type: 'box', p: [0, -0.5, 0], s: [4, 1, 4] }, { id: 'L', type: 'box', p: [0, h / 2, 1.85], s: [4, h, 1] }],
    sentence: [{ beat: 'T', verb: 'RUN', dist: 1 }, { verb: 'MANTLE', ledge: 'L' }] });
  const grounded = h => check(compile(lv(h), cal)).some(x => x.rule === 'mantle' && x.msg.includes('grounded run'));
  assert.ok(grounded(2.0)); assert.ok(!grounded(1.2));
});
