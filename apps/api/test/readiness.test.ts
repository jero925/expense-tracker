import 'reflect-metadata';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import test, { type TestContext } from 'node:test';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { readStartupConfig } from '../src/config';
import { DatabaseService } from '../src/database';

const unavailable = { statusCode: 503, message: 'Service Unavailable' };

async function startApp(t: TestContext, probe?: () => Promise<void>) {
  const builder = Test.createTestingModule({
    imports: [AppModule.register(readStartupConfig({}))],
  });
  if (probe) {
    builder.overrideProvider(DatabaseService).useValue({ check: probe });
  }
  const module = await builder.compile();
  const app = module.createNestApplication({ logger: false });
  t.after(() => app.close());
  await app.init();
  return request(app.getHttpServer());
}

test('GET /ready returns 503 without a database, but liveness still works', async (t) => {
  const http = await startApp(t);
  await http.get('/ready').expect('Content-Type', /json/).expect(503, unavailable);
  await http.get('/health').expect(200, { status: 'ok' });
});

test('GET /ready returns 200 after a successful database probe', async (t) => {
  let calls = 0;
  const http = await startApp(t, async () => { calls++; });
  await http.get('/ready').expect('Content-Type', /json/).expect(200, { status: 'ready' });
  assert.equal(calls, 1);
});

for (const failure of ['connection refused', 'currency table does not exist']) {
  test('GET /ready sanitizes database failure: ' + failure, async (t) => {
    let calls = 0;
    const http = await startApp(t, async () => {
      calls++;
      throw new Error(failure + ' for postgresql://test-user:test-secret@localhost/expense_test');
    });
    await http.get('/ready').expect('Content-Type', /json/).expect(503, unavailable);
    assert.equal(calls, 1);
  });
}
