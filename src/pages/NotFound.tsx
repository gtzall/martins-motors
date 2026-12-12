import { Link } from "react-router-dom";
import { useMeta } from "../lib/useMeta";

export default function NotFound() {
  useMeta("Página não encontrada", "Esta página não existe no site da MM Martins Multimarcas.");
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
