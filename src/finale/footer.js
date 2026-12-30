// Связь подвала с окном: ход прокрутки, место слова и выбор между пластинами и обычным SVG.
// Без three: файл входит в первую загрузку.
const clamp = (x) => Math.min(1, Math.max(0, x));
/** Ход части 5 по прокрутке: assemble — сборка слова, last — посадка последней пластины. */
export const footerProgress = (top, height, vh) => { const p = clamp(-top / Math.max(1, height - vh)); return { p, assemble: clamp(p / 0.84), last: clamp((p - 0.86) / 0.135) }; };
/** Ход части, на котором текст предыдущей части сменяется призывом: одновременно, без пустого экрана. */
export const FOOTER_TEXT = 0.095;
export const footerScroll = (fin, vh) => {
  const r = fin.getBoundingClientRect(), f = footerProgress(r.top, r.height, vh);
  // тексты проявляются, когда предыдущая часть ушла с их места; порог назад тот же — движение обратимо
  if (document.documentElement.hasAttribute("data-word-live")) fin.dataset.show = f.p > 0.8 ? "3" : f.p > 0.36 ? "2" : f.p > FOOTER_TEXT ? "1" : "0";
  return f;
};
export const footerSlot = (fin) => { const r = fin.querySelector("[data-word-slot]").getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
/** true — слово рисует сцена, SVG скрыт; false — остаётся SVG (телефон, reduced-motion, нет WebGL 2). */
export const setFooterWord = (live) => { document.documentElement.toggleAttribute("data-word-live", live); };
/** Клавиатура: фокус внутри подвала сразу открывает его целиком, а не полупрозрачным поверх графика. */
export const bindFooterFocus = (fin) => fin.addEventListener("focusin", (e) => { if (document.documentElement.hasAttribute("data-word-live") && fin.dataset.show !== "3" && e.target.matches(":focus-visible")) scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }); });
