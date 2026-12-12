import { Link } from "react-router-dom";
import { useMeta } from "../lib/useMeta";

export default function NotFound() {
  useMeta("Página não encontrada", "Esta página não existe no site da MM Martins Multimarcas.");
  return (
    <div className="page wrap">
      <h1 className="page-title display">Rua sem saída</h1>
      <dl className="rows sheet--narrow">
        <div className="rows__row">
          <dt>Situação</dt>
          <dd>Esta página não existe. O link pode estar errado, ou o carro já saiu do site.</dd>
        </div>
        <div className="rows__row">
          <dt>Para onde ir</dt>
          <dd>
            <Link to="/estoque" className="link">Ver o estoque</Link>, ou voltar para a <Link to="/" className="link">página inicial</Link>.
          </dd>
        </div>
      </dl>
    </div>
  );
}
