// Гладкие ленты и опоры. Лента перестраивается под видимый отрезок [from, to], поэтому у края всегда есть торец.
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import { clamp, ease } from "../kit.js";
import { KINDS, LANE, PITCH, ROD, SCALE, THICK, WIDTH, runsOf, valueAt, xAt } from "./data.js";
const N = 160, HW = WIDTH / 2, HT = THICK / 2, B = 0.022;
// Сечение с фаской: [z, y, nz, ny]
const RING = [[-HW + B, HT, 0, 1], [HW - B, HT, 0, 1], [HW, HT - B, 1, 0], [HW, -HT + B, 1, 0], [HW - B, -HT, 0, -1], [-HW + B, -HT, 0, -1], [-HW, -HT + B, -1, 0], [-HW, HT - B, -1, 0]], R = RING.length;
export function createRibbons(stats, mobile) {
  const months = stats.months.length, group = new Group(), strips = [], rods = [], m = new Matrix4();
  for (const kind of KINDS) {
    const v = stats[kind], M = mobile ? MeshStandardMaterial : MeshPhysicalMaterial, material = new M({ color: kind === "organic" ? new Color(0.36, 0.0095, 0.02) : new Color(0.017, 0.022, 0.027), roughness: kind === "organic" ? 0.34 : 0.4, ...(mobile ? {} : { clearcoat: 0.45, clearcoatRoughness: 0.2 }) });
    for (const run of runsOf(v)) if (run[1] > run[0]) {
      const g = new BufferGeometry(), pos = new Float32Array((N + 3) * R * 3), nor = new Float32Array((N + 3) * R * 3), idx = [];
      for (let i = 0; i < N + 2; i++) for (let k = 0; k < R; k++) { const a = i * R + k, b = i * R + ((k + 1) % R); idx.push(a, b, a + R, b, b + R, a + R); }
      for (let k = 1; k < R - 1; k++) { idx.push(0, k + 1, k); const e = (N + 2) * R; idx.push(e, e + k, e + k + 1); }
      g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("normal", new BufferAttribute(nor, 3)); g.setIndex(idx);
      const mesh = new Mesh(g, material); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); strips.push({ kind, v, run, mesh, pos, nor });
    }
    const list = v.map((value, i) => ({ value, i })).filter((o) => o.value != null), rod = new InstancedMesh(new CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0), material, list.length); rod.frustumCulled = false; rod.castShadow = true; group.add(rod); rods.push({ kind, list, rod });
  }
  function build(s, from, to) {
    const a = Math.max(from, s.run[0]), b = Math.min(to, s.run[1]); s.mesh.visible = b - a > 0.004; if (!s.mesh.visible) return;
    const put = (row, t, end) => {
      const e = 0.004, h = (q) => valueAt(s.v, Math.min(s.run[1], Math.max(s.run[0], q)), s.run) * SCALE, d = (h(t + e) - h(t - e)) / ((Math.min(s.run[1], t + e) - Math.max(s.run[0], t - e)) * PITCH), l = Math.hypot(1, d), x = xAt(s.kind, t, months), y = h(t) - HT;
      RING.forEach(([z, u, nz, ny], k) => { const o = (row * R + k) * 3; s.pos[o] = x - (d / l) * u; s.pos[o + 1] = y + u / l; s.pos[o + 2] = LANE[s.kind] + z; if (end) { s.nor[o] = end / l; s.nor[o + 1] = (end * d) / l; s.nor[o + 2] = 0; } else { s.nor[o] = (-d / l) * ny; s.nor[o + 1] = ny / l; s.nor[o + 2] = nz; } });
    };
    put(0, a, -1); for (let i = 0; i <= N; i++) put(i + 1, a + ((b - a) * i) / N, 0); put(N + 2, b, 1);
    s.mesh.geometry.attributes.position.needsUpdate = s.mesh.geometry.attributes.normal.needsUpdate = true;
  }
  /** from, to — видимый отрезок в месяцах; grow(i) — рост опоры 0…1; hot[i] — выделение месяца 0…1. */
  return { group, set(from, to, grow, hot) {
    group.visible = to > from; if (!group.visible) return; for (const s of strips) build(s, from, to);
    for (const { kind, list, rod } of rods) { list.forEach(({ value, i }, k) => { const g = ease(clamp(grow(i))), r = g > 0.001 ? (mobile ? 0.042 : 0.026) * (1 + hot[i] * 1.1) : 0; m.makeScale(r, Math.max(1e-4, (value * SCALE - HT) * g), r).setPosition(xAt(kind, i, months), 0, ROD[kind]); rod.setMatrixAt(k, m); }); rod.instanceMatrix.needsUpdate = true; }
  } };
}
