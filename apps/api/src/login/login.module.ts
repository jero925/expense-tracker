import { Module, type DynamicModule } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { loginThrottle } from './login-throttle';
import { LoginController } from './login.controller';
import { LoginService } from './login.service';

@Module({
  imports: [ThrottlerModule.forRoot(loginThrottle)],
  controllers: [LoginController],
  providers: [LoginService],
})
export class LoginModule {
  static register(users: DynamicModule, sessions: DynamicModule): DynamicModule {
    return { module: LoginModule, imports: [users, sessions] };
  }
}
