import { BUSINESS } from "../lib/site";
import { PAGES } from "../lib/pages";
import { useMeta } from "../lib/useMeta";

export default function Privacidade() {
  useMeta(PAGES["/privacidade"], "/privacidade");
  return (
    <div className="page wrap">
      <h1 className="page-title">Privacidade</h1>
      <div className="paper legal">
        <p className="legal__lede">Resumo: este site não cria conta para visitante, não usa cookies de rastreamento e não envia a ninguém o que você digita nos formulários.</p>
        <section className="legal__row">
          <h2>Formulários</h2>
          <p>
          Os formulários de avaliação e de simulação montam uma mensagem e abrem o WhatsApp no seu aparelho. Os dados só chegam à loja se você enviar a
          mensagem. Até lá o rascunho fica só nesta aba do navegador e some quando ela é fechada. A partir do envio, a conversa segue as regras do WhatsApp e é usada só para responder ao seu pedido.
        </p>
        </section>
        <section className="legal__row">
          <h2>Cookies</h2>
          <p>O único cookie do site é o de login da área administrativa, usado pela equipe da loja. Visitantes não recebem cookies. Os carros que você favorita ou compara, e a buzina do rodapé, ficam salvos só no seu navegador.</p>
        </section>
        <section className="legal__row">
          <h2>Hospedagem</h2>
          <p>O site é hospedado na Vercel, que registra dados técnicos de acesso (como endereço IP) por segurança, por tempo limitado. Quem tenta entrar no painel da loja tem as tentativas contadas por endereço, em código que não mostra o IP, por até dois dias.</p>
        </section>
        <section className="legal__row">
          <h2>Seus direitos</h2>
          <p>
          Pela LGPD, você pode pedir acesso, correção ou exclusão dos dados que mandou para a loja. Fale com a {BUSINESS.name} pelo WhatsApp{" "}
          {BUSINESS.phoneDisplay}.
        </p>
      </section>
      </div>
    </div>
  );
}
