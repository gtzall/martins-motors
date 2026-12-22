import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { IconSearch, IconWhatsApp } from "../components/Icons";
import { MoneyInput } from "../components/MoneyInput";
import { Roll } from "../components/Roll";
import { CompareTray } from "../components/CompareTray";
import { CarCard, CarSkeletons, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { activeFilterCount, applyFilters, filtersToParams, optionCounts, parseFilters, SORT_LABEL, waysOut, type Filters, type SortKey } from "../lib/filters";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { useFlip } from "../lib/useFlip";
import { useSaved } from "../lib/saved";
import { PAGES } from "../lib/pages";
import { useMeta } from "../lib/useMeta";

const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
const WANTED = "Olá! Não achei no site o carro que procuro. Estou atrás de: ";
type ListKey = "marca" | "combustivel" | "cambio";

/** Commits only a full four digit year, so typing 2012 does not filter by 2, 20 and 201. */
function YearInput({ value, label, placeholder, onChange }: { value: number | null; label: string; placeholder: string; onChange: (v: number | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className="input tnum"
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
  const [open, setOpen] = useState(false);
  const { favs } = useSaved();
  const filters = useMemo(() => parseFilters(params), [params]);

  const options = useMemo(
    () => ({
      marca: unique(vehicles?.map((v) => v.marca) ?? []),
      combustivel: unique(vehicles?.map((v) => v.combustivel) ?? []),
      cambio: unique(vehicles?.map((v) => v.cambio) ?? []),
    }),
    [vehicles],
  );
  const result = useMemo(() => (vehicles ? applyFilters(vehicles, filters, favs) : []), [vehicles, filters, favs]);
  const count = activeFilterCount(filters);
  const ways = vehicles && !result.length ? waysOut(vehicles, filters, favs) : [];
  const noFavs = filters.favoritos && favs.length === 0;
  const list = useRef<HTMLUListElement>(null);
  useFlip(list, result.map((v) => v.id).join());

  const results = useRef<HTMLElement>(null);
  const done = () => {
    flushSync(() => setOpen(false));
    results.current?.scrollIntoView();
  };

  const update = (patch: Partial<Filters>) => setParams(filtersToParams({ ...filters, ...patch }), { replace: true });
  const toggle = (key: ListKey, value: string) =>
    update({ [key]: filters[key].includes(value) ? filters[key].filter((x) => x !== value) : [...filters[key], value] });
  const clear = () => setParams(filters.ordem === "relevancia" ? {} : { ordem: filters.ordem }, { replace: true });

  const group = (key: ListKey, legend: string) =>
    !vehicles && !error ? (
      <div className="lines__row" aria-hidden="true">
        <span className="lines__label">{legend}</span>
        <span className="skeleton" style={{ height: 44, maxWidth: "26rem" }} />
      </div>
    ) : (
      options[key].length > 1 && (
      <fieldset className="lines__row">
        <legend className="lines__label">{legend}</legend>
        <div className="checks">
          {options[key].map((o) => {
            const n = optionCounts(vehicles ?? [], filters, key, favs).get(o) ?? 0;
            const on = filters[key].includes(o);
            return (
            <label key={o} className={`check ${n || on ? "" : "is-none"}`}>
              <input type="checkbox" checked={on} disabled={!n && !on} onChange={() => toggle(key, o)} />
              <span>
                {o} <span className="check__n tnum">{n}<span className="sr-only"> {n === 1 ? "carro" : "carros"}</span></span>
              </span>
            </label>
            );
          })}
        </div>
      </fieldset>
      )
    );

  return (
    <div className="page page--shop wrap">
      <h1 className="page-title">Estoque</h1>

      <div className="filters paper">
        <div className="filters__bar">
          <p className="filters__count tnum" aria-live="polite">
            {vehicles ? <Roll text={result.length === 1 ? "1 carro" : `${result.length} carros`} /> : error ? "Sem resposta" : "Carregando"}
            {count > 0 && vehicles ? ` de ${vehicles.length}` : ""}
          </p>
          {count > 0 && (
            <button type="button" className="linkish filters__clear" onClick={clear}>
              {count === 1 ? "Limpar o filtro" : `Limpar os ${count} filtros`}
            </button>
          )}
          <label className="filters__search">
            <span className="sr-only">Buscar por texto</span>
            <IconSearch size={18} />
            <input className="input" type="search" enterKeyHint="search" maxLength={60} placeholder="Automático até 60 mil" value={filters.q} onChange={(e) => update({ q: e.target.value })} />
          </label>
          <label className="check filters__favs">
            <input type="checkbox" checked={filters.favoritos} onChange={() => update({ favoritos: !filters.favoritos })} />
            <span>Só favoritos</span>
          </label>
          <button type="button" className="btn btn--line btn--small filters__toggle" aria-expanded={open} aria-controls="filtros" onClick={() => setOpen((o) => !o)}>
            Filtrar{count ? ` (${count})` : ""}
          </button>
          <label className="filters__sort">
            <span className="sr-only">Ordenar por</span>
            <select className="input" value={filters.ordem} onChange={(e) => update({ ordem: e.target.value as SortKey })}>
              {Object.entries(SORT_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div id="filtros" role="group" aria-label="Filtros" className={`lines filters__form ${open ? "is-open" : ""}`}>
          {group("marca", "Marca")}
          {group("combustivel", "Combustível")}
          {group("cambio", "Câmbio")}
          <div className="lines__row" role="group" aria-label="Preço">
            <span className="lines__label">Preço</span>
            <span className="range">
              <MoneyInput aria-label="Preço mínimo" placeholder="de" value={filters.precoMin} onChange={(v) => update({ precoMin: v })} />
              <MoneyInput aria-label="Preço máximo" placeholder="até" value={filters.precoMax} onChange={(v) => update({ precoMax: v })} />
            </span>
          </div>
          <div className="lines__row" role="group" aria-label="Ano">
            <span className="lines__label">Ano</span>
            <span className="range">
              <YearInput label="Ano inicial" placeholder="de" value={filters.anoMin} onChange={(v) => update({ anoMin: v })} />
              <YearInput label="Ano final" placeholder="até" value={filters.anoMax} onChange={(v) => update({ anoMax: v })} />
            </span>
          </div>
          <button type="button" className="btn btn--ink filters__done" onClick={done}>
            {result.length === 1 ? "Ver 1 carro" : result.length ? `Ver ${result.length} carros` : "Nenhum carro assim"}
          </button>
        </div>
      </div>

      <section ref={results} className="results" aria-label="Resultados" aria-busy={!vehicles && !error}>
        {error && <LoadError message={error} retry={retry} />}
        {!vehicles && !error && <CarSkeletons />}
        {vehicles && result.length === 0 && (
          <div className="state">
            <h2>{!vehicles.length ? "O pátio está vazio no momento." : noFavs ? "Você ainda não salvou nenhum carro." : "Nenhum carro passa por esses filtros."}</h2>
            <p>{!vehicles.length ? "Conte o que procura e pergunte o que está chegando." : noFavs ? "Toque no coração da foto e o carro fica guardado aqui, neste aparelho." : "Tire um filtro, ou conte o que procura: a loja pode ter algo chegando."}</p>
            <div className="state__actions">
              {ways.map((w) => (
                <button key={w.label} type="button" className="btn btn--ink" onClick={() => update(w.patch)}>
                  Tirar {w.label} e ver {w.n === 1 ? "1 carro" : `${w.n} carros`}
                </button>
              ))}
              {count > 0 && (
                <button type="button" className={`btn ${ways.length ? "btn--line" : "btn--ink"}`} onClick={clear}>
                  Ver todos os carros
                </button>
              )}
              <a className="link" href={whatsappUrl(WANTED)} target="_blank" rel="noopener noreferrer">
                Contar no WhatsApp {BUSINESS.phoneDisplay}
              </a>
            </div>
          </div>
        )}
        {vehicles && (
          <ul ref={list} className="stock" aria-hidden={result.length === 0}>
            {result.map((v) => (
              <CarCard key={v.id} v={v} />
            ))}
            {result.length > 0 && (
              <li className="wanted">
                <p>Não achou o seu? Conte o que procura.</p>
                <a className="btn" href={whatsappUrl(WANTED)} target="_blank" rel="noopener noreferrer">
                  <IconWhatsApp /> Pedir pelo WhatsApp
                </a>
              </li>
            )}
          </ul>
        )}
        {vehicles && <CompareTray vehicles={vehicles} />}
      </section>
    </div>
  );
}
