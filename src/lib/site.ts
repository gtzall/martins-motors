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
    { days: "Segunda a sexta", time: "9h às 18h", on: [1, 2, 3, 4, 5], from: 9, to: 18 },
    { days: "Sábado", time: "9h às 14h", on: [6], from: 9, to: 14 },
    { days: "Domingo", time: "Fechado", on: [0], from: 0, to: 0 },
  ],
  cardInstallments: 18,
} as const;

const DAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const hoursOf = (day: number) => BUSINESS.hours.find((h) => (h.on as readonly number[]).includes(day))!;

/** Whether the shop is open by its own hours, in Guarulhos time wherever the visitor is. Holidays are not known here. */
export function shopNow(date = new Date()) {
  const part = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date).map((p) => [p.type, p.value]));
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(part.weekday);
  const hour = Number(part.hour) + Number(part.minute) / 60;
  const today = hoursOf(day);
  if (hour >= today.from && hour < today.to) return { open: true, day, hour, text: `Aberta agora, até as ${today.to}h` };
  if (hour < today.from) return { open: false, day, hour, text: `Fechada agora. Abre hoje às ${today.from}h` };
  let ahead = 1;
  while (!hoursOf((day + ahead) % 7).to) ahead++;
  const next = (day + ahead) % 7;
  return { open: false, day, hour, text: `Fechada agora. Abre ${ahead === 1 ? "amanhã" : DAYS[next]} às ${hoursOf(next).from}h` };
}

export function whatsappUrl(message: string) {
  return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(message)}`;
}

/** Where a listing has no value the site says "Consultar", and this is what asking opens. */
export const askUrl = (what: string, car: string) => whatsappUrl(`Olá! Pode me informar ${what} do ${car} que está no site?`);

/** For the cars whose only photo was edited by a machine. */
export const photosUrl = (car: string) => whatsappUrl(`Olá! Pode me mandar as fotos reais do ${car}, como ele está hoje no pátio?`);

export function interestUrl(v: Pick<Vehicle, "marca" | "modelo" | "versao" | "ano" | "preco" | "status">) {
  const name = `${v.marca} ${v.modelo} ${v.versao} ${v.ano}`.replace(/\s+/g, " ").trim();
  return whatsappUrl(
    v.status === "vendido"
      ? `Olá! Vi no site que o ${name} foi vendido. Vocês têm algum parecido?`
      : `Olá! Tenho interesse no ${name}${v.preco > 0 ? ` (${formatPrice(v.preco)})` : ""} que vi no site. Ele ainda está disponível?`,
  );
}

/** The way on when the stock has no answer: the shop hears what was searched for. */
export const wantedUrl = (q = "") => whatsappUrl(`Olá! Não achei no site o carro que procuro. Estou atrás de: ${q.trim()}`);

export const HELLO_URL = whatsappUrl("Olá! Vim pelo site da MM Martins.");
