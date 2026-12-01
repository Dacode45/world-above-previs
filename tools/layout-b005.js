// Lay out B005 draft 2 (downward maglev sleds) from the design numbers, and hand its end state to B006.
// Usage: node tools/layout-b005.js   (writes levels/b005.json, and the B006 start and jammed sled in levels/b006.json)
import fs from 'node:fs';
import { compile } from '../src/timeline.js';

const root = new URL('../', import.meta.url), read = p => JSON.parse(fs.readFileSync(new URL(p, root)));
const r3 = v => +v.toFixed(3), R3 = a => a.map(r3), D = Math.PI / 180;
// One object per line, like the hand-written levels.
const line = x => JSON.stringify(x, null, 1).replace(/\n\s*/g, ' ').replace(/\[ /g, '[').replace(/ \]/g, ']');
const fmt = o => '{\n' + Object.entries(o).map(([k, v]) => `  "${k}": ` + (Array.isArray(v) && typeof v[0] === 'object'
  ? '[\n' + v.map(x => '    ' + line(x)).join(',\n') + '\n  ]' : line(v))).join(',\n') + '\n}\n';
const write = (id, o) => fs.writeFileSync(new URL(`levels/${id}.json`, root), fmt(o));

const X = 32;                                     // every line runs north (+z) along x = 32
const along = (p, len, deg) => [p[0], p[1] - len * Math.sin(deg * D), p[2] + len * Math.cos(deg * D)];
const box = (id, name, p, s, tag, more = {}) => ({ id, name, type: 'box', p: R3(p), s: R3(s), tag, ...more });
// A box whose top face runs from a to b (same x): rail beds, glow strips, the chute.
const strip = (id, name, a, b, w, th, tag, more = {}) => {
  const dz = b[2] - a[2], dy = b[1] - a[1], len = Math.hypot(dz, dy), pitch = Math.atan2(-dy, dz) / D;
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - th / 2 * Math.cos(pitch * D), (a[2] + b[2]) / 2 - th / 2 * Math.sin(pitch * D)];
  return box(id, name, c, [w, th, len], tag, pitch ? { pitch: r3(pitch), ...more } : more);
};
// Sled parts at rest, deck top centre at ref: deck 4 x 7 m, 0.3 m thick, 0.4 m lips on both sides and the back, open front.
const DECK = [4, 0.3, 7], LIP = 0.15, LIPH = 0.4, HOVER = 0.5;
const sledParts = (k, ref) => [
  box(`${k}_deck`, `Sled ${k[1]} deck (4 x 7 m, open front)`, [ref[0], ref[1] - DECK[1] / 2, ref[2]], DECK, 'sled'),
  box(`${k}_lipL`, `Sled ${k[1]} lip, left`, [ref[0] + DECK[0] / 2 - LIP / 2, ref[1] + LIPH / 2, ref[2]], [LIP, LIPH, DECK[2]], 'sled'),
  box(`${k}_lipR`, `Sled ${k[1]} lip, right`, [ref[0] - DECK[0] / 2 + LIP / 2, ref[1] + LIPH / 2, ref[2]], [LIP, LIPH, DECK[2]], 'sled'),
  box(`${k}_lipB`, `Sled ${k[1]} lip, back`, [ref[0], ref[1] + LIPH / 2, ref[2] - DECK[2] / 2 + LIP / 2], [DECK[0] - 2 * LIP, LIPH, LIP], 'sled'),
];
const bed = p => [p[0], p[1] - DECK[1] - HOVER, p[2]];        // rail top under a hovering deck
const GLOW = { color: '#5ec8ff' }, up = p => [p[0], p[1] + 0.03, p[2]];

// ---- Line 1: dock 1 (end of the overlook) -> 60 m at 10 deg down -> dock 2 ----
const s1 = [[X, 29.9, -0.5]];                  // deck centre at rest; the deck spans z -4..3 against dock 1
s1.push(along(s1[0], 5, 0));                   // 5 m level off the dock
s1.push(along(s1[1], 60, 10));                 // line 1
s1.push(along(s1[2], 12, 0));                  // level braking run into dock 2
const gantryAt = along(s1[1], 35, 10);         // deck top under the gantry, 35 m down line 1
const dock2Top = s1[3][1], dock2S = s1[3][2] + DECK[2] / 2;

