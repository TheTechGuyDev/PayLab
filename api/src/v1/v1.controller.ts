import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiKeyGuard } from '../common/guards';
import { IdempotencyInterceptor, RequestLogInterceptor } from '../common/interceptors';
import { Api, type ApiContext } from '../common/context';
import { errors } from '../common/errors';
import { LedgerService } from '../ledger/ledger.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import {
  CompletePaymentDto, CreateCustomerDto, CreatePaymentDto, CreateVirtualAccountDto, ListQueryDto, SimulateCreditDto,
} from '../payments/payments.dto';
import {
  BulkPayoutDto, CompletePayoutDto, CreatePayoutDto, CreateRefundDto, CreateSubaccountDto, ResolveAccountDto,
} from '../payouts/payouts.dto';
import { BANKS } from './banks';

/** Public API, authenticated with a secret key. Documented at /docs. */
@Controller('v1')
@UseGuards(ApiKeyGuard)
@UseInterceptors(RequestLogInterceptor, IdempotencyInterceptor)
export class V1Controller {
  constructor(
    private readonly ledger: LedgerService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
  ) {}

  /* Balance, banks and lookup */

  @Get('balance')
  async balance(@Api() api: ApiContext) {
    return { ...(await this.ledger.balances(api.businessId, api.mode)), mode: api.mode };
  }

  @Get('banks')
  banks() {
    return { data: BANKS };
  }

  @Post('accounts/resolve')
  @HttpCode(200)
  resolve(@Body() dto: ResolveAccountDto) {
    return this.payouts.resolveAccount(dto.bank_code, dto.account_number);
  }

  /* Payments */

  @Post('payments')
  createPayment(@Api() api: ApiContext, @Body() dto: CreatePaymentDto) {
    return this.payments.createPayment(api, dto);
  }

  @Get('payments')
  listPayments(@Api() api: ApiContext, @Query() q: ListQueryDto) {
    return this.payments.listPayments(api, q.limit ?? 20, q.cursor, q.status);
  }

  @Get('payments/verify/:reference')
  verify(@Api() api: ApiContext, @Param('reference') reference: string) {
    return this.payments.verify(api, reference);
  }

  @Get('payments/:id')
  getPayment(@Api() api: ApiContext, @Param('id') id: string) {
    return this.payments.getPayment(api, id);
  }

  /* Customers */

  @Post('customers')
  createCustomer(@Api() api: ApiContext, @Body() dto: CreateCustomerDto) {
    return this.payments.createCustomer(api, dto);
  }

  @Get('customers')
  listCustomers(@Api() api: ApiContext, @Query() q: ListQueryDto) {
    return this.payments.listCustomers(api, q.limit ?? 20, q.cursor);
  }

  @Get('customers/:id')
  getCustomer(@Api() api: ApiContext, @Param('id') id: string) {
    return this.payments.getCustomer(api, id);
  }

  /* Virtual accounts */

  @Post('virtual-accounts')
  createVirtualAccount(@Api() api: ApiContext, @Body() dto: CreateVirtualAccountDto) {
    return this.payments.createVirtualAccount(api, dto);
  }

  @Get('virtual-accounts')
  listVirtualAccounts(@Api() api: ApiContext, @Query() q: ListQueryDto) {
    return this.payments.listVirtualAccounts(api, q.limit ?? 20, q.cursor);
  }

  @Get('virtual-accounts/:id')
  getVirtualAccount(@Api() api: ApiContext, @Param('id') id: string) {
    return this.payments.getVirtualAccount(api, id);
  }

  @Get('virtual-accounts/:id/credits')
  credits(@Api() api: ApiContext, @Param('id') id: string, @Query() q: ListQueryDto) {
    return this.payments.listCredits(api, id, q.limit ?? 20, q.cursor);
  }

  /* Payouts */

  @Post('payouts')
  createPayout(@Api() api: ApiContext, @Body() dto: CreatePayoutDto) {
    return this.payouts.createPayout(api, dto);
  }

  @Post('payouts/bulk')
  bulk(@Api() api: ApiContext, @Body() dto: BulkPayoutDto) {
    return this.payouts.bulk(api, dto);
  }

  @Get('payouts')
  listPayouts(@Api() api: ApiContext, @Query() q: ListQueryDto) {
    return this.payouts.listPayouts(api, q.limit ?? 20, q.cursor, q.status);
  }

  @Get('payouts/:id')
  getPayout(@Api() api: ApiContext, @Param('id') id: string) {
    return this.payouts.getPayout(api, id);
  }

  /* Refunds */

  @Post('refunds')
  createRefund(@Api() api: ApiContext, @Body() dto: CreateRefundDto) {
    return this.payouts.createRefund(api, dto);
  }

  @Get('refunds')
  listRefunds(@Api() api: ApiContext, @Query() q: ListQueryDto) {
    return this.payouts.listRefunds(api, q.limit ?? 20, q.cursor);
  }

  @Get('refunds/:id')
  getRefund(@Api() api: ApiContext, @Param('id') id: string) {
    return this.payouts.getRefund(api, id);
  }

  /* Subaccounts and settlements */

  @Post('subaccounts')
  createSubaccount(@Api() api: ApiContext, @Body() dto: CreateSubaccountDto) {
    return this.payouts.createSubaccount(api, dto);
  }

  @Get('subaccounts')
  listSubaccounts(@Api() api: ApiContext) {
    return this.payouts.listSubaccounts(api);
  }

  @Get('settlements')
  listSettlements(@Api() api: ApiContext, @Query() q: ListQueryDto) {
    return this.payouts.listSettlements(api, q.limit ?? 20, q.cursor);
  }

  /* Sandbox (test mode only) */

  private testOnly(api: ApiContext) {
    if (api.mode !== 'test') throw errors.notFound('route_not_found', 'Sandbox endpoints only exist in test mode.');
  }

  @Post('test/virtual-accounts/:accountNumber/credit')
  async simulateCredit(@Api() api: ApiContext, @Param('accountNumber') accountNumber: string, @Body() dto: SimulateCreditDto) {
    this.testOnly(api);
    const res = await this.payments.receiveCredit(
      { accountNumber, amount: dto.amount, sessionId: `SIM${Date.now()}${Math.floor(Math.random() * 1e6)}`, senderName: dto.sender_name ?? 'Test Sender', senderBank: dto.sender_bank ?? 'PayLab Test Bank' },
      'test',
      api.businessId,
    );
    return { credited: true, credit: res.credit, payment: res.payment };
  }

  @Post('test/payments/:id/complete')
  @HttpCode(200)
  completePayment(@Api() api: ApiContext, @Param('id') id: string, @Body() dto: CompletePaymentDto) {
    this.testOnly(api);
    return this.payments.completeSimulated(api.businessId, api.mode, id, dto.outcome, dto.channel);
  }

  @Post('test/payouts/:id/complete')
  @HttpCode(200)
  completePayout(@Api() api: ApiContext, @Param('id') id: string, @Body() dto: CompletePayoutDto) {
    this.testOnly(api);
    return this.payouts.completeSimulated(api, id, dto.outcome);
  }

  @Post('test/settlements/run')
  @HttpCode(200)
  runSettlement(@Api() api: ApiContext) {
    this.testOnly(api);
    return this.payouts.runSettlements(api.mode, api.businessId);
  }
}
