// Часть 4. График ER: пластины выкладывают белую поверхность и приносят цвет в две гладкие ленты на опорах.
// Объектив длинный, ленты рядом, опоры от одной линии: высота на экране пропорциональна значению.
import { Quaternion, Vector3 } from "three";
import { TILE_THICKNESS, clamp, ease, euler, make, mix, put, rng } from "../kit.js";
import { KINDS, LANE, PITCH, SCALE, THICK, WIDTH, runsOf, valueAt, xAt } from "../chart/data.js";
import { createRibbons } from "../chart/ribbons.js";
/** Прогресс части: ленты рисуются на DRAW, стоят, на FOLD уходят и отдают пластины следующей части. */
export const DRAW = [0.3, 0.58], FOLD = [0.86, 0.97];
export const ui = { active: -1 }; // месяц под курсором, пишет chart/ui.js
let hot = [], shown = null;
export function layoutChart(n, red, mobile, stats) {
  const L = make(n), r = rng(33), months = stats.months.length, sites = { organic: [], ad: [] }; let ad = red, organic = 0;
  // Пластины внутри лент: по ним лента растёт и на них распадается.
  for (const kind of KINDS) for (const run of runsOf(stats[kind])) for (let t = run[0] + 0.09; t <= run[1] - 0.08 || t === run[0] + 0.09; t += 0.15) sites[kind].push([t, run]);
  for (const kind of KINDS) for (let c = 0; c < 3; c++) for (const [t, run] of sites[kind]) {
    const h = (q) => valueAt(stats[kind], q, run) * SCALE, a = Math.atan2(h(t + 0.02) - h(t - 0.02), 0.04 * PITCH), i = kind === "organic" ? organic++ : ad++; if (i >= (kind === "organic" ? red : n)) break;
    put(L, i, xAt(kind, t, months), h(t) - THICK / 2, LANE[kind], new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), a).multiply(euler(kind === "organic" ? -Math.PI / 2 : Math.PI / 2, 0, 0)), WIDTH * 0.9, (THICK * 0.55) / TILE_THICKNESS);
  }
  const fed = (i) => i < organic || (i >= red && i < ad);
  // Поверхность: полоса чешуёй. Дальний край загнут вверх, ближний скруглён вниз, слева полоса уходит вниз; красные — на отвороте.
  const x0 = -17, x1 = 21, V = [-3.2, 5.6], free = n - ad - 4, pitch = Math.sqrt(((x1 - x0) * (V[1] - V[0])) / free), cols = Math.floor((x1 - x0) / pitch), rows = Math.floor(free / cols), size = pitch * 1.22;
  const month = new Int8Array(n).fill(-1), across = new Float32Array(n), q = new Quaternion(), bend = new Quaternion(), Z = new Vector3(0, 0, 1);
  const lay = (i, x, v, s) => {
    const FLAT = 3.0, RAD = 1.25; let y = 0, z = v, tilt = 0;
    if (v > FLAT) { const a = Math.min(2.5, (v - FLAT) / RAD); z = FLAT + Math.sin(a) * RAD; y = (Math.cos(a) - 1) * RAD; tilt = a; } else if (v < -1.9) { const k = -1.9 - v; y = k * k * 0.32; tilt = Math.atan(k * 0.64); }
    let roll = 0; if (x < -8.2) { const k = -8.2 - x; y -= k * k * 0.055; roll = Math.atan(k * 0.11); }
    q.copy(bend.setFromAxisAngle(Z, roll)).multiply(euler(-Math.PI / 2 + tilt + 0.1, 0, 0)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.05)); put(L, i, x, y - s * 0.2, z, q, s, s * 0.62);
  };
  let i = ad; for (let c = 0; c < cols && i < n; c++) for (let w = 0; w < rows && i < n; w++) {
    const x = x0 + (c + 0.5 + (w % 2) * 0.5) * pitch, v = V[0] + (w + 0.5) * ((V[1] - V[0]) / rows); lay(i, x, v, size);
    for (let m = 0; m < months; m++) if (Math.abs(x - xAt("organic", m, months) + 0.16) < pitch / 2 && v > -2.2) { month[i] = m; across[i] = Math.abs(v); } i++;
  }
  const rim = red - organic; for (let k = 0; k < rim; k++) { const per = Math.ceil(rim / 3), row = (k / per) | 0; lay(organic + k, x0 + ((k % per) + 0.5 + (row % 2) * 0.5) * ((x1 - x0) / per), V[1] + (row + 0.5) * 0.3, Math.max(size, ((x1 - x0) / per) * 1.12)); }
  L.shade = (j) => (fed(j) ? 0 : 0.35); L.fed = fed; L.month = month; L.across = across; L.angle = new Float32Array(n); L.marked = [...month.keys()].filter((j) => month[j] >= 0); return L;
}
let L;
/** Поза графика при заданном объективе: кадр один и тот же, меняется только расстояние. */
export function chartCamera(t, { aspect, mobile }, fov = 7.6) {
  const yaw = (mobile ? 0.42 : 0.55) - t * 0.035, el = mobile ? 0.3 : 0.35, width = mobile ? 16.6 : Math.max(mix(20.6, 18.4, clamp((aspect - 1.4) / 0.2)), 11.4 * aspect), dir = new Vector3(-Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  const h = width / aspect; fov = Math.max(fov, (Math.atan(h / 2 / 92) * 360) / Math.PI); // дальняя плоскость движка — 120
  const d = h / 2 / Math.tan((fov * Math.PI) / 360), look = new Vector3(0, 2.1, 0);
  const f = dir.clone().negate(), x = f.clone().cross(new Vector3(0, 1, 0)).normalize(), y = x.clone().cross(f), q = quatOf(x, y, dir);
  return { p: look.addScaledVector(dir, d).toArray(), q: q.toArray(), fov, shift: mobile ? [-0.02, 0.235] : [mix(0.135, 0.15, clamp((aspect - 1.4) / 0.2)), 0.07], focus: d, bg: 1, near: Math.max(0.1, d - 26), fog: [d + 22, d + 30], parallax: 0.35, light: { p: [2, 0, 0], size: 17 } };
}
function quatOf(x, y, z) { const w = Math.sqrt(Math.max(0, 1 + x.x + y.y + z.z)) / 2; return new Quaternion((y.z - z.y) / (4 * w), (z.x - x.z) / (4 * w), (x.y - y.x) / (4 * w), w); }
const END_FOV = 30, height = (c) => c.focus * Math.tan((c.fov * Math.PI) / 360);
/** Переход между объективами: точка фокуса, поворот и размер кадра меняются ровно, расстояние следует за ними. */
function dolly(a, b, k) {
  const q = new Quaternion(...a.q).slerp(new Quaternion(...b.q), k), at = (c) => new Vector3(0, 0, -c.focus).applyQuaternion(new Quaternion(...c.q)).add(new Vector3(...c.p)), look = at(a).lerp(at(b), k), fov = Math.exp(mix(Math.log(a.fov), Math.log(b.fov), k)), focus = Math.exp(mix(Math.log(height(a)), Math.log(height(b)), k)) / Math.tan((fov * Math.PI) / 360);
  const s = (n) => mix(a.shift?.[n] ?? 0, b.shift[n], k), fa = a.fog ?? [a.focus + 5, a.focus + 17];
  return { ...b, p: look.addScaledVector(new Vector3(0, 0, 1).applyQuaternion(q), focus).toArray(), q: q.toArray(), fov, focus, shift: [s(0), s(1)], near: Math.max(0.05, Math.min(mix(a.near ?? 0.1, b.near, k), focus * 0.35)), fog: [focus + mix(fa[0] - a.focus, 22, k), focus + mix(fa[1] - a.focus, 30, k)], light: { p: b.light.p.map((v, i) => mix(a.light?.p[i] ?? 0, v, k)), size: mix(a.light?.size ?? 12, b.light.size, k) }, bg: mix(a.bg ?? 1, 1, k), inside: mix(a.inside ?? 0, 0, k), push: mix(a.push ?? 0, 0, clamp(k * 1.5)), lift: b.fov === END_FOV ? clamp((k - 0.5) * 2) : 0, low: b.fov === END_FOV ? clamp((k - 0.5) * 2) : 0, clear: b.fov === END_FOV ? k : 1 - ease(clamp((k - 0.45) / 0.5)), parallax: mix(a.parallax ?? 1, 0.35, k), group: a.group, beam: a.beam && { ...a.beam, k: mix(a.beam.k, 0, k) } };
}
export default {
  id: "chart", text: [0.045, 1], still: 0.7, lead: 0, blend: 0,
  steps(n, red, mobile, { stats }) {
    L = layoutChart(n, red, mobile, stats); const from = -0.14, to = DRAW[1] + 0.02, spread = 0.74, months = stats.months.length, tip = (x) => DRAW[0] + (DRAW[1] - DRAW[0]) * clamp(x / ((months - 1) * PITCH) + 0.5);
    return [{ L, from, to, spread, lift: 0.7, noFlip: true, quiet: true, delay: (i, r) => (L.fed(i) ? clamp(((tip(L.p[i * 3]) - from) / (to - from) - (1 - spread) - 0.03 - r() * 0.05) / spread) : clamp((21 - L.p[i * 3]) / 38) * 0.26 + r() * 0.12) }];
  },
  camera(t, env) {
    if (t < 0.28 && env.from) return dolly(env.from, chartCamera(0.28, env), ease(t / 0.28));
    if (t > FOLD[0]) return dolly(chartCamera(FOLD[0], env), chartCamera(1, env, END_FOV), ease((t - FOLD[0]) / (1 - FOLD[0])));
    return chartCamera(Math.max(t, 0.28), env);
  },
  /** Собственные предметы части. update(t, instant) вызывается каждый кадр (t вне 0…1 — часть не на экране); true — тени надо обновить. */
  objects({ stats, mobile }) {
    const months = stats.months.length, R = createRibbons(stats, mobile); hot = stats.months.map(() => 0); shown = null;
    return { object: R.group, update(t, instant) {
      const draw = clamp((t - DRAW[0]) / (DRAW[1] - DRAW[0])), fold = clamp((t - FOLD[0]) / (FOLD[1] - FOLD[0])), live = t > DRAW[1] && t < FOLD[0], to = draw * (months - 1), from = fold * (months - 1); let change = false;
      hot.forEach((v, i) => { const goal = live && ui.active === i ? 1 : 0, next = instant || Math.abs(goal - v) < 0.004 ? goal : v + (goal - v) * 0.16; if (next !== v) { hot[i] = next; change = true; } });
      if (change) for (const j of L.marked) L.angle[j] = Math.PI * ease(clamp(hot[L.month[j]] * 1.7 - L.across[j] * 0.13));
      const key = `${draw.toFixed(4)} ${fold.toFixed(4)}`; if (!change && key === shown) return false; shown = key;
      R.set(from, to, (i) => Math.min((draw * (months - 0.5) - i) * 2.2 + (i ? 0 : draw * 8), 1 - (fold * months - i) * 1.6), hot); return true;
    } };
  },
};
