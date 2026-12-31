import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { readIsolatedTestConfig } from '../../test/support/isolated-test-config';
import { AppModule } from '../app.module';
import { createDatabaseClient } from '../database';

test('transfers record exact private balance changes and replay the original result', { timeout: 15000 }, async (t) => {
  const config = readIsolatedTestConfig(process.env);
  const client = createDatabaseClient(config.databaseUrl);
  const users: string[] = [];
  t.after(async () => {
    try {
      const userId = { in: users };
      await client.$transaction([
        client.posting.deleteMany({ where: { revision: { transaction: { userId } } } }),
        client.transactionRevision.deleteMany({ where: { transaction: { userId } } }),
        client.ledgerTransaction.deleteMany({ where: { userId } }),
        client.accountCurrency.deleteMany({ where: { account: { userId } } }),
        client.account.deleteMany({ where: { userId } }),
        client.user.deleteMany({ where: { id: userId } }),
      ]);
    } finally {
      await client.$disconnect();
    }
  });

  async function createSession() {
    const user = await client.user.create({ data: { email: `transfer-${randomUUID()}@example.test` } });
    users.push(user.id);
    const token = randomBytes(32).toString('base64url');
    await client.authSession.create({ data: {
      userId: user.id, tokenDigest: createHash('sha256').update(token).digest('hex'),
      createdAt: new Date(), expiresAt: new Date(Date.now() + 60000),
    } });
    return `Bearer ${token}`;
  }

  const owner = await createSession();
  const visitor = await createSession();
  const module = await Test.createTestingModule({ imports: [AppModule.register(config)] }).compile();
  const app = module.createNestApplication({ logger: false });
  t.after(() => app.close());
  await app.init();
  const http = request(app.getHttpServer());
  async function createAccount(name: string, amount: string, authorization = owner) {
    const { body } = await http.post('/accounts').set('Authorization', authorization)
      .send({ name, openingBalances: [{ currency: 'ARS', amount }] }).expect(201);
    return body.id as string;
  }
  async function balances(id: string) {
    const { body } = await http.get(`/accounts/${id}`).set('Authorization', owner).expect(200);
    return body.balances;
  }
  const post = (key: string, authorization = owner) => http.post('/transfers')
    .set('Authorization', authorization).set('Idempotency-Key', key);

  const wallet = await createAccount('Wallet', '1250.00');
  const savings = await createAccount('Savings', '0.00');
  const foreign = await createAccount('Foreign', '0.00', visitor);
  const exchange = {
    source: { accountId: wallet, currency: 'ARS', amount: '1000.00' },
    destination: { accountId: wallet, currency: 'USD', amount: '1.00' },
    fee: { accountId: savings, currency: 'BTC', amount: '0.00000001' },
    businessDate: '2026-12-28',
    memo: 'Exchange',
  };
  await http.post('/transfers').send(exchange).expect(401);
  await http.post('/transfers').set('Authorization', owner).send(exchange).expect(400);
  await post('missing-leg').send({ ...exchange, destination: undefined }).expect(400);
  await post('same-bucket').send({ ...exchange, destination: exchange.source }).expect(400);
  await post('mismatched-ars').send({ ...exchange, destination: { ...exchange.destination, accountId: savings, currency: 'ARS' } }).expect(400);
  await post('foreign-source').send({ ...exchange, source: { ...exchange.source, accountId: foreign } }).expect(404);
  await post('foreign-destination').send({ ...exchange, destination: { ...exchange.destination, accountId: foreign } }).expect(404);
  await post('foreign-fee').send({ ...exchange, fee: { ...exchange.fee, accountId: foreign } }).expect(404);
  await post('too-precise').send({ ...exchange, fee: { ...exchange.fee, amount: '0.000000001' } }).expect(400);
  await post('zero').send({ ...exchange, destination: { ...exchange.destination, amount: '0.00' } }).expect(400);
  assert.deepEqual(await balances(wallet), [{ currency: 'ARS', amount: '1250.00' }]);
  assert.deepEqual(await balances(savings), [{ currency: 'ARS', amount: '0.00' }]);
  assert.equal(await client.ledgerTransaction.count({ where: { userId: users[0], requestKey: { not: null } } }), 0);

  const [first, replay] = await Promise.all([
    post('exchange').send(exchange).expect(201),
    post('exchange').send({ ...exchange, source: { ...exchange.source, amount: '01000.0' } }).expect(201),
  ]);
  assert.deepEqual(first.body, { ...exchange, id: first.body.id, kind: 'transfer', paymentMethod: null });
  assert.deepEqual(replay.body, first.body);
  await post('exchange').send({ ...exchange, fee: undefined }).expect(409);
  await http.get(`/transfers/${first.body.id}`).set('Authorization', owner).expect(200, first.body);
  await http.get(`/transfers/${first.body.id}`).set('Authorization', visitor).expect(404);
  await http.get(`/transactions/${first.body.id}`).set('Authorization', owner).expect(404);
  assert.deepEqual(await balances(wallet), [{ currency: 'ARS', amount: '250.00' }, { currency: 'USD', amount: '1.00' }]);
  assert.deepEqual(await balances(savings), [{ currency: 'ARS', amount: '0.00' }, { currency: 'BTC', amount: '-0.00000001' }]);

  const move = {
    source: { accountId: wallet, currency: 'ARS', amount: '25.01' },
    destination: { accountId: savings, currency: 'ARS', amount: '25.01' },
    businessDate: exchange.businessDate,
  };
  const { body: ars } = await post('same-currency').send(move).expect(201);
  assert.equal(ars.fee, null);
  assert.deepEqual(await balances(wallet), [{ currency: 'ARS', amount: '224.99' }, { currency: 'USD', amount: '1.00' }]);
  assert.deepEqual(await balances(savings), [{ currency: 'ARS', amount: '25.01' }, { currency: 'BTC', amount: '-0.00000001' }]);

  const revisions = await client.transactionRevision.findMany({
    where: { transaction: { userId: users[0] }, kind: 'transfer' },
    orderBy: { id: 'asc' },
    include: { postings: { orderBy: { role: 'asc' }, include: { allocations: true } } },
  });
  assert.deepEqual(revisions.map(({ postings }) => postings.map(({ role, amountMinor }) => [role, amountMinor])), [
    [['transfer_out', -100000n], ['transfer_in', 100n], ['fee', -1n]],
    [['transfer_out', -2501n], ['transfer_in', 2501n]],
  ]);
  assert(revisions.every(({ postings }) => postings.every(({ allocations }) => allocations.length === 0)));

  const [attemptOne, attemptTwo] = await Promise.all([
    post('competing-exchanges').send({ ...move, destination: { ...move.destination, currency: 'USD', amount: '0.02' } }),
    post('competing-exchanges').send({ ...move, destination: { ...move.destination, currency: 'BTC', amount: '0.00000001' } }),
  ]);
  assert.deepEqual([attemptOne.status, attemptTwo.status].sort(), [201, 409]);
  assert.deepEqual(await balances(wallet), [{ currency: 'ARS', amount: '199.98' }, { currency: 'USD', amount: '1.00' }]);
  assert.deepEqual(await balances(savings), [
    { currency: 'ARS', amount: '25.01' },
    { currency: 'BTC', amount: attemptOne.status === 201 ? '-0.00000001' : '0.00000000' },
    ...(attemptOne.status === 201 ? [{ currency: 'USD', amount: '0.02' }] : []),
  ]);
});
