import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { readStartupConfig } from './config';

async function bootstrap() {
  const { port } = readStartupConfig(process.env);
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  await app.listen(port, '0.0.0.0');
}

void bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
