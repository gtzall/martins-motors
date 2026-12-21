import type { Anchor } from "./carScene";
import type { Vehicle } from "./vehicle";

export type Spot = Anchor & { label: string; value: string; yaw: number };

/** Places on the model for what the listing says. A detail the listing does not have gets no spot. */
export function spotsOf(v: Vehicle): Spot[] {
  const all: (Spot | false)[] = [
    Boolean(v.portas) && { label: "Portas", value: `${v.portas} portas`, at: [-0.84, 0.8, 0.12], normal: [-1, 0, 0], yaw: 1.3 },
    Boolean(v.combustivel) && { label: "Combustível", value: v.combustivel, at: [-0.8, 0.86, -1.32], normal: [-1, 0, -0.2], yaw: 2.25 },
    Boolean(v.cambio) && { label: "Câmbio", value: v.cambio, at: [0, 1.12, 0.72], normal: [0, 0.4, 1], yaw: 0.3 },
    v.opcionais.length > 0 && { label: "Itens do anúncio", value: v.opcionais.join(", "), at: [0.72, 1.12, 0.05], normal: [1, 0.2, 0.2], yaw: -0.95 },
  ];
  return all.filter((s): s is Spot => Boolean(s));
}
