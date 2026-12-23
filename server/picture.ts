import { carName, cutSet, type Vehicle } from "../src/lib/vehicle.js";
import { escapeHtml } from "./head.js";

/** The marks of CarPic. Only the first picture of a page is asked for early. */
export function picture(v: Vehicle, sizes: string, first: boolean): string {
  const src = v.recorte || v.imagens[0];
  if (!src) return "";
  const set = cutSet(src);
  const img = `<img ${v.recorte ? 'class="pic pic--cut" ' : ""}src="${escapeHtml(src)}" ${set ? `srcset="${escapeHtml(set)}" sizes="${sizes}" ` : ""}alt="${escapeHtml(carName(v))}" ${v.recorte ? 'width="1200" height="900"' : 'width="900" height="1200"'} ${first ? 'fetchpriority="high"' : 'loading="lazy"'} />`;
  return v.recorte ? img : `<span class="print">${img}</span>`;
}
