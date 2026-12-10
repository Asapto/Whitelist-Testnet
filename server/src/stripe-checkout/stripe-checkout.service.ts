// System-managed by the configure_stripe_payments tool. Do not edit -- call the tool again instead.
// Stripe Checkout for goods and real-world services. Inject StripeCheckoutService in your own modules:
//   createCheckout({ orderId, userId, lineItems, orderTotalCents, discount? })  -- call it ONLY from YOUR POST
//                                                      /api/orders/:id/checkout (the order's Pay), with names and
//                                                      prices read from YOUR database and the order's stored total,
//                                                      so Stripe charges exactly that total (a lower total than the
//                                                      items is charged as a discount; a total that does not add up
//                                                      is refused);
//                                                      it returns { url } for startCheckout(). Every Pay of the same
//                                                      unpaid order closes the earlier checkout first, so it is
//                                                      never paid twice and a retry never makes a second order.
//   onPaymentChanged(handler)                       -- register once in onModuleInit(). Runs as handler(orderId,
//                                                      status, tx, firstPaid) once each time the order's payment
//                                                      status changes
//                                                      (again, whole, if a run did not complete -- its tx writes
//                                                      undone): it copies `status` onto the order WITH `tx`
//                                                      (tx.order.update(...)) -- the ONLY way an order becomes paid
//                                                      or refunded -- plus that status's other DATABASE writes, all
//                                                      with tx. firstPaid is true only on the change that first
//                                                      makes the order paid (or disputed, if a dispute is reported
//                                                      first): what a payment does once (empty the cart) keys on it,
//                                                      never on 'paid', which a won dispute reports again. Nothing
//                                                      that leaves the app here. One
//                                                      run per order at a time, inside the order's lock; a write
//                                                      made without tx is not covered by it.
//   afterPaymentChanged(name, handler)              -- register once in onModuleInit(), under a name of its own
//                                                      ('order-confirmation', used in its log lines). Runs as
//                                                      handler(orderId, status, firstPaid) right AFTER a change is
//                                                      saved (the order confirmation only on 'paid' with
//                                                      firstPaid), by the
//                                                      one request that saved it: what leaves the app goes here (a
//                                                      confirmation push or email). Best effort, like the push and
//                                                      email services themselves: at most once per change, never for
//                                                      a change that was not saved, and never tried again -- one that
//                                                      throws, or whose process stops, is logged and not sent. The
//                                                      order's payment status on its screens is what the buyer can
//                                                      always rely on. Runs for different changes of one order may
//                                                      finish in any order (a slow "paid" after a quick "refunded"):
//                                                      a message that must match the order now reads
//                                                      orderPaymentStatus(orderId) first. The webhook waits for it up
//                                                      to AFTER_HANDLERS_WAIT_MS, then answers while it finishes.
//   orderPaymentStatus(orderId)                     -- 'none' | 'pending' | 'paid' | 'disputed' | 'refunded' |
//                                                      'expired'. disputed: the buyer's bank is disputing the paid
//                                                      charge and Stripe has taken the money back for now -- do not
//                                                      ship it; paid again if the owner wins, refunded if they lose.
//   latestPayment(orderId)                          -- the newest payment row for an order screen.
import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import { StripeWebhookRegistration } from './stripe-webhook-registration.service';

export type CheckoutLineItem = { name: string; unitAmountCents: number; quantity: number; description?: string };
// Money off the whole order (a member or promo discount the order already applied), shown on Stripe's page by name.
export type CheckoutDiscount = { name: string; amountOffCents: number };
export type CheckoutRequest = {
  client?: 'web' | 'ios';
  orderId: string;
  userId: string;
  lineItems: CheckoutLineItem[];
  discount?: CheckoutDiscount;
  // The order's stored total: Stripe charges exactly this. Below the items total, the difference is the discount.
  orderTotalCents?: number;
  // The shop's currency, as the ISO code its prices are stored in ('eur', 'sek'); amounts are in its smallest unit.
  // This restaurant stores orders in euros; createCheckout verifies that same currency.
  currency?: string;
  customerEmail?: string;
};
type OrderHandler = (orderId: string, status: OrderPaymentStatus, tx: PrismaTx, firstPaid: boolean)
  => Promise<void> | void;
