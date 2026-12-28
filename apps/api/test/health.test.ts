import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import test from 'node:test';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { readStartupConfig } from '../src/config';

test('GET /health returns 200 and the liveness status', async (t) => {
  const module = await Test.createTestingModule({
    imports: [AppModule.register(readStartupConfig({}))],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  t.after(() => app.close());
  await app.init();

  await request(app.getHttpServer())
    .get('/health')
    .expect('Content-Type', /json/)
    .expect(200, { status: 'ok' });
});
