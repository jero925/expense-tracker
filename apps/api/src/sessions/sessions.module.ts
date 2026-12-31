import { Module, type DynamicModule } from '@nestjs/common';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';

@Module({
  controllers: [SessionsController],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {
  static register(database: DynamicModule): DynamicModule {
    return { module: SessionsModule, imports: [database] };
  }
}
