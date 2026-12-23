import type { Vehicle } from "./vehicle";

export type Appraisal = {
  nome: string;
  marca: string;
  modelo: string;
  ano: string;
  km: string;
  cor: string;
  combustivel: string;
  cambio: string;
  objetivo: "Vender" | "Trocar";
  obs: string;
  /** The car of the shop the visitor wants, when trading for one. */
  por?: string;
  /** What that car's listing says of an exchange, and the only kind it takes. */
  aceita?: Vehicle["troca"];
  so?: string;
};

export const EMPTY_APPRAISAL: Appraisal = { nome: "", marca: "", modelo: "", ano: "", km: "", cor: "", combustivel: "", cambio: "", objetivo: "Vender", obs: "" };

export type AppraisalErrors = Partial<Record<keyof Appraisal, string>>;

export function validateAppraisal(f: Appraisal, thisYear = new Date().getFullYear()): AppraisalErrors {
  const e: AppraisalErrors = {};
  if (!f.nome.trim()) e.nome = "Escreva seu nome.";
  if (!f.marca.trim()) e.marca = "Escreva a marca, por exemplo Fiat.";
  if (!f.modelo.trim()) e.modelo = "Escreva o modelo, por exemplo Uno Way.";
  const ano = Number(f.ano);
  if (!Number.isInteger(ano) || ano < 1950 || ano > thisYear + 1) e.ano = `Use um ano entre 1950 e ${thisYear + 1}.`;
  return e;
}

export function appraisalMessage(f: Appraisal) {
  return [
    `Olá! Quero ${f.objetivo === "Trocar" ? `dar meu carro na troca${f.por ? ` pelo ${f.por}` : ""}` : "vender meu carro"}.`,
    f.objetivo === "Trocar" && f.por && f.aceita !== "sim" && (f.aceita === "so" && f.so ? `Vi que a troca é só por ${f.so}. O meu serve?` : "O anúncio não fala de troca. Vocês aceitam?"),
    `Nome: ${f.nome.trim()}`,
    `Carro: ${f.marca.trim()} ${f.modelo.trim()} ${f.ano}`,
    f.km && `Km: ${Number(f.km).toLocaleString("pt-BR")}`,
    f.cor && `Cor: ${f.cor}`,
    [f.combustivel && `Combustível: ${f.combustivel}.`, f.cambio && `Câmbio: ${f.cambio}.`].filter(Boolean).join(" "),
    f.obs.trim() && `Observações: ${f.obs.trim()}`,
    "Posso mandar as fotos por aqui.",
  ]
    .filter(Boolean)
    .join("\n");
}
