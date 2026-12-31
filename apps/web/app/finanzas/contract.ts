import { z } from "zod";

export const currencies = ["ARS", "USD", "BTC"] as const;
const currency = z.enum(currencies);
export type Currency = z.infer<typeof currency>;
export const accountKinds = { bank: "Banco", cash: "Efectivo", wallet: "Billetera", other: "Otra" };
export const movementKinds = { income: "Ingreso", expense: "Gasto" };
const kind = z.enum(["income", "expense"]);
export const recordId = z.string().regex(/^[1-9][0-9]{0,18}$/).refine(value => BigInt(value) <= BigInt("9223372036854775807"));

const decimal = z.string().regex(/^-?[0-9]+(?:\.[0-9]{1,8})?$/);
const inputAmount = z.string().trim().max(29).regex(/^-?[0-9]+(?:[.,][0-9]+)?$/)
  .transform(value => value.replace(",", "."));
const date = z.iso.date().refine(value => !value.startsWith("0000"));
const text = (max: number) => z.string().trim().min(1).max(max).refine(value => !value.includes("\0"));

function precision(code: Currency) {
  return code === "BTC" ? 8 : 2;
}

export function minorUnits(amount: string, code: Currency) {
  const [whole, fraction = ""] = amount.replace(/^-/, "").split(".");
  const magnitude = BigInt(whole + fraction.padEnd(precision(code), "0"));
  return amount.startsWith("-") ? -magnitude : magnitude;
}

export function formatBalance(value: bigint, code: Currency) {
  const digits = precision(code);
  const abs = (value < BigInt(0) ? -value : value).toString().padStart(digits + 1, "0");
  const whole = new Intl.NumberFormat("es-AR").format(BigInt(abs.slice(0, -digits)));
  const fraction = abs.slice(-digits).replace(/0+$/, "");
  const amount = fraction ? `${whole},${fraction}` : whole;
  const sign = value < BigInt(0) ? "−" : "";
  return code === "BTC" ? `${sign}${amount} BTC` : `${sign}${code === "USD" ? "US$" : "$"}${amount}`;
}

function validAmount(amount: string, code: Currency, positive = false) {
  if (!decimal.safeParse(amount).success || (amount.split(".")[1]?.length ?? 0) > precision(code)) return false;
  const units = minorUnits(amount, code);
  return units >= (positive ? BigInt(1) : BigInt("-9223372036854775808"))
    && units <= BigInt("9223372036854775807");
}

const balance = z.object({ currency, amount: decimal }).refine(({ currency, amount }) =>
  (amount.split(".")[1]?.length ?? 0) <= precision(currency));
const accountKind = z.enum(["bank", "cash", "wallet", "other"]);
export const accountResponse = z.object({
  id: recordId, name: z.string(), kind: accountKind.nullable(), balances: z.array(balance),
});
export type Account = z.infer<typeof accountResponse>;
export const accountsResponse = z.array(accountResponse);

export const accountInput = z.object({
  name: text(120), kind: accountKind, openingDate: date.optional(),
  openingBalances: z.array(z.object({ currency, amount: inputAmount })).max(3)
    .refine(rows => new Set(rows.map(row => row.currency)).size === rows.length)
    .refine(rows => rows.every(row => validAmount(row.amount, row.currency))),
});

export const categoryFields = z.object({ name: text(120), icon: text(64), parentId: recordId.nullable() });
export const categoryInput = categoryFields.extend({ kind });
export const categoryResponse = z.object({
  id: recordId, name: z.string(), icon: z.string(), parentId: recordId.nullable(), kind,
  deletedAt: z.iso.datetime().nullable().optional(),
});
export type Category = z.infer<typeof categoryResponse>;
export const categoriesResponse = z.array(categoryResponse);

const allocation = z.object({ categoryId: recordId, amount: inputAmount });
export const transactionInput = z.object({
  kind, accountId: recordId, currency, amount: inputAmount, businessDate: date,
  memo: text(500).optional(), paymentMethod: text(64).optional(),
  allocations: z.array(allocation).min(1).max(100),
}).superRefine((entry, ctx) => {
  const { amount, currency, allocations, kind } = entry;
  const totalValid = validAmount(amount, currency, true);
  if (!totalValid) {
    ctx.addIssue({ code: "custom", path: ["amount"], message: "Ingresá un importe positivo con los decimales de la moneda." });
  }
  if ((kind === "income" && allocations.length !== 1)
    || new Set(allocations.map(row => row.categoryId)).size !== allocations.length) {
    ctx.addIssue({ code: "custom", path: ["allocations"], message: "Elegí categorías distintas y usá una sola para un ingreso." });
    return;
  }
  if (!allocations.every(row => validAmount(row.amount, currency, true))
    || (totalValid && allocations.reduce((sum, row) => sum + minorUnits(row.amount, currency), BigInt(0)) !== minorUnits(amount, currency))) {
    ctx.addIssue({ code: "custom", path: ["allocations"], message: "Los importes de las categorías deben sumar el total del movimiento." });
  }
});

export const transactionResponse = z.object({
  id: recordId, kind: z.enum(["income", "expense", "opening_balance"]), accountId: recordId,
  ...balance.shape, businessDate: date, memo: z.string().nullable(), paymentMethod: z.string().nullable(),
  allocations: z.array(z.object({ categoryId: recordId, amount: decimal })),
}).refine(entry => [entry.amount, ...entry.allocations.map(row => row.amount)]
  .every(amount => (amount.split(".")[1]?.length ?? 0) <= precision(entry.currency)));
