import { z } from 'zod';
import { ledgerDetails } from '../ledger/inputs';
import { currencySchema, decimalAmountSchema } from '../ledger/values';
import { recordIdSchema } from '../record-id';

const legSchema = z.strictObject({
  accountId: recordIdSchema,
  currency: currencySchema,
  amount: decimalAmountSchema,
});

export const transferCreateSchema = z.strictObject({
  ...ledgerDetails,
  source: legSchema,
  destination: legSchema,
  fee: legSchema.optional(),
});
