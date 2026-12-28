import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from '../database';

@Controller('ready')
export class ReadinessController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  async check() {
    try {
      await this.database.check();
    } catch {
      throw new ServiceUnavailableException();
    }
    return { status: 'ready' };
  }
}
