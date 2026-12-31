import 'reflect-metadata';
import { readStartupConfig } from '../config';
import { NestFactory } from '@nestjs/core';
import { DatabaseModule } from '../database/database.module';
import { UsersModule } from '../users/users.module';
import { RegisterModule } from './register.module';
import { RegisterService } from './register.service';
import { runProvisionCommand } from './provision-command';

void runProvisionCommand(process.argv.slice(2), {
  stdin: process.stdin,
  stdout: (text) => { process.stdout.write(text); },
  stderr: (text) => { process.stderr.write(text); },
}, async (input) => {
  const { databaseUrl } = readStartupConfig({ DATABASE_URL: process.env.DATABASE_URL });
  const users = UsersModule.register(DatabaseModule.register(databaseUrl));
  const app = await NestFactory.createApplicationContext(RegisterModule.register(users), {
    logger: false, abortOnError: false,
  });
  try {
    await app.get(RegisterService).provision(input);
  } finally {
    await app.close();
  }
}).then((code) => { process.exitCode = code; });
