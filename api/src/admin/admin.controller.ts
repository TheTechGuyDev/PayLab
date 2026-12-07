import { Body, CanActivate, Controller, ExecutionContext, Get, HttpCode, Injectable, Param, Post, Query, Req, SetMetadata, UseGuards } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { DbService } from '../db/db.service';
import { LedgerService } from '../ledger/ledger.service';
import { PaymentsService } from '../payments/payments.service';
import { AuditService } from '../common/audit.service';
import { EventsService } from '../events/events.service';
import { errors } from '../common/errors';
import { clientIp, type PayLabRequest } from '../common/context';
import type { SessionClaims } from '../common/guards';
import * as S from '../common/serialize';

const STAFF_ROLES = 'staff_roles';
const StaffRoles = (...roles: string[]) => SetMetadata(STAFF_ROLES, roles);

interface StaffRequest extends PayLabRequest {
  staff?: { userId: string; role: string; name: string };
}

/** Admin console access: a signed-in user whose account has a PayLab staff role. */
@Injectable()
export class StaffGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly db: DbService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<StaffRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) throw errors.auth('not_signed_in', 'Sign in to continue.');
    let claims: SessionClaims;
    try {
      claims = await this.jwt.verifyAsync<SessionClaims>(token);
    } catch {
      throw errors.auth('session_expired', 'Your session has expired. Sign in again.');
    }
    if (claims.purpose !== 'session') throw errors.auth('not_signed_in', 'Finish two-factor sign-in first.');
    const u = await this.db.one<{ staff_role: string | null; totp_enabled: boolean; first_name: string; last_name: string }>(
      'SELECT staff_role, totp_enabled, first_name, last_name FROM users WHERE id = $1',
      [claims.sub],
    );
    if (!u?.staff_role) throw errors.forbidden('not_staff', 'This console is for PayLab staff only.');
    const allowed = this.reflector.getAllAndOverride<string[] | undefined>(STAFF_ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (allowed && !allowed.includes(u.staff_role) && u.staff_role !== 'super_admin') throw errors.forbidden('role_not_allowed', `Your staff role (${u.staff_role}) cannot do this.`);
    req.staff = { userId: claims.sub, role: u.staff_role, name: `${u.first_name} ${u.last_name}` };
    return true;
  }
}

class MerchantStatusDto {
  @IsIn(['active', 'restricted', 'suspended']) status: 'active' | 'restricted' | 'suspended';
  @IsString() @MaxLength(500) note: string;
}

class ResolveReviewDto {
  @IsIn(['accept', 'refund']) action: 'accept' | 'refund';
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}

const modeOf = (m?: string) => (m === 'live' ? 'live' : 'test');

/** PayLab's internal admin console. */
@Controller('admin')
@UseGuards(StaffGuard)
export class AdminController {
  constructor(
    private readonly db: DbService,
    private readonly ledger: LedgerService,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
    private readonly events: EventsService,
  ) {}

  @Get('me')
  me(@Req() req: StaffRequest) {
    return req.staff;
  }

