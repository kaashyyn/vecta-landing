// Часть 5. Слово VECTA в подвале: расстановка по контурам логотипа, поза камеры и волна переворотов.
// Модуль без побочных действий: DOM и сцену не трогает.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { TILE_THICKNESS } from "../tile.js";

// Холст логотипа (BrandMarks.tsx). Место в вёрстке имеет ровно эти пропорции.
export const LOGO = { w: 1000, h: 300 };
export const UNIT = 0.0172;                       // единица логотипа в единицах сцены
const LANES = 4, FILL = 0.985, THICK = 1.6;       // пластин поперёк штриха; заполнение шага; толщина
const TOP = 4.69, BASE = 299.21, TAN = Math.tan(Math.PI / 12), FOV = 30;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Места пластин лицевого слоя: [x, y, поворот, шаг, буква, скос] в координатах логотипа. */
export function logoSlots() {
  const out = [];
  // Полоса: дорожки вдоль a→b; крайние пластины каждой дорожки встают точно в границы области inside.
  const band = (letter, a, b, width, inside = () => true) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / len, ty = (b[1] - a[1]) / len, w = width / LANES;
    for (let k = 0; k < LANES; k++) {
      const o = (k - (LANES - 1) / 2) * w, at = (d) => [a[0] + tx * d - ty * o, a[1] + ty * d + tx * o];
      let d0 = null, d1 = 0; for (let d = -30; d <= len + 30; d += 0.25) if (inside(...at(d))) { d0 ??= d; d1 = d; }
      if (d0 == null || d1 - d0 < w * 0.45) continue;
      const m = Math.max(1, Math.round((d1 - d0) / w)), step = (d1 - d0) / m;
      for (let j = 0; j < m; j++) { const [x, y] = at(d0 + (j + 0.5) * step); out.push([x, y, Math.atan2(-ty, tx), Math.min(w, step), letter]); }
    }
  };
  const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, inY = (y) => y >= TOP && y <= BASE;
  // Наклонный штрих V и A: ряды параллельны строке, пластины скошены по штриху — торцы и кромки совпадают с контуром.
  const slope = 114.92 / (BASE - TOP), ROWS = 24, row = (BASE - TOP) / ROWS, lane = 49.09 / LANES;
  const leg = (letter, x0, dir, inside) => { for (let j = 0; j < ROWS; j++) for (let k = 0; k < LANES; k++) { const y = TOP + (j + 0.5) * row, x = x0 + dir * slope * (y - TOP) + (k + 0.5) * lane; if (inside(x, y)) out.push([x, y, 0, Math.min(row, lane), letter, -dir * slope]); } };
  // V
  // где плечи сошлись (низ V, верх A), ряд делится поровну между внешними кромками, скос плавно меняет знак
  const joint = (letter, left, right, dir, from, to) => { for (let j = from; j < to; j++) { const y = TOP + (j + 0.5) * row, a = left(y), w = right(y) - a, m = Math.max(2, Math.round(w / lane)); for (let k = 0; k < m; k++) { const f = (k + 0.5) / m; out.push([a + f * w, y, 0, Math.min(row, w / m), letter, dir * slope * (2 * f - 1)]); } } };
  const open = 17; // рядов, где между плечами V есть просвет; у A — где он уже начался
  leg(0, 0, 1, (x, y) => y < TOP + open * row); leg(0, 211.54, -1, (x, y) => y < TOP + open * row && x < 252);
  joint(0, (y) => slope * (y - TOP), (y) => 260.63 - slope * (y - TOP), 1, open, ROWS);
  // E
  band(1, [271.72, TOP], [271.72, BASE], 45.58, rect(248, TOP, 295, BASE));
  for (const [y, x1] of [[24.75, 418.4], [147.47, 414.6], [279.15, 418.4]]) band(1, [294.51, y], [x1, y], 40.13, rect(294.51, 0, x1, 300));
  // C: дорожки между внешним и внутренним контуром
  const outer = [[626.81, 8.19, 611.61, 2.74, 590.19, 0.79, 559.41, 0.79], [559.41, 0.79, 459.29, 0.79, 414.49, 66.63, 414.49, 153.12], [414.49, 153.12, 414.49, 245.06, 466.69, 299.21, 559.41, 299.21], [559.41, 299.21, 593.7, 299.21, 609.28, 297.26, 627.59, 288.69]];
  const inner = [[626.81, 42.86, 603.6, 42.86, 580.3, 42.86, 557.07, 42.86], [557.07, 42.86, 496.3, 42.86, 465.13, 74.42, 465.13, 153.11], [465.13, 153.11, 465.13, 231.8, 512.27, 257.13, 558.63, 257.13], [558.63, 257.13, 581.6, 257.13, 604.6, 257.13, 627.59, 257.13]];
  const bez = (c, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t; return [a * c[0] + b * c[2] + d * c[4] + e * c[6], a * c[1] + b * c[3] + d * c[5] + e * c[7]]; };
  for (let k = 0; k < LANES; k++) {
    const pts = [], f = (k + 0.5) / LANES; let len = 0;
    for (let s = 0; s < 4; s++) for (let j = s ? 1 : 0; j <= 80; j++) { const a = bez(outer[s], j / 80), b = bez(inner[s], j / 80), p = [mix(a[0], b[0], f), mix(a[1], b[1], f), Math.hypot(a[0] - b[0], a[1] - b[1]) / LANES]; if (pts.length) len += Math.hypot(p[0] - pts.at(-1)[0], p[1] - pts.at(-1)[1]); pts.push([...p, len]); }
    const m = Math.round(len / 11.2), step = len / m; let j = 1;
    for (let n = 0; n < m; n++) { const d = (n + 0.5) * step; while (pts[j][3] < d) j++; const a = pts[j - 1], b = pts[j], t = (d - a[3]) / (b[3] - a[3]); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t), Math.atan2(a[1] - b[1], b[0] - a[0]), Math.min(step, mix(a[2], b[2], t) * 1.03), 2, Math.tan(Math.atan2(a[1] - b[1], b[0] - a[0])) * ease(clamp(1 - Math.min(d, len - d) / 45))]); } // у торцов скос делает срез вертикальным, как в контуре
  }
  // T
  band(3, [635.36, 24.75], [815.35, 24.75], 40.13, rect(635.36, 0, 815.35, 300)); band(3, [725.55, 44.82], [725.55, BASE], 45.58, rect(702, 44.82, 749, BASE));
  // A
  leg(4, 855.08, -1, (x, y) => y > TOP + 7 * row && x > 746); leg(4, 835.99, 1, (x, y) => y > TOP + 7 * row);
  joint(4, (y) => 855.08 - slope * (y - TOP), (y) => 885.08 + slope * (y - TOP), -1, 0, 7);
  band(4, [780, 219.15], [960, 219.15], 40.13, (x, y) => x > 855.08 - slope * (y - TOP) + 49.09 && x < 885.08 + slope * (y - TOP) - 49.09);
  return out;
}

