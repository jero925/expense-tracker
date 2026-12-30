import { readStartupConfig, type StartupConfig } from '../../src/config';

export function readIsolatedTestConfig(env: NodeJS.ProcessEnv): StartupConfig & { databaseUrl: string } {
  const error = new Error('Set TEST_DATABASE_URL to the disposable expense_test PostgreSQL database.');
  let config: StartupConfig;
  try {
    config = readStartupConfig({ DATABASE_URL: env.TEST_DATABASE_URL });
  } catch {
    throw error;
  }
  if (!config.databaseUrl) {
    throw error;
  }
  const url = new URL(config.databaseUrl);
  if (url.hostname !== 'postgres-test' || url.port !== '5432' || url.pathname !== '/expense_test' || url.search) {
    throw error;
  }
  return { ...config, databaseUrl: config.databaseUrl };
}
