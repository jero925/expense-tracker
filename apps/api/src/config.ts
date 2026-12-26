import { z } from 'zod';

const portSchema = z
  .string()
  .regex(/^[0-9]+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(65535))
  .default(3001);

export function readStartupConfig(env: NodeJS.ProcessEnv): { port: number } {
  const port = portSchema.safeParse(env.PORT);
  if (!port.success) {
    throw new Error('PORT must be a decimal integer between 1 and 65535.');
  }
  return { port: port.data };
}
