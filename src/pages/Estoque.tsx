import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LoadError, RowSkeleton, StockHead, StockRow } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { activeFilterCount, applyFilters, filtersToParams, parseFilters, SORT_LABEL, type Filters, type SortKey } from "../lib/filters";
import { useMeta } from "../lib/useMeta";

const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));

export default function Estoque() {
  useMeta("Estoque de carros usados", "Todos os carros à venda na MM Martins Multimarcas, em Guarulhos. Filtre por marca, preço, ano, combustível e câmbio.", "/estoque");
  const { vehicles, error, retry } = useVehicles();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const filters = useMemo(() => parseFilters(params), [params]);

  const options = useMemo(
    () => ({
      marca: unique(vehicles?.map((v) => v.marca) ?? []),
      combustivel: unique(vehicles?.map((v) => v.combustivel) ?? []),
      cambio: unique(vehicles?.map((v) => v.cambio) ?? []),
    }),
    [vehicles],
  );
  const result = useMemo(() => (vehicles ? applyFilters(vehicles, filters) : []), [vehicles, filters]);
  const count = activeFilterCount(filters);

  const update = (patch: Partial<Filters>) => setParams(filtersToParams({ ...filters, ...patch }), { replace: true });
  const toggle = (key: "marca" | "combustivel" | "cambio", value: string) =>
    update({ [key]: filters[key].includes(value) ? filters[key].filter((x) => x !== value) : [...filters[key], value] });
  const num = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.round(Number(v)) || 0));

  const group = (key: "marca" | "combustivel" | "cambio", legend: string) =>
    options[key].length > 0 && (
      <fieldset>
        <legend>{legend}</legend>
        <div className="chips">
          {options[key].map((o) => (
            <label key={o} className="chip">
              <input type="checkbox" checked={filters[key].includes(o)} onChange={() => toggle(key, o)} />
              <span>{o}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );

  return (
    <div className="page wrap">
      <h1 className="page-title display">Estoque</h1>
      <div className="estoque">
        <aside className={`filters ${open ? "filters--open" : ""}`} id="filtros" aria-label="Filtros">
          {group("marca", "Marca")}
          <fieldset>
            <legend>Preço (R$)</legend>
            <div className="range">
              <label className="field">
                <span>Mínimo</span>
                <input className="input tnum" inputMode="numeric" type="number" min={0} step={1000} value={filters.precoMin ?? ""} onChange={(e) => update({ precoMin: num(e.target.value) })} />
              </label>
              <label className="field">
                <span>Máximo</span>
                <input className="input tnum" inputMode="numeric" type="number" min={0} step={1000} value={filters.precoMax ?? ""} onChange={(e) => update({ precoMax: num(e.target.value) })} />
              </label>
            </div>
          </fieldset>
          <fieldset>
            <legend>Ano</legend>
            <div className="range">
              <label className="field">
                <span>De</span>
                <input className="input tnum" inputMode="numeric" type="number" min={1950} value={filters.anoMin ?? ""} onChange={(e) => update({ anoMin: num(e.target.value) })} />
              </label>
              <label className="field">
                <span>Até</span>
                <input className="input tnum" inputMode="numeric" type="number" min={1950} value={filters.anoMax ?? ""} onChange={(e) => update({ anoMax: num(e.target.value) })} />
              </label>
            </div>
          </fieldset>
          {group("combustivel", "Combustível")}
          {group("cambio", "Câmbio")}
          {count > 0 && (
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setParams(filters.ordem === "relevancia" ? {} : { ordem: filters.ordem }, { replace: true })}>
              Limpar filtros ({count})
            </button>
          )}
        </aside>

        <section aria-label="Resultados">
          <div className="estoque__bar">
            <p className="estoque__count tnum" aria-live="polite">
              {vehicles ? `${result.length} ${result.length === 1 ? "carro" : "carros"}` : "Carregando"}
            </p>
            <button type="button" className="btn btn--ghost btn--small filters-toggle" aria-expanded={open} aria-controls="filtros" onClick={() => setOpen((o) => !o)}>
              Filtros{count ? ` (${count})` : ""}
            </button>
            <label className="estoque__sort">
              <span className="label">Ordenar</span>
              <select className="input" value={filters.ordem} onChange={(e) => update({ ordem: e.target.value as SortKey })}>
                {Object.entries(SORT_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && <LoadError message={error} retry={retry} />}
          {!vehicles && !error && (
            <ul className="stock-list" aria-busy="true">
              {Array.from({ length: 5 }, (_, i) => (
                <RowSkeleton key={i} />
              ))}
            </ul>
          )}
          {vehicles && result.length === 0 && (
            <div className="state">
              <h2>{vehicles.length ? "Nenhum carro com esses filtros." : "O estoque está vazio no momento."}</h2>
              <p>{vehicles.length ? "Tire um ou dois filtros, ou chame no WhatsApp: a loja pode ter algo chegando." : "Chame no WhatsApp para saber o que está chegando."}</p>
              {count > 0 && (
                <button type="button" className="btn" onClick={() => setParams({}, { replace: true })}>
                  Limpar filtros
                </button>
              )}
            </div>
          )}
          {result.length > 0 && (
            <ul className="stock-list">
              <StockHead />
              {result.map((v) => (
                <StockRow key={v.id} v={v} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
