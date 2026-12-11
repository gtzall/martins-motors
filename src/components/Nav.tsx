import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { IconClose, IconMenu, IconWhatsApp } from "./Icons";

const LINKS = [
  { to: "/estoque", label: "Estoque" },
  { to: "/financiamento", label: "Financiamento" },
  { to: "/avaliacao", label: "Avalie seu carro" },
  { to: "/contato", label: "Contato" },
];

export function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`nav ${scrolled ? "nav--solid" : ""} ${open ? "nav--open" : ""}`}>
      <div className="nav__bar wrap">
        <Link to="/" className="nav__brand" aria-label="MM Martins Multimarcas, página inicial">
          <span className="nav__mm">MM</span>
          <span className="nav__name">Martins Multimarcas</span>
        </Link>
        <nav aria-label="Principal" className="nav__links">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className="nav__link">
              {l.label}
            </NavLink>
          ))}
        </nav>
        <a className="btn btn--small nav__wa" href={whatsappUrl("Olá! Vim pelo site da MM Martins.")} target="_blank" rel="noopener noreferrer">
          <IconWhatsApp size={16} />
          <span>{BUSINESS.phoneDisplay}</span>
        </a>
        <button
          type="button"
          className="nav__toggle"
          aria-expanded={open}
          aria-controls="menu-mobile"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <IconClose /> : <IconMenu />}
          <span>{open ? "Fechar" : "Menu"}</span>
        </button>
      </div>
      <div id="menu-mobile" className="nav__sheet" hidden={!open}>
        <nav aria-label="Menu" className="wrap">
          <NavLink to="/" end className="nav__sheet-link display">
            Início
          </NavLink>
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className="nav__sheet-link display">
              {l.label}
            </NavLink>
          ))}
          <a className="btn btn--signal" href={whatsappUrl("Olá! Vim pelo site da MM Martins.")} target="_blank" rel="noopener noreferrer">
            <IconWhatsApp /> Chamar no WhatsApp
          </a>
        </nav>
      </div>
    </header>
  );
}
