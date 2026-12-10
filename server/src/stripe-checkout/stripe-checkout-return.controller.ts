// System-managed by the configure_stripe_payments tool. Do not edit -- call the tool again instead.
// Where Stripe sends the buyer after paying or cancelling. Stripe accepts only web URLs, so this page asks Stripe for
// the real status and redirects into the app (<scheme>://checkout?status=...): PAYMENTS_APP_SCHEME for React Native,
// the lowercased IOS_BUNDLE_ID for Swift apps. The checkout's state is read from Stripe and stored on the way, so
// the order reads paid as the buyer lands, without waiting for the webhook.
import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { StripeCheckoutService } from './stripe-checkout.service';

@Controller('payments/return')
export class StripeCheckoutReturnController {
  constructor(private readonly payments: StripeCheckoutService) {}

  @Get()
  async handle(@Query('session_id') sessionId: string | undefined, @Query('order') order: string | undefined,
               @Query('cancelled') cancelled: string | undefined, @Query('client') client: string | undefined, @Res() res: Response) {
    let status = 'cancelled';
    let orderId = order || '';
    if (!cancelled && sessionId) {
      try {
        const result = await this.payments.checkoutReturn(sessionId);
        orderId = result?.orderId || '';
        status = result?.status || 'pending';
      } catch {
        status = 'pending';
      }
    }
    const scheme = process.env.PAYMENTS_APP_SCHEME || (process.env.IOS_BUNDLE_ID || '').trim().toLowerCase();
    const query = `status=${encodeURIComponent(status)}&order=${encodeURIComponent(orderId)}`;
    if (client === 'web') return res.redirect(302, `/compte.html?commande=${encodeURIComponent(orderId)}&retour=paiement`);
    if (scheme && /^[a-z][a-z0-9+.-]*$/.test(scheme) && !['http', 'https', 'javascript', 'data', 'file'].includes(scheme)) return res.redirect(302, `${scheme}://checkout?${query}`);
    res.type('html').send('<p>You can close this page and return to the app.</p>');
  }
}
