import type { InputHTMLAttributes } from "react";
import { formatNumber } from "../lib/format";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "prefix"> & {
  value: number | null;
  onChange: (v: number | null) => void;
  prefix?: string;
  suffix?: string;
  maxDigits?: number;
};

/** Whole number typed the Brazilian way: 50000 reads 50.000 while typing. Empty is null. */
export function MoneyInput({ value, onChange, prefix = "R$", suffix, maxDigits = 8, ...rest }: Props) {
  return (
    <span className="money">
      {prefix && <span aria-hidden="true">{prefix}</span>}
      <input
        {...rest}
        className="input tnum"
        inputMode="numeric"
        autoComplete="off"
        value={value == null ? "" : formatNumber(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, maxDigits);
          onChange(digits === "" ? null : Number(digits));
        }}
      />
      {suffix && <span aria-hidden="true">{suffix}</span>}
    </span>
  );
}