  @Get('overview')
  async overview(@Query('mode') m?: string) {
    const mode = modeOf(m);
    const today = await this.db.one<{ total: string; count: string; fees: string }>(
      `SELECT COALESCE(SUM(amount_received),0) AS total, COUNT(*) AS count, COALESCE(SUM(fee),0) AS fees FROM payments
        WHERE mode = $1 AND paid_at >= date_trunc('day', now() AT TIME ZONE 'Africa/Lagos') AT TIME ZONE 'Africa/Lagos'`,
      [mode],
    );
    const rate = await this.db.one<{ ok: string; done: string }>(
      `SELECT COUNT(*) FILTER (WHERE paid_at IS NOT NULL) AS ok, COUNT(*) FILTER (WHERE status NOT IN ('pending','processing')) AS done
         FROM payments WHERE mode = $1 AND created_at > now() - interval '1 day'`,
      [mode],
    );
    const counts = await this.db.one<Record<string, string>>(
      `SELECT (SELECT COUNT(*) FROM businesses WHERE status = 'active') AS active,
              (SELECT COUNT(*) FROM businesses WHERE status = 'pending_kyc') AS pending_kyc,
              (SELECT COUNT(*) FROM businesses) AS merchants,
              (SELECT COUNT(*) FROM payments WHERE status = 'requires_review' AND mode = $1) AS reviews,
              (SELECT COUNT(*) FROM payouts WHERE status = 'processing' AND mode = $1) AS payouts_processing,
              (SELECT COUNT(*) FROM webhook_deliveries WHERE status = 'pending' AND attempts > 0) AS webhooks_retrying,
              (SELECT COUNT(*) FROM webhook_deliveries WHERE status = 'failed') AS webhooks_failed`,
      [mode],
    );
    const hourly = await this.db.query<{ hour: number; total: string }>(
      `SELECT h AS hour, COALESCE(SUM(p.amount_received),0) AS total
         FROM generate_series(0, 23) h
         LEFT JOIN payments p ON p.mode = $1 AND p.paid_at >= date_trunc('day', now() AT TIME ZONE 'Africa/Lagos') AT TIME ZONE 'Africa/Lagos'
              AND EXTRACT(hour FROM p.paid_at AT TIME ZONE 'Africa/Lagos') = h
        GROUP BY h ORDER BY h`,
      [mode],
    );
    const done = Number(rate?.done ?? 0);
    return {
      mode,
      processed_today: Number(today?.total ?? 0),
      payments_today: Number(today?.count ?? 0),
      fees_today: Number(today?.fees ?? 0),
      success_rate: done ? Math.round((Number(rate!.ok) / done) * 1000) / 10 : null,
      fee_revenue_total: await this.ledger.platformBalance(mode, 'fee_revenue'),
      bank_settlement_balance: await this.ledger.platformBalance(mode, 'bank_settlement'),
      merchants: Number(counts?.merchants ?? 0),
      active_merchants: Number(counts?.active ?? 0),
      pending_kyc: Number(counts?.pending_kyc ?? 0),
      open_reviews: Number(counts?.reviews ?? 0),
      payouts_processing: Number(counts?.payouts_processing ?? 0),
      webhooks_retrying: Number(counts?.webhooks_retrying ?? 0),
      webhooks_failed: Number(counts?.webhooks_failed ?? 0),
      hourly: hourly.map((h) => ({ hour: Number(h.hour), amount: Number(h.total) })),
    };
  }

  @Get('merchants')
  async merchants(@Query('mode') m?: string) {
    const rows = await this.db.query(
      `SELECT b.id, b.name, b.industry, b.status, b.kyc_tier, b.created_at,
              (SELECT u.first_name || ' ' || u.last_name FROM memberships mm JOIN users u ON u.id = mm.user_id WHERE mm.business_id = b.id AND mm.role = 'owner' LIMIT 1) AS owner,
              COALESCE(SUM(p.amount_received) FILTER (WHERE p.paid_at > now() - interval '30 days'), 0) AS volume_30d,
              COUNT(p.id) FILTER (WHERE p.paid_at > now() - interval '30 days') AS payments_30d
         FROM businesses b LEFT JOIN payments p ON p.business_id = b.id AND p.mode = $1
        GROUP BY b.id ORDER BY b.created_at DESC LIMIT 500`,
      [modeOf(m)],
    );
    return { data: rows.map((r) => ({ ...r, volume_30d: Number(r.volume_30d), payments_30d: Number(r.payments_30d) })) };
  }

  @Post('merchants/:id/status')
  @HttpCode(200)
  @StaffRoles('compliance')
  async setStatus(@Param('id') id: string, @Body() dto: MerchantStatusDto, @Req() req: StaffRequest) {
    const r = await this.db.one('UPDATE businesses SET status = $2 WHERE id = $1 RETURNING id, name, status', [id, dto.status]);
    if (!r) throw errors.notFound('merchant_not_found', 'No merchant with this ID.');
    await this.audit.record({ actorType: 'staff', actorId: req.staff!.userId, businessId: id, action: `merchant.${dto.status}`, target: r.name, ip: clientIp(req), details: { note: dto.note } });
    return r;
  }

