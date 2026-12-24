import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { canRun3D, prefersStill, useCarDrag } from "../lib/carControl";
import { openCar, type CarPose, type RemoteCar } from "../lib/carRemote";
import { formatPrice } from "../lib/format";
import { inEms } from "../lib/letters";
import { useMorph } from "../lib/morph";
import { paintHex, paintVars, strongestPaint } from "../lib/paint";
import { carName, PHONE, isIllustrative, STATUS_LABEL, vehiclePath, type Vehicle } from "../lib/vehicle";
import { CarPic } from "./CarPic";
import { CarSearch } from "./CarSearch";
import { TurnButton } from "./TurnButton";
import { CarLine } from "./VehicleCard";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

const REST = 0.92; // three quarters, nose to the right
const LEAVE = -1.42; // nose to the left, the way it drives off
const PACE = 1.35; // pixels of floor for each pixel of scroll
const METRE = 0.19; // of the width of the car's box, for wheels that roll instead of slide

/** Optical spacing of the name: heavy letters this tight need a hand on r, t and i. */
const NAME: [letter: string, after: number][] = [["M", -0.05], ["a", -0.052], ["r", -0.012], ["t", -0.016], ["i", -0.036], ["n", -0.036], ["s", 0]];

const QUICK = [
  { label: "Automático", to: "/estoque?cambio=Autom%C3%A1tico" },
  { label: "Até 40 mil", to: "/estoque?precoMax=40000" },
  { label: "7 lugares", to: "/estoque?q=7+lugares" },
];

