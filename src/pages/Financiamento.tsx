import { Link } from "react-router-dom";
import { FinanceSim } from "../components/FinanceSim";
import { useVehicles } from "../lib/api";
import { BUSINESS } from "../lib/site";
import { useMeta } from "../lib/useMeta";

export default function Financiamento() {
  useMeta("Financiamento e parcelamento no cartão", `Simule as parcelas do seu carro de 12 a 60 vezes. A MM Martins também parcela em até ${BUSINESS.cardInstallments}x no cartão.`, "/financiamento");
  const { vehicles } = useVehicles();
  const cars = vehicles?.filter((v) => v.status !== "vendido" && v.preco > 0);
  return (
    <div className="page wrap">
      <h1 className="page-title">Parcelas</h1>
      <div className="paper plan plan--page">
        <FinanceSim cars={cars} />
      </div>
      <dl className="notes">
        <div>
          <dt>No cartão</dt>
          <dd>Até {BUSINESS.cardInstallments}x, conforme o limite disponível.</dd>
        </div>
        <div>
          <dt>Financiado</dt>
          <dd>Entrada mais parcelas mensais. A taxa sai da análise de crédito, e a loja passa a condição real antes de você fechar.</dd>
        </div>
        <div>
          <dt>Com troca</dt>
          <dd>
            Seu carro pode virar a entrada.{" "}
            <Link className="link" to="/avaliacao?objetivo=trocar">
              Mande os dados para avaliação
            </Link>
            .
          </dd>
        </div>
      </dl>
    </div>
  );
}