  @Get('transactions')
  async transactions(@Query('mode') m?: string, @Query('status') status?: string) {
    const rows = await this.db.query(
      `SELECT p.*, b.name AS merchant FROM payments p JOIN businesses b ON b.id = p.business_id
        WHERE p.mode = $1 AND ($2::text IS NULL OR p.status = $2) ORDER BY p.id DESC LIMIT 200`,
      [modeOf(m), status ?? null],
    );
    return { data: rows.map((r) => ({ ...S.payment(r), merchant: r.merchant })) };
  }

  @Get('payouts')
  async payouts(@Query('mode') m?: string) {
    const rows = await this.db.query(
      `SELECT po.*, b.name AS merchant FROM payouts po JOIN businesses b ON b.id = po.business_id WHERE po.mode = $1 ORDER BY po.id DESC LIMIT 200`,
      [modeOf(m)],
    );
    return { data: rows.map((r) => ({ ...S.payout(r), merchant: r.merchant })) };
  }

  @Get('reviews')
  async reviews(@Query('mode') m?: string) {
    const rows = await this.db.query(
      `SELECT p.*, b.name AS merchant FROM payments p JOIN businesses b ON b.id = p.business_id
        WHERE p.mode = $1 AND p.status = 'requires_review' ORDER BY p.updated_at DESC LIMIT 200`,
      [modeOf(m)],
    );
    return { data: rows.map((r) => ({ ...S.payment(r), merchant: r.merchant })) };
  }

  /**
   * Decide a held payment. Accept: the held money becomes the merchant's (minus our fee).
   * Refund: the held money goes back to the sender.
   */
  @Post('reviews/:paymentId')
  @HttpCode(200)
  @StaffRoles('compliance', 'operations')
  async resolveReview(@Param('paymentId') paymentId: string, @Body() dto: ResolveReviewDto, @Req() req: StaffRequest) {
    const result = await this.db.tx(async (c) => {
      const p = (await c.query(`SELECT * FROM payments WHERE id = $1 FOR UPDATE`, [paymentId])).rows[0];
      if (!p || p.status !== 'requires_review') throw errors.conflict('not_in_review', 'This payment is not waiting for review.');
      const held = Number(p.amount_received);
      if (dto.action === 'accept') {
        const fee = Math.min(Math.round(held * 0.01), 100_000);
        await this.ledger.post({ mode: p.mode, eventType: 'review.accepted', sourceId: p.id, lines: [
          { account: { businessId: p.business_id, kind: 'merchant_reserve' }, direction: 'debit', amount: held },
          { account: { businessId: p.business_id, kind: 'merchant_pending' }, direction: 'credit', amount: held - fee },
          ...(fee ? [{ account: { businessId: null, kind: 'fee_revenue' as const }, direction: 'credit' as const, amount: fee }] : []),
        ] }, c);
        const r = (await c.query(`UPDATE payments SET status = 'succeeded', fee = $2, channel = 'bank_transfer', paid_at = now(), updated_at = now() WHERE id = $1 RETURNING *`, [p.id, fee])).rows[0];
        const body = S.payment(r);
        await this.events.emit(p.business_id, p.mode, 'payment.succeeded', body, c);
        return body;
      }
      // Refund to the sender: the money leaves through the payout clearing account.
      await this.ledger.post({ mode: p.mode, eventType: 'review.refunded', sourceId: p.id, lines: [
        { account: { businessId: p.business_id, kind: 'merchant_reserve' }, direction: 'debit', amount: held },
        { account: { businessId: null, kind: 'bank_settlement' }, direction: 'credit', amount: held },
      ] }, c);
      const r = (await c.query(`UPDATE payments SET status = 'failed', failure_reason = 'returned_to_sender', updated_at = now() WHERE id = $1 RETURNING *`, [p.id])).rows[0];
      return S.payment(r);
    });
    await this.audit.record({ actorType: 'staff', actorId: req.staff!.userId, action: `review.${dto.action}`, target: paymentId, ip: clientIp(req), details: { note: dto.note ?? null } });
    return result;
  }

