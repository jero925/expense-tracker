import { z } from 'zod';

export const recordIdSchema = z.string().regex(/^[1-9][0-9]{0,18}$/)
  .transform((value) => BigInt(value)).refine((value) => value <= 2n ** 63n - 1n);
