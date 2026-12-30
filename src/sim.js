// Движение массы. Без three и DOM: только массивы, поэтому время шага измеряется отдельно от отрисовки.
// Пластина, которая долетела до неподвижной цели, засыпает и не считается, пока её не разбудит переход или курсор.
import { rng, make, clamp } from "./kit.js";
const LIGHT = [0.3, 0.72, 0.62];

/** Затенение соседями для неподвижной расстановки: считается один раз при сборке. */
function bakeShade(L, n) {
  const occ = new Float32Array(n).fill(1), C = 0.9, map = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, at = (v) => Math.floor(v / C);
  for (let i = 0; i < n; i++) if (L.used[i]) { const k = key(at(L.p[i * 3]), at(L.p[i * 3 + 1]), at(L.p[i * 3 + 2])); (map.get(k) ?? map.set(k, []).get(k)).push(i); }
  for (let i = 0; i < n; i++) if (L.used[i]) {
    const x = L.p[i * 3], y = L.p[i * 3 + 1], z = L.p[i * 3 + 2], a = at(x), b = at(y), c = at(z); let o = 0;
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) for (const j of map.get(key(a + u, b + v, c + w)) ?? []) { const dx = L.p[j * 3] - x, dy = L.p[j * 3 + 1] - y, dz = L.p[j * 3 + 2] - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 1e-3 || d > C) continue; o += (Math.max(0, dx * LIGHT[0] + dy * LIGHT[1] + dz * LIGHT[2]) / d) * (1 - d / C) * L.s[j * 2] * 2; }
    occ[i] = 0.16 + 0.84 / (1 + o * 1.15 * (L.shade ? L.shade(i) : 1));
  }
  return occ;
}

