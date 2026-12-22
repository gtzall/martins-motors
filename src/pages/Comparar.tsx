import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { IconClose, IconWhatsApp } from "../components/Icons";
import { MoneyInput } from "../components/MoneyInput";
import { Roll } from "../components/Roll";
import { FavButton } from "../components/SaveButtons";
import { ShareButton } from "../components/ShareButton";
import { Ask, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { bothUrl, MEASURES, winner } from "../lib/compare";
import { DEFAULT_ENTRY, DEFAULT_MONTHS, DEFAULT_RATE, parseRate, simulate, TERMS } from "../lib/finance";
import { formatKm, formatMoney, formatPrice } from "../lib/format";
import { morph, useMorph } from "../lib/morph";
import { PAGES } from "../lib/pages";
import { comparePath, MAX_COMPARE, parseIds, setCompare, toggled, useSaved } from "../lib/saved";
import { interestUrl } from "../lib/site";
import { useKept } from "../lib/useKept";
import { useMeta } from "../lib/useMeta";
import { carName, isIllustrative, STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";

const ask = (what: string, v: Vehicle) => <Ask what={what} car={carName(v)} />;

/** Facts that only take a line of their own when the cars differ. Equal ones are read once, together, at the end. */
const FACTS: { label: string; text: (v: Vehicle) => string; empty?: (v: Vehicle) => ReactNode }[] = [
  { label: "Câmbio", text: (v) => v.cambio },
  { label: "Combustível", text: (v) => v.combustivel },
  { label: "Cor", text: (v) => v.cor, empty: (v) => ask("a cor", v) },
  { label: "Portas", text: (v) => `${v.portas} portas` },
];

/** Two or three cars, each in its lane of the avenue. The amber mark falls on the one that leads each line. */
export default function Comparar() {
  useMeta(PAGES["/comparar"], "/comparar");
  const { vehicles, error, retry } = useVehicles();
  const saved = useSaved().compare;
  const [params, setParams] = useSearchParams();
  const { onLink } = useMorph();
  // The address says which cars, so a link sent to someone opens the same comparison.
  const ids = params.has("carros") ? parseIds(params.get("carros")!.split(",")).slice(0, MAX_COMPARE) : saved;
  const cars = ids.flatMap((id) => vehicles?.find((v) => v.id === id) ?? []);
  const others = vehicles?.filter((v) => !ids.includes(v.id) && v.status !== "vendido") ?? [];
  const lanes = Math.max(2, cars.length);

  const toggle = (id: string) => {
    const next = toggled(cars.map((v) => v.id), id, MAX_COMPARE);
    setCompare(next);
    setParams(next.length ? { carros: next.join() } : {}, { replace: true });
  };
  const change = (id: string) => morph(() => new Promise<void>((done) => { toggle(id); requestAnimationFrame(() => setTimeout(done)); }));

  return (
    <div className="page page--shop wrap">
      <div className="duel-head">
        <h1 className="page-title">Lado a lado</h1>
        {cars.length > 1 && <ShareButton title={cars.map(carName).join(" ou ")} path={comparePath(cars.map((v) => v.id))} />}
      </div>
      {error && <LoadError message={error} retry={retry} />}
      {!vehicles && !error && <div className="skeleton skeleton--dark" style={{ height: "70dvh" }} />}
      {vehicles && (
        <div className="duel" style={{ "--n": lanes } as CSSProperties}>
          {Array.from({ length: lanes - 1 }, (_, i) => (
            <span key={i} className="duel__line" style={{ "--at": i + 1 } as CSSProperties} aria-hidden="true" />
          ))}
          <div className="duel__row duel__cars">
            {Array.from({ length: lanes }, (_, i) => {
              const v = cars[i];
              if (!v)
                return (
                  <p key={i} className="duel__slot">
                    {i === 0 ? "Escolha o primeiro carro" : cars.length ? "Escolha o outro carro" : "E o segundo"}
                  </p>
                );
              return (
                <div key={v.id} className="duel__car">
                  <Link to={vehiclePath(v)} state={{ from: comparePath(cars.map((x) => x.id)) }} onClick={onLink(vehiclePath(v), [v.id], { state: { from: comparePath(cars.map((x) => x.id)) } })} tabIndex={-1} aria-hidden="true">
                    <span className={`duel__photo ${isIllustrative(v.imagens[0]) ? "is-illustrative" : ""}`} data-car={v.id}>
                      {v.imagens[0] && <img src={v.imagens[0]} alt="" />}
                    </span>
                  </Link>
                  {isIllustrative(v.imagens[0]) && <span className="illustrative">Ilustrativa</span>}
                  {v.status !== "disponivel" && <strong className="car__status">{STATUS_LABEL[v.status]}</strong>}
                  <button type="button" className="duel__out" aria-label={`Tirar ${carName(v)} da comparação`} onClick={() => change(v.id)}>
                    <IconClose size={18} />
                  </button>
                </div>
              );
            })}
          </div>
          {cars.length > 0 && <Table cars={cars} lanes={lanes} onLink={onLink} />}
        </div>
      )}
      {vehicles && cars.length < MAX_COMPARE && others.length > 0 && (
        <section className="versus__add" aria-labelledby="mais-um">
          <h2 id="mais-um">{cars.length === 0 ? "No pátio agora" : cars.length === 1 ? "Quem vai na outra faixa?" : "Cabe mais um"}</h2>
          <ul>
            {others.map((v) => (
              <li key={v.id}>
                <button type="button" onClick={() => change(v.id)}>
                  <span className="versus__thumb" data-car={v.id}>{v.imagens[0] && <img src={v.imagens[0]} alt="" width={72} height={72} loading="lazy" />}</span>
                  <span>
                    <strong>{carName(v)}</strong>
                    {v.preco > 0 ? formatPrice(v.preco) : "Consultar"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link to="/estoque" className="link yard__more">
        Voltar ao estoque
      </Link>
    </div>
  );
}

function Table({ cars, lanes, onLink }: { cars: Vehicle[]; lanes: number; onLink: ReturnType<typeof useMorph>["onLink"] }) {
  const from = comparePath(cars.map((x) => x.id));
  const cheapest = Math.min(...cars.map((v) => v.preco).filter((p) => p > 0));
  const [plan, setPlan] = useKept("mm-comparar", (s) => ({
    entry: typeof s.entry === "number" ? s.entry : null,
    months: TERMS.includes(s.months as number) ? (s.months as number) : DEFAULT_MONTHS,
  }));
  // Until the visitor types one, the same down payment for all: 30% of the cheapest car.
  const entry = plan.entry ?? (Number.isFinite(cheapest) ? Math.round((cheapest * DEFAULT_ENTRY) / 100) * 100 : 0);
  const both = cars.length > 1;
  const same = both ? FACTS.filter((f) => f.text(cars[0]) && cars.every((v) => f.text(v) === f.text(cars[0]))) : [];
  const shared = both ? cars[0].opcionais.filter((o) => cars.every((v) => v.opcionais.includes(o))) : [];
  const top = Math.max(...cars.map((v) => v.preco));

  const line = (label: ReactNode, cell: (v: Vehicle) => ReactNode, lead?: ReturnType<typeof winner>, extra = "") => (
    <div role="row" className={`duel__row ${extra}`}>
      <div role="rowheader" className="duel__label">
        <span>{label}</span>
      </div>
      {cars.map((v) => (
        <div role="cell" key={v.id} className="duel__cell tnum">
          <span className={lead?.id === v.id ? "marked" : undefined}>{cell(v)}</span>
          {lead?.id === v.id && <small>{lead.by}</small>}
        </div>
      ))}
    </div>
  );

  return (
    <div role="table" aria-label="Comparação">
      <div role="row" className="duel__row duel__plates">
        <span role="columnheader" className="sr-only">Dado</span>
        {cars.map((v) => (
          <div role="columnheader" key={v.id} className="duel__plate">
            <Link to={vehiclePath(v)} state={{ from }} onClick={onLink(vehiclePath(v), [v.id], { state: { from } })}>
              <span>{v.marca}</span> <strong>{v.modelo}</strong>
            </Link>
          </div>
        ))}
        {cars.length < lanes && <span />}
      </div>
      {line("Versão", (v) => v.versao || ask("a versão", v), undefined, "duel__row--quiet")}
      {line(
        "Preço à vista",
        (v) => (
          <span className="duel__big">{v.preco > 0 ? formatPrice(v.preco) : ask("o preço", v)}</span>
        ),
        winner(cars, MEASURES.preco),
      )}
      {both && (
        <div className="duel__row duel__bars" aria-hidden="true">
          {cars.map((v) => (
            <span key={v.id}>
              <i style={{ width: `${(v.preco / top) * 100}%` }} className={v.id === winner(cars, MEASURES.preco)?.id ? "is-lead" : undefined} />
            </span>
          ))}
        </div>
      )}
      {line("Ano", (v) => <span className="duel__big">{v.ano}</span>, winner(cars, MEASURES.ano))}
      {line("Quilometragem", (v) => (v.km == null ? ask("a quilometragem", v) : <span className="duel__mid">{formatKm(v.km)}</span>), winner(cars, MEASURES.km))}
      {FACTS.filter((f) => !same.includes(f)).map((f) => (
        <Fragment key={f.label}>{line(f.label, (v) => f.text(v) || f.empty?.(v))}</Fragment>
      ))}
      {cars.some((v) => v.opcionais.length > shared.length) &&
        line(both ? "Só neste" : "Itens do anúncio", (v) => {
          const own = v.opcionais.filter((o) => !shared.includes(o));
          return own.length ? (
            <ul className="duel__items">
              {own.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          ) : (
            <span className="duel__none">Nada a mais no anúncio</span>
          );
        })}
      {same.length + shared.length > 0 && (
        <p className="duel__same">
          <span>{cars.length === 2 ? "Igual nos dois" : "Igual nos três"}</span> {[...same.map((f) => f.text(cars[0])), ...shared].join(", ")}
        </p>
      )}
      {line(`Parcela em ${plan.months}x`, (v) => {
        if (!(v.preco > 0)) return ask("o preço", v);
        const run = simulate(v.preco, entry, parseRate(DEFAULT_RATE), plan.months);
        return run.financed > 0 ? (
          <span className="duel__mid">
            <Roll text={formatMoney(run.installment)} />
          </span>
        ) : (
          "A entrada cobre"
        );
      }, undefined, "duel__row--plan")}
      <div className="duel__plan">
        <label>
          <span>Entrada</span>
          <MoneyInput value={entry} onChange={(v) => setPlan({ ...plan, entry: v ?? 0 })} />
        </label>
        <label>
          <span>Prazo</span>
          <select className="input" value={plan.months} onChange={(e) => setPlan({ ...plan, months: Number(e.target.value) })}>
            {TERMS.map((t) => (
              <option key={t} value={t}>
                {t}x
              </option>
            ))}
          </select>
        </label>
        <p>Taxa de exemplo, {DEFAULT_RATE}% ao mês, sem IOF nem tarifas. A condição real sai da análise de crédito.</p>
      </div>
      <div role="row" className="duel__row duel__act">
        <span role="rowheader" className="sr-only">Falar com a loja</span>
        {cars.map((v) => (
          <div role="cell" key={v.id} className="duel__cell">
            <a className="btn" href={interestUrl(v)} target="_blank" rel="noopener noreferrer">
              Quero o {v.modelo}
            </a>
            <FavButton v={v} text />
          </div>
        ))}
      </div>
      {both && (
        <a className="btn btn--line duel__both" href={bothUrl(cars)} target="_blank" rel="noopener noreferrer">
          <IconWhatsApp /> Perguntar {cars.length === 2 ? "pelos dois" : "pelos três"} no WhatsApp
        </a>
      )}
    </div>
  );
}
