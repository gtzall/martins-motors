import { fold } from "./paint.js";
import type { Vehicle } from "./vehicle.js";

export type SortKey = "relevancia" | "menor-preco" | "maior-preco" | "mais-novo" | "menor-km";

export const SORT_LABEL: Record<SortKey, string> = {
  relevancia: "Destaques primeiro",
  "menor-preco": "Menor preço",
  "maior-preco": "Maior preço",
  "mais-novo": "Mais novo",
  "menor-km": "Menor km",
};

export type Filters = {
  q: string;
  /** Only the cars the visitor saved. */
  favoritos: boolean;
  marca: string[];
  combustivel: string[];
  cambio: string[];
  precoMin: number | null;
  precoMax: number | null;
  anoMin: number | null;
  anoMax: number | null;
  ordem: SortKey;
};

const toNum = (v: string | null) => {
  if (v == null || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

const toList = (params: URLSearchParams, key: string) =>
  params.get(key)?.split(",").map((s) => s.trim()).filter(Boolean) ?? [];

export function parseFilters(params: URLSearchParams): Filters {
  const ordem = params.get("ordem") as SortKey | null;
  return {
    q: (params.get("q") ?? "").slice(0, 60),
    favoritos: params.get("favoritos") === "1",
    marca: toList(params, "marca"),
    combustivel: toList(params, "combustivel"),
    cambio: toList(params, "cambio"),
    precoMin: toNum(params.get("precoMin")),
    precoMax: toNum(params.get("precoMax")),
    anoMin: toNum(params.get("anoMin")),
    anoMax: toNum(params.get("anoMax")),
    ordem: ordem && ordem in SORT_LABEL ? ordem : "relevancia",
  };
}

export function filtersToParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q);
  if (f.favoritos) p.set("favoritos", "1");
  for (const key of ["marca", "combustivel", "cambio"] as const) if (f[key].length) p.set(key, f[key].join(","));
  for (const key of ["precoMin", "precoMax", "anoMin", "anoMax"] as const) if (f[key] != null) p.set(key, String(f[key]));
  if (f.ordem !== "relevancia") p.set("ordem", f.ordem);
  return p;
}

export function activeFilterCount(f: Filters) {
  return (
    Number(Boolean(f.q.trim())) + Number(f.favoritos) + f.marca.length + f.combustivel.length + f.cambio.length +
    [f.precoMin, f.precoMax, f.anoMin, f.anoMax].filter((v) => v != null).length
  );
}

const PLAIN = new Set(["carro", "carros", "de", "do", "da", "com", "e", "o", "a", "um", "r$", "reais", "ano", "cor", "cambio", "por"]);
const LIMIT = /(?:^|\s)(ate|abaixo de|menos de|a partir de|acima de|mais de)\s+(?:r\$\s*)?(\d[\d.]*)(?:,\d+)?\s*(mil|k)?(?=\s|$)/g;

/** A price with nothing before it is what the visitor can pay: "40 mil", "R$ 40.000", "40.000". */
const AMOUNT = /(?:^|\s)(?:r\$\s*(\d[\d.]*)(?:,\d+)?\s*(mil|k)?|(\d[\d.]*)\s*(mil|k)|(\d{1,3}(?:\.\d{3})+)(?:,\d+)?)(?!\s*km)(?=\s|$)/g;

/** "automatico ate 40 mil" is a gearbox and a price limit; "a partir de 2012" is a year. */
export function readQuery(q: string) {
  const limits: { of: "preco" | "ano"; max: boolean; value: number }[] = [];
  const rest = fold(q).replace(LIMIT, (_, word: string, digits: string, thousands?: string) => {
    const n = Number(digits.replace(/\./g, ""));
    const isYear = !thousands && !digits.includes(".") && n >= 1950 && n <= 2100;
    limits.push({ of: isYear ? "ano" : "preco", max: /^(ate|abaixo|menos)/.test(word), value: thousands || n < 1000 ? n * 1000 : n });
    return " ";
  }).replace(AMOUNT, (_, a?: string, milA?: string, b?: string, milB?: string, c?: string) => {
    const n = Number((a ?? b ?? c)!.replace(/\./g, ""));
    limits.push({ of: "preco", max: true, value: milA || milB || n < 1000 ? n * 1000 : n });
    return " ";
  });
  return { limits, words: rest.split(/\s+/).filter((w) => w && !PLAIN.has(w)) };
}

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

