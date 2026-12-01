// three.js view of a compiled timeline. Everything drawn at time t comes from pure functions of t.
import * as THREE from 'three';
import { sample } from './timeline.js';
import { camera, fades } from './camera.js';
import { deg } from './math.js';

const PALETTE = { sky: 0xdfe7ec, fog: 0xe4eaee, stone: 0xedebe5, glass: 0xc9dde8, pipe: 0xb3ada2, collapse: 0xe2d6c2, decor: 0x97a3a6, distant: 0xf2f2ee, dark: 0x5a6064, slick: 0x4a4f50, grate: 0x8f989c, hazard: 0x7c726a, sled: 0xd9dfe2, rail: 0x6f7a80, lamp: 0xffd08a, runner: 0xd4553a, drone: 0x56c7d6 };

function material(tag) {
  if (tag === 'glass') return new THREE.MeshStandardMaterial({ color: PALETTE.glass, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.38 });
  if (tag === 'lamp') return new THREE.MeshBasicMaterial({ color: PALETTE.lamp });
  if (tag === 'trigger') return new THREE.MeshBasicMaterial({ color: 0x56c7d6, wireframe: true, transparent: true, opacity: 0.35 });
  if (tag === 'grate') return new THREE.MeshStandardMaterial({ color: PALETTE.grate, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.7 });
  const color = PALETTE[tag] ?? PALETTE.stone;
  return new THREE.MeshStandardMaterial({ color, roughness: tag === 'pipe' ? 0.45 : 0.88, metalness: tag === 'pipe' ? 0.35 : 0 });
}
// Far landmarks ignore the fog (the fog hides anything past ~200 m) and may set their own colour.
function materialFor(g) {
  const m = material(g.tag);
  if (g.color) m.color.set(g.color);
  if (g.tag === 'distant') m.fog = false;
  return m;
}

function meshFor(g) {
  let geo, m;
  if (g.type === 'box') geo = new THREE.BoxGeometry(...g.s);
  else if (g.type === 'shell') geo = new THREE.CylinderGeometry(g.r, g.r, g.h, 72, 1, true);
  else if (g.type === 'pipe') {
    const a = new THREE.Vector3(...g.a), b = new THREE.Vector3(...g.b);
    geo = new THREE.CylinderGeometry(g.r, g.r, a.distanceTo(b), 20);
    m = new THREE.Mesh(geo, material('pipe'));
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  }
  if (!m) {
    const mat = materialFor(g); if (g.type === 'shell') mat.side = THREE.DoubleSide;
    m = new THREE.Mesh(geo, mat);
    if (g.type === 'shell') m.position.set(g.p[0], g.p[1] + g.h / 2, g.p[2]);
    else { m.position.set(...g.p); m.rotation.order = 'YXZ'; m.rotation.set((g.pitch || 0) * deg, (g.yaw || 0) * deg, 0); }
  }
  m.castShadow = !['distant', 'lamp', 'trigger'].includes(g.tag); m.receiveShadow = true; m.userData = { id: g.id, base: m.position.clone(), opacity: m.material.opacity, color: m.material.color?.getHex() };
  if (g.type === 'shell') { // a stone rim marks the top edge
    const rim = new THREE.Mesh(new THREE.TorusGeometry(g.r, 0.35, 8, 72), material('stone'));
    rim.rotation.x = Math.PI / 2; rim.position.y = g.h / 2; m.add(rim);
  }
  return m;
}

