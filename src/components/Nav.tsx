import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useVehicles } from "../lib/api";
import { useMorph } from "../lib/morph";
import { useSaved } from "../lib/saved";
import { BUSINESS, HELLO_URL } from "../lib/site";
import { backLabel } from "../lib/wayBack";
import { CarSearch } from "./CarSearch";
import { IconClose, IconHeart, IconMenu, IconSearch, IconWhatsApp } from "./Icons";
import { Logo } from "./Logo";

const LINKS = [
  { to: "/estoque", label: "Estoque", also: /^\/(veiculo|comparar)/ },
  { to: "/financiamento", label: "Financiamento" },
  { to: "/avaliacao", label: "Venda o seu" },
  { to: "/contato", label: "Contato" },
];

/** The menu is one piece: a white part slides along a grey track to the page in use, and the same track widens into the search. */
export function Nav() {
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState<false | "open" | "closing">(false);
  const [away, setAway] = useState(false);
  const [moved, setMoved] = useState(false);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  const track = useRef<HTMLElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const { pathname, key, state } = useLocation();
  const { vehicles } = useVehicles();
  const { favs } = useSaved();
  const { onLink } = useMorph();

  const forSale = vehicles?.filter((v) => v.status !== "vendido").length;
  // A saved car that left the stock no longer counts.
  const saved = vehicles ? favs.filter((id) => vehicles.some((v) => v.id === id)).length : favs.length;
  // On the home page the white part waits on the stock, which is where the page leads.
  const here = pathname === "/" ? LINKS[0] : LINKS.find((l) => pathname === l.to || l.also?.test(pathname));
  const deep = /^\/(veiculo|comparar)/.test(pathname);
  const from = (state as { from?: string } | null)?.from;

  const closeSearch = useCallback((refocus: boolean) => {
    setSearch((s) => s && "closing");
    window.setTimeout(() => setSearch((s) => (s === "closing" ? false : s)), 180);
    if (refocus) requestAnimationFrame(() => searchButton.current?.focus());
  }, []);

  // Before paint, so a page change that starts in the search ends without it.
  useLayoutEffect(() => {
    setMenu(false);
    setSearch(false);
  }, [key]);
  useLayoutEffect(() => setAway(false), [pathname]);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setMoved(y > 12);
      if (Math.abs(y - last) < 8) return;
      setAway(y > last && y > 160);
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The page behind the full screen menu is out of reach for Tab and screen readers.
  useEffect(() => {
    if (!menu) return;
    const behind = document.querySelectorAll<HTMLElement>("main, .footer, .skip-link");
    behind.forEach((el) => (el.inert = true));
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(false);
      toggle.current?.focus();
    };
    const wide = window.matchMedia("(min-width: 861px)");
    const onWide = () => wide.matches && setMenu(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      behind.forEach((el) => (el.inert = false));
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [menu]);

  useLayoutEffect(() => {
    const root = track.current;
    if (!root) return;
    const place = () => {
      const on = root.querySelector<HTMLElement>(".is-on");
      if (on?.offsetWidth) setThumb({ x: on.offsetLeft, w: on.offsetWidth });
    };
    place();
    const ro = new ResizeObserver(place); // fonts and the car count change the widths
    ro.observe(root);
    return () => ro.disconnect();
  }, [pathname]);

  return (
    <>
      <header className={`nav ${away && !menu && !search ? "nav--away" : ""} ${search ? "nav--search" : ""} ${moved && !menu ? "nav--moved" : ""} ${deep ? "nav--deep" : ""}`}>
        <div className="nav__bar">
          <div>
            <Link to="/" className="nav__brand" aria-label="MM Martins Multimarcas, página inicial" aria-current={pathname === "/" ? "page" : undefined}>
              <Logo className="nav__mm" />
            </Link>
            {deep && (
              <Link to={from ?? "/estoque"} className="nav__back" aria-label={backLabel(from)} onClick={from ? onLink(-1) : undefined}>
                Voltar
              </Link>
            )}
          </div>
          <nav ref={track} aria-label="Principal" className="nav__links" inert={Boolean(search)}>
            {thumb && <span className="nav__thumb" aria-hidden="true" style={{ translate: `${thumb.x}px 0`, width: thumb.w, opacity: here ? 1 : 0 }} />}
            {LINKS.map((l) => (
              <Link key={l.to} to={l.to} className={`nav__link ${here === l ? "is-on" : ""}`} aria-current={pathname === l.to ? "page" : undefined}>
                {l.label}
                {l.also && (
                  <sup aria-label={forSale == null ? undefined : forSale === 1 ? "1 carro" : `${forSale} carros`}>{forSale ?? ""}</sup>
                )}
              </Link>
            ))}
          </nav>
          <div className="nav__tools" inert={Boolean(search)}>
            <button ref={searchButton} type="button" className="nav__icon" aria-label="Buscar carro" aria-expanded={Boolean(search)} onClick={() => { setMenu(false); setSearch("open"); }}>
              <IconSearch />
            </button>
            <Link to="/favoritos" className="nav__icon" aria-label={saved === 1 ? "Favoritos, 1 carro" : `Favoritos, ${saved} carros`} aria-current={pathname === "/favoritos" ? "page" : undefined} onClick={() => setMenu(false)}>
              <IconHeart size={22} filled={saved > 0} />
              {saved > 0 && <span key={saved} className="nav__badge" aria-hidden="true">{saved}</span>}
            </Link>
            <a className="btn btn--small nav__wa" href={HELLO_URL} target="_blank" rel="noopener noreferrer" aria-label={`Chamar no WhatsApp, ${BUSINESS.phoneDisplay}`}>
              <IconWhatsApp /> <span>WhatsApp</span>
            </a>
            <button ref={toggle} type="button" className="nav__icon nav__toggle" aria-label={menu ? "Fechar o menu" : "Abrir o menu"} aria-expanded={menu} aria-controls="menu" onClick={() => setMenu((o) => !o)}>
              {menu ? <IconClose size={24} /> : <IconMenu size={24} />}
            </button>
          </div>
          {search && <CarSearch vehicles={vehicles} onClose={closeSearch} closing={search === "closing"} />}
        </div>
      </header>
      <div id="menu" className="menu" hidden={!menu}>
        <nav aria-label="Menu">
          {[{ to: "/", label: "Início" }, ...LINKS, { to: "/favoritos", label: "Favoritos" }].map((l) => (
            <NavLink key={l.to} to={l.to} end className="menu__link" onClick={() => setMenu(false)}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="menu__foot">
          <a className="btn" href={HELLO_URL} target="_blank" rel="noopener noreferrer">
            <IconWhatsApp /> WhatsApp {BUSINESS.phoneDisplay}
          </a>
          <p>
            {BUSINESS.hours[0].days}, {BUSINESS.hours[0].time}.
          </p>
        </div>
      </div>
    </>
  );
}
