// Части 2–3 варианта D: лента V из пластин, тоннель и отбор четырьмя волнами. Модуль без побочных действий.
// Камера почти не движется и не поворачивается: к зрителю наклоняется и налетает сама лента (stage().object).
import { Matrix4, Quaternion, Vector3 } from "three";
import { GAP, HALF_WIDTH, HALF_THICK, CURL, LENGTH, FOLD, TOTAL, fullFrame, tauOf } from "./band.js";
import { rng } from "../kit.js";

export const SCALE = 8.3 / 3.1;                       // единицы B → единицы сцены A
const ARM = Math.hypot(1.12, 3.25), DX = 1.12 / ARM, DY = 3.25 / ARM, STRAIGHT = 2.39 * SCALE;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Точка на оси тоннеля (левое плечо V): u — расстояние от верхнего перегиба, вниз. */
export const axis = (u) => [(-1.12 * SCALE) + DX * u, 1.2 * SCALE - DY * u, 0];

let table;                                            // рамки ленты с мелким шагом, считаются один раз
const frames = () => (table ??= Array.from({ length: 2600 }, (_, i) => fullFrame((i / 2600) * TOTAL)));

/** Раскладывает чешую по одной стороне: каждая колонка шагает по своей длине дуги, поэтому на сгибе нет каши. */
function scales(inner, cols, step, size, r) {
  const F = frames(), out = [], half = HALF_WIDTH * SCALE, n = F.length, edge = 1 - (size * 0.42) / half;
  const point = (f, x) => { const h = (inner ? -1 : 1) * (HALF_THICK * SCALE + 0.012) - CURL * SCALE * x * x; return [0, 1, 2].map((k) => f.c[k] * SCALE + f.w[k] * x * half + f.o[k] * h); };
  for (let c = 0; c < cols; c++) {
    const x = cols === 1 ? 0 : (-1 + (2 * c) / (cols - 1)) * edge; let left = c % 2 ? step * 0.5 : 0, prev = point(F[0], x);
    for (let i = 0; i < n; i++) {
      const f = F[i], p = point(f, x); left -= Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]); prev = p; if (left > 0) continue; left += step;
      const s = (i / n) * TOTAL, tau = tauOf(s) * SCALE, tilt = (2 * CURL * x) / HALF_WIDTH, front = f.o[2] > 0;
      out.push({ p, x, tau, front, inner, size, t: f.t, n: f.o.map((v, k) => v + f.w[k] * tilt), jitter: r() });
    }
  }
  return out;
}

/** Лента V: снаружи белая чешуя, внутри красные и графит (белые пластины спинкой к тоннелю).
 *  Дополнительно: wave[i] — номер фильтра 0…3 (255 — остаётся), along[i] — место вдоль тоннеля 0…1. */
