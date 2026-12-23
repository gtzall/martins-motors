import { Legal } from "../components/Legal";
import { BUSINESS } from "../lib/site";
import { PAGES } from "../lib/pages";
import { useMeta } from "../lib/useMeta";

export default function Privacidade() {
  useMeta(PAGES["/privacidade"], "/privacidade");
  return (
    <Legal
      title="Privacidade"
      lede="O que você digita aqui fica com você até a hora em que você mesmo envia."
      ask="Olá! Tenho uma dúvida sobre os meus dados no site."
      facts={[
        ["Nenhuma", "conta de visitante"],
        ["Nenhum", "cookie de rastreamento"],
        ["No aparelho", "favoritos e rascunhos"],
      ]}
      rows={[
        ["Formulários", "Os formulários de avaliação e de simulação montam uma mensagem e abrem o WhatsApp no seu aparelho. Os dados só chegam à loja se você enviar a mensagem. Até lá o rascunho fica só nesta aba do navegador e some quando ela é fechada. A partir do envio, a conversa segue as regras do WhatsApp e é usada só para responder ao seu pedido."],
        ["Cookies", "O único cookie do site é o de login da área administrativa, usado pela equipe da loja. Visitantes não recebem cookies. Os carros que você favorita ou compara, e a buzina do rodapé, ficam salvos só no seu navegador."],
        ["Hospedagem", "O site é hospedado na Vercel, que registra dados técnicos de acesso (como endereço IP) por segurança, por tempo limitado. Quem tenta entrar no painel da loja tem as tentativas contadas por endereço, em código que não mostra o IP, por até dois dias."],
        ["Seus direitos", `Pela LGPD, você pode pedir acesso, correção ou exclusão dos dados que mandou para a loja. Fale com a ${BUSINESS.name} pelo WhatsApp ${BUSINESS.phoneDisplay}.`],
      ]}
    />
  );
}
