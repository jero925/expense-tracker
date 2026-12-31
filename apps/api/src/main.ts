import 'reflect-metadata';
import { readStartupConfig } from './config';

async function bootstrap() {
  const config = readStartupConfig(process.env);
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('./app.module.js');
  const app = await NestFactory.create(AppModule.register(config), { abortOnError: false });
  if (process.env.NODE_ENV === 'development') {
    const { setupSwagger } = await import('./openapi/swagger.js');
    setupSwagger(app);
  }
  app.enableShutdownHooks();
  await app.listen(config.port, '0.0.0.0');
}

void bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
