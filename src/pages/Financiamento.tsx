import { Link } from "react-router-dom";
import { FinanceSim } from "../components/FinanceSim";
import { BUSINESS } from "../lib/site";
import { useMeta } from "../lib/useMeta";

export default function Financiamento() {
  useMeta("Financiamento e parcelamento no cartão", `Simule as parcelas do seu carro. A MM Martins parcela em até ${BUSINESS.cardInstallments}x no cartão e ajuda com o financiamento.`, "/financiamento");
  return (
    <div className="page wrap">
      <h1 className="page-title display">Financiamento</h1>
      <div className="two-col">
        <div className="prose">
          <p className="lede">
            Dá para pagar em até {BUSINESS.cardInstallments}x no cartão de crédito, ou financiar com entrada e parcelas mensais.
          </p>
          <h2>Como funciona</h2>
          <p>
            Você escolhe o carro, faz a simulação aqui e manda pelo WhatsApp. A loja confere as condições reais com você: a taxa do financiamento depende
            da análise de crédito, e o parcelamento no cartão depende do limite disponível.
          </p>
          <h2>Seu carro pode virar entrada</h2>
          <p>
            Se você tem um carro para dar na troca, ele pode entrar como parte do pagamento. <Link className="link" to="/avaliacao">Mande os dados para avaliação</Link>.
          </p>
        </div>
        <FinanceSim />
      </div>
    </div>
  );
}
