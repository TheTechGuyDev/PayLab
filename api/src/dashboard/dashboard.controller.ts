import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsIP, IsOptional, IsString, IsUrl, Matches, MaxLength } from 'class-validator';
import { EventsService } from '../events/events.service';
import { SimulatorBank } from '../bank/bank.adapter';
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

class WebhookEndpointDto {
  @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] }) @MaxLength(500) url: string;
  @IsOptional() @IsArray() @IsString({ each: true }) events?: string[];
}

class SettlementAccountDto {
  @Matches(/^\d{3,6}$/, { message: 'bank_code must be 3 to 6 digits' }) bank_code: string;
  @Matches(/^\d{10}$/, { message: 'account_number must be 10 digits' }) account_number: string;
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
    private readonly events: EventsService,
    private readonly bank: SimulatorBank,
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

  @Get('webhooks')
  @Roles('owner', 'admin', 'developer')
  async webhooks(@Session() s: SessionContext) {
    return { data: await this.events.listEndpoints(s.businessId) };
  }

  @Post('webhooks/:mode')
  @Roles('owner', 'admin', 'developer')
  async addWebhook(@Session() s: SessionContext, @Param('mode') modeParam: string, @Body() dto: WebhookEndpointDto, @Req() req: PayLabRequest) {
    const mode = parseMode(modeParam);
    const endpoint = await this.events.addEndpoint(s.businessId, mode, dto.url, dto.events ?? []);
    await this.audit.record({ actorType: 'user', actorId: s.userId, businessId: s.businessId, action: 'webhook.added', target: dto.url, ip: clientIp(req) });
    return endpoint; // includes the signing secret, shown once
  }

  @Delete('webhooks/:id')
  @Roles('owner', 'admin', 'developer')
  removeWebhook(@Session() s: SessionContext, @Param('id') id: string) {
    return this.events.removeEndpoint(s.businessId, id);
  }

  @Get('webhooks/deliveries/:mode')
  @Roles('owner', 'admin', 'developer')
  async deliveries(@Session() s: SessionContext, @Param('mode') modeParam: string) {
    return { data: await this.events.recentDeliveries(s.businessId, parseMode(modeParam)) };
  }

  @Put('settlement-account')
  @Roles('owner')
  async settlementAccount(@Session() s: SessionContext, @Body() dto: SettlementAccountDto, @Req() req: PayLabRequest) {
    const { accountName } = await this.bank.nameEnquiry(dto.bank_code, dto.account_number);
    await this.db.query(
      'UPDATE businesses SET settlement_bank_code = $2, settlement_account_number = $3, settlement_account_name = $4 WHERE id = $1',
      [s.businessId, dto.bank_code, dto.account_number, accountName],
    );
    await this.audit.record({ actorType: 'user', actorId: s.userId, businessId: s.businessId, action: 'settlement_account.changed', target: `${dto.bank_code}/${dto.account_number}`, ip: clientIp(req) });
    return { bank_code: dto.bank_code, account_number: dto.account_number, account_name: accountName };
  }

  private async assertLive(businessId: string) {
    const b = await this.db.one<{ live_enabled: boolean }>('SELECT live_enabled FROM businesses WHERE id = $1', [businessId]);
    if (!config.liveModeEnabled || !b?.live_enabled) {
      throw errors.forbidden('live_mode_not_enabled', 'Live mode is not available yet. PayLab is in simulation until CBN authorisation and a partner bank are in place.');
    }
  }
}
