import { Controller, Get, Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DbService } from './db/db.service';
import { LedgerService } from './ledger/ledger.service';
import { KeysService } from './keys/keys.service';
import { AuditService } from './common/audit.service';
import { AuthService } from './auth/auth.service';
import { AuthController } from './auth/auth.controller';
import { DashboardController } from './dashboard/dashboard.controller';
import { V1Controller } from './v1/v1.controller';
import { ApiKeyGuard, SessionGuard } from './common/guards';
import { IdempotencyInterceptor, RequestLogInterceptor } from './common/interceptors';
import { config } from './config';
import { EventsService } from './events/events.service';
import { EmailService } from './email/email.service';
import { SimulatorBank } from './bank/bank.adapter';
import { PaymentsService } from './payments/payments.service';
import { PayoutsService } from './payouts/payouts.service';
import { CheckoutController } from './payments/checkout.controller';
import { WorkerService } from './worker/worker.service';
import { LinksService } from './payments/links.service';
import { DashboardDataController } from './dashboard/data.controller';
import { AdminController, StaffGuard } from './admin/admin.controller';

@Controller()
class HealthController {
  constructor(private readonly db: DbService) {}

  @Get('health')
  async health() {
    await this.db.query('SELECT 1');
    return { status: 'ok', mode: 'simulation' };
  }
}

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({ useFactory: () => ({ secret: config.jwtSecret, signOptions: { algorithm: 'HS256', issuer: 'paylab' }, verifyOptions: { algorithms: ['HS256'], issuer: 'paylab' } }) }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
  ],
  controllers: [HealthController, AuthController, DashboardController, DashboardDataController, AdminController, V1Controller, CheckoutController],
  providers: [
    DbService,
    LedgerService,
    KeysService,
    AuditService,
    AuthService,
    EventsService,
    EmailService,
    SimulatorBank,
    PaymentsService,
    PayoutsService,
    WorkerService,
    LinksService,
    StaffGuard,
    ApiKeyGuard,
    SessionGuard,
    IdempotencyInterceptor,
    RequestLogInterceptor,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
  exports: [DbService, LedgerService, KeysService, AuditService, EventsService, PaymentsService, PayoutsService],
})
export class AppModule {}