// Mannequin: readable silhouette, joints driven by pose + phase.
function limb(len, r, color) {
  const pivot = new THREE.Group(), mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len - 2 * r, 4, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
  mesh.position.y = -len / 2; mesh.castShadow = true; pivot.add(mesh); return pivot;
}
function makeRunner() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const suit = PALETTE.runner, dark = 0x3b3f45;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10), new THREE.MeshStandardMaterial({ color: suit, roughness: 0.55 }));
  torso.position.y = 1.25; torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf1ede6, roughness: 0.5 }));
  head.position.y = 1.67; head.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.06), new THREE.MeshStandardMaterial({ color: dark }));
  visor.position.set(0, 1.69, 0.1);
  body.add(torso, head, visor);
  const J = {};
  for (const [side, x] of [['L', 0.11], ['R', -0.11]]) {
    const hip = limb(0.46, 0.07, dark), knee = limb(0.46, 0.06, dark);
    hip.position.set(x, 0.95, 0); knee.position.y = -0.46; hip.add(knee); body.add(hip);
    const sh = limb(0.32, 0.055, suit), el = limb(0.3, 0.05, 0xf1ede6);
    sh.position.set(x * 2.0, 1.48, 0); el.position.y = -0.32; sh.add(el); body.add(sh);
    J['hip' + side] = hip; J['knee' + side] = knee; J['sh' + side] = sh; J['el' + side] = el;
  }
  root.userData = { body, J }; return root;
}
function poseRunner(r, s) {
  const { body, J } = r.userData, ph = s.phase * 2.2, sw = Math.sin(ph), c = Math.cos(ph);
  let hip = [0, 0], knee = [0, 0], sh = [0, 0], el = [0, 0], lean = 0, roll = 0, drop = 0;
  switch (s.pose) {
    case 'run': case 'wallrun': hip = [0.9 * sw, -0.9 * sw]; knee = [0.9 + 0.7 * Math.max(0, -c), 0.9 + 0.7 * Math.max(0, c)]; sh = [-0.8 * sw, 0.8 * sw]; el = [-1.2, -1.2]; lean = 0.22; roll = s.pose === 'wallrun' ? -0.35 * s.lean : 0; break;
    case 'walk': hip = [0.4 * sw, -0.4 * sw]; knee = [0.25, 0.25]; sh = [-0.3 * sw, 0.3 * sw]; el = [-0.3, -0.3]; break;
    case 'air': hip = [-0.9, -0.3]; knee = [1.4, 0.8]; sh = [-2.2, -1.4]; el = [-0.4, -0.6]; lean = 0.15; break;
    case 'scramble': case 'climb': { const k = Math.sin(s.p[1] * 2.4); hip = [-0.9 - 0.4 * k, -0.9 + 0.4 * k]; knee = [1.5, 1.5]; sh = [-2.8 + 0.4 * k, -2.8 - 0.4 * k]; el = [-0.3, -0.3]; lean = -0.05; break; }
    case 'mantle': hip = [-1.4, -0.6]; knee = [1.8, 1.0]; sh = [-1.2, -1.2]; el = [-0.2, -0.2]; lean = 0.5; break;
    case 'slide': hip = [-1.4, -1.0]; knee = [0.2, 1.2]; sh = [-0.4, 0.6]; el = [-0.5, -0.2]; lean = -0.9; drop = 0.45; break;
    case 'equip': sh = [-1.2, -1.3]; el = [-0.9, -0.9]; lean = 0.1; break;
    case 'down': hip = [0.3, -0.2]; knee = [0.5, 0.2]; sh = [-0.4, 0.3]; el = [-0.3, -0.2]; lean = -1.45; drop = -0.12; break; // on her back
    case 'crouch': hip = [-1.5, -1.5]; knee = [2.3, 2.3]; sh = [-0.6, -0.6]; el = [-0.8, -0.8]; lean = 0.35; drop = 0.75; break;
    case 'recover': hip = [-1.0, -0.4]; knee = [1.4, 0.6]; sh = [-0.6, -0.2]; el = [-0.4, -0.3]; lean = 0.45; drop = 0.3; break; // getting up
  }
  ['L', 'R'].forEach((k, i) => { J['hip' + k].rotation.x = -hip[i]; J['knee' + k].rotation.x = knee[i]; J['sh' + k].rotation.x = sh[i]; J['el' + k].rotation.x = el[i]; });
  body.rotation.set(lean, 0, roll); body.position.y = -drop;
}

