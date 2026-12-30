// Части 2–3. Лента V, нырок в её левое плечо, отбор четырьмя волнами и вылет на свет. Геометрия и камера — src/tunnel/ribbon.js.
import { PEEL, PEEL_SPREAD, clearPath, layoutPeel, layoutRibbon, peelDelays, stage } from "../tunnel/ribbon.js";
import { clamp, ease, mix } from "../kit.js";
// Ход частей → ход stage(): V стоит до HOLD, на границе частей камера у входа, отбор идёт на SIFT, дальше вылет.
const HOLD = 0.5, DOOR = 0.3, SIFT = [0.2, 0.8];
const inForm = (t) => clamp((t - HOLD) / (1 - HOLD)) * DOOR;
const inTunnel = (t) => (t < SIFT[0] ? mix(DOOR, PEEL[0], t / SIFT[0]) : t < SIFT[1] ? mix(PEEL[0], PEEL[1], (t - SIFT[0]) / (SIFT[1] - SIFT[0])) : mix(PEEL[1], 1, (t - SIFT[1]) / (1 - SIFT[1])));
/** Ход тоннеля → ход stage(): по нему main.js ставит слова и заголовок. */
export const stageAt = inTunnel;
let V;
function camera(t, { aspect, mobile }) {
  const S = stage(t, aspect, mobile), c = S.camera, out = ease(clamp((t - 0.78) / 0.05)), open = ease(clamp((t - 0.75) / 0.05)) * (1 - ease(clamp((t - 0.97) / 0.03)));
  return { p: c.p, q: c.q, fov: c.fov, shift: c.shift, focus: c.focus, bg: c.bg, fog: S.fog, near: S.near, light: S.light, beam: c.beam,
    inside: S.inside, open: S.open, group: { ...S.object, eye: c.p, open: S.open, inside: S.inside }, clear: Math.max(1 - clamp((t - 0.02) / 0.1), ease(clamp((t - 0.92) / 0.08))), push: Math.max(out, open), hole: mobile ? [1, 0.42, open] : [0.74, 0.6, open], parallax: mix(1, 0.25, S.inside) };
}
export const form = {
  id: "form", still: 0.45, blend: 0.4,
  steps(n, red, mobile) { V = layoutRibbon(n, red, mobile); V.group = clearPath; V.shade = () => 0.38; return [{ L: V, from: 0, to: 0.48, spread: 0.55, lift: 1.1, delay: (i, r) => clamp((V.p[i * 3 + 1] + 4.5) / 9) * 0.6 + r() * 0.4 }]; },
  camera: (t, env) => camera(inForm(t), env),
};
export const tunnel = {
  id: "tunnel", still: 0.5, stillAt: (t) => (inTunnel(t) > 0.784 ? 0.84 : 0.5), text: [0, 0.985],
  steps(n, red, mobile) {
    const L = layoutPeel(n, red, mobile, V), wait = peelDelays(V, n, red), seed = Float32Array.from({ length: n }, (_, i) => (i * 2.39996) % 6.2832); L.group = clearPath; L.fold = V.fold; L.shade = () => 0.38;
    L.live = new Uint8Array(n).fill(1, red); // красные остаются в стене, остальные медленно плывут вокруг оси
    L.at = (i, t, o) => { const p = i * 3, q = i * 4, a = seed[i] + t * 0.16, h = Math.sin(seed[i] * 7) * t * 0.12, s = Math.sin(h), c = Math.cos(h), x = L.q[q], y = L.q[q + 1], z = L.q[q + 2], w = L.q[q + 3]; o[0] = L.p[p] + Math.sin(a) * 0.22; o[1] = L.p[p + 1] + Math.cos(a * 0.8) * 0.22; o[2] = L.p[p + 2]; o[3] = x * c - z * s; o[4] = y * c + w * s; o[5] = z * c + x * s; o[6] = w * c - y * s; o[7] = L.s[i * 2]; o[8] = L.s[i * 2 + 1]; };
    return [{ L, from: SIFT[0], to: SIFT[1], spread: PEEL_SPREAD, lift: 0, keep: red, out: V.out, delay: (i) => wait[i] }];
  },
  camera: (t, env) => camera(inTunnel(t), env),
};
