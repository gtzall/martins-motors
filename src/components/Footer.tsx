import { Link } from "react-router-dom";
import { ADDRESS_LINE, BUSINESS, MAPS_URL, whatsappUrl } from "../lib/site";
import { FooterScene } from "./FooterScene";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__info wrap">
        <div className="footer__col">
          <h2 className="footer__head">Passe na loja</h2>
          <a className="link" href={MAPS_URL} target="_blank" rel="noopener noreferrer">
            {ADDRESS_LINE}
          </a>
          <dl className="footer__hours tnum">
            {BUSINESS.hours.map((h) => (
              <div key={h.days}>
                <dt>{h.days}</dt>
                <dd>{h.time}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="footer__col">
          <h2 className="footer__head">Fale com a gente</h2>
          <a className="footer__big tnum" href={whatsappUrl("Olá! Vim pelo site da MM Martins.")} target="_blank" rel="noopener noreferrer">
            {BUSINESS.phoneDisplay}
          </a>
          <p className="hint">WhatsApp e ligação</p>
        </div>
        <nav className="footer__col" aria-label="Rodapé">
          <h2 className="footer__head">Site</h2>
          <ul className="footer__list">
            <li><Link to="/estoque">Estoque</Link></li>
            <li><Link to="/financiamento">Financiamento</Link></li>
            <li><Link to="/avaliacao">Avalie seu carro</Link></li>
            <li><Link to="/contato">Contato</Link></li>
            <li><Link to="/privacidade">Privacidade</Link></li>
            <li><Link to="/termos">Termos de uso</Link></li>
          </ul>
        </nav>
      </div>

      <div className="footer__stage">
        <FooterScene />
        <p className="footer__wordmark display" aria-hidden="true">
          Martins
        </p>
      </div>

      <div className="footer__legal wrap">
        <p>
          © {new Date().getFullYear()} {BUSINESS.name}. Guarulhos, SP.
        </p>
        <p>
          Modelo 3D da página inicial: “Car Concept” de Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH,{" "}
          <a className="link" href="https://creativecommons.org/licenses/by/4.0/deed.pt-br" target="_blank" rel="noopener noreferrer">
            CC BY 4.0
          </a>
          , via{" "}
          <a className="link" href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" target="_blank" rel="noopener noreferrer">
            Khronos glTF Sample Assets
          </a>
          . Comprimido e com placa alterada.
        </p>
      </div>
    </footer>
  );
}
