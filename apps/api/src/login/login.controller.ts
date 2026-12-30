import {
  BadRequestException, Body, Controller, Header, HttpCode, Post, UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { LoginService } from './login.service';
import { loginSchema } from '../credentials/credentials';

@Controller('auth')
export class LoginController {
  constructor(private readonly auth: LoginService) {}

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  login(@Body() body: unknown) {
    const input = loginSchema.safeParse(body);
    if (!input.success) throw new BadRequestException();
    return this.auth.login(input.data);
  }
}
