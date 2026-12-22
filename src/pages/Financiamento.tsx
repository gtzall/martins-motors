import { useEffect } from "react";
import { FinanceSim } from "../components/FinanceSim";
import { useVehicles } from "../lib/api";
import { PAGES } from "../lib/pages";
import { DEFAULT_ENTRY } from "../lib/finance";
import { useMeta } from "../lib/useMeta";
import { usePlan } from "../lib/usePlan";

export default function Financiamento() {
  useMeta(PAGES["/financiamento"], "/financiamento");
  const plan = usePlan();
  const { vehicles } = useVehicles();
  const cars = vehicles?.filter((v) => v.status !== "vendido" && v.preco > 0);
  // The page opens with a real car of the yard, until the visitor picks one or types a value.
  const [now, setPlan] = plan;
  const first = now.chosenId === undefined ? cars?.[0] : undefined;
  useEffect(() => {
    if (first) setPlan({ ...now, chosenId: first.id, price: first.preco, entry: Math.round(first.preco * DEFAULT_ENTRY) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first?.id]);

  return (
    <div className="page wrap">
      <h1 className="page-title">Quanto fica por mês</h1>
      <FinanceSim cars={cars} plan={plan} />
    </div>
  );
}
