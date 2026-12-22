import { Link } from "react-router-dom";
import { NOT_FOUND } from "../lib/pages";
import { useMeta } from "../lib/useMeta";

export default function NotFound() {
  useMeta(NOT_FOUND);
  return (
    <div className="page wrap deadend">
      <h1 className="page-title">Rua sem saída</h1>
      <p className="deadend__text">
        Esta página não existe. O link pode estar errado, ou o carro já saiu do site. Dá para fazer o retorno pelo{" "}
        <Link to="/estoque" className="link">
          estoque
        </Link>{" "}
        ou pela{" "}
        <Link to="/" className="link">
          página inicial
        </Link>
        .
      </p>
    </div>
  );
}
