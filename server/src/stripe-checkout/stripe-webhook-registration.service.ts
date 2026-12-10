// System-managed by the configure_stripe_payments tool. Do not edit -- call the tool again instead.
// Registers this app's own Stripe webhook, so the owner only adds STRIPE_SECRET_KEY. On start (and before a checkout
// or a webhook call, until it succeeds) the DEPLOYED backend creates an endpoint for its own address with the
// events the checkout needs, tagged as the app's, and keeps the signing secret -- Stripe returns it only at creation --
// in StripeWebhookEndpoint. A preview backend never registers (its address is temporary). Webhooks the owner made by
// hand are never touched; STRIPE_WEBHOOK_SECRET, if set, is accepted as well.
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';

const WEBHOOK_EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  'checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed',
  'checkout.session.expired', 'charge.refunded', 'charge.dispute.created', 'charge.dispute.updated',
  'charge.dispute.closed',
];
const MANAGED_BY = 'ocadre-stripe-checkout';
// One registration at a time across every instance of the backend: two starting together would otherwise each
// delete the other's new endpoint.
const REGISTRATION_LOCK = 734001;
// How long a "ready" answer is trusted before the endpoint is looked up again: an owner can delete or disable it in
// the Stripe dashboard at any time, and a payment Stripe cannot report would never mark its order paid.
const READY_RECHECK_MS = 10 * 60 * 1000;

export type WebhookStatus = {
  state: 'ready' | 'no_key' | 'preview' | 'failed';
  mode?: 'test' | 'live';
  detail?: string;
};

@Injectable()
export class StripeWebhookRegistration implements OnApplicationBootstrap {
  private readonly logger = new Logger(StripeWebhookRegistration.name);
  private running: Promise<WebhookStatus> | null = null;
  private ready: WebhookStatus | null = null;
  private readyAt = 0;

  constructor(private readonly prisma: PrismaService) {}

  configured(): boolean {
    return !!this.mode() && (!!this.manualSecret() || this.ready?.state === 'ready');
  }

  onApplicationBootstrap(): void {
    void this.ensure();
  }

  /** Whether Stripe can report payments to this backend; registers the webhook when it is not there yet. */
  async ensure(): Promise<WebhookStatus> {
    if (this.manualSecret()) return { state: 'ready', mode: this.mode() };
    if (process.env.STRIPE_AUTO_REGISTER !== 'true') {
      return this.mode() ? { state: 'failed', mode: this.mode(), detail: 'Configurez STRIPE_WEBHOOK_SECRET après avoir créé le webhook Stripe.' } : { state: 'no_key' };
    }
    if (this.ready && this.ready.mode === this.mode() && Date.now() - this.readyAt < READY_RECHECK_MS) return this.ready;
    if (!this.running) {
      this.running = this.register().finally(() => {
        this.running = null;
      });
    }
    let status = await this.running;
    // A webhook the owner registered by hand works too: Stripe refused the automatic registration (a restricted key,
    // say), the setup steps then ask for STRIPE_WEBHOOK_SECRET, and with it set checkout must open.
    if (status.state === 'failed' && this.manualSecret()) status = { state: 'ready', mode: status.mode };
    this.ready = status.state === 'ready' ? status : null;
    this.readyAt = Date.now();
    return status;
  }

  /** The signing secrets a webhook call may be signed with: the owner's STRIPE_WEBHOOK_SECRET and the app's own. */
  async secrets(): Promise<string[]> {
    const secrets: string[] = [];
    const manual = this.manualSecret();
    if (manual) secrets.push(manual);
    const url = this.webhookUrl();
    if (url && this.mode()) {
      const rows = await this.prisma.stripeWebhookEndpoint.findMany({ where: { url, livemode: this.mode() === 'live' } });
      secrets.push(...rows.map((row) => row.secret));
    }
    return secrets;
  }

  /** The owner's own STRIPE_WEBHOOK_SECRET, or null. A placeholder counts as unset: anyone who guessed it could sign a
   *  fake "paid" event. */
  private manualSecret(): string | null {
    const manual = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    return /^whsec_[A-Za-z0-9]{20,}$/.test(manual) && !/placeholder|your|xxx|example|dummy/i.test(manual) ? manual : null;
  }

