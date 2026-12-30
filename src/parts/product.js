// Часть 4½. Продукт: стена-табло, образ раздела складывает волна переворотов. Стена — src/product/wall.js, тексты — src/product/product.js.
import { clamp, rig } from "../kit.js";
import { layoutWall } from "../product/wall.js";
let L;
export default {
  id: "product", still: 0.6, lead: 0, blend: 0.3,
  steps(n, red, mobile) { L = layoutWall(n, red, mobile); return [{ L, from: -0.08, to: 0.3, spread: 0.6, lift: 1.5, delay: (i, r) => clamp((L.p[i * 3] + 7) / 14) * 0.7 + r() * 0.3 }]; },
  /** Образ раздела k (0…5). instant — без волны, для режима без движения. */
  select: (k, instant) => L.select(k, instant),
  camera: (t, { aspect, mobile }) => rig(mobile
    ? { clear: 1 - clamp((t - 0.32) / 0.1), lift: 1 - clamp((t - 0.32) / 0.1), low: 1, dir: [-0.1, -0.03, 1], look: [0, 0.35, 0.2], width: 9.7, height: 19.6, shift: [0, 0.22], bg: 1, glaze: 1, near: 0.8 }
    : { clear: 1 - clamp((t - 0.32) / 0.1), lift: 1 - clamp((t - 0.32) / 0.1), low: 1, dir: [-0.34 + t * 0.12, 0.07, 1], look: [0, 0, 0.3], width: 17.6, height: 11.9, shift: [0.222, 0], bg: 1, glaze: 1, near: 0.7, parallax: 1.5 }, aspect),
};
