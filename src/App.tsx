import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { Nav } from "./components/Nav";
import { Footer } from "./components/Footer";
import { listenForHorn } from "./lib/horn";
import Home from "./pages/Home";

const Estoque = lazy(() => import("./pages/Estoque"));
const Veiculo = lazy(() => import("./pages/Veiculo"));
const Financiamento = lazy(() => import("./pages/Financiamento"));
const Avaliacao = lazy(() => import("./pages/Avaliacao"));
const Contato = lazy(() => import("./pages/Contato"));
const Comparar = lazy(() => import("./pages/Comparar"));
const Privacidade = lazy(() => import("./pages/Privacidade"));
const Termos = lazy(() => import("./pages/Termos"));
const Admin = lazy(() => import("./pages/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const isAdmin = useLocation().pathname.startsWith("/admin");
  useEffect(listenForHorn, []);
  return (
    <>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <ScrollToTop />
      {!isAdmin && <Nav />}
      <main id="conteudo">
        <Suspense fallback={<div className="page" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/estoque" element={<Estoque />} />
            <Route path="/veiculo/:slug" element={<Veiculo />} />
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
