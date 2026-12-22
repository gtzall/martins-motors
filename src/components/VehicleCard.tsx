import { Link, useLocation } from "react-router-dom";
import { formatNumber, formatPrice } from "../lib/format";
import { useMorph } from "../lib/morph";
import { paintVars } from "../lib/paint";
import { askUrl } from "../lib/site";
import { carName, isIllustrative, STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";
import { CompareCheck, FavButton } from "./SaveButtons";

/** "Consultar" is a question to the shop, so it opens the question. */
export function Ask({ what, car }: { what: string; car: string }) {
  return (
    <a className="ask" href={askUrl(what, car)} target="_blank" rel="noopener noreferrer" aria-label={`Consultar ${what} do ${car} pelo WhatsApp`}>
      Consultar
    </a>
  );
}

/** One car as one sticker: a photo big enough to choose by, then what decides. Hover floods it with the car's paint. */
export function CarCard({ v, preview = false, as: Title = "h2" }: { v: Vehicle; preview?: boolean; as?: "h2" | "h3" }) {
  const name = (
    <>
      <span className="car__brand">{v.marca || "Marca"}</span> {v.modelo || "Modelo"}
    </>
  );
  const { pathname, search } = useLocation();
  const { onLink } = useMorph();
  // The car page knows the list it was opened from, filters included.
  const state = { from: pathname + search };
  const Tag = preview ? "div" : "li";
  const ask = (what: string) => (preview ? "Consultar" : <Ask what={what} car={carName(v)} />);
  return (
    <Tag className={`car ${v.status === "vendido" ? "car--sold" : ""}`} style={paintVars(v.cor)}>
      <div data-car={preview ? undefined : v.id} className={`car__photo ${isIllustrative(v.imagens[0]) ? "is-illustrative" : ""}`}>
        {v.imagens[0] ? <img src={v.imagens[0]} alt={`${carName(v)}, ${v.cor.toLowerCase()}`} width={480} height={432} loading="lazy" decoding="async" /> : <span>Sem foto</span>}
        {isIllustrative(v.imagens[0]) && <span className="illustrative">Imagem ilustrativa</span>}
        {v.status !== "disponivel" && <strong className="car__status">{STATUS_LABEL[v.status]}</strong>}
      </div>
      <div className="car__body">
        <div className="car__head">
          <Title>{preview ? name : <Link to={vehiclePath(v)} state={state} className="car__link" onClick={onLink(vehiclePath(v), [v.id], { state })}>{name}</Link>}</Title>
          <p className="car__price tnum">{v.preco > 0 ? formatPrice(v.preco) : ask("o preço")}</p>
        </div>
        <p className="car__version">{v.versao || <>Versão: {ask("a versão")}</>}</p>
        <dl className="car__specs tnum">
          <div>
            <dt>Ano</dt>
            <dd>{v.ano}</dd>
          </div>
          <div>
            <dt>Km</dt>
            <dd>{v.km == null ? ask("a quilometragem") : formatNumber(v.km)}</dd>
          </div>
          <div>
            <dt>Câmbio</dt>
            <dd>{v.cambio}</dd>
          </div>
          <div>
            <dt>Cor</dt>
            <dd>
              <span className="swatch" aria-hidden="true" />
              {v.cor || ask("a cor")}
            </dd>
          </div>
        </dl>
        {!preview && <CompareCheck v={v} />}
      </div>
      {!preview && <FavButton v={v} />}
    </Tag>
  );
}

export function CarSkeletons({ n = 6 }: { n?: number }) {
  return (
    <ul className="stock" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="car">
          <div className="car__photo skeleton" />
          <div className="car__body">
            <div className="skeleton" style={{ height: 52, width: "75%" }} />
            <div className="skeleton" style={{ height: 88, marginBottom: 60 }} />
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
      <button type="button" className="btn btn--ink" onClick={retry}>
        Tentar de novo
      </button>
    </div>
  );
}
