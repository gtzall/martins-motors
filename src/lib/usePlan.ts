import { DEFAULT_ENTRY, DEFAULT_MONTHS, DEFAULT_RATE, TERMS } from "./finance";
import { useKept } from "./useKept";
import type { Vehicle } from "./vehicle";

export type Plan = { /** Empty: the visitor wants another value. Undefined: nothing was chosen yet. */ chosenId?: string; price: number | null; entry: number | null; months: number; rate: string };

/** What the visitor set in the simulator, for one car or for any value. It survives a refresh and a trip to another car. */
export function usePlan(car?: Pick<Vehicle, "id" | "preco">) {
  const start = car?.preco ?? 50_000;
  return useKept<Plan>(`mm-parcelas-${car?.id ?? "livre"}`, (s) => ({
    chosenId: typeof s.chosenId === "string" ? s.chosenId : undefined,
    price: car ? car.preco : typeof s.price === "number" || s.price === null ? s.price : start,
    entry: typeof s.entry === "number" || s.entry === null ? s.entry : Math.round(start * DEFAULT_ENTRY),
    months: TERMS.includes(s.months as number) ? (s.months as number) : DEFAULT_MONTHS,
    rate: typeof s.rate === "string" ? s.rate : DEFAULT_RATE,
  }));
}