export function layoutRibbon(n, red, mobile) {
  const r = rng(77), L = { p: new Float32Array(n * 3), q: new Float32Array(n * 4), s: new Float32Array(n * 2), used: new Uint8Array(n), wave: new Uint8Array(n).fill(3), along: new Float32Array(n), out: new Float32Array(n * 3), fold: new Uint8Array(n) };
  const outer = mobile ? scales(0, 6, 0.185, 0.262, r) : scales(0, 9, 0.121, 0.18, r), inner = mobile ? scales(1, 4, 0.285, 0.36, r) : scales(1, 5, 0.212, 0.29, r);
  const armEnd = STRAIGHT, total = LENGTH * SCALE;
  // Красные: чуть больше половины стен тоннеля, затем видная снаружи изнанка правого плеча, остаток — где придётся.
  const group = (t) => (t.tau > 0.2 && t.tau < armEnd ? 0 : !t.front && t.tau > total - armEnd ? 1 : 2), quota = [0.6, 0.8, 1];
  let reds = []; shuffle(inner, r); for (const g of [0, 1, 2]) { const list = inner.filter((t) => group(t) === g); reds.push(...list.slice(0, Math.min(Math.floor(list.length * quota[g]), red - reds.length))); }
  if (reds.length < red) { const set = new Set(reds); reds.push(...inner.filter((t) => !set.has(t)).slice(0, red - reds.length)); }
  const chosen = new Set(reds), rest = shuffle([...outer, ...inner.filter((t) => !chosen.has(t))], r).slice(0, n - red), ids = shuffle(Array.from({ length: n - red }, (_, i) => i + red), r);
  const m = new Matrix4(), q = new Quaternion(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), patches = new Map();
  const place = (t, i) => {
    const isRed = i < red, face = isRed ? -1 : 1, lift = (t.inner ? -1 : 1) * 0.17;
    Z.set(...t.n).normalize(); Y.set(...t.t).addScaledVector(Z, -Z.dot(Y)).normalize(); L.out.set([Z.x, Z.y, Z.z], i * 3);
    // нахлёст: каждая пластина чуть приподнята над предыдущей
    X.copy(Z); Z.addScaledVector(Y, lift + (t.jitter - 0.5) * 0.06).normalize(); Y.addScaledVector(Z, -Z.dot(Y)).normalize(); if (face < 0) Z.negate(); X.crossVectors(Y, Z);
    q.setFromRotationMatrix(m.makeBasis(X, Y, Z)); L.p.set(t.p, i * 3); L.q.set([q.x, q.y, q.z, q.w], i * 4); L.s[i * 2] = t.size; L.s[i * 2 + 1] = t.size * 0.62; L.used[i] = 1;
    // волны идут пятнами: внутренняя и внешняя пластина одного места уходят вместе, и в стене открывается проём
    const key = `${Math.floor(t.tau / 0.62)}|${t.front}|${Math.floor((t.x + 1) * 1.25)}`; if (!patches.has(key)) patches.set(key, (r() * 4) | 0);
    L.wave[i] = isRed ? 255 : patches.get(key); L.along[i] = clamp(t.tau / armEnd); L.fold[i] = t.tau < 0.12 ? 1 : 0;
  };
  reds.forEach(place); rest.forEach((t, j) => place(t, ids[j]));
  // Лишние вливаются в чешую и прячутся в ней; над лентой висит только каждая десятая, чтобы силуэт V был чистым.
  for (let j = rest.length; j < ids.length; j++) {
    const i = ids[j], t = outer[(r() * outer.length) | 0]; place(t, i); if (r() > 0.1) { L.s[i * 2] = L.s[i * 2 + 1] = 0; continue; } const h = 0.06 + r() ** 4 * 1.5;
    for (let k = 0; k < 3; k++) L.p[i * 3 + k] += L.out[i * 3 + k] * h + (r() - 0.5) * h * 0.5;
    X.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); q.fromArray(L.q, i * 4).premultiply(new Quaternion().setFromAxisAngle(X, h * 2.4)).toArray(L.q, i * 4); L.s[i * 2] *= 1 + r() * 0.7;
  }
  return L;
}

/** Конец отбора: красные остаются на стенах, остальные висят облаком вокруг оси и впереди выхода. */
export function layoutPeel(n, red, mobile, ribbon = layoutRibbon(n, red, mobile)) {
  const r = rng(91), L = { p: ribbon.p.slice(), q: ribbon.q.slice(), s: ribbon.s.slice(), used: new Uint8Array(n).fill(1) }, q = new Quaternion(), ax = new Vector3(), [ox, oy] = axis(0);
  for (let i = red; i < n; i++) {
    const k = i * 3, on = ribbon.used[i], px = (on ? ribbon.p[k] : r() * 6 - 3) - ox, py = (on ? ribbon.p[k + 1] : r() * 6 - 3) - oy, u0 = px * DX - py * DY;
    // направление от оси сохраняется: пластина уходит наружу, а не сквозь камеру
    let side = px * DY + py * DX, up = on ? ribbon.p[k + 2] : r() * 2 - 1; if (u0 > STRAIGHT || Math.abs(side) > 1.6) { side = r() * 2 - 1; up = r() * 2 - 1; }
    const turn = (r() - 0.5) * 0.9, c = Math.cos(turn), s = Math.sin(turn), sector = mobile ? -Math.PI / 2 : Math.PI, half = 0;
    // сторона, где стоит текст, остаётся свободной: слева на компьютере, сверху на телефоне
    let ang = Math.atan2(side * s + up * c, side * c - up * s) - sector; ang = Math.atan2(Math.sin(ang), Math.cos(ang)); if (Math.abs(ang) < half) ang = Math.sign(ang || 1) * (half + (ang / half) ** 2 * 0.6); const a = Math.cos(ang + sector), b = Math.sin(ang + sector);
    const ahead = r() < 0.6, u = ahead ? STRAIGHT + 1 + r() ** 0.8 * 17 : u0 * 0.9 + (r() - 0.3) * 3, R = (mobile ? 1.7 : 2.5) + r() ** 1.4 * (mobile ? 3.4 : 6.5) + (ahead ? (u - STRAIGHT) * 0.12 : 0);
    const [x, y] = axis(u); L.p.set([x + DY * a * R, y + DX * a * R, b * R], k);
    ax.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); q.setFromAxisAngle(ax, r() * 6.28); L.q.set([q.x, q.y, q.z, q.w], i * 4);
    const size = (mobile ? 0.3 : 0.26) + r() ** 3 * 0.3; L.s[i * 2] = size; L.s[i * 2 + 1] = size * 0.9;
  }
  return L;
}
/** Задержка пластины на отрезке отбора 0…1: четыре волны, внутри волны — от входа к выходу. Красные не двигаются. */
export const PEEL_SPREAD = 0.86;
export function peelDelays(ribbon, n, red) { const r = rng(13), d = new Float32Array(n); for (let i = red; i < n; i++) d[i] = (ribbon.used[i] ? ribbon.wave[i] + ribbon.along[i] * 0.45 + r() * 0.3 : r() * 4) / 4; return d; }

