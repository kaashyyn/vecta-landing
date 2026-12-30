import { place as placeWords } from "./tunnel/words.js";
import { createChartUI } from "./chart/ui.js";
import { FOOTER_TEXT, bindFooterFocus, footerScroll, footerSlot, setFooterWord } from "./finale/footer.js";
import { TEXT_FROM, createProduct, sectionAt, stopOf } from "./product/product.js";
// Страница: прокрутка → g (номер части + прогресс), смена текстов, подписи графика, сторож качества. Сцена подгружается отдельным файлом после текста.
const $ = (q, r = document) => [...r.querySelectorAll(q)], root = document.documentElement, params = new URLSearchParams(location.search), force = params.has("force");
const clamp = (x) => Math.min(1, Math.max(0, x));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, mobile = matchMedia("(max-width: 760px), (pointer: coarse) and (max-width: 1024px)").matches;
const pct = (v) => (v == null ? "нет данных" : `${v.toFixed(2).replace(".", ",")}%`), monthName = (m) => new Intl.DateTimeFormat("ru-RU", { month: "short" }).format(new Date(`${m}-15`)).replace(".", "");
const sections = $("[data-part]"), canvas = $("#scene")[0], marks = $("#marks")[0], filters = $("#filters li"), title = $("#title")[0], last = sections.length - 1, fin = sections[last];
const stillWord = reduced || mobile; // слово из пластин — только на большом экране с движением, иначе в подвале обычный SVG
// Ход части, на котором виден её текст: на входе в тоннель и на вылете к графику поле сначала освобождается.
const SHOWN = { form: [0, mobile ? 0.97 : 0.9], tunnel: [0, 0.985], chart: [0.045, 1], product: [reduced ? 0 : TEXT_FROM, 1 + FOOTER_TEXT] };
let starts = [], end = 1, tone = 0;
function measure() {
  const vh = innerHeight; starts = sections.map((n, i) => (i ? n.getBoundingClientRect().top + scrollY - vh * (i === last ? (stillWord ? 0.4 : 0) : 0.5) : 0)); end = Math.max(root.scrollHeight - vh, starts[last] + 1);
}
const at = (y) => { let i = last; while (i && y < starts[i]) i--; return Math.min(last + (stillWord ? -0.0001 : 0.9999), i + clamp((y - starts[i]) / ((starts[i + 1] ?? end) - starts[i])) * 0.99999); };
/** Обратный пересчёт: при смене ширины окна страница остаётся на том же кадре. */
const yOf = (v) => { const i = Math.floor(v); return starts[i] + (v - i) * ((starts[i + 1] ?? end) - starts[i]); };
const indexOf = (id) => sections.findIndex((n) => n.dataset.part === id), TUNNEL = indexOf("tunnel"), PRODUCT = indexOf("product"), CHART = indexOf("chart");
function text(g) { // тексты закреплены и сменяют друг друга на месте, поэтому пустых экранов нет
  if (root.dataset.flat) return; const f = Math.floor(g), k = f === last && g - f < FOOTER_TEXT ? last - 1 : f; sections.forEach((n, i) => { const r = SHOWN[n.dataset.part]; n.classList.toggle("in", r ? g - i >= r[0] && g - i < r[1] : i === k); });
  if (stillWord) root.style.setProperty("--lift", `${-Math.max(0, innerHeight - fin.getBoundingClientRect().top)}px`); else footerScroll(fin, innerHeight);
  const k6 = sectionAt(g - PRODUCT); if (product.show(k6)) choose(k6);
}
const dark = [13, 18, 21], light = [226, 227, 228];
function paint(k) { if (Math.abs(k - tone) < 0.002 && k > 0 && k < 1) return; tone = k; root.style.setProperty("--bg", `rgb(${dark.map((c, i) => Math.round(c + (light[i] - c) * k)).join(" ")})`); root.dataset.tone = k > 0.5 ? "light" : "dark"; }
let choose = () => {}; // сцена подставит сюда смену образа
const product = createProduct(sections[PRODUCT], (k) => { scrollTo({ top: yOf(PRODUCT + stopOf(k)), behavior: "instant" }); text(at(scrollY)); });
let glow = 0;
function shine({ x, y, k }) { // свет в конце тоннеля: пятно в фоне страницы под прозрачной сценой
  if (!k && !glow) return; glow = k; const st = root.style; st.setProperty("--bx", `${x * 100}%`); st.setProperty("--by", `${y * 100}%`); st.setProperty("--br", `${(0.06 + 0.5 * k + 4.4 * Math.max(0, k - 0.52) ** 1.5) * 100}vh`); st.setProperty("--ba", Math.min(1, k * 2.2)); st.setProperty("--scrim", (0.94 - 0.55 * clamp((k - 0.6) / 0.4)).toFixed(3));
}
for (const n of $("[data-words]")) { let i = 0; n.replaceChildren(...n.textContent.trim().split(/[ \n]+/).flatMap((w) => { const o = document.createElement("span"), x = document.createElement("span"); o.className = "w"; x.textContent = w; x.style.setProperty("--i", i++); o.append(x); return [o, " "]; })); }
bindFooterFocus(fin); measure(); text(at(scrollY)); addEventListener("scroll", () => text(at(scrollY)), { passive: true });
// С клавиатуры: ссылка из скрытого текста прокручивает к своей части.
addEventListener("focusin", (e) => { const n = e.target.closest?.("[data-part]"); if (n && n !== fin && !n.classList.contains("in")) { if (n === sections[PRODUCT] && !root.dataset.flat) scrollTo({ top: yOf(PRODUCT + stopOf(Number(n.dataset.on))), behavior: "instant" }); else n.scrollIntoView(); } });
let flatChart; const flat = (why) => { if (!$(".c-tag").length) flatChart?.();
  // Вёрстка без сцены короче. Опорный элемент остаётся на том же месте экрана, поэтому прокрутка не прыгает.
  const k = Math.floor(at(scrollY)), hold = scrollY > 8 ? (fin.getBoundingClientRect().top < innerHeight * 0.5 ? $("[data-word-slot]")[0] : $("h2", sections[k])[0]) : null, was = hold?.getBoundingClientRect().top;
  setFooterWord(false); root.dataset.flat = why; root.dataset.tone = "dark"; root.style.setProperty("--bg", "#0D1215"); marks.classList.remove("on"); root.style.setProperty("--ba", 0); product.flat();
  if (hold) scrollBy({ top: hold.getBoundingClientRect().top - was, behavior: "instant" });
};

