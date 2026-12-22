import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CAR_X, hop, newRoad, stepRoad, type Road } from "../lib/road";
import { MM_PATH } from "../lib/mark";
import { Roll } from "./Roll";

const H = 300; // world height; the canvas scales to the element
const GROUND = 226;

const HATCH = new Path2D("M-37-9C-38-16-37-21-33-23L-21-25C-15-34-9-38 2-38 13-38 19-33 25-25L33-22C37-20 38-16 38-9Z");
const GLASS = new Path2D("M-17-25C-12-31-7-34-1-34V-25ZM2-34C10-34 14-31 19-25H2Z");
const MARK = new Path2D(MM_PATH);
const PX_PER_M = 19; // the drawn hatch is 75 px long and a real one about 3.9 m

type Puff = { x: number; y: number; vx: number; vy: number; age: number; size: number };
const puff = (x: number, kick: number): Puff => ({ x, y: GROUND + 2, vx: -20 - Math.random() * 60 * kick, vy: -12 - Math.random() * 46 * kick, age: 0, size: 3 + Math.random() * 4 * kick });
const blowDust = (dust: Puff[], dt: number) =>
  dust.filter((p) => p.age < 0.7).map((p) => ({ ...p, age: p.age + dt, x: p.x + p.vx * dt, y: Math.min(GROUND + 4, p.y + p.vy * dt), vy: p.vy + 60 * dt }));

function draw(g: CanvasRenderingContext2D, w: number, r: Road, dust: Puff[], paint: string) {
  const d = r.dist;
  g.clearRect(0, 0, w, H);

  // One floor line, marks passing under it, and the shop's sign now and then.
  g.fillStyle = "rgb(17 19 23 / 0.14)";
  g.fillRect(0, GROUND + 8, w, 1.5);
  g.fillStyle = "rgb(17 19 23 / 0.2)";
  for (let x = -(d % 120); x < w; x += 120) g.fillRect(x, 268, 46, 4);
  for (let i = Math.floor(d / 1900) - 1; i * 1900 - d < w; i++) {
    g.save();
    g.translate(i * 1900 - d + 1150, 128);
    g.scale(0.2, 0.2);
    g.fillStyle = "rgb(17 19 23 / 0.1)";
    g.fill(MARK);
    g.restore();
  }

  for (const o of r.obstacles) {
    const x = o.x - d;
    if (x > w + 60 || x < -90) continue;
    if (o.kind === "buraco") {
      g.fillStyle = "#c3c8d1";
      g.beginPath();
      g.ellipse(x + o.w / 2, GROUND + 7, o.w / 2, 7, 0, 0, 7);
      g.fill();
      g.strokeStyle = "rgb(255 255 255 / 0.9)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(x + o.w / 2, GROUND + 8, o.w / 2, 7, 0, 0.2, 2.9);
      g.stroke();
    } else {
      g.save();
      g.beginPath();
      g.ellipse(x + o.w / 2, GROUND + 5, o.w / 2, 15, 0, Math.PI, 0);
      g.clip();
      g.fillStyle = "#12171c";
      g.fillRect(x, GROUND - 14, o.w, 20);
      g.fillStyle = "#fff";
      for (let s = -8; s < o.w + 10; s += 17) {
        g.beginPath();
        g.moveTo(x + s, GROUND + 6);
        g.lineTo(x + s + 8, GROUND - 14);
        g.lineTo(x + s + 16, GROUND - 14);
        g.lineTo(x + s + 8, GROUND + 6);
        g.fill();
      }
      g.restore();
    }
  }

  // the car, in the paint on show
  for (const p of dust) {
    const t = p.age / 0.7;
    g.fillStyle = `rgb(150 156 168 / ${(0.5 * (1 - t)).toFixed(3)})`;
    g.beginPath();
    g.arc(p.x - d, p.y, p.size * (1 + t * 1.8), 0, 7);
    g.fill();
  }

  const lift = -r.y * 0.82;
  const squat = r.dip * 3;
  g.fillStyle = "rgb(17 19 23 / 0.24)";
  g.beginPath();
  g.ellipse(CAR_X, GROUND + 5, 42 - r.y * 0.1, 5, 0, 0, 7);
  g.fill();
  g.save();
  g.translate(CAR_X, GROUND + lift);
  g.rotate(Math.max(-0.16, Math.min(0.12, -r.vy / 4200)));
  // Long in the air, flat on landing. The volume stays about the same.
  const stretch = 1 + Math.min(0.14, Math.abs(r.vy) / 3600) - r.dip * 0.2;
  g.scale(1 / stretch, stretch);
  for (const wx of [-22, 22]) {
    g.fillStyle = "#0c1116";
    g.beginPath();
    g.arc(wx, -5, 9.5, 0, 7);
    g.fill();
  }
  g.translate(0, squat);
  g.fillStyle = paint;
  g.fill(HATCH);
  g.strokeStyle = "rgb(255 255 255 / 0.35)";
  g.lineWidth = 1;
  g.stroke(HATCH);
  g.fillStyle = "#0f161c";
  g.fill(GLASS);
  g.fillStyle = "#ffffff";
  g.fillRect(33, -19, 5, 5);
  g.fillStyle = "#d3261a";
  g.fillRect(-37, -19, 4, 5);
  g.translate(0, -squat);
  for (const wx of [-22, 22]) {
    g.strokeStyle = "#0c1116";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(wx, -5, 7.5, 0, 7);
    g.stroke();
    g.strokeStyle = "#c9d3da";
    g.lineWidth = 2;
    const a = r.dist / 8;
    g.beginPath();
    for (let s = 0; s < 3; s++) {
      g.moveTo(wx, -5);
      g.lineTo(wx + Math.cos(a + s * 2.1) * 5, -5 + Math.sin(a + s * 2.1) * 5);
    }
    g.stroke();
  }
  g.restore();
}

