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