async function start() {
  const stats = await (await fetch("./landing-stats.json")).json(); flatChart = () => createChartUI(sections[CHART], stats, {});
  $("[data-total]").forEach((n) => (n.textContent = new Intl.NumberFormat("ru-RU").format(stats.total_bloggers))); $("[data-date]").forEach((n) => (n.textContent = stats.report_date.split("-").reverse().join(".")));
  $("#table")[0].innerHTML = stats.months.map((m, i) => `<tr><th scope="row">${m}</th><td>${pct(stats.organic[i])}</td><td>${pct(stats.ad[i])}</td></tr>`).join("");
  const probe = document.createElement("canvas").getContext("webgl2"); if (!probe || params.has("flat")) return flat("нет WebGL 2");
  const info = probe.getExtension("WEBGL_debug_renderer_info"), gpu = info ? probe.getParameter(info.UNMASKED_RENDERER_WEBGL) : ""; probe.getExtension("WEBGL_lose_context")?.loseContext();
  if (!force && (/swiftshader|llvmpipe|software|basic render/i.test(gpu) || navigator.connection?.saveData)) return flat("слабая видеокарта");
  const [{ createEngine }, { parts }, chart, { stageAt }] = await Promise.all([import("./engine.js"), import("./parts.js"), import("./parts/chart.js"), import("./parts/tunnel.js")]), en = createEngine(canvas, stillWord ? parts.slice(0, -1) : parts, { stats, mobile, dof: !mobile });
  parts[PRODUCT].select(sectionAt(at(scrollY) - PRODUCT), true); choose = (k) => parts[PRODUCT].select(k, reduced); for (const p of parts) if (p.text) SHOWN[p.id] = p.text;
  let dirty = true, dpr = Math.min(devicePixelRatio, mobile ? 1.6 : 1.5); let wide = innerWidth; const fit = () => { const keep = at(scrollY); measure(); if (innerWidth !== wide) { wide = innerWidth; if (scrollY > 8) scrollTo(0, yOf(keep)); } text(at(scrollY)); en.resize(innerWidth, mobile ? canvas.clientHeight : innerHeight, dpr); dirty = true; }; setFooterWord(!stillWord); fit(); addEventListener("resize", fit); document.fonts?.ready.then(fit);
  const chartUI = createChartUI(sections[CHART], stats, chart.ui), labels = (g) => chartUI.update(g - CHART, en.project, chart.DRAW, chart.FOLD); window.__en = en;
  let landing = 0, pointer = null;
  const words = (g) => placeWords(filters, title, g < TUNNEL ? 0 : stageAt(clamp(g - TUNNEL)), reduced);
  const place = (g, dt = 0) => { if (stillWord || g < last - 0.05) return; en.env.slot = footerSlot(fin); landing += (footerScroll(fin, innerHeight).last - landing) * (1 - Math.exp(-dt * 9)); en.frame(g, time, landing, pointer); };
  let g = at(scrollY), time = 12, before = 0, moved = -9e9, still = false; const cost = { sim: 0, draw: 0, frame: 0, n: 0, max: 0 }, mean = {}; let level = 0;
  addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; pointer = { x: e.clientX, y: e.clientY }; en.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); moved = performance.now(); }, { passive: true }); root.addEventListener("pointerleave", () => { moved = -9e9; pointer = null; });
  place(g); en.aim(g, 1); en.snap(g, time); paint(en.bg); shine(en.beam);
  if (reduced) { // без движения: готовый кадр на часть, смена через затемнение
    let shown = ""; const key = () => `${Math.floor(at(scrollY))}:${sections[PRODUCT].dataset.on}:${parts[Math.floor(at(scrollY))].stillAt?.(at(scrollY) % 1)}`; const show = async () => { const k = Math.floor(at(scrollY)), name = key(), t = at(scrollY) - k, to = k + (parts[k].stillAt?.(t) ?? parts[k].still ?? 0.6), draw = () => { place(to); en.aim(to, 1); en.render(); paint(en.bg); shine(en.beam); labels(to); }; if (name === shown && !dirty) return; shown = name; dirty = false; canvas.classList.remove("ready"); await new Promise((r) => setTimeout(r, 160)); if (name !== shown) return; en.aim(to, 1); en.snap(to, time); draw(); canvas.classList.add("ready"); };
    words(at(scrollY)); addEventListener("scroll", () => { words(at(scrollY)); show(); }, { passive: true }); addEventListener("resize", show); show(); window.__settle = show; return;
  }
  const advance = (dt) => { time += dt; g += (at(scrollY) - g) * (1 - Math.exp(-dt * 8)); en.ray.power += ((performance.now() - moved < 2600 ? 1 : 0) - en.ray.power) * (1 - Math.exp(-dt * 6)); place(g, dt); en.aim(g, 1 - Math.exp(-dt * 3)); en.step(dt, g, time); };
  const draw = () => { en.render(); paint(en.bg); words(g); shine(en.beam); labels(g); };
  window.__settle = (n = 180, hold = false) => { still = true; for (let i = 0; i < n; i++) { if (hold) moved = performance.now(); advance(1 / 60); } draw(); return g; }; // для снимков: n шагов без отрисовки и один кадр
  window.__y = yOf;
  window.__play = () => (still = false); window.__drop = () => { flat("проверка"); still = true; }; window.__stats = () => ({ ...mean, awake: en.sim.awake, level, g }); window.__bench = (n = 120) => { let max = 0, sum = 0; for (let i = 0; i < n; i++) { const a = performance.now(); advance(1 / 60); const d = performance.now() - a; sum += d; max = Math.max(max, d); } return { sim: +(sum / n).toFixed(3), max: +max.toFixed(2), awake: en.sim.awake }; };
  let owed = 0, drawn = 0;
  function loop(now) {
    requestAnimationFrame(loop); if (still || document.hidden) { before = now; return; }
    const raw = Math.min(100, now - before); before = now; owed += Math.min(raw, 34) / 1000; if (mobile && owed < 0.012) return; const gap = Math.min(100, now - drawn); drawn = now; // телефон: не чаще 60 кадров
    const a = performance.now(); while (owed > 0.001) { const dt = Math.min(owed, 1 / 60); advance(dt); owed -= dt; } const b = performance.now(); draw(); const c = performance.now();
    cost.sim += b - a; cost.draw += c - b; cost.frame += gap; cost.max = Math.max(cost.max, b - a);
    if (++cost.n >= 60) { for (const k of ["sim", "draw", "frame"]) mean[k] = +(cost[k] / cost.n).toFixed(2); mean.max = +cost.max.toFixed(2); cost.sim = cost.draw = cost.frame = cost.n = cost.max = 0;
      // сторож качества: разрешение → глубина резкости → статичная картинка
      if (!force && mean.frame > 24) { level++; if (level === 1) { dpr = 1; fit(); } else if (level === 2) en.dropDof(); else if (level === 3) { dpr = 0.75; fit(); } else if (mean.frame > 45) { flat("низкая частота кадров"); still = true; } } }
  }
  en.warm();
  draw(); canvas.classList.add("ready"); requestAnimationFrame((n) => { before = n; loop(n); });
}
(window.requestIdleCallback ?? setTimeout)(() => start().catch((e) => { console.error(e); flat("ошибка"); }));
