// Осевая линия ленты V: геометрия из варианта B без изменений, только края сильнее загнуты внутрь.
export const TOP = 1.2, BOTTOM = -2.05, HALF_TOP = 1.12;
export const CORNER = 0.36, GAP = 0.26, HALF_WIDTH = 0.255, HALF_THICK = 0.024, CURL = 0.115;

const arm = Math.hypot(HALF_TOP, TOP - BOTTOM);
const down = [HALF_TOP / arm, (BOTTOM - TOP) / arm];
const slope = Math.atan2(-down[1], down[0]);
const straight = arm - CORNER * Math.tan(slope), bend = 2 * slope * CORNER;
const centreY = BOTTOM + CORNER / Math.cos(slope);
export const LENGTH = 2 * straight + bend;           // длина одной ветви
export const FOLD = Math.PI * GAP;                   // длина перегиба наверху
export const TOTAL = 2 * LENGTH + 2 * FOLD;

const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

function outline(t) {
  if (t <= straight) return { p: [-HALF_TOP + down[0] * t, TOP + down[1] * t], d: down };
  if (t >= straight + bend) { const r = LENGTH - t; return { p: [HALF_TOP - down[0] * r, TOP + down[1] * r], d: [down[0], -down[1]] }; }
  const a = -slope + (t - straight) / CORNER;
  return { p: [CORNER * Math.sin(a), centreY - CORNER * Math.cos(a)], d: [Math.cos(a), Math.sin(a)] };
}
function rawCentre(s) {
  s = ((s % TOTAL) + TOTAL) % TOTAL;
  let q, w;
  if (s < LENGTH) { const { p, d } = outline(s); q = [p[0], p[1], GAP]; w = d; }
  else if (s < LENGTH + FOLD) { const { p, d } = outline(LENGTH), a = (s - LENGTH) / GAP; q = [p[0] + d[0] * GAP * Math.sin(a), p[1] + d[1] * GAP * Math.sin(a), GAP * Math.cos(a)]; w = d; }
  else if (s < 2 * LENGTH + FOLD) { const { p, d } = outline(2 * LENGTH + FOLD - s); q = [p[0], p[1], -GAP]; w = d; }
  else { const { p, d } = outline(0), a = (s - 2 * LENGTH - FOLD) / GAP; q = [p[0] - d[0] * GAP * Math.sin(a), p[1] - d[1] * GAP * Math.sin(a), -GAP * Math.cos(a)]; w = d; }
  return { q, w };
}
/** Положение вдоль буквы: 0 — левый верх, LENGTH — правый верх; одинаково для обеих ветвей. */
export function tauOf(s) {
  s = ((s % TOTAL) + TOTAL) % TOTAL;
  if (s < LENGTH) return s;
  if (s < LENGTH + FOLD) return LENGTH + Math.min(s - LENGTH, LENGTH + FOLD - s);
  if (s < 2 * LENGTH + FOLD) return 2 * LENGTH + FOLD - s;
  return -Math.min(s - 2 * LENGTH - FOLD, TOTAL - s);
}
/** Сглаженная рамка: без сглаживания на стыке прямой и сгиба ломается блик. */
export function frame(s) {
  const c = [0, 0, 0], w = [0, 0], SPAN = 0.13, N = 9;
  let sum = 0;
  for (let i = -N; i <= N; i++) {
    const k = (1 + Math.cos((Math.PI * i) / (N + 1))), r = rawCentre(s + (i / N) * SPAN);
    c[0] += r.q[0] * k; c[1] += r.q[1] * k; c[2] += r.q[2] * k; w[0] += r.w[0] * k; w[1] += r.w[1] * k; sum += k;
  }
  return { c: c.map((v) => v / sum), w: norm([-w[1], w[0], 0]) };
}
export function fullFrame(s) {
  const a = frame(s - 0.004), b = frame(s + 0.004), m = frame(s);
  const t = norm([b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]]);
  return { c: m.c, t, w: m.w, o: norm(cross(t, m.w)) };
}
