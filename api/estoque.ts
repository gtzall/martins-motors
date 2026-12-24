import { escapeHtml, withHead } from "../server/head.js";
import { picture } from "../server/picture.js";
import { answer, BRIEFLY, drawIn, leadTo, loadShell } from "../server/shell.js";
import { listVehicles } from "../server/vehicles.js";
import { activeFilterCount, applyFilters, parseFilters, quickFilters, type Filters } from "../src/lib/filters.js";
import { formatNumber, formatPrice } from "../src/lib/format.js";
import { PAGES } from "../src/lib/pages.js";
import { lineStart, statedTerms } from "../src/lib/terms.js";
import { CARD_SIZES, cutSet, isForSale, isIllustrative, STATUS_LABEL, type Vehicle } from "../src/lib/vehicle.js";

/** The marks of CarCard, so nothing moves when the app takes over: only the first picture is asked for this early. */
function card(v: Vehicle, first: boolean) {
  const pic = picture(v, CARD_SIZES, first);
  const line = [lineStart(v), v.km == null ? "Consultar km." : `${formatNumber(v.km)} km.`, v.status !== "vendido" && statedTerms(v)].filter(Boolean).join(" ");
  const tag = v.status === "disponivel" ? "" : `<strong class="tag tag--ink">${STATUS_LABEL[v.status]}</strong>`;
  return `<li class="car${v.status === "vendido" ? " car--sold" : ""}"><div class="car__floor"><div class="car__strip"><span class="chip versus">Comparar</span>${tag}<span class="square fav"></span></div><div class="car__pic">${pic}</div></div><div class="car__body"><div class="car__head"><div><p class="car__brand">${escapeHtml(v.marca)}</p><h2>${escapeHtml(v.modelo)}</h2></div><p class="car__price">${v.preco > 0 ? escapeHtml(formatPrice(v.preco)) : "Consultar"}</p></div><p class="car__line">${escapeHtml(line)}</p>${isIllustrative(v.imagens[0]) ? '<p class="edited">Foto editada. Peça as fotos reais</p>' : ""}</div></li>`;
}

/** The title and the row of filters, as Estoque.tsx writes them. */
function head(vehicles: Vehicle[], cars: Vehicle[], f: Filters) {
  const n = cars.filter(isForSale).length;
  const count = activeFilterCount(f);
  const digits = [...String(n)].map((d) => `<span class="roll__digit"><span>${d}</span></span>`).join("");
  const search = f.q.trim() && f.q !== "7 lugares" ? [`<span class="chip" aria-pressed="true">“${escapeHtml(f.q.trim())}”</span>`] : [];
  const chips = [
    `<span class="chip" aria-pressed="${!count}">Todos</span>`,
    ...search,
    ...quickFilters(vehicles, f).map((o) => `<span class="chip" aria-pressed="${o.on(f)}">${o.label}</span>`),
    `<span class="chip"><i style="width:18px"></i> Filtros</span>`,
  ];
  return `<div class="stock-head"><h1 class="page-title"><span class="roll"><span class="roll__face">${digits}</span></span> ${n === 1 ? "carro" : "carros"} ${count ? "assim" : "no pátio"}</h1><div class="chips">${chips.join("")}</div></div>`;
}

/** /estoque with its first cars already drawn, so a slow phone sees them before the script arrives. */
export default {
  async fetch(req: Request): Promise<Response> {
    const html = await loadShell(req, "estoque.html").catch((err) => void console.error(err));
    if (!html) return leadTo("/");
    const vehicles = await listVehicles().catch((err) => void console.error(err));
    const filters = parseFilters(new URL(req.url).searchParams);
    const cars = vehicles && !filters.favoritos ? applyFilters(vehicles, filters) : [];
    // Without a car to show, the page opens as it was built and says why itself.
    if (!vehicles || !cars.length) return answer(html);
    const src = cars[0].recorte || cars[0].imagens[0];
    const page = withHead(html, { ...PAGES["/estoque"], path: "/estoque", picture: src ? { src, set: cutSet(src), sizes: CARD_SIZES } : undefined });
    const drawn = `<div class="page wrap">${head(vehicles, cars, filters)}<section><ul class="stock">${cars.slice(0, 3).map((v, i) => card(v, i === 0)).join("")}</ul></section></div>`;
    return answer(drawIn(page, drawn), 200, BRIEFLY);
  },
};
