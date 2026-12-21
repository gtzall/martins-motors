import { formatPrice } from "./format.js";
import type { Vehicle } from "./vehicle.js";

export const SITE_URL = "https://mm-ten-blond.vercel.app";

// Only facts already in the shop's own material. Street address, e-mail and social profiles are left out on purpose:
// the previous site had a placeholder-looking number, an unconfirmed mailbox and links to the Facebook and Instagram home pages.
export const BUSINESS = {
  name: "MM Martins Multimarcas",
  whatsapp: "5511953501557",
  phoneDisplay: "(11) 95350-1557",
  city: "Guarulhos",
  state: "SP",
  hours: [
    { days: "Segunda a sexta", time: "9h às 18h" },
    { days: "Sábado", time: "9h às 14h" },
    { days: "Domingo", time: "Fechado" },
  ],
  cardInstallments: 18,
} as const;

export function whatsappUrl(message: string) {
  return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(message)}`;
}

/** Where a listing has no value the site says "Consultar", and this is what asking opens. */
export const askUrl = (what: string, car: string) => whatsappUrl(`Olá! Pode me informar ${what} do ${car} que está no site?`);

export function interestUrl(v: Pick<Vehicle, "marca" | "modelo" | "versao" | "ano" | "preco" | "status">) {
  const name = `${v.marca} ${v.modelo} ${v.versao} ${v.ano}`.replace(/\s+/g, " ").trim();
  return whatsappUrl(
    v.status === "vendido"
      ? `Olá! Vi no site que o ${name} foi vendido. Vocês têm algum parecido?`
      : `Olá! Tenho interesse no ${name}${v.preco > 0 ? ` (${formatPrice(v.preco)})` : ""} que vi no site. Ele ainda está disponível?`,
  );
}

export const HELLO_URL = whatsappUrl("Olá! Vim pelo site da MM Martins.");