/** The road at the end of the page. Press Dirigir and hop potholes and speed bumps. No score, nothing to win. */
export function RoadGame() {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const road = useRef<Road>(newRoad());
  const dust = useRef<Puff[]>([]);
  const [driving, setDriving] = useState(false);
  const [metres, setMetres] = useState(0);
  const [still, setStill] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setStill(mq.matches);
      if (mq.matches) setDriving(false);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g) return;
    let raf = 0;
    let last = 0;
    let seen = false;
    let width = 0;

    const paint = () => {
      draw(g, width, road.current, dust.current, getComputedStyle(document.documentElement).getPropertyValue("--paint").trim());
    };
    const size = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      const k = el.height / H;
      g.setTransform(k, 0, 0, k, 0, 0);
      width = el.width / k;
      paint();
    };
    const loop = (t: number) => {
      raf = 0;
      if (last) {
        const dt = Math.min(0.033, (t - last) / 1000);
        const was = road.current;
        const is = stepRoad(was, dt);
        road.current = is;
        const wheel = is.dist + CAR_X - 24;
        dust.current = blowDust(dust.current, dt);
        if (is.dip > was.dip) for (let i = 0; i < 12; i++) dust.current.push(puff(wheel + (i % 2) * 44, 1));
        else if (is.y === 0 && Math.random() < dt * 14) dust.current.push(puff(wheel, 0.5));
        setMetres(Math.floor(is.dist / PX_PER_M / 5) * 5);
      }
      last = t;
      paint();
      run();
    };
    const run = () => {
      const go = driving && seen && !document.hidden;
      if (go && !raf) raf = requestAnimationFrame(loop);
      if (!go) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) paint();
      run();
    });
    const ro = new ResizeObserver(size);
    io.observe(el);
    ro.observe(el);
    document.addEventListener("visibilitychange", run);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", run);
    };
  }, [driving]);

  const jump = () => {
    road.current = hop(road.current);
  };
  const toggle = () => {
    setDriving((d) => !d);
    host.current?.focus({ preventScroll: true });
  };
  const onKey = (e: KeyboardEvent) => {
    if (!driving || e.target !== host.current) return;
    if (e.key === " " || e.key === "ArrowUp") {
      e.preventDefault();
      if (!e.repeat) jump();
    } else if (e.key === "Escape") setDriving(false);
  };

  return (
    <div className="road">
      <div
        ref={host}
        className="road__view"
        role="group"
        aria-label="Pista para dirigir"
        tabIndex={driving ? 0 : -1}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          if (!driving) return;
          e.currentTarget.focus({ preventScroll: true });
          jump();
        }}
      >
        <canvas ref={canvas} className="road__canvas" aria-hidden="true" />
      </div>
      {!still && (
        <div className="road__bar wrap">
          <button type="button" className="btn btn--small btn--soft" onClick={toggle} aria-pressed={driving}>
            {driving ? "Estacionar" : "Dirigir um pouco"}
          </button>
          {metres > 0 && (
            <p className="road__metres">
              <Roll text={`${metres.toLocaleString("pt-BR")} m`} /> rodados
            </p>
          )}
          <p className="hint" role="status">
            {driving ? "Espaço, seta para cima ou um toque na pista pulam buraco e lombada. Esc estaciona." : "Uma volta, se der vontade."}
          </p>
        </div>
      )}
    </div>
  );
}
