import { Link } from "react-router-dom";
import { NOT_FOUND } from "../lib/pages";
import { useMeta } from "../lib/useMeta";

/** The studio with nobody in it: the shade is still on the floor, the car is not. */
export function EmptyFloor({ title, text }: { title: string; text: string }) {
  return (
    <div className="page wrap empty-floor">
      <h1 className="page-title">{title}</h1>
      <div className="empty-floor__shade" aria-hidden="true" />
      <div className="empty-floor__text">
        <p>{text}</p>
        <div className="state__actions">
          <Link to="/estoque" className="btn">
            Ver os carros no pátio
          </Link>
          <Link to="/" className="btn btn--soft">
            Página inicial
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function NotFound() {
  useMeta(NOT_FOUND);
  return <EmptyFloor title="Não tem nada parado aqui." text="Esta página não existe. O link pode estar errado, ou o carro já saiu do site." />;
}
