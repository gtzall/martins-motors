import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "react-router-dom";
import type { CarPose, CarScene } from "../lib/carScene";
import { paintHex, paintVars, strongestPaint } from "../lib/paint";
import { usePaint } from "../lib/usePaint";
import { isIllustrative, vehiclePath, vehicleTitle, type Vehicle } from "../lib/vehicle";
import { Skyline } from "./Skyline";
import { factRows, Sticker } from "./Sticker";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Where the car is for a scroll position: three quarters at rest, side on while driving, then parked by the sticker. */
function poseAt(p: number): CarPose {
  const yaw = 0.92 + 0.56 * smooth(0.02, 0.22, p) - 0.86 * smooth(0.5, 0.78, p);
  return { yaw, travel: smooth(0, 0.78, p) * 26 };
}

// ?3d forces the full version: used for testing and for capturing the poster.
const forced = () => new URLSearchParams(location.search).has("3d");
const prefersStill = () => !forced() && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 3D only when the visitor can afford it: WebGL2, no data saver, a few CPU cores. */
function canRun3D() {
  if (forced()) return true;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return false;
  if ((nav.hardwareConcurrency ?? 4) < 4 || (nav.deviceMemory ?? 8) < 4) return false;
  return Boolean(document.createElement("canvas").getContext("webgl2"));
}

const LETTERS = "MARTINS".split("");

