import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { Nav } from "./components/Nav";
import { Footer } from "./components/Footer";
import { listenForHorn } from "./lib/horn";
import { ScrollKeeper } from "./lib/ScrollKeeper";
import Home from "./pages/Home";

// The three pages of a purchase are fetched ahead, so opening a car never waits for code.
const shop = [() => import("./pages/Estoque"), () => import("./pages/Veiculo"), () => import("./pages/Comparar")] as const;
const [Estoque, Veiculo, Comparar] = [lazy(shop[0]), lazy(shop[1]), lazy(shop[2])];
const Favoritos = lazy(() => import("./pages/Favoritos"));
const Financiamento = lazy(() => import("./pages/Financiamento"));
const Avaliacao = lazy(() => import("./pages/Avaliacao"));
const Contato = lazy(() => import("./pages/Contato"));
const Privacidade = lazy(() => import("./pages/Privacidade"));
const Termos = lazy(() => import("./pages/Termos"));
const Admin = lazy(() => import("./pages/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  const isAdmin = useLocation().pathname.startsWith("/admin");
  useEffect(listenForHorn, []);
  useEffect(() => {
    const timer = window.setTimeout(() => shop.forEach((load) => void load().catch(() => undefined)), 2500);
    return () => window.clearTimeout(timer);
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
