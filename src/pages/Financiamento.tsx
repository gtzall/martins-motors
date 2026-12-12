import { Link } from "react-router-dom";
import { FinanceSim } from "../components/FinanceSim";
import { BUSINESS } from "../lib/site";
import { useMeta } from "../lib/useMeta";

export default function Financiamento() {
  useMeta("Financiamento e parcelamento no cartão", `Simule as parcelas do seu carro. A MM Martins parcela em até ${BUSINESS.cardInstallments}x no cartão e ajuda com o financiamento.`, "/financiamento");
  return (
    <div className="page wrap">
      <h1 className="page-title display">Financiamento</h1>
      <div className="sheet sheet--flush">
        <dl className="sheet__side rows rows--stack">
          <div className="rows__row">
            <dt>Cartão</dt>
            <dd>Até {BUSINESS.cardInstallments}x no cartão de crédito, conforme o limite disponível.</dd>
          </div>
          <div className="rows__row">
            <dt>Financiamento</dt>
            <dd>Entrada mais parcelas mensais. A taxa depende da análise de crédito; a loja confirma as condições reais com você.</dd>
          </div>
          <div className="rows__row">
            <dt>Troca</dt>
            <dd>
              Seu carro pode virar entrada. <Link className="link" to="/avaliacao">Mande os dados para avaliação</Link>.
            </dd>
          </div>
        </dl>
        <div className="sheet__main">
          <FinanceSim />
        </div>
      </div>
    </div>
  );
}
