import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Navigate, useSearchParams } from "react-router-dom";
import { IconClose, IconTune, IconWhatsApp } from "../components/Icons";
import { MoneyInput } from "../components/MoneyInput";
import { Roll } from "../components/Roll";
import { CompareTray } from "../components/CompareTray";
import { CarCard, CarSkeletons, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { activeFilterCount, applyFilters, filtersToParams, optionCounts, parseFilters, quickFilters, SORT_LABEL, waysOut, type Filters, type SortKey } from "../lib/filters";
import { gearsOf, nearestCars } from "../lib/search";
import { BUSINESS, wantedUrl } from "../lib/site";
import { isForSale } from "../lib/vehicle";
import { useFlip } from "../lib/useFlip";
import { PAGES } from "../lib/pages";
import { useMeta } from "../lib/useMeta";

const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
type ListKey = "marca" | "combustivel" | "cambio";

/** Commits only a full four digit year, so typing 2012 does not filter by 2, 20 and 201. */
function YearInput({ value, label, placeholder, onChange }: { value: number | null; label: string; placeholder: string; onChange: (v: number | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className="input"
      inputMode="numeric"
      aria-label={label}
      placeholder={placeholder}
      value={draft ?? (value == null ? "" : String(value))}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        const t = e.target.value.replace(/\D/g, "").slice(0, 4);
        setDraft(t);
        if (t.length === 4) onChange(Number(t));
        else if (value != null) onChange(null);
      }}
    />
  );
}

