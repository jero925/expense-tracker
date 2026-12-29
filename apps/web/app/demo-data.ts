
type Currency = "ARS" | "USD" | "BTC";

const currencyFormat = {
  ARS: { label: "$", digits: 2 },
  USD: { label: "US$", digits: 2 },
  BTC: { label: "BTC", digits: 8 },
} satisfies Record<Currency, { label: string; digits: number }>;

export function formatAmount(amount: number, currency: Currency, signed = false) {
  const { label, digits } = currencyFormat[currency];
  const value = new Intl.NumberFormat("es-AR", {
    maximumFractionDigits: digits,
  }).format(Math.abs(amount) / 10 ** digits);
  const sign = amount < 0 ? "−" : signed && amount > 0 ? "+" : "";

  return currency === "BTC" ? `${sign}${value} ${label}` : `${sign}${label}${value}`;
}

export const demo = {
  period: { label: "Mayo de 2026", date: "2026-05" },
  balances: [
    { currency: "ARS", amount: 128460000 },
    { currency: "USD", amount: 125000 },
    { currency: "BTC", amount: 1800000 },
  ],
  income: 154000000,
  categories: [
    { name: "Vivienda", amount: 52000000 },
    { name: "Supermercado", amount: 24640000 },
    { name: "Transporte", amount: 14900000 },
    { name: "Salidas", amount: 7800000 },
    { name: "Otros gastos", amount: 5150000 },
  ],
  movements: [
    { date: "2026-05-28", label: "28 may", name: "Supermercado", detail: "Alimentos", amount: -4825000 },
    { date: "2026-05-26", label: "26 may", name: "Sueldo", detail: "Ingresos", amount: 154000000 },
    { date: "2026-05-24", label: "24 may", name: "SUBE", detail: "Transporte", amount: -1500000 },
    { date: "2026-05-22", label: "22 may", name: "Cena", detail: "Salidas", amount: -2850000 },
  ],
} as const;
