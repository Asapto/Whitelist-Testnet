// System-managed by the configure_stripe_payments tool. Do not edit -- call the tool again instead.
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { StripeCheckoutReturnController } from './stripe-checkout-return.controller';
import { StripeCheckoutService } from './stripe-checkout.service';
import { StripeWebhookController } from './stripe-webhook.controller';
import { StripeWebhookRegistration } from './stripe-webhook-registration.service';

@Module({
  imports: [PrismaModule],
  controllers: [StripeWebhookController, StripeCheckoutReturnController],
  providers: [StripeCheckoutService, StripeWebhookRegistration],
  exports: [StripeCheckoutService],
})
export class StripeCheckoutModule {}
