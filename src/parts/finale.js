// Часть 5. Слово VECTA на месте логотипа подвала. Расстановка, поза и волна — из src/finale/footer-word.js; здесь связь с движком.
import { Quaternion, Vector3 } from "three";
import { createFooterWave, footerCamera, lastPlate, layoutFooterWord } from "../finale/footer-word.js";
import { clamp } from "../kit.js";
const BUILT = 0.84;                               // доля прокрутки, к которой слово собрано
let L, wave, last = 0, landed = false;
export default {
  id: "finale", still: 1,
  steps(n, red, mobile) {
    L = layoutFooterWord(n, red, mobile); wave = createFooterWave(L); L.angle = wave.angle; L.shade = () => 0.05;
    // последняя красная пластина ждёт у зрителя и садится в остриё V
    const i0 = L.last, p = L.p.slice(i0 * 3, i0 * 3 + 3), q = L.q.slice(i0 * 4, i0 * 4 + 4), s = L.s.slice(i0 * 2, i0 * 2 + 2);
    L.live = new Uint8Array(n); L.live[i0] = 1;
    L.at = (i, t, o) => { const f = lastPlate(last), w = clamp(last / 0.12), c = Math.cos(f.spin / 2), k = Math.sin(f.spin / 2); o[0] = p[0] + f.x; o[1] = p[1] + f.y; o[2] = p[2] + f.z; if (f.spin < 0.01) o.set(q, 3); else { o[3] = k * 0.6; o[4] = k * 0.8; o[5] = 0; o[6] = c; } o[7] = s[0] * w; o[8] = s[1] * w; };
    return [{ L, from: 0, to: BUILT, spread: 0.6, lift: 1.1, quiet: true, delay: (i) => L.delay[i] }];
  },
  camera(t, env) {
    const e = clamp(t / BUILT), a = env.from, c = footerCamera(e, env.slot, { w: env.W, h: env.H }, { p: new Vector3(...a.p), q: new Quaternion(...a.q), fov: a.fov, shift: a.shift, focus: a.focus }, env.lag);
    return { p: c.p.toArray(), q: c.q.toArray(), fov: c.fov, shift: c.shift, focus: c.focus, clear: 1 - clamp((e - 0.9) / 0.1), ceil: 0.42 - 0.34 * clamp((t - 0.24) / 0.1), lift: clamp(t / 0.08) * (1 - clamp((e - 0.94) / 0.06)), bg: 1 - clamp((t - 0.045) / 0.05), glaze: Math.max(a.glaze ?? 0, clamp((e - 0.1) / 0.4)), parallax: 1 - clamp(e / 0.55) };
  },
  /** Каждый кадр до камеры: посадка последней пластины и волна. at — курсор в пикселях окна или null. */
  frame({ t, time, landing, at, slot }) {
    last = landing; const ready = t > BUILT * 0.97, down = last > 0.985 && ready;
    if (down && !landed) wave.sweep(time); if (down || last < 0.6) landed = down;
    if (at && ready) wave.move(((at.x - slot.x) / slot.w - 0.5) * 17.2, (0.5 - (at.y - slot.y) / slot.h) * 5.16, time);
    wave.update(time);
  },
};
