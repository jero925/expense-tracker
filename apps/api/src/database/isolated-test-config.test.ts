import assert from 'node:assert/strict';
import test from 'node:test';
import { readIsolatedTestConfig } from '../../test/support/isolated-test-config';

const testUrl = 'postgresql://expense_test:local-test-only@postgres-test:5432/expense_test';
const developmentUrl = 'postgresql://expense_dev:local-dev-only@postgres:5432/expense_dev';
const error = { message: 'Set TEST_DATABASE_URL to the disposable expense_test PostgreSQL database.' };

test('test database tools accept only the disposable Compose endpoint without connection options', () => {
  assert.equal(readIsolatedTestConfig({ TEST_DATABASE_URL: testUrl }).databaseUrl, testUrl);
  assert.throws(() => readIsolatedTestConfig({ DATABASE_URL: developmentUrl }), error);
  for (const TEST_DATABASE_URL of [
    testUrl.replace('@postgres-test:', '@postgres:'),
    testUrl.replace(':5432/', ':5433/'),
    testUrl.replace(/expense_test$/, 'expense_dev'),
    `${testUrl}?application_name=integration`,
  ]) {
    assert.throws(() => readIsolatedTestConfig({ TEST_DATABASE_URL }), error);
  }
});
