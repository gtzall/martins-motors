import { carData, carImage, escapeHtml, withHead } from "../server/head.js";
import { answer, BRIEFLY, drawIn, leadTo, loadShell } from "../server/shell.js";
import { listVehicles } from "../server/vehicles.js";
import { carMeta, NOT_FOUND, UNKNOWN_CAR } from "../src/lib/pages.js";
import { CAR_SIZES, carName, cutSet, idFromParam, type Vehicle } from "../src/lib/vehicle.js";

/** Draws the car before any script runs, in the marks of Veiculo.tsx and Gallery.tsx, which take its place. */
function withCar(html: string, car: Vehicle) {
  const src = escapeHtml(car.recorte || car.imagens[0]);
  const figure = car.recorte
    ? `<figure class="strip__slide strip__slide--cut"><img class="pic pic--cut" src="${src}" srcset="${escapeHtml(cutSet(car.recorte) ?? car.recorte)}" sizes="${CAR_SIZES}" alt="${escapeHtml(carName(car))}" width="1200" height="900" fetchpriority="high" /></figure>`
    : `<figure class="strip__slide print"><img src="${src}" alt="${escapeHtml(carName(car))}" width="900" height="1200" fetchpriority="high" /></figure>`;
  const drawn = `<article class="page wrap vehicle"><div class="crumbs"></div><div class="vd"><div class="gallery"><div class="gallery__main"><div class="strip">${figure}</div></div></div></div></article>`;
  return drawIn(html, drawn);
}

/** /veiculo/:slug with the car's own title, description, image and data, for shared links and search engines. */
export default {
  async fetch(req: Request): Promise<Response> {
    const id = idFromParam(new URL(req.url).searchParams.get("slug") ?? "");
    const html = await loadShell(req, "veiculo.html").catch((err) => void console.error(err));
    // Without the page itself, the stock still leads to the car.
    if (!html) return leadTo("/estoque");
    const vehicles = await listVehicles().catch((err) => void console.error(err));
    // The app opens and offers to try again; 503 keeps search engines from forgetting the car.
    if (!vehicles) return answer(withHead(html, UNKNOWN_CAR), 503);
    const car = vehicles.find((v) => v.id === id);
    if (!car) return answer(withHead(html, NOT_FOUND), 404);
    const src = car.recorte || car.imagens[0];
    const page = withHead(html, { ...carMeta(car), image: carImage(car), picture: src ? { src, set: cutSet(src), sizes: CAR_SIZES } : undefined }, carData(car));
    return answer(src ? withCar(page, car) : page, 200, BRIEFLY);
  },
};