export default function Estoque() {
  useMeta(PAGES["/estoque"], "/estoque");
  const { vehicles, error, retry } = useVehicles();
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);
  const sheet = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const options = useMemo(
    () => ({
      marca: unique(vehicles?.filter(isForSale).map((v) => v.marca) ?? []),
      combustivel: unique(vehicles?.filter(isForSale).map((v) => v.combustivel) ?? []),
      cambio: unique(vehicles?.filter(isForSale).flatMap(gearsOf) ?? []),
    }),
    [vehicles],
  );
  const result = useMemo(() => (vehicles ? applyFilters(vehicles, filters) : []), [vehicles, filters]);
  const sale = result.filter(isForSale).length;
  const near = useMemo(() => (vehicles && !sale && filters.q.trim() ? nearestCars(vehicles, filters.q) : null), [vehicles, sale, filters.q]);
  const count = activeFilterCount(filters);
  const quick = quickFilters(vehicles, filters);
  const quickOn = quick.filter((o) => o.on(filters)).length;
  const search = filters.q.trim() && filters.q !== "7 lugares" ? filters.q.trim() : "";
  const ways = vehicles && !result.length ? waysOut(vehicles, filters) : [];
  useFlip(list, result.map((v) => v.id).join());

  // The old address of the saved cars.
  if (filters.favoritos) return <Navigate to="/favoritos" replace />;

  const update = (patch: Partial<Filters>) => setParams(filtersToParams({ ...filters, ...patch }), { replace: true });
  const toggle = (key: ListKey, value: string) =>
    update({ [key]: filters[key].includes(value) ? filters[key].filter((x) => x !== value) : [...filters[key], value] });
  const clear = () => setParams(filters.ordem === "relevancia" ? {} : { ordem: filters.ordem }, { replace: true });
  const done = () => {
    flushSync(() => sheet.current?.close());
    results.current?.scrollIntoView({ block: "nearest" });
  };

  const group = (key: ListKey, legend: string) =>
    options[key].length > 1 && (
      <fieldset>
        <legend className="label">{legend}</legend>
        <div className="chips">
          {options[key].map((o) => {
            const n = optionCounts(vehicles ?? [], filters, key).get(o) ?? 0;
            const on = filters[key].includes(o);
            return (
              <label key={o} className="chip">
                <input type="checkbox" checked={on} disabled={!n && !on} onChange={() => toggle(key, o)} />
                {o}{" "}
                <small>
                  {n}
                  <span className="sr-only"> {n === 1 ? "carro" : "carros"}</span>
                </small>
              </label>
            );
          })}
        </div>
      </fieldset>
    );

  return (
    <div className="page wrap">
      <div className="stock-head">
        <h1 className="page-title" aria-live="polite">
          {vehicles ? (
            <>
              <Roll text={String(sale)} /> {sale === 1 ? "carro" : "carros"} {count ? "assim" : "no pátio"}
            </>
          ) : (
            "Carros no pátio"
          )}
        </h1>
        <div className="chips" role="group" aria-label="Filtros rápidos">
          <button type="button" className="chip" aria-pressed={!count} onClick={clear}>
            Todos
          </button>
          {search && (
            <button type="button" className="chip" aria-pressed="true" aria-label={`Tirar a busca ${search}`} onClick={() => update({ q: "" })}>
              “{search}” <IconClose size={16} />
            </button>
          )}
          {quick.map((o) => (
            <button key={o.label} type="button" className="chip" aria-pressed={o.on(filters)} onClick={() => update(o.on(filters) ? o.drop : o.add)}>
              {o.label}
            </button>
          ))}
          <button type="button" className="chip" aria-haspopup="dialog" onClick={() => sheet.current?.showModal()}>
            <IconTune size={18} /> Filtros
            {count > quickOn + (search ? 1 : 0) && <small>{count}</small>}
          </button>
        </div>
      </div>

      <dialog ref={sheet} className="drawer" aria-labelledby="filtros-titulo" onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}>
        <form
          className="filters"
          onSubmit={(e) => {
            e.preventDefault();
            done();
          }}
        >
          <div className="filters__top">
            <h2 id="filtros-titulo">Filtros</h2>
            <button type="button" className="square" aria-label="Fechar os filtros" onClick={() => sheet.current?.close()}>
              <IconClose />
            </button>
          </div>
          <label className="field">
            <span>Busca</span>
            <input className="input" type="search" enterKeyHint="search" maxLength={60} placeholder="Automático até 60 mil" value={filters.q} onChange={(e) => update({ q: e.target.value })} />
          </label>
          {group("marca", "Marca")}
          {group("cambio", "Câmbio")}
          {group("combustivel", "Combustível")}
          <div className="filters__group" role="group" aria-label="Preço">
            <span className="label">Preço</span>
            <span className="range">
              <MoneyInput aria-label="Preço mínimo" placeholder="de" value={filters.precoMin} onChange={(v) => update({ precoMin: v })} />
              <MoneyInput aria-label="Preço máximo" placeholder="até" value={filters.precoMax} onChange={(v) => update({ precoMax: v })} />
            </span>
          </div>
          <div className="filters__group" role="group" aria-label="Ano">
            <span className="label">Ano</span>
            <span className="range">
              <YearInput label="Ano inicial" placeholder="de" value={filters.anoMin} onChange={(v) => update({ anoMin: v })} />
              <YearInput label="Ano final" placeholder="até" value={filters.anoMax} onChange={(v) => update({ anoMax: v })} />
            </span>
          </div>
          <label className="field">
            <span>Ordem</span>
            <select className="input" value={filters.ordem} onChange={(e) => update({ ordem: e.target.value as SortKey })}>
              {Object.entries(SORT_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="filters__end">
            {count > 0 && (
              <button type="button" className="linkish" onClick={clear}>
                Limpar
              </button>
            )}
            <button type="submit" className="btn">
              {sale === 1 ? "Ver 1 carro" : sale ? `Ver ${sale} carros` : result.length ? "Ver os vendidos" : "Nenhum carro assim"}
            </button>
          </div>
        </form>
      </dialog>

      <section ref={results} className="results" aria-label="Resultados" aria-busy={!vehicles && !error}>
        {error && <LoadError message={error} retry={retry} />}
        {!vehicles && !error && <CarSkeletons />}
        {vehicles && result.length === 0 && (
          <div className="state">
            <h2>{vehicles.length ? "Nenhum carro passa por esses filtros." : "O pátio está vazio no momento."}</h2>
            <p>{vehicles.length ? "Tire um filtro, ou conte o que procura: a loja pode ter algo chegando." : "Conte o que procura e pergunte o que está chegando."}</p>
            <div className="state__actions">
              {ways.map((w) => (
                <button key={w.label} type="button" className="btn" onClick={() => update(w.patch)}>
                  Tirar {w.label} e ver {w.n === 1 ? "1 carro" : `${w.n} carros`}
                </button>
              ))}
              {count > 0 && (
                <button type="button" className={`btn ${ways.length ? "btn--soft" : ""}`} onClick={clear}>
                  Ver todos os carros
                </button>
              )}
              <a className="link" href={wantedUrl(filters.q)} target="_blank" rel="noopener noreferrer">
                Contar no WhatsApp {BUSINESS.phoneDisplay}
              </a>
            </div>
          </div>
        )}
        {vehicles && (
          <ul ref={list} className="stock" aria-hidden={result.length === 0}>
            {result.map((v, i) => (
              <CarCard key={v.id} v={v} eager={i === 0} ahead={i < 3} />
            ))}
            {result.length > 0 && (
              <li className="wanted">
                <p>Não achou o seu?</p>
                <a className="btn btn--soft" href={wantedUrl(filters.q)} target="_blank" rel="noopener noreferrer">
                  <IconWhatsApp /> Contar o que procuro
                </a>
              </li>
            )}
          </ul>
        )}
        {near && near.cars.length > 0 && (
          <>
            <h2 className="near">{near.close ? "O que chega mais perto" : "Estes estão no pátio"}</h2>
            <ul className="stock">
              {near.cars.map((v) => (
                <CarCard key={v.id} v={v} as="h3" ahead />
              ))}
            </ul>
          </>
        )}
        {vehicles && <CompareTray vehicles={vehicles} />}
      </section>
    </div>
  );
}
