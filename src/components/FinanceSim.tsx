import { useId, useState } from "react";
import { simulate } from "../lib/finance";
import { formatMoney, formatPrice } from "../lib/format";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { IconWhatsApp } from "./Icons";

const TERMS = [12, 24, 36, 48, 60];
// Example rate from the previous site; the visitor can change it. Real rates depend on credit approval.
const DEFAULT_RATE = 1.99;

/** Financing laid out as a printed table: inputs on ruled lines, one row per term. */
export function FinanceSim({ price: initialPrice, carName }: { price?: number; carName?: string }) {
  const id = useId();
  const [price, setPrice] = useState(initialPrice ?? 50000);
  const [entry, setEntry] = useState(Math.round((initialPrice ?? 50000) * 0.3));
  const [months, setMonths] = useState(48);
  const [rate, setRate] = useState(DEFAULT_RATE);
  const fixedPrice = initialPrice != null;
  const chosen = simulate(price, entry, rate, months);

  const message = `Olá! Fiz uma simulação no site${carName ? ` para o ${carName}` : ""}: valor ${formatPrice(price)}, entrada ${formatPrice(chosen.entry)}, ${months}x de ${formatMoney(chosen.installment)}. Pode me passar as condições reais?`;

  return (
    <div className="sim">
      <div className="rows rows--form">
        <label className="rows__row">
          <span className="rows__label">Valor do carro</span>
          {fixedPrice ? (
            <span className="rows__value">{formatPrice(price)}</span>
          ) : (
            <span className="rows__value rows__input">
              <span aria-hidden="true">R$</span>
              <input className="input" type="number" inputMode="numeric" min={0} step={500} value={price} onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))} />
            </span>
          )}
        </label>
        <label className="rows__row">
          <span className="rows__label">Entrada</span>
          <span className="rows__value rows__input">
            <span aria-hidden="true">R$</span>
            <input className="input" type="number" inputMode="numeric" min={0} max={price} step={500} value={entry} onChange={(e) => setEntry(Math.max(0, Number(e.target.value) || 0))} />
          </span>
        </label>
        <label className="rows__row">
          <span className="rows__label">Taxa ao mês</span>
          <span className="rows__value rows__input">
            <input className="input" type="number" inputMode="decimal" min={0} max={10} step={0.01} value={rate} onChange={(e) => setRate(Math.min(10, Math.max(0, Number(e.target.value) || 0)))} />
            <span aria-hidden="true">%</span>
          </span>
        </label>
        <div className="rows__row">
          <span className="rows__label">Valor financiado</span>
          <span className="rows__value">{formatMoney(chosen.financed)}</span>
        </div>
      </div>

      <table className="price-table">
        <caption className="sr-only">Parcelas por prazo. Escolha uma linha para enviar pelo WhatsApp.</caption>
        <thead>
          <tr>
            <th scope="col">Prazo</th>
            <th scope="col">Parcela</th>
            <th scope="col" className="price-table__opt">Juros no período</th>
            <th scope="col">Total com entrada</th>
          </tr>
        </thead>
        <tbody aria-live="polite">
          {TERMS.map((t) => {
            const r = simulate(price, entry, rate, t);
            return (
              <tr key={t} className={t === months ? "is-on" : undefined}>
                <th scope="row">
                  <label>
                    <input type="radio" name={`${id}-months`} checked={months === t} onChange={() => setMonths(t)} /> {t}x
                  </label>
                </th>
                <td className="price-table__pmt">{formatMoney(r.installment)}</td>
                <td className="price-table__opt">{formatMoney(r.totalInterest)}</td>
                <td>{formatMoney(r.totalCost)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <p className="hint">
        Tabela Price ilustrativa, sem IOF e tarifas. A taxa real depende da análise de crédito. No cartão, a loja parcela em até {BUSINESS.cardInstallments}x.
      </p>
      <a className="btn btn--signal" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
        <IconWhatsApp /> Enviar {months}x de {formatMoney(chosen.installment)} no WhatsApp
      </a>
    </div>
  );
}
