import { Link } from "react-router-dom";
import { useMeta } from "../lib/useMeta";

export default function NotFound() {
  useMeta("Página não encontrada", "Esta página não existe no site da MM Martins Multimarcas.");
  return (
    <div className="page wrap">
      <h1 className="page-title display">Rua sem saída</h1>
      <div className="state">
        <h2>Esta página não existe.</h2>
        <p>O link pode estar errado, ou o carro já saiu do site.</p>
        <div className="hero__actions">
          <Link to="/estoque" className="btn">Ver estoque</Link>
          <Link to="/" className="btn btn--ghost">Página inicial</Link>
        </div>
      </div>
    </div>
  );
}
