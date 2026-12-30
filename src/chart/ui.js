// HTML графика: подписи значений и месяцев, выбор месяца курсором, касанием и стрелками.
import { KINDS, PITCH, ROD, SCALE, pct, xAt } from "./data.js";
const ru = (iso) => iso.split("-").reverse().join("."), name = (m, month) => new Intl.DateTimeFormat("ru-RU", { month }).format(new Date(`${m}-15T00:00`)), short = (m) => name(m, "long").slice(0, 3);
/** Нижняя граница окна: ровно шесть календарных месяцев назад. */
function sixMonthsBefore(iso) { const [y, m, d] = iso.split("-").map(Number), last = new Date(Date.UTC(y, m - 6, 0)).getUTCDate(), x = new Date(Date.UTC(y, m - 7, Math.min(d, last))); return x.toISOString().slice(0, 10); }
export function createChartUI(section, stats, state) {
  const $ = (q) => section.querySelector(q), marks = $(".chart-marks"), pad = $(".chart-pad"), months = stats.months.length, last = months - 1, el = (c, t) => { const n = document.createElement("span"); n.className = c; n.textContent = t; marks.append(n); return n; };
  const tags = stats.months.map((m, i) => ({ month: el("c-month", short(m)), ...Object.fromEntries(KINDS.map((k) => [k, el(`c-tag ${k}`, pct(stats[k][i]))])) }));
  section.querySelectorAll("tbody th").forEach((n, i) => (n.textContent = `${name(stats.months[i], "long")} ${stats.months[i].slice(0, 4)}`));
  let active = -1, xs = [], ready = false;
  const caption = () => { const i = active < 0 ? last : active; for (const k of KINDS) $(`[data-value=${k}]`).textContent = pct(stats[k][i]); $("[data-caption]").textContent = active < 0 ? "Последний месяц на графике" : "Выбранный месяц"; $("[data-month]").textContent = `${short(stats.months[i])} ${stats.months[i].slice(0, 4)}`; };
  const at = (i) => { const k = i < 0 ? last : i; pad.setAttribute("aria-valuenow", k + 1); pad.setAttribute("aria-valuetext", `${name(stats.months[k], "long")} ${stats.months[k].slice(0, 4)}: ER органика ${pct(stats.organic[k])}, ER реклама ${pct(stats.ad[k])}`); };
  function pick(i) { if (i === active) return; active = state.active = i; caption(); at(i); marks.classList.toggle("has", i >= 0); tags.forEach((t, k) => Object.values(t).forEach((n) => n.classList.toggle("on", k === i))); }
  const near = (e) => ready && xs.length && pick(xs.reduce((b, x, i) => (Math.abs(x - e.clientX) < Math.abs(xs[b] - e.clientX) ? i : b), 0));
  pad.setAttribute("aria-valuemax", months); $("[data-window]").textContent = `${ru(sixMonthsBefore(stats.report_date))} — ${ru(stats.report_date)}`; caption(); at(-1);
  pad.addEventListener("pointermove", near); pad.addEventListener("pointerdown", near); pad.addEventListener("pointerleave", (e) => e.pointerType !== "touch" && pick(-1)); pad.addEventListener("focus", () => pad.matches(":focus-visible") && pick(active < 0 ? last : active)); pad.addEventListener("blur", () => pick(-1));
  pad.addEventListener("keydown", (e) => { const i = active < 0 ? last : active, to = { ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, Home: 0, End: last }[e.key]; if (e.key === "Escape") pick(-1); else if (to != null) { e.preventDefault(); pick(Math.min(last, Math.max(0, to))); } });
  /** t — прогресс части; project(x, y, z) → пиксели; draw, fold — отрезки прорисовки и ухода. */
  return { update(t, project, [d0, d1], [f0]) {
    const seen = t > d0 - 0.1 && t < f0 + 0.02; ready = t > d1 && t < f0; pad.hidden = !ready; if (!ready && active >= 0) pick(-1); marks.classList.toggle("show", seen); if (!seen) return;
    const head = ((t - d0) / (d1 - d0)) * last, small = innerWidth <= 760, unit = project(0, 1, 0)[1] - project(0, 0, 0)[1];
    tags.forEach((tag, i) => {
      const on = head >= i - 0.02 && t < f0, foot = project((i - last / 2) * PITCH, 0, 0); xs[i] = foot[0]; const place = (n, x, y) => { n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; n.classList.toggle("in", on); };
      const m = project((i - last / 2) * PITCH, 0, small ? 1.5 : 1.7); place(tag.month, m[0], m[1]);
      const [o, a] = [stats.organic[i], stats.ad[i]], up = a == null || (o != null && o >= a) ? "organic" : "ad", low = up === "ad" ? "organic" : "ad";
      const top = (k) => project(xAt(k, i, months), (stats[k][i] ?? 0) * SCALE, ROD[k] * 3.3);
      if (stats[up][i] != null) { const p = top(up); const rises = i < last && stats[low][i + 1] > stats[up][i + 1]; place(tag[up], p[0] - (rises ? (small ? 12 : 26) : small ? 0 : 6), p[1] + unit * 0.12 - (small ? 15 : 24)); } else place(tag[up], foot[0], foot[1] - 34);
      if (stats[low][i] != null) { const p = top(low), w = tag[low].offsetWidth / 2, rod = project(xAt("organic", i, months), 0, ROD.organic)[0], hang = small ? 19 : 28; place(tag[low], rod + w + (small ? 5 : 10), p[1] + hang); } else place(tag[low], foot[0] + 44, foot[1] - 14);
    });
  } };
}
