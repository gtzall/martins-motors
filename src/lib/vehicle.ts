export const COMBUSTIVEIS = ["Flex", "Gasolina", "Etanol", "Diesel", "Elétrico", "Híbrido"] as const;
export const CAMBIOS = ["Manual", "Automático", "CVT", "Automatizado"] as const;
export const STATUSES = ["rascunho", "disponivel", "reservado", "vendido"] as const;

/** What a listing says of an exchange and of instalments. "consultar" is the default: it says nothing, so the site asks the shop. */
export const TROCAS = ["consultar", "sim", "nao", "so"] as const;
export const FINANCIAS = ["consultar", "sim", "nao"] as const;

export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  rascunho: "Rascunho",
  disponivel: "Disponível",
  reservado: "Reservado",
  vendido: "Vendido",
};

export type Vehicle = {
  id: string;
  marca: string;
  modelo: string;
  versao: string;
  ano: number;
  km: number | null;
  preco: number;
  combustivel: string;
  cambio: string;
  cor: string;
  /** 0: the listing does not say. */
  portas: number;
  destaque: boolean;
  status: Status;
  troca: (typeof TROCAS)[number];
  /** With troca "so": the only kind of car taken in exchange, as in "caminhonete". */
  trocaPor: string;
  financia: (typeof FINANCIAS)[number];
  descricao: string;
  opcionais: string[];
  imagens: string[];
  /** The car without its background, standing on the studio floor. Empty: the page uses the first photo. */
  recorte: string;
  /** Share image drawn by the panel, with the key of the facts it shows after a "#". Empty: none yet. */
  cartaz: string;
  createdAt: string;
  updatedAt: string;
};

/** Photo references: static real photos in /images, or admin uploads served by /api/image. */
export const IMAGE_REF = /^(\/images\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp)|\/api\/image\?p=images\/[a-f0-9]{24}\.(?:jpg|png|webp))$/;

/** Changes whenever something drawn on the share image changes, so an old image is never shown for new facts. */
export function posterKey(v: Pick<Vehicle, "marca" | "modelo" | "ano" | "cor" | "recorte" | "imagens">) {
  let h = 5381;
  for (const c of [v.marca, v.modelo, v.ano, v.cor, v.recorte || v.imagens[0]].join("|")) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}
export const posterOf = (v: Vehicle) => (v.cartaz.endsWith(`#${posterKey(v)}`) ? v.cartaz.split("#")[0] : undefined);

export function vehicleTitle(v: Pick<Vehicle, "marca" | "modelo">) {
  return `${v.marca} ${v.modelo}`.trim();
}

/** Name with year, as visitors read it in messages and links. A draft may have no year yet. */
export const carName = (v: Pick<Vehicle, "marca" | "modelo" | "ano">) => `${vehicleTitle(v)} ${v.ano || ""}`.trim();

/** Every count of "carros no pátio" uses this one rule. A sold car may still be shown, and is never counted. */
export const isForSale = (v: Pick<Vehicle, "status">) => v.status !== "vendido";

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function vehiclePath(v: Pick<Vehicle, "id" | "marca" | "modelo" | "ano">) {
  return `/veiculo/${v.id}-${slugify(`${v.marca} ${v.modelo} ${v.ano}`)}`;
}

export function idFromParam(param: string | undefined) {
  return (param ?? "").split("-")[0];
}

// These two files came from the old site with an AI editing mark on them. They stay labelled until the shop sends originals.
const ILLUSTRATIVE = new Set(["/images/uno-verde-1.jpg", "/images/spin-2017-1.jpg"]);
export const isIllustrative = (src: string | undefined) => Boolean(src && ILLUSTRATIVE.has(src));

/** The cutouts made for the first stock come in four widths; one sent through the panel comes in one. */
export const cutSet = (src: string) => (src.startsWith("/images/recorte-") ? `${[320, 480, 800].map((w) => `${src.replace(".webp", `-${w}.webp`)} ${w}w`).join(", ")}, ${src} 1200w` : undefined);

/** Goes before the sizes of a picture as wide as a phone: a 3x screen is sent the 800 px file, not the heavier 1200 px one. */
export const PHONE = "(max-width: 700px) and (min-resolution: 2.5dppx) 60vw, ";

/** How wide the first picture of the car page is. The page and the early request of the server must agree. */
export const CARD_SIZES = `${PHONE}(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 32vw`;
export const YARD_SIZES = "260px";
export const CAR_SIZES = `${PHONE}(max-width: 860px) 100vw, 66vw`;

/** What a listing still needs before visitors can see it. Used by the panel and enforced by the API. */
export function missingToPublish(v: Pick<Vehicle, "marca" | "modelo" | "preco" | "ano" | "cambio" | "combustivel">): string[] {
  return [!v.marca.trim() && "marca", !v.modelo.trim() && "modelo", !(v.preco > 0) && "preço", !v.ano && "ano", !v.combustivel && "combustível", !v.cambio && "câmbio"].filter((x): x is string => Boolean(x));
}