// ---- Docks 2 and 3, the 3 m gap and the wind screen ----
const runX = 31.74, B006X = 32.663;           // the player's line (from the B004 overlook); B006's line (its conduit)
const gapS = dock2S + 12, screenS = gapS + 3, screenN = screenS + 8;
const dock3Top = r3(dock2Top - 0.5), dock3N = screenN + 6;

// ---- Line 2: dock 3 -> 65 m at 15 deg down to trigger B -> power cut: drop 0.5 m, dead rail tips 30 deg into the breach ----
const s2 = [[X, dock3Top, dock3N + DECK[2] / 2]];
s2.push(along(s2[0], 4, 0));
s2.push(along(s2[1], 65, 15));                 // trigger B (the cut)
const rim = along(bed(s2[2]), 1, 15);          // dead rail top at the breach rim: the chute top end
s2.push([X, rim[1] + DECK[1], rim[2]]);        // the deck lands on the dead rail (0.5 m drop)
const chuteLen = 14.434, jam = chuteLen - DECK[2] / 2;
s2.push(along(s2[3], jam, 30));                // grinds down the chute; jams with its front at the chute foot

// B006 sits where the chute starts: the old chute top end (32, 29.9, 50.5) moves to the rim.
const b006 = read('levels/b006.json'), chute = b006.geometry.find(g => g.id === 'B6_chute');
const chuteTop = [chute.p[0], chute.p[1] + chute.s[1] / 2 * Math.cos(30 * D) + chute.s[2] / 2 * Math.sin(30 * D), chute.p[2] + chute.s[1] / 2 * Math.sin(30 * D) - chute.s[2] / 2 * Math.cos(30 * D)];
if (Math.hypot(...chuteTop.map((v, i) => v - rim[i])) > 0.01) throw new Error(`B006 chute top ${R3(chuteTop)} is not at the rim ${R3(rim)}: move B006`);
const roofTop = b006.breach.rim, wallS = b006.geometry.find(g => g.id === 'B6_wallS').p[2] - 0.2;

