import { carName, type Vehicle } from "./vehicle.js";

type Terms = Pick<Vehicle, "marca" | "modelo" | "ano" | "troca" | "trocaPor" | "financia">;

/** What the listing says about taking a car in exchange. Silence is a question for the shop, never a yes. */
export function tradeTerms(v: Terms) {
  const kind = v.trocaPor.trim();
  if (v.troca === "sim") return { said: "Aceita troca", button: "Dar meu carro na troca", note: "" };
  if (v.troca === "nao") return { said: "Não aceita troca", button: "", note: "Este carro não entra em troca." };
  if (v.troca === "so" && kind) return { said: `Troca só por ${kind}`, button: "Oferecer meu carro na troca", note: `Na troca por este, a loja só aceita ${kind}.` };
  return { said: "", button: "Oferecer meu carro na troca", note: "O anúncio não diz se aceita troca. A mensagem já pergunta isso à loja." };
}

/** What the listing says about instalments, and how a figure may be introduced. `no` hides every instalment of this car. */
export function financeTerms(v: Terms) {
  if (v.financia === "nao") return { said: "Não é financiado", no: true, lead: "", note: "" };
  if (v.financia === "sim") return { said: "Aceita financiamento", no: false, lead: "Em", note: "" };
  return { said: "", no: false, lead: "Se a loja financiar, em", note: `O anúncio não diz se o ${carName(v)} pode ser financiado. A conta serve para você se planejar; confirme antes com a loja.` };
}

/** The line under a car's name begins the same in the page drawn by the server and in the app. */
export const lineStart = (v: Pick<Vehicle, "versao" | "ano" | "cambio">) => `${[[v.versao, v.ano].filter(Boolean).join(", "), v.cambio].filter(Boolean).join(". ")}.`;

/** Only what the listing states, for the line under the car's name. */
export const statedTerms = (v: Terms) => [v.troca === "sim" ? "" : tradeTerms(v).said, v.financia === "sim" ? "" : financeTerms(v).said].filter(Boolean).map((s) => `${s}.`).join(" ");

/** The text praises the mileage and no number backs it: the site has to say so beside the text. */
export const claimsKm = (v: Pick<Vehicle, "km" | "descricao">) => v.km == null && /quilometragem|baixa km|pouco rodado|\bkm\b/i.test(v.descricao);
