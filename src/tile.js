// Пластина: скруглённый квадрат (публикация) с круглой чашей (профиль). Нормали заданы вручную, поэтому фаски гладкие при малом числе граней.
import { BufferGeometry, Float32BufferAttribute } from "three";
const H = 0.15, HALF = 0.5, POWER = 5;
// [вид, радиус/отступ, y, нормаль наружу, нормаль вверх, лицевая сторона]
const FULL = [
  ["c", 0.0, H - 0.085, 0, 1, 1], ["c", 0.17, H - 0.072, -0.2, 0.98, 1], ["c", 0.29, H - 0.03, -0.55, 0.83, 1], ["c", 0.335, H - 0.004, -0.4, 0.92, 1], ["c", 0.355, H, 0, 1, 1],
  ["s", 0.065, H, 0, 1, 1], ["s", 0.02, H - 0.02, 0.7, 0.7, 1], ["s", 0, H - 0.065, 1, 0, 1], ["s", 0, -H + 0.065, 1, 0, 1],
  ["s", 0, -H + 0.064, 1, 0, 0], ["s", 0.02, -H + 0.02, 0.7, -0.7, 0], ["s", 0.065, -H, 0, -1, 0], ["c", 0, -H, 0, -1, 0],
];
const LOW = [["c", 0, H - 0.05, 0, 1, 1], ["s", 0.03, H - 0.02, 0, 1, 1], ["s", 0.03, -H + 0.02, 0, -1, 0], ["c", 0, -H + 0.02, 0, -1, 0]];
export function tileGeometry(low = false) {
  const rings = low ? LOW : FULL, seg = low ? 12 : 28, pos = [], nor = [], side = [], idx = [];
  for (const [kind, r, y, no, ny, f] of rings) for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    const sup = (HALF - r) / (Math.abs(c) ** POWER + Math.abs(s) ** POWER) ** (1 / POWER), R = kind === "c" ? r : sup;
    let nx = c, nz = s;
    if (kind === "s") { nx = Math.sign(c) * Math.abs(c) ** (POWER - 1); nz = Math.sign(s) * Math.abs(s) ** (POWER - 1); const l = Math.hypot(nx, nz); nx /= l; nz /= l; }
    const l = Math.hypot(no, ny);
    // Лицо пластины смотрит вдоль +Z
    pos.push(c * R, s * R, y); nor.push((nx * no) / l, (nz * no) / l, ny / l); side.push(f);
  }
  const w = seg + 1;
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) { const a = k * w + i, b = a + w; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new Float32BufferAttribute(nor, 3)); g.setAttribute("aSide", new Float32BufferAttribute(side, 1)); g.setIndex(idx);
  return g;
}
export const TILE_THICKNESS = H * 2;
