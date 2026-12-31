import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { createDatabaseClient, DatabaseService } from '../database';
import { RegisterService } from '../register/register.service';
import { UsersService } from '../users/users.service';
import { readIsolatedTestConfig } from '../../test/support/isolated-test-config';

test('PostgreSQL stores only session digests and enforces expiration and revocation through HTTP', { timeout: 15000 }, async (t) => {
  const config = readIsolatedTestConfig(process.env);
  const client = createDatabaseClient(config.databaseUrl);
  const email = `auth-${randomUUID()}@example.test`;
  const passphrase = '  synthetic disposable integration passphrase  ';
  t.after(async () => {
    try {
      await client.user.deleteMany({ where: { email } });
    } finally {
      await client.$disconnect();
    }
  });

  const module = await Test.createTestingModule({ imports: [AppModule.register(config)] }).compile();
  const app = module.createNestApplication({ logger: false });
  t.after(() => app.close());
  await app.init();
  const registration = new RegisterService(new UsersService(app.get(DatabaseService)));
  await registration.provision({ email, passphrase });
  const user = await client.user.findUniqueOrThrow({ where: { email }, select: { id: true, email: true } });
  const http = request(app.getHttpServer());
  const unauthorized = { statusCode: 401, message: 'Invalid session' };

  async function login() {
    const { body } = await http.post('/auth/login').send({ email: ` ${email.toUpperCase()} `, passphrase })
      .expect(200).expect('Cache-Control', 'no-store');
    assert.equal(body.tokenType, 'Bearer');
    assert.match(body.accessToken, /^[A-Za-z0-9_-]{43}$/);
    return {
      token: body.accessToken as string,
      authorization: `Bearer ${body.accessToken}`,
      tokenDigest: createHash('sha256').update(body.accessToken).digest('hex'),
      expiresAt: body.expiresAt as string,
    };
  }

  const expired = await login();
  const current = await login();
  assert(expired.token !== current.token);
  const stored = await client.authSession.findMany({ where: { userId: user.id } });
  assert.equal(stored.length, 2);
  for (const session of [expired, current]) {
    const row = stored.find((entry) => entry.tokenDigest === session.tokenDigest);
    assert(row, 'No row matched the SHA-256 digest');
    assert.deepEqual(Object.keys(row).sort(), ['createdAt', 'expiresAt', 'revokedAt', 'tokenDigest', 'userId']);
    assert(stored.every((entry) => !JSON.stringify(entry).includes(session.token)), 'Raw token reached session storage');
    assert.equal(row.userId, user.id);
    assert.equal(row.expiresAt.toISOString(), session.expiresAt);
    assert.equal(row.expiresAt.getTime() - row.createdAt.getTime(), 8 * 60 * 60 * 1000);
    assert.equal(row.revokedAt, null);
  }
  const expiredWhere = { tokenDigest: expired.tokenDigest };
  await client.authSession.update({
    where: expiredWhere,
    data: { createdAt: new Date('2000-01-01T00:00:00Z'), expiresAt: new Date('2000-01-01T08:00:00Z') },
  });
  await http.get('/auth/me').set('Authorization', expired.authorization).expect(401, unauthorized);
  await http.post('/auth/logout').set('Authorization', expired.authorization).expect(401, unauthorized);
  assert.equal((await client.authSession.findUniqueOrThrow({ where: expiredWhere })).revokedAt, null);

  await http.get('/auth/me').set('Authorization', current.authorization).expect(200, user);
  await http.post('/auth/logout').set('Authorization', current.authorization).expect(204, '');
  const revoked = await client.authSession.findUniqueOrThrow({ where: { tokenDigest: current.tokenDigest } });
  assert(revoked.revokedAt && revoked.revokedAt >= revoked.createdAt && revoked.revokedAt < revoked.expiresAt);
  await http.get('/auth/me').set('Authorization', current.authorization).expect(401, unauthorized);
  await http.post('/auth/logout').set('Authorization', current.authorization).expect(401, unauthorized);
  const afterReplay = await client.authSession.findUniqueOrThrow({ where: { tokenDigest: current.tokenDigest } });
  assert.deepEqual(afterReplay, revoked);
});
