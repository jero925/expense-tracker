import { BadRequestException, Body, Controller, Get, Header, Headers, Param, Post } from '@nestjs/common';
import { SessionsService } from '../sessions/sessions.service';
import { requestKeySchema, transactionCreateSchema } from './inputs';
import { TransactionsService } from './transactions.service';
import { recordIdSchema } from '../record-id';

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly sessions: SessionsService, private readonly transactions: TransactionsService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Body() body: unknown, @Headers('idempotency-key') key?: string, @Headers('authorization') authorization?: string) {
    const user = await this.sessions.requireUser(authorization);
    const requestKey = requestKeySchema.safeParse(key);
    if (!requestKey.success) throw new BadRequestException('A valid Idempotency-Key header is required');
    const input = transactionCreateSchema.safeParse(body);
    if (!input.success) throw new BadRequestException('Invalid transaction input');
    return this.transactions.create(user.id, requestKey.data, input.data);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async get(@Param('id') id: string, @Headers('authorization') authorization?: string) {
    const user = await this.sessions.requireUser(authorization);
    const transactionId = recordIdSchema.safeParse(id);
    if (!transactionId.success) throw new BadRequestException('Invalid transaction ID');
    return this.transactions.get(user.id, transactionId.data);
  }
}
