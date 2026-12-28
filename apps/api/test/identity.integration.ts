import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import test from 'node:test';
import { createDatabaseClient } from '../src/database';
import { verifyPassphrase } from '../src/identity/passphrase';
import { readIsolatedTestConfig } from './isolated-test-config';

test('operator provisioning writes one UUIDv7 user and never overwrites its credential', { timeout: 20000 }, async (t) => {
  const { databaseUrl } = readIsolatedTestConfig(process.env);
  const client = createDatabaseClient(databaseUrl);
  t.after(() => client.$disconnect());
  const email = `identity-${randomUUID()}@example.test`;
  const passphrase = 'synthetic initial passphrase';
  const replacement = 'synthetic replacement passphrase';
  const where = { email };

  function provision(address: string, input: string) {
    const result = spawnSync(process.execPath, [resolve(__dirname, '../src/identity/provision-user.js'), address], {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8', input, timeout: 6000,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  }

  function readUser() {
    return client.user.findMany({ where, include: { localCredential: true } }).catch(() => {
      assert.fail('Could not read identity from the migrated expense_test database.');
    });
  }

  assert.deepEqual(provision(email, 'too short'), {
    status: 1, stdout: '', stderr: 'Provide one 15–256 character passphrase on stdin.\n',
  });
  assert.equal((await readUser()).length, 0);
  assert.deepEqual(provision(`  ${email.toUpperCase()} `, passphrase + '\n'), {
    status: 0, stdout: 'User provisioned.\n', stderr: '',
  });
  const [initial, ...unexpectedInitial] = await readUser();
  assert.equal(unexpectedInitial.length, 0);
  assert(initial?.localCredential);
  assert.match(initial.id, /^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.equal(initial.email, email);
  const stored = initial.localCredential.passphraseHash;
  assert.deepEqual(Object.keys(initial.localCredential).sort(), ['passphraseHash', 'userId']);
  assert(!stored.includes(passphrase));
  assert.equal(await verifyPassphrase(passphrase, stored), true);

  assert.deepEqual(provision(email, replacement), {
    status: 1, stdout: '', stderr: 'A user with that email already exists.\n',
  });
  const [current, ...unexpectedCurrent] = await readUser();
  assert.equal(unexpectedCurrent.length, 0);
  assert(current?.localCredential && current.id === initial.id);
  assert(current.localCredential.passphraseHash === stored);
  assert.equal(await verifyPassphrase(replacement, current.localCredential.passphraseHash), false);
});
