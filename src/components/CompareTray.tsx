import { Link } from "react-router-dom";
import { comparePath, setCompare, toggleCompare, useSaved } from "../lib/saved";
import { useMorph } from "../lib/morph";
import { carName, type Vehicle } from "../lib/vehicle";
import { CarPic } from "./CarPic";
import { IconClose } from "./Icons";

/** Sticks to the bottom of the list while it is on screen, then rests under it: it never covers the last car. */
export function CompareTray({ vehicles }: { vehicles: Vehicle[] }) {
  const cars = useSaved().compare.flatMap((id) => vehicles.find((v) => v.id === id) ?? []);
  const { onLink } = useMorph();
  if (!cars.length) return null;
  const path = comparePath(cars.map((v) => v.id));
  return (
    <aside className="tray" aria-label="Carros para comparar">
      <ul>
        {cars.map((v) => (
          <li key={v.id}>
            <CarPic v={v} sizes="72px" still />
            <span>{v.modelo}</span>
            <button type="button" className="square" aria-label={`Tirar ${carName(v)} da comparação`} onClick={() => toggleCompare(v.id)}>
              <IconClose size={16} />
            </button>
          </li>
        ))}
      </ul>
      {cars.length > 1 ? (
        <Link className="btn btn--small" to={path} onClick={onLink(path, cars.map((v) => v.id))}>
          Comparar os {cars.length}
        </Link>
      ) : (
        <p>Escolha mais um</p>
      )}
      <button type="button" className="linkish" onClick={() => setCompare([])}>
        Limpar
      </button>
    </aside>
  );
}
