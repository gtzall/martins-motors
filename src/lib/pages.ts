import { formatKm, formatPrice } from "./format.js";
import { BUSINESS } from "./site.js";
import { carName, cutSet, PHONE, vehiclePath, type Vehicle } from "./vehicle.js";

export type PageMeta = { title: string; description: string; path?: string; image?: string; noindex?: boolean; /** The main picture, asked for before the script runs. */ picture?: { src: string; set?: string; sizes: string } };

const GATE = "/images/recorte-freemont-2012.webp"; // the car behind the shutter of the panel

/** Title and description of every fixed page. The browser, the build and the car function all read them from here. */
export const PAGES = {
  "/": { title: "MM Martins Multimarcas | Carros usados em Guarulhos", description: "Carros usados em Guarulhos, com foto, preço e ficha de cada um. Compra, venda, troca e financiamento, em até 18x no cartão." },
  "/estoque": { title: "Estoque de carros usados", description: "Todos os carros à venda na MM Martins Multimarcas, em Guarulhos. Filtre por marca, preço, ano, combustível e câmbio." },
  "/comparar": { title: "Comparar carros", description: "Dois ou três carros do estoque da MM Martins Multimarcas lado a lado.", noindex: true },
  "/favoritos": { title: "Sua garagem", description: "Os carros da MM Martins Multimarcas que você guardou neste aparelho.", noindex: true },
  "/financiamento": { title: "Financiamento e parcelamento no cartão", description: `Simule as parcelas do seu carro de 12 a 60 vezes. A MM Martins também parcela em até ${BUSINESS.cardInstallments}x no cartão.` },
  "/avaliacao": { title: "Avalie seu carro", description: "Mande os dados do seu carro para a MM Martins avaliar, para venda ou troca. A mensagem sai pronta no WhatsApp." },
  "/contato": { title: "Contato", description: `WhatsApp e horário da MM Martins Multimarcas em Guarulhos: ${BUSINESS.phoneDisplay}.` },
  "/privacidade": { title: "Política de privacidade", description: "Como o site da MM Martins Multimarcas trata os seus dados." },
  "/termos": { title: "Termos de uso", description: "Condições de uso do site da MM Martins Multimarcas." },
  "/admin": { title: "Painel", description: "Área administrativa da MM Martins Multimarcas.", noindex: true, picture: { src: GATE, set: cutSet(GATE), sizes: `${PHONE}(max-width: 812px) 96vw, 1040px` } },
} satisfies Record<string, PageMeta>;

export const NOT_FOUND: PageMeta = { title: "Página não encontrada", description: "Esta página não existe no site da MM Martins Multimarcas.", noindex: true };

/** While the stock loads, or when it does not answer. */
export const UNKNOWN_CAR: PageMeta = { title: "Veículo", description: "Veículo do estoque da MM Martins Multimarcas." };

export const fullTitle = (title: string) => (title.includes("Martins") ? title : `${title} | MM Martins Multimarcas`);

export function carMeta(v: Vehicle): PageMeta {
  const price = v.preco > 0 ? formatPrice(v.preco) : "preço a consultar";
  const facts = [`${carName(v)}${v.versao ? ` ${v.versao}` : ""}`, v.cambio, v.combustivel, v.km == null ? "" : formatKm(v.km), v.cor && `cor ${v.cor.toLowerCase()}`];
  return {
    title: `${carName(v)}, ${price}`,
    description: `${facts.filter(Boolean).join(", ")}. ${price[0].toUpperCase()}${price.slice(1)} na MM Martins Multimarcas, Guarulhos.`,
    path: vehiclePath(v),
  };
}
