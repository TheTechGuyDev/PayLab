import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { PaymentsService } from './payments.service';
import { LinksService } from './links.service';
import { errors } from '../common/errors';

class CheckoutSimulateDto {
  @IsIn(['paid', 'failed']) outcome: 'paid' | 'failed';
  @IsOptional() @IsIn(['bank_transfer', 'card']) channel?: 'bank_transfer' | 'card';
}

class LinkPayDto {
  @IsEmail() @MaxLength(254) email: string;
  @IsOptional() @IsString() @Length(1, 120) name?: string;
  @IsOptional() @IsInt() amount?: number;
}

/**
 * Used by the hosted checkout and payment link pages. No API key: the payment ID
 * (20 hard-to-guess characters) or the link slug is what the customer is given,
 * and only safe fields are returned.
 */
@Controller('checkout')
@Throttle({ default: { limit: 60, ttl: 60_000 } })
export class CheckoutController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly links: LinksService,
  ) {}

  @Get('payments/:id')
  view(@Param('id') id: string) {
    return this.payments.checkoutView(id);
  }

  /** Test mode only: the "I've sent the money" and card buttons on checkout. */
  @Post('payments/:id/simulate')
  @HttpCode(200)
  async simulate(@Param('id') id: string, @Body() dto: CheckoutSimulateDto) {
    const view = await this.payments.checkoutView(id);
    if (view.mode !== 'test') throw errors.notFound('route_not_found', 'Simulation is only available in test mode.');
    const business = await this.payments.businessOf(id);
    await this.payments.completeSimulated(business, 'test', id, dto.outcome === 'paid' ? 'succeeded' : 'failed', dto.channel ?? 'bank_transfer');
    return this.payments.checkoutView(id);
  }

  @Get('links/:slug')
  link(@Param('slug') slug: string) {
    return this.links.publicView(slug);
  }

  @Post('links/:slug/pay')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  pay(@Param('slug') slug: string, @Body() dto: LinkPayDto) {
    return this.links.pay(slug, dto);
  }
}
