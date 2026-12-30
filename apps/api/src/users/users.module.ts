import { Module, type DynamicModule } from '@nestjs/common';
import { UsersService } from './users.service';

@Module({
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {
  static register(database: DynamicModule): DynamicModule {
    return { module: UsersModule, imports: [database] };
  }
}