/** The first screen and the way into the stock: the car turns, drives off to the left, and the real cars of the yard follow it on the same floor. */
export function Showroom({ vehicles }: { vehicles: Vehicle[] | null }) {
  const root = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const car = useRef<RemoteCar | null>(null);
  const pose = useRef<CarPose>({ yaw: REST, travel: 0 });
  // Reduced motion: no scroll drive, the cars stand in a row right below.
  const [still] = useState(prefersStill);
  const [live, setLive] = useState(false);
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set()); // cars whose picture has arrived
  const [first, setFirst] = useState(false); // the opening picture is in: the others may use the line now
  const [pick, setPick] = useState<string | null>(null);
  const drag = useCarDrag(car);
  const { onLink } = useMorph();

  const cars = vehicles?.filter((v) => v.status !== "vendido") ?? [];
  const paints = cars.filter((v, i) => cars.findIndex((x) => paintHex(x.cor) === paintHex(v.cor)) === i);
  const cor = (cars.find((v) => v.id === pick) ?? strongestPaint(cars))?.cor ?? "Verde limão"; // same paint as the poster
  const paint = useRef(paintHex(cor));

  useEffect(() => {
    paint.current = paintHex(cor);
    car.current?.setPaint(paint.current);
  }, [cor]);

  // The section is as long as the row of cars needs; one scroll reader moves the row, the car and its wheels together.
  useLayoutEffect(() => {
    const el = root.current;
    const line = row.current;
    if (!el || !line || still) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const vh = innerHeight;
      const turn = vh * 0.5;
      const start = innerWidth * 1.02;
      const travel = cars.length ? start + line.scrollWidth - innerWidth : 0;
      el.style.setProperty("--extra", `${cars.length ? Math.round(turn * 0.7 + travel / PACE) : 0}px`);
      const y = -el.getBoundingClientRect().top;
      const t = smooth(clamp(y / turn));
      const tow = clamp((y - turn * 0.7) * PACE, 0, travel);
      el.style.setProperty("--tow", `${-tow.toFixed(1)}px`);
      el.style.setProperty("--row", `${(start - tow).toFixed(1)}px`);
      el.style.setProperty("--rest", (1 - clamp(y / (turn * 0.55))).toFixed(3));
      el.classList.toggle("is-off", y > turn * 0.55);
      pose.current = { yaw: REST + (LEAVE - REST) * t, travel: tow / ((host.current?.clientWidth || 1000) * METRE) };
      car.current?.setPose(pose.current);
    };
    const onScroll = () => (raf ||= requestAnimationFrame(read));
    read();
    const ro = new ResizeObserver(onScroll);
    ro.observe(line);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [still, cars.length]);

  // The still picture paints first. The 3D is fetched once the page is idle, and works away from the page thread.
  useEffect(() => {
    const box = host.current;
    if (!box || !canRun3D()) return;
    let io: IntersectionObserver | undefined;
    const onMove = (e: PointerEvent) => e.pointerType === "mouse" && car.current?.setPointer((e.clientX / innerWidth) * 2 - 1);
    const start = () => {
      car.current = openCar(box, {
        paint: paint.current,
        pose: pose.current,
        still,
        onReady: () => {
          car.current?.setPaint(paint.current);
          setLive(true);
          car.current?.blink();
        },
        onLost: () => setLive(false), // the still picture stays
      });
      io = new IntersectionObserver(([e]) => car.current?.setVisible(e.isIntersecting));
      io.observe(box);
      if (!still) window.addEventListener("pointermove", onMove, { passive: true });
    };
    const hasIdle = typeof window.requestIdleCallback === "function"; // Safari has none
    const idle = hasIdle ? window.requestIdleCallback(start, { timeout: 2500 }) : window.setTimeout(start, 600);
    return () => {
      if (hasIdle) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      io?.disconnect();
      window.removeEventListener("pointermove", onMove);
      car.current?.dispose();
      car.current = null;
    };
  }, [still]);

  /** Tab reaches a car that is still off the screen: the page scrolls until it stands in the middle. */
  const bring = (li: HTMLElement) => {
    const el = root.current;
    if (!el || still) return;
    const r = li.getBoundingClientRect();
    if (r.left >= 0 && r.right <= innerWidth) return;
    const tow = innerWidth * 1.02 + li.offsetLeft - (innerWidth - r.width) / 2;
    window.scrollTo(0, el.offsetTop + innerHeight * 0.35 + Math.max(0, tow) / PACE);
  };

  return (
    <section ref={root} className={`show ${still ? "show--still" : ""} ${live ? "is-live" : ""}`} aria-labelledby="show-title">
      <div className="show__stage">
        <h1 id="show-title" className="show__name">
          <span className="sr-only">MM Martins Multimarcas, carros usados em Guarulhos</span>
          <span aria-hidden="true">
            {NAME.map(([letter, after]) => (
              <span key={letter} style={{ marginRight: `${after}em` }}>
                {letter}
              </span>
            ))}
          </span>
        </h1>

        <div className="show__car" aria-hidden="true">
          <img src="/hero-poster.webp" srcSet="/hero-poster-800.webp 800w, /hero-poster.webp 1600w" sizes="(max-width: 860px) 130vw, 88vw" alt="" width={1600} height={800} fetchPriority="high" decoding="sync" draggable={false} ref={(img) => void (img?.complete && setFirst(true))} onLoad={() => setFirst(true)} onError={() => setFirst(true)} />
          <div ref={host} className="show__canvas" {...(still ? {} : drag)} />
        </div>

        <div className="show__foot wrap" onFocus={() => root.current?.classList.contains("is-off") && window.scrollTo(0, 0)}>
          <div className="show__intro">
            <p>
              Carro usado em Guarulhos. <br />
              Compra, troca e financia.
            </p>
            <Link className="btn" to="/estoque">
              {cars.length > 1 ? `Ver os ${cars.length} carros` : "Ver o estoque"}
            </Link>
          </div>
          <div className="show__turn">
            {paints.length > 1 && (
              <fieldset>
                <legend className="sr-only">Cor do carro em 3D, entre as cores que estão no pátio</legend>
                {paints.map((v) => (
                  <label key={v.id} className="dot" style={paintVars(v.cor)} title={v.cor}>
                    <input type="radio" name="cor-do-carro" checked={paintHex(v.cor) === paintHex(cor)} onChange={() => setPick(v.id)} />
                    <span className="sr-only">{v.cor}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {live && !still && <TurnButton turn={(n) => car.current?.nudge(n)} />}
          </div>
          <div className="show__find">
            <CarSearch vehicles={vehicles} />
            <div className="chips">
              {QUICK.map((q) => (
                <Link key={q.label} className="chip" to={q.to}>
                  {q.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <ul ref={row} className="convoy" aria-label="Carros no pátio">
          {cars.map((v) => (
            <li key={v.id} className={shown.has(v.id) || !(v.recorte || v.imagens[0]) ? undefined : "is-waiting"} style={{ "--paint": paintHex(v.cor), "--ems": Math.max(2.3, inEms(v.modelo)) } as CSSProperties} onFocus={(e) => bring(e.currentTarget)}>
              <Link to={vehiclePath(v)} state={{ from: "/" }} onClick={onLink(vehiclePath(v), [v.id], { state: { from: "/" } })} aria-label={`${carName(v)}, ${v.preco > 0 ? formatPrice(v.preco) : "preço a consultar"}`}>
                <span className="convoy__pic">
                  {first && <CarPic v={v} ahead onReady={() => setShown((s) => (s.has(v.id) ? s : new Set(s).add(v.id)))} sizes={`${PHONE}(max-width: 860px) 84vw, 46vw`} />}
                </span>
                <span className="convoy__name">{v.modelo}</span>
                <span className="convoy__price">{v.preco > 0 ? formatPrice(v.preco) : "Consultar"}</span>
                <span className="convoy__line">
                  <CarLine v={v} plain />
                  {v.status !== "disponivel" && ` ${STATUS_LABEL[v.status]}.`}
                  {isIllustrative(v.imagens[0]) && " Foto editada, peça as fotos reais."}
                </span>
                <span className="btn convoy__go" aria-hidden="true">
                  Ver este {v.modelo}
                </span>
              </Link>
            </li>
          ))}
          {cars.length > 0 && (
            <li className="convoy__end">
              <Link className="btn" to="/estoque">
                Filtrar e comparar
              </Link>
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}
