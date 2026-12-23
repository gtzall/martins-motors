import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { formatPrice } from "../lib/format";
import { useMorph } from "../lib/morph";
import { isPale, paintHex } from "../lib/paint";
import { PHONE, vehiclePath, type Vehicle } from "../lib/vehicle";
import { CarPic } from "./CarPic";
import { CarLine } from "./VehicleCard";

/** The dearest highlight that has a cutout, as a wall poster: its name in its own paint, cut by the edges, and the car in front. */
export function Poster({ vehicles }: { vehicles: Vehicle[] }) {
  const { onLink } = useMorph();
  const v = vehicles.filter((c) => c.recorte && c.destaque && c.status === "disponivel").sort((a, b) => b.preco - a.preco)[0];
  if (!v) return null;
  const state = { from: "/" };
  return (
    <section className="wrap poster-wrap" aria-labelledby="poster-name">
      <div className={`poster ${isPale(v.cor) ? "poster--dusk" : ""}`} style={{ "--paint": paintHex(v.cor), "--letters": Math.max(3.6, v.modelo.length) } as CSSProperties}>
        <span className="poster__name" aria-hidden="true">
          {v.modelo}
        </span>
        <div className={`poster__car ${v.modelo.length < 5 ? "poster__car--aside" : ""}`}>
          <CarPic v={v} still sizes={`${PHONE}(max-width: 860px) 90vw, 56vw`} />
        </div>
        <div className="poster__foot">
          <div>
            <h2 id="poster-name">
              {v.marca} {v.modelo}
              {v.preco > 0 && <span>{formatPrice(v.preco)}</span>}
            </h2>
            <p>
              <CarLine v={v} plain />
            </p>
          </div>
          <Link className="btn" to={vehiclePath(v)} state={state} onClick={onLink(vehiclePath(v), [v.id], { state })}>
            Ver este {v.modelo}
          </Link>
        </div>
      </div>
    </section>
  );
}
