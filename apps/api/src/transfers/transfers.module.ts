import { Module, type DynamicModule } from '@nestjs/common';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';

@Module({ controllers: [TransfersController], providers: [TransfersService] })
export class TransfersModule {
  static register(database: DynamicModule, sessions: DynamicModule): DynamicModule {
    return { module: TransfersModule, imports: [database, sessions] };
  }
}