export function Avenue({ vehicles, error }: { vehicles: Vehicle[] | null; error: boolean }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<CarScene | null>(null);
  const progress = useRef(0);
  // Reduced motion gets the same street as a still picture: no scroll drive, the car repaints in one step.
  const [still] = useState(prefersStill);
  const [live, setLive] = useState(false);
  const [parked, setParked] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const grab = useRef<{ x: number; t: number; r: number; v: number } | null>(null);

  // Drag turns the car a full circle across the canvas width; the scene springs it back on release.
  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!scene.current || still) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { x: e.clientX, t: e.timeStamp, r: 0, v: 0 };
  };
  const onDrag = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = grab.current;
    if (!g || !scene.current) return;
    const r = ((e.clientX - g.x) / e.currentTarget.clientWidth) * Math.PI * 2;
    const dt = Math.max(1, e.timeStamp - g.t) / 1000;
    g.v = g.v * 0.6 + ((r - g.r) / dt) * 0.4;
    g.r = r;
    g.t = e.timeStamp;
    scene.current.drag(r);
  };
  const onUp = () => {
    if (grab.current) scene.current?.release(grab.current.v);
    grab.current = null;
  };
  const turn = (v: number) => scene.current?.nudge(still ? 0 : v);

  const cars = vehicles?.filter((v) => v.status !== "vendido").slice(0, 6) ?? [];
  const shown = cars.find((v) => v.id === pick) ?? strongestPaint(cars);
  const cor = shown?.cor ?? "Verde limão"; // same paint as the poster;
  const firstPaint = useRef(paintHex(cor));
  usePaint(cor);

  useEffect(() => {
    firstPaint.current = paintHex(cor);
    scene.current?.setPaint(firstPaint.current);
  }, [cor]);

  // One scroll reader writes the progress; CSS moves every layer from it.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (still) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const p = clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - window.innerHeight));
      progress.current = p;
      el.style.setProperty("--drive", smooth(0, 0.78, p).toFixed(4));
      el.style.setProperty("--arrive", smooth(0.5, 0.8, p).toFixed(4));
      el.style.setProperty("--leave", smooth(0.03, 0.2, p).toFixed(4));
      setParked(p > 0.62);
      scene.current?.setPose(poseAt(p));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [still]);

  // The poster paints first. The 3D code and model are fetched only once the page is idle.
  useEffect(() => {
    const host = canvas.current;
    if (!host || !canRun3D()) return;
    let cancelled = false;
    let io: IntersectionObserver | undefined;
    const onMove = (e: PointerEvent) => e.pointerType === "mouse" && scene.current?.setPointer((e.clientX / window.innerWidth) * 2 - 1);
    const start = async () => {
      try {
        const { createCarScene } = await import("../lib/carScene");
        if (cancelled) return;
        const s = await createCarScene(host, { paint: firstPaint.current, pose: poseAt(progress.current), still, onLost: () => setLive(false) });
        if (cancelled) return s.dispose();
        scene.current = s;
        s.setPaint(firstPaint.current);
        s.setPose(poseAt(progress.current));
        io = new IntersectionObserver(([e]) => s.setVisible(e.isIntersecting));
        io.observe(host);
        if (!still) window.addEventListener("pointermove", onMove, { passive: true });
        setLive(true);
      } catch {
        // No 3D: the poster stays, and the drive still works with it.
      }
    };
    const hasIdle = typeof window.requestIdleCallback === "function"; // Safari has none
    const idle = hasIdle ? window.requestIdleCallback(start, { timeout: 2500 }) : window.setTimeout(start, 600);
    return () => {
      cancelled = true;
      if (hasIdle) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      io?.disconnect();
      window.removeEventListener("pointermove", onMove);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [still]);

  return (
    <section ref={root} className={`avenue ${still ? "avenue--still" : ""} ${live ? "avenue--live" : ""}`} aria-labelledby="avenue-title">
      <div className="avenue__stage">
        <Skyline />
        <h1 id="avenue-title" className="avenue__sign">
          <span className="sr-only">MM Martins Multimarcas, carros usados em Guarulhos</span>
          <span aria-hidden="true" className="avenue__letters">
            {LETTERS.map((l, i) => (
              <span key={i} style={{ animationDelay: `${0.12 + [3, 0, 5, 1, 4, 2, 6][i] * 0.09}s` }}>
                {l}
              </span>
            ))}
          </span>
        </h1>
        <div className="avenue__road" aria-hidden="true">
          <span className="avenue__lane" />
        </div>
        <svg className="avenue__lamps" viewBox="0 0 3000 900" aria-hidden="true" focusable="false">
          {[0, 1000, 2000].map((x) => (
            <g key={x} transform={`translate(${x + 120} 0)`}>
              <path d="M0 900V120Q0 60 60 56H170" />
              <path className="avenue__bulb" d="M128 56h62v12h-62z" />
            </g>
          ))}
        </svg>

        <div className="avenue__car" aria-hidden="true">
          <img className="avenue__poster" src="/hero-poster.webp" alt="" width={1600} height={800} fetchPriority="high" />
          <canvas ref={canvas} className="avenue__canvas" onPointerDown={onDown} onPointerMove={onDrag} onPointerUp={onUp} onPointerCancel={onUp} />
        </div>

        <div className="avenue__arrival" inert={!parked && !still}>
          {shown ? (
            <Sticker
              key={shown.id}
              brand={shown.marca}
              model={shown.modelo}
              cor={shown.cor}
              status={shown.status}
              rows={factRows(shown)}
              price={shown.preco}
              photo={
                shown.imagens[0] && (
                  <span className={`sticker__photo ${isIllustrative(shown.imagens[0]) ? "is-illustrative" : ""}`}>
                    <img src={shown.imagens[0]} alt={`${vehicleTitle(shown)} ${shown.ano}`} width={116} height={116} decoding="async" />
                    {isIllustrative(shown.imagens[0]) && <span className="illustrative">Ilustrativa</span>}
                  </span>
                )
              }
            >
              <div className="sticker__foot">
                <Link className="btn btn--ink" to={vehiclePath(shown)}>
                  Ver fotos e ficha
                </Link>
                <p className="hint">O carro em 3D é só ilustração da cor.</p>
              </div>
            </Sticker>
          ) : (
            <div className="sticker sticker--empty">
              <p>{error ? "O estoque não carregou agora." : vehicles ? "O pátio está vazio no momento." : "Carregando a ficha."}</p>
              <Link className="btn btn--ink" to="/estoque">
                Ir para o estoque
              </Link>
            </div>
          )}
        </div>

        <div className="avenue__foot wrap">
          <div className="avenue__intro">
            <p className="avenue__lede">Carros usados em Guarulhos. Compra, vende, troca e financia.</p>
            {live && !still && (
              <button
                type="button"
                className="avenue__turn"
                onClick={() => turn(7)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    e.preventDefault();
                    turn(e.key === "ArrowLeft" ? -6 : 6);
                  }
                }}
              >
                Girar o carro
              </button>
            )}
          </div>
          {cars.length > 1 && (
            <fieldset className="keys">
              <legend>Veja a avenida na cor de um carro do pátio</legend>
              <div className="keys__row">
                {cars.map((v) => (
                  <label key={v.id} className="keys__item" style={paintVars(v.cor)}>
                    <input type="radio" name="carro-na-avenida" checked={v.id === shown?.id} onChange={() => setPick(v.id)} />
                    <span className="keys__chip" aria-hidden="true" />
                    <span className="keys__name">{v.modelo}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      </div>
    </section>
  );
}
