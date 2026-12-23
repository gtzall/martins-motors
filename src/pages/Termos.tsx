import { Legal } from "../components/Legal";
import { BUSINESS } from "../lib/site";
import { PAGES } from "../lib/pages";
import { useMeta } from "../lib/useMeta";

export default function Termos() {
  useMeta(PAGES["/termos"], "/termos");
  return (
    <Legal
      title="Termos de uso"
      lede="O site mostra e calcula. Quem confirma é a loja, antes de você sair de casa."
      ask="Olá! Tenho uma dúvida sobre os termos do site."
      facts={[
        ["Pode mudar", "preço e disponibilidade"],
        ["Exemplo", "é a parcela simulada"],
        ["Vendo o carro", "sai a avaliação final"],
      ]}
      rows={[
        ["Preços e disponibilidade", "Preços, fotos e informações dos carros são atualizados pela loja, mas podem mudar sem aviso. Um carro pode ser vendido antes de sair do site. Confirme preço e disponibilidade pelo WhatsApp antes de ir até a loja."],
        ["Fotos editadas", "Quando a foto de um carro foi editada, o site diz isso ao lado dela. Peça as fotos reais antes de decidir."],
        ["Troca e financiamento", "Cada anúncio diz o que aceita. Quando ele não fala do assunto, o site também não promete: pergunte à loja."],
        ["Simulações", "As simulações de parcela são ilustrativas e não são proposta de crédito. A taxa e as condições reais dependem da análise de crédito e da forma de pagamento."],
        ["Avaliação do seu carro", "A avaliação feita pela internet é uma estimativa. O valor final só é definido depois de ver o carro pessoalmente."],
        ["Contato", `Dúvidas sobre estes termos: ${BUSINESS.name}, WhatsApp ${BUSINESS.phoneDisplay}.`],
      ]}
    />
  );
}
