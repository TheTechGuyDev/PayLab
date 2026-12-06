import { Controller, Get, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiKeyGuard } from '../common/guards';
import { IdempotencyInterceptor, RequestLogInterceptor } from '../common/interceptors';
import { Api, type ApiContext } from '../common/context';
import { LedgerService } from '../ledger/ledger.service';
import { BANKS } from './banks';

/** Public API, authenticated with a secret key. Payments, payouts and accounts arrive in Phases 5 and 6. */
@Controller('v1')
@UseGuards(ApiKeyGuard)
@UseInterceptors(RequestLogInterceptor, IdempotencyInterceptor)
export class V1Controller {
  constructor(private readonly ledger: LedgerService) {}

  @Get('balance')
  async balance(@Api() api: ApiContext) {
    return { ...(await this.ledger.balances(api.businessId, api.mode)), mode: api.mode };
  }

  @Get('banks')
  banks() {
    return { data: BANKS };
  }
}
