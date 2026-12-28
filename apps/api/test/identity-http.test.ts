import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Test } from '@nestjs/testing';
import test, { type TestContext } from 'node:test';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { readStartupConfig } from '../src/config';
import { DatabaseService } from '../src/database';
import { hashPassphrase } from '../src/identity/passphrase';

const user = { id: '0197c171-1020-7000-8000-0123456789ab', email: 'operator@example.test' };
const passphrase = '  synthetic test passphrase  ';
const invalidLogin = { statusCode: 400, message: 'Invalid login input' };
const invalidCredentials = { statusCode: 401, message: 'Invalid credentials' };
const invalidSession = { statusCode: 401, message: 'Invalid session' };
const limited = { statusCode: 429, message: 'Too Many Requests' };
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const bearer = (token: string) => `Bearer ${token}`;

interface ActiveSession {
  tokenDigest: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
}

async function start(t: TestContext) {
  let failDatabase = false;
  let credentialLookups = 0;
  let sessionReads = 0;
  const queries: string[] = [];
  const sessions = new Map<string, ActiveSession>();
  const credential = await hashPassphrase(passphrase);
  const client = {
    user: { findUnique: async ({ where }: { where: { email: string } }) => {
      credentialLookups++;
      queries.push(where.email);
      return where.email === user.email ? { id: user.id, localCredential: { passphraseHash: credential } } : null;
    } },
    authSession: {
      create: async ({ data }: { data: Omit<ActiveSession, 'revokedAt'> }) => {
        sessions.set(data.tokenDigest, { ...data, revokedAt: null });
      },
      findUnique: async ({ where }: { where: { tokenDigest: string } }) => {
        sessionReads++;
        const session = sessions.get(where.tokenDigest);
        return session ? { ...session, user } : null;
      },
      updateMany: async ({ where, data }: {
        where: { tokenDigest: string; expiresAt: { gt: Date }; revokedAt: null };
        data: { revokedAt: Date };
      }) => {
        const session = sessions.get(where.tokenDigest);
        if (!session || session.revokedAt !== where.revokedAt || session.expiresAt <= where.expiresAt.gt) {
          return { count: 0 };
        }
        session.revokedAt = data.revokedAt;
        return { count: 1 };
      },
    },
  };
  const module = await Test.createTestingModule({ imports: [AppModule.register(readStartupConfig({}))] })
    .overrideProvider(DatabaseService).useValue({
      check: async () => {},
      requireClient() {
        if (failDatabase) throw new Error('synthetic internal detail that must not be disclosed');
        return client;
      },
    }).compile();
  const app = module.createNestApplication({ logger: false });
  t.after(() => app.close());
  await app.init();
  return {
    http: request(app.getHttpServer()), sessions, queries,
    lookups: () => credentialLookups, sessionReads: () => sessionReads,
    failDatabase: () => { failDatabase = true; },
  };
}

