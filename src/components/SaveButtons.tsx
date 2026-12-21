import { MAX_COMPARE, toggleCompare, toggleFav, useSaved } from "../lib/saved";
import { carName, type Vehicle } from "../lib/vehicle";
import { IconHeart } from "./Icons";

export function FavButton({ v, text = false }: { v: Vehicle; text?: boolean }) {
  const on = useSaved().favs.includes(v.id);
  return (
    <button type="button" className={text ? "tool" : "fav"} aria-pressed={on} aria-label={text ? undefined : `Favoritar ${carName(v)}`} onClick={() => toggleFav(v.id)}>
      <IconHeart size={22} filled={on} />
      {text && "Favoritar"}
    </button>
  );
}

export function CompareCheck({ v }: { v: Vehicle }) {
  const { compare } = useSaved();
  const on = compare.includes(v.id);
  const full = !on && compare.length >= MAX_COMPARE;
  return (
    <label className={`check compare-check ${full ? "is-full" : ""}`}>
      <input type="checkbox" checked={on} disabled={full} onChange={() => toggleCompare(v.id)} />
      <span>
        {full ? `Já são ${MAX_COMPARE} na comparação` : "Comparar"}
        <span className="sr-only"> {carName(v)}</span>
      </span>
    </label>
  );
}
