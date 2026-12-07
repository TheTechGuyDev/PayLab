import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IsBoolean, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { Roles, SessionGuard } from '../common/guards';
import { Session, type ApiContext, type Mode, type SessionContext } from '../common/context';
import { errors } from '../common/errors';
import { decrypt, verifyTotp } from '../common/crypto';
import { MAX_AMOUNT, MIN_AMOUNT } from '../common/fees';
import { DbService } from '../db/db.service';
import { LedgerService } from '../ledger/ledger.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { LinksService } from '../payments/links.service';
import { CreateVirtualAccountDto, ListQueryDto, SimulateCreditDto } from '../payments/payments.dto';
import { CreatePayoutDto, CreateRefundDto } from '../payouts/payouts.dto';
import { config } from '../config';

class DashboardPayoutDto extends CreatePayoutDto {
  @IsOptional() @Matches(/^\d{6}$/, { message: 'code must be 6 digits' }) code?: string;
}

class CreateLinkDto {
  @IsString() @Length(2, 120) name: string;
  @IsOptional() @IsInt() @Min(MIN_AMOUNT) @Max(MAX_AMOUNT) amount?: number;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}

class LinkActiveDto {
  @IsBoolean() active: boolean;
}

/**
 * Everything the merchant dashboard shows or does, for the signed-in user's business.
 * Uses the same services as the public API, so both always agree.
 */
@Controller('dashboard/data/:mode')
@UseGuards(SessionGuard)
export class DashboardDataController {
  constructor(
    private readonly db: DbService,
    private readonly ledger: LedgerService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
    private readonly links: LinksService,
  ) {}

  private ctx(s: SessionContext, mode: string): ApiContext {
    if (mode !== 'test' && mode !== 'live') throw errors.invalid('invalid_mode', 'Mode must be test or live.', 'mode');
    return { businessId: s.businessId, mode: mode as Mode, keyId: `user:${s.userId}` };
  }

  /** Money actions in live mode stay off until PayLab is authorised. */
  private writable(api: ApiContext) {
    if (api.mode === 'live' && !config.liveModeEnabled) {
      throw errors.forbidden('live_mode_not_enabled', 'Live mode is not available yet. PayLab is in simulation until CBN authorisation and a partner bank are in place.');
    }
    return api;
  }

  @Get('summary')
  async summary(@Session() s: SessionContext, @Param('mode') mode: string) {
    const api = this.ctx(s, mode);
    const balances = await this.ledger.balances(api.businessId, api.mode);
    const today = await this.db.one<{ total: string; count: string }>(
      `SELECT COALESCE(SUM(amount_received),0) AS total, COUNT(*) AS count FROM payments
        WHERE business_id = $1 AND mode = $2 AND paid_at >= date_trunc('day', now() AT TIME ZONE 'Africa/Lagos') AT TIME ZONE 'Africa/Lagos'`,
      [api.businessId, api.mode],
    );
    const rate = await this.db.one<{ ok: string; done: string }>(
      `SELECT COUNT(*) FILTER (WHERE paid_at IS NOT NULL) AS ok, COUNT(*) FILTER (WHERE status NOT IN ('pending','processing')) AS done
         FROM payments WHERE business_id = $1 AND mode = $2 AND created_at > now() - interval '7 days'`,
      [api.businessId, api.mode],
    );
    const days = await this.db.query<{ day: string; total: string }>(
      `SELECT to_char(d, 'Dy') AS day, COALESCE(SUM(p.amount_received),0) AS total
         FROM generate_series(date_trunc('day', now() AT TIME ZONE 'Africa/Lagos') - interval '6 days', date_trunc('day', now() AT TIME ZONE 'Africa/Lagos'), interval '1 day') d
         LEFT JOIN payments p ON p.business_id = $1 AND p.mode = $2 AND p.paid_at IS NOT NULL
              AND date_trunc('day', p.paid_at AT TIME ZONE 'Africa/Lagos') = d
        GROUP BY d ORDER BY d`,
      [api.businessId, api.mode],
    );
    const biz = await this.db.one('SELECT settlement_bank_code, settlement_account_number, settlement_account_name FROM businesses WHERE id = $1', [api.businessId]);
    const done = Number(rate?.done ?? 0);
    return {
      balances,
      collected_today: Number(today?.total ?? 0),
      payments_today: Number(today?.count ?? 0),
      success_rate: done ? Math.round((Number(rate!.ok) / done) * 1000) / 10 : null,
      last_7_days: days.map((d) => ({ day: d.day, amount: Number(d.total) })),
      settlement_account: biz?.settlement_account_number
        ? { bank_code: biz.settlement_bank_code, account_number: biz.settlement_account_number, account_name: biz.settlement_account_name }
        : null,
    };
  }

  @Get('payments')
  listPayments(@Session() s: SessionContext, @Param('mode') mode: string, @Query() q: ListQueryDto) {
    return this.payments.listPayments(this.ctx(s, mode), q.limit ?? 20, q.cursor, q.status);
  }

  @Get('payments/:id')
  getPayment(@Session() s: SessionContext, @Param('mode') mode: string, @Param('id') id: string) {
    return this.payments.getPayment(this.ctx(s, mode), id);
  }

  @Get('customers')
  customers(@Session() s: SessionContext, @Param('mode') mode: string, @Query() q: ListQueryDto) {
    return this.payments.listCustomers(this.ctx(s, mode), q.limit ?? 20, q.cursor);
  }

