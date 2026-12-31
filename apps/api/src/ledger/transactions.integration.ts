import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { createDatabaseClient } from '../database';
import { readIsolatedTestConfig } from '../../test/support/isolated-test-config';

test('categorized transactions update private balances exactly and are safe to retry', { timeout: 15000 }, async (t) => {
  const config = readIsolatedTestConfig(process.env);
  const client = createDatabaseClient(config.databaseUrl);
  const prefix = `ledger-${randomUUID()}`;
  const users: string[] = [];
  t.after(async () => {
    try {
      const userId = { in: users };
      const categories = { name: { startsWith: prefix } };
      await client.$transaction([
        client.categoryAllocation.deleteMany({ where: { posting: { revision: { transaction: { userId } } } } }),
        client.posting.deleteMany({ where: { revision: { transaction: { userId } } } }),
        client.transactionRevision.deleteMany({ where: { transaction: { userId } } }),
        client.ledgerTransaction.deleteMany({ where: { userId } }),
        client.accountCurrency.deleteMany({ where: { account: { userId } } }),
        client.account.deleteMany({ where: { userId } }),
        client.user.deleteMany({ where: { id: userId } }),
        client.category.updateMany({ where: categories, data: { parentId: null } }),
        client.category.deleteMany({ where: categories }),
      ]);
    } finally {
      await client.$disconnect();
    }
  });

  async function createSession(role: string) {
    const user = await client.user.create({ data: { email: `${prefix}-${role}@example.test` } });
    users.push(user.id);
    const token = randomBytes(32).toString('base64url');
    await client.authSession.create({ data: {
      userId: user.id, tokenDigest: createHash('sha256').update(token).digest('hex'),
      createdAt: new Date(), expiresAt: new Date(Date.now() + 60000),
    } });
    return `Bearer ${token}`;
  }

  const owner = await createSession('owner');
  const visitor = await createSession('visitor');
  const module = await Test.createTestingModule({ imports: [AppModule.register(config)] }).compile();
  const app = module.createNestApplication({ logger: false });
  t.after(() => app.close());
  await app.init();
  const http = request(app.getHttpServer());
  await http.get('/categories').expect(401);
  await http.post('/transactions').expect(401);

  async function createCategory(kind: 'income' | 'expense', name: string, parentId?: string) {
    const { body } = await http.post('/categories').set('Authorization', owner)
      .send({ kind, name: `${prefix}-${name}`, icon: 'wallet', parentId }).expect(201);
    return body.id as string;
  }

  const salary = await createCategory('income', 'salary');
  const bonus = await createCategory('income', 'bonus');
  const food = await createCategory('expense', 'food');
  const groceries = await createCategory('expense', 'groceries', food);
  await http.patch(`/categories/${food}`).set('Authorization', owner).send({ parentId: groceries }).expect(400);
  await http.patch(`/categories/${food}`).set('Authorization', owner).send({ parentId: salary }).expect(400);
  const { body: edited } = await http.patch(`/categories/${groceries}`).set('Authorization', owner)
    .send({ name: `${prefix}-market`, icon: 'basket' }).expect(200);
  assert.deepEqual(edited, {
    id: groceries, kind: 'expense', name: `${prefix}-market`, icon: 'basket', parentId: food, deletedAt: null,
  });
  await http.get(`/categories/${groceries}`).set('Authorization', owner).expect(200, edited);
  const { body: catalog } = await http.get('/categories').set('Authorization', visitor).expect(200);
  assert(catalog.some(({ id }: { id: string }) => id === groceries));

  const { body: account } = await http.post('/accounts').set('Authorization', owner).send({ name: 'Wallet' }).expect(201);
  const income = {
    kind: 'income', accountId: account.id, currency: 'USD', amount: '100.11',
    businessDate: '2026-12-28', categoryId: salary, memo: 'Test income',
  };
  const post = (key: string, authorization = owner) => http.post('/transactions')
    .set('Authorization', authorization).set('Idempotency-Key', key);

  await http.post('/transactions').set('Authorization', owner).send(income).expect(400);
  await post('foreign-account', visitor).send(income).expect(404);
  await post('wrong-kind').send({ ...income, categoryId: food }).expect(400);
  await post('excess-precision').send({ ...income, amount: '1.001' }).expect(400);
  const { body: before } = await http.get(`/accounts/${account.id}`).set('Authorization', owner).expect(200);
  assert.deepEqual(before.balances, [{ currency: 'ARS', amount: '0.00' }]);

  const [first, replay] = await Promise.all([
    post('income-1').send(income).expect(201),
    post('income-1').send({ ...income, amount: '0100.11' }).expect(201),
  ]);
  assert.deepEqual(replay.body, first.body);
  assert.deepEqual(first.body.allocations, [{ categoryId: salary, amount: '100.11' }]);
  await post('income-1').send({ ...income, amount: '200.00' }).expect(409);
  await http.post('/transfers').set('Authorization', owner).set('Idempotency-Key', 'income-1')
    .send({
      source: { accountId: account.id, currency: 'USD', amount: '1.00' },
      destination: { accountId: account.id, currency: 'ARS', amount: '1000.00' },
      businessDate: income.businessDate,
    }).expect(409);
  await http.get(`/transactions/${first.body.id}`).set('Authorization', owner).expect(200, first.body);
  await http.get(`/transactions/${first.body.id}`).set('Authorization', visitor).expect(404);

  const expense = {
    kind: 'expense', accountId: account.id, currency: 'USD', businessDate: income.businessDate, amount: '20.10',
    allocations: [{ categoryId: food, amount: '15.09' }, { categoryId: groceries, amount: '5.01' }],
  };
  await post('invalid-total').send({ ...expense, amount: '20.11' }).expect(400);
  const { body: debit } = await post('expense-1').send(expense).expect(201);
  assert.deepEqual(debit.allocations, expense.allocations);
  await post('expense-1').send({ ...expense, allocations: [...expense.allocations].reverse() }).expect(201, debit);
  const { body: after } = await http.get(`/accounts/${account.id}`).set('Authorization', owner).expect(200);
  assert.deepEqual(after.balances, [{ currency: 'ARS', amount: '0.00' }, { currency: 'USD', amount: '80.01' }]);

  const postings = await client.posting.findMany({
    where: { revision: { transaction: { userId: users[0] } } }, include: { allocations: true },
  });
  assert.deepEqual(new Set(postings.map(({ amountMinor }) => amountMinor)), new Set([0n, 10011n, -2010n]));
  assert.equal(postings.length, 3);
  assert.equal(postings.find(({ amountMinor }) => amountMinor === 0n)?.allocations.length, 0);

  const incomeSplit = [{ categoryId: salary, amount: '40.00' }, { categoryId: bonus, amount: '60.11' }];
  const { categoryId: _categoryId, ...splitIncome } = income;
  const { body: split } = await post('split-income').send({ ...splitIncome, allocations: incomeSplit }).expect(201);
  assert.deepEqual(split.allocations, incomeSplit);

  await http.delete(`/categories/${food}`).set('Authorization', owner).expect(409);
  await http.delete(`/categories/${groceries}`).set('Authorization', owner).expect(204);
  await http.delete(`/categories/${groceries}`).set('Authorization', owner).expect(204);
  const { body: archived } = await http.get(`/categories/${groceries}`).set('Authorization', owner).expect(200);
  assert(archived.deletedAt);
  assert(await client.category.findUnique({ where: { id: BigInt(groceries) } }));
  const { body: active } = await http.get('/categories').set('Authorization', owner).expect(200);
  assert(!active.some(({ id }: { id: string }) => id === groceries));
  await http.patch(`/categories/${groceries}`).set('Authorization', owner).send({ name: 'Archived' }).expect(404);
  await post('archived-category').send(expense).expect(400);
  await post('expense-1').send(expense).expect(201, debit);
  await http.get(`/transactions/${debit.id}`).set('Authorization', owner).expect(200, debit);
});
