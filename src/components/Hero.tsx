import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BUSINESS, whatsappUrl } from "../lib/site";

const HeroCanvas = lazy(() => import("./HeroCanvas"));

/** 3D only when the visitor can afford it: motion allowed, WebGL2, no data saver, a few CPU cores. */
function canRun3D() {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(location.search).has("3d")) return true; // manual override for testing and poster capture
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return false;
  if ((nav.hardwareConcurrency ?? 4) < 4 || (nav.deviceMemory ?? 8) < 4) return false;
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

export function Hero({ stockCount }: { stockCount: number | null }) {
  const [use3D, setUse3D] = useState(false);
  const [ready, setReady] = useState(false);
  const word = useRef<HTMLSpanElement>(null);
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    // Let the poster and text paint first; the 3D bundle loads after.
    const id = window.setTimeout(() => setUse3D(canRun3D()), 250);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const p = Math.min(window.scrollY / window.innerHeight, 1);
        if (word.current) word.current.style.transform = `translate3d(0, ${p * -12}vh, 0) scale(${1 + p * 0.08})`;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section className={`hero ${ready ? "hero--live" : ""}`} aria-labelledby="hero-title">
      <h1 id="hero-title" className="hero__title">
        <span ref={word} className="hero__word display" aria-hidden="true">
          Martins
        </span>
        <span className="sr-only">MM Martins Multimarcas, carros usados em Guarulhos</span>
      </h1>

      <div className="hero__stage">
        <img className="hero__poster" src="/hero-poster.webp" alt="" width={1600} height={900} fetchPriority="high" />
        {use3D && (
          <Suspense fallback={null}>
            <HeroCanvas onReady={onReady} />
          </Suspense>
        )}
      </div>

      <dl className="hero__strip wrap">
        <div>
          <dt>Loja</dt>
          <dd>{BUSINESS.name}, {BUSINESS.city} {BUSINESS.state}</dd>
        </div>
        <div>
          <dt>Pagamento</dt>
          <dd>Até {BUSINESS.cardInstallments}x no cartão</dd>
        </div>
        <div>
          <dt>Estoque</dt>
          <dd>
            <Link to="/estoque" className="link">
              {stockCount == null ? "Ver carros" : `${stockCount} carros com fotos reais`}
            </Link>
          </dd>
        </div>
        <div>
          <dt>WhatsApp</dt>
          <dd>
            <a className="link" href={whatsappUrl("Olá! Vim pelo site da MM Martins.")} target="_blank" rel="noopener noreferrer">
              {BUSINESS.phoneDisplay}
            </a>
          </dd>
        </div>
      </dl>
    </section>
  );
}
