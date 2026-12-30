// Тексты раздела «Продукт»: шесть вкладок и шесть панелей с обычными ссылками. Без сцены (data-flat) это просто список.
// Доли хода части, между которыми разделы сменяют друг друга. На телефоне и без движения последний экран хода занят уездом сцены вверх.
// Первый раздел длиннее: на его начале стена ещё собирается из пластин графика и готова к WALL_READY.
export const WALL_READY = 0.14, TEXT_FROM = 0.09;
const COUNT = 6, FIRST_END = 0.28, FIRST_STOP = 0.24, LAST = matchMedia("(max-width:760px),(prefers-reduced-motion:reduce)").matches ? 0.7 : 0.96;
export const sectionAt = (t) => (t < FIRST_END ? 0 : Math.min(COUNT - 1, 1 + Math.floor(((t - FIRST_END) / (LAST - FIRST_END)) * (COUNT - 1))));
export const stopOf = (k) => (k ? FIRST_END + ((k - 0.5) / (COUNT - 1)) * (LAST - FIRST_END) : FIRST_STOP);
/** go(k) прокручивает страницу к разделу k; выбор всегда следует за прокруткой, поэтому рассинхрона нет. */
export function createProduct(root, go) {
  const tabs = [...root.querySelectorAll("[data-tab]")], panels = [...root.querySelectorAll("[data-panel]")], list = tabs[0].parentElement; let on = -1, x = 0, y = 0;
  list.setAttribute("role", "tablist"); tabs.forEach((b, i) => { b.setAttribute("role", "tab"); b.id = `tab-${i}`; b.setAttribute("aria-controls", `panel-${i}`); b.addEventListener("click", () => go(i)); });
  panels.forEach((p, i) => { p.setAttribute("role", "tabpanel"); p.id = `panel-${i}`; p.setAttribute("aria-labelledby", `tab-${i}`); });
  list.addEventListener("keydown", (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], k = e.key === "Home" ? 0 : e.key === "End" ? COUNT - 1 : d ? (on + d + COUNT) % COUNT : null; if (k == null) return; e.preventDefault(); go(k); tabs[k].focus({ preventScroll: true }); });
  root.addEventListener("touchstart", (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  root.addEventListener("touchend", (e) => { const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y, k = on - Math.sign(dx); if (Math.abs(dx) > 45 && Math.abs(dx) > 2 * Math.abs(dy) && k >= 0 && k < COUNT) go(k); }, { passive: true });
  return {
    show(k) { if (k === on) return false; on = k; root.dataset.on = k; tabs.forEach((b, i) => { b.setAttribute("aria-selected", i === k); b.tabIndex = i === k ? 0 : -1; }); panels.forEach((p, i) => { p.classList.toggle("on", i === k); p.classList.toggle("past", i < k); }); return true; },
    flat() { list.removeAttribute("role"); panels.forEach((p) => { p.removeAttribute("role"); p.removeAttribute("aria-labelledby"); }); },
  };
}
