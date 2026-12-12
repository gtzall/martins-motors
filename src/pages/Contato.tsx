import { BUSINESS, HELLO_URL } from "../lib/site";
import { useMeta } from "../lib/useMeta";

export default function Contato() {
  useMeta("Contato", `WhatsApp e horário da MM Martins Multimarcas em Guarulhos: ${BUSINESS.phoneDisplay}.`, "/contato");
  return (
    <div className="page wrap">
      <h1 className="page-title">Contato</h1>
      <div className="paper contact">
        <a className="contact__phone wide tnum" href={HELLO_URL} target="_blank" rel="noopener noreferrer">
          {BUSINESS.phoneDisplay}
        </a>
        <table className="facts">
          <caption className="sr-only">Contato e horário</caption>
          <tbody>
            <tr>
              <th scope="row">Canal</th>
              <td>
                WhatsApp ou{" "}
                <a className="link" href={`tel:+${BUSINESS.whatsapp}`}>
                  ligação
                </a>
              </td>
            </tr>
            <tr>
              <th scope="row">Cidade</th>
              <td>
                {BUSINESS.city}, {BUSINESS.state}
              </td>
            </tr>
            {BUSINESS.hours.map((h) => (
              <tr key={h.days}>
                <th scope="row">{h.days}</th>
                <td>{h.time}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="contact__note">Antes de sair de casa, peça a localização pelo WhatsApp e confirme se o carro que você quer ver está no pátio.</p>
      </div>
    </div>
  );
}
