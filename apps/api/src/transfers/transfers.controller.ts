import { BadRequestException, Body, Controller, Get, Header, Headers, Param, Post } from '@nestjs/common';
import { requestKeySchema } from '../ledger/inputs';
import { recordIdSchema } from '../record-id';
import { SessionsService } from '../sessions/sessions.service';
import { transferCreateSchema } from './transfer-input';
import { TransfersService } from './transfers.service';

@Controller('transfers')
export class TransfersController {
  constructor(private readonly sessions: SessionsService, private readonly transfers: TransfersService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Body() body: unknown, @Headers('idempotency-key') key?: string, @Headers('authorization') authorization?: string) {
    const user = await this.sessions.requireUser(authorization);
    const requestKey = requestKeySchema.safeParse(key);
    if (!requestKey.success) throw new BadRequestException('A valid Idempotency-Key header is required');
    const input = transferCreateSchema.safeParse(body);
    if (!input.success) throw new BadRequestException('Invalid transfer input');
    return this.transfers.create(user.id, requestKey.data, input.data);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async get(@Param('id') id: string, @Headers('authorization') authorization?: string) {
    const user = await this.sessions.requireUser(authorization);
    const transferId = recordIdSchema.safeParse(id);
    if (!transferId.success) throw new BadRequestException('Invalid transfer ID');
    return this.transfers.get(user.id, transferId.data);
  }
}