const geometry = [
  // B004 context (unchanged)
  { id: 'O', name: 'Overlook (CP3), north edge (B004)', type: 'box', p: [28.5, 29.4, -17], s: [11, 1, 10], tag: 'stone' },
  { id: 'R_deck', name: 'Roof deck (CP2) (B004)', type: 'box', p: [13.5, 29.4, -17], s: [7, 1, 6], tag: 'stone' },
  { id: 'H1', name: 'Horizontal pipe H1 (pipe walk) (B004)', type: 'pipe', a: [16.8, 29.55, -17.72], b: [23.2, 29.55, -17.72], r: 0.35, tag: 'pipe' },
  { id: 'SD', name: 'Safe deck 2 m under H1 (until the pipe walk is measured) (B004)', type: 'box', p: [20, 27.65, -17.7], s: [6, 0.5, 4], tag: 'stone' },
  ...read('levels/b005.json').geometry.filter(g => g.tag === 'distant'),
  // Dock 1 and sled 1
  box('D1', 'Dock 1 (CP0): end of the overlook, sled 1 waits', [X, 29.4, -8], [6, 1, 8], 'stone'),
  ...sledParts('S1', s1[0]),
  strip('L1_bedDock', 'Line 1 rail under dock 1', bed([X, 29.9, -4]), bed(s1[1]), 1.2, 0.5, 'rail'),
  strip('L1_bed', 'Line 1 rail, 60 m at 10 deg down', bed(s1[1]), bed(s1[2]), 1.2, 0.5, 'rail'),
  strip('L1_bedDock2', 'Line 1 rail into dock 2 (braking run)', bed(s1[2]), bed([X, dock2Top, dock2S]), 1.2, 0.5, 'rail'),
  strip('L1_glow', 'Line 1 glow strip (blue, lit)', up(bed([X, 29.9, -4])), up(bed(s1[1])), 0.3, 0.06, 'lamp', GLOW),
  strip('L1_glow2', 'Line 1 glow strip (blue, lit)', up(bed(s1[1])), up(bed(s1[2])), 0.3, 0.06, 'lamp', GLOW),
  box('L1_pylon1', 'Line 1 pylon', [X, bed(along(s1[1], 20, 10))[1] - 15.25, along(s1[1], 20, 10)[2]], [1, 30, 1], 'decor', { color: '#a9b4ba' }),
  box('L1_pylon2', 'Line 1 pylon', [X, bed(along(s1[1], 48, 10))[1] - 15.25, along(s1[1], 48, 10)[2]], [1, 30, 1], 'decor', { color: '#a9b4ba' }),
  // The signal gantry: underside 1.2 m over the deck, 35 m down line 1
  box('S1_gantry', 'Signal gantry beam: underside 1.2 m over the deck (crouch)', [X, gantryAt[1] + 1.2 + 0.25, gantryAt[2]], [9, 0.5, 0.6], 'stone'),
  box('S1_gantryL', 'Gantry post, left', [X + 4.25, gantryAt[1] + 0.35, gantryAt[2]], [0.5, 2.3, 0.5], 'stone'),
  box('S1_gantryR', 'Gantry post, right', [X - 4.25, gantryAt[1] + 0.35, gantryAt[2]], [0.5, 2.3, 0.5], 'stone'),
  box('S1_lamp', 'Gantry warning light (blinks)', [X, gantryAt[1] + 1.95, gantryAt[2] - 0.4], [0.6, 0.4, 0.2], 'lamp', { color: '#ff5a3c' }),
  // Dock 2, the gap, the wind screen, dock 3
  box('D2', 'Dock 2: sled 1 stops; 12 m sprint run-up', [X, dock2Top - 0.5, dock2S + 6], [6, 1, 12], 'stone'),
  box('L1_torn', 'Line 1 rail beyond dock 2, torn and hanging', [X + 2.4, dock2Top - 3.8, gapS + 1.2], [1.2, 0.5, 8], 'decor', { pitch: 62, color: '#7d8589' }),
  box('L_stub', 'Ledge stub across the 3 m gap (the missing ledge piece follows)', [33.12, dock2Top - 0.25, screenS + 0.75], [3.76, 0.5, 1.5], 'stone'),
  box('W_screen', 'Glass wind screen, right: wall-run face (8 m)', [runX - 0.65 - 0.15, dock2Top + 0.75, (screenS + screenN) / 2], [0.3, 4.5, 8], 'glass'),
  box('D3', 'Dock 3 (CP1): sled 2 waits', [X, dock3Top - 0.5, screenN + 3], [6, 1, 6], 'stone'),
  // Sled 2 and line 2
  ...sledParts('S2', s2[0]),
  strip('L2_bedDock', 'Line 2 rail under dock 3', bed([X, dock3Top, dock3N]), bed(s2[1]), 1.2, 0.5, 'rail'),
  strip('L2_bed', 'Line 2 rail, 66 m at 15 deg down to the breach rim (live to trigger B, then dead)', bed(s2[1]), rim, 1.2, 0.5, 'rail'),
  strip('L2_glow', 'Line 2 glow strip (blue; flickers at A, dark at B)', up(bed(s2[1])), up(rim), 0.3, 0.06, 'lamp', GLOW),
  box('L2_pylon1', 'Line 2 pylon', [X, bed(along(s2[1], 18, 15))[1] - 15.25, along(s2[1], 18, 15)[2]], [1, 30, 1], 'decor', { color: '#a9b4ba' }),
  box('L2_pylon2', 'Line 2 pylon', [X, bed(along(s2[1], 38, 15))[1] - 15.25, along(s2[1], 38, 15)[2]], [1, 30, 1], 'decor', { color: '#a9b4ba' }),
  box('T_A', 'Trigger A (sled 2 enters): sparks, flicker, shudder; June L2 starts', [X, along(s2[1], 40, 15)[1] + 1, along(s2[1], 40, 15)[2]], [5.5, 4, 0.3], 'trigger'),
  box('T_B', 'Trigger B (sled 2 enters): power cut, the rail goes dark', [X, s2[2][1] + 1, s2[2][2]], [5.5, 4, 0.3], 'trigger'),
  box('B5_sparks', 'Sparks along the rail (trigger A)', bed(along(s2[1], 40, 15)), [1.6, 0.3, 3], 'decor', { color: '#ffd08a' }),
  // The cistern district roofs under line 2, and the walls that keep every input after B in the chute
  box('B5_roofS', 'Cistern district roofs south of the cistern (under line 2)', [X, roofTop - 0.5, (150 + wallS) / 2], [20.8, 1, wallS - 150], 'dark'),
  box('B5_parL', 'Breach parapet, left: the chute side wall rises 4.5 m over the roof', [34.9, roofTop + 2.25, rim[2] + 5.5], [0.3, 4.5, 18], 'stone'),
  box('B5_parR', 'Breach parapet, right', [29.1, roofTop + 2.25, rim[2] + 5.5], [0.3, 4.5, 18], 'stone'),
  // B006 (moved with draft 2): the chute, the chamber and the pile
  ...b006.geometry.filter(g => /^B[67]_/.test(g.id)),
];

