import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { Nav } from "./components/Nav";
import { Footer } from "./components/Footer";
import { listenForHorn } from "./lib/horn";
import { ScrollKeeper } from "./lib/ScrollKeeper";

/** A page in a file of its own. Once its code is here it renders at once: React.lazy would first show an empty page, even for code already loaded. */
function page(get: () => Promise<{ default: ComponentType }>) {
  let ready: ComponentType | undefined;
  const load = () => get().then((m) => ((ready = m.default), m));
  const Later = lazy(load);
  const Page = () => {
    const [Now] = useState<ComponentType>(() => ready ?? Later); // the same one for as long as the page is open
    return <Now />;
  };
  return Object.assign(Page, { load });
}
const Home = page(() => import("./pages/Home"));
const Estoque = page(() => import("./pages/Estoque"));
const Veiculo = page(() => import("./pages/Veiculo"));
const Comparar = page(() => import("./pages/Comparar"));
const Favoritos = page(() => import("./pages/Favoritos"));
const Financiamento = page(() => import("./pages/Financiamento"));
const Avaliacao = page(() => import("./pages/Avaliacao"));
const Contato = page(() => import("./pages/Contato"));
const Privacidade = page(() => import("./pages/Privacidade"));
const Termos = page(() => import("./pages/Termos"));
const Admin = page(() => import("./pages/Admin"));
const NotFound = page(() => import("./pages/NotFound"));

/** The code of a page whose first screen comes drawn in the HTML. */
export const drawnPage = (path: string) => [{ at: /^\/$/, Page: Home }, { at: /^\/estoque/, Page: Estoque }, { at: /^\/veiculo\//, Page: Veiculo }, { at: /^\/favoritos/, Page: Favoritos }, { at: /^\/admin/, Page: Admin }].find((p) => p.at.test(path))?.Page.load();

export default function App() {
  const isAdmin = useLocation().pathname.startsWith("/admin");
  useEffect(listenForHorn, []);
  useEffect(() => {
    // The home page and the three pages of a purchase are fetched ahead, so opening a car never waits for code.
    const all = () => [Home, Estoque, Veiculo, Comparar].forEach((p) => void p.load().catch(() => undefined));
    const timer = window.setTimeout(all, 2500);
    // A finger or a pointer on a link of the shop does not wait for the timer.
    const near = (e: Event) => (e.target as Element).closest?.('a[href^="/veiculo"], a[href^="/estoque"], a[href^="/comparar"], a[href="/"]') && all();
    const signs = ["pointerover", "pointerdown", "focusin"] as const;
    signs.forEach((s) => document.addEventListener(s, near, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      signs.forEach((s) => document.removeEventListener(s, near));
    };
  }, []);
  return (
    <>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <ScrollKeeper />
      {!isAdmin && <Nav />}
      <main id="conteudo">
        <Suspense fallback={<div className="page" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/estoque" element={<Estoque />} />
            <Route path="/veiculo/:slug" element={<Veiculo />} />
            <Route path="/favoritos" element={<Favoritos />} />
            <Route path="/financiamento" element={<Financiamento />} />
            <Route path="/avaliacao" element={<Avaliacao />} />
            <Route path="/contato" element={<Contato />} />
            <Route path="/comparar" element={<Comparar />} />
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="/termos" element={<Termos />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      {!isAdmin && <Footer />}
    </>
  );
}
