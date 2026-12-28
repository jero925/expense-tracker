import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { AuthErrorsFilter } from './auth-errors.filter';
import { AuthService } from './auth.service';
import { IdentityService } from './identity.service';
import { loginThrottle } from './login-throttle';

@Module({
  imports: [ThrottlerModule.forRoot(loginThrottle)],
  controllers: [AuthController],
  providers: [IdentityService, AuthService, { provide: APP_FILTER, useClass: AuthErrorsFilter }],
})
export class IdentityModule {
  static register(database: DynamicModule): DynamicModule {
    return { module: IdentityModule, imports: [database] };
  }
}
