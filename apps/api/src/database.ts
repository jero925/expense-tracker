import { PrismaPg } from '@prisma/adapter-pg';
import type { OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from './generated/prisma/client';

export function createDatabaseClient(databaseUrl: string): PrismaClient {
  const url = new URL(databaseUrl);
  // pg reads query parameters ahead of client defaults. Keep probe timeouts fixed.
  url.searchParams.set('statement_timeout', '2000');
  url.searchParams.set('query_timeout', '2500');
  const adapter = new PrismaPg({
    connectionString: url.href,
    connectionTimeoutMillis: 2000,
    idleTimeoutMillis: 10000,
    max: 2,
  }, { schema: url.searchParams.get('schema') ?? undefined });
  return new PrismaClient({ adapter });
}

export class DatabaseService implements OnModuleDestroy {
  private readonly client?: PrismaClient;

  constructor(databaseUrl?: string) {
    this.client = databaseUrl ? createDatabaseClient(databaseUrl) : undefined;
  }

  requireClient(): PrismaClient {
    if (!this.client) {
      throw new Error('Database is not configured.');
    }
    return this.client;
  }

  async check(): Promise<void> {
    if (!this.client) {
      throw new Error('Database is not configured.');
    }
    // Query the migrated model, not just the connection.
    await this.client.currency.findFirst();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.$disconnect();
  }
}
