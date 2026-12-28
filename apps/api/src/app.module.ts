import { Module, type DynamicModule } from '@nestjs/common';
import type { StartupConfig } from './config';
import { DatabaseService } from './database';
import { HealthController } from './health/health.controller';
import { ReadinessController } from './health/readiness.controller';

@Module({ controllers: [HealthController, ReadinessController] })
export class AppModule {
  static register(config: StartupConfig): DynamicModule {
    return {
      module: AppModule,
      providers: [
        { provide: DatabaseService, useFactory: () => new DatabaseService(config.databaseUrl) },
      ],
    };
  }
}
