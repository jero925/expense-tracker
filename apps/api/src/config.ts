import { z } from 'zod';

const portSchema = z
  .string()
  .regex(/^[0-9]+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(65535))
  .default(3001);

const databaseUrlSchema = z
  .url({ protocol: /^postgres(?:ql)?$/ })
  .refine((value) => {
    if (!/^postgres(?:ql)?:\/\//i.test(value) || /\s/.test(value)) {
      return false;
    }
    try {
      decodeURI(value);
      const url = new URL(value);
      return Boolean(url.hostname) && !url.hostname.includes('%')
        && url.port !== '0' && url.pathname.length > 1 && !url.hash
        && !url.searchParams.has('host') && !url.searchParams.has('port');
    } catch {
      return false;
    }
  })
  .optional();

export interface StartupConfig {
  port: number;
  databaseUrl?: string;
}

export function readStartupConfig(env: NodeJS.ProcessEnv): StartupConfig {
  const port = portSchema.safeParse(env.PORT);
  if (!port.success) {
    throw new Error('PORT must be a decimal integer between 1 and 65535.');
  }
  const databaseUrl = databaseUrlSchema.safeParse(env.DATABASE_URL);
  if (!databaseUrl.success) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL with a host and database.');
  }
  return databaseUrl.data === undefined
    ? { port: port.data }
    : { port: port.data, databaseUrl: databaseUrl.data };
}