function makeDrone() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.3 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 32), new THREE.MeshStandardMaterial({ color: 0x3b3f45 }));
  ring.rotation.x = Math.PI / 2;
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: PALETTE.drone }));
  eye.position.z = 0.12;
  const light = new THREE.PointLight(PALETTE.drone, 3, 6);
  g.add(core, ring, eye, light); return g;
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.sky); scene.fog = new THREE.FogExp2(PALETTE.fog, 0.0085);
  scene.add(new THREE.HemisphereLight(0xf6f8fa, 0xa9b4ba, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 });
  sun.shadow.bias = -0.0005; scene.add(sun, sun.target);
  // Cloud sea: a pale plane far below that the fog melts into.
  const clouds = new THREE.Mesh(new THREE.CircleGeometry(900, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }));
  clouds.rotation.x = -Math.PI / 2; clouds.position.y = -6; scene.add(clouds);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1500);
  const runner = makeRunner(), drone = makeDrone(); scene.add(runner, drone);
  const world = new THREE.Group(); scene.add(world);
  let tl = null, meshes = new Map(), markers = new THREE.Group(), path = null; scene.add(markers);

  function load(timeline, report) {
    tl = timeline; world.clear(); meshes = new Map(); markers.clear();
    for (const g of tl.geometry) { const m = meshFor(g); world.add(m); meshes.set(g.id, m); }
    const pts = []; for (let t = 0; t <= tl.total; t += 0.05) pts.push(new THREE.Vector3(...sample(tl, t).p).add(new THREE.Vector3(0, 0.05, 0)));
    path = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x5b6b75, dashSize: 0.4, gapSize: 0.3, transparent: true, opacity: 0.55 }));
    path.computeLineDistances(); world.add(path);
    for (const r of report) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), new THREE.MeshBasicMaterial({ color: r.sev === 'error' ? 0xd43b3b : 0xe2a21b }));
      m.position.set(...sample(tl, r.t).p).add(new THREE.Vector3(0, 2.3, 0)); markers.add(m);
    }
  }

  function frame(t, { overview = null, showPath = true } = {}) {
    const s = sample(tl, t), c = camera(tl, t);
    runner.position.set(...s.p); runner.rotation.y = s.yaw; poseRunner(runner, s);
    // Drone: hovers ahead-left of the camera view, bobbing on a fixed clock.
    const q = new THREE.Quaternion(...c.quat), right = new THREE.Vector3(1, 0, 0).applyQuaternion(q), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    drone.position.set(...s.p).add(new THREE.Vector3(0, 2.25 + 0.08 * Math.sin(t * 2.1), 0)).addScaledVector(right, -1.1).addScaledVector(fwd, -0.4);
    drone.lookAt(runner.position.x, runner.position.y + 1.4, runner.position.z);
    // Scripted breaks: the piece falls for 1.5 s, then is gone.
    for (const b of tl.breaks) {
      const m = meshes.get(b.id); if (!m || b.collapse) continue; const u = t - b.t;
      m.visible = u < 1.5; m.position.copy(m.userData.base); if (u > 0) { m.position.y -= 4.9 * u * u; m.rotation.z = 0.25 * u; } else m.rotation.z = 0;
    }
    // Falling hazards: drop(t) from the timeline; gone once well below where they started.
    for (const h of tl.hazards) {
      const m = meshes.get(h.id); if (!m) continue; const d = h.drop(t);
      m.position.copy(m.userData.base); m.position.y -= d; m.visible = d < 25;
      if (t >= h.tTrig) m.position.y -= 0.1; // the hinge pops and drops 10 cm at the trigger
    }
    // Collapsing panels swing into the pose of their chute; the chute itself is drawn by the panel.
    for (const c of tl.collapses) {
      const m = meshes.get(c.id), to = meshes.get(c.to); if (!m) continue; const q = c.pose(t);
      m.position.set(...q.p); m.rotation.x = q.pitch * deg; if (to) to.visible = false;
    }
    // Sleds ride their path; a cut line flickers from trigger A and goes dark at trigger B; gantry lights blink at 2 Hz.
    for (const sl of tl.sleds) {
      for (const g of sl.parts) { const m = meshes.get(g.id), q = sl.partAt(g, t); if (m) { m.position.set(...q.p); m.rotation.x = q.pitch * deg; } }
      const lit = !sl.cut || t < sl.tWarn || (t < sl.tCut && Math.floor(t * 14) % 3 !== 0);
      for (const id of sl.glow || []) { const m = meshes.get(id); if (m) m.material.color.set(lit ? m.userData.color : 0x30363a); }
      for (const gz of sl.gantries || []) { const m = meshes.get(gz.lamp); if (m) m.visible = Math.floor(t * 4) % 2 === 0; }
    }
    // Occluder fade (only in the player camera).
    const f = overview ? new Map() : fades(tl, t);
    for (const [id, m] of meshes) {
      const o = f.has(id) ? f.get(id) * m.userData.opacity : m.userData.opacity;
      m.material.transparent = o < 0.999 || m.userData.opacity < 1; m.material.opacity = o; m.material.depthWrite = o > 0.9;
    }
    path.visible = showPath; markers.visible = !!overview;
    sun.position.set(s.p[0] + 30, s.p[1] + 60, s.p[2] + 20); sun.target.position.set(...s.p);
    if (overview) { overview.update(); }
    else { cam.position.set(...c.pos); cam.quaternion.set(...c.quat); cam.fov = c.fov; }
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    return { s, c };
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  return { load, frame, resize, cam, renderer, runner };
}