// Player route. Distances on the sleds are path distances (deck centre); the walk keeps the first 5 s free of B005 lines.
const gantryD = 5 + 35;                         // path distance of the gantry
const level = {
  id: 'b005',
  title: 'B005 Relay line (draft 2, maglev sleds, grey box)',
  status: 'draft 2 from design/sections/b005-relay-hall.md (2026-12-01, owner redesign: downward maglev sleds); geometry laid out by tools/layout-b005.js from the design limits',
  dialogueStatus: 'slots only (speaker and slot id); the text is not written yet',
  units: 'Same world as B002-B004. Starts on the B004 overlook O (CP3, y 29.9). The lines run north (+z) along x 32, down into the cistern district. B006 moved down with them',
  beats: [
    { id: 'B005.1', name: 'Dock 1: it still hums', chapter: 'Relay line' },
    { id: 'B005.2', name: 'Line 1: speed with no effort', chapter: 'Relay line' },
    { id: 'B005.3', name: 'Dock 2 to dock 3: the player\'s own skill', chapter: 'Relay line' },
    { id: 'B005.4', name: 'Line 2: steep, sparks', chapter: 'Relay line' },
    { id: 'B005.5', name: 'Dark', chapter: 'Relay line' },
  ],
  start: { p: [runX, 29.9, -13.72], yaw: 0, speed: 0 },
  geometry,
  sleds: [
    { id: 'S1', deck: 'S1_deck', parts: ['S1_deck', 'S1_lipL', 'S1_lipR', 'S1_lipB'], path: s1.map(R3), speed: 12, accel: 3, stop: true, decel: 3, lip: LIP,
      say: { text: 'JUNE: L1', dur: 3 }, gantries: [{ id: 'S1_gantry', lamp: 'S1_lamp', crouchLead: 0.3, lightLead: 2 }],
      note: 'Starts when the player reaches the deck centre (deck trigger, 2 x 2 m). Kinematic: accelerates at 3 m/s2 to 12 m/s, brakes at 3 m/s2 to a stop at dock 2. Below the 16.7 m/s measured max.' },
    { id: 'S2', deck: 'S2_deck', parts: ['S2_deck', 'S2_lipL', 'S2_lipR', 'S2_lipB'], path: s2.map(R3), speed: 14, accel: 3, lip: LIP,
      cut: { warnAt: 44, at: 69, drop: HOVER, say: { text: 'JUNE: L2 (cut off)' }, lands: ['B6_chute', 'B6_pile', 'B6_conduit'] },
      glow: ['L2_glow'],
      note: 'Starts on the deck-centre trigger. 3 m/s2 to 14 m/s. Trigger A at 40 m down the slope (sparks, flicker). Trigger B at 65 m: the glow goes dark, the deck drops 0.5 m onto the dead rail and grinds down the 30 deg chute at 14 m/s, then jams at the chute foot. The rider is thrown off the open front (B006).' },
  ],
  sentence: [
    { beat: 'B005.1', verb: 'WALK', dist: 9, note: 'overlook to dock 1: no B005 line in these 5 s (room for the B004-alt lines)' },
    { verb: 'JUMP', land: 'S1_deck', checkpoint: 'CP0', note: 'Board: a hop over the 0.4 m back lip onto the deck' },
    { _k: 'mid1', verb: 'WALK', dist: null, note: 'to the deck centre: the deck trigger (2 x 2 m) starts the sled' },
    { beat: 'B005.2', verb: 'RIDE', sled: 'S1', start: true, to: gantryD - 6.5, cam: { rig: 'follow', arm: 7, pitch: 20, fov: 66, blend: 1.2 }, note: 'WIDE RIDE; L1 at the sled start; the gantry light blinks ahead' },
    { verb: 'RIDE', sled: 'S1', to: gantryD + 3.7, pose: 'crouch', note: 'crouch under the signal gantry' },
    { verb: 'RIDE', sled: 'S1', to: 'end', note: 'brakes to a stop at dock 2; line 1 is torn beyond' },
    { _k: 'run', beat: 'B005.3', verb: 'SPRINT', dist: null, cam: { rig: 'follow', blend: 0.8 }, note: 'off the open front, 12 m of dock 2' },
    { verb: 'JUMP', gap: 3.2, note: 'over the 3 m gap to the wind screen' },
    { verb: 'WALLRUN', wall: 'R', dist: 8, wallId: 'W_screen', note: 'glass wind screen past the missing ledge' },
    { verb: 'DROP', land: 'D3' },
    { verb: 'WALK', dir: 'L30', dist: r3((B006X - runX) / Math.sin(30 * D)), checkpoint: 'CP1', note: 'dock 3; slow to a walk and line up with the B006 conduit (x 32.66)' },
    { _k: 'hop2', verb: 'WALK', dir: 'R30', dist: null },
    { verb: 'JUMP', land: 'S2_deck', note: 'Board sled 2 (hop over the back lip)' },
    { _k: 'mid2', verb: 'WALK', dist: null, note: 'to the deck centre trigger' },
    { beat: 'B005.4', verb: 'RIDE', sled: 'S2', start: true, to: 69, cam: { rig: 'follow', arm: 7, pitch: 20, fov: 66, blend: 1.2 }, note: 'WIDE RIDE; trigger A at 44 m: sparks, June L2 starts' },
    { beat: 'B005.5', verb: 'RIDE', sled: 'S2', to: 'end', note: 'power cut: L2 cut mid-word, glow dark, the deck drops 0.5 m and grinds down the dead rail into the breach' },
    { _k: 'thrown', verb: 'CHUTE', len: null, drop: null, speed: 14, allow: ['S2_deck', 'S2_lipL', 'S2_lipR', 'B6_chute'], note: 'the sled jams at the chute foot: thrown forward off the open front at sled speed (B006 starts here)' },
  ],
};

