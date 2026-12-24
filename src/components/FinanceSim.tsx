import { useId, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { DEFAULT_ENTRY, parseRate, simulate, TERMS } from "../lib/finance";
import { formatMoney, formatPrice } from "../lib/format";
import { inEms } from "../lib/letters";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { financeTerms, tradeTerms } from "../lib/terms";
import type { Plan, usePlan } from "../lib/usePlan";
import { carName, PHONE, type Vehicle } from "../lib/vehicle";
import { CarPic } from "./CarPic";
import { IconWhatsApp } from "./Icons";
import { MoneyInput } from "./MoneyInput";
import { Roll } from "./Roll";
import { EditedNote } from "./VehicleCard";

/** The month first, as large as the page allows; what changes it on the sheet beside; every term below, to compare. */
export function FinanceSim({ car, cars, plan }: { car?: Vehicle; cars?: Vehicle[]; plan: ReturnType<typeof usePlan> }) {
  const id = useId();
  const [{ chosenId, price, entry, months, rate }, setPlan] = plan;
  const set = (patch: Partial<Plan>) => setPlan({ ...plan[0], ...patch });

  const run = (n: number) => simulate(price ?? 0, entry ?? 0, parseRate(rate), n);
  const chosen = run(months);
  const tooMuch = (entry ?? 0) > (price ?? 0);
  const covered = (price ?? 0) > 0 && entry === price;
  const picked = car ?? cars?.find((v) => v.id === chosenId);

  const message = `Olá! Fiz uma simulação no site${picked ? ` para o ${carName(picked)}` : ""}: valor ${formatPrice(price ?? 0)}, entrada ${formatPrice(chosen.entry)}, ${months}x de ${formatMoney(chosen.installment)} (taxa de exemplo, ${rate || 0}% ao mês). ${picked && picked.financia !== "sim" ? "Esse carro pode ser financiado? Quais são as condições reais?" : "Pode me passar as condições reais?"}`;
  const trade = picked && tradeTerms(picked);
  const gap = picked && financeTerms(picked).note;

  const choose = (carId: string) => {
    const v = cars?.find((x) => x.id === carId);
    set(v ? { chosenId: carId, price: v.preco, entry: Math.round(v.preco * DEFAULT_ENTRY) } : { chosenId: "" });
  };

  const other = `/avaliacao?objetivo=trocar${picked ? `&por=${picked.id}` : ""}`;

  return (
    <div className="sim">
      <div className="sim__stage">
        {/* Its place is kept while the stock loads, so the figure below never jumps. */}
        {!car && (picked || !cars || (chosenId === undefined && cars.length > 0)) && (
          <div className="sim__car">
            {picked && <CarPic v={picked} eager sizes={`${PHONE}(max-width: 860px) 92vw, 50vw`} />}
          </div>
        )}
        {!car && picked && <EditedNote v={picked} />}
        <p className="sim__big">
          {tooMuch || covered || !price ? (
            <strong>{tooMuch ? "Confira a entrada" : covered ? "Sem parcela" : "Diga o valor"}</strong>
          ) : (
            <>
              <span>{picked && picked.financia !== "sim" && "Se a loja financiar, "}{months}x de</span>
              <strong style={{ "--ems": inEms(formatMoney(chosen.installment)) } as CSSProperties}>
                <Roll text={formatMoney(chosen.installment)} />
              </strong>
            </>
          )}
        </p>
        <p id={`${id}-note`} className={tooMuch ? "error-text" : "sim__note"} role="status">
          {tooMuch
            ? `A entrada (${formatPrice(entry ?? 0)}) é maior que o valor do carro (${formatPrice(price ?? 0)}).`
            : covered
              ? "A entrada cobre o valor todo: não sobra nada para financiar."
              : "A taxa é um exemplo. Troque pela que o seu banco passou. A condição real sai da análise de crédito."}
        </p>
        <div className="state__actions">
          {!tooMuch && chosen.financed > 0 && (
            <a className="btn" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
              <IconWhatsApp /> Pedir as condições reais
            </a>
          )}
          {(!trade || trade.button) && (
            <Link className="btn btn--soft" to={other}>
              {picked?.troca === "sim" ? "Dar meu carro de entrada" : "Oferecer meu carro de entrada"}
            </Link>
          )}
        </div>
        {(gap || trade?.note) && <p className="sim__terms">{[gap, trade?.note].filter(Boolean).join(" ")}</p>}
      </div>

      <div className="sheet sim__inputs">
        {!car && cars?.length !== 0 && (
          <label className="field">
            <span>Carro</span>
            <select className="input" value={chosenId ?? ""} disabled={!cars} onChange={(e) => choose(e.target.value)}>
              <option value="">Outro valor</option>
              {cars?.map((v) => (
                <option key={v.id} value={v.id}>
                  {carName(v)}, {formatPrice(v.preco)}
                </option>
              ))}
            </select>
          </label>
        )}
        {!car && (
          <label className="field">
            <span>Valor do carro</span>
            <MoneyInput value={price} onChange={(v) => set({ price: v, chosenId: "" })} />
          </label>
        )}
        <label className="field">
          <span>Entrada</span>
          <MoneyInput value={entry} onChange={(v) => set({ entry: v })} aria-invalid={tooMuch} aria-describedby={`${id}-note`} />
        </label>
        {/* The same figure by hand or by feel. */}
        <input
          className="slide"
          type="range"
          aria-label="Entrada, arrastando"
          min={0}
          max={price ?? 0}
          step={500}
          value={Math.min(entry ?? 0, price ?? 0)}
          style={{ "--fill": `${price ? (Math.min(entry ?? 0, price) / price) * 100 : 0}%` } as CSSProperties}
          onChange={(e) => set({ entry: Number(e.target.value) })}
        />
        <label className="field">
          <span>Taxa ao mês</span>
          <span className="money">
            <input className="input" inputMode="decimal" value={rate} maxLength={5} onChange={(e) => set({ rate: e.target.value.replace(/[^\d,.]/g, "") })} />
            <span aria-hidden="true">%</span>
          </span>
        </label>
      </div>

      {!tooMuch && (
        <table className="terms">
          <caption className="sr-only">Parcelas por prazo. A linha escolhida vai na mensagem do WhatsApp.</caption>
          <thead>
            <tr>
              <th scope="col">Prazo</th>
              <th scope="col">Parcela</th>
              <th scope="col">Juros</th>
              <th scope="col" className="terms__wide">Total com entrada</th>
            </tr>
          </thead>
          <tbody>
            {TERMS.map((t) => {
              const r = run(t);
              return (
                <tr key={t} className={t === months ? "is-on" : undefined}>
                  <th scope="row">
                    <label>
                      <input type="radio" name={`${id}-months`} checked={months === t} onChange={() => set({ months: t })} />
                      {t}x
                    </label>
                  </th>
                  <td>
                    <Roll text={formatMoney(r.installment)} />
                  </td>
                  <td>
                    <Roll text={formatMoney(r.totalInterest)} />
                  </td>
                  <td className="terms__wide">
                    <Roll text={formatMoney(r.totalCost)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="hint sim__legal">
        Parcela fixa (tabela Price), sem IOF nem tarifas. Não é proposta de crédito. A loja também parcela no cartão em até {BUSINESS.cardInstallments}x{picked && picked.financia !== "sim" ? "; pergunte se vale para este carro" : ", conforme o limite"}.
      </p>
    </div>
  );
}
