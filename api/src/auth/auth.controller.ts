import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto, SignupDto, TwoFactorLoginDto } from './auth.dto';
import { clientIp, type PayLabRequest } from '../common/context';

@Controller('auth')
@Throttle({ default: { limit: 10, ttl: 60_000 } }) // 10 attempts a minute per IP
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('signup')
  signup(@Body() dto: SignupDto, @Req() req: PayLabRequest) {
    return this.auth.signup(dto, clientIp(req));
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Req() req: PayLabRequest) {
    return this.auth.login(dto, clientIp(req));
  }

  @Post('login/2fa')
  @HttpCode(200)
  loginTwoFactor(@Body() dto: TwoFactorLoginDto, @Req() req: PayLabRequest) {
    return this.auth.loginTwoFactor(dto.challenge_token, dto.code, clientIp(req));
  }
}
