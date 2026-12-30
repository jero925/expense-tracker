import { BadRequestException, Body, Controller, Get, Header, Headers, Param, Post } from '@nestjs/common';
import { SessionsService } from '../sessions/sessions.service';
import { recordIdSchema } from '../record-id';
import { createAccountSchema } from './account-input';
import { AccountsService } from './accounts.service';

@Controller('accounts')
export class AccountsController {
  constructor(private readonly sessions: SessionsService, private readonly accounts: AccountsService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Body() body: unknown, @Headers('authorization') authorization?: string) {
    const user = await this.sessions.requireUser(authorization);
    const input = createAccountSchema.safeParse(body);
    if (!input.success) throw new BadRequestException('Invalid account input');
    return this.accounts.create(user.id, input.data);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Headers('authorization') authorization?: string) {
    const user = await this.sessions.requireUser(authorization);
    return this.accounts.list(user.id);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async get(@Param('id') id: string, @Headers('authorization') authorization?: string) {
    const user = await this.sessions.requireUser(authorization);
    const input = recordIdSchema.safeParse(id);
    if (!input.success) throw new BadRequestException('Invalid account ID');
    return this.accounts.get(user.id, input.data);
  }
}
