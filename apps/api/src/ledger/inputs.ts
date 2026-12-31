import { z } from 'zod';
import { CategoryKind } from '../generated/prisma/enums';
import { businessDateSchema, currencySchema, decimalAmountSchema } from './values';
import { recordIdSchema } from '../record-id';

const cleanText = z.string().trim().min(1).refine((text) => !text.includes('\0'));
export const ledgerDetails = {
  businessDate: businessDateSchema,
  memo: cleanText.max(500).optional(),
  paymentMethod: cleanText.max(64).optional(),
};

const transactionFields = {
  ...ledgerDetails,
  accountId: recordIdSchema,
  currency: currencySchema.default('ARS'),
  amount: decimalAmountSchema,
};

const splitSchema = z.array(z.strictObject({ categoryId: recordIdSchema, amount: decimalAmountSchema }))
  .min(1).max(100).refine((allocations) => new Set(allocations.map(({ categoryId }) => categoryId)).size === allocations.length);

export const transactionCreateSchema = z.union([
  z.strictObject({ ...transactionFields, kind: z.enum(CategoryKind), categoryId: recordIdSchema }),
  z.strictObject({ ...transactionFields, kind: z.enum(CategoryKind), allocations: splitSchema }),
]);

export const requestKeySchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/);
