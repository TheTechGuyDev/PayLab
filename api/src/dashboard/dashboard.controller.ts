import { Body, Controller, Get, HttpCode, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsIP } from 'class-validator';
import { AuthService } from '../auth/auth.service';
import { TotpCodeDto } from '../auth/auth.dto';
import { KeysService } from '../keys/keys.service';
import { LedgerService } from '../ledger/ledger.service';
import { DbService } from '../db/db.service';
import { AuditService } from '../common/audit.service';
import { Roles, SessionGuard } from '../common/guards';
import { Session, clientIp, type Mode, type PayLabRequest, type SessionContext } from '../common/context';
import { errors } from '../common/errors';
import { config } from '../config';

class IpAllowlistDto {
  @IsArray() @ArrayMaxSize(20) @IsIP(undefined, { each: true }) ips: string[];
}

function parseMode(m: string): Mode {
  if (m !== 'test' && m !== 'live') throw errors.invalid('invalid_mode', 'Mode must be test or live.', 'mode');
  return m;
}

/** Endpoints used by the merchant dashboard (signed-in users, not API keys). */
@Controller('dashboard')
@UseGuards(SessionGuard)
export class DashboardController {
  constructor(
    private readonly auth: AuthService,
    private readonly keys: KeysService,
    private readonly ledger: LedgerService,
    private readonly db: DbService,
    private readonly audit: AuditService,
  ) {}

  @Get('me')
  me(@Session() s: SessionContext) {
    return this.auth.me(s.userId, s.businessId);
  }

  @Post('2fa/setup')
  @HttpCode(200)
  twoFactorSetup(@Session() s: SessionContext) {
    return this.auth.startTwoFactorSetup(s.userId);
  }

  @Post('2fa/enable')
  @HttpCode(200)
  twoFactorEnable(@Session() s: SessionContext, @Body() dto: TotpCodeDto, @Req() req: PayLabRequest) {
    return this.auth.enableTwoFactor(s.userId, s.businessId, dto.code, clientIp(req));
  }

  @Get('keys')
  @Roles('owner', 'admin', 'developer')
  listKeys(@Session() s: SessionContext) {
    return this.keys.list(s.businessId).then((data) => ({ data }));
  }

  @Post('keys/:mode/roll')
  @HttpCode(200)
  @Roles('owner', 'admin', 'developer')
  async rollKeys(@Session() s: SessionContext, @Param('mode') modeParam: string, @Req() req: PayLabRequest) {
    const mode = parseMode(modeParam);
    if (mode === 'live') await this.assertLive(s.businessId);
    const issued = await this.keys.issue(s.businessId, mode);
    await this.audit.record({ actorType: 'user', actorId: s.userId, businessId: s.businessId, action: 'api_keys.rolled', target: mode, ip: clientIp(req) });
    return issued;
  }

  @Put('keys/:mode/ip-allowlist')
  @Roles('owner', 'admin', 'developer')
  async ipAllowlist(@Session() s: SessionContext, @Param('mode') modeParam: string, @Body() dto: IpAllowlistDto, @Req() req: PayLabRequest) {
    const mode = parseMode(modeParam);
    await this.keys.setIpAllowlist(s.businessId, mode, dto.ips);
    await this.audit.record({ actorType: 'user', actorId: s.userId, businessId: s.businessId, action: 'api_keys.ip_allowlist_changed', target: mode, ip: clientIp(req), details: { ips: dto.ips } });
    return { mode, ip_allowlist: dto.ips };
  }

  @Get('balance/:mode')
  balance(@Session() s: SessionContext, @Param('mode') modeParam: string) {
    return this.ledger.balances(s.businessId, parseMode(modeParam));
  }

  @Get('logs/:mode')
  @Roles('owner', 'admin', 'developer')
  async logs(@Session() s: SessionContext, @Param('mode') modeParam: string) {
    const data = await this.db.query(
      `SELECT id, method, path, status, duration_ms, created_at FROM api_request_logs
        WHERE business_id = $1 AND mode = $2 ORDER BY created_at DESC LIMIT 100`,
      [s.businessId, parseMode(modeParam)],
    );
    return { data };
  }

  private async assertLive(businessId: string) {
    const b = await this.db.one<{ live_enabled: boolean }>('SELECT live_enabled FROM businesses WHERE id = $1', [businessId]);
    if (!config.liveModeEnabled || !b?.live_enabled) {
      throw errors.forbidden('live_mode_not_enabled', 'Live mode is not available yet. PayLab is in simulation until CBN authorisation and a partner bank are in place.');
    }
  }
}
