import { ADDRESS_LINE, BUSINESS, MAPS_URL, whatsappUrl } from "../lib/site";
import { useMeta } from "../lib/useMeta";

export default function Contato() {
  useMeta("Contato e endereço", `Endereço, horário e WhatsApp da MM Martins Multimarcas em Guarulhos: ${BUSINESS.phoneDisplay}.`, "/contato");
  return (
    <div className="page wrap">
      <h1 className="page-title display">Contato</h1>
      <div className="sheet sheet--flush">
        <p className="sheet__side lede">O jeito mais rápido é o WhatsApp. Para ver um carro de perto, combine o horário antes e venha até a loja.</p>
        <dl className="sheet__main rows">
          <div className="rows__row">
            <dt>WhatsApp e telefone</dt>
            <dd>
              <a className="link rows__big" href={whatsappUrl("Olá! Vim pelo site da MM Martins.")} target="_blank" rel="noopener noreferrer">
                {BUSINESS.phoneDisplay}
              </a>
            </dd>
          </div>
          <div className="rows__row">
            <dt>Endereço</dt>
            <dd>
              <p>{ADDRESS_LINE}</p>
              <a className="link" href={MAPS_URL} target="_blank" rel="noopener noreferrer">
                Abrir no Google Maps
              </a>
            </dd>
          </div>
          {BUSINESS.hours.map((h, i) => (
            <div key={h.days} className="rows__row">
              <dt>{i === 0 ? "Horário" : <span className="sr-only">Horário</span>}</dt>
              <dd className="rows__split">
                <span>{h.days}</span>
                <span>{h.time}</span>
              </dd>
            </div>
          ))}
          <div className="rows__row">
            <dt>E-mail</dt>
            <dd>
              <a className="link" href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
