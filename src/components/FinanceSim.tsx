import { useId, useState } from "react";
import { simulate } from "../lib/finance";
import { formatMoney, formatPrice } from "../lib/format";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { vehicleTitle, type Vehicle } from "../lib/vehicle";
import { IconWhatsApp } from "./Icons";
import { MoneyInput } from "./MoneyInput";
import { Roll } from "./Roll";

const TERMS = [12, 24, 36, 48, 60];
// Example rate from the previous site; the visitor can change it. Real rates depend on credit approval.
const DEFAULT_RATE = "1,99";

const parseRate = (text: string) => {
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 10) : 0;
};

const carName = (v: Vehicle) => `${vehicleTitle(v)} ${v.ano}`;

/** Financing laid out as a printed table: inputs on ruled lines, one row per term. */
export function FinanceSim({ car, cars }: { car?: Vehicle; cars?: Vehicle[] }) {
  const id = useId();
  const [chosenId, setChosenId] = useState("");
  const [price, setPrice] = useState<number | null>(car?.preco ?? 50_000);
  const [entry, setEntry] = useState<number | null>(Math.round((car?.preco ?? 50_000) * 0.3));
  const [months, setMonths] = useState(48);
  const [rate, setRate] = useState(DEFAULT_RATE);

  const run = (n: number) => simulate(price ?? 0, entry ?? 0, parseRate(rate), n);
  const chosen = run(months);
  const tooMuch = (entry ?? 0) > (price ?? 0);
  const covered = (price ?? 0) > 0 && entry === price;
  const picked = car ?? cars?.find((v) => v.id === chosenId);

  const message = `Olá! Fiz uma simulação no site${picked ? ` para o ${carName(picked)}` : ""}: valor ${formatPrice(price ?? 0)}, entrada ${formatPrice(chosen.entry)}, ${months}x de ${formatMoney(chosen.installment)} (taxa de exemplo, ${rate || 0}% ao mês). Pode me passar as condições reais?`;

  const choose = (carId: string) => {
    setChosenId(carId);
    const v = cars?.find((x) => x.id === carId);
    if (!v) return;
    setPrice(v.preco);
    setEntry(Math.round(v.preco * 0.3));
  };

  return (
    <div className="sim">
      <div className="lines sim__inputs">
        {cars && cars.length > 0 && (
          <label className="lines__row">
            <span className="lines__label">Carro</span>
            <select className="input" value={chosenId} onChange={(e) => choose(e.target.value)}>
              <option value="">Outro valor</option>
              {cars.map((v) => (
                <option key={v.id} value={v.id}>
                  {carName(v)}, {formatPrice(v.preco)}
                </option>
              ))}
            </select>
          </label>
        )}
        {car ? (
          <p className="lines__row">
            <span className="lines__label">Valor do carro</span>
            <strong>{formatPrice(car.preco)}</strong>
          </p>
        ) : (
          <label className="lines__row">
            <span className="lines__label">Valor do carro</span>
            <MoneyInput
              value={price}
              onChange={(v) => {
                setPrice(v);
                setChosenId("");
              }}
            />
          </label>
        )}
        <label className="lines__row">
          <span className="lines__label">Entrada</span>
          <MoneyInput value={entry} onChange={setEntry} aria-invalid={tooMuch} aria-describedby={`${id}-note`} />
        </label>
        <label className="lines__row">
          <span className="lines__label">Taxa ao mês</span>
          <span className="money">
            <input className="input tnum" inputMode="decimal" value={rate} maxLength={5} onChange={(e) => setRate(e.target.value.replace(/[^\d,.]/g, ""))} />
            <span aria-hidden="true">%</span>
          </span>
        </label>
        <p className="lines__row">
          <span className="lines__label">Valor financiado</span>
          <strong>{tooMuch ? "Confira a entrada" : <Roll text={formatMoney(chosen.financed)} />}</strong>
        </p>
        <p id={`${id}-note`} className={`sim__note ${tooMuch ? "error-text" : "hint"}`} role="status">
          {tooMuch ? `A entrada (${formatPrice(entry ?? 0)}) é maior que o valor do carro (${formatPrice(price ?? 0)}).` : covered ? "A entrada cobre o valor todo: não sobra nada para financiar." : "A taxa é um exemplo. Troque pela que o seu banco passou."}
        </p>
      </div>

      <div className="sim__out">
        <table className="ptable tnum">
          <caption className="sr-only">Parcelas por prazo. Escolha uma linha para mandar no WhatsApp.</caption>
          <thead>
            <tr>
              <th scope="col">Prazo</th>
              <th scope="col">Parcela</th>
              <th scope="col">Juros</th>
              <th scope="col" className="ptable__opt">Total com entrada</th>
            </tr>
          </thead>
          <tbody>
            {tooMuch && (
              <tr>
                <td colSpan={4} className="ptable__empty">
                  Diminua a entrada para ver as parcelas.
                </td>
              </tr>
            )}
            {!tooMuch && TERMS.map((t) => {
              const r = run(t);
              return (
                <tr key={t} className={t === months ? "is-on" : undefined}>
                  <th scope="row">
                    <label>
                      <input type="radio" name={`${id}-months`} checked={months === t} onChange={() => setMonths(t)} />
                      {t}x
                    </label>
                  </th>
                  <td className="ptable__pmt">
                    <Roll text={formatMoney(r.installment)} />
                  </td>
                  <td>
                    <Roll text={formatMoney(r.totalInterest)} />
                  </td>
                  <td className="ptable__opt">
                    <Roll text={formatMoney(r.totalCost)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!tooMuch && chosen.financed > 0 && (
          <a className="btn btn--ink sim__send" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
            <IconWhatsApp />{" "}
            <span>
              Mandar {months}x de {formatMoney(chosen.installment)} no WhatsApp
            </span>
          </a>
        )}
        <p className="hint">
          Parcela fixa (tabela Price), sem IOF nem tarifas. Não é proposta de crédito: as condições reais saem da análise. No cartão, a loja parcela em até {BUSINESS.cardInstallments}x.
        </p>
      </div>
    </div>
  );
}
