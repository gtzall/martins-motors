import { useId, useState } from "react";
import { simulate } from "../lib/finance";
import { formatMoney, formatPrice } from "../lib/format";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { IconWhatsApp } from "./Icons";

const TERMS = [12, 24, 36, 48, 60];
// Example rate from the previous site; the visitor can change it. Real rates depend on credit approval.
const DEFAULT_RATE = 1.99;

export function FinanceSim({ price: initialPrice, carName }: { price?: number; carName?: string }) {
  const id = useId();
  const [price, setPrice] = useState(initialPrice ?? 50000);
  const [entry, setEntry] = useState(Math.round((initialPrice ?? 50000) * 0.3));
  const [months, setMonths] = useState(48);
  const [rate, setRate] = useState(DEFAULT_RATE);
  const r = simulate(price, entry, rate, months);
  const fixedPrice = initialPrice != null;

  const message = `Olá! Fiz uma simulação no site${carName ? ` para o ${carName}` : ""}: valor ${formatPrice(price)}, entrada ${formatPrice(r.entry)}, ${months}x de ${formatMoney(r.installment)}. Pode me passar as condições reais?`;

  return (
    <div className="sim">
      <div className="sim__grid">
        {!fixedPrice && (
          <label className="field">
            <span>Valor do carro (R$)</span>
            <input className="input tnum" type="number" inputMode="numeric" min={0} step={500} value={price} onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))} />
          </label>
        )}
        <label className="field">
          <span>Entrada (R$)</span>
          <input className="input tnum" type="number" inputMode="numeric" min={0} max={price} step={500} value={entry} onChange={(e) => setEntry(Math.max(0, Number(e.target.value) || 0))} />
        </label>
        <label className="field">
          <span>Taxa ao mês (%)</span>
          <input className="input tnum" type="number" inputMode="decimal" min={0} max={10} step={0.01} value={rate} onChange={(e) => setRate(Math.min(10, Math.max(0, Number(e.target.value) || 0)))} />
        </label>
      </div>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label" id={`${id}-terms`}>
          Prazo
        </legend>
        <div className="terms chips">
          {TERMS.map((t) => (
            <label key={t} className="chip">
              <input type="radio" name={`${id}-months`} checked={months === t} onChange={() => setMonths(t)} />
              <span className="tnum">{t}x</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sim__result" aria-live="polite">
        <span className="label">Parcela estimada</span>
        <p className="sim__big tnum">
          {months}x {formatMoney(r.installment)}
        </p>
        <dl className="sim__rows tnum">
          <dt>Valor financiado</dt>
          <dd>{formatMoney(r.financed)}</dd>
          <dt>Juros no período</dt>
          <dd>{formatMoney(r.totalInterest)}</dd>
          <dt>Custo total com entrada</dt>
          <dd>{formatMoney(r.totalCost)}</dd>
        </dl>
      </div>
      <p className="hint">
        Simulação ilustrativa pela tabela Price, sem IOF e tarifas. A taxa real depende da análise de crédito. No cartão, a loja parcela em até{" "}
        {BUSINESS.cardInstallments}x.
      </p>
      <a className="btn btn--signal" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
        <IconWhatsApp /> Enviar simulação no WhatsApp
      </a>
    </div>
  );
}
