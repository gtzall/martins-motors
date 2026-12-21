import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { FavButton } from "../components/SaveButtons";
import { Ask, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { formatKm, formatPrice } from "../lib/format";
import { MAX_COMPARE, toggleCompare, useSaved } from "../lib/saved";
import { interestUrl } from "../lib/site";
import { useMeta } from "../lib/useMeta";
import { carName, isIllustrative, vehiclePath, vehicleTitle, type Vehicle } from "../lib/vehicle";

type Best = { of: (v: Vehicle) => number | null; pick: "min" | "max"; why: string };
type Row = { label: string; cell: (v: Vehicle) => ReactNode; best?: Best };

const ask = (what: string, v: Vehicle) => <Ask what={what} car={carName(v)} />;
const ROWS: Row[] = [
  { label: "Preço à vista", cell: (v) => (v.preco > 0 ? <strong className="versus__price">{formatPrice(v.preco)}</strong> : ask("o preço", v)), best: { of: (v) => v.preco || null, pick: "min", why: "Menor preço" } },
  { label: "Ano", cell: (v) => v.ano, best: { of: (v) => v.ano, pick: "max", why: "Mais novo" } },
  { label: "Quilometragem", cell: (v) => (v.km == null ? ask("a quilometragem", v) : formatKm(v.km)), best: { of: (v) => v.km, pick: "min", why: "Menos rodado" } },
  { label: "Câmbio", cell: (v) => v.cambio },
  { label: "Combustível", cell: (v) => v.combustivel },
  { label: "Cor", cell: (v) => v.cor || ask("a cor", v) },
  { label: "Portas", cell: (v) => v.portas },
  { label: "Versão", cell: (v) => v.versao || ask("a versão", v) },
  { label: "Itens do anúncio", cell: (v) => (v.opcionais.length ? v.opcionais.join(", ") : ask("os opcionais", v)) },
];

/** Marks a winner only when every car has the number and exactly one of them stands apart. */
function winner(cars: Vehicle[], best: Best): string | undefined {
  const values = cars.map(best.of);
  if (cars.length < 2 || values.some((x) => x == null)) return;
  const top = Math[best.pick](...(values as number[]));
  return values.filter((x) => x === top).length === 1 ? cars[values.indexOf(top)].id : undefined;
}

export default function Comparar() {
  useMeta("Comparar carros", "Dois ou três carros do estoque da MM Martins Multimarcas lado a lado.", "/comparar");
  const { vehicles, error, retry } = useVehicles();
  const { compare } = useSaved();
  const cars = compare.flatMap((id) => vehicles?.find((v) => v.id === id) ?? []);
  const others = vehicles?.filter((v) => !compare.includes(v.id) && v.status !== "vendido") ?? [];

  return (
    <div className="page page--shop wrap">
      <h1 className="page-title">Lado a lado</h1>
      {error && <LoadError message={error} retry={retry} />}
      {!vehicles && !error && <div className="skeleton" style={{ height: "70dvh" }} />}
      {vehicles && cars.length > 0 && (
        <div className="paper versus" role="table" aria-label="Comparação" style={{ "--n": cars.length } as CSSProperties}>
          <div role="row" className="versus__row versus__row--head">
            <span role="columnheader" className="versus__label">
              <span className="sr-only">Dado</span>
            </span>
            {cars.map((v) => (
              <div role="columnheader" key={v.id} className="versus__car">
                <Link to={vehiclePath(v)}>
                  <span className={`versus__photo ${isIllustrative(v.imagens[0]) ? "is-illustrative" : ""}`}>
                    {v.imagens[0] && <img src={v.imagens[0]} alt="" />}
                    {isIllustrative(v.imagens[0]) && <span className="illustrative">Ilustrativa</span>}
                  </span>
                  <strong>{vehicleTitle(v)}</strong>
                </Link>
                <button type="button" className="linkish" onClick={() => toggleCompare(v.id)}>
                  Tirar<span className="sr-only"> {carName(v)}</span>
                </button>
              </div>
            ))}
          </div>
          {ROWS.map(({ label, cell, best }) => {
            const won = best && winner(cars, best);
            return (
              <div role="row" key={label} className="versus__row">
                <span role="rowheader" className="versus__label">
                  {label}
                </span>
                {cars.map((v) => (
                  <div role="cell" key={v.id} className="tnum">
                    <span className={won === v.id ? "marked" : undefined}>{cell(v)}</span>
                    {won === v.id && <small>{best!.why}</small>}
                  </div>
                ))}
              </div>
            );
          })}
          <div role="row" className="versus__row">
            <span role="rowheader" className="versus__label">
              Falar com a loja
            </span>
            {cars.map((v) => (
              <div role="cell" key={v.id} className="versus__act">
                <a className="btn btn--ink btn--small" href={interestUrl(v)} target="_blank" rel="noopener noreferrer">
                  Tenho interesse<span className="sr-only"> no {carName(v)}</span>
                </a>
                <FavButton v={v} text />
              </div>
            ))}
          </div>
        </div>
      )}
      {vehicles && cars.length < MAX_COMPARE && others.length > 0 && (
        <section className="versus__add" aria-labelledby="mais-um">
          <h2 id="mais-um">{cars.length === 0 ? "Escolha até três carros" : cars.length === 1 ? "Escolha outro para comparar" : "Dá para incluir mais um"}</h2>
          <ul>
            {others.map((v) => (
              <li key={v.id}>
                <button type="button" onClick={() => toggleCompare(v.id)}>
                  {v.imagens[0] && <img src={v.imagens[0]} alt="" width={72} height={72} loading="lazy" />}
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
