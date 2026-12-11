export const SITE_URL = "https://mm-ten-blond.vercel.app";

// Business facts, all taken from the previous version of the site. Nothing here is invented.
export const BUSINESS = {
  name: "MM Martins Multimarcas",
  shortName: "Martins Motors",
  whatsapp: "5511953501557",
  phoneDisplay: "(11) 95350-1557",
  phoneE164: "+55-11-95350-1557",
  email: "contato@mmmartins.com.br",
  street: "Av. Martins Junior, 123",
  district: "Jd. Bela Vista",
  city: "Guarulhos",
  state: "SP",
  hours: [
    { days: "Segunda a sexta", time: "9h às 18h" },
    { days: "Sábado", time: "9h às 14h" },
    { days: "Domingo", time: "Fechado" },
  ],
  cardInstallments: 18,
} as const;

export const ADDRESS_LINE = `${BUSINESS.street}, ${BUSINESS.district}, ${BUSINESS.city} - ${BUSINESS.state}`;

export const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS_LINE)}`;

export function whatsappUrl(message: string) {
  return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(message)}`;
}
