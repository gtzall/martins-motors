import { Link, useLocation } from "react-router-dom";
import { formatNumber, formatPrice } from "../lib/format";
import { useMorph } from "../lib/morph";
import { askUrl, photosUrl } from "../lib/site";
import { statedTerms } from "../lib/terms";
import { carName, PHONE, isIllustrative, STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";
import { CarPic } from "./CarPic";
import { CompareToggle, FavButton } from "./SaveButtons";

/** "Consultar" is a question to the shop, so it opens the question. */
export function Ask({ what, car, children = "Consultar" }: { what: string; car: string; children?: string }) {
  return (
    <a className="ask" href={askUrl(what, car)} target="_blank" rel="noopener noreferrer" aria-label={`${children}: ${what} do ${car}, pelo WhatsApp`}>
      {children}
    </a>
  );
}

/** Says that the picture above was edited and opens the request for the real ones. Never on top of the car. */
export function EditedNote({ v, className = "" }: { v: Vehicle; className?: string }) {
  if (!isIllustrative(v.imagens[0])) return null;
  return (
    <p className={`edited ${className}`}>
      Foto editada.{" "}
      <a className="ask" href={photosUrl(carName(v))} target="_blank" rel="noopener noreferrer" aria-label={`Peça as fotos reais do ${carName(v)} pelo WhatsApp`}>
        Peça as fotos reais
      </a>
    </p>
  );
}

/** What decides, in one line: version, year, gearbox, distance, and any limit the listing puts on the deal. */
export function CarLine({ v, plain = false }: { v: Vehicle; plain?: boolean }) {
  return (
    <>
      {[v.versao, v.ano].filter(Boolean).join(", ")}. {v.cambio}.{" "}
      {v.km != null ? `${formatNumber(v.km)} km.` : plain ? "Consultar km." : <><Ask what="a quilometragem" car={carName(v)}>Consultar km</Ask>.</>}
      {v.status !== "vendido" && statedTerms(v) && ` ${statedTerms(v)}`}
    </>
  );
}

/** One car on its piece of floor. A listing without a cutout shows the shop's photo filling the same piece. */
export function CarCard({ v, preview = false, eager = false, ahead = false, as: Title = "h2" }: { v: Vehicle; preview?: boolean; /** On the first screen. */ eager?: boolean; ahead?: boolean; as?: "h2" | "h3" }) {
  const { pathname, search } = useLocation();
  const { onLink } = useMorph();
  // The car page knows the list it was opened from, filters included.
  const state = { from: pathname + search };
  const Tag = preview ? "div" : "li";
  const name = v.modelo || "Modelo";
  return (
    <Tag className={`car ${v.status === "vendido" ? "car--sold" : ""}`}>
      {/* Controls and signs have a strip of their own above the car, whatever the shape of its picture. */}
      <div className="car__floor">
        <div className="car__strip">
          {!preview && <CompareToggle v={v} />}
          {v.status !== "disponivel" && <strong className="tag tag--ink">{STATUS_LABEL[v.status]}</strong>}
          {!preview && <FavButton v={v} />}
        </div>
        <div className="car__pic">
          <CarPic v={v} still={preview} eager={eager} ahead={ahead} alt={`${carName(v)}, ${v.cor.toLowerCase()}`} sizes={`${PHONE}(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 32vw`} />
        </div>
      </div>
      <div className="car__body">
        <div className="car__head">
          <div>
            <p className="car__brand">{v.marca || "Marca"}</p>
            <Title>
              {preview ? (
                name
              ) : (
                <Link to={vehiclePath(v)} state={state} className="car__link" onClick={onLink(vehiclePath(v), [v.id], { state })}>
                  <span className="sr-only">{v.marca} </span>
                  {name}
                </Link>
              )}
            </Title>
          </div>
          <p className="car__price">{v.preco > 0 ? formatPrice(v.preco) : preview ? "Consultar" : <Ask what="o preço" car={carName(v)} />}</p>
        </div>
        <p className="car__line">
          <CarLine v={v} plain={preview} />
        </p>
        <EditedNote v={v} />
      </div>
    </Tag>
  );
}

export function CarSkeletons({ n = 3 }: { n?: number }) {
  return (
    <ul className="stock" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="car">
          <div className="car__floor">
            <div className="car__strip" />
            <div className="car__pic" />
          </div>
          <div className="car__body">
            <div className="skeleton" style={{ height: 34, width: "62%", marginTop: 26 }} />
            <div className="skeleton" style={{ height: 18, width: "84%", marginTop: 16 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="state" role="alert">
      <h2>O estoque não carregou.</h2>
      <p>{message}</p>
      <button type="button" className="btn" onClick={retry}>
        Tentar de novo
      </button>
    </div>
  );
}
