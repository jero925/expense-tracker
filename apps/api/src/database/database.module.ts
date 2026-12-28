import { Module, type DynamicModule } from '@nestjs/common';
import { DatabaseService } from '../database';

@Module({ exports: [DatabaseService] })
export class DatabaseModule {
  static register(databaseUrl?: string): DynamicModule {
    return {
      module: DatabaseModule,
      providers: [{ provide: DatabaseService, useFactory: () => new DatabaseService(databaseUrl) }],
    };
  }
}