  private mode(): 'test' | 'live' | undefined {
    const key = (process.env.STRIPE_SECRET_KEY || '').trim();
    if (!/^(sk|rk)[a-z]{0,2}_(test|live)_[A-Za-z0-9]{20,}$/.test(key)) return undefined;
    return key.includes('_live_') ? 'live' : 'test';
  }

  private webhookUrl(): string | null {
    const origin = (process.env.APP_ORIGIN || '').replace(/\/+$/, '');
    if (!/^https:\/\//.test(origin) || /\.preview\./.test(origin)) return null;
    return `${origin}/api/webhooks/stripe`;
  }

  private async register(): Promise<WebhookStatus> {
    const mode = this.mode();
    if (!mode) return { state: 'no_key' };
    const url = this.webhookUrl();
    if (!url) return { state: 'preview', mode };
    const livemode = mode === 'live';
    const stripe = new Stripe((process.env.STRIPE_SECRET_KEY || '').trim());
    const appId = (process.env.PAYMENTS_APP_ID || '').trim();
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(${REGISTRATION_LOCK})::text`;
        const row = await tx.stripeWebhookEndpoint.findUnique({ where: { url_livemode: { url, livemode } } });
        if (row) {
          const endpoint = await stripe.webhookEndpoints.retrieve(row.endpointId).catch((error: unknown) => {
            if (error instanceof Stripe.errors.StripeError && error.code === 'resource_missing') return null;
            throw error;
          });
          if (endpoint && endpoint.url === url) {
            // Still ours: put back anything the owner switched off or removed, keeping its signing secret.
            if (endpoint.status !== 'enabled' || WEBHOOK_EVENTS.some((e) => !endpoint.enabled_events.includes(e))) {
              await stripe.webhookEndpoints.update(endpoint.id, { disabled: false, enabled_events: WEBHOOK_EVENTS });
            }
            return { state: 'ready', mode } as WebhookStatus;
          }
          await tx.stripeWebhookEndpoint.delete({ where: { id: row.id } });
        }
        // Our own leftovers -- an endpoint whose secret was lost, or one for this app's earlier address -- go, so
        // exactly one endpoint delivers this app's events.
        for await (const endpoint of stripe.webhookEndpoints.list({ limit: 100 })) {
          if (endpoint.metadata?.managed_by === MANAGED_BY
              && (endpoint.url === url || (appId !== '' && endpoint.metadata?.app_id === appId))) {
            await stripe.webhookEndpoints.del(endpoint.id);
          }
        }
        const created = await stripe.webhookEndpoints.create({
          url,
          enabled_events: WEBHOOK_EVENTS,
          api_version: Stripe.API_VERSION as Stripe.WebhookEndpointCreateParams.ApiVersion,
          description: 'Order payments for this app (created by the app)',
          metadata: { managed_by: MANAGED_BY, app_id: appId },
        });
        if (!created.secret) throw new Error('Stripe did not return the webhook signing secret');
        await tx.stripeWebhookEndpoint.create({
          data: { url, livemode, endpointId: created.id, secret: created.secret },
        });
        this.logger.log(`Registered the Stripe webhook ${created.id} (${mode} mode) for ${url}`);
        return { state: 'ready', mode } as WebhookStatus;
      }, { timeout: 60000, maxWait: 60000 });
    } catch (error) {
      this.logger.error('Could not register the Stripe webhook', error instanceof Error ? error.stack : String(error));
      return { state: 'failed', mode, detail: this.reason(error) };
    }
  }

  /** Why registration failed, in words fit for the owner; Stripe's own message stays in the log. */
  private reason(error: unknown): string {
    if (error instanceof Stripe.errors.StripeAuthenticationError) return 'Stripe did not accept STRIPE_SECRET_KEY';
    if (error instanceof Stripe.errors.StripePermissionError) {
      return 'STRIPE_SECRET_KEY may not manage webhooks (use the secret key, not a restricted key)';
    }
    if (error instanceof Stripe.errors.StripeInvalidRequestError && /limit|maximum/i.test(error.message)) {
      return 'the Stripe account has the most webhooks it allows; delete an unused one in the Stripe dashboard';
    }
    return 'the app could not register its Stripe webhook';
  }
}
