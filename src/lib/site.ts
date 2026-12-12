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

export const HELLO_URL = whatsappUrl("Olá! Vim pelo site da MM Martins.");
