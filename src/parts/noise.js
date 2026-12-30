// Часть 1. Шум: плотное кольцо пластин, красные уже внутри.
import { make, rig, rng } from "../kit.js";
export function layoutNoise(n, red, mobile) {
  const L = make(n), r = rng(3), S = new Float32Array(n * 10), g = () => (r() + r() + r() - 1.5) / 1.5;
  for (let i = 0; i < n; i++) {
    const stray = r() < 0.05 ? 2.3 : 1, x = g(), y = g(), z = g(), l = Math.hypot(x, y, z) || 1;
    S.set([r() * 6.2832, g() * stray, g() * stray, x / l, y / l, z / l, (r() - 0.5) * 0.54, 0.38 + r() ** 3 * 0.42, r() * 6.2832, 0.045 * (1 + g() * 0.25)], i * 10);
  }
  L.live = new Uint8Array(n).fill(1); L.used.fill(1);
  L.at = (i, t, o) => {
    const k = i * 10, u = S[k] + t * S[k + 9], c = Math.cos(u), s = Math.sin(u), thick = (mobile ? 0.8 : 1.12) + 0.6 * (s * 0.8253 + c * 0.5646);
    const rad = (mobile ? 2.55 : 3.75) + 0.45 * Math.sin(u * 3 + 1.1) + S[k + 1] * thick, x = c * rad, y = s * rad * 0.96, z = S[k + 2] * thick * 1.5 + 0.9 * s * c, zz = z * 0.93 - x * 0.36;
    o[0] = x * 0.93 + z * 0.36; o[1] = y * 0.9 - zz * 0.42; o[2] = zz * 0.9 + y * 0.42;
    const a = (S[k + 8] + t * S[k + 6]) * 0.5, h = Math.sin(a); o[3] = S[k + 3] * h; o[4] = S[k + 4] * h; o[5] = S[k + 5] * h; o[6] = Math.cos(a); o[7] = o[8] = S[k + 7] * (mobile ? 0.92 : 1);
  };
  return L;
}
export default {
  id: "noise", still: 0,
  steps: (n, red, mobile) => [{ L: layoutNoise(n, red, mobile), loose: true }],
  camera: (t, { aspect, mobile }) => rig(mobile
    ? { dir: [0, 0.06, 1], look: [0, 0, 0], width: 8.4, height: 16.5, shift: [0, 0.245], near: 2.2, clear: 1 }
    : { dir: [0, 0.06, 1], look: [0, 0, 0], width: 20.5, height: 13, shift: [0.285, 0.03], near: 2.2, clear: 1 }, aspect),
};
