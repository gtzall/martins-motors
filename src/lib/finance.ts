export const TERMS = [12, 24, 36, 48, 60];
export const DEFAULT_MONTHS = 48;
export const DEFAULT_ENTRY = 0.3;
// Example rate from the previous site; the visitor can change it. Real rates depend on credit approval.
export const DEFAULT_RATE = "1,99";

export const parseRate = (text: string) => {
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 10) : 0;
};

/** Fixed installment (Price table): PMT = P * i / (1 - (1 + i)^-n). Zero rate splits evenly. */
export function installment(principal: number, monthlyRatePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const i = monthlyRatePct / 100;
  if (i === 0) return principal / months;
  return (principal * i) / (1 - Math.pow(1 + i, -months));
}

export function simulate(price: number, downPayment: number, monthlyRatePct: number, months: number) {
  const entry = Math.min(Math.max(downPayment, 0), price);
  const financed = price - entry;
  const pmt = installment(financed, monthlyRatePct, months);
  const totalPaid = pmt * months;
  return { entry, financed, installment: pmt, totalPaid, totalInterest: totalPaid - financed, totalCost: totalPaid + entry };
}
