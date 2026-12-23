import { escapeHtml, withHead } from "../server/head.js";
import { picture } from "../server/picture.js";
import { answer, BRIEFLY, drawIn, leadTo, loadShell } from "../server/shell.js";
import { listVehicles } from "../server/vehicles.js";
import { applyFilters, parseFilters } from "../src/lib/filters.js";
import { formatPrice } from "../src/lib/format.js";
import { PAGES } from "../src/lib/pages.js";
import { CARD_SIZES, cutSet, type Vehicle } from "../src/lib/vehicle.js";

/** The marks of CarCard, without its controls: only the first picture is asked for this early. */
function card(v: Vehicle, first: boolean) {
  const pic = picture(v, CARD_SIZES, first);
  return `<li class="car"><div class="car__floor"><div class="car__strip"></div><div class="car__pic">${pic}</div></div><div class="car__body"><div class="car__head"><div><p class="car__brand">${escapeHtml(v.marca)}</p><h2>${escapeHtml(v.modelo)}</h2></div><p class="car__price">${v.preco > 0 ? escapeHtml(formatPrice(v.preco)) : "Consultar"}</p></div></div></li>`;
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
    if (!cars.length) return answer(html);
    const src = cars[0].recorte || cars[0].imagens[0];
    const page = withHead(html, { ...PAGES["/estoque"], path: "/estoque", picture: src ? { src, set: cutSet(src), sizes: CARD_SIZES } : undefined });
    const drawn = `<div class="page wrap"><div class="stock-head"><h1 class="page-title">Carros no pátio</h1><div class="chips"><span class="chip">Todos</span></div></div><section><ul class="stock">${cars.slice(0, 3).map((v, i) => card(v, i === 0)).join("")}</ul></section></div>`;
    return answer(drawIn(page, drawn), 200, BRIEFLY);
  },
};
