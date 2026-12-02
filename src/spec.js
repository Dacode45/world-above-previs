// Studio spec export: one Markdown page per section, for the director to paste into Horizon Studio.
import { sample, sentenceText } from './timeline.js';
import { topOf } from './geom.js';
import { summary } from './checker.js';

const f = (v, d = 2) => (typeof v === 'number' ? v.toFixed(d) : v);
const P = p => `(${p.map(v => f(v)).join(', ')})`;
const yawDeg = y => ((y * 180 / Math.PI) % 360 + 360) % 360;

// Bounding box of the player's path over [t0, t1], padded: a trigger volume for the Studio.
function pathBox(tl, t0, t1, pad = 1.5) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let t = t0; t <= t1 + 1e-9; t += Math.max(0.05, (t1 - t0) / 40)) {
    const p = sample(tl, Math.min(t, t1)).p;
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i] + (i === 1 ? 1.8 : 0)); }
  }
  return `center ${P(lo.map((v, i) => (v + hi[i]) / 2))}, size ${P(lo.map((v, i) => hi[i] - v + 2 * pad))}`;
}

export function specMarkdown(tl, report) {
  const L = tl.level, C = tl.cal, S = summary(report), out = [];
  const row = cells => out.push(`| ${cells.join(' | ')} |`);
  out.push(`# Studio spec: ${L.title || L.id} (\`${L.id}\`)`, '');
  out.push(`Status: ${L.status || 'draft'}. Units: metres, Y up${L.units ? `. ${L.units}` : ''}. Perfect run: ${f(tl.total)} s.`);
  out.push(`Checker: **${S.errors} errors, ${S.warnings} warnings**. Numbers from \`calibration.json\` (${C.source_commit_note || ''}).`, '');
  out.push('## Traversal sentence', '', '`' + sentenceText(L) + '`', '');

  out.push('## Beats', ''); row(['Beat', 'Name', 'Chapter', 'Starts (s)']); row(['---', '---', '---', '---']);
  for (const b of tl.beats) row([b.id, b.name || '', b.chapter || '', f(b.t)]);

  out.push('', '## Geometry', '', 'Box: centre and full size. Yaw turns about +Y; pitch then tilts the long (local Z) axis down. Shell: open cylinder wall, base centre. Pipe: axis from A to B.', '');
  row(['ID', 'Name', 'Type', 'Position', 'Size / shape', 'Rotation', 'Top Y', 'Tag']); row(Array(8).fill('---'));
  for (const g of tl.geometry) {
    const shape = g.type === 'box' ? P(g.s) : g.type === 'shell' ? `r ${g.r}, h ${g.h}` : `B ${P(g.b)}, r ${g.r}`;
    const pos = g.type === 'pipe' ? `A ${P(g.a)}` : P(g.p);
    row([g.id, g.name || '', g.type, pos, shape, g.yaw || g.pitch ? `yaw ${g.yaw || 0}°, pitch ${g.pitch || 0}°` : '', f(topOf(g)), g.tag || '']);
  }
  if (tl.breaks.length) { out.push('', 'Scripted breaks:'); for (const b of tl.breaks) out.push(`- \`${b.id}\` falls away at t = ${f(b.t)} s (step ${b.seg}).`); }

  if (tl.hazards.length) {
    out.push('', '## Hazards', '', 'Falling box: fires once per life when the body centre enters the trigger volume, waits the delay, then falls freely. Kills on contact. Resets on respawn.', '');
    row(['ID', 'Trigger volume', 'Trigger (s)', 'Delay (s)', 'Falls at (s)', 'Gravity (m/s²)', 'Breaks through', 'Respawn', 'Clearance (checker)', 'Notes']); row(Array(10).fill('---'));
    for (const h of tl.hazards) {
      const trig = tl.geometry.find(g => g.id === h.trigger), clear = report.find(r => r.rule === 'hazard' && r.sev === 'info' && r.geo === h.id);
      row([h.id, `\`${h.trigger}\` ${P(trig.p)}, size ${P(trig.s)}`, f(h.tTrig), f(h.delay), f(h.tFall), f(h.g), (h.through || []).join(', '), h.respawn || '',
        clear ? clear.msg.replace(/^.*Clearance: /, '') : '', h.note || '']);
    }
  }
  if (tl.collapses.length) {
    out.push('', '## Collapses', '', 'Floor panel: fires once when the body centre enters trigger volume B, waits the delay, then drops and swings into the chute pose. It does not kill. Trigger A starts the warning line, which the drop cuts.', '');
    row(['Panel', 'Trigger B (volume)', 'B fires (s)', 'Drop (s)', 'Swing (s)', 'Chute pose', 'Trigger A', 'A fires (s)', 'Notes']); row(Array(9).fill('---'));
    for (const c of tl.collapses) {
      const tb = tl.geometry.find(g => g.id === c.trigger), ta = c.warn && tl.geometry.find(g => g.id === c.warn.trigger), to = c.toGeo;
      row([`\`${c.id}\``, `\`${c.trigger}\` ${P(tb.p)}, size ${P(tb.s)}`, f(c.tTrig), f(c.tDrop), f(c.tilt), `\`${to.id}\` ${P(to.p)}, pitch ${to.pitch || 0}°`, ta ? `\`${ta.id}\` ${P(ta.p)}, size ${P(ta.s)}` : '', c.tWarn != null ? f(c.tWarn) : '', c.note || '']);
    }
  }
  if (tl.sleds?.length) {
    out.push('', '## Sleds (moving platforms)', '', 'Kinematic platform on a path: it starts when the player reaches the deck-centre trigger, speeds up at `accel` to `speed`, and holds it. "Stop" brakes at `decel` to rest at the path end; otherwise it jams there. The player rides the deck with full control and keeps its speed in a jump. The path is the deck-top centre; the parts move rigidly with it and pitch with the path. Triggers A and B fire when the sled reaches the given path distance, not the player.', '');
    row(['Sled', 'Parts', 'Speed (m/s)', 'Accel / brake (m/s²)', 'Starts (s)', 'Ends (s)', 'Path length (m)', 'Trigger A (m, s)', 'Trigger B: cut (m, s)', 'Glow strips', 'Notes']); row(Array(11).fill('---'));
    for (const sl of tl.sleds) row([sl.id, sl.parts.map(g => '`' + g.id + '`').join(', '), f(sl.speed, 1), `${f(sl.accel, 1)} / ${sl.stop ? f(sl.decel ?? sl.accel, 1) : 'jams'}`, f(sl.tStart), f(sl.endTime()), f(sl.L),
      sl.cut ? `${sl.cut.warnAt} m, ${f(sl.tWarn)}` : '', sl.cut ? `${sl.cut.at} m, ${f(sl.tCut)}; deck drops ${sl.cut.drop} m` : '', (sl.glow || []).join(', '), sl.note || '']);
    for (const sl of tl.sleds) {
      out.push('', `Path of ${sl.id} (deck-top centre):`, '');
      row(['Point', 'Position', 'Path distance (m)', 'Slope after (°)']); row(Array(4).fill('---'));
      sl.path.forEach((p, i) => row([i, P(p), f(i ? sl.segs[i - 1].d0 + sl.segs[i - 1].len : 0), i < sl.segs.length ? f(sl.segs[i].pitch, 1) : 'end']));
      for (const g of sl.gantries || []) out.push('', `Gantry \`${g.id}\` with the blinking light \`${g.lamp}\` (2 Hz): a standing rider is knocked off the back; a crouch clears it.`);
    }
  }
  const rules = report.filter(r => r.sev === 'info' && ['collapse', 'fall', 'hold', 'breach', 'sled'].includes(r.rule));
  if (rules.length) { out.push('', 'Fairness checks (from the design):'); for (const r of rules) out.push(`- ${r.rule}: ${r.msg}`); }
  if (L.sightlines?.length) { out.push('', 'Sightlines (the camera must show these):'); for (const v of L.sightlines) out.push(`- ${v.id} at ${P(v.p)}, from the start of step ${v.step}.`); }

  out.push('', '## Route (the perfect run)', '');
  row(['#', 'Beat', 'Verb', 'Dir', 'Start (s)', 'Time (s)', 'From', 'To', 'Speed in → out (m/s)', 'Notes']); row(Array(10).fill('---'));
  for (const s of tl.segments) {
    const a = s.action, notes = [a.wall && `wall ${a.wall}`, a.wallId && `on ${a.wallId}`, a.land != null && `land ${a.land}`, a.ledge && `ledge ${a.ledge}`, a.gap != null && `gap ${a.gap} m`, a.pipe && `pipe ${a.pipe}`,
      s.info.distance && `${f(s.info.distance)} m, drop ${f(s.info.drop)} m`, s.info.height != null && `mantle ${f(s.info.height)} m${s.info.mantle ? ` (${s.info.mantle})` : ""}`].filter(Boolean).join('; ');
    row([s.i, s.beat || '', s.verb, a.dir || 'F', f(s.t0), f(s.dur), P(s.start.p), P(s.end.p), `${f(s.start.speed, 1)} → ${f(s.end.speed, 1)}`, notes]);
  }

  out.push('', '## Mechanics used (from calibration.json)', '');
  const used = new Set(tl.segments.map(s => s.verb)); if (tl.hazards.length) used.add('HAZARD'); if (tl.collapses.length || L.falls || tl.sleds?.length) used.add('FALLS');
  const groups = { run: ['RUN', 'SPRINT', 'WALK', 'PIPE'], air: ['JUMP', 'DROP', 'WALLJUMP', 'ZIGZAG', 'CORNER', 'DISMOUNT', 'TRANSFER'], wallrun: ['WALLRUN'], walljump: ['WALLJUMP', 'ZIGZAG'],
    scramble: ['SCRAMBLE'], mantle: ['MANTLE'], slide: ['SLIDE'], chute: ['CHUTE'], land: ['RECOVER'], hazard: ['HAZARD'], rules: ['FALLS'], body: ['RIDE'], pipe: ['CATCH', 'CLIMB', 'ROTATE', 'DISMOUNT', 'TRANSFER'] };
  row(['Value', 'Number', 'Status', 'Source']); row(['---', '---', '---', '---']);
  for (const [grp, verbs] of Object.entries(groups)) if (verbs.some(v => used.has(v)))
    for (const [k, v] of Object.entries(C[grp])) if (!k.startsWith('expect')) row([`${grp}.${k}`, `${v.value} ${v.unit}`, v.status, v.src]);

  out.push('', '## Checkpoints', ''); row(['ID', 'Beat', 'Position', 'Facing yaw (°)', 'Time (s)']); row(Array(5).fill('---'));
  for (const c of tl.checkpoints) row([c.id, c.beat || '', P(c.p), f(yawDeg(sample(tl, c.t).yaw), 0), f(c.t)]);

  out.push('', '## Camera regions', '', 'Trigger volume = the player path during the region, padded 1.5 m.', '');
  row(['From (s)', 'To (s)', 'Rig', 'Settings', 'Trigger volume']); row(Array(5).fill('---'));
  tl.cams.forEach((c, k) => {
    const t1 = k + 1 < tl.cams.length ? tl.cams[k + 1].t : tl.total, { t, seg, rig, ...rest } = c;
    row([f(t), f(t1), rig, Object.keys(rest).length ? '`' + JSON.stringify(rest) + '`' : 'defaults (arm 5 m, pitch 15°, FOV 60°)', pathBox(tl, t, t1)]);
  });

  out.push('', '## Dialogue triggers', '', `Lines: ${L.dialogueStatus || 'see the director'}.`, '');
  row(['Time (s)', 'Beat', 'Player position', 'Line', 'Trigger volume']); row(Array(5).fill('---'));
  for (const d of tl.dialogue) row([f(d.t), d.beat || '', P(sample(tl, d.t).p), d.text, pathBox(tl, d.t, d.t + 0.3, 2)]);
  if (tl.dialogue.length) out.push('', 'Lines never replay on respawn. One blip per speaker.');

  out.push('', '## Checker findings', '');
  if (!report.length) out.push('None.');
  else { row(['Severity', 'Rule', 'Beat', 'Step', 'Verb', 'Time (s)', 'Geometry', 'Finding']); row(Array(8).fill('---'));
    for (const r of report) row([r.sev, r.rule, r.beat || '', r.seg, r.verb, f(r.t), r.geo || '', r.msg]); }
  return out.join('\n') + '\n';
}
