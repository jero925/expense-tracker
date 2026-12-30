import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { createDatabaseClient } from '../database';
import { readIsolatedTestConfig } from '../../test/support/isolated-test-config';

test('PostgreSQL records exact opening balances and protects private accounts', { timeout: 15000 }, async (t) => {
  const config = readIsolatedTestConfig(process.env);
  const client = createDatabaseClient(config.databaseUrl);
  const emails = ['owner', 'visitor'].map((role) => `accounts-${role}-${randomUUID()}@example.test`);
  t.after(async () => {
    try {
      const users = await client.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
      const userId = { in: users.map(({ id }) => id) };
      await client.$transaction([
        client.posting.deleteMany({ where: { accountCurrency: { account: { userId } } } }),
        client.transactionRevision.deleteMany({ where: { transaction: { userId } } }),
        client.ledgerTransaction.deleteMany({ where: { userId } }),
        client.accountCurrency.deleteMany({ where: { account: { userId } } }),
        client.account.deleteMany({ where: { userId } }),
        client.user.deleteMany({ where: { email: { in: emails } } }),
      ]);
    } finally {
      await client.$disconnect();
    }
  });

  async function createSession(email: string) {
    const user = await client.user.create({ data: { email } });
    const token = randomBytes(32).toString('base64url');
    await client.authSession.create({ data: {
      userId: user.id, tokenDigest: createHash('sha256').update(token).digest('hex'),
      createdAt: new Date(), expiresAt: new Date(Date.now() + 60000),
    } });
    return { userId: user.id, authorization: `Bearer ${token}` };
  }

  const owner = await createSession(emails[0]);
  const visitor = await createSession(emails[1]);
  const module = await Test.createTestingModule({ imports: [AppModule.register(config)] }).compile();
  const app = module.createNestApplication({ logger: false });
  t.after(() => app.close());
  await app.init();
  const http = request(app.getHttpServer());
  await http.get('/accounts').expect(401);
  await http.post('/accounts').send({ name: 'Bank' }).expect(401);

  const openingBalances = [
    { currency: 'ARS', amount: '90071992547409.91' },
    { currency: 'BTC', amount: '-0.00000001' },
    { currency: 'USD', amount: '12' },
  ];
  await http.post('/accounts').set('Authorization', owner.authorization).send({
    name: 'Rejected', openingBalances: [openingBalances[0], { currency: 'USD', amount: '0.001' }],
  }).expect(400);
  await http.post('/accounts').set('Authorization', owner.authorization)
    .send({ name: 'Rejected', userId: visitor.userId }).expect(400);
  assert.equal(await client.account.count({ where: { userId: owner.userId } }), 0);
  assert.equal(await client.ledgerTransaction.count({ where: { userId: owner.userId } }), 0);

  const { body } = await http.post('/accounts').set('Authorization', owner.authorization)
    .send({ name: ' Bank ', kind: 'bank', openingDate: '2026-07-09', openingBalances })
    .expect(201).expect('Cache-Control', 'no-store');
  assert.match(body.id, /^[1-9][0-9]*$/);
  const account = { id: body.id, name: 'Bank', kind: 'bank', balances: [
    openingBalances[0], openingBalances[1], { currency: 'USD', amount: '12.00' },
  ] };
  assert.deepEqual(body, account);
  await http.get('/accounts').set('Authorization', owner.authorization).expect(200, [account]);
  await http.get(`/accounts/${body.id}`).set('Authorization', owner.authorization).expect(200, account);
  await http.get('/accounts').set('Authorization', visitor.authorization).expect(200, []);
  await http.get(`/accounts/${body.id}`).set('Authorization', visitor.authorization).expect(404);

  const revisions = await client.transactionRevision.findMany({
    where: { transaction: { userId: owner.userId } }, include: { postings: true },
  });
  assert.equal(revisions.length, 3);
  assert.deepEqual(revisions.map(({ kind, recordedById, businessDate, revisionNumber }) => [
    kind, recordedById, businessDate.toISOString().slice(0, 10), revisionNumber,
  ]), Array.from({ length: 3 }, () => ['opening_balance', owner.userId, '2026-07-09', 1]));
  assert(revisions.every(({ postings }) => postings.length === 1));
  assert.deepEqual(new Set(revisions.flatMap(({ postings }) => postings.map(({ amountMinor }) => amountMinor))),
    new Set([-1n, 1200n, 9007199254740991n]));

  const defaultAccount = await http.post('/accounts').set('Authorization', visitor.authorization)
    .send({ name: 'Cash' }).expect(201);
  assert.deepEqual(defaultAccount.body.balances, [{ currency: 'ARS', amount: '0.00' }]);
  await http.get('/accounts').set('Authorization', owner.authorization).expect(200, [account]);
});