type AfterHandler = (orderId: string, status: OrderPaymentStatus, firstPaid: boolean) => Promise<void> | void;
const HANDLER_WAIT_MS = 20000;
// How long a request waits for the afterPaymentChanged handlers before it answers: Stripe holds the buyer's return to
// the app until the webhook answers (up to 10 s), so a slow push or email never holds them, and the handlers finish
// after the answer.
const AFTER_HANDLERS_WAIT_MS = 5000;
// What an order's checkouts add up to: refunded once any was, else disputed or paid as the paid one is, else the newest
// checkout's state.
export type OrderPaymentStatus = 'none' | 'pending' | 'paid' | 'disputed' | 'refunded' | 'expired';
// The transaction client of the app's generated Prisma client (any until it is generated), so the callbacks below
// compile under noImplicitAny before the client has CheckoutPayment (the break e2e 1824adfb2 hit in revenuecat.service.ts).
type PrismaTx = PrismaService['$transaction'] extends (fn: (tx: infer T) => Promise<unknown>, ...rest: any[]) => unknown
  ? T : any;
@Injectable()
export class StripeCheckoutService {
  private readonly logger = new Logger(StripeCheckoutService.name);
  private client: Stripe | null = null;
  private accountCountry: string | null | undefined = undefined;
  private readonly changedHandlers: OrderHandler[] = [];
  private readonly afterHandlers = new Map<string, AfterHandler>();

  constructor(private readonly prisma: PrismaService, private readonly webhooks: StripeWebhookRegistration) {}

  /** The Stripe client; refuses with 503 until a real STRIPE_SECRET_KEY is set (a placeholder counts as unset). */
  get stripe(): Stripe {
    const key = (process.env.STRIPE_SECRET_KEY || '').trim();
    if (!/^(sk|rk)[a-z]{0,2}_(test|live)_[A-Za-z0-9]{20,}$/.test(key)) {
      throw new ServiceUnavailableException(key.startsWith('pk_')
        ? 'Payments are not set up yet: STRIPE_SECRET_KEY is the publishable key (pk_...); use the secret key (sk_...)'
        : 'Payments are not set up yet: STRIPE_SECRET_KEY is missing or incomplete');
    }
    if (!this.client) this.client = new Stripe(key);
    return this.client;
  }

  onPaymentChanged(handler: OrderHandler): void {
    this.changedHandlers.push(handler);
  }

  afterPaymentChanged(name: string, handler: AfterHandler): void {
    if (!name || this.afterHandlers.has(name)) {
      throw new Error(`afterPaymentChanged needs a name of its own, not "${name}"`);
    }
    this.afterHandlers.set(name, handler);
  }

