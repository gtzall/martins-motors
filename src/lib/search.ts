import type { SortKey } from "./filters.js";
import { fold } from "./paint.js";
import { isForSale, type Vehicle } from "./vehicle.js";

const PLAIN = new Set("carro carros automovel veiculo veiculos usado usados usada seminovo seminovos de do da no na em com e o a um uma r$ reais ano cor cambio por para pra que ser seja tem ter mais bem bom boa quero queria procuro preciso busco meu minha".split(" "));
const LIMIT = /(?:^|\s)(ate|abaixo de|menos de|a partir de|acima de|mais de)\s+(?:r\$\s*)?(\d[\d.]*)(?:,\d+)?\s*(mil|k)?(?=\s|$)/g;

/** A price with nothing before it is what the visitor can pay: "40 mil", "R$ 40.000", "40.000". */
const AMOUNT = /(?:^|\s)(?:r\$\s*(\d[\d.]*)(?:,\d+)?\s*(mil|k)?|(\d[\d.]*)\s*(mil|k)|(\d{1,3}(?:\.\d{3})+)(?:,\d+)?)(?!\s*km)(?=\s|$)/g;

/** Words of comparison say nothing about one car, so they put the stock in order. */
const ORDER: [RegExp, SortKey][] = [
  [/\b(?:barat\w*|em conta|(?:menor|baixo) preco|preco (?:menor|baixo))\b/g, "menor-preco"],
  [/\b(?:(?:baixa|pouca|menor|menos) (?:km|quilometragem)|(?:pouco|menos) rodad\w)\b/g, "menor-km"],
  [/\b(?:nov[oa]s?|recentes?)\b/g, "mais-novo"],
];

type Listing = { fields: string; words: string[]; all: string };
type Test = (t: Listing) => boolean;

/** Wishes the shop answers in its own words. A car counts only when its listing says so. */
const WISHES: [RegExp, Test][] = [
  [/\b(\d) ?(?:lugares|assentos|pessoas)\b/g, () => false], // the number is read below
  [/\b(?:famil\w+|criancas?|filhos?)\b/g, (t) => /\bfamili|\b[67] lugares/.test(t.all)],
  [/\b(?:grandes?|espacos\w+)\b/g, (t) => /\b[67] lugares/.test(t.all) || (/\bespacos|\bamplo/.test(t.all) && !/\bcompact/.test(t.all))],
  [/\b(?:primeiro carro|iniciante)\b/g, (t) => t.all.includes("primeiro carro")],
  [/\b(?:pequen\w+|compact\w+)\b/g, (t) => /\bcompact/.test(t.all)],
  [/\b(?:economic\w+)\b/g, (t) => /\beconomic/.test(t.all)],
];

const SAME: Record<string, string> = { vw: "volkswagen", volks: "volkswagen", wolks: "volkswagen", gm: "chevrolet", chevy: "chevrolet", pejo: "peugeot", reno: "renault", alcool: "etanol", aut: "automatico" };

/** "automatico ate 40 mil" is a gearbox and a price limit; "a partir de 2012" is a year; "barato" is an order. */
export function readQuery(q: string) {
  const limits: { of: "preco" | "ano"; max: boolean; value: number }[] = [];
  const wishes: Test[] = [];
  let sort: SortKey | undefined;
  let rest = fold(q).replace(LIMIT, (_, word: string, digits: string, thousands?: string) => {
    const n = Number(digits.replace(/\./g, ""));
    const isYear = !thousands && !digits.includes(".") && n >= 1950 && n <= 2100;
    limits.push({ of: isYear ? "ano" : "preco", max: /^(ate|abaixo|menos)/.test(word), value: thousands || n < 1000 ? n * 1000 : n });
    return " ";
  }).replace(AMOUNT, (_, a?: string, milA?: string, b?: string, milB?: string, c?: string) => {
    const n = Number((a ?? b ?? c)!.replace(/\./g, ""));
    limits.push({ of: "preco", max: true, value: milA || milB || n < 1000 ? n * 1000 : n });
    return " ";
  });
  for (const [ask, says] of WISHES)
    rest = rest.replace(ask, (_, seats?: string | number) => {
      wishes.push(typeof seats === "string" ? (t) => t.all.includes(`${seats} lugares`) : says);
      return " ";
    });
  for (const [ask, key] of ORDER)
    rest = rest.replace(ask, () => {
      sort ??= key;
      return " ";
    });
  return { limits, wishes, sort, words: rest.split(/[\s,;]+/).filter((w) => w && !PLAIN.has(w)).map((w) => SAME[w] ?? w) };
}

