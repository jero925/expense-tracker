import { BadRequestException, Body, Controller, Delete, Get, Header, Headers, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiJsonBody } from '../openapi/request-body';
import { SessionsService } from '../sessions/sessions.service';
import { CategoriesService } from './categories.service';
import { categoryCreateSchema, categoryUpdateSchema } from './category-input';
import { recordIdSchema } from '../record-id';

@Controller('categories')
@ApiTags('Categories')
@ApiBearerAuth()
export class CategoriesController {
  constructor(private readonly sessions: SessionsService, private readonly categories: CategoriesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Headers('authorization') authorization?: string) {
    await this.sessions.requireUser(authorization);
    return this.categories.list();
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async get(@Param('id') id: string, @Headers('authorization') authorization?: string) {
    await this.sessions.requireUser(authorization);
    const categoryId = recordIdSchema.safeParse(id);
    if (!categoryId.success) throw new BadRequestException('Invalid category ID');
    return this.categories.get(categoryId.data);
  }

  @Post()
  @ApiJsonBody(categoryCreateSchema, { kind: 'expense', name: 'Groceries', icon: 'shopping-basket' })
  @Header('Cache-Control', 'no-store')
  async create(@Body() body: unknown, @Headers('authorization') authorization?: string) {
    await this.sessions.requireUser(authorization);
    const input = categoryCreateSchema.safeParse(body);
    if (!input.success) throw new BadRequestException('Invalid category input');
    return this.categories.create(input.data);
  }

  @Patch(':id')
  @ApiJsonBody(categoryUpdateSchema, { name: 'Supermarket' })
  @Header('Cache-Control', 'no-store')
  async update(@Param('id') id: string, @Body() body: unknown, @Headers('authorization') authorization?: string) {
    await this.sessions.requireUser(authorization);
    const categoryId = recordIdSchema.safeParse(id);
    const input = categoryUpdateSchema.safeParse(body);
    if (!categoryId.success || !input.success) throw new BadRequestException('Invalid category input');
    return this.categories.update(categoryId.data, input.data);
  }

  @Delete(':id')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async archive(@Param('id') id: string, @Headers('authorization') authorization?: string) {
    await this.sessions.requireUser(authorization);
    const categoryId = recordIdSchema.safeParse(id);
    if (!categoryId.success) throw new BadRequestException('Invalid category ID');
    await this.categories.archive(categoryId.data);
  }
}