test('POST /auth/login canonicalizes email, issues one opaque session, and GET /auth/me returns only the user', async (t) => {
  const { http, sessions, queries } = await start(t);
  const { body } = await http.post('/auth/login').send({ email: ' Operator@Example.Test ', passphrase })
    .expect(200).expect('Cache-Control', 'no-store');
  assert.deepEqual(queries, [user.email]);
  assert.deepEqual(Object.keys(body).sort(), ['accessToken', 'expiresAt', 'tokenType']);
  assert.equal(body.tokenType, 'Bearer');
  assert.match(body.accessToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(Buffer.from(body.accessToken, 'base64url').toString('base64url'), body.accessToken);
  assert.equal(sessions.size, 1);
  const session = sessions.get(digest(body.accessToken));
  assert(session && session.userId === user.id);
  assert.equal(body.expiresAt, session.expiresAt.toISOString());
  assert.equal(session.expiresAt.getTime() - session.createdAt.getTime(), 8 * 60 * 60 * 1000);
  await http.get('/auth/me').set('Authorization', bearer(body.accessToken))
    .expect(200, user).expect('Cache-Control', 'no-store');
});

test('POST /auth/login strictly rejects invalid input and never echoes invalid JSON', async (t) => {
  const { http, sessions, lookups } = await start(t);
  for (const body of [
    { email: 'not-an-email', passphrase },
    { email: user.email },
    { email: user.email, passphrase, extra: true },
    { email: user.email, passphrase: 'a'.repeat(14) },
    { email: user.email, passphrase: '😀'.repeat(257) },
    { email: user.email, passphrase: ' '.repeat(15) },
    { email: user.email, passphrase: passphrase + '\n' },
    { email: user.email, passphrase: passphrase + '\0' },
    { email: user.email, passphrase: passphrase + '\ud800' },
    [{ email: user.email, passphrase }],
  ]) {
    await http.post('/auth/login').send(body).expect(400, invalidLogin).expect('Cache-Control', 'no-store');
  }
  await http.post('/auth/login').type('json').send('{"passphrase": synthetic-secret }')
    .expect(400, invalidLogin).expect('Cache-Control', 'no-store');
  await http.post('/auth/login').send({ email: user.email, passphrase: 'x'.repeat(1024 * 101) })
    .expect(413, { statusCode: 413, message: 'Payload Too Large' }).expect('Cache-Control', 'no-store');
  assert.equal(lookups(), 0);
  assert.equal(sessions.size, 0);
});

test('POST /auth/login gives the same 401 for unknown and incorrect credentials without creating a session', async (t) => {
  const { http, sessions, queries } = await start(t);
  await http.post('/auth/login').send({ email: 'unknown@example.test', passphrase })
    .expect(401, invalidCredentials).expect('Cache-Control', 'no-store');
  await http.post('/auth/login').send({ email: user.email, passphrase: passphrase + '!' })
    .expect(401, invalidCredentials).expect('Cache-Control', 'no-store');
  assert.deepEqual(queries, ['unknown@example.test', user.email]);
  assert.equal(sessions.size, 0);
});

test('GET /auth/me rejects missing, malformed, unknown and expired bearer tokens identically', async (t) => {
  const { http, sessions, sessionReads } = await start(t);
  const expired = 'B'.repeat(42) + 'A';
  sessions.set(digest(expired), {
    tokenDigest: digest(expired), userId: user.id, createdAt: new Date(0), expiresAt: new Date(1), revokedAt: null,
  });
  for (const authorization of [undefined, 'Basic credential', bearer('short'), bearer('A'.repeat(42) + 'B'),
    bearer('A'.repeat(43)), bearer(expired)]) {
    const call = http.get('/auth/me');
    if (authorization !== undefined) call.set('Authorization', authorization);
    await call.expect(401, invalidSession).expect('WWW-Authenticate', 'Bearer').expect('Cache-Control', 'no-store');
  }
  assert.equal(sessionReads(), 2);
  assert.equal(sessions.size, 1);
  assert.equal(sessions.get(digest(expired))?.revokedAt, null);
});

test('POST /auth/logout requires a valid session and revokes only the current token', async (t) => {
  const { http, sessions } = await start(t);
  await http.post('/auth/logout').expect(401, invalidSession).expect('Cache-Control', 'no-store');
  const login = () => http.post('/auth/login').send({ email: user.email, passphrase }).expect(200);
  const first = bearer((await login()).body.accessToken);
  const second = bearer((await login()).body.accessToken);
  assert.notEqual(first, second);
  await http.post('/auth/logout').set('Authorization', first).expect(204, '').expect('Cache-Control', 'no-store');
  await http.get('/auth/me').set('Authorization', first).expect(401, invalidSession).expect('Cache-Control', 'no-store');
  await http.post('/auth/logout').set('Authorization', first)
    .expect(401, invalidSession).expect('Cache-Control', 'no-store');
  await http.get('/auth/me').set('Authorization', second).expect(200, user);
  assert.equal(sessions.size, 2);
  assert.equal([...sessions.values()].filter((session) => session.revokedAt !== null).length, 1);
});

test('login throttles the sixth attempt for the same canonical email before credential verification', async (t) => {
  const { http, lookups, sessions } = await start(t);
  for (let i = 0; i < 5; i++) {
    await http.post('/auth/login').send({ email: i % 2 ? ' Unknown@Example.Test ' : 'unknown@example.test', passphrase })
      .expect(401, invalidCredentials);
  }
  await http.post('/auth/login').send({ email: ' Unknown@Example.Test ', passphrase })
    .expect(429, limited).expect('Cache-Control', 'no-store');
  assert.equal(lookups(), 5);
  assert.equal(sessions.size, 0);
  await http.post('/auth/login').send({ email: user.email, passphrase }).expect(200);
});

test('login throttles the eleventh attempt from the socket IP without trusting forwarded headers', async (t) => {
  const { http, lookups, sessions } = await start(t);
  for (let i = 1; i <= 10; i++) {
    await http.post('/auth/login').set('X-Forwarded-For', `192.0.2.${i}`)
      .send({ email: `attempt-${i}@example.test` }).expect(400, invalidLogin);
  }
  await http.post('/auth/login').set('X-Forwarded-For', '192.0.2.11')
    .send({ email: user.email, passphrase }).expect(429, limited).expect('Cache-Control', 'no-store');
  assert.equal(lookups(), 0);
  assert.equal(sessions.size, 0);
  await http.get('/auth/me').expect(401, invalidSession);
  await http.post('/auth/logout').expect(401, invalidSession);
  await http.get('/health').expect(200, { status: 'ok' });
  await http.get('/ready').expect(200, { status: 'ready' });
});

test('identity responses sanitize internal failures', async (t) => {
  const { http, sessions, failDatabase } = await start(t);
  failDatabase();
  const internal = { statusCode: 500, message: 'Internal Server Error' };
  await http.post('/auth/login').send({ email: user.email, passphrase })
    .expect(500, internal).expect('Cache-Control', 'no-store');
  await http.get('/auth/me').set('Authorization', bearer('A'.repeat(43)))
    .expect(500, internal).expect('Cache-Control', 'no-store');
  await http.post('/auth/logout').set('Authorization', bearer('A'.repeat(43)))
    .expect(500, internal).expect('Cache-Control', 'no-store');
  assert.equal(sessions.size, 0);
});
