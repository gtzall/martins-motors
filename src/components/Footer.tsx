import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { beep, hornOn, setHorn } from "../lib/horn";
import { BUSINESS, HELLO_URL } from "../lib/site";
import { RoadGame } from "./RoadGame";

const LINKS = [
  ["/estoque", "Estoque"],
  ["/financiamento", "Financiamento"],
  ["/avaliacao", "Venda o seu"],
  ["/favoritos", "Favoritos"],
  ["/contato", "Contato"],
  ["/privacidade", "Privacidade"],
  ["/termos", "Termos de uso"],
];

export function Footer() {
  const onContact = useLocation().pathname === "/contato"; // that page already is the phone number
  const [horn, setHornState] = useState(hornOn);
  return (
    <footer className="footer">
      <div className="footer__info wrap">
        {!onContact && (
          <a className="footer__phone" href={HELLO_URL} target="_blank" rel="noopener noreferrer">
            {BUSINESS.phoneDisplay}
          </a>
        )}
        <p className="footer__line">
          {!onContact && "WhatsApp. "}{BUSINESS.name}, {BUSINESS.city}, {BUSINESS.state}.<br />
          {BUSINESS.hours.map((h) => `${h.days}: ${h.time.toLowerCase()}`).join(". ")}.
        </p>
        <nav aria-label="Rodapé">
          <ul className="footer__links">
            {LINKS.map(([to, label]) => (
              <li key={to}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <label className="footer__horn">
          <input
            type="checkbox"
            checked={horn}
            onChange={(e) => {
              setHorn(e.target.checked);
              setHornState(e.target.checked);
              if (e.target.checked) beep();
            }}
          />
          Buzinar quando eu chamar no WhatsApp
        </label>
      </div>
      <RoadGame />
      <div className="footer__legal">
        <p className="wrap">
          © {new Date().getFullYear()} {BUSINESS.name}. O carro em 3D é um desenho próprio deste site e não representa um modelo à venda.
        </p>
      </div>
    </footer>
  );
}
