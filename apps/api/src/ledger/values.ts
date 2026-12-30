import { z } from 'zod';

const minBigint = -(2n ** 63n);
const maxBigint = 2n ** 63n - 1n;

export const currencySchema = z.enum(['ARS', 'USD', 'BTC']);
export const decimalAmountSchema = z.string().max(29).regex(/^-?[0-9]+(?:\.[0-9]+)?$/);
export const businessDateSchema = z.iso.date().refine((date) => !date.startsWith('0000'));

export function toMinorUnits(amount: string, precision: number): bigint | undefined {
  const negative = amount.startsWith('-');
  const [whole, fraction = ''] = (negative ? amount.slice(1) : amount).split('.');
  if (fraction.length > precision) return;
  const magnitude = BigInt(whole + fraction.padEnd(precision, '0'));
  const result = negative ? -magnitude : magnitude;
  if (result >= minBigint && result <= maxBigint) return result;
}

export function formatMinorUnits(amount: bigint, precision: number): string {
  const sign = amount < 0n ? '-' : '';
  const digits = (amount < 0n ? -amount : amount).toString().padStart(precision + 1, '0');
  if (precision === 0) return sign + digits;
  return `${sign}${digits.slice(0, -precision)}.${digits.slice(-precision)}`;
}
