import { useRef } from "react";
import { Link } from "react-router-dom";
import { CarPic } from "../components/CarPic";
import { IconPlus, IconWhatsApp } from "../components/Icons";
import { FavButton } from "../components/SaveButtons";
import { CarLine, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { bothUrl } from "../lib/compare";
import { DEFAULT_ENTRY, DEFAULT_MONTHS, DEFAULT_RATE, parseRate, simulate } from "../lib/finance";
import { formatMoney, formatPrice } from "../lib/format";
import { morphHere, useMorph } from "../lib/morph";
import { PAGES } from "../lib/pages";
import { comparePath, MAX_COMPARE, setCompare, toggleFav, useSaved } from "../lib/saved";
import { interestUrl } from "../lib/site";
import { financeTerms } from "../lib/terms";
import { useMeta } from "../lib/useMeta";
import { carName, isIllustrative, STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";

const BAYS = 3;
const from = "/favoritos";

/** The visitor's own garage: every saved car is parked in a marked bay, and the free bays show what is still possible. */
export default function Favoritos() {
  useMeta(PAGES["/favoritos"], "/favoritos");
  const { vehicles, error, retry } = useVehicles();
  const { favs } = useSaved();
  const { onLink } = useMorph();
  const title = useRef<HTMLHeadingElement>(null);
  const cars = favs.flatMap((id) => vehicles?.find((v) => v.id === id) ?? []);
  const others = vehicles?.filter((v) => !favs.includes(v.id) && v.status !== "vendido") ?? [];
  const free = Math.max(0, Math.ceil(Math.max(1, cars.length) / BAYS) * BAYS - cars.length);
  const live = cars.filter((v) => v.status !== "vendido");
  const pair = live.slice(0, MAX_COMPARE);
  const prices = live.map((v) => v.preco).filter((p) => p > 0);

  // The car drives from the yard into its bay: the same photo moves, the page does not cut.
  const park = (v: Vehicle) => morphHere(() => toggleFav(v.id));

  return (
    <div className="page wrap garage">
      <div className="garage__head">
        <h1 ref={title} className="page-title" tabIndex={-1}>
          {!vehicles || cars.length ? "Sua garagem" : "Sua garagem está livre."}
        </h1>
        <p className="garage__sum" role="status">
          {!vehicles
            ? ""
            : !cars.length
              ? "Toque em um carro do pátio e ele estaciona aqui, guardado neste aparelho."
              : prices.length > 1 && Math.min(...prices) !== Math.max(...prices)
                ? `${cars.length} carros, de ${formatPrice(Math.min(...prices))} a ${formatPrice(Math.max(...prices))}. Ficam guardados neste aparelho.`
                : `${cars.length === 1 ? "1 carro guardado" : `${cars.length} carros guardados`} neste aparelho.`}
        </p>
      </div>

      {error && <LoadError message={error} retry={retry} />}
      {!error && (
        <ul className="bays" aria-busy={!vehicles}>
          {cars.map((v) => (
            <Bay key={v.id} v={v} link={onLink(vehiclePath(v), [v.id], { state: { from } })} />
          ))}
          {Array.from({ length: vehicles ? free : BAYS }, (_, i) => (
            <li key={`livre-${i}`} className="bay bay--free" aria-hidden="true">
              <div className="bay__floor">
                <span className="bay__word">livre</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {live.length > 0 && (
        <div className="garage__act">
          {pair.length > 1 && (
            <Link
              className="btn"
              to={comparePath(pair.map((v) => v.id))}
              onClick={(e) => {
                setCompare(pair.map((v) => v.id));
                onLink(comparePath(pair.map((v) => v.id)), pair.map((v) => v.id))(e);
              }}
            >
              Comparar {pair.length === 2 ? "os dois" : pair.length === live.length ? "os três" : "os três primeiros"}
            </Link>
          )}
          <a className="btn btn--soft" href={live.length > 1 ? bothUrl(live) : interestUrl(live[0])} target="_blank" rel="noopener noreferrer">
            <IconWhatsApp /> {live.length > 1 ? `Perguntar sobre os ${live.length}` : `Falar sobre o ${live[0].modelo}`}
          </a>
        </div>
      )}

      {others.length > 0 && (
        <section className="others" aria-labelledby="no-patio">
          <h2 id="no-patio">{cars.length ? "Ainda no pátio" : "Estes estão no pátio"}</h2>
          <ul>
            {others.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  aria-label={`Guardar ${carName(v)} na garagem`}
                  onClick={() => {
                    park(v);
                    title.current?.focus({ preventScroll: true });
                    if (scrollY > 80) window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  <span className="car__floor">
                    <CarPic v={v} sizes="260px" />
                    <span className="square others__add" aria-hidden="true">
                      <IconPlus />
                    </span>
                  </span>
                  <strong>{v.modelo}</strong>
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

function Bay({ v, link }: { v: Vehicle; link: ReturnType<ReturnType<typeof useMorph>["onLink"]> }) {
  const sold = v.status === "vendido";
  const run = simulate(v.preco, Math.round(v.preco * DEFAULT_ENTRY), parseRate(DEFAULT_RATE), DEFAULT_MONTHS);
  return (
    <li className={`bay ${sold ? "car--sold" : ""}`}>
      <div className="bay__floor">
        <Link to={vehiclePath(v)} state={{ from }} onClick={link} tabIndex={-1} aria-hidden="true">
          <CarPic v={v} eager sizes="(max-width: 700px) 92vw, 33vw" />
        </Link>
        {(v.status !== "disponivel" || isIllustrative(v.imagens[0])) && <span className="tag bay__tag">{v.status !== "disponivel" ? STATUS_LABEL[v.status] : "Imagem ilustrativa"}</span>}
      </div>
      <div className="bay__text">
        <h2>
          <Link to={vehiclePath(v)} state={{ from }} onClick={link}>
            {v.modelo}
          </Link>
        </h2>
        <p className="bay__price">{v.preco > 0 ? formatPrice(v.preco) : "Consultar"}</p>
        <p className="bay__line">
          <CarLine v={v} />
        </p>
        {!sold && v.preco > 0 && !financeTerms(v).no && (
          <p className="bay__line">
            {financeTerms(v).lead} {DEFAULT_MONTHS}x de {formatMoney(run.installment)}, com 30% de entrada e taxa de exemplo de {DEFAULT_RATE}% ao mês.
          </p>
        )}
        <FavButton v={v} />
      </div>
    </li>
  );
}
