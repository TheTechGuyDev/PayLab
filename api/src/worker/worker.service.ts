import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { EventsService } from '../events/events.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { EmailService } from '../email/email.service';

/**
 * Background jobs, run inside the API process (fine for one machine; move to a
 * separate worker with a queue once there are several machines).
 * - every 3 s: deliver due webhooks
 * - every 5 s: send queued emails (receipts)
 * - every 15 s: resolve simulated bank timeouts, expire unpaid payments, check payouts
 * - daily at 17:00 Lagos: settle merchants
 */
@Injectable()
export class WorkerService implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger('Worker');
  private timers: NodeJS.Timeout[] = [];
  private lastSettlementDay = '';
  private busy = new Set<string>();

  constructor(
    private readonly events: EventsService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
    private readonly email: EmailService,
  ) {}

  onModuleInit() {
    if (process.env.WORKER === 'off' || process.env.NODE_ENV === 'test') return;
    this.every('webhooks', 3_000, () => this.events.dispatchDue());
    this.every('email', 5_000, () => this.email.dispatchDue());
    this.every('sweeps', 15_000, async () => {
      await this.payments.sweep();
      await this.payouts.sweep();
    });
    this.every('settlement', 60_000, () => this.maybeSettle());
    this.log.log('background jobs started');
  }

  private every(name: string, ms: number, fn: () => Promise<unknown>) {
    this.timers.push(
      setInterval(async () => {
        if (this.busy.has(name)) return; // never overlap the same job
        this.busy.add(name);
        try {
          await fn();
        } catch (err) {
          this.log.error(`${name}: ${err instanceof Error ? err.message : err}`);
        } finally {
          this.busy.delete(name);
        }
      }, ms),
    );
  }

  private async maybeSettle() {
    const lagos = new Date(Date.now() + 60 * 60_000); // UTC+1, no daylight saving
    const day = lagos.toISOString().slice(0, 10);
    if (lagos.getUTCHours() !== 17 || this.lastSettlementDay === day) return;
    this.lastSettlementDay = day;
    const res = await this.payouts.runSettlements('test');
    this.log.log(`settled ${res.data.length} merchants`);
  }

  onApplicationShutdown() {
    this.timers.forEach(clearInterval);
  }
}
