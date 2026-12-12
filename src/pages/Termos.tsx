import { BUSINESS } from "../lib/site";
import { useMeta } from "../lib/useMeta";

export default function Termos() {
  useMeta("Termos de uso", "Condições de uso do site da MM Martins Multimarcas.", "/termos");
  return (
    <div className="page wrap">
      <h1 className="page-title">Termos de uso</h1>
      <div className="paper legal">
        <section className="legal__row">
          <h2>Preços e disponibilidade</h2>
          <p>
          Preços, fotos e informações dos carros são atualizados pela loja, mas podem mudar sem aviso. Um carro pode ser vendido antes de sair do site.
          Confirme preço e disponibilidade pelo WhatsApp antes de ir até a loja.
        </p>
        </section>
        <section className="legal__row">
          <h2>Simulações</h2>
          <p>
          As simulações de parcela são ilustrativas e não são proposta de crédito. A taxa e as condições reais dependem da análise de crédito e da forma de
          pagamento.
        </p>
        </section>
        <section className="legal__row">
          <h2>Avaliação do seu carro</h2>
          <p>A avaliação feita pela internet é uma estimativa. O valor final só é definido depois de ver o carro pessoalmente.</p>
        </section>
        <section className="legal__row">
          <h2>Contato</h2>
          <p>
          Dúvidas sobre estes termos: {BUSINESS.name}, WhatsApp {BUSINESS.phoneDisplay}.
        </p>
      </section>
      </div>
    </div>
  );
}
