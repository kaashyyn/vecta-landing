// Данные и геометрия графика: чистые функции без WebGL. Высота считается от нуля, null — разрыв, а не ноль.
export const SCALE = 6, PITCH = 3.1, SIDE = 0.16, WIDTH = 0.54, THICK = 0.09, KINDS = ["organic", "ad"];
export const LANE = { organic: 0.33, ad: -0.33 }, ROD = { organic: 0.1, ad: -0.1 }; // ленты рядом, опоры почти на одной линии
export const xAt = (kind, m, months) => (m - (months - 1) / 2) * PITCH + (kind === "organic" ? SIDE : -SIDE);
/** Непрерывные отрезки ряда: [первый месяц, последний]. */
export function runsOf(v) { const out = []; v.forEach((x, i) => { if (x == null) return; if (i && v[i - 1] != null) out.at(-1)[1] = i; else out.push([i, i]); }); return out; }
/** Монотонный кубический сплайн: между месяцами не появляется выдуманных пиков. */
export function valueAt(v, t, [a, b]) {
  if (a === b) return v[a]; const i = Math.min(b - 1, Math.max(a, Math.floor(t))), x = Math.min(1, Math.max(0, t - i)), d = (k) => v[k + 1] - v[k];
  const slope = (k) => { if (k === a) return d(a); if (k === b) return d(b - 1); const p = d(k - 1), q = d(k); return p * q <= 0 ? 0 : (2 * p * q) / (p + q); };
  const m0 = slope(i), m1 = slope(i + 1), x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * v[i] + (x3 - 2 * x2 + x) * m0 + (3 * x2 - 2 * x3) * v[i + 1] + (x3 - x2) * m1;
}
export const pct = (v) => (v == null ? "нет данных" : `${v.toFixed(2).replace(".", ",")}%`);