/** Расстановка. Все n пластин заняты: лицо — белые, сердцевина V — отобранные красные.
 *  Дополнительно: delay (0…1, порядок сборки), shear (скос по X на единицу Y), front (индексы лицевого слоя), last (последняя красная пластина). */
export function layoutFooterWord(n, red, mobile = false) {
  const L = { p: new Float32Array(n * 3), q: new Float32Array(n * 4), s: new Float32Array(n * 2), used: new Uint8Array(n).fill(1), delay: new Float32Array(n), shear: new Float32Array(n), front: [], last: 0 };
  const r = rng(71), slots = logoSlots(), F = slots.length, e = new Euler(), q = new Quaternion();
  // место последней пластины — остриё V
  let tip = 0; slots.forEach((s, i) => { if (s[4] === 0 && Math.hypot(s[0] - 129.9, s[1] - 290) < Math.hypot(slots[tip][0] - 129.9, slots[tip][1] - 290)) tip = i; });
  const places = []; for (let k = 0; places.length < n; k++) for (let i = 0; i < F && places.length < n; i++) places.push([i, k]);
  const whites = shuffle([...Array(n - red).keys()].map((i) => i + red), r), reds = [...Array(Math.max(0, red - 1)).keys()].map((i) => i + 1);
  const core = places.filter(([i, k]) => k > 0 && slots[i][4] === 0), taken = new Set(core.slice(0, reds.length));
  for (const place of places) {
    const [slot, k] = place, [x, y, rot, pitch, letter, shear = 0] = slots[slot];
    const i = k === 0 && slot === tip ? 0 : taken.has(place) ? reds.pop() : whites.pop() ?? reds.pop(); if (i == null) continue;
    const s = pitch * FILL * UNIT, t = s * THICK, half = (t * TILE_THICKNESS) / 2;
    e.set((r() - 0.5) * 0.03, (r() - 0.5) * 0.03, rot); q.setFromEuler(e);
    L.p.set([(x - LOGO.w / 2) * UNIT, (LOGO.h / 2 - y) * UNIT, -half - k * 11 * UNIT * THICK * TILE_THICKNESS * 1.06 - (letter === 4 || letter === 0 ? (x % 1) * 0.004 : 0)], i * 3);
    L.q.set([q.x, q.y, q.z, q.w], i * 4); L.s.set([s, t], i * 2); L.shear[i] = shear;
    L.delay[i] = clamp((x / LOGO.w) * 0.72 + (k === 0 ? 0.16 : 0) + r() * 0.12); if (k === 0) L.front.push(i);
  }
  return L;
}

