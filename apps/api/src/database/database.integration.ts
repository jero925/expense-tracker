import 'reflect-metadata';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import test from 'node:test';
import request from 'supertest';
import { AppModule } from '../app.module';
import { createDatabaseClient } from '../database';
import { readIsolatedTestConfig } from '../../test/support/isolated-test-config';

test('PostgreSQL serves the migrated currency rows and makes the API ready', { timeout: 15000 }, async (t) => {
  const config = readIsolatedTestConfig(process.env);
  const client = createDatabaseClient(config.databaseUrl);
  t.after(() => client.$disconnect());

  const currencies = await client.currency.findMany({ orderBy: { code: 'asc' } }).catch(() => {
    assert.fail('Could not read currencies from the migrated expense_test database.');
  });
  assert.deepEqual(currencies, [
    { code: 'ARS', minorUnitPrecision: 2 },
    { code: 'BTC', minorUnitPrecision: 8 },
    { code: 'USD', minorUnitPrecision: 2 },
  ]);

  const module = await Test.createTestingModule({ imports: [AppModule.register(config)] }).compile();
  const app = module.createNestApplication({ logger: false });
  t.after(() => app.close());
  await app.init();

  await request(app.getHttpServer())
    .get('/ready')
    .expect('Content-Type', /json/)
    .expect(200, { status: 'ready' });
});
