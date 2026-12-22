import { useEffect } from "react";
import { FinanceSim } from "../components/FinanceSim";
import { useVehicles } from "../lib/api";
import { PAGES } from "../lib/pages";
import { DEFAULT_ENTRY } from "../lib/finance";
import { carName } from "../lib/vehicle";
import { financeTerms } from "../lib/terms";
import { useMeta } from "../lib/useMeta";
import { usePlan } from "../lib/usePlan";

export default function Financiamento() {
  useMeta(PAGES["/financiamento"], "/financiamento");
  const plan = usePlan();
  const { vehicles } = useVehicles();
  const onSale = vehicles?.filter((v) => v.status !== "vendido" && v.preco > 0);
  const cars = onSale?.filter((v) => !financeTerms(v).no);
  const out = onSale?.filter((v) => financeTerms(v).no) ?? [];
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
      {out.length > 0 && <p className="hint">Fora da lista, porque o anúncio não aceita financiamento: {out.map(carName).join(", ")}.</p>}
    </div>
  );
}
