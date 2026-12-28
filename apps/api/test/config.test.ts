import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import test from 'node:test';
import { readStartupConfig } from '../src/config';

const portError = 'PORT must be a decimal integer between 1 and 65535.';
const databaseUrlError = 'DATABASE_URL must be a PostgreSQL connection URL with a host and database.';

test('startup config defaults to 3001 when PORT is absent', () => {
  assert.deepEqual(readStartupConfig({}), { port: 3001 });
});

test('startup config parses decimal PORT values, including the valid limits', () => {
  for (const port of [1, 4321, 65535]) {
    assert.deepEqual(readStartupConfig({ PORT: String(port) }), { port });
  }
});

test('startup config rejects invalid PORT values', () => {
  for (const PORT of ['', ' ', 'abc', '0', '-1', '65536', '1.5', '1e3', '0x10']) {
    assert.throws(() => readStartupConfig({ PORT }), { message: portError }, JSON.stringify(PORT));
  }
});

test('the API exits before starting Nest when PORT is invalid', () => {
  const result = spawnSync(process.execPath, [resolve(__dirname, '../src/main.js')], {
    env: { ...process.env, PORT: 'invalid' },
    encoding: 'utf8',
    timeout: 5000,
  });

  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.equal(result.signal, null);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, portError + '\n');
});

test('DATABASE_URL is optional and accepts PostgreSQL URL schemes', () => {
  assert.deepEqual(readStartupConfig({}), { port: 3001 });
  for (const scheme of ['postgres', 'postgresql']) {
    const DATABASE_URL = scheme + '://user:local%40test@localhost:5432/expense_test';
    const config = readStartupConfig({ DATABASE_URL });
    assert.deepEqual(config, { port: 3001, databaseUrl: DATABASE_URL });
  }
});

test('startup rejects invalid DATABASE_URL values without printing connection details', () => {
  const invalidUrls = [
    '',
    'not a URL',
    'https://test-user:test-secret@localhost/expense_test',
    'postgresql://test-user:test-secret@/expense_test',
    'postgresql://test-user:test-secret@localhost:65536/expense_test',
    'postgresql://test-user:test-secret@localhost/',
    'postgresql://test-user:bad%secret@localhost/expense_test',
  ];
  for (const DATABASE_URL of invalidUrls) {
    const result = spawnSync(process.execPath, [resolve(__dirname, '../src/main.js')], {
      env: { ...process.env, PORT: '3001', DATABASE_URL },
      encoding: 'utf8',
      timeout: 5000,
    });

    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.equal(result.signal, null);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, databaseUrlError + '\n');
  }
});
