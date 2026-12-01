// Small vector and quaternion helpers. Arrays: [x,y,z], quaternions [x,y,z,w]. No three.js here, so node tests can import it.
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a) || 1; return scale(a, 1 / l); };
export const vlerp = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const deg = Math.PI / 180;

// Heading is a unit 2D vector [hx, hz]. Yaw 0 faces +z.
export const yawOf = h => Math.atan2(h[0], h[1]);
export const headingOf = yaw => [Math.sin(yaw), Math.cos(yaw)];
// Positive angle turns right (character's right = forward x up = (-hz, hx)).
export const turn = (h, a) => { const c = Math.cos(a), s = Math.sin(a); return [h[0] * c - h[1] * s, h[0] * s + h[1] * c]; };
export const angleLerp = (a, b, u) => { let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * u; };

// Quaternion that looks from eye to target (camera looks down -z, three.js convention).
export function lookQuat(eye, target) {
  const f = norm(sub(target, eye));                 // forward
  let r = cross(f, [0, 1, 0]); if (len(r) < 1e-6) r = [1, 0, 0]; r = norm(r);
  const u = cross(r, f), z = scale(f, -1);          // camera basis x=r, y=u, z=-f
  const m00 = r[0], m01 = u[0], m02 = z[0], m10 = r[1], m11 = u[1], m12 = z[1], m20 = r[2], m21 = u[2], m22 = z[2];
  const tr = m00 + m11 + m22; let x, y, zq, w;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); w = 0.25 / s; x = (m21 - m12) * s; y = (m02 - m20) * s; zq = (m10 - m01) * s; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); w = (m21 - m12) / s; x = 0.25 * s; y = (m01 + m10) / s; zq = (m02 + m20) / s; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); w = (m02 - m20) / s; x = (m01 + m10) / s; y = 0.25 * s; zq = (m12 + m21) / s; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; zq = 0.25 * s; }
  return [x, y, zq, w];
}
export function slerp(a, b, u) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map(v => -v); d = -d; }
  if (d > 0.9995) { const q = a.map((v, i) => lerp(v, b[i], u)); const l = Math.hypot(...q); return q.map(v => v / l); }
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - u) * th) / s, wb = Math.sin(u * th) / s;
  return a.map((v, i) => v * wa + b[i] * wb);
}
// Forward (-z) direction of a camera quaternion.
export function quatForward(q) {
  const [x, y, z, w] = q;
  return [-(2 * (x * z + w * y)), -(2 * (y * z - w * x)), -(1 - 2 * (x * x + y * y))];
}
