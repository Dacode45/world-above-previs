// Compile a traversal sentence into a chain of curves joined at contact points, and sample it.
// sample(tl, t) is a pure function of t: same t, same result, in any seek order.
import { VERBS, numbers } from './curves.js';
import { topOf, byId } from './geom.js';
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
  return { level, C, cal, geometry, geomAt, segments, cams, dialogue, checkpoints, beats, breaks, total: t };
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
