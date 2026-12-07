import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DbService } from '../db/db.service';
import { PaymentsService } from './payments.service';
import { newId } from '../common/ids';
import { errors } from '../common/errors';
import { MAX_AMOUNT, MIN_AMOUNT } from '../common/fees';
import type { ApiContext } from '../common/context';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

/** Payment links: a shareable page that creates a payment when a customer fills it in. */
@Injectable()
export class LinksService {
  constructor(
    private readonly db: DbService,
    private readonly payments: PaymentsService,
  ) {}

  private serialize(l: Row, stats?: { payments: number; collected: number }) {
    return {
      id: l.id,
      object: 'payment_link',
      slug: l.slug,
      name: l.name,
      description: l.description,
      amount: l.amount === null ? null : Number(l.amount),
      active: l.active,
      mode: l.mode,
      payments: stats?.payments ?? 0,
      collected: stats?.collected ?? 0,
      created_at: iso(l.created_at),
    };
  }

  async create(api: ApiContext, input: { name: string; amount?: number | null; description?: string }) {
    const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40) || 'pay'}-${randomBytes(3).toString('hex')}`;
    const l = await this.db.one(
      `INSERT INTO payment_links (id, business_id, mode, slug, name, description, amount) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [newId('pl'), api.businessId, api.mode, slug, input.name, input.description ?? null, input.amount ?? null],
    );
    return this.serialize(l!);
  }

  async list(api: ApiContext) {
    const rows = await this.db.query(
      `SELECT l.*,
              (SELECT COUNT(*) FROM payments p WHERE p.metadata->>'payment_link' = l.id AND p.paid_at IS NOT NULL) AS paid_count,
              (SELECT COALESCE(SUM(amount_received),0) FROM payments p WHERE p.metadata->>'payment_link' = l.id AND p.paid_at IS NOT NULL) AS collected
         FROM payment_links l WHERE l.business_id = $1 AND l.mode = $2 ORDER BY l.id DESC`,
      [api.businessId, api.mode],
    );
    return { data: rows.map((r) => this.serialize(r, { payments: Number(r.paid_count), collected: Number(r.collected) })) };
  }

  async setActive(api: ApiContext, id: string, active: boolean) {
    const l = await this.db.one('UPDATE payment_links SET active = $4 WHERE id = $1 AND business_id = $2 AND mode = $3 RETURNING *', [id, api.businessId, api.mode, active]);
    if (!l) throw errors.notFound('payment_link_not_found', 'No payment link with this ID.');
    return this.serialize(l);
  }

  private async bySlug(slug: string) {
    if (!/^[a-z0-9-]{3,60}$/.test(slug)) throw errors.notFound('payment_link_not_found', 'This payment link does not exist.');
    const l = await this.db.one(`SELECT l.*, b.name AS business_name, b.status AS business_status FROM payment_links l JOIN businesses b ON b.id = l.business_id WHERE l.slug = $1`, [slug]);
    if (!l) throw errors.notFound('payment_link_not_found', 'This payment link does not exist.');
    return l;
  }

  /** Public view for the payment link page. */
  async publicView(slug: string) {
    const l = await this.bySlug(slug);
    return { slug: l.slug, name: l.name, description: l.description, amount: l.amount === null ? null : Number(l.amount), active: l.active && l.business_status !== 'suspended', merchant: l.business_name, mode: l.mode };
  }

  /** A customer filled in the link page: create the payment and hand back its ID for checkout. */
  async pay(slug: string, input: { email: string; name?: string; amount?: number }) {
    const l = await this.bySlug(slug);
    if (!l.active || l.business_status === 'suspended') throw errors.unprocessable('payment_link_inactive', 'This payment link has been turned off.');
    const amount = l.amount === null ? input.amount : Number(l.amount);
    if (!amount || amount < MIN_AMOUNT || amount > MAX_AMOUNT) throw errors.invalid('invalid_amount', 'Enter an amount of at least ₦100.', 'amount');
    const api: ApiContext = { businessId: l.business_id, mode: l.mode, keyId: `link:${l.id}` };
    const payment = await this.payments.createPayment(api, { amount, email: input.email, metadata: { payment_link: l.id, customer_name: input.name ?? null } });
    return { payment: payment.id };
  }
}
