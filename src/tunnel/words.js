// Слова в тоннеле: прогресс stage() → размер и видимость. WORDS совпадают с волнами отбора.
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
export const WORDS = [[0.36, 0.515], [0.502, 0.602], [0.589, 0.689], [0.676, 0.776]], TITLE = [0.768, 0.8];
/** Расстояние до слова: 1 — полный размер. Подплывает, держится, уходит мимо зрителя. */
const far = (x) => (x < 0.34 ? mix(6, 1.2, 1 - (1 - x / 0.34) ** 2.2) : x < 0.78 ? mix(1.2, 0.9, (x - 0.34) / 0.44) : mix(0.9, 0.3, ((x - 0.78) / 0.22) ** 1.7));
/** nodes — четыре слова, head — заголовок; swap — без движения, слова просто сменяются. */
export function place(nodes, head, t, swap) {
  const set = (n, a, k) => { n.style.opacity = a.toFixed(3); n.style.visibility = a < 0.004 ? "hidden" : "visible"; n.style.transform = swap ? "none" : `scale(${k.toFixed(4)})`; };
  nodes.forEach((n, i) => { const [a, b] = WORDS[i], x = clamp((t - a) / (b - a)); set(n, swap ? +(x > 0.1 && x < 0.9) : ease(clamp(x / 0.14)) * (1 - ease(clamp((x - 0.84) / 0.14))), 1 / far(x)); });
  const x = clamp((t - TITLE[0]) / (TITLE[1] - TITLE[0])); set(head, swap ? +(x > 0.5) : ease(clamp(x / 0.6)), 1 / mix(2.4, 1, 1 - (1 - x) ** 3));
}
