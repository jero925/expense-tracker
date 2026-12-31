import { z } from "zod";

const email = z.string({ error: "Ingresá tu correo electrónico." })
  .trim().toLowerCase().max(254, "Usá un correo de hasta 254 caracteres.")
  .pipe(z.email("Ingresá un correo electrónico válido."));

const passphrase = z.string({ error: "Ingresá tu contraseña." }).refine((value) => {
  const length = [...value].length;
  return length >= 15 && length <= 256 && value.trim() !== ""
    && !/[\r\n\0\p{Surrogate}]/u.test(value);
}, "Ingresá la contraseña que configuraste, de 15 a 256 caracteres.");

export const loginInput = z.object({ email, passphrase });
export const accessToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const loginResponse = z.object({
  accessToken,
  tokenType: z.literal("Bearer"),
  expiresAt: z.iso.datetime(),
});

export const profileResponse = z.object({
  id: z.uuidv7(),
  email: z.email(),
});
