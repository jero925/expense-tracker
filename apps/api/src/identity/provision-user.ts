import 'reflect-metadata';
import { readStartupConfig } from '../config';
import { DatabaseService } from '../database';
import { IdentityService } from './identity.service';
import { runProvisionCommand } from './provision-command';

void runProvisionCommand(process.argv.slice(2), {
  stdin: process.stdin,
  stdout: (text) => { process.stdout.write(text); },
  stderr: (text) => { process.stderr.write(text); },
}, async (input) => {
  const { databaseUrl } = readStartupConfig({ DATABASE_URL: process.env.DATABASE_URL });
  const database = new DatabaseService(databaseUrl);
  try {
    await new IdentityService(database).provision(input);
  } finally {
    await database.onModuleDestroy();
  }
}).then((code) => { process.exitCode = code; });
