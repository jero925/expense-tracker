import { BadRequestException, Body, Controller, Get, Header, Headers, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { ApiJsonBody } from '../openapi/request-body';
import { SessionsService } from '../sessions/sessions.service';
import { requestKeySchema, transactionCreateSchema } from './inputs';
import { TransactionsService } from './transactions.service';
import { recordIdSchema } from '../record-id';

@Controller('transactions')
@ApiTags('Transactions')
@ApiBearerAuth()
export class TransactionsController {
  constructor(private readonly sessions: SessionsService, private readonly transactions: TransactionsService) {}

  @Post()
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'Use a unique key per transaction. Reuse it only when retrying the same request.' })
  @ApiJsonBody(transactionCreateSchema, {
    kind: 'expense', accountId: '1', currency: 'ARS', amount: '120.00', businessDate: '2026-12-29',
    allocations: [{ categoryId: '2', amount: '90.00' }, { categoryId: '3', amount: '30.00' }],
  })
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
