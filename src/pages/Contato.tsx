import { IconClock, IconPin, IconWhatsApp } from "../components/Icons";
import { ADDRESS_LINE, BUSINESS, MAPS_URL, whatsappUrl } from "../lib/site";
import { useMeta } from "../lib/useMeta";

export default function Contato() {
  useMeta("Contato e endereço", `Endereço, horário e WhatsApp da MM Martins Multimarcas em Guarulhos: ${BUSINESS.phoneDisplay}.`, "/contato");
  return (
    <div className="page wrap">
      <h1 className="page-title display">Contato</h1>
      <div className="two-col">
        <p className="lede">O jeito mais rápido é o WhatsApp. Para ver um carro de perto, combine o horário antes e venha até a loja.</p>
        <ul className="info-list">
          <li>
            <IconWhatsApp size={22} />
            <div>
              <strong>WhatsApp e telefone</strong>
              <a className="link tnum" href={whatsappUrl("Olá! Vim pelo site da MM Martins.")} target="_blank" rel="noopener noreferrer">
                {BUSINESS.phoneDisplay}
              </a>
            </div>
          </li>
          <li>
            <IconPin size={22} />
            <div>
              <strong>Endereço</strong>
              <p>{ADDRESS_LINE}</p>
              <a className="link" href={MAPS_URL} target="_blank" rel="noopener noreferrer">
                Abrir no Google Maps
              </a>
            </div>
          </li>
          <li>
            <IconClock size={22} />
            <div>
              <strong>Horário</strong>
              {BUSINESS.hours.map((h) => (
                <p key={h.days} className="tnum">
                  {h.days}: {h.time}
                </p>
              ))}
            </div>
          </li>
          <li>
            <span aria-hidden="true" />
            <div>
              <strong>E-mail</strong>
              <a className="link" href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
            </div>
          </li>
        </ul>
      </div>
    </div>
  );
}
