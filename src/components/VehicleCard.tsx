import { Link } from "react-router-dom";
import { formatKm, formatPrice } from "../lib/format";
import { STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";

/** Column labels for a list of stock rows, like the header line of a printed price list. */
export function StockHead() {
  return (
    <li className="stock-row stock-row--head" aria-hidden="true">
      <span />
      <span>Modelo</span>
      <span>Ano</span>
      <span>Km</span>
      <span>Câmbio</span>
      <span className="stock-row__num">Preço</span>
      <span />
    </li>
  );
}

/**
 * One car as one ruled row: photo, model, year, km, transmission, price, action.
 * `giant` sets the model name huge behind the row (home page).
 */
export function StockRow({ v, preview = false, giant = false }: { v: Vehicle; preview?: boolean; giant?: boolean }) {
  const title = `${v.marca || "Marca"} ${v.modelo || "Modelo"}`;
  const sold = v.status === "vendido";
  const Tag = preview ? "div" : "li";
  return (
    <Tag className={`stock-row ${sold ? "stock-row--sold" : ""} ${giant ? "stock-row--giant" : ""}`} data-model={giant ? v.modelo : undefined}>
      <div className="stock-row__photo">
        {v.imagens[0] ? <img src={v.imagens[0]} alt={`${title} ${v.ano}`} loading="lazy" decoding="async" /> : <span className="stock-row__nophoto">Sem foto</span>}
      </div>
      <div className="stock-row__model">
        <h3>
          {preview ? (
            title
          ) : (
            <Link to={vehiclePath(v)} className="stock-row__link">
              {title}
            </Link>
          )}
        </h3>
        <p>
          {v.versao || " "}
          {v.status !== "disponivel" && <span className={`tag tag--${v.status}`}>{STATUS_LABEL[v.status]}</span>}
          {v.destaque && v.status === "disponivel" && <span className="tag">Destaque</span>}
        </p>
      </div>
      <dl className="stock-row__specs">
        <div><dt>Ano</dt><dd>{v.ano}</dd></div>
        <div><dt>Km</dt><dd>{formatKm(v.km)}</dd></div>
        <div><dt>Câmbio</dt><dd>{v.cambio}</dd></div>
      </dl>
      <p className="stock-row__price stock-row__num">{formatPrice(v.preco)}</p>
      <span className="stock-row__go" aria-hidden="true">
        Ver
      </span>
    </Tag>
  );
}

export function RowSkeleton() {
  return (
    <li className="stock-row stock-row--skeleton" aria-hidden="true">
      <div className="stock-row__photo skeleton" />
      <div className="skeleton" style={{ height: 22, width: "70%" }} />
      <div className="skeleton" style={{ height: 18 }} />
      <div className="skeleton" style={{ height: 24, width: "80%" }} />
    </li>
  );
}

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="state" role="alert">
      <h2>Não deu para carregar o estoque.</h2>
      <p>{message}</p>
      <button type="button" className="btn" onClick={retry}>
        Tentar de novo
      </button>
    </div>
  );
}
