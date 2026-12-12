import { Link } from "react-router-dom";
import { formatKm, formatPrice } from "../lib/format";
import { paintVars } from "../lib/paint";
import { isIllustrative, STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";

/** One car as one sticker row: photo, model, year, km, transmission, price. Hover floods it with the car's paint. */
export function StockRow({ v, preview = false, as: Title = "h2" }: { v: Vehicle; preview?: boolean; as?: "h2" | "h3" }) {
  const name = (
    <>
      <span className="row__brand">{v.marca || "Marca"}</span> {v.modelo || "Modelo"}
    </>
  );
  const Tag = preview ? "div" : "li";
  return (
    <Tag className={`row ${v.status === "vendido" ? "row--sold" : ""}`} style={paintVars(v.cor)}>
      <div className={`row__photo ${isIllustrative(v.imagens[0]) ? "is-illustrative" : ""}`}>
        {v.imagens[0] ? <img src={v.imagens[0]} alt={`${v.marca} ${v.modelo} ${v.ano}, ${v.cor.toLowerCase()}`} width={240} height={180} loading="lazy" decoding="async" /> : <span>Sem foto</span>}
        {isIllustrative(v.imagens[0]) && <span className="illustrative">Imagem ilustrativa</span>}
      </div>
      <div className="row__model">
        <Title>{preview ? name : <Link to={vehiclePath(v)} className="row__link">{name}</Link>}</Title>
        <p>
          {v.versao || "Versão: consultar"}
          {v.status !== "disponivel" && <strong className="row__status">{STATUS_LABEL[v.status]}</strong>}
        </p>
      </div>
      <dl className="row__specs tnum">
        <div>
          <dt>Ano</dt>
          <dd>{v.ano}</dd>
        </div>
        <div>
          <dt>Km</dt>
          <dd>{formatKm(v.km)}</dd>
        </div>
        <div>
          <dt>Câmbio</dt>
          <dd>{v.cambio}</dd>
        </div>
        <div>
          <dt>Cor</dt>
          <dd>
            <span className="swatch" aria-hidden="true" />
            {v.cor || "Consultar"}
          </dd>
        </div>
      </dl>
      <p className="row__price tnum">{v.preco > 0 ? formatPrice(v.preco) : "Consultar"}</p>
    </Tag>
  );
}

export function RowSkeletons({ n = 5 }: { n?: number }) {
  return (
    <ul className="stock" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="row row--skeleton">
          <div className="row__photo skeleton" />
          <div className="skeleton" style={{ height: 30, width: "70%" }} />
          <div className="skeleton" style={{ height: 40 }} />
          <div className="skeleton" style={{ height: 34, width: "80%" }} />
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