  async createCheckout(request: CheckoutRequest): Promise<{ url: string }> {
    const { orderId, userId, lineItems } = request;
    if (!orderId || !userId) throw new BadRequestException('orderId and userId are required');
    if (!Array.isArray(lineItems) || lineItems.length === 0) throw new BadRequestException('lineItems is empty');
    for (const item of lineItems) {
      if (!item.name || !Number.isInteger(item.unitAmountCents) || item.unitAmountCents <= 0
          || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 999) {
        throw new BadRequestException(
          'Each line item needs a name, a whole positive unitAmountCents and a quantity 1-999');
      }
    }
    let origin: string;
    try {
      const configured = new URL((process.env.APP_ORIGIN || '').trim());
      if (configured.username || configured.password || configured.pathname !== '/' || configured.search || configured.hash
        || (configured.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && configured.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(configured.hostname)))) throw new Error('origin');
      origin = configured.origin;
    } catch { throw new ServiceUnavailableException('Configurez APP_ORIGIN avec une origine HTTPS valide.'); }
    const currency = (request.currency || 'usd').toLowerCase();
    if (!/^[a-z]{3}$/.test(currency)) throw new BadRequestException('Devise invalide.');
    const itemsCents = lineItems.reduce((sum, item) => sum + item.unitAmountCents * item.quantity, 0);
    if (!Number.isSafeInteger(itemsCents) || itemsCents > 10000000) throw new BadRequestException('Montant invalide.');
    let { discount } = request;
    const { orderTotalCents } = request;
    if (orderTotalCents !== undefined) {
      if (!Number.isInteger(orderTotalCents) || orderTotalCents <= 0 || orderTotalCents > itemsCents) {
        throw new BadRequestException('orderTotalCents must be whole cents, above 0 and at most the items total');
      }
      // An order total below its items is a discount the order applied, charged as one even if none was passed.
      if (!discount && orderTotalCents < itemsCents) {
        discount = { name: 'Discount', amountOffCents: itemsCents - orderTotalCents };
      }
      const gap = itemsCents - (discount ? discount.amountOffCents : 0) - orderTotalCents;
      // A cent of rounding (a discount kept in fractions of a cent) never blocks a payment: the stored total wins.
      if (discount && gap !== 0 && Math.abs(gap) <= 1) {
        discount = { ...discount, amountOffCents: itemsCents - orderTotalCents };
        if (discount.amountOffCents <= 0) discount = undefined;
      } else if (gap !== 0) {
        throw new BadRequestException("the discount does not add up to the order's stored total -- pass the order's "
          + 'stored discount, or only orderTotalCents');
      }
    }
    if (discount && (!discount.name || !Number.isInteger(discount.amountOffCents) || discount.amountOffCents <= 0
        || discount.amountOffCents >= itemsCents)) {
      throw new BadRequestException('discount needs a name and a whole amountOffCents below the items total');
    }
    const amountCents = itemsCents - (discount ? discount.amountOffCents : 0);
    // A payment Stripe cannot report back would leave the order unpaid forever, so no checkout opens until the
    // app's webhook is registered (or the owner set STRIPE_WEBHOOK_SECRET for one of their own).
    const hook = await this.webhooks.ensure();
    if (hook.state === 'failed') throw new ServiceUnavailableException(`Payments are not set up yet: ${hook.detail}`);
    // One checkout at a time per order: the app's automatic start and a tap on Pay arrive together (e2e 9741f4866: two
    // sessions per Pay), and both found no earlier checkout, so two sessions could each take the money. The second
    // now waits, then expires the first's session like any retry.
    // Every query below goes through `tx`: a waiting checkout holds its connection, so one that also asked the pool
    // for another could starve it.
    return this.prisma.$transaction(async (tx: PrismaTx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'order-state:' + orderId}))::text`;
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order || order.userId !== userId) throw new ForbiddenException('Commande inaccessible.');
      if (order.status !== 'PENDING' || !['pending', 'expired'].includes(order.paymentStatus) || order.slotStart.getTime() <= Date.now()) throw new ConflictException('Cette commande ne peut plus être réglée.');
      if (order.totalCents !== amountCents || currency !== 'eur') throw new ConflictException('Le montant ne correspond pas à la commande enregistrée.');
      const earlier = await tx.checkoutPayment.findMany({ where: { orderId }, select: { id: true }, orderBy: { id: 'asc' } });
      // Stable until the local payment row commits: a connection loss after Stripe
      // created the session is retried against the same provider operation.
      const attemptKey = createHash('sha256').update(JSON.stringify([orderId, userId, earlier.map((row: { id: string }) => row.id)])).digest('hex');
      await this.closeEarlierCheckouts(tx, orderId, userId);
      const metadata = { orderId, userId };
      const description = lineItems.map((item) => `${item.quantity} x ${item.name}`).join(', ').slice(0, 500);
      // Stripe India: every international payment needs the buyer's name and billing address, or it fails.
      const collectBilling = (await this.accountCountryCode()) === 'IN';
      // Checkout takes no negative line, so a discount is a single-use coupon for this checkout only.
      const coupon = discount ? await this.stripe.coupons.create({
        amount_off: discount.amountOffCents, currency, duration: 'once', max_redemptions: 1,
        name: discount.name.slice(0, 40), metadata,
      }, { idempotencyKey: `ocadre-coupon-${attemptKey}` }) : null;
      const session = await this.stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: lineItems.map((item) => ({
          quantity: item.quantity,
          price_data: {
            currency,
            unit_amount: item.unitAmountCents,
            product_data: { name: item.name, ...(item.description ? { description: item.description } : {}) },
          },
        })),
        client_reference_id: orderId,
        metadata,
        payment_intent_data: { metadata, description },
        ...(collectBilling ? { billing_address_collection: 'required' as const } : {}),
        ...(coupon ? { discounts: [{ coupon: coupon.id }] } : {}),
        ...(request.customerEmail ? { customer_email: request.customerEmail } : {}),
        success_url: `${origin}/api/payments/return?client=${request.client || 'ios'}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/api/payments/return?client=${request.client || 'ios'}&order=${encodeURIComponent(orderId)}&cancelled=1`,
      }, { idempotencyKey: `ocadre-checkout-${attemptKey}` });
      let checkoutUrl: URL;
      try {
        checkoutUrl = new URL(session.url || '');
        if (checkoutUrl.protocol !== 'https:' || checkoutUrl.hostname !== 'checkout.stripe.com' || checkoutUrl.username || checkoutUrl.password) throw new Error('URL');
      } catch { throw new ServiceUnavailableException('Le lien de paiement reçu est invalide.'); }
      await tx.checkoutPayment.create({
        data: { orderId, userId, amountCents, currency, status: 'pending', stripeSessionId: session.id },
      });
      return { url: checkoutUrl.href };
    }, { timeout: 60000, maxWait: 60000 });
  }

  /** Paying again for the same order: refuse if it is paid (or another buyer's), and expire its open checkouts so
   *  only the newest one can take money. A checkout that can no longer be expired has been completed -- its payment
   *  is paid or still processing -- so no second one is opened. */
  private async closeEarlierCheckouts(tx: PrismaTx, orderId: string, userId: string): Promise<void> {
    // Typed here so the callbacks below compile under noImplicitAny before the app's Prisma client has this model
    // (the same break as revenuecat.service.ts in e2e 1824adfb2).
    const earlier: { id: string; userId: string; status: string; stripeSessionId: string }[] =
      await tx.checkoutPayment.findMany({ where: { orderId } });
    if (earlier.some((payment) => payment.userId !== userId)) throw new ForbiddenException('Not your order');
    if (earlier.some((payment) => payment.status === 'refunded')) {
      throw new ConflictException('This order was refunded; place a new order to buy again');
    }
    if (earlier.some((payment) => payment.status === 'paid' || payment.status === 'disputed')) {
      throw new ConflictException('This order is already paid');
    }
    for (const payment of earlier.filter((p) => p.status === 'pending')) {
      try {
        await this.stripe.checkout.sessions.expire(payment.stripeSessionId);
      } catch {
        const session = await this.stripe.checkout.sessions.retrieve(payment.stripeSessionId);
        if (session.status !== 'expired') throw new ConflictException('A payment for this order is already in progress');
      }
      await tx.checkoutPayment.updateMany({
        where: { id: payment.id, status: 'pending' }, data: { status: 'expired' },
      });
    }
  }

  /** Called while holding the same order-state lock as checkout creation. */
  async expirePendingCheckouts(orderId: string, tx: PrismaTx): Promise<void> {
    const pending = await tx.checkoutPayment.findMany({ where: { orderId, status: 'pending' } });
    for (const payment of pending) {
      try { await this.stripe.checkout.sessions.expire(payment.stripeSessionId); }
      catch {
        const session = await this.stripe.checkout.sessions.retrieve(payment.stripeSessionId);
        if (session.status !== 'expired') throw new ConflictException('Un paiement est en cours. Actualisez son état avant d’annuler.');
      }
      await tx.checkoutPayment.updateMany({ where: { id: payment.id, status: 'pending' }, data: { status: 'expired' } });
    }
  }

  /** The public return URL only accepts sessions already recorded by this app. */
  async checkoutReturn(sessionId: string): Promise<{ orderId: string; status: 'paid' | 'pending' } | null> {
    if (!/^cs_(?:test_|live_)?[A-Za-z0-9]{10,250}$/.test(sessionId)) return null;
    const payment = await this.prisma.checkoutPayment.findUnique({ where: { stripeSessionId: sessionId } });
    if (!payment) return null;
    try { await this.reconcile(sessionId); }
    catch { return { orderId: payment.orderId, status: 'pending' }; }
    const order = await this.prisma.order.findUnique({ where: { id: payment.orderId }, select: { paymentStatus: true } });
    return { orderId: payment.orderId, status: order?.paymentStatus === 'paid' ? 'paid' : 'pending' };
  }

  /** The Stripe account's country, read once; null when the key may not read it (some restricted keys). */
  private async accountCountryCode(): Promise<string | null> {
    if (this.accountCountry === undefined) {
      try {
        this.accountCountry = (await this.stripe.accounts.retrieveCurrent()).country || null;
      } catch {
        this.accountCountry = null;
      }
    }
    return this.accountCountry;
  }

  async latestPayment(orderId: string) {
    return this.prisma.checkoutPayment.findFirst({ where: { orderId }, orderBy: { createdAt: 'desc' } });
  }

  /** The order's payment status from its checkouts: refunded once any was refunded, else disputed or paid once one
   *  was paid, else the newest checkout's status, or none before the first checkout. */
  async orderPaymentStatus(orderId: string, client: PrismaTx | PrismaService = this.prisma): Promise<OrderPaymentStatus> {
    const rows: { status: string }[] = await client.checkoutPayment.findMany({
      where: { orderId }, orderBy: { createdAt: 'desc' },
    });
    if (rows.some((row) => row.status === 'refunded')) return 'refunded';
    if (rows.some((row) => row.status === 'disputed')) return 'disputed';
    if (rows.some((row) => row.status === 'paid')) return 'paid';
    return (rows[0]?.status as OrderPaymentStatus | undefined) ?? 'none';
  }

  /** Applies one signature-checked Stripe event. The event only says WHICH checkout changed: its state is read back
   *  from Stripe and stored, so late, repeated and overlapping deliveries all end at the same answer. A read that
   *  fails makes the request fail, and Stripe sends the event again. */
  async applyEvent(event: Stripe.Event): Promise<void> {
    const sessionId = await this.sessionOf(event);
    if (sessionId) await this.reconcile(sessionId);
  }

  private async sessionOf(event: Stripe.Event): Promise<string | null> {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
      case 'checkout.session.async_payment_failed':
      case 'checkout.session.expired':
        return (event.data.object as Stripe.Checkout.Session).id;
      case 'charge.refunded':
        return this.sessionOfIntent((event.data.object as Stripe.Charge).payment_intent);
      case 'charge.dispute.created':
      case 'charge.dispute.updated':
      case 'charge.dispute.closed': {
        const dispute = event.data.object as Stripe.Dispute;
        if (dispute.payment_intent) return this.sessionOfIntent(dispute.payment_intent);
        const chargeId = typeof dispute.charge === 'string' ? dispute.charge : dispute.charge.id;
        return this.sessionOfIntent((await this.stripe.charges.retrieve(chargeId)).payment_intent);
      }
      default:
        return null;
    }
  }

  private async sessionOfIntent(paymentIntent: string | Stripe.PaymentIntent | null): Promise<string | null> {
    const intent = typeof paymentIntent === 'string' ? paymentIntent : paymentIntent?.id;
    if (!intent) return null;
    const known = await this.prisma.checkoutPayment.findFirst({ where: { stripePaymentIntentId: intent } });
    if (known) return known.stripeSessionId;
    const sessions = await this.stripe.checkout.sessions.list({ payment_intent: intent, limit: 1 });
    return sessions.data[0]?.id ?? null;
  }

  /** Read one checkout's current state from Stripe, store it, and tell the app. Safe to call at any time and any
   *  number of times: the buyer's return page calls it too, so an order reads paid before the webhook arrives. */
  async reconcile(sessionId: string): Promise<void> {
    const orderId = await this.prisma.$transaction(async (tx: PrismaTx) => {
      // The lock first, then the read: two reads of one checkout happen one after the other, so a slower read can
      // never store an older state over a newer one.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'stripe-checkout:' + sessionId}))::text`;
      const payment = await tx.checkoutPayment.findUnique({ where: { stripeSessionId: sessionId } });
      if (!payment) return null;  // not a checkout of this app
      const session = await this.stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent.latest_charge'] });
      if (session.id !== sessionId || session.mode !== 'payment' || session.amount_total !== payment.amountCents
        || session.currency?.toLowerCase() !== payment.currency.toLowerCase() || session.client_reference_id !== payment.orderId
        || session.metadata?.orderId !== payment.orderId || session.metadata?.userId !== payment.userId) {
        this.logger.error('Stripe checkout does not match the recorded order; no payment state was changed.');
        throw new ConflictException('Le paiement reçu ne correspond pas à la commande enregistrée.');
      }
      const intent = session.payment_intent;
      const intentId = typeof intent === 'string' ? intent : intent?.id ?? null;
      const latest = intent && typeof intent !== 'string' ? intent.latest_charge : null;
      const charge = latest && typeof latest !== 'string' ? latest : null;
      // Partial refunds leave `refunded` false: the order stays paid, and the owner handles the difference in Stripe.
      const refunded = Boolean(charge?.refunded);
      // A dispute (chargeback): Stripe takes the money back from the owner while it is open, returns it if they win,
      // and the buyer keeps it if they lose -- so lost reads as refunded. An inquiry (warning_*) moves no money and
      // changes nothing. Read only for a charge Stripe marks disputed.
      const disputes: Stripe.Dispute[] = charge?.disputed
        ? (await this.stripe.disputes.list({ charge: charge.id, limit: 100 })).data : [];
      const lost = disputes.some((dispute) => dispute.status === 'lost');
      const open = disputes.some((dispute) => dispute.status === 'needs_response' || dispute.status === 'under_review');
      // A delayed payment (a bank debit) that failed leaves the session complete and unpaid for good: like an expired
      // checkout it can no longer take money, so it is stored as expired and the buyer can pay again.
      const intentStatus = intent && typeof intent !== 'string' ? intent.status : null;
      const failed = session.status === 'complete' && session.payment_status === 'unpaid'
        && (intentStatus === 'requires_payment_method' || intentStatus === 'canceled');
      const status = refunded || lost ? 'refunded' : session.payment_status === 'paid' ? (open ? 'disputed' : 'paid')
        : session.status === 'expired' || failed ? 'expired' : 'pending';
      // A payment only moves forward (pending, then expired or paid, then refunded): money that was taken stays taken
      // and money given back stays given back, whatever a read that is missing the charge says. Paid and disputed are
      // one step, moved between only by a read that has the charge (a dispute opens; the owner wins it).
      const rank: Record<string, number> = { pending: 0, expired: 1, paid: 2, disputed: 2, refunded: 3 };
      const from = rank[payment.status] ?? 0, to = rank[status] ?? 0;
      const next = to > from || (to === from && (charge || status === payment.status)) ? status : payment.status;
      if (next !== payment.status || (intentId && intentId !== payment.stripePaymentIntentId)) {
        await tx.checkoutPayment.update({
          where: { id: payment.id }, data: { status: next, ...(intentId ? { stripePaymentIntentId: intentId } : {}) },
        });
        if (next !== payment.status) this.logger.log(`payment for order ${payment.orderId}: ${payment.status} -> ${next}`);
      }
      return payment.orderId;
    }, { timeout: 60000, maxWait: 60000 });
    if (!orderId) return;
    // After the store, one run at a time per order across every server process on this database (the preview and
    // the published backend share it): a run that read the status and stalls finishes before the next run reads, so
    // it cannot write an older status over a newer one. A handler that fails makes Stripe send the event again.
    await this.runChangedHandlers(orderId);
  }

  private async runChangedHandlers(orderId: string): Promise<void> {
    // One wait, bounded as a whole: a run still holding the order after HANDLER_WAIT_MS leaves this request to
    // Stripe's retry rather than queueing every later event of the order behind it. Each attempt gives its database
    // connection back at once when the order is taken, so waiting requests never starve the run that holds it.
    // The handlers read and write through the lock's own transaction: a run whose connection is lost cannot commit
    // its order write after the lock is gone, and a run never needs a second connection while it holds the order.
    const deadline = Date.now() + HANDLER_WAIT_MS;
    const late = () => new ServiceUnavailableException('An earlier change to this order is still being applied; retry');
    for (;;) {
      const left = deadline - Date.now();
      if (left <= 0) throw late();
      // The status saved, when this run saved a change: only the run that saved it runs afterPaymentChanged, once
      // $transaction has resolved -- committed (a COMMIT that fails rejects it: Prisma 6 and 7, measured).
      type Ran = 'late' | 'busy' | 'unchanged' | { saved: OrderPaymentStatus; firstPaid: boolean };
      const ran: Ran = await this.prisma.$transaction(async (tx: PrismaTx) => {
        // The wait for a connection counts against the same deadline, checked again once the order is taken.
        if (Date.now() >= deadline) return 'late';
        const rows: { ok: boolean }[] = await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(hashtext(${'stripe-order-handlers:' + orderId})) AS ok`;
        if (!rows[0]?.ok) return 'busy';
        const status = await this.orderPaymentStatus(orderId, tx);
        // Once per change of the order's payment status: the webhook and the buyer's return page both report the
        // same payment, and a follow-up in a handler (a confirmation message, fulfilment) must not happen twice.
        // The record is written in the same transaction, so a handler that fails leaves it unchanged and the retry
        // runs the handlers again.
        const handled = await tx.checkoutOrderState.findUnique({ where: { orderId } });
        if (handled?.handledStatus === status) return 'unchanged';
        // The change that first makes the order paid -- or disputed, when the dispute is reported before the payment
        // was: a won dispute goes disputed -> paid again, and must not empty the cart or confirm the order twice.
        const previous = handled?.handledStatus;
        const firstPaid = (status === 'paid' || status === 'disputed') && previous !== 'paid' && previous !== 'disputed';
        for (const handler of this.changedHandlers) await handler(orderId, status, tx, firstPaid);
        await tx.checkoutOrderState.upsert({
          where: { orderId }, update: { handledStatus: status }, create: { orderId, handledStatus: status },
        });
        return { saved: status, firstPaid };
      }, { timeout: 60000, maxWait: Math.max(1, left) });
      if (ran === 'unchanged') return;
      if (typeof ran === 'object') {
        await this.runAfterHandlers(orderId, ran.saved, ran.firstPaid);
        return;
      }
      if (ran === 'late' || Date.now() >= deadline) throw late();
      await new Promise((resolve) => setTimeout(resolve, 100 + Math.floor(Math.random() * 200)));
    }
  }

  /** The afterPaymentChanged handlers for one change this request saved (it is committed), each on its own: one that
   *  throws is logged and not sent again, and does not stop the others. Waits for them up to AFTER_HANDLERS_WAIT_MS;
   *  one still running then finishes after the request answers. Never throws: the change itself is saved. */
  private async runAfterHandlers(orderId: string, status: OrderPaymentStatus, firstPaid: boolean): Promise<void> {
    if (!this.afterHandlers.size) return;
    let finished = false;
    const runs = Promise.all([...this.afterHandlers].map(async ([name, handler]) => {
      try {
        await handler(orderId, status, firstPaid);
      } catch (error) {
        // Whatever was thrown: a handler may reject with undefined, null, false, 0 or ''.
        const reason = error instanceof Error ? error.message : `threw ${String(error)}`;
        this.logger.error(`afterPaymentChanged "${name}" for order ${orderId} (${status}) failed; it is not tried `
          + `again: ${reason}`);
      }
    })).then(() => { finished = true; });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = new Promise<void>((resolve) => { timer = setTimeout(resolve, AFTER_HANDLERS_WAIT_MS); });
    await Promise.race([runs, waited]);
    clearTimeout(timer);
    if (!finished) {
      this.logger.warn(`afterPaymentChanged for order ${orderId} (${status}) is still running after `
        + `${AFTER_HANDLERS_WAIT_MS / 1000} s; it finishes after this request answers`);
    }
  }
}