  @Get('ledger')
  async ledgerView(@Query('mode') m?: string) {
    const mode = modeOf(m);
    const accounts = await this.db.query(
      `SELECT a.id, a.kind, a.normal_side, a.business_id, b.name AS business, lb.net_debit
         FROM ledger_accounts a JOIN ledger_balances lb ON lb.account_id = a.id LEFT JOIN businesses b ON b.id = a.business_id
        WHERE a.mode = $1 ORDER BY a.business_id NULLS FIRST, a.kind`,
      [mode],
    );
    const journal = await this.db.query(
      `SELECT e.id, e.event_type, e.source_id, e.memo, e.created_at,
              json_agg(json_build_object('kind', a.kind, 'business', a.business_id, 'direction', p.direction, 'amount', p.amount) ORDER BY p.id) AS lines
         FROM journal_entries e JOIN ledger_postings p ON p.entry_id = e.id JOIN ledger_accounts a ON a.id = p.account_id
        WHERE e.mode = $1 GROUP BY e.id ORDER BY e.created_at DESC LIMIT 50`,
      [mode],
    );
    const mismatches = await this.ledger.verifyBalances();
    const total = accounts.reduce((s, a) => s + Number(a.net_debit), 0);
    return {
      balanced: total === 0 && mismatches.length === 0,
      accounts: accounts.map((a) => ({ ...a, balance: a.normal_side === 'debit' ? Number(a.net_debit) : 0 - Number(a.net_debit), net_debit: undefined })),
      journal,
      mismatches,
    };
  }

  @Get('webhooks')
  async webhooks() {
    const rows = await this.db.query(
      `SELECT w.id, w.url, w.mode, w.active, b.name AS merchant,
              COUNT(d.id) FILTER (WHERE d.created_at > now() - interval '1 day') AS sent_24h,
              COUNT(d.id) FILTER (WHERE d.created_at > now() - interval '1 day' AND d.status = 'delivered' AND d.attempts = 1) AS first_try_24h,
              COUNT(d.id) FILTER (WHERE d.status = 'pending' AND d.attempts > 0) AS retrying,
              (SELECT last_error FROM webhook_deliveries x WHERE x.endpoint_id = w.id AND x.last_error IS NOT NULL ORDER BY x.created_at DESC LIMIT 1) AS last_error
         FROM webhook_endpoints w JOIN businesses b ON b.id = w.business_id LEFT JOIN webhook_deliveries d ON d.endpoint_id = w.id
        GROUP BY w.id, b.name ORDER BY b.name`,
    );
    return { data: rows.map((r) => ({ ...r, sent_24h: Number(r.sent_24h), first_try_24h: Number(r.first_try_24h), retrying: Number(r.retrying) })) };
  }

  @Post('webhooks/:endpointId/replay')
  @HttpCode(200)
  @StaffRoles('operations')
  async replay(@Param('endpointId') endpointId: string, @Req() req: StaffRequest) {
    const r = await this.db.query(
      `UPDATE webhook_deliveries SET status = 'pending', next_attempt_at = now() WHERE endpoint_id = $1 AND status IN ('pending', 'failed') RETURNING id`,
      [endpointId],
    );
    await this.audit.record({ actorType: 'staff', actorId: req.staff!.userId, action: 'webhooks.replayed', target: endpointId, ip: clientIp(req), details: { count: r.length } });
    return { queued: r.length };
  }

  @Get('audit')
  async auditLog() {
    const rows = await this.db.query<{ id: string; actor_type: string; actor_id: string | null; action: string; target: string | null; ip: string | null; created_at: string; prev_hash: string; hash: string; actor_name: string | null }>(
      `SELECT a.id, a.actor_type, a.actor_id, a.action, a.target, a.ip, a.created_at, a.prev_hash, a.hash,
              u.first_name || ' ' || u.last_name AS actor_name
         FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT 200`,
    );
    const chain = await this.db.query<{ prev_hash: string; hash: string }>('SELECT prev_hash, hash FROM audit_logs ORDER BY id');
    let intact = true;
    for (let i = 1; i < chain.length; i++) if (chain[i].prev_hash !== chain[i - 1].hash) intact = false;
    return { chain_intact: intact, data: rows.map(({ prev_hash: _p, hash: _h, ...r }) => (void _p, void _h, r)) };
  }

  @Get('staff')
  async staff() {
    const data = await this.db.query(`SELECT id, first_name, last_name, email, staff_role, totp_enabled FROM users WHERE staff_role IS NOT NULL ORDER BY created_at`);
    return { data };
  }
}