// ---------- движение: t = 0 — общий вид V, t = 1 — светлая студия, камера уже на месте графика
const FIT = Math.tan(Math.PI / 12);
/** Расстояние до сюжета w×h при угле 30°: так же считает сцена A. */
const need = (w, h, aspect) => Math.max(h, w / aspect) / 2 / FIT;
/** Границы для сборки: отбор идёт на t от PEEL[0] до PEEL[1]; после OUT[0] тоннель позади. */
export const PEEL = [0.45, 0.8], OUT = [0.8, 0.94];
// u — где на оси тоннеля находится камера (0 — верхний перегиб), остальное — свойства кадра.
const KEYS = [
  { t: 0, u: null, fov: 30, bg: 0, beam: 0, focus: null, light: 12 },
  { t: 0.05, u: null, fov: 30, bg: 0, beam: 0, focus: null, light: 12 },
  { t: 0.3, u: -5.6, fov: 44, bg: 0, beam: 0, focus: 5.8, light: 9 },
  { t: 0.4, u: -1.1, fov: 58, bg: 0, beam: 0.12, focus: 2.8, light: 6 },
  { t: 0.45, u: 0.35, fov: 62, bg: 0, beam: 0.16, focus: 2.1, light: 6 },
  { t: 0.755, u: 3.9, fov: 62, bg: 0.36, beam: 0.24, focus: 2.1, light: 6 },
  { t: 0.8, u: 4.5, fov: 62, bg: 0.95, beam: 1, focus: 2.4, light: 6 },
  { t: 0.86, u: 6.3, fov: 60, bg: 1, beam: 1, focus: 4, light: 8 },
  { t: 0.93, u: 9.2, fov: 46, bg: 1, beam: 1, focus: 12, light: 12 },
  { t: 1, u: 10.6, fov: 30, bg: 1, beam: 1, focus: null, light: 12 },
];
/** Монотонная кубическая интерполяция: без остановок на ключах и без перелётов. */
function curve(xs, ys, x) {
  const n = xs.length; if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 1; while (xs[i] < x) i++;
  const d = (k) => (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]), m = (k) => { if (k === 0 || k === n - 1) return 0; const a = d(k - 1), b = d(k); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = xs[i] - xs[i - 1], t = (x - xs[i - 1]) / h, a = t * t * (3 - 2 * t); return mix(ys[i - 1], ys[i], a) + h * t * (1 - t) * ((1 - t) * m(i - 1) - t * m(i));
}
const look = (dir) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(...dir), new Vector3(), new Vector3(0, 1, 0)));
const pose = (dir, at, d) => { const v = new Vector3(...dir).normalize(); return { p: new Vector3(...at).addScaledVector(v, d), q: look(dir) }; };
const TIP = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.atan2(DX, DY)));

