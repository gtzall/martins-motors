import { formatKm, formatPrice } from "./format";
import { BUSINESS, whatsappUrl } from "./site";
import { carName, type Vehicle } from "./vehicle";

type Measure = { of: (v: Vehicle) => number | null; pick: "min" | "max"; gap: (d: number) => string };

export const MEASURES = {
  preco: { of: (v) => v.preco || null, pick: "min", gap: (d) => `${formatPrice(d)} a menos` },
  ano: { of: (v) => v.ano, pick: "max", gap: (d) => (d === 1 ? "1 ano mais novo" : `${d} anos mais novo`) },
  km: { of: (v) => v.km, pick: "min", gap: (d) => `${formatKm(d)} a menos` },
} satisfies Record<string, Measure>;

/** Names a winner, and by how much it beats the next one, only when every car has the number and one stands apart. */
export function winner(cars: Vehicle[], { of, pick, gap }: Measure): { id: string; by: string } | undefined {
  const known = cars.flatMap((v) => of(v) ?? []);
  if (cars.length < 2 || known.length < cars.length) return;
  const [first, second] = known.sort((a, b) => (pick === "min" ? a - b : b - a));
  if (first === second) return;
  return { id: cars.find((v) => of(v) === first)!.id, by: gap(Math.abs(second - first)) };
}

/** One message for the whole choice, asking by name for whatever the listings leave out. */
export function bothUrl(cars: Vehicle[]) {
  const names = cars.map((v) => `${carName(v)}${v.preco > 0 ? ` (${formatPrice(v.preco)})` : ""}`);
  const and = (list: string[]) => list.join(", ").replace(/, ([^,]*)$/, " e $1");
  const noKm = cars.filter((v) => v.km == null).map((v) => v.modelo);
  return whatsappUrl(
    [`Olá! Estou entre ${and(names.map((n) => `o ${n}`))}, que vi no site da ${BUSINESS.name}.`, "Eles ainda estão disponíveis?", noKm.length ? `Pode me informar a quilometragem do ${and(noKm).replace(/, /g, ", do ").replace(" e ", " e do ")}?` : ""].filter(Boolean).join(" "),
  );
}
