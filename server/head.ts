import { fullTitle, type PageMeta } from "../src/lib/pages.js";
import { BUSINESS, SITE_URL } from "../src/lib/site.js";
import { claimsKm, financeTerms, tradeTerms } from "../src/lib/terms.js";
import { carName, isIllustrative, posterOf, vehiclePath, type Vehicle } from "../src/lib/vehicle.js";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** JSON inside a script element: no "<" may survive, or a listing text could close the element. */
export const jsonForScript = (data: unknown) => JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

const OPEN = "<!--page-->";
const CLOSE = "<!--/page-->";

const HOME = /<!--home-->.*?<!--\/home-->/s; // the opening drawn in the page itself, only for "/"

/** Swaps the block between the page marks of index.html for the head of another page. */
export function withHead(shell: string, meta: PageMeta, data?: unknown): string {
  const from = shell.indexOf(OPEN);
  const to = shell.indexOf(CLOSE);
  if (from < 0 || to < from) throw new Error("index.html lost its page marks");
  const title = escapeHtml(fullTitle(meta.title));
  const description = escapeHtml(meta.description);
  const url = escapeHtml(SITE_URL + (meta.path ?? "/"));
  const image = escapeHtml(SITE_URL + (meta.image ?? "/og.jpg"));
  const lines = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    meta.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    meta.picture ? `<link rel="preload" as="image" href="${escapeHtml(meta.picture.src)}"${meta.picture.set ? ` imagesrcset="${escapeHtml(meta.picture.set)}" imagesizes="${escapeHtml(meta.picture.sizes)}"` : ""} fetchpriority="high" />` : "",
    data ? `<script type="application/ld+json">${jsonForScript(data)}</script>` : "",
  ];
  return `${shell.slice(0, from + OPEN.length)}\n    ${lines.filter(Boolean).join("\n    ")}\n    ${shell.slice(to).replace(HOME, "")}`;
}

const AVAILABILITY = { disponivel: "InStock", reservado: "Reserved", vendido: "SoldOut", rascunho: "OutOfStock" } as const;

/** The poster while it matches the listing, else the first photo that shows the real car; the two edited ones stay off shared cards. */
export const carImage = (v: Vehicle) => posterOf(v) ?? v.imagens.find((src) => !isIllustrative(src));

/** schema.org Car with what the listing says and nothing else: a missing value is left out. */
export function carData(v: Vehicle) {
  const photos = v.imagens.filter((src) => !isIllustrative(src)).map((src) => SITE_URL + src);
  const terms = [["Troca", tradeTerms(v).said], ["Financiamento", financeTerms(v).said]].filter(([, value]) => value).map(([name, value]) => ({ "@type": "PropertyValue", name, value }));
  return {
    "@context": "https://schema.org",
    "@type": "Car",
    name: `${carName(v)}${v.versao ? ` ${v.versao}` : ""}`,
    brand: { "@type": "Brand", name: v.marca },
    model: v.modelo,
    vehicleConfiguration: v.versao || undefined,
    vehicleModelDate: String(v.ano),
    mileageFromOdometer: v.km == null ? undefined : { "@type": "QuantitativeValue", value: v.km, unitCode: "KMT" },
    color: v.cor || undefined,
    fuelType: v.combustivel,
    vehicleTransmission: v.cambio,
    numberOfDoors: v.portas || undefined,
    description: claimsKm(v) ? undefined : v.descricao || undefined, // a mileage claim with no number stays off the search results
    additionalProperty: terms.length ? terms : undefined,
    image: photos.length ? photos : undefined,
    itemCondition: "https://schema.org/UsedCondition",
    offers: {
      "@type": "Offer",
      url: SITE_URL + vehiclePath(v),
      price: v.preco > 0 ? v.preco : undefined,
      priceCurrency: v.preco > 0 ? "BRL" : undefined,
      availability: `https://schema.org/${AVAILABILITY[v.status]}`,
      seller: { "@type": "AutoDealer", name: BUSINESS.name },
    },
  };
}
