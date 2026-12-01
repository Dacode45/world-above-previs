// iPad UI: loads a level, compiles it, checks it, and draws frame(t). The clock only picks t; every frame is a pure function of t.
// URL: index.html#<section>[&t=<seconds>]
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { compile } from './timeline.js';
import { check, summary } from './checker.js';
import { specMarkdown } from './spec.js';
import { createView } from './render.js';

const $ = id => document.getElementById(id), FRAME = 1 / 30, SPEEDS = [0.25, 0.5, 1, 2];
// no-cache: revalidate, so a deploy never mixes new code with an old cached calibration or level (NaN run).
const getJSON = p => fetch(p, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });
const view = createView($('view'));
let tl, report, t = 0, playing = false, speed = 1, orbit = null, last = 0;

function parseHash() { const [id, ...kv] = location.hash.slice(1).split('&'); return { id, t: +(new URLSearchParams(kv.join('&')).get('t') || 0) }; }
function setHash() { history.replaceState(null, '', `#${tl.level.id}${t > 0 ? `&t=${t.toFixed(3)}` : ''}`); }

async function load(id, t0 = 0) {
  const [cal, level] = await Promise.all([getJSON('calibration.json'), getJSON(`levels/${id}.json`)]);
  tl = compile(level, cal); report = check(tl, { aspect: innerWidth / innerHeight });
  view.load(tl, report);
  const s = summary(report);
  $('title').textContent = `${level.title} · ${tl.total.toFixed(1)} s`;
  $('rules').textContent = `Rules ${s.errors ? `⛔${s.errors}` : '✓'}${s.warnings ? ` ⚠${s.warnings}` : ''}`;
  buildScrub(); buildPanel(); seek(t0);
}

function buildScrub() {
  const sc = $('scrub'); sc.querySelectorAll('.beat,.mark').forEach(e => e.remove());
  const pct = x => `${(100 * x / tl.total).toFixed(3)}%`;
  tl.beats.forEach((b, i) => { // a beat too close to the next one shows only a tick, so labels never overlap
    const e = document.createElement('div'), next = tl.beats[i + 1]; e.className = 'beat'; e.style.left = pct(b.t);
    e.textContent = next && (next.t - b.t) / tl.total < 0.08 ? '' : `${b.id} ${b.name || ''}`; sc.append(e);
  });
  for (const r of report) {
    const e = document.createElement('div'); e.className = `mark ${r.sev}`; e.style.left = pct(r.t); e.title = r.msg;
    e.addEventListener('pointerdown', ev => { ev.stopPropagation(); showFinding(r); }); sc.append(e);
  }
}

function buildPanel() {
  const p = $('panel'), s = summary(report);
  p.innerHTML = `<h3>Rule check: ${s.errors} errors, ${s.warnings} warnings</h3>` + (report.length ? '' : '<p>Every segment passes.</p>');
  for (const r of report) {
    const e = document.createElement('div'); e.className = `finding ${r.sev}`;
    e.innerHTML = `<small>${r.sev} · ${r.rule} · ${r.section} ${r.beat} · step ${r.seg} ${r.verb} · t=${r.t}s${r.geo ? ` · ${r.geo}` : ''}</small>`;
    e.append(r.msg); e.addEventListener('click', () => showFinding(r)); p.append(e);
  }
}

function showFinding(r) { playing = false; seek(Math.max(0, r.t - 0.5)); $('panel').style.display = 'block'; $('rules').classList.add('on'); }

function seek(x) { t = Math.min(Math.max(x, 0), tl.total); draw(); if (!playing) setHash(); }

function draw() {
  const { s, c } = view.frame(t, { overview: orbit });
  const u = t / tl.total;
  $('fill').style.width = `${100 * u}%`; $('head').style.left = `${100 * u}%`;
  $('time').textContent = `${t.toFixed(2)} s`; $('play').textContent = playing ? '❚❚' : '▶';
  $('rig').textContent = orbit ? 'free orbit' : `cam: ${c.rig}`;
  const sp = Math.hypot(s.v[0], s.v[2]);
  $('hud').textContent = `${s.seg.beat || ''} step ${s.seg.i} ${s.seg.verb}\npos ${s.p.map(v => v.toFixed(2)).join(', ')}\nspeed ${sp.toFixed(2)} m/s  vy ${s.v[1].toFixed(2)}`;
  const lines = tl.dialogue.filter(d => t >= d.t && t < d.t + d.dur), sub = $('sub');
  sub.style.display = lines.length ? 'block' : 'none';
  sub.innerHTML = lines.map(d => d.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/^([^:]{1,24}):/, '<b>$1:</b>')).join('<br>');
}

function tick(now) {
  const dt = Math.min((now - last) / 1000, 0.1); last = now;
  if (playing) { t += dt * speed; if (t >= tl.total) { t = tl.total; playing = false; setHash(); } }
  if (tl && (playing || orbit)) draw();
  requestAnimationFrame(tick);
}

// Scrub bar: drag anywhere to seek.
const scrub = $('scrub');
const scrubTo = ev => { const b = scrub.getBoundingClientRect(); seek(tl.total * (ev.clientX - b.left) / b.width); };
scrub.addEventListener('pointerdown', ev => { playing = false; scrub.setPointerCapture(ev.pointerId); scrubTo(ev); });
scrub.addEventListener('pointermove', ev => { if (scrub.hasPointerCapture(ev.pointerId)) scrubTo(ev); });

$('play').onclick = () => { if (t >= tl.total) t = 0; playing = !playing; draw(); if (!playing) setHash(); };
$('back').onclick = () => { playing = false; seek(Math.round(t / FRAME) * FRAME - FRAME); };
$('fwd').onclick = () => { playing = false; seek(Math.round(t / FRAME) * FRAME + FRAME); };
$('speed').onclick = () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; $('speed').textContent = `${speed}×`; };
$('prevBeat').onclick = () => { const b = [...tl.beats].reverse().find(b => b.t < t - 0.25); seek(b ? b.t : 0); };
$('nextBeat').onclick = () => { const b = tl.beats.find(b => b.t > t + 1e-6); if (b) seek(b.t); };
$('rules').onclick = () => { const p = $('panel'), on = p.style.display !== 'block'; p.style.display = on ? 'block' : 'none'; $('rules').classList.toggle('on', on); };
$('orbit').onclick = () => {
  if (orbit) { orbit.dispose(); orbit = null; }
  else { orbit = new OrbitControls(view.cam, $('view')); orbit.enableDamping = true; const p = view.runner.position; orbit.target.set(p.x, p.y + 1, p.z); }
  $('orbit').classList.toggle('on', !!orbit); draw();
};
$('spec').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([specMarkdown(tl, report)], { type: 'text/markdown' }));
  a.download = `${tl.level.id}.md`; a.click(); URL.revokeObjectURL(a.href);
};
addEventListener('keydown', e => {
  if (e.key === ' ') $('play').onclick(); else if (e.key === 'ArrowLeft') $('back').onclick(); else if (e.key === 'ArrowRight') $('fwd').onclick();
});
addEventListener('resize', () => { view.resize(); if (tl) draw(); });
addEventListener('hashchange', () => { const h = parseHash(); if (h.id && h.id !== tl?.level.id) load(h.id, h.t); });

const levels = await getJSON('levels/index.json');
for (const l of levels) $('level').add(new Option(l.title, l.id));
$('level').onchange = () => load($('level').value);
const h = parseHash(), id = levels.some(l => l.id === h.id) ? h.id : levels[0].id;
$('level').value = id; view.resize(); await load(id, h.t);
requestAnimationFrame(now => { last = now; tick(now); });
