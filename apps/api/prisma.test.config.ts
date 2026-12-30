import { defineConfig } from 'prisma/config';
import { readIsolatedTestConfig } from './test/support/isolated-test-config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: readIsolatedTestConfig(process.env).databaseUrl },
});
