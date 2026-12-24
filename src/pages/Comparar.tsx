import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CarPic } from "../components/CarPic";
import { IconClose, IconWhatsApp } from "../components/Icons";
import { MoneyInput } from "../components/MoneyInput";
import { Roll } from "../components/Roll";
import { ShareButton } from "../components/ShareButton";
import { Ask, EditedNote, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { bothUrl, MEASURES, winner } from "../lib/compare";
import { DEFAULT_ENTRY, DEFAULT_MONTHS, DEFAULT_RATE, parseRate, simulate, TERMS } from "../lib/finance";
import { formatKm, formatMoney, formatPrice } from "../lib/format";
import { isMorphing, morphHere, useMorph } from "../lib/morph";
import { PAGES } from "../lib/pages";
import { comparePath, MAX_COMPARE, parseIds, setCompare, toggled, useSaved } from "../lib/saved";
import { interestUrl } from "../lib/site";
import { financeTerms, tradeTerms } from "../lib/terms";
import { useKept } from "../lib/useKept";
import { useMeta } from "../lib/useMeta";
import { carName, STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";

const ask = (what: string, v: Vehicle) => <Ask what={what} car={carName(v)} />;

/** Facts that only take a line of their own when the cars differ. Equal ones are read once, together, at the end. */
const FACTS: { label: string; text: (v: Vehicle) => string; empty?: (v: Vehicle) => ReactNode }[] = [
  { label: "Câmbio", text: (v) => v.cambio },
  { label: "Combustível", text: (v) => v.combustivel },
  { label: "Cor", text: (v) => v.cor, empty: (v) => ask("a cor", v) },
  { label: "Portas", text: (v) => (v.portas ? `${v.portas} portas` : ""), empty: (v) => ask("quantas portas tem", v) },
  { label: "Troca", text: (v) => tradeTerms(v).said, empty: (v) => ask("se aceita troca no negócio", v) },
  { label: "Financiamento", text: (v) => financeTerms(v).said, empty: (v) => ask("se pode ser financiado e as condições", v) },
];

/** Two or three cars meet on one floor. The line being read decides who steps forward. */
export default function Comparar() {
  useMeta(PAGES["/comparar"], "/comparar");
  const { vehicles, error, retry } = useVehicles();
  const saved = useSaved().compare;
  const [params, setParams] = useSearchParams();
  const [lead, setLead] = useState<string | null>(null);
  // The cars meet once, when the page opens by itself. Coming from a list, their photos already travel.
  const [arriving, setArriving] = useState(() => !isMorphing());
  const ready = Boolean(vehicles);
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setArriving(false), 1200);
    return () => window.clearTimeout(timer);
  }, [ready]);
  const { onLink } = useMorph();
  // The address says which cars, so a link sent to someone opens the same comparison.
  const ids = params.has("carros") ? parseIds(params.get("carros")!.split(",")).slice(0, MAX_COMPARE) : saved;
  const cars = ids.flatMap((id) => vehicles?.find((v) => v.id === id) ?? []);
  const others = vehicles?.filter((v) => !ids.includes(v.id) && v.status !== "vendido") ?? [];
  const places = Math.max(2, cars.length);

  const toggle = (id: string) => {
    const next = toggled(cars.map((v) => v.id), id, MAX_COMPARE);
    setLead(null);
    setCompare(next);
    setParams(next.length ? { carros: next.join() } : {}, { replace: true });
  };
  const change = (id: string) => morphHere(() => toggle(id));
  const from = comparePath(cars.map((x) => x.id));
  const names = cars.map((v) => (cars.filter((x) => x.modelo === v.modelo).length > 1 ? `${v.modelo} ${v.ano}` : v.modelo));

  return (
    <div className="page wrap">
      <div className="duel-head">
        <h1 className="page-title">{names.length > 1 ? `${names.slice(0, -1).join(", ")} ou ${names[names.length - 1]}?` : names.length ? `${names[0]} ou qual?` : "Qual dos dois?"}</h1>
        {cars.length > 1 && <ShareButton title={cars.map(carName).join(" ou ")} path={from} />}
      </div>
      {error && <LoadError message={error} retry={retry} />}
      {!vehicles && !error && <div className="duel__cars" style={{ "--n": 2 } as CSSProperties} aria-busy="true"><div className="duel__slot"><span>Carregando</span></div><div className="duel__slot" /></div>}
      {vehicles && (
        <div className={`duel duel--${Math.max(1, cars.length)} ${arriving ? "is-arriving" : ""}`}>
          <div className="duel__cars" style={{ "--n": places } as CSSProperties}>
            {Array.from({ length: places }, (_, i) => {
              const v = cars[i];
              if (!v)
                return (
                  <p key={i} className="duel__slot">
                    <span>{cars.length ? "Falta o outro. Escolha abaixo." : i ? "E o segundo aqui" : "O primeiro para aqui"}</span>
                  </p>
                );
              return (
                <div key={v.id} className={`duel__car ${lead ? (lead === v.id ? "leads" : "trails") : ""}`}>
                  <div className="duel__top">
                    {v.status !== "disponivel" && <span className="tag tag--ink">{STATUS_LABEL[v.status]}</span>}
                    <button type="button" className="chip" aria-label={`Tirar ${carName(v)} da comparação`} onClick={() => change(v.id)}>
                      <IconClose size={16} /> Tirar
                    </button>
                  </div>
                  <Link to={vehiclePath(v)} state={{ from }} onClick={onLink(vehiclePath(v), [v.id], { state: { from } })} tabIndex={-1} aria-hidden="true">
                    <CarPic v={v} eager sizes={`(max-width: 700px) 55vw, ${Math.round(100 / places)}vw`} />
                  </Link>
                </div>
              );
            })}
          </div>
          {cars.length > 0 && <Table cars={cars} setLead={setLead} onLink={onLink} />}
        </div>
      )}
      {vehicles && cars.length < MAX_COMPARE && others.length > 0 && (
        <section className="others" aria-labelledby="mais-um">
          <h2 id="mais-um">{cars.length === 0 ? "Escolha dois do pátio" : cars.length === 1 ? "Quem vai ao lado?" : "Pôr outro carro"}</h2>
          <ul>
            {others.map((v) => (
              <li key={v.id}>
                <button type="button" onClick={() => change(v.id)}>
                  <span className="car__floor">
                    <CarPic v={v} sizes="260px" />
                  </span>
                  <strong>{carName(v)}</strong>
                  <small>{v.preco > 0 ? formatPrice(v.preco) : "Consultar"}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Table({ cars, setLead, onLink }: { cars: Vehicle[]; setLead: (id: string | null) => void; onLink: ReturnType<typeof useMorph>["onLink"] }) {
  const from = comparePath(cars.map((x) => x.id));
  const cheapest = Math.min(...cars.map((v) => v.preco).filter((p) => p > 0));
  const [plan, setPlan] = useKept("mm-comparar", (s) => ({
    entry: typeof s.entry === "number" ? s.entry : null,
    months: TERMS.includes(s.months as number) ? (s.months as number) : DEFAULT_MONTHS,
  }));
  // Until the visitor types one, the same down payment for all: 30% of the cheapest car.
  const entry = plan.entry ?? (Number.isFinite(cheapest) ? Math.round((cheapest * DEFAULT_ENTRY) / 100) * 100 : 0);
  const both = cars.length > 1;
  const financed = cars.filter((v) => !financeTerms(v).no);
  const sure = financed.every((v) => v.financia === "sim");
  const same = both ? FACTS.filter((f) => f.text(cars[0]) && cars.every((v) => f.text(v) === f.text(cars[0]))) : [];
  const shared = both ? cars[0].opcionais.filter((o) => cars.every((v) => v.opcionais.includes(o))) : [];

  // Values on the outside, the question in the middle, as in a scoreboard. With three cars the question goes on top.
  const line = (label: string, cell: (v: Vehicle) => ReactNode, best?: ReturnType<typeof winner>) => {
    const cells = cars.map((v) => (
      <div role="cell" key={v.id} className={`duel__cell ${best?.id === v.id ? "wins" : ""}`}>
        <span>{cell(v)}</span>
        {best?.id === v.id && <small>{best.by}</small>}
      </div>
    ));
    cells.splice(1, 0, <div role="rowheader" key="label" className="duel__label">{label}</div>);
    return (
      <div role="row" key={label} className="duel__row" onPointerEnter={(e) => e.pointerType === "mouse" && setLead(best?.id ?? null)} onClick={() => setLead(best?.id ?? null)}>
        {cells}
      </div>
    );
  };

  return (
    <div className="sheet duel__sheet">
      <div role="table" aria-label="Comparação" onPointerLeave={(e) => e.pointerType === "mouse" && setLead(null)}>
        {line("", (v) => (
          <>
            <Link className="duel__name" to={vehiclePath(v)} state={{ from }} onClick={onLink(vehiclePath(v), [v.id], { state: { from } })}>
              {v.modelo}
              <span>{v.versao || v.marca}</span>
            </Link>
            <EditedNote v={v} />
          </>
        ))}
        {line("Preço", (v) => (v.preco > 0 ? formatPrice(v.preco) : ask("o preço", v)), winner(cars, MEASURES.preco))}
        {line("Ano", (v) => v.ano, winner(cars, MEASURES.ano))}
        {line("Quilometragem", (v) => (v.km == null ? ask("a quilometragem", v) : formatKm(v.km)), winner(cars, MEASURES.km))}
        {financed.length > 0 && line(sure ? `Parcela em ${plan.months}x` : `Se financiar, em ${plan.months}x`, (v) => {
          if (financeTerms(v).no) return "Não é financiado";
          if (!(v.preco > 0)) return ask("o preço", v);
          const run = simulate(v.preco, entry, parseRate(DEFAULT_RATE), plan.months);
          return run.financed > 0 ? <Roll text={formatMoney(run.installment)} /> : "A entrada cobre";
        })}
        {FACTS.filter((f) => !same.includes(f)).map((f) => line(f.label, (v) => f.text(v) || f.empty?.(v)))}
        {cars.some((v) => v.opcionais.length > shared.length) &&
          line(both ? "Só neste" : "Itens", (v) => {
            const own = v.opcionais.filter((o) => !shared.includes(o));
            return own.length ? (
              <ul>
                {own.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            ) : (
              "Nada a mais"
            );
          })}
      </div>
      {same.length + shared.length > 0 && (
        <p className="duel__same">
          {cars.length === 2 ? "Igual nos dois" : "Igual nos três"}: <strong>{[...same.map((f) => f.text(cars[0])), ...shared].join(", ")}</strong>
        </p>
      )}
      {financed.length > 0 && <div className="duel__plan">
        <label className="field">
          <span>Entrada</span>
          <MoneyInput value={entry} onChange={(v) => setPlan({ ...plan, entry: v ?? 0 })} />
        </label>
        <label className="field">
          <span>Prazo</span>
          <select className="input" value={plan.months} onChange={(e) => setPlan({ ...plan, months: Number(e.target.value) })}>
            {TERMS.map((t) => (
              <option key={t} value={t}>
                {t}x
              </option>
            ))}
          </select>
        </label>
        <p className="hint">Taxa de exemplo, {DEFAULT_RATE}% ao mês, sem IOF nem tarifas. {sure ? "A condição real sai da análise de crédito." : "Confirme com a loja se o carro pode ser financiado."}</p>
      </div>}
      <div className="duel__act">
        {both && (
          <a className="btn" href={bothUrl(cars)} target="_blank" rel="noopener noreferrer">
            <IconWhatsApp /> Perguntar sobre {cars.length === 2 ? "os dois" : "os três"}
          </a>
        )}
        {cars.map((v) => (
          <a key={v.id} className={both ? "btn btn--soft" : "btn"} href={interestUrl(v)} target="_blank" rel="noopener noreferrer">
            Só quero o {v.modelo}
          </a>
        ))}
      </div>
    </div>
  );
}
