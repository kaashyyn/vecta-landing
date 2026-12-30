// Порядок частей. Чтобы подключить готовую часть, замените импорт. Договор — в шапке engine.js.
import noise from "./parts/noise.js";
import { form, tunnel } from "./parts/tunnel.js";
import chart from "./parts/chart.js";
import product from "./parts/product.js";
import finale from "./parts/finale.js";
export const parts = [noise, form, tunnel, chart, product, finale];