// Fill the distances that depend on where the body ends up.
const S = level.sentence, cal = read('calibration.json'), k = key => S.findIndex(a => a._k === key);
const fill = () => compile(level, cal), endZ = (tl, key) => tl.segments[k(key) - 1].end.p[2];
for (const key of ['mid1', 'run', 'hop2', 'mid2']) S[k(key)].dist = 1;
S[k('thrown')].len = 1; S[k('thrown')].drop = 0.5;
let tl = fill();
S[k('mid1')].dist = r3(s1[0][2] - endZ(tl, 'mid1'));            // walk to the deck centre
tl = fill();
S[k('run')].dist = r3(gapS - 0.2 - endZ(tl, 'run'));             // take off 0.2 m before the dock 2 edge
tl = fill();
S[k('hop2')].dist = r3(dock3N - 0.6 - endZ(tl, 'hop2')); // hop from 0.6 m before the sled's back edge
tl = fill();
S[k('mid2')].dist = r3(s2[0][2] - endZ(tl, 'mid2'));
tl = fill();
const end = tl.segments[k('thrown') - 1].end.p, front = (DECK[2] / 2) - (end[2] - s2[4][2]) / Math.cos(30 * D) - 0.3;
S[k('thrown')].len = r3(front); S[k('thrown')].drop = r3(front * Math.sin(30 * D));
tl = fill();
for (const a of S) delete a._k;
write('b005', level);

// B006 starts where B005 ends, at the B005 end speed, on the jammed sled 2.
const last = tl.segments[tl.segments.length - 1], vEnd = Math.hypot(last.end.speed, last.end.vy);
const jammed = tl.sleds[1].parts.map(g => ({ ...tl.sleds[1].partAt(g, tl.total + 1), name: g.name + ', jammed at the chute foot (B005)' }))
  .map(g => ({ ...g, p: R3(g.p), pitch: r3(g.pitch) }));
b006.geometry = [...b006.geometry.filter(g => !g.id.startsWith('S2_')), ...jammed];
b006.start = { p: R3(last.end.p), yaw: 0, speed: r3(vEnd) };
b006.sentence[0] = { ...b006.sentence[0], len: 0.3, drop: 0.15, allow: ['B6_chute', 'S2_deck'], note: 'FALL WIDE: thrown off the front of the jammed sled; the last 0.3 m of the deck' };
b006.falls.again = ['B6_chute', 'S2_deck'];
write('b006', b006);
console.log(`b005: ${tl.total.toFixed(2)} s; B006 start ${R3(last.end.p)} at ${vEnd.toFixed(2)} m/s along the chute`);
