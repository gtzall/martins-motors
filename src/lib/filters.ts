import type { Vehicle } from "./vehicle";

export type SortKey = "relevancia" | "menor-preco" | "maior-preco" | "mais-novo" | "menor-km";

export const SORT_LABEL: Record<SortKey, string> = {
  relevancia: "Destaques primeiro",
  "menor-preco": "Menor preço",
  "maior-preco": "Maior preço",
  "mais-novo": "Mais novo",
  "menor-km": "Menor km",
};

export type Filters = {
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
  for (const key of ["marca", "combustivel", "cambio"] as const) if (f[key].length) p.set(key, f[key].join(","));
  for (const key of ["precoMin", "precoMax", "anoMin", "anoMax"] as const) if (f[key] != null) p.set(key, String(f[key]));
  if (f.ordem !== "relevancia") p.set("ordem", f.ordem);
  return p;
}

export function activeFilterCount(f: Filters) {
  return (
    f.marca.length + f.combustivel.length + f.cambio.length +
    [f.precoMin, f.precoMax, f.anoMin, f.anoMax].filter((v) => v != null).length
  );
}

export function applyFilters(vehicles: Vehicle[], f: Filters): Vehicle[] {
  const out = vehicles.filter(
    (v) =>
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
