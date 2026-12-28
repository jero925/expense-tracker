import {
  BadRequestException, Body, Controller, Get, Header, Headers, HttpCode, Post, UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { loginSchema } from './credentials';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  login(@Body() body: unknown) {
    const input = loginSchema.safeParse(body);
    if (!input.success) throw new BadRequestException();
    return this.auth.login(input.data);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  me(@Headers('authorization') authorization?: string) {
    return this.auth.me(authorization);
  }

  @Post('logout')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  logout(@Headers('authorization') authorization?: string) {
    return this.auth.logout(authorization);
  }
}
