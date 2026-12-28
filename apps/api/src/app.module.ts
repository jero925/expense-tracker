import { Module, type DynamicModule } from '@nestjs/common';
import type { StartupConfig } from './config';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { ReadinessController } from './health/readiness.controller';
import { IdentityModule } from './identity/identity.module';

@Module({ controllers: [HealthController, ReadinessController] })
export class AppModule {
  static register(config: StartupConfig): DynamicModule {
    const database = DatabaseModule.register(config.databaseUrl);
    return { module: AppModule, imports: [database, IdentityModule.register(database)] };
  }
}
