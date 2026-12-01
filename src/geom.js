// Level geometry queries: signed distance, support under the feet, and ray occlusion.
// Types: box {p:center, s:size, yaw?, pitch? (deg)}, shell {p:base center, r, h, thick?} (open cylinder wall), pipe {a, b, r}.
import { sub, add, dot, len, scale, clamp, deg } from './math.js';

// Not solid for the player: far scenery, decoration, trigger volumes, lights, and moving hazards (the checker tests those apart).
export const solid = g => !['distant', 'decor', 'trigger', 'lamp', 'hazard'].includes(g.tag);

function toLocal(g, pt) {
  let [x, y, z] = sub(pt, g.p);
  const a = -(g.yaw || 0) * deg, c = Math.cos(a), s = Math.sin(a);
  [x, z] = [x * c + z * s, -x * s + z * c];               // undo yaw (about y)
  const b = -(g.pitch || 0) * deg, cb = Math.cos(b), sb = Math.sin(b);
  [y, z] = [y * cb - z * sb, y * sb + z * cb];             // undo pitch (about local x)
  return [x, y, z];
}
function dirToLocal(g, d) { return sub(toLocal(g, add(g.p, d)), [0, 0, 0]); }

function segPointDist(a, b, p) {
  const ab = sub(b, a), u = clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1), 0, 1);
  return len(sub(p, add(a, scale(ab, u))));
}

// Signed distance from a point to the solid (negative inside).
export function sdist(g, pt) {
  if (g.type === 'box') {
    const l = toLocal(g, pt), q = l.map((v, i) => Math.abs(v) - g.s[i] / 2);
    return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0);
  }
  if (g.type === 'pipe') return segPointDist(g.a, g.b, pt) - g.r;
  if (g.type === 'shell') {
    const t = g.thick ?? 0.6, d = Math.hypot(pt[0] - g.p[0], pt[2] - g.p[2]);
    const radial = Math.abs(d - g.r) - t / 2, vert = Math.max(g.p[1] - pt[1], pt[1] - (g.p[1] + g.h));
    return vert > 0 ? Math.hypot(Math.max(radial, 0), vert) : radial;
  }
  return Infinity;
}

// Top surface height (for "land on <id>").
export function topOf(g) {
  if (g.type === 'box') return g.p[1] + g.s[1] / 2 / Math.cos((g.pitch || 0) * deg);
  if (g.type === 'pipe') return Math.max(g.a[1], g.b[1]) + g.r;
  return g.p[1] + g.h;
}

// What holds the feet up at p? Returns {id, edge} (edge = distance to the nearest top edge) or null.
export function supportAt(geometry, p, tol = 0.12) {
  let best = null;
  for (const g of geometry) {
    if (!solid(g) || g.type === 'shell') continue;
    let edge = -1;
    if (g.type === 'box') {
      const l = toLocal(g, p), hx = g.s[0] / 2, hy = g.s[1] / 2, hz = g.s[2] / 2;
      if (l[1] < hy - tol || l[1] > hy + tol) continue;
      edge = Math.min(hx - Math.abs(l[0]), hz - Math.abs(l[2]));
    } else if (g.type === 'pipe') {
      const flat = q => [q[0], 0, q[2]];
      if (Math.abs(p[1] - topOf(g)) > tol) continue;
      edge = g.r + 0.15 - segPointDist(flat(g.a), flat(g.b), flat(p));
    }
    if (edge >= 0 && (!best || edge > best.edge)) best = { id: g.id, edge };
  }
  return best;
}

// Ids of geometry that the segment a->b passes through (camera occlusion).
export function occluders(geometry, a, b) {
  const out = [];
  for (const g of geometry) {
    if (!solid(g) && g.tag !== 'decor') continue;
    if (g.type === 'box') {
      const o = toLocal(g, a), d = dirToLocal(g, sub(b, a));
      let t0 = 0.02, t1 = 0.98, hit = true;
      for (let i = 0; i < 3 && hit; i++) {
        const h = g.s[i] / 2;
        if (Math.abs(d[i]) < 1e-9) { if (Math.abs(o[i]) > h) hit = false; continue; }
        let ta = (-h - o[i]) / d[i], tb = (h - o[i]) / d[i]; if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) hit = false;
      }
      if (hit) out.push(g.id);
    } else if (g.type === 'shell') {
      // The wall blocks when the ray crosses radius r inside the height range.
      const ox = a[0] - g.p[0], oz = a[2] - g.p[2], dx = b[0] - a[0], dz = b[2] - a[2];
      const A = dx * dx + dz * dz, B = 2 * (ox * dx + oz * dz), C = ox * ox + oz * oz - g.r * g.r, D = B * B - 4 * A * C;
      if (A < 1e-9 || D < 0) continue;
      for (const s of [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)]) {
        const y = a[1] + (b[1] - a[1]) * s;
        if (s > 0.01 && s < 0.99 && y > g.p[1] && y < g.p[1] + g.h && !inOpening(g, a, b, s)) { out.push(g.id); break; }
      }
    }
  }
  return out;
}
// Shells may have rectangular openings {yaw (deg, direction from axis), y, w, h} (windows, doors).
function inOpening(g, a, b, s) {
  if (!g.openings) return false;
  const x = a[0] + (b[0] - a[0]) * s - g.p[0], z = a[2] + (b[2] - a[2]) * s - g.p[2], y = a[1] + (b[1] - a[1]) * s;
  const yaw = Math.atan2(x, z) / deg;
  return g.openings.some(o => Math.abs(((yaw - o.yaw + 540) % 360) - 180) * deg * g.r < o.w / 2 && Math.abs(y - o.y) < o.h / 2);
}

// Largest capsule overlap with any solid not in `allow`. Capsule: feet at p, vertical.
export function capsuleHit(geometry, p, radius, height, allow = []) {
  let worst = null;
  const centers = [radius, height / 2, height - radius].map(h => [p[0], p[1] + h, p[2]]);
  for (const g of geometry) {
    if (!solid(g) || allow.includes(g.id)) continue;
    for (const c of centers) {
      const overlap = radius - sdist(g, c);
      if (overlap > 0 && (!worst || overlap > worst.overlap)) worst = { id: g.id, overlap };
    }
  }
  return worst;
}

export const byId = (geometry, id) => geometry.find(g => g.id === id);