/** steps: [{L, g0, g1, spread, lift, fall, loose, delay(i, r)}] на общей шкале g = номер части + её прогресс. */
export function createSim(n, red, steps, mats, occ) {
  const r = rng(91), pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), quat = new Float32Array(n * 4), size = new Float32Array(n * 2), flip = new Float32Array(n), skew = new Float32Array(n), turned = new Float32Array(n), asleep = new Int16Array(n).fill(-1), jit = new Float32Array(n * 3), A = new Float32Array(9), B = new Float32Array(9);
  for (let i = 0; i < n; i++) { jit[i * 3] = (r() + r() - 1); jit[i * 3 + 1] = r(); jit[i * 3 + 2] = (r() + r() - 1); }
  steps.forEach((s, k) => {
    const L = s.L, prev = steps[k - 1]?.L;
    // Незанятая пластина прячется: сжимается до нуля там, где была.
    for (let i = 0; i < n; i++) if (!L.used[i] && !(L.live && L.live[i])) { if (prev) { L.p.set(prev.p.subarray(i * 3, i * 3 + 3), i * 3); L.q.set(prev.q.subarray(i * 4, i * 4 + 4), i * 4); } if (!L.q[i * 4 + 3]) L.q[i * 4 + 3] = 1; }
    s.occ = L.occ ?? (s.loose ? null : bakeShade(L, n)); s.wait = new Float32Array(n); for (let i = 0; i < n; i++) s.wait[i] = s.delay ? clamp(s.delay(i, r)) : r();
  });
  const rest = (L, i, t, o) => { if (L.live && L.live[i]) return L.at(i, t, o); const p = i * 3, q = i * 4; o[0] = L.p[p]; o[1] = L.p[p + 1]; o[2] = L.p[p + 2]; o[3] = L.q[q]; o[4] = L.q[q + 1]; o[5] = L.q[q + 2]; o[6] = L.q[q + 3]; o[7] = L.s[i * 2]; o[8] = L.s[i * 2 + 1]; };
  // ---------- группа: расстановки с L.group заданы в координатах ленты и едут вместе с её позой G
  const G1 = { p: [0, 0, 0], q: [0, 0, 0, 1] }; let G = null, moved = false, D = null;
  const turnBy = (q, o, k) => { const x = o[k], y = o[k + 1], z = o[k + 2], a = q[1] * z - q[2] * y, b = q[2] * x - q[0] * z, c = q[0] * y - q[1] * x; o[k] = x + 2 * (q[3] * a + q[1] * c - q[2] * b); o[k + 1] = y + 2 * (q[3] * b + q[2] * a - q[0] * c); o[k + 2] = z + 2 * (q[3] * c + q[0] * b - q[1] * a); };
  const turnQ = (q, o, k) => { const x = o[k], y = o[k + 1], z = o[k + 2], w = o[k + 3]; o[k] = q[3] * x + q[0] * w + q[1] * z - q[2] * y; o[k + 1] = q[3] * y - q[0] * z + q[1] * w + q[2] * x; o[k + 2] = q[3] * z + q[0] * y - q[1] * x + q[2] * w; o[k + 3] = q[3] * w - q[0] * x - q[1] * y - q[2] * z; };
  function goal(L, i, t, o) {
    rest(L, i, t, o); if (!L.group || !G) return; turnBy(G.q, o, 0); o[0] += G.p[0]; o[1] += G.p[1]; o[2] += G.p[2]; turnQ(G.q, o, 3);
    if (G.open > 0.001 && L.fold[i]) { const x = o[0], y = o[1], z = o[2]; L.group(o, G.eye, G.inside, 1); o[0] = x + (o[0] - x) * G.open; o[1] = y + (o[1] - y) * G.open; o[2] = z + (o[2] - z) * G.open; } else if (G.inside > 0) L.group(o, G.eye, G.inside, 0);
  }
  /** Новая поза ленты; D — поворот с прошлого кадра. */
  function follow(next) {
    moved = false; if (!next) return; if (!G) { G1.p = next.p; G1.q = next.q; } G = next; const a = G.q, b = G1.q;
    moved = a.some((v, k) => Math.abs(v - b[k]) > 1e-7) || G.p.some((v, k) => Math.abs(v - G1.p[k]) > 1e-6);
    if (moved) { D = [-b[0], -b[1], -b[2], b[3]]; turnQ(a, D, 0); }
  }
  /** Переносит летящую пластину вместе с лентой на долю k, иначе пружина отстаёт. */
  function carry(i, k) { const p = i * 3; C[0] = pos[p] - G1.p[0]; C[1] = pos[p + 1] - G1.p[1]; C[2] = pos[p + 2] - G1.p[2]; turnBy(D, C, 0); for (let c = 0; c < 3; c++) pos[p + c] += (C[c] + G.p[c] - pos[p + c]) * k; if (k > 0.5) { C[0] = vel[p]; C[1] = vel[p + 1]; C[2] = vel[p + 2]; turnBy(D, C, 0); vel[p] = C[0]; vel[p + 1] = C[1]; vel[p + 2] = C[2]; turnQ(D, quat, i * 4); } }
  const C = [0, 0, 0];
  /** Поле текста: цель отодвигается вправо (на телефоне — вниз), пока не освободит его. */
  function keepOut(cam, free, i) {
    const rx = A[0] - cam.p[0], ry = A[1] - cam.p[1], rz = A[2] - cam.p[2], z = rx * cam.f[0] + ry * cam.f[1] + rz * cam.f[2]; if (z < 0.05) return;
    const X = (rx * cam.r[0] + ry * cam.r[1] + rz * cam.r[2]) / (z * cam.tx) + cam.ox, Y = (rx * cam.u[0] + ry * cam.u[1] + rz * cam.u[2]) / (z * cam.ty) + cam.oy;
    if (cam.hole && cam.hole[2] > 0) { // овал под заголовок по центру
      const x = X - cam.ox, y = Y - cam.oy, l = Math.hypot(x / cam.hole[0], y / cam.hole[1]) || 1e-3; if (l < 1.5) { const k = ((0.95 + l * 0.37) / l - 1) * cam.hole[2] * z, a = x * cam.tx * k, b = y * cam.ty * k; if (k > 0) for (let c = 0; c < 3; c++) A[c] += cam.r[c] * a + cam.u[c] * b; }
    }
    if (cam.push > 0 && z < 8) { // на вылете пластины расступаются перед самой камерой, а ближние мельчают и не закрывают кадр
      const small = 1 - cam.push * (1 - Math.min(1, 0.16 + (z / 8) * 0.84)); A[7] *= small; A[8] *= small;
      const x = X - cam.ox, y = Y - cam.oy, l = Math.hypot(x * cam.tx, y * cam.ty) || 1e-3, need = cam.tx * 0.85 * (1 - (z / 8) ** 2) * cam.push; if (l < need) { const k = (need / l - 1) * z, a = x * cam.tx * k, b = y * cam.ty * k; for (let c = 0; c < 3; c++) A[c] += cam.r[c] * a + cam.u[c] * b; }
    }
    if (cam.edgeY < 1) { const m = Y - cam.edgeY; if (m > 0) { const s = m * (0.92 + jit[i * 3 + 1] * 0.6 * Math.max(cam.push, cam.lift)) * z * cam.ty * cam.clear * free; A[0] -= cam.u[0] * s; A[1] -= cam.u[1] * s; A[2] -= cam.u[2] * s; } }
    else { const m = cam.edgeX - X; if (m > 0 && (cam.low > 0 || Y > -0.62)) { const s = m * (0.94 + jit[i * 3 + 1] * 0.7 * Math.max(cam.push, cam.lift)) * z * cam.tx * cam.clear * free * Math.max(cam.low, Math.min(1, (Y + 0.62) * 5)); A[0] += cam.r[0] * s; A[1] += cam.r[1] * s; A[2] += cam.r[2] * s; } }
  }
  const where = (g) => { let k = steps.length - 1; while (k > 0 && g < steps[k].g0) k--; return k; };

  // ---------- столкновения и затенение только в рыхлой массе: сетка с сортировкой, каждая пара один раз
  const CELL = 0.7, GRID = 28, HALF = (GRID * CELL) / 2, count = new Int32Array(GRID * GRID * GRID + 1), cell = new Int32Array(n), order = new Int32Array(n), sx = new Float32Array(n * 4), acc = new Float32Array(n), loose = new Int32Array(n); let nl = 0, tick = 0;
  const AROUND = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const o = (a * GRID + b) * GRID + c; if (o > 0) AROUND.push(o); }
  const cl = (v) => { v = ((v + HALF) / CELL) | 0; return v < 1 ? 1 : v > GRID - 2 ? GRID - 2 : v; };
  function collide(dt, shade) {
    count.fill(0); for (let k = 0; k < nl; k++) { const p = loose[k] * 3, c = (cl(pos[p]) * GRID + cl(pos[p + 1])) * GRID + cl(pos[p + 2]); cell[k] = c; count[c]++; }
    let sum = 0; for (let c = 0; c <= GRID * GRID * GRID; c++) { sum += count[c]; count[c] = sum; }
    for (let k = nl - 1; k >= 0; k--) { const j = --count[cell[k]], i = loose[k]; order[j] = i; sx[j * 4] = pos[i * 3]; sx[j * 4 + 1] = pos[i * 3 + 1]; sx[j * 4 + 2] = pos[i * 3 + 2]; sx[j * 4 + 3] = size[i * 2] * 0.43; }
    if (shade) acc.fill(0, 0, nl); const push = 60 * dt, cells = GRID * GRID * GRID;
    for (let c = 0; c < cells; c++) { const from = count[c], to = count[c + 1]; if (from === to) continue;
      for (let a = from; a < to; a++) { const x = sx[a * 4], y = sx[a * 4 + 1], z = sx[a * 4 + 2], ra = sx[a * 4 + 3], i = order[a] * 3;
        for (let k = -1; k < AROUND.length; k++) { let b = k < 0 ? a + 1 : count[c + AROUND[k]]; const end = k < 0 ? to : count[c + AROUND[k] + 1];
          for (; b < end; b++) { const dx = sx[b * 4] - x, dy = sx[b * 4 + 1] - y, dz = sx[b * 4 + 2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= 0.49 || d2 < 1e-6) continue; const min = ra + sx[b * 4 + 3];
            if (shade || d2 < min * min) { const d = Math.sqrt(d2);
              if (shade) { const l = ((dx * LIGHT[0] + dy * LIGHT[1] + dz * LIGHT[2]) / d) * (1 - d * 1.4286) * 4.6; if (l > 0) acc[a] += l * sx[b * 4 + 3]; else acc[b] -= l * ra; }
              if (d < min) { const f = ((min - d) / d) * push, j = order[b] * 3; vel[i] -= dx * f; vel[i + 1] -= dy * f; vel[i + 2] -= dz * f; vel[j] += dx * f; vel[j + 1] += dy * f; vel[j + 2] += dz * f; } } } } } }
    if (shade) for (let a = 0; a < nl; a++) { const i = order[a]; occ[i] += (0.16 + 0.84 / (1 + acc[a] * 1.15) - occ[i]) * 0.35; }
  }

  function write(i) { // матрица пластины; под курсором добавляется переворот
    let x = quat[i * 4], y = quat[i * 4 + 1], z = quat[i * 4 + 2], w = quat[i * 4 + 3]; const f = flip[i];
    if (f > 0.004) { const e = Math.min(1, f * 2.6), a = e * e * (3 - 2 * e) * 1.5708, ax = 0.35 + jit[i * 3] * 0.3, l = Math.sin(a) / Math.hypot(ax, 1), fx = ax * l, fy = l, fw = Math.cos(a), X = fw * x + fx * w + fy * z, Y = fw * y + fy * w - fx * z, Z = fw * z + fx * y - fy * x, W = fw * w - fx * x - fy * y; x = X; y = Y; z = Z; w = W; }
    const s = size[i * 2], h = size[i * 2 + 1], o = i * 16, k = skew[i], v = turned[i];
    if (k || v) { // скос по штриху буквы и поворот волны вокруг своей оси
      const c = Math.cos(v), n = Math.sin(v), a0 = 1 - 2 * (y * y + z * z), a1 = 2 * (x * y + w * z), a2 = 2 * (x * z - w * y), b0 = 2 * (x * y - w * z), b1 = 1 - 2 * (x * x + z * z), b2 = 2 * (y * z + w * x), c0 = 2 * (x * z + w * y), c1 = 2 * (y * z - w * x), c2 = 1 - 2 * (x * x + y * y), ux = k * c * s, uy = c * s, uz = n * s, wx = -k * n * h, wy = -n * h, wz = c * h;
      mats[o] = a0 * s; mats[o + 1] = a1 * s; mats[o + 2] = a2 * s; mats[o + 4] = a0 * ux + b0 * uy + c0 * uz; mats[o + 5] = a1 * ux + b1 * uy + c1 * uz; mats[o + 6] = a2 * ux + b2 * uy + c2 * uz; mats[o + 8] = a0 * wx + b0 * wy + c0 * wz; mats[o + 9] = a1 * wx + b1 * wy + c1 * wz; mats[o + 10] = a2 * wx + b2 * wy + c2 * wz;
      mats[o + 12] = pos[i * 3]; mats[o + 13] = pos[i * 3 + 1]; mats[o + 14] = pos[i * 3 + 2] + n * 0.14; mats[o + 15] = 1; return;
    }
    const xx = x * 2 * x, yy = y * 2 * y, zz = z * 2 * z, xy = x * 2 * y, xz = x * 2 * z, yz = y * 2 * z, wx = w * 2 * x, wy = w * 2 * y, wz = w * 2 * z;
    mats[o] = (1 - yy - zz) * s; mats[o + 1] = (xy + wz) * s; mats[o + 2] = (xz - wy) * s; mats[o + 4] = (xy - wz) * s; mats[o + 5] = (1 - xx - zz) * s; mats[o + 6] = (yz + wx) * s; mats[o + 8] = (xz + wy) * h; mats[o + 9] = (yz - wx) * h; mats[o + 10] = (1 - xx - yy) * h; mats[o + 12] = pos[i * 3]; mats[o + 13] = pos[i * 3 + 1]; mats[o + 14] = pos[i * 3 + 2]; mats[o + 15] = 1;
  }
  const api = {
    awake: n, pos,
    /** cam: {p, r, u, f, tx, ty, ox, oy, clear, edgeX, edgeY}; ray: {o, d, power}. */
    step(dt, g, t, cam, ray) {
      tick++; follow(cam.group); const calm = cam.inside ?? 0, wide = 1.35 + (0.9 - 1.35) * calm; const k = where(g), S = steps[k], P = steps[Math.max(0, k - 1)], f = S.g1 > S.g0 ? (g - S.g0) / (S.g1 - S.g0) : 1, turn = 1 - Math.exp(-dt * 7), slow = 1 - Math.exp(-dt * 2.2), quick = 1 - Math.exp(-dt * 9), hot = ray.power > 0.01 && !(S.quiet && f > 0.4), angle = S.L.angle, [ox, oy, oz] = ray.o, [ux, uy, uz] = ray.d; let awake = 0; nl = 0;
      for (let i = 0; i < n; i++) {
        const w = f >= 1 ? 1 : f <= 0 ? 0 : clamp((f - S.wait[i] * S.spread) / (1 - S.spread)), home = i < S.keep && f > 0 ? k : w >= 1 ? k : w <= 0 ? Math.max(0, k - 1) : -1, H = home < 0 ? null : steps[home], still = H && !(H.L.live && H.L.live[i]), p = i * 3, q = i * 4;
        let px = 0, py = 0, pz = 0, dist = 99;
        if (hot) { const rx = pos[p] - ox, ry = pos[p + 1] - oy, rz = pos[p + 2] - oz, along = rx * ux + ry * uy + rz * uz; px = rx - along * ux; py = ry - along * uy; pz = rz - along * uz; dist = Math.sqrt(px * px + py * py + pz * pz) || 1; }
        const old = cam.lift > 0 && home !== k; if (still && !old && asleep[i] === home) { const a = angle ? angle[i] : 0; if (a !== turned[i]) { turned[i] = a; write(i); awake++; } if (dist > wide) { if (!moved || !H.L.group) continue; goal(H.L, i, t, A); if (cam.push > 0) keepOut(cam, cam.push, i); pos[p] = A[0]; pos[p + 1] = A[1]; pos[p + 2] = A[2]; for (let c = 0; c < 4; c++) quat[q + c] = A[3 + c]; size[i * 2] = A[7]; size[i * 2 + 1] = A[8]; write(i); awake++; continue; } } // спящая пластина под волной только перерисовывается
        asleep[i] = -1; awake++; turned[i] = angle ? angle[i] : 0; { const sh = H ? H.L.shear : S.L.shear, e = H ? 1 : clamp(w * 2 - 1); skew[i] = sh ? sh[i] * e * e * (3 - 2 * e) : 0; }
        if (moved) { const e = H ? (H.L.group ? 1 : 0) : P.L.group && S.L.group ? 1 : P.L.group ? (1 - w) ** 2 : S.L.group ? w : 0; if (e > 0) carry(i, e); }
        let hard, free = 0;
        if (H) { goal(H.L, i, t, A); hard = H.loose ? 0 : 1; free = still ? 0 : 1; if (!H.loose) occ[i] += (H.occ[i] - occ[i]) * turn; }
        else {
          goal(P.L, i, t, A); goal(S.L, i, t, B); const smooth = w * w * (3 - 2 * w), e = S.out ? w * w * (1.6 - 0.6 * w) : smooth, swing = Math.sin(w * Math.PI), d = A[3] * B[3] + A[4] * B[4] + A[5] * B[5] + A[6] * B[6] < 0 ? -1 : 1;
          A[0] += (B[0] - A[0]) * e + swing * jit[p] * S.lift; A[1] += (B[1] - A[1]) * (S.fall && B[1] < A[1] ? w * w : e); A[2] += (B[2] - A[2]) * e + swing * S.lift * (0.9 + jit[p + 2]);
          if (S.out) { C[0] = S.out[p]; C[1] = S.out[p + 1]; C[2] = S.out[p + 2]; turnBy(G.q, C, 0); for (let c = 0; c < 3; c++) A[c] += C[c] * swing * 0.55; } // сначала прямо от стены
          for (let c = 3; c < 7; c++) A[c] += (B[c] * d - A[c]) * e; A[7] += (B[7] - A[7]) * e; A[8] += (B[8] - A[8]) * e;
          hard = (P.loose ? e : S.loose ? 1 - e : 1) * (1 - swing * 0.6); free = P.loose ? 1 - e + swing * e : swing; const dim = (P.occ ? P.occ[i] : 0.6) * (1 - e) + (S.occ ? S.occ[i] : 0.6) * e; if (hard >= 0.35) occ[i] += (dim - occ[i]) * turn;
        }
        if (hard < 0.35) loose[nl++] = i;
        if (cam.lift > 0 && (old || !H)) free = Math.max(free, cam.lift);
        if (cam.push > 0 && H?.L.group) free = Math.max(free, cam.push);
        if ((cam.clear > 0 || cam.push > 0) && free > 0) keepOut(cam, free, i);
        const kf = (9 + 46 * hard) * (0.8 + jit[p + 1] * 0.15), damp = 1.64 * Math.sqrt(kf), reach = (2.1 - 0.75 * hard) * (1 - calm * 0.33), hit = dist < reach ? (1 - dist / reach) * ray.power : 0, push = (hit * (75 - 59 * hard) * (1 - calm * 0.7)) / dist, sink = hit * 13 * hard * (1 - calm), over = hit * hard * (S.noFlip ? 0 : 1);
        flip[i] += (over - flip[i]) * (over > flip[i] ? quick : slow);
        vel[p] += ((A[0] - pos[p]) * kf - vel[p] * damp + px * push + ux * sink) * dt; vel[p + 1] += ((A[1] - pos[p + 1]) * kf - vel[p + 1] * damp + py * push + uy * sink) * dt; vel[p + 2] += ((A[2] - pos[p + 2]) * kf - vel[p + 2] * damp + pz * push + uz * sink) * dt;
        pos[p] += vel[p] * dt; pos[p + 1] += vel[p + 1] * dt; pos[p + 2] += vel[p + 2] * dt;
        const dq = quat[q] * A[3] + quat[q + 1] * A[4] + quat[q + 2] * A[5] + quat[q + 3] * A[6], sg = dq < 0 ? -1 : 1; let a = quat[q] + (A[3] * sg - quat[q]) * turn, b = quat[q + 1] + (A[4] * sg - quat[q + 1]) * turn, c = quat[q + 2] + (A[5] * sg - quat[q + 2]) * turn, e = quat[q + 3] + (A[6] * sg - quat[q + 3]) * turn; const l = 1 / (Math.sqrt(a * a + b * b + c * c + e * e) || 1);
        quat[q] = a * l; quat[q + 1] = b * l; quat[q + 2] = c * l; quat[q + 3] = e * l; size[i * 2] += (A[7] - size[i * 2]) * turn; size[i * 2 + 1] += (A[8] - size[i * 2 + 1]) * turn;
        if (still && !old && hit === 0 && flip[i] < 0.004 && Math.abs(vel[p]) + Math.abs(vel[p + 1]) + Math.abs(vel[p + 2]) < 0.02 && Math.abs(A[0] - pos[p]) + Math.abs(A[1] - pos[p + 1]) + Math.abs(A[2] - pos[p + 2]) < 0.004 && dq * dq > 0.99999 && Math.abs(A[7] - size[i * 2]) < 0.002) { pos[p] = A[0]; pos[p + 1] = A[1]; pos[p + 2] = A[2]; vel[p] = vel[p + 1] = vel[p + 2] = 0; quat.set(A.subarray(3, 7), q); size[i * 2] = A[7]; size[i * 2 + 1] = A[8]; flip[i] = 0; occ[i] = H.occ[i]; asleep[i] = home; }
        write(i);
      }
      if (moved) { G1.p = G.p; G1.q = G.q; }
      if (nl > 1) collide(dt, tick % 3 === 0);
      api.awake = awake; return awake;
    },
    /** Сразу поставить всё на места, без движения. */
    snap(g, t, group) {
      if (group) { G = group; G1.p = G.p; G1.q = G.q; }
      const k = where(g), S = steps[k], f = S.g1 > S.g0 ? clamp((g - S.g0) / (S.g1 - S.g0)) : 1, H = f > 0.5 || !k ? S : steps[k - 1]; nl = 0;
      for (let i = 0; i < n; i++) { goal(H.L, i, t, A); pos.set(A.subarray(0, 3), i * 3); quat.set(A.subarray(3, 7), i * 4); size[i * 2] = A[7]; size[i * 2 + 1] = A[8]; if (H.occ) occ[i] = H.occ[i]; else loose[nl++] = i; asleep[i] = -1; turned[i] = 0; skew[i] = H.L.shear ? H.L.shear[i] : 0; write(i); }
      vel.fill(0); flip.fill(0); if (!H.occ) for (let j = 0; j < 12; j++) collide(0, true);
    },
  };
  return api;
}
