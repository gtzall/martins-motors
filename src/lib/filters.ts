import { gearsOf, readSearch } from "./search.js";
import { isForSale, type Vehicle } from "./vehicle.js";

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

/** How many cars for sale each option of a group would show with the other filters as they are. */
export function optionCounts(vehicles: Vehicle[], f: Filters, key: "marca" | "combustivel" | "cambio", favs: string[] = []) {
  const counts = new Map<string, number>();
  for (const v of applyFilters(vehicles, { ...f, [key]: [] }, favs)) for (const o of isForSale(v) ? (key === "cambio" ? gearsOf(v) : [v[key]]) : []) counts.set(o, (counts.get(o) ?? 0) + 1);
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
    .map((w) => ({ ...w, n: applyFilters(vehicles, { ...f, ...w.patch }, favs).filter(isForSale).length }))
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
  const search = readSearch(vehicles, f.q);
  const out = vehicles.filter(
    (v) =>
      search.matches(v) &&
      (!f.favoritos || favs.includes(v.id)) &&
      (!f.marca.length || f.marca.includes(v.marca)) &&
      (!f.combustivel.length || f.combustivel.includes(v.combustivel)) &&
      (!f.cambio.length || gearsOf(v).some((c) => f.cambio.includes(c))) &&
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
  const order = f.ordem === "relevancia" ? (search.sort ?? f.ordem) : f.ordem;
  // Sold cars always sink to the end, whatever the sort.
  return out.sort((a, b) => sold(a) - sold(b) || by[order](a, b));
}

/** The questions most people arrive with. One tap turns each on or off, and only those with an answer in the stock are shown. */
const QUICK: { label: string; on: (f: Filters) => boolean; add: Partial<Filters>; drop: Partial<Filters> }[] = [
  { label: "Automático", on: (f) => f.cambio.join() === "Automático", add: { cambio: ["Automático"] }, drop: { cambio: [] } },
  { label: "Manual", on: (f) => f.cambio.join() === "Manual", add: { cambio: ["Manual"] }, drop: { cambio: [] } },
  { label: "Até 40 mil", on: (f) => f.precoMax === 40_000, add: { precoMax: 40_000 }, drop: { precoMax: null } },
  { label: "7 lugares", on: (f) => f.q === "7 lugares", add: { q: "7 lugares" }, drop: { q: "" } },
];

export const quickFilters = (vehicles: Vehicle[] | null, f: Filters) =>
  QUICK.filter((o) => o.on(f) || (vehicles && applyFilters(vehicles, { ...parseFilters(new URLSearchParams()), ...o.add }).some(isForSale)));