/** Поза камеры. e: 0 — поза предыдущей части (from), 1 — слово точно в месте slot.
 *  slot {x,y,w,h} и view {w,h} — пиксели окна; mouse {x,y} −1…1. Возвращает {p,q,fov,shift,focus,bg}.
 *  Лицевая плоскость слова (z = 0) перпендикулярна взгляду, поэтому совпадение с вёрсткой точное;
 *  курсор двигает камеру, а shift возвращает лицо на место — меняются только видимые грани. */
export function footerCamera(e, slot, view, from, mouse = { x: 0, y: 0 }) {
  const px = slot.w / (LOGO.w * UNIT), d = view.h / (2 * TAN * px), cx = mouse.x * 2.6, cy = 1.5 - mouse.y * 1.1;
  const to = { p: new Vector3(cx, cy, d), q: new Quaternion(), fov: FOV, focus: d, bg: "#0D1215",
    shift: [(slot.x + slot.w / 2 + cx * px) / view.w - 0.5, (slot.y + slot.h / 2 - cy * px) / view.h - 0.5] };
  if (e >= 1 || !from) return to; const k = ease(clamp(e / 0.55)); // камера приходит раньше пластин
  return { p: from.p.clone().lerp(to.p, k), q: from.q.clone().slerp(to.q, k), fov: mix(from.fov, FOV, k), focus: mix(from.focus, d, k), bg: to.bg, shift: [mix(from.shift[0], to.shift[0], k), mix(from.shift[1], to.shift[1], k)] };
}

/** Смещение последней пластины: летит от зрителя к острию V. */
export const lastPlate = (t) => { const u = 1 - ease(t); return { x: u * 2.4, y: u * u * 2.6, z: u * 11, spin: u * 7 }; };

/** Волна переворотов. Белое лицо → красная изнанка → снова лицо. */
export function createFooterWave(L) {
  const hits = [], home = L.front.filter((i) => i !== L.last), angle = new Float32Array(L.used.length); let px = 1e9, py = 1e9, live = false;
  const hit = (x, y, t, reach, speed, hold) => { hits.push({ x, y, t, reach, speed, hold }); if (hits.length > 14) hits.shift(); live = true; };
  return {
    angle, get live() { return live; },
    /** Курсор в координатах слова: новый толчок через каждые 0,45 единицы пути. */
    move(x, y, t) { if (Math.abs(x) > 9.4 || Math.abs(y) > 3.4) { px = 1e9; return; } if (Math.hypot(x - px, y - py) < 0.45) return; px = x; py = y; hit(x, y, t, 1.25, 4.2, 0.55); },
    /** Большая волна от острия V через всё слово. */
    sweep(t) { hit(L.p[L.last * 3], L.p[L.last * 3 + 1], t, 40, 13, 0.34); },
    update(t) {
      if (!live) return false; while (hits.length && t - hits[0].t > (hits[0].reach > 9 ? 3.2 : 2.2)) hits.shift();
      for (const i of home) {
        let best = 0; const x = L.p[i * 3], y = L.p[i * 3 + 1];
        for (const h of hits) { const d = Math.hypot(x - h.x, y - h.y); if (d > h.reach) continue; const fade = h.reach > 9 ? 1 : 1 - (d / h.reach) ** 2 * 0.7, a = t - h.t - d / h.speed; if (a <= 0) continue; const on = ease(clamp(a / 0.34)) - ease(clamp((a - 0.34 - h.hold * fade) / 0.5)); if (on > best) best = on; }
        angle[i] = best * Math.PI;
      }
      live = hits.length > 0; return true;
    },
  };
}
