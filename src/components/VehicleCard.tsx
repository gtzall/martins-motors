import { Link } from "react-router-dom";
import { formatKm, formatPrice } from "../lib/format";
import { STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";

export function VehicleCard({ v, preview = false }: { v: Vehicle; preview?: boolean }) {
  const title = `${v.marca || "Marca"} ${v.modelo || "Modelo"}`;
  const body = (
    <>
      <div className="card__photo">
        {v.imagens[0] ? (
          <img src={v.imagens[0]} alt={`${title} ${v.ano}`} loading="lazy" decoding="async" />
        ) : (
          <div className="card__nophoto">Sem foto</div>
        )}
        {v.status !== "disponivel" && <span className={`tag tag--${v.status} card__tag`}>{STATUS_LABEL[v.status]}</span>}
        {v.destaque && v.status === "disponivel" && <span className="card__flag">Destaque</span>}
      </div>
      <div className="card__body">
        <h3 className="card__title">{title}</h3>
        <p className="card__version">{v.versao || "\u00a0"}</p>
        <dl className="card__specs tnum">
          <div><dt>Ano</dt><dd>{v.ano}</dd></div>
          <div><dt>Km</dt><dd>{formatKm(v.km)}</dd></div>
          <div><dt>Câmbio</dt><dd>{v.cambio}</dd></div>
        </dl>
        <p className="card__price tnum">{formatPrice(v.preco)}</p>
      </div>
    </>
  );
  if (preview) return <div className="card card--preview">{body}</div>;
  return (
    <Link to={vehiclePath(v)} className={`card ${v.status === "vendido" ? "card--sold" : ""}`}>
      {body}
    </Link>
  );
}

export function CardSkeleton() {
  return (
    <div className="card card--skeleton" aria-hidden="true">
      <div className="card__photo skeleton" />
      <div className="card__body">
        <div className="skeleton" style={{ height: 22, width: "70%" }} />
        <div className="skeleton" style={{ height: 14, width: "45%", marginTop: 8 }} />
        <div className="skeleton" style={{ height: 40, marginTop: 16 }} />
        <div className="skeleton" style={{ height: 26, width: "50%", marginTop: 16 }} />
      </div>
    </div>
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
