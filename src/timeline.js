// Compile a traversal sentence into a chain of curves joined at contact points, and sample it.
// sample(tl, t) is a pure function of t: same t, same result, in any seek order.
import { VERBS, numbers } from './curves.js';
import { topOf, byId, sdist } from './geom.js';
import { deg, headingOf, angleLerp, smooth, clamp, sub, scale } from './math.js';

const YAW_BLEND = 0.2; // s, pose turn between segments

export function compile(level, cal) {
  const C = numbers(cal), geometry = level.geometry || [];
  const st = level.start || {};
  let s = { p: st.p || [0, 0, 0], h: headingOf((st.yaw || 0) * deg), speed: st.speed || 0, vy: 0 };
  const ctx = {
    landY(a, s) {
      if (typeof a.land === 'number') return a.land;
      if (typeof a.land === 'string') { const g = byId(geometry, a.land); if (!g) throw new Error(`land: no geometry "${a.land}"`); return topOf(g); }
      if (typeof a.ledge === 'string') return topOf(byId(geometry, a.ledge));
      return s.p[1];
    },
  };
  const segments = [], cams = [], dialogue = [], checkpoints = [], beats = [], breaks = [];
  let t = 0, beat = null;
  level.sentence.forEach((a, i) => {
    const fn = VERBS[a.verb];
    if (!fn) throw new Error(`step ${i}: unknown verb "${a.verb}"`);
    if (a.beat && a.beat !== beat) { beat = a.beat; beats.push({ id: beat, t, ...(level.beats || []).find(b => b.id === beat) }); }
    const c = fn(s, a, C, ctx);
    const seg = { i, verb: a.verb, beat, action: a, t0: t, dur: Math.max(c.dur, 1e-3), at: c.at, start: s, end: c.end, air: !!c.air, info: c.info || {} };
    segments.push(seg);
    if (a.cam) cams.push({ t, seg: i, ...(typeof a.cam === 'string' ? { rig: a.cam } : a.cam) });
    if (a.say) for (const line of [].concat(a.say)) { const l = typeof line === 'string' ? { text: line } : line; dialogue.push({ t: t + (l.delay || 0), dur: l.dur ?? 3.5, text: l.text, seg: i, beat }); }
    if (a.breaks) breaks.push({ id: a.breaks, t, seg: i });
    if (a.checkpoint) checkpoints.push({ id: a.checkpoint, t, seg: i, p: s.p, beat });
    t += seg.dur; s = c.end;
  });
  if (!cams.length || cams[0].t > 0) cams.unshift({ t: 0, seg: 0, rig: 'follow' });
  // Geometry that still stands at time t (a "breaks" step removes its floor from that moment).
  const after = breaks.map((b, k) => geometry.filter(g => !breaks.slice(0, k + 1).some(x => x.id === g.id)));
  const geomAt = tt => { let k = -1; breaks.forEach((b, j) => { if (b.t <= tt) k = j; }); return k < 0 ? geometry : after[k]; };
  const tl = { level, C, cal, geometry, geomAt, segments, cams, dialogue, checkpoints, beats, breaks, total: t };
  tl.hazards = (level.hazards || []).map(h => hazard(tl, h));
  cams.sort((a, b) => a.t - b.t); dialogue.sort((a, b) => a.t - b.t);
  return tl;
}

// A falling hazard: fires once when the body centre first enters the trigger volume, waits `delay`, then falls freely.
// drop(t) is how far it has fallen at time t. Its camera tilt and its line are added to the timeline here.
function hazard(tl, h) {
  const C = tl.C, trig = byId(tl.geometry, h.trigger), geo = byId(tl.geometry, h.id);
  if (!trig || !geo) throw new Error(`hazard ${h.id}: no geometry "${trig ? h.id : h.trigger}"`);
  const inside = t => sdist(trig, sample(tl, t).p.map((v, i) => v + (i === 1 ? C.body.height / 2 : 0))) <= 0;
  let a = 0; while (a <= tl.total && !inside(a)) a += 1 / 120;
  if (a > tl.total) throw new Error(`hazard ${h.id}: the run never enters trigger "${h.trigger}"`);
  let lo = Math.max(0, a - 1 / 120), hi = a;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (inside(m)) hi = m; else lo = m; }
  const tTrig = hi, delay = h.delay ?? C.hazard.delay, g = h.gravity ?? C.hazard.gravity, tFall = tTrig + delay;
  const seg = segmentAt(tl, tTrig);
  if (h.cam) { // tilt the active rig for `hold` s, then release back to it
    const k = tl.cams.reduce((k, c, i) => (c.t <= tTrig ? i : k), 0), base = tl.cams[k], tEnd = tTrig + (h.cam.hold ?? 0.4);
    tl.cams.push({ ...base, t: tTrig, seg: seg.i, tilt: h.cam.tilt, blend: h.cam.blend ?? 0.15, hazard: h.id });
    // Release back to the same rig, unless the next authored camera starts first and takes over.
    if (!tl.cams.some(c => c.t > tTrig && c.t <= tEnd)) tl.cams.push({ ...base, t: tEnd, seg: seg.i, blend: h.cam.release ?? 0.3 });
  }
  if (h.say) for (const l of [].concat(h.say)) tl.dialogue.push({ t: tTrig + (l.delay || 0), dur: l.dur ?? 3.5, text: l.text, seg: seg.i, beat: seg.beat });
  return { ...h, geo, tTrig, tFall, delay, g, seg: seg.i, beat: seg.beat, drop: t => (t < tFall ? 0 : g * (t - tFall) ** 2 / 2) };
}

export function segmentAt(tl, t) {
  const S = tl.segments; let lo = 0, hi = S.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m].t0 <= t) lo = m; else hi = m - 1; }
  return S[lo];
}

export function sample(tl, t) {
  t = clamp(t, 0, tl.total);
  const seg = segmentAt(tl, t), tau = clamp(t - seg.t0, 0, seg.dur), r = seg.at(tau);
  let yaw = r.yaw;
  if (seg.i > 0 && tau < YAW_BLEND) yaw = angleLerp(tl.segments[seg.i - 1].at(tl.segments[seg.i - 1].dur).yaw, r.yaw, smooth(tau / YAW_BLEND));
  // Velocity: central difference inside the segment (the curve is closed form, so this is pure too).
  const e = 1e-3, a = seg.at(clamp(tau - e, 0, seg.dur)).p, b = seg.at(clamp(tau + e, 0, seg.dur)).p;
  const dt = clamp(tau + e, 0, seg.dur) - clamp(tau - e, 0, seg.dur);
  return { t, p: r.p, v: dt > 0 ? scale(sub(b, a), 1 / dt) : [0, 0, 0], yaw, pose: r.pose, lean: r.lean || 0, phase: r.phase ?? 0, seg, tau };
}

// Human-readable sentence, grammar of CODEX_HANDOFF section 4.
export function sentenceText(level) {
  return level.sentence.map(a => {
    const v = a.verb[0] + a.verb.slice(1).toLowerCase(), parts = [v, a.dir || 'F'];
    if (a.wall) parts.push(`[wall:${a.wall}]`);
    if (a.cam) parts.push(`[cam:${typeof a.cam === 'string' ? a.cam : a.cam.rig}]`);
    return parts.join(' ');
  }).join(' → ');
}
