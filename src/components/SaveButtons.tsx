import { MAX_COMPARE, toggleCompare, toggleFav, useSaved } from "../lib/saved";
import { carName, type Vehicle } from "../lib/vehicle";
import { IconHeart } from "./Icons";

export function FavButton({ v }: { v: Vehicle }) {
  const on = useSaved().favs.includes(v.id);
  return (
    <button type="button" className="square fav" aria-pressed={on} aria-label={`Favoritar ${carName(v)}`} onClick={() => toggleFav(v.id)}>
      <IconHeart size={22} filled={on} />
    </button>
  );
}

export function CompareToggle({ v }: { v: Vehicle }) {
  const { compare } = useSaved();
  const on = compare.includes(v.id);
  const full = !on && compare.length >= MAX_COMPARE;
  return (
    <button type="button" className="chip versus" aria-pressed={on} disabled={full} title={full ? `Já são ${MAX_COMPARE} na comparação` : undefined} onClick={() => toggleCompare(v.id)}>
      {full ? `Já são ${MAX_COMPARE}` : "Comparar"}
      <span className="sr-only"> {carName(v)}</span>
    </button>
  );
}
