import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassphrase, verifyPassphrase } from './passphrase';

const fixture = 'synthetic test passphrase';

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
