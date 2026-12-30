import { z } from 'zod';
import { AccountKind } from '../generated/prisma/enums';
import { businessDateSchema, currencySchema, decimalAmountSchema } from '../ledger/values';

const openingBalanceSchema = z.strictObject({
  currency: currencySchema,
  amount: decimalAmountSchema,
});
export const createAccountSchema = z.strictObject({
  name: z.string().trim().min(1).max(120).refine((name) => !name.includes('\0')),
  kind: z.enum(AccountKind).optional(),
  openingDate: businessDateSchema.optional(),
  openingBalances: z.array(openingBalanceSchema).min(1).max(3)
    .refine((balances) => new Set(balances.map(({ currency }) => currency)).size === balances.length)
    .default([{ currency: 'ARS', amount: '0' }]),
});
