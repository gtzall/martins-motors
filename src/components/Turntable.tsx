import { useEffect, useRef, useState } from "react";
import { canRun3D, prefersStill, useCarDrag } from "../lib/carControl";
import type { CarScene } from "../lib/carScene";
import { paintHex, paintVars } from "../lib/paint";
import { spotsOf } from "../lib/spots";
import type { Vehicle } from "../lib/vehicle";
import { TurnButton } from "./TurnButton";

/** The car on a showroom stand, in the listing's paint. Turn it by hand or pick a detail and it turns to show it. */
export function Turntable({ v }: { v: Vehicle }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<CarScene | null>(null);
  const pins = useRef<(HTMLSpanElement | null)[]>([]);
  const [live, setLive] = useState(false);
  const [able] = useState(canRun3D);
  const [on, setOn] = useState<number | null>(null);
  const drag = useCarDrag(scene);
  const [spots] = useState(() => spotsOf(v));
  const paint = paintHex(v.cor);

  useEffect(() => {
    const host = canvas.current;
    if (!host) return;
    let cancelled = false;
    let started = false;
    const start = async () => {
      started = true;
      try {
        const { createCarScene } = await import("../lib/carScene");
        if (cancelled) return;
        const s = await createCarScene(host, {
          paint,
          pose: { yaw: 0.92, travel: 0 },
          still: prefersStill(),
          stand: true,
          anchors: spots,
          onAnchors: (list) =>
            list.forEach((a, i) => {
              const pin = pins.current[i];
              if (!pin) return;
              pin.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) scale(${(0.6 + a.facing * 0.4).toFixed(3)})`;
              pin.style.opacity = a.facing.toFixed(3);
              pin.style.visibility = a.facing > 0.05 ? "visible" : "hidden";
            }),
          onLost: () => setLive(false),
        });
        if (cancelled) return s.dispose();
        scene.current = s;
        setLive(true);
      } catch {
        // No 3D: the tinted poster and the list of details stay.
      }
    };
    // The model is fetched when the stand is about to be seen, and rests off screen.
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !started) void start();
        scene.current?.setVisible(e.isIntersecting);
      },
      { rootMargin: "200px" },
    );
    io.observe(host);
    return () => {
      cancelled = true;
      io.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, [paint, spots]);

  if (!able || spots.length === 0) return null;

  const show = (i: number) => {
    setOn(i);
    scene.current?.face(spots[i].yaw);
  };

  return (
    <section className={`turntable ${live ? "turntable--live" : ""}`} aria-labelledby="girar" style={paintVars(v.cor)}>
      <div className="turntable__stage" aria-hidden="true">
        <div className="turntable__poster" />
        <canvas ref={canvas} className="turntable__canvas" {...drag} />
        {spots.map((s, i) => (
          <span key={s.label} ref={(el) => void (pins.current[i] = el)} className={`pin ${on === i ? "is-on" : ""}`} onClick={() => show(i)}>
            {i + 1}
          </span>
        ))}
      </div>
      <div className="turntable__side">
        <h2 id="girar">Dê uma volta no {v.modelo}</h2>
        <ol className="spots">
          {spots.map((s, i) => (
            <li key={s.label}>
              <button type="button" aria-pressed={on === i} onClick={() => show(i)}>
                <span className="spots__n" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="spots__label">{s.label}</span>
                <strong>{s.value}</strong>
              </button>
            </li>
          ))}
        </ol>
        <TurnButton turn={(n) => scene.current?.nudge(n)} />
        <p className="hint">Modelo ilustrativo na cor do anúncio. Quem mostra o carro de verdade são as fotos.</p>
      </div>
    </section>
  );
}
