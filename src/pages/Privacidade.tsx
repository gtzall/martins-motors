import { BUSINESS } from "../lib/site";
import { useMeta } from "../lib/useMeta";

export default function Privacidade() {
  useMeta("Política de privacidade", "Como o site da MM Martins Multimarcas trata os seus dados.", "/privacidade");
  return (
    <div className="page wrap">
      <h1 className="page-title display">Privacidade</h1>
      <div className="rows sheet--narrow">
        <p className="lede">Resumo: este site não cria conta para visitante, não usa cookies de rastreamento e não guarda o que você digita nos formulários.</p>
                <section className="rows__row">
          <h2 className="rows__label">Formulários</h2>
          <p>
          Os formulários de avaliação e de simulação montam uma mensagem e abrem o WhatsApp no seu aparelho. Os dados só chegam à loja se você enviar a
          mensagem. A partir daí, a conversa segue as regras do WhatsApp e é usada só para responder ao seu pedido.
        </p>
        </section>
        <section className="rows__row">
          <h2 className="rows__label">Cookies</h2>
          <p>O único cookie do site é o de login da área administrativa, usado pela equipe da loja. Visitantes não recebem cookies.</p>
        </section>
        <section className="rows__row">
          <h2 className="rows__label">Hospedagem</h2>
          <p>O site é hospedado na Vercel, que registra dados técnicos de acesso (como endereço IP) por segurança, por tempo limitado.</p>
        </section>
        <section className="rows__row">
          <h2 className="rows__label">Seus direitos</h2>
          <p>
          Pela LGPD, você pode pedir acesso, correção ou exclusão dos dados que mandou para a loja. Fale com a {BUSINESS.name} pelo WhatsApp{" "}
          {BUSINESS.phoneDisplay}.
        </p>
      </section>
      </div>
    </div>
  );
}
