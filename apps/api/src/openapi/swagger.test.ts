import 'reflect-metadata';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import test from 'node:test';
import request from 'supertest';
import { AppModule } from '../app.module';
import { setupSwagger } from './swagger';

test('Swagger exposes the UI and a usable contract for protected endpoints', async (t) => {
  const module = await Test.createTestingModule({ imports: [AppModule.register({ port: 3001 })] }).compile();
  const app = module.createNestApplication({ logger: false });
  t.after(() => app.close());
  setupSwagger(app);
  await app.init();

  const http = request(app.getHttpServer());
  await http.get('/docs').expect(200).expect(/swagger-ui/);
  const { body } = await http.get('/openapi.json').expect(200);
  assert.equal(body.components.securitySchemes.bearer.scheme, 'bearer');
  assert.equal(body.paths['/auth/login'].post.security, undefined);
  assert.deepEqual(body.paths['/categories/{id}'].delete.security, [{ bearer: [] }]);
  const transactions = body.paths['/transactions'].post;
  assert(transactions.parameters.some(({ name, required }: { name: string; required: boolean }) =>
    name === 'Idempotency-Key' && required));
  assert(transactions.requestBody.content['application/json'].schema.anyOf);
  const transfers = body.paths['/transfers'].post;
  assert.deepEqual(transfers.security, [{ bearer: [] }]);
  assert(transfers.parameters.some(({ name, required }: { name: string; required: boolean }) =>
    name === 'Idempotency-Key' && required));
  assert.deepEqual(transfers.requestBody.content['application/json'].schema.required, ['businessDate', 'source', 'destination']);
  assert.deepEqual(body.paths['/transfers/{id}'].get.security, [{ bearer: [] }]);
});