  @Get('customers/:id')
  customer(@Session() s: SessionContext, @Param('mode') mode: string, @Param('id') id: string) {
    return this.payments.getCustomer(this.ctx(s, mode), id);
  }

  @Get('virtual-accounts')
  virtualAccounts(@Session() s: SessionContext, @Param('mode') mode: string, @Query() q: ListQueryDto) {
    return this.payments.listVirtualAccounts(this.ctx(s, mode), q.limit ?? 20, q.cursor);
  }

  @Post('virtual-accounts')
  @Roles('owner', 'admin', 'developer', 'finance')
  createVirtualAccount(@Session() s: SessionContext, @Param('mode') mode: string, @Body() dto: CreateVirtualAccountDto) {
    return this.payments.createVirtualAccount(this.writable(this.ctx(s, mode)), dto);
  }

  @Get('payouts')
  listPayouts(@Session() s: SessionContext, @Param('mode') mode: string, @Query() q: ListQueryDto) {
    return this.payouts.listPayouts(this.ctx(s, mode), q.limit ?? 20, q.cursor, q.status);
  }

  /** Payouts from the dashboard need the user's 2FA code when 2FA is on. */
  @Post('payouts')
  @Roles('owner', 'admin', 'finance')
  async createPayout(@Session() s: SessionContext, @Param('mode') mode: string, @Body() dto: DashboardPayoutDto) {
    const user = await this.db.one<{ totp_enabled: boolean; totp_secret_enc: string | null }>('SELECT totp_enabled, totp_secret_enc FROM users WHERE id = $1', [s.userId]);
    if (user?.totp_enabled) {
      if (!dto.code || !user.totp_secret_enc || !verifyTotp(decrypt(user.totp_secret_enc), dto.code)) {
        throw errors.invalid('invalid_code', 'Enter the current code from your authenticator app.', 'code');
      }
    }
    const { code: _code, ...payout } = dto;
    void _code;
    return this.payouts.createPayout(this.writable(this.ctx(s, mode)), payout);
  }

  @Post('accounts/resolve')
  @HttpCode(200)
  resolve(@Body() dto: { bank_code: string; account_number: string }) {
    if (!/^\d{3,6}$/.test(String(dto.bank_code)) || !/^\d{10}$/.test(String(dto.account_number))) {
      throw errors.invalid('invalid_param', 'Enter a bank and a 10-digit account number.', 'account_number');
    }
    return this.payouts.resolveAccount(String(dto.bank_code), String(dto.account_number));
  }

  @Get('refunds')
  refunds(@Session() s: SessionContext, @Param('mode') mode: string, @Query() q: ListQueryDto) {
    return this.payouts.listRefunds(this.ctx(s, mode), q.limit ?? 20, q.cursor);
  }

  @Post('refunds')
  @Roles('owner', 'admin', 'finance')
  refund(@Session() s: SessionContext, @Param('mode') mode: string, @Body() dto: CreateRefundDto) {
    return this.payouts.createRefund(this.writable(this.ctx(s, mode)), dto);
  }

  @Get('settlements')
  settlements(@Session() s: SessionContext, @Param('mode') mode: string, @Query() q: ListQueryDto) {
    return this.payouts.listSettlements(this.ctx(s, mode), q.limit ?? 20, q.cursor);
  }

  @Get('payment-links')
  listLinks(@Session() s: SessionContext, @Param('mode') mode: string) {
    return this.links.list(this.ctx(s, mode));
  }

  @Post('payment-links')
  @Roles('owner', 'admin', 'finance', 'developer')
  createLink(@Session() s: SessionContext, @Param('mode') mode: string, @Body() dto: CreateLinkDto) {
    return this.links.create(this.writable(this.ctx(s, mode)), dto);
  }

  @Patch('payment-links/:id')
  @Roles('owner', 'admin', 'finance', 'developer')
  setLink(@Session() s: SessionContext, @Param('mode') mode: string, @Param('id') id: string, @Body() dto: LinkActiveDto) {
    return this.links.setActive(this.ctx(s, mode), id, dto.active);
  }

  @Get('team')
  async team(@Session() s: SessionContext) {
    const data = await this.db.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, m.role, u.totp_enabled AS two_factor_enabled, m.created_at
         FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.business_id = $1 ORDER BY m.created_at`,
      [s.businessId],
    );
    return { data };
  }

  /* Test-mode helpers for the Developers page */

  @Post('test/credit/:accountNumber')
  async simulateCredit(@Session() s: SessionContext, @Param('mode') mode: string, @Param('accountNumber') accountNumber: string, @Body() dto: SimulateCreditDto) {
    const api = this.ctx(s, mode);
    if (api.mode !== 'test') throw errors.notFound('route_not_found', 'The simulator only exists in test mode.');
    return this.payments.receiveCredit(
      { accountNumber, amount: dto.amount, sessionId: `SIMD${Date.now()}${Math.floor(Math.random() * 1e6)}`, senderName: dto.sender_name ?? 'Test Sender', senderBank: dto.sender_bank ?? 'PayLab Test Bank' },
      'test',
      api.businessId,
    );
  }

  @Post('test/settlements/run')
  @HttpCode(200)
  @Roles('owner', 'admin', 'finance')
  runSettlement(@Session() s: SessionContext, @Param('mode') mode: string) {
    const api = this.ctx(s, mode);
    if (api.mode !== 'test') throw errors.notFound('route_not_found', 'Only available in test mode.');
    return this.payouts.runSettlements('test', api.businessId);
  }
}
