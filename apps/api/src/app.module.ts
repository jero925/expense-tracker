import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AccountsController } from './accounts/accounts.controller';
import { AccountsService } from './accounts/accounts.service';
import { CategoriesModule } from './categories/categories.module';
import type { StartupConfig } from './config';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { ReadinessController } from './health/readiness.controller';
import { AuthErrorsFilter } from './login/auth-errors.filter';
import { LoginModule } from './login/login.module';
import { SessionsModule } from './sessions/sessions.module';
import { TransfersModule } from './transfers/transfers.module';
import { UsersModule } from './users/users.module';
import { TransactionsController } from './ledger/transactions.controller';
import { TransactionsService } from './ledger/transactions.service';

@Module({
  controllers: [HealthController, ReadinessController, AccountsController, TransactionsController],
  providers: [AccountsService, TransactionsService, { provide: APP_FILTER, useClass: AuthErrorsFilter }],
})
export class AppModule {
  static register(config: StartupConfig): DynamicModule {
    const database = DatabaseModule.register(config.databaseUrl);
    const users = UsersModule.register(database);
    const sessions = SessionsModule.register(database);
    return {
      module: AppModule,
      imports: [
        database, sessions, LoginModule.register(users, sessions),
        CategoriesModule.register(database, sessions), TransfersModule.register(database, sessions),
      ],
    };
  }
}
