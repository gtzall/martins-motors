import { Link } from "react-router-dom";
import { clearCompare, toggleCompare, useSaved } from "../lib/saved";
import { carName, type Vehicle } from "../lib/vehicle";
import { IconClose } from "./Icons";

/** Sticks to the bottom of the list while it is on screen, then rests under it: it never covers the last car. */
export function CompareTray({ vehicles }: { vehicles: Vehicle[] }) {
  const cars = useSaved().compare.flatMap((id) => vehicles.find((v) => v.id === id) ?? []);
  if (!cars.length) return null;
  return (
    <aside className="tray" aria-label="Carros para comparar">
      <ul>
        {cars.map((v) => (
          <li key={v.id}>
            {v.imagens[0] && <img src={v.imagens[0]} alt="" width={48} height={48} />}
            <span>{v.modelo}</span>
            <button type="button" aria-label={`Tirar ${carName(v)} da comparação`} onClick={() => toggleCompare(v.id)}>
              <IconClose size={16} />
            </button>
          </li>
        ))}
      </ul>
      {cars.length > 1 ? (
        <Link className="btn btn--small" to="/comparar">
          Comparar {cars.length}
        </Link>
      ) : (
        <p>Escolha mais um</p>
      )}
      <button type="button" className="linkish" onClick={clearCompare}>
        Limpar
      </button>
    </aside>
  );
}
