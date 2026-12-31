import { Module, type DynamicModule } from '@nestjs/common';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';

@Module({ controllers: [CategoriesController], providers: [CategoriesService] })
export class CategoriesModule {
  static register(database: DynamicModule, sessions: DynamicModule): DynamicModule {
    return { module: CategoriesModule, imports: [database, sessions] };
  }
}
