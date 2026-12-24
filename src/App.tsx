import { useEffect } from "react";
import { Route, Routes, useNavigate } from "react-router-dom";
import { Footer } from "./components/Footer";
import { Nav } from "./components/Nav";
import { Guard, Notice } from "./components/Notice";
import { keepStockFresh, useVehicles } from "./lib/api";
import { listenForHorn } from "./lib/horn";
import { codeOf, loadAhead, loadCode, PAGE_CODE } from "./lib/pageCode";
import { ScrollKeeper } from "./lib/ScrollKeeper";
import { usePage } from "./lib/usePage";

const WHY = {
  slow: "A conexão está lenta. Pode continuar aqui, ela abre assim que chegar.",
  offline: "Você está sem conexão. Pode continuar aqui, ela abre sozinha quando a internet voltar.",
  lost: "O site não achou essa parte agora. Tente de novo em um minuto.",
};

/** A link to a place on this same page: it goes there and takes the focus along, without counting as a change of page. */
function jump(e: MouseEvent) {
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
  const place = link && document.getElementById(link.hash.slice(1));
  if (!place || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  if (!place.hasAttribute("tabindex")) place.tabIndex = -1;
  place.focus({ preventScroll: true });
  place.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

/** What the finger is on goes down with it, and stays down until the finger moves away or the page changes. */
function press(e: PointerEvent) {
  const link = (e.target as Element).closest<HTMLElement>("a, button");
  const card = link?.closest<HTMLElement>(link.matches(".car__link") ? ".car" : ".convoy a, .service, .others button");
  if (!card) return;
  card.dataset.down = "";
  const up = () => window.setTimeout(() => delete card.dataset.down, 350);
  window.addEventListener("pointerup", up, { once: true });
  window.addEventListener("pointercancel", () => delete card.dataset.down, { once: true });
}

/** Pictures that failed say what they show, and come back with the connection. */
function keepPictures() {
  const mark = (e: Event) => e.target instanceof HTMLImageElement && (e.type === "error" ? (e.target.dataset.missing = "") : delete e.target.dataset.missing);
  const again = () =>
    document.querySelectorAll<HTMLImageElement>("img[data-missing]").forEach((img) => {
      img.src = img.getAttribute("src")!;
    });
  document.addEventListener("error", mark, true);
  document.addEventListener("load", mark, true);
  window.addEventListener("online", again);
  return () => {
    document.removeEventListener("error", mark, true);
    document.removeEventListener("load", mark, true);
    window.removeEventListener("online", again);
  };
}

export default function App() {
  const { here, asked, code, trouble, waiting, retry } = usePage();
  const { stale } = useVehicles();
  const navigate = useNavigate();
  const isAdmin = (here ?? asked).pathname.startsWith("/admin");

  useEffect(listenForHorn, []);
  useEffect(keepPictures, []);
  useEffect(() => {
    document.addEventListener("click", jump);
    document.addEventListener("pointerdown", press);
    return () => {
      document.removeEventListener("click", jump);
      document.removeEventListener("pointerdown", press);
    };
  }, []);
  useEffect(keepStockFresh, []);
  useEffect(() => {
    // Once the pictures of the first screen are in, the line is free.
    const ahead = () => void loadAhead();
    if (document.readyState === "complete") ahead();
    else window.addEventListener("load", ahead, { once: true });
    // A finger or a pointer on a link does not wait for the timer.
    const near = (e: Event) => {
      const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="/"]');
      if (link) loadCode(codeOf(link.pathname)).catch(() => undefined);
    };
    const signs = ["pointerover", "pointerdown", "focusin"] as const;
    signs.forEach((s) => document.addEventListener(s, near, { passive: true }));
    return () => {
      window.removeEventListener("load", ahead);
      signs.forEach((s) => document.removeEventListener(s, near));
    };
  }, []);

  return (
    <>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      {here && <ScrollKeeper at={here} />}
      {!isAdmin && <Nav at={here ?? asked} />}
      {waiting && <div className="going" aria-hidden="true" />}
      <main id="conteudo" aria-busy={waiting}>
        {!isAdmin && stale && (
          <p className="stale" role="status">
            <strong>Sem conexão.</strong> Carros e preços das {stale}.
          </p>
        )}
        {here ? (
          <Guard key={here.pathname}>
            <Routes location={here}>
              {PAGE_CODE.map((p) => (
                <Route key={p.path} path={p.path} element={p.ready && <p.ready />} />
              ))}
            </Routes>
          </Guard>
        ) : (
          <div className="page wrap">
            {trouble && (
              <div className="state" role="alert">
                <h1>{code.name} não abriu.</h1>
                <p>{WHY[trouble].replace("Pode continuar aqui, ela abre", "A página abre")}</p>
                <button type="button" className="btn" onClick={retry}>
                  Tentar de novo
                </button>
              </div>
            )}
          </div>
        )}
      </main>
      {!isAdmin && <Footer />}
      {here && trouble && (
        <Notice title={`${code.name} ainda não abriu.`} text={WHY[trouble]}>
          <button type="button" className="btn btn--small" onClick={trouble === "lost" ? () => location.reload() : retry}>
            Tentar de novo
          </button>
          <button type="button" className="btn btn--small btn--soft" onClick={() => navigate(here, { replace: true, state: here.state })}>
            Ficar aqui
          </button>
        </Notice>
      )}
    </>
  );
}