/** Кадр на прогрессе t: camera — по договору, object — поза ленты, light — центр и охват тени, fog — где кадр растворяется. */
export function stage(t, aspect, mobile) {
  t = clamp(t); const xs = KEYS.map((k) => k.t), at = (get) => curve(xs, KEYS.map(get), t);
  const d0 = mobile ? need(8.6, 16.6, aspect) : need(15, 10.9, aspect), d1 = mobile ? need(8.6, 17, aspect) : need(22, 11.6, aspect);
  const start = mobile ? pose([-0.62, 0.12, 1], [0, 0.3, 0], d0) : pose([-0.66, 0.13, 1], [0, 0, 0], d0), end = mobile ? pose([0, 0.1, 1], [0, -1.2, 0], d1) : pose([0, 0.07, 1], [0, -0.9, 0], d1);
  const hold = new Vector3(0, end.p.y, end.p.z), go = ease(clamp((t - 0.05) / 0.27)), tilt = ease(clamp((t - 0.88) / 0.12));
  const p = start.p.clone().lerp(hold, go), q0 = start.q.clone().slerp(new Quaternion(), go), q = q0.clone().slerp(end.q, tilt);
  const oq = new Quaternion().slerp(TIP, ease(clamp((t - 0.04) / 0.27))), M = new Vector3(...axis(0));
  // Верх левого плеча ведём в координатах камеры: он плавно едет к центру кадра и не выпадает за край на телефоне.
  const seen = M.clone().sub(start.p).applyQuaternion(start.q.clone().invert()), u = at((k) => k.u ?? seen.z), mouth = new Vector3(seen.x * (1 - go), seen.y * (1 - go), u).applyQuaternion(q0).add(p);
  const op = mouth.sub(M.applyQuaternion(oq)), fov = at((k) => k.fov), focus = at((k) => k.focus ?? (k.t < 0.5 ? d0 - 1.4 : d1 - 1.4)), size = at((k) => k.light);
  const sx = mobile ? 0 : curve([0, 0.08, 0.34, 0.86, 1], [0.225, 0.225, 0, 0, 0.185], t), sy = mobile ? curve([0, 0.08, 0.34, 0.86, 1], [0.17, 0.17, 0, 0, 0.2], t) : 0;
  const near = clamp((t - 0.18) / 0.14) * (1 - clamp((t - 0.86) / 0.1)), lp = new Vector3().lerp(new Vector3(0, p.y, p.z - 3), ease(near));
  const far = mix(t < 0.5 ? d0 : d1, 5, ease(near));
  return { camera: { p: p.toArray(), q: q.toArray(), fov, shift: [sx, sy], focus, bg: at((k) => k.bg), beam: { x: 0.5 + sx, y: 0.5 + sy, k: at((k) => k.beam) } }, object: { p: op.toArray(), q: oq.toArray() }, light: { p: lp.toArray(), size }, fog: [far + 3.5, far + 15], near: mix(1, 0.06, near), open: ease(clamp((t - 0.13) / 0.12)), inside: ease(clamp((t - 0.36) / 0.08)) * (1 - ease(clamp((t - 0.84) / 0.06))) };
}
/** Внутри две стенки ленты смыкаются вокруг зрителя в трубу: пластина едет по дуге к боковому просвету и поворачивается вместе с ней. */
function wrap(o, c, amount) {
  const x = o[0] - c[0], y = o[1] - c[1], l = Math.hypot(x, y), k = amount * (1 - ease(clamp((l - 1.05) / 0.5))); if (k <= 0 || l < 1e-3) return;
  const side = y < 0 ? -1 : 1, a = Math.atan2(x, y * side), turn = clamp(a * 1.52, -1.57, 1.57) - a, R = mix(l, 0.86 + (l - 0.7) * 0.25, k), b = a + turn * k, h = (-turn * k * side) / 2, s = Math.sin(h), w = Math.cos(h), [qx, qy, qz, qw] = [o[3], o[4], o[5], o[6]];
  o[0] = c[0] + Math.sin(b) * R; o[1] = c[1] + Math.cos(b) * R * side; o[3] = w * qx - s * qy; o[4] = w * qy + s * qx; o[5] = w * qz + s * qw; o[6] = w * qw - s * qz; o[7] *= 1 + 0.32 * k;
}
/** Раздвигает пластины, стоящие на пути камеры: перегиб на входе и стенку на выходе. o — цель [x,y,z,…] в мире, c — камера (смотрит вдоль −Z). */
export function clearPath(o, c, amount, fold) {
  if (amount > 0 && !fold) wrap(o, c, amount);
  const ahead = c[2] - o[2]; if (ahead < -1.5 || ahead > (fold ? 19 : 5) || (amount <= 0 && !fold)) return;
  const x = o[0] - c[0], y = o[1] - c[1], l = Math.hypot(x, y) || 1e-3; if (l > 2.5) return;
  // перегиб раскрывается заранее, как диафрагма; стенка на выходе — когда камера рядом
  const room = fold ? 1.15 * ease(clamp((19 - ahead) / 11)) : 0.64 * amount * (1 - ease(clamp((ahead - 1.6) / 3.4)));
  if (l < room) { const k = (l + (room - l) * (1 - 0.35 * (l / room))) / l; o[0] = c[0] + x * k; o[1] = c[1] + y * k; if (fold) o[2] -= (room - l) * 0.5; }
}
/** Радиус пятна света в долях высоты окна: одинаков для CSS-фона и для ореола в шейдере. */
export const beamRadius = (k) => 0.06 + 0.5 * k + 2.2 * Math.max(0, k - 0.52) ** 1.5 * 2;
