import { escapeHtml, withHead } from "../server/head.js";
import { picture } from "../server/picture.js";
import { answer, BRIEFLY, drawIn, leadTo, loadShell } from "../server/shell.js";
import { listVehicles } from "../server/vehicles.js";
import { formatPrice } from "../src/lib/format.js";
import { PAGES } from "../src/lib/pages.js";
import { cutSet, YARD_SIZES, type Vehicle } from "../src/lib/vehicle.js";

const BAY = '<li class="bay bay--free"><div class="bay__floor"><span class="bay__word">livre</span></div></li>';
// One picture only: the others would hold back the saved cars, which the page is about to ask for.
const inYard = (v: Vehicle, i: number) =>
  `<li><button type="button"><span class="car__floor">${i ? "" : picture(v, YARD_SIZES, true)}</span><strong>${escapeHtml(v.modelo)}</strong><small>${v.preco > 0 ? escapeHtml(formatPrice(v.preco)) : "Consultar"}</small></button></li>`;
/** The marks of Favoritos.tsx while the garage is empty. */
const drawn = (cars: Vehicle[]) =>
  `<div class="page wrap garage" inert><div class="garage__head"><h1 class="page-title">Sua garagem</h1><p class="garage__sum">Toque em um carro do pátio e ele estaciona aqui, guardado neste aparelho.</p></div><ul class="bays" aria-hidden="true">${BAY.repeat(3)}</ul><section class="others"><h2>Estes estão no pátio</h2><ul>${cars.slice(0, 4).map(inYard).join("")}</ul></section></div>`;

/** /favoritos with the yard already drawn. Only the visitor's browser knows what is saved, and the page parks those cars when it opens. */
export default {
  async fetch(req: Request): Promise<Response> {
    const html = await loadShell(req, "favoritos.html").catch((err) => void console.error(err));
    if (!html) return leadTo("/");
    const cars = (await listVehicles().catch((err) => void console.error(err)))?.filter((v) => v.status !== "vendido") ?? [];
    if (!cars.length) return answer(html);
    const src = cars[0].recorte || cars[0].imagens[0];
    const page = withHead(html, { ...PAGES["/favoritos"], path: "/favoritos", picture: src ? { src, set: cutSet(src), sizes: YARD_SIZES } : undefined });
    return answer(drawIn(page, drawn(cars)), 200, BRIEFLY);
  },
};
