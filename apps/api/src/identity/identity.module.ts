import { Module, type DynamicModule } from '@nestjs/common';
import { IdentityService } from './identity.service';

@Module({ providers: [IdentityService], exports: [IdentityService] })
export class IdentityModule {
  static register(database: DynamicModule): DynamicModule {
    return { module: IdentityModule, imports: [database] };
  }
}
