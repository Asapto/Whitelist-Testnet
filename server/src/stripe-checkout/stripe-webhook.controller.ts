// System-managed by the configure_stripe_payments tool. Do not edit -- call the tool again instead.
// Stripe's webhook. It FAILS CLOSED: until the app has registered its webhook (or STRIPE_WEBHOOK_SECRET is set) every
// call is refused, and every event's signature is checked against the raw request body (main.ts must create the app
// with { rawBody: true }). GET .../status says whether payments can work, for the platform; it holds no secrets.
import {
  BadRequestException, Controller, Get, Headers, HttpCode, Logger, Post, Req, ServiceUnavailableException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import Stripe from 'stripe';
import { StripeCheckoutService } from './stripe-checkout.service';
import { StripeWebhookRegistration } from './stripe-webhook-registration.service';

const THIN_EVENT_MESSAGE = 'This webhook uses the "Thin" event payload. Recreate it in the Stripe dashboard with the '
  + '"Snapshot" payload, or orders are never marked paid.';

@Controller('webhooks/stripe')
export class StripeWebhookController {
  private readonly logger = new Logger(StripeWebhookController.name);

  constructor(private readonly payments: StripeCheckoutService, private readonly webhooks: StripeWebhookRegistration) {}

  @Get('status')
  async status() {
    // A public readiness read must never create external webhook registrations.
    return { configured: this.webhooks.configured() };
  }

  @Post()
  @HttpCode(200)
  async handle(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') signature: string | undefined) {
    if (!signature || signature.length > 2000) throw new BadRequestException('Invalid Stripe signature');
    const secrets = await this.webhooks.secrets();
    if (secrets.length === 0) throw new ServiceUnavailableException('Payments are not set up yet');
    if (!req.rawBody) throw new ServiceUnavailableException('rawBody is not enabled in main.ts');
    // Verify the raw-body signature before inspecting any event-specific content.
    let event: Stripe.Event | undefined;
    for (const secret of secrets) {
      try {
        event = Stripe.webhooks.constructEvent(req.rawBody, signature || '', secret);
        break;
      } catch {
        // the next secret: the owner's own and the app's registered endpoint sign differently
      }
    }
    if (!event) throw new BadRequestException('Invalid Stripe signature');
    if (this.isThinEvent(req.rawBody)) {
      this.logger.warn('Received a Thin Stripe event; the webhook must be recreated with the Snapshot payload.');
      throw new BadRequestException(THIN_EVENT_MESSAGE);
    }
    await this.payments.applyEvent(event);
    return { received: true };
  }

  private isThinEvent(rawBody: Buffer): boolean {
    try {
      return (JSON.parse(rawBody.toString('utf8')) as { object?: string }).object === 'v2.core.event';
    } catch {
      return false;
    }
  }
}