/** How a word sounds in Portuguese, so "foks", "frimont" and "corrola" find their cars. */
export const sound = (w: string) =>
  w
    .replace(/ch|sh/g, "X").replace(/ph/g, "f").replace(/h/g, "").replace(/x/g, "ks").replace(/ck|qu|q|c(?![eiy])/g, "k").replace(/[cz]/g, "s").replace(/g(?=[eiy])/g, "j")
    .replace(/ee|y/g, "i").replace(/oo/g, "u").replace(/w/g, "v").replace(/(.)\1+/g, "$1");

/** Letters added, dropped, changed or swapped between two words. */
function typos(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i || j) as number[]);
  for (let i = 0; i <= a.length; i++) d[i][0] = i;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** A gearbox that changes by itself answers to "automático" too. The listing keeps its own word. */
export const gearsOf = (v: Pick<Vehicle, "cambio">) => (v.cambio === "CVT" || v.cambio === "Automatizado" ? [v.cambio, "Automático"] : [v.cambio]);

function listing(v: Vehicle): Listing {
  const fields = fold([v.marca, v.modelo, v.versao, v.ano, v.cor, v.combustivel, ...gearsOf(v), ...v.opcionais].join(" "));
  // What the shop takes in exchange is another car, not this one.
  return { fields, words: fields.split(/[\s,()]+/), all: `${fields} ${fold(v.descricao).replace(/\btroca[^.]*/g, " ")}` };
}

/** From the surest reading of a word to the loosest: the first one that some car answers to is the one meant. */
function readings(word: string): Test[] {
  if (/^\d{1,2}$/.test(word)) return [(t) => t.words.includes(word)]; // "7" is not a 2017
  const own = sound(word);
  const slack = /\d/.test(word) || word.length < 4 ? 0 : word.length < 8 ? 1 : 2;
  return [
    (t) => t.words.some((w) => w.startsWith(word)),
    (t) => word.length > 3 && t.fields.includes(word),
    (t) => own.length > 2 && t.words.some((w) => sound(w).startsWith(own)),
    (t) => word.length > 3 && t.all.split(/[^a-z0-9]+/).includes(word),
    (t) => slack > 0 && t.words.some((w) => typos(word, w) <= slack || typos(word, w.slice(0, word.length)) <= slack),
  ];
}

/** Every word typed must be in the listing. `near` counts how many are, for when no car has them all. */
export function readSearch(vehicles: Vehicle[], q: string) {
  const { limits, wishes, words, sort } = readQuery(q);
  const texts = new Map(vehicles.map((v) => [v, listing(v)]));
  const said = words.map((word) => readings(word).find((has) => [...texts.values()].some(has)) ?? (() => false));
  const tests: ((v: Vehicle) => boolean)[] = [
    ...[...said, ...wishes].map((has) => (v: Vehicle) => has(texts.get(v)!)),
    ...limits.map((l) => (v: Vehicle) => (l.max ? v[l.of] <= l.value : v[l.of] >= l.value)),
  ];
  return { sort, matches: (v: Vehicle) => tests.every((ok) => ok(v)), near: (v: Vehicle) => tests.filter((ok) => ok(v)).length, budget: limits.find((l) => l.of === "preco")?.value };
}

/** When no car answers to the whole search: the ones for sale that answer to most of it, then the closest in price. */
export function nearestCars(vehicles: Vehicle[], q: string, n = 3) {
  const { near, budget } = readSearch(vehicles, q);
  const sale = vehicles.filter(isForSale);
  const far = (v: Vehicle) => (budget ? Math.abs(v.preco - budget) : -Number(v.destaque));
  const cars = [...sale].sort((a, b) => near(b) - near(a) || far(a) - far(b)).slice(0, n);
  return { cars, close: cars.length > 0 && (near(cars[0]) > 0 || budget != null) };
}
