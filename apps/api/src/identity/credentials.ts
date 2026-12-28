import { z } from 'zod';

export const minPassphraseLength = 15;
export const maxPassphraseLength = 256;
export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const passphraseSchema = z.string().refine((value) => {
  const length = [...value].length;
  return length >= minPassphraseLength && length <= maxPassphraseLength && value.trim() !== ''
    && !/[\r\n\0\p{Surrogate}]/u.test(value);
});
export const loginSchema = z.strictObject({ email: emailSchema, passphrase: passphraseSchema });