/** Every word typed must appear somewhere in the listing's own fields. A word no car has may carry a typing error. */
export function textMatcher(vehicles: Vehicle[], q: string): (v: Vehicle) => boolean {
  const { limits, words } = readQuery(q);
  if (!limits.length && !words.length) return () => true;
  const texts = new Map(vehicles.map((v) => [v, fold([v.marca, v.modelo, v.versao, v.ano, v.cor, v.combustivel, v.cambio, ...v.opcionais].join(" "))]));
  const tests = words.map((word) => {
    // "7 lugares" is not a 2017 car with 5 seats: a short number has to be the whole word.
    if (/^\d{1,2}$/.test(word)) return (t: string) => t.split(/\s+/).includes(word);
    if ([...texts.values()].some((t) => t.includes(word))) return (t: string) => t.includes(word);
    const slack = /\d/.test(word) || word.length < 4 ? 0 : word.length < 8 ? 1 : 2;
    return (t: string) => slack > 0 && t.split(/\s+/).some((w) => typos(word, w) <= slack || typos(word, w.slice(0, word.length)) <= slack);
  });
  return (v) => tests.every((has) => has(texts.get(v)!)) && limits.every((l) => (l.max ? v[l.of] <= l.value : v[l.of] >= l.value));
}

/** How many cars each option of a group would show with the other filters as they are. */
export function optionCounts(vehicles: Vehicle[], f: Filters, key: "marca" | "combustivel" | "cambio", favs: string[] = []) {
  const counts = new Map<string, number>();
  for (const v of applyFilters(vehicles, { ...f, [key]: [] }, favs)) counts.set(v[key], (counts.get(v[key]) ?? 0) + 1);
  return counts;
}

/** When nothing passes: which single filter to drop, and how many cars come back. The best three. */
export function waysOut(vehicles: Vehicle[], f: Filters, favs: string[] = []) {
  const ways: { label: string; patch: Partial<Filters> }[] = [
    ...(f.q.trim() ? [{ label: `a busca “${f.q.trim()}”`, patch: { q: "" } }] : []),
    ...(f.favoritos ? [{ label: "o filtro de favoritos", patch: { favoritos: false } }] : []),
    ...(["marca", "combustivel", "cambio"] as const).filter((k) => f[k].length).map((k) => ({ label: f[k].join(", "), patch: { [k]: [] } })),
    ...(f.precoMin != null || f.precoMax != null ? [{ label: "o limite de preço", patch: { precoMin: null, precoMax: null } }] : []),
    ...(f.anoMin != null || f.anoMax != null ? [{ label: "o limite de ano", patch: { anoMin: null, anoMax: null } }] : []),
  ];
  return ways
    .map((w) => ({ ...w, n: applyFilters(vehicles, { ...f, ...w.patch }, favs).length }))
    .filter((w) => w.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3);
}

/** Cars for sale closest to this one: price weighs most, then gearbox, brand and fuel. */
export function similarCars(car: Vehicle, all: Vehicle[], n = 3): Vehicle[] {
  const distance = (v: Vehicle) =>
    Math.abs(v.preco - car.preco) / Math.max(1, car.preco) + (v.cambio === car.cambio ? 0 : 0.25) + (v.marca === car.marca ? 0 : 0.15) + (v.combustivel === car.combustivel ? 0 : 0.1);
  return all
    .filter((v) => v.id !== car.id && v.status !== "vendido")
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, n);
}

export function applyFilters(vehicles: Vehicle[], f: Filters, favs: string[] = []): Vehicle[] {
  const saysSo = textMatcher(vehicles, f.q);
  const out = vehicles.filter(
    (v) =>
      saysSo(v) &&
      (!f.favoritos || favs.includes(v.id)) &&
      (!f.marca.length || f.marca.includes(v.marca)) &&
      (!f.combustivel.length || f.combustivel.includes(v.combustivel)) &&
      (!f.cambio.length || f.cambio.includes(v.cambio)) &&
      (f.precoMin == null || v.preco >= f.precoMin) &&
      (f.precoMax == null || v.preco <= f.precoMax) &&
      (f.anoMin == null || v.ano >= f.anoMin) &&
      (f.anoMax == null || v.ano <= f.anoMax),
  );
  const sold = (v: Vehicle) => (v.status === "vendido" ? 1 : 0);
  const by: Record<SortKey, (a: Vehicle, b: Vehicle) => number> = {
    relevancia: (a, b) => Number(b.destaque) - Number(a.destaque),
    "menor-preco": (a, b) => a.preco - b.preco,
    "maior-preco": (a, b) => b.preco - a.preco,
    "mais-novo": (a, b) => b.ano - a.ano,
    "menor-km": (a, b) => (a.km ?? Infinity) - (b.km ?? Infinity),
  };
  // Sold cars always sink to the end, whatever the sort.
  return out.sort((a, b) => sold(a) - sold(b) || by[f.ordem](a, b));
}
