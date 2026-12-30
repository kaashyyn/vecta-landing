// Общее для частей: генератор, сборка расстановок, пол, постановка камеры.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
export { TILE_THICKNESS } from "./tile.js";
export const FLOOR = -4.1;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Расстановка: p — позиции, q — кватернионы, s — [размер в плоскости, по толщине], used — занята ли пластина. */
export const make = (n) => ({ p: new Float32Array(n * 3), q: new Float32Array(n * 4), s: new Float32Array(n * 2), used: new Uint8Array(n) });
export const put = (L, i, x, y, z, q, s, t = s) => { L.p[i * 3] = x; L.p[i * 3 + 1] = y; L.p[i * 3 + 2] = z; L.q[i * 4] = q.x; L.q[i * 4 + 1] = q.y; L.q[i * 4 + 2] = q.z; L.q[i * 4 + 3] = q.w; L.s[i * 2] = s; L.s[i * 2 + 1] = t; L.used[i] = 1; };
const e = new Euler(), turn = new Quaternion();
export const euler = (x, y, z) => turn.setFromEuler(e.set(x, y, z, "XYZ"));
/** Отклонённая пластина на полу, графитом вверх. Номера от начала к концу одинаковы у всех частей, поэтому пол между частями не шевелится. */
export function floor(L, i, mobile) {
  const r = rng(i * 7919 + 11), w = mobile ? 6 : 14, x = (r() * 2 - 1) * w, z = 12 - r() * (mobile ? 24 : 27), s = 0.66 + r() * 0.24;
  const swell = 0.3 * Math.sin(x * 0.55 + 1) * Math.cos(z * 0.5) - 0.42;
  put(L, i, x, FLOOR + swell + r() * 0.34, z, euler(Math.PI / 2 + (r() - 0.5) * 0.5, (r() - 0.5) * 0.45, r() * 6.28), s);
}
const m = new Matrix4(), up = new Vector3(0, 1, 0), a = new Vector3(), b = new Vector3(), qq = new Quaternion();
/** Камера, в кадр которой помещается сюжет width × height: dir — откуда смотрим, look — куда, shift — сдвиг картинки в долях экрана. */
export function rig({ dir, look, width, height, fov = 30, shift = [0, 0], near = 1.4, ...rest }, aspect) {
  const d = Math.max(height, width / aspect) / 2 / Math.tan((fov * Math.PI) / 360);
  b.set(...look); a.set(...dir).normalize().multiplyScalar(d).add(b); m.lookAt(a, b, up); qq.setFromRotationMatrix(m);
  return { p: a.toArray(), q: qq.toArray(), fov, shift, focus: d - near, bg: 0, ...rest };
}
