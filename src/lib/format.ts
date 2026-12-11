const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const brlCents = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num = new Intl.NumberFormat("pt-BR");

export const formatPrice = (v: number) => brl.format(v);
export const formatMoney = (v: number) => brlCents.format(v);
export const formatKm = (v: number | null) => (v == null ? "Consultar" : `${num.format(v)} km`);
export const formatNumber = (v: number) => num.format(v);
