import assert from 'node:assert/strict';
import test from 'node:test';
import { createAccountSchema } from './account-input';
import { formatMinorUnits, toMinorUnits } from '../ledger/values';
import { recordIdSchema } from '../record-id';

test('opening balances preserve signed decimal strings and reject precision and bigint overflow', () => {
  assert.equal(toMinorUnits('-92233720368547758.08', 2), -(2n ** 63n));
  assert.equal(toMinorUnits('92233720368547758.07', 2), 2n ** 63n - 1n);
  assert.equal(toMinorUnits('92233720368547758.08', 2), undefined);
  assert.equal(toMinorUnits('0.001', 2), undefined);
  assert.equal(toMinorUnits('0.00000001', 8), 1n);
  assert.equal(formatMinorUnits(-1n, 8), '-0.00000001');
  assert.equal(formatMinorUnits(120n, 2), '1.20');
  assert.equal(recordIdSchema.safeParse('9223372036854775808').success, false);
});

test('account input defaults to ARS and rejects ambiguous or invalid openings', () => {
  assert.deepEqual(createAccountSchema.parse({ name: ' Wallet ' }).openingBalances, [{ currency: 'ARS', amount: '0' }]);
  assert.equal(createAccountSchema.safeParse({ name: 'Cash', openingDate: '2026-02-30' }).success, false);
  assert.equal(createAccountSchema.safeParse({ name: 'Cash', openingBalances: [{ currency: 'ARS', amount: 1 }] }).success, false);
  const opening = { currency: 'ARS', amount: '1' };
  assert.equal(createAccountSchema.safeParse({ name: 'Cash', openingBalances: [opening, opening] }).success, false);
});
