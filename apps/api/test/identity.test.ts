import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import { UserAlreadyExists } from '../src/identity/identity.service';
import { hashPassphrase, verifyPassphrase } from '../src/identity/passphrase';
import { runProvisionCommand } from '../src/identity/provision-command';

const fixture = 'synthetic test passphrase';
const email = 'operator@example.test';
const help = 'Usage: provision:user EMAIL\nRead one 15–256 character passphrase from private, non-interactive stdin.\n';
const invalidEmail = 'Provide a valid email address.\n';
const invalidPassphrase = 'Provide one 15–256 character passphrase on stdin.\n';

function invoke(args: string[], input?: string, databaseUrl?: string) {
  const result = spawnSync(process.execPath, [resolve(__dirname, '../src/identity/provision-user.js'), ...args], {
    env: { ...process.env, DATABASE_URL: databaseUrl ?? 'bad-test-url' },
    encoding: 'utf8', input, timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

test('provisioning help and malformed arguments do not read credentials or require database config', () => {
  assert.deepEqual(invoke(['--help']), { status: 0, stdout: help, stderr: '' });
  for (const args of [[], [email, 'unexpected-argument']]) {
    assert.deepEqual(invoke(args), { status: 1, stdout: '', stderr: help });
  }
  assert.deepEqual(invoke(['not-an-email']), { status: 1, stdout: '', stderr: invalidEmail });
});

test('provisioning tests input before opening the database, without leaking credentials or configuration', () => {
  for (const input of ['', 'x'.repeat(14), 'x'.repeat(257), ' '.repeat(15), `${fixture}\nsecond line`, `${fixture}\0`]) {
    assert.deepEqual(invoke([email], input), { status: 1, stdout: '', stderr: invalidPassphrase });
  }
  assert.deepEqual(invoke([email], fixture), {
    status: 1, stdout: '', stderr: 'Provisioning failed. Check DATABASE_URL and apply the migrations first.\n',
  });
});

test('provisioning forwards canonical email and the untrimmed passphrase; rejects invalid input before any write', async () => {
  const writes: Array<{ email: string; passphrase: string }> = [];
  let stdout = '';
  let stderr = '';
  const run = (args: string[], input: string | Buffer) => runProvisionCommand(args, {
    stdin: Readable.from([Buffer.from(input)]),
    stdout: (line: string) => { stdout += line; },
    stderr: (line: string) => { stderr += line; },
  }, async (credentials: { email: string; passphrase: string }) => { writes.push(credentials); });

  const invalidUtf8 = Buffer.from([0xff]);
  assert.equal(await run(['invalid'], fixture), 1);
  assert.equal(await run([email], invalidUtf8), 1);
  assert.equal(writes.length, 0);
  assert.equal(stdout, '');
  assert.equal(stderr, invalidEmail + invalidPassphrase);

  stderr = '';
  const passphrase = '  ' + fixture + '  ';
  assert.equal(await run(['  Operator@EXAMPLE.Test '], passphrase + '\r\n'), 0);
  assert.equal(await run([email], 'x'.repeat(15) + '\n'), 0);
  assert.equal(await run([email], '😀'.repeat(256) + '\r\n'), 0);
  assert.equal(writes.length, 3);
  assert(writes.every((entry) => entry.email === email));
  assert(writes[0].passphrase === passphrase && writes[1].passphrase.length === 15 && writes[2].passphrase.length === 512);
  assert.equal(stdout, 'User provisioned.\n'.repeat(3));
  assert.equal(stderr, '');
});

test('provisioning refuses an echoing terminal and reports duplicates without exposing error details', async () => {
  let writes = 0;
  let stdout = '';
  let stderr = '';
  const stdin = () => Readable.from([Buffer.from(fixture)]);
  const io = {
    stdout: (line: string) => { stdout += line; },
    stderr: (line: string) => { stderr += line; },
  };
  const duplicate = async () => {
    writes++;
    throw new UserAlreadyExists('synthetic backend error');
  };

  assert.equal(await runProvisionCommand([email], { ...io, stdin: Object.assign(stdin(), { isTTY: true }) },
    duplicate), 1);
  assert.equal(writes, 0);
  assert.equal(stdout, '');
  assert.equal(stderr, invalidPassphrase);

  stderr = '';
  assert.equal(await runProvisionCommand([email], { ...io, stdin: stdin() }, duplicate), 1);
  assert.equal(writes, 1);
  assert.equal(stdout, '');
  assert.equal(stderr, 'A user with that email already exists.\n');
});

test('scrypt encoding uses independent salts and verifies only the unmodified passphrase', async () => {
  const first: string = await hashPassphrase(fixture);
  const second: string = await hashPassphrase(fixture);
  const encodedFormat = /^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{64}$/;
  assert(encodedFormat.test(first) && encodedFormat.test(second));
  assert(first.split('$')[4] !== second.split('$')[4]);
  assert(!first.includes(fixture) && !second.includes(fixture));
  assert.equal(await verifyPassphrase(fixture, first), true);
  assert.equal(await verifyPassphrase(fixture + '!', first), false);
  for (const invalid of ['', first.slice(0, -1), first + '\n', first.replace('$131072$', '$1$')]) {
    assert.equal(await verifyPassphrase(fixture, invalid), false);
  }
});
