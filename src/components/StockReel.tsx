import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { formatKm, formatPrice } from "../lib/format";
import { STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";

/**
 * Scroll gallery: each car's model name sits giant behind its photo while the strip slides sideways.
 * Desktop with motion: vertical scroll drives the strip (sticky). Otherwise: native swipe with snap.
 */
export function StockReel({ vehicles }: { vehicles: Vehicle[] }) {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = section.current;
    const strip = track.current;
    if (!el || !strip) return;
    const mq = window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)");
    let raf = 0;
    const update = () => {
      if (!mq.matches) {
        strip.style.transform = "";
        return;
      }
      const rect = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      const p = Math.min(Math.max(-rect.top / total, 0), 1);
      const distance = strip.scrollWidth - window.innerWidth;
      strip.style.transform = `translate3d(${-p * distance}px, 0, 0)`;
      strip.style.setProperty("--p", String(p));
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    mq.addEventListener("change", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      mq.removeEventListener("change", onScroll);
    };
  }, [vehicles.length]);

  return (
    <section ref={section} className="reel" style={{ "--n": vehicles.length } as React.CSSProperties} aria-labelledby="reel-title">
      <div className="reel__sticky">
        <h2 id="reel-title" className="reel__title wrap">
          No pátio agora
        </h2>
        <div ref={track} className="reel__track">
          {vehicles.map((v, i) => (
            <article key={v.id} className="reel__slide" style={{ "--i": i } as React.CSSProperties}>
              <p className="reel__word display" aria-hidden="true">
                {v.modelo}
              </p>
              <Link to={vehiclePath(v)} className="reel__card">
                <div className="reel__photo">
                  {v.imagens[0] && <img src={v.imagens[0]} alt={`${v.marca} ${v.modelo} ${v.ano}, foto real do estoque`} loading="lazy" decoding="async" />}
                  {v.status !== "disponivel" && <span className={`tag tag--${v.status} reel__tag`}>{STATUS_LABEL[v.status]}</span>}
                </div>
                <div className="reel__meta">
                  <h3>
                    {v.marca} {v.modelo}
                  </h3>
                  <p className="tnum">
                    {v.ano} <span aria-hidden="true">/</span> {formatKm(v.km)} <span aria-hidden="true">/</span> {v.cambio}
                  </p>
                  <p className="reel__price tnum">{formatPrice(v.preco)}</p>
                </div>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
