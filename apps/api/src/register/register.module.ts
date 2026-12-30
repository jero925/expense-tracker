import { Module, type DynamicModule } from '@nestjs/common';
import { RegisterService } from './register.service';

@Module({
  providers: [RegisterService],
})
export class RegisterModule {
  static register(users: DynamicModule): DynamicModule {
    return { module: RegisterModule, imports: [users] };
  }
}
