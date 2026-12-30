// Продукт: стена-табло. Белая пластина лицом — фарфор, изнанкой (glaze = 1) — красная эмаль.
// Образ раздела — цвет и высота рельефа в каждой клетке. Без DOM.
import { Matrix4, Quaternion, Vector3 } from "three";
import { clamp, ease, make, mix, rng } from "../kit.js";
// ---------- рисунок: расстояния до фигур, x и y примерно −1…1, внутри меньше нуля
const hyp = Math.hypot, { min, max, abs, cos, sin, sqrt } = Math;
const circle = (x, y, r) => hyp(x, y) - r;
const box = (x, y, w, h, r) => { const a = abs(x) - w + r, b = abs(y) - h + r; return hyp(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; };
const seg = (x, y, ax, ay, bx, by, r) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return hyp(x - ax - dx * t, y - ay - dy * t) - r; };
const poly = (x, y, P) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, e] = P[j], ex = c - a, ey = e - b, wx = x - a, wy = y - b, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); const p = y >= b, q = y < e, k = ex * wy > ey * wx; if ((p && q && k) || (!p && !q && !k)) s = -s; } return s * sqrt(d); };
/** Скруглённый рельеф: от нуля на кромке до height на глубине round. */
const dome = (d, height, round) => { const k = clamp(-d / round); return d < 0 ? height * sqrt(1 - (1 - k) ** 2) : 0; };
/** Дашборд: стрелка роста над рельефом. */
function trend(x, y) {
  const P = [[-0.95, -0.42], [-0.42, 0.06], [-0.06, -0.2], [0.62, 0.52]], T = 0.115;
  let d = poly(x, y, [[0.94, 0.86], [0.34, 0.74], [0.82, 0.26]]) - 0.05, top = 0.52;
  for (let i = 0; i < 3; i++) { d = min(d, seg(x, y, ...P[i], ...P[i + 1], T)); if (x >= P[i][0] && x <= P[i + 1][0]) top = mix(P[i][1], P[i + 1][1], (x - P[i][0]) / (P[i + 1][0] - P[i][0])); }
  return d < 0 ? [1, dome(d, 0.95, 0.12)] : [0, d < 0.05 ? 0 : dome(max(y - top + 0.24, -0.86 - y, abs(x) - 0.93), 0.42, 0.1)];
}
/** Блогеры: один выбран из многих. */
function people(x, y) {
  const bust = (x, y) => min(circle(x, y - 0.4, 0.3), max(box(x, y + 0.72, 0.58, 0.62, 0.5), -0.8 - y)), front = bust(x, y + 0.04), k = 0.8;
  return front < 0 ? [1, dome(front, 1.15, 0.24)] : [0, front < 0.085 ? 0 : dome(bust((abs(x) - 0.68) / k, (y - 0.16) / k) * k, 0.62, 0.2)];
}
/** Content Hub: стопка публикаций с видео сверху. */
function media(x, y) {
  const card = (o, turn) => { const c = cos(turn), s = sin(turn), X = x + 0.14 - o, Y = y + 0.14 - o; return [X * c - Y * s, X * s + Y * c]; }, [u, v] = card(0, -0.1), top = box(u, v, 0.7, 0.7, 0.2);
  if (top < 0) { const p = poly(u, v, [[-0.2, 0.31], [-0.2, -0.31], [0.34, 0]]) - 0.055; return p < 0 ? [0, 0.72 + dome(p, 0.5, 0.12)] : [1, p < 0.05 ? 0.5 : dome(top, 0.72, 0.1)]; }
  const b = box(...card(0.2, 0.03), 0.7, 0.7, 0.2), d = box(...card(0.4, 0.15), 0.7, 0.7, 0.2); return [0, top < 0.06 ? 0 : b < 0 ? dome(b, 0.5, 0.09) : b < 0.05 ? 0 : dome(d, 0.32, 0.09)];
}
/** Brand Manager: проверенный отчёт — лист с зажимом и отметка. */
function report(x, y) {
  const tick = min(seg(x, y, -0.36, -0.14, -0.06, -0.44, 0.115), seg(x, y, -0.06, -0.44, 0.62, 0.36, 0.115)), clip = min(box(x + 0.08, y - 0.84, 0.3, 0.13, 0.08), circle(x + 0.08, y - 0.96, 0.13));
  if (tick < 0) return [1, 0.42 + dome(tick, 0.7, 0.11)]; if (clip < 0) return [1, 0.4 + dome(clip, 0.4, 0.09)];
  return [0, tick < 0.055 || clip < 0.05 ? 0.12 : dome(box(x + 0.08, y + 0.02, 0.68, 0.9, 0.1), 0.46, 0.08)];
}
/** Бренды: упоминание. */
function mention(x, y) {
  const T = 0.105, a = Math.atan2(y, x), d = min(abs(circle(x + 0.05, y, 0.3)) - T, seg(x, y, 0.28, 0.34, 0.28, -0.12, T), y <= -0.12 ? abs(hyp(x - 0.545, y + 0.12) - 0.265) - T : 9, a > -0.16 || a < -0.98 ? abs(circle(x, y, 0.82)) - T : 9, circle(x - 0.82 * cos(-0.98), y - 0.82 * sin(-0.98), T));
  return [d < 0 ? 1 : 0, dome(d, 0.95, 0.105)];
}
/** AI Анализ: разговор с Vecta AI. */
function talk(x, y) {
  const star = (x, y, r) => ((abs(x) ** 0.56 + abs(y) ** 0.56) ** (1 / 0.56) - r) * 0.5, s = min(star(x + 0.1, y - 0.14, 0.6), star(x - 0.47, y - 0.47, 0.27)), bubble = min(box(x, y - 0.14, 0.94, 0.72, 0.36), poly(x, y, [[-0.62, -0.4], [-0.08, -0.5], [-0.62, -0.98]]) - 0.03);
  return bubble >= 0 ? [0, 0] : s < 0 ? [0, 0.75 + dome(s, 0.6, 0.09)] : [1, s < 0.02 ? 0.55 : dome(bubble, 0.8, 0.2)];
}
const IMAGES = [trend, people, media, report, mention, talk], KEYS = ["h", "nx", "ny", "a"];
const LIFT = 0.55, FLIP = 0.62, SPREAD = 0.8;    // вылет в волне; секунды переворота; секунды, за которые волна проходит стену
/** Белые — стена, красные — её торец у левого края. L.select(k, сразу) меняет образ. */
export function layoutWall(n, red, mobile) {
  // side — сдвиг стены вправо, чтобы она не заходила под текст
  const L = make(n), r = rng(404), cols = mobile ? 38 : 58, rows = mobile ? 39 : 68, pitch = mobile ? 0.3 : 0.212, side = mobile ? 0 : 0.85, scale = mobile ? 4.35 : 4.75, s = pitch * 0.95, t = pitch * 1.25;
  let cells = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells.push([(i - (cols - 1) / 2) * pitch + side, ((rows - 1) / 2 - j) * pitch, min(i, cols - 1 - i, j, rows - 1 - j) + r() * 3.2]);
  cells = cells.sort((a, b) => b[2] - a[2]).slice(0, n - red); const M = cells.length, base = (x) => -0.014 * x * x; // рваный край и лёгкий изгиб
  const maps = IMAGES.map((f) => {
    const m = { h: new Float32Array(M), nx: new Float32Array(M), ny: new Float32Array(M), a: new Float32Array(M), o: new Float32Array(M) }, e = pitch * 0.7, E = pitch * 2, H = (x, y) => f(x / scale, y / scale)[1];
    cells.forEach(([x, y], i) => { const [color, h] = f(x / scale, y / scale); let ax = ((H(x - e, y) - H(x + e, y)) / (2 * e)) * 0.55, ay = ((H(x, y - e) - H(x, y + e)) / (2 * e)) * 0.55; const q = max(1, hyp(ax, ay) / 0.75);
      m.h[i] = h; m.nx[i] = ax / q + 0.028 * x; m.ny[i] = ay / q; m.a[i] = color * Math.PI; m.o[i] = clamp(1 - max(0, (H(x + E, y) + H(x, y + E) + H(x + E * 0.7, y + E * 0.7) + H(x - E, y) * 0.5 + H(x, y - E) * 0.5) / 4 - h) * 1.15, 0.34, 1); });
    return m; });
  const now = {}, was = {}; for (const k of KEYS) { now[k] = maps[0][k].slice(); was[k] = maps[0][k].slice(); }
  const wait = new Float32Array(M), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), basis = new Matrix4(), q = new Quaternion(), half = new Quaternion(), out = new Float32Array(9); let to = maps[0], start = 0, armed = false;
  L.live = new Uint8Array(n); L.occ = new Float32Array(n).fill(1); L.current = 0;
  const pose = (i, tilt, lift, o) => { // пластина лежит на рельефе и повёрнута вокруг своей горизонтали
    const [x, y] = cells[i]; Z.set(now.nx[i], now.ny[i] + tilt, 1).normalize(); X.set(1, 0, 0).addScaledVector(Z, -Z.x).normalize(); Y.crossVectors(Z, X); q.setFromRotationMatrix(basis.makeBasis(X, Y, Z)); half.set(sin(now.a[i] / 2), 0, 0, cos(now.a[i] / 2)); q.multiply(half);
    o[0] = x; o[1] = y; o[2] = base(x) + now.h[i] + lift; o[3] = q.x; o[4] = q.y; o[5] = q.z; o[6] = q.w; o[7] = s; o[8] = t; };
  const settle = (i, o = out) => { const j = i + red; for (const k of KEYS) now[k][i] = to[k][i]; pose(i, 0, 0, o); for (let c = 0; c < 3; c++) L.p[j * 3 + c] = o[c]; for (let c = 0; c < 4; c++) L.q[j * 4 + c] = o[3 + c]; L.s[j * 2] = s; L.s[j * 2 + 1] = t; L.used[j] = 1; L.occ[j] = to.o[i]; L.live[j] = 0; };
  for (let i = 0; i < M; i++) settle(i);
  const rim = [...cells].sort((a, b) => a[0] - b[0]); for (let i = 0; i < red; i++) { const [x, y] = rim[i % Math.ceil(red / 2)], d = i < red / 2 ? 1 : 2; L.p.set([x - 0.05 * d, y, base(x) - d * pitch * 0.5], i * 3); L.q[i * 4 + 3] = 1; L.s.set([s, t], i * 2); L.used[i] = 1; }
  L.at = (j, time, o) => {
    if (armed) { start = time; armed = false; } const i = j - red, u = clamp((time - start - wait[i]) / FLIP); if (u >= 1) return settle(i, o);
    const e = ease(u), swell = sin(u * Math.PI), a = was.a[i], b = to.a[i], turn = b < a ? b + 2 * Math.PI : b; now.a[i] = mix(a, turn, e); for (const k of ["h", "nx", "ny"]) now[k][i] = mix(was[k][i], to[k][i], e);
    L.occ[j] = mix(L.occ[j], to.o[i], 0.1); const same = turn === a; pose(i, same ? swell * 0.55 : 0, swell * LIFT * (same ? 0.4 : 1), o);
  };
  L.select = (k, instant) => {
    if (k === L.current && !instant) return; const back = k < L.current ? -1 : 1; L.current = k; to = maps[k]; if (instant) { for (let i = 0; i < M; i++) settle(i); return; }
    for (let i = 0; i < M; i++) { for (const f of KEYS) was[f][i] = now[f][i]; was.a[i] %= 2 * Math.PI; wait[i] = clamp(((cells[i][0] * back) / (cols * pitch)) * 0.8 - (cells[i][1] / (rows * pitch)) * 0.2 + 0.5) * SPREAD + r() * 0.07; L.live[i + red] = 1; } armed = true;
  };
  return L;
}
