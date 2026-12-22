import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link, NavLink, useLocation, useSearchParams } from "react-router-dom";
import { useVehicles } from "../lib/api";
import { useSaved } from "../lib/saved";
import { BUSINESS, HELLO_URL } from "../lib/site";
import { IconClose, IconHeart, IconMenu, IconSearch, IconWhatsApp } from "./Icons";
import { Logo } from "./Logo";
import { NavSearch } from "./NavSearch";

const LINKS = [
  { to: "/estoque", label: "Estoque", also: /^\/(veiculo|comparar)/ },
  { to: "/financiamento", label: "Financiamento" },
  { to: "/avaliacao", label: "Avalie seu carro" },
  { to: "/contato", label: "Contato" },
];

/** The bar is a stretch of the avenue: one amber lane mark drives to the item in use, or parks under the MM mark at home. */
export function Nav() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [small, setSmall] = useState(false);
  const [over, setOver] = useState<Element | null>(null);
  const [dash, setDash] = useState<{ x: number; w: number } | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const { pathname, key } = useLocation();
  const [params] = useSearchParams();
  const { vehicles } = useVehicles();
  const { favs } = useSaved();

  const forSale = vehicles?.filter((v) => v.status !== "vendido").length;
  // A saved car that left the stock no longer counts.
  const saved = vehicles ? favs.filter((id) => vehicles.some((v) => v.id === id)).length : favs.length;
  const onFavs = pathname === "/estoque" && params.get("favoritos") === "1";
  const closeSearch = useCallback((refocus: boolean) => {
    setSearch(false);
    if (refocus) requestAnimationFrame(() => searchButton.current?.focus());
  }, []);

  // Before paint, so a page change that starts in the search panel ends without it.
  useLayoutEffect(() => {
    setOpen(false);
    setSearch(false);
  }, [key]);
  useLayoutEffect(() => setSmall(false), [pathname]);

  // Thinner while reading down, back to full height on the first move up.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return;
      setSmall(y > last && y > 120);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The page behind the full screen menu is out of reach for Tab and screen readers.
  useEffect(() => {
    if (!open) return;
    const behind = document.querySelectorAll<HTMLElement>("main, .footer, .skip-link");
    behind.forEach((el) => (el.inert = true));
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    const wide = window.matchMedia("(min-width: 1021px)");
    const onWide = () => wide.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      behind.forEach((el) => (el.inert = false));
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  useLayoutEffect(() => {
    const root = bar.current;
    if (!root) return;
    const place = () => {
      const shown = [search ? root.querySelector(".search__input") : over, root.querySelector("[data-here]"), toggle.current].map((el) => el?.getBoundingClientRect());
      const r = shown.find((x) => x?.width); // on phones the current link is inside the menu, so the mark waits under its button
      if (r) setDash({ x: r.left - root.getBoundingClientRect().left, w: r.width });
    };
    place();
    const ro = new ResizeObserver(place); // fonts and the car count change the widths
    ro.observe(root);
    root.querySelectorAll("[data-stop]").forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [over, search, pathname, onFavs]);

  const stops = {
    onPointerOver: (e: { target: EventTarget }) => setOver((e.target as Element).closest("[data-stop]")),
    onPointerLeave: () => setOver(null),
    onFocus: (e: { target: EventTarget }) => setOver((e.target as Element).closest("[data-stop]")),
    onBlur: () => setOver(null),
  };
  const here = (l: (typeof LINKS)[number]) => !onFavs && (pathname === l.to || Boolean(l.also?.test(pathname)));
  const elsewhere = pathname !== "/" && !onFavs && !LINKS.some(here);

  return (
    <header className={`nav ${small && !open && !search ? "nav--small" : ""} ${open ? "nav--open" : ""} ${search ? "nav--search" : ""}`}>
      <div className="nav__road" aria-hidden="true" />
      <div ref={bar} className="nav__bar" {...stops}>
        <Link to="/" className="nav__brand" aria-label="MM Martins Multimarcas, página inicial" aria-current={pathname === "/" ? "page" : undefined} data-stop data-here={pathname === "/" || elsewhere ? "" : undefined}>
          <Logo className="nav__mm" />
          <span className="nav__name">
            Martins<span> Multimarcas</span>
          </span>
        </Link>
        <nav aria-label="Principal" className="nav__links" inert={search}>
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={`nav__link ${here(l) ? "is-here" : ""}`} aria-current={here(l) && pathname === l.to ? "page" : undefined} data-stop data-here={here(l) ? "" : undefined}>
              {l.label}
              {l.also && (
                <span className="nav__count tnum" aria-label={forSale == null ? undefined : forSale === 1 ? "1 carro" : `${forSale} carros`}>
                  {forSale ?? ""}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="nav__tools" inert={search}>
          <button ref={searchButton} type="button" className="nav__icon" aria-label="Buscar carro" aria-expanded={search} data-stop onClick={() => { setOpen(false); setOver(null); setSearch(true); }}>
            <IconSearch size={22} />
          </button>
          <Link to="/estoque?favoritos=1" className="nav__icon" aria-label={saved === 1 ? "Favoritos, 1 carro" : `Favoritos, ${saved} carros`} aria-current={onFavs ? "page" : undefined} data-stop data-here={onFavs ? "" : undefined} onClick={() => setOpen(false)}>
            <IconHeart size={22} filled={saved > 0} />
            {saved > 0 && <span key={saved} className="nav__badge tnum" aria-hidden="true">{saved}</span>}
          </Link>
          <a className="btn btn--small nav__wa" href={HELLO_URL} target="_blank" rel="noopener noreferrer" aria-label={`Chamar no WhatsApp, ${BUSINESS.phoneDisplay}`}>
            <IconWhatsApp /> WhatsApp
          </a>
          <button ref={toggle} type="button" className="nav__toggle" aria-expanded={open} aria-controls="menu-mobile" onClick={() => setOpen((o) => !o)}>
            {open ? <IconClose /> : <IconMenu />}
            <span>{open ? "Fechar" : "Menu"}</span>
          </button>
        </div>
        {search && <NavSearch vehicles={vehicles} onClose={closeSearch} />}
        <span className="nav__lane" aria-hidden="true">
          {dash && <span className="nav__dash" style={{ translate: `${dash.x}px 0`, scale: `${dash.w / 100} 1` }} />}
        </span>
      </div>
      <div id="menu-mobile" className="nav__sheet" hidden={!open}>
        <nav aria-label="Menu">
          <ul>
            {[{ to: "/", label: "Início", also: undefined }, ...LINKS].map((l, i) => (
              <li key={l.to} style={{ "--i": i } as CSSProperties}>
                <NavLink to={l.to} end className="nav__big" onClick={() => setOpen(false)}>
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="nav__quick">
            <Link className="btn btn--line" to="/estoque" onClick={() => setOpen(false)}>
              {forSale == null ? "Ver os carros" : forSale === 1 ? "Ver 1 carro" : `Ver ${forSale} carros`}
            </Link>
            <a className="btn" href={HELLO_URL} target="_blank" rel="noopener noreferrer">
              <IconWhatsApp /> WhatsApp
            </a>
            <p>
              {BUSINESS.phoneDisplay}. {BUSINESS.hours[0].days}, {BUSINESS.hours[0].time}.
            </p>
          </div>
        </nav>
      </div>
    </header>
  );
}
