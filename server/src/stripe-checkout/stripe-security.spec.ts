import Stripe from 'stripe';
import { StripeCheckoutService } from './stripe-checkout.service';
import { StripeWebhookController } from './stripe-webhook.controller';
import { StripeCheckoutReturnController } from './stripe-checkout-return.controller';

const sessionId = 'cs_test_a12345678901234567890';
const payment = () => ({ id: 'payment-id', orderId: 'order-id', userId: 'user-id', amountCents: 2000, currency: 'eur', status: 'pending', stripeSessionId: sessionId, stripePaymentIntentId: null });
const paidSession = () => ({ id: sessionId, mode: 'payment', amount_total: 2000, currency: 'eur', client_reference_id: 'order-id', metadata: { orderId: 'order-id', userId: 'user-id' }, status: 'complete', payment_status: 'paid', payment_intent: null });

describe('Stripe payment integrity', () => {
  const environment = { ...process.env };
  afterEach(() => { process.env = { ...environment }; jest.restoreAllMocks(); });

  function fixture(remote = paidSession()) {
    let row = payment();
    let handled: { handledStatus: string } | null = null;
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([{ ok: true }]),
      checkoutPayment: {
        findUnique: jest.fn(async () => row),
        findMany: jest.fn(async () => [row]),
        update: jest.fn(async ({ data }) => { row = { ...row, ...data }; return row; }),
      },
      checkoutOrderState: {
        findUnique: jest.fn(async () => handled),
        upsert: jest.fn(async ({ create }) => { handled = create; return handled; }),
      },
      order: { findUnique: jest.fn().mockResolvedValue({ paymentStatus: 'paid' }) },
    };
    tx.$transaction = jest.fn(async (fn) => fn(tx));
    const service = new StripeCheckoutService(tx, {} as any);
    const stripe = { checkout: { sessions: { retrieve: jest.fn().mockResolvedValue(remote) } } };
    jest.spyOn(service, 'stripe', 'get').mockReturnValue(stripe as any);
    return { service, tx, stripe };
  }

  it.each([
    { amount_total: 1 }, { currency: 'usd' }, { metadata: { orderId: 'other', userId: 'user-id' } },
    { metadata: { orderId: 'order-id', userId: 'other' } }, { client_reference_id: 'other' }, { mode: 'subscription' },
  ])('refuses a session whose financial or ownership data differs: %j', async (changed) => {
    const { service, tx } = fixture({ ...paidSession(), ...changed } as any);
    await expect(service.reconcile(sessionId)).rejects.toThrow('ne correspond pas');
    expect(tx.checkoutPayment.update).not.toHaveBeenCalled();
    expect(tx.checkoutOrderState.upsert).not.toHaveBeenCalled();
  });

  it('applies a verified paid transition only once across repeated notifications', async () => {
    const { service, tx } = fixture();
    const handler = jest.fn(); service.onPaymentChanged(handler);
    await service.reconcile(sessionId);
    await service.reconcile(sessionId);
    expect(tx.checkoutPayment.update).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][1]).toBe('paid');
  });

  it('ignores unknown return sessions without querying Stripe', async () => {
    const { service, tx, stripe } = fixture();
    tx.checkoutPayment.findUnique.mockResolvedValue(null);
    await expect(service.checkoutReturn(sessionId)).resolves.toBeNull();
    expect(stripe.checkout.sessions.retrieve).not.toHaveBeenCalled();
  });

  it('returns pending when reconciliation fails, never an optimistic paid callback', async () => {
    const { service } = fixture();
    jest.spyOn(service, 'reconcile').mockRejectedValue(new Error('database unavailable'));
    await expect(service.checkoutReturn(sessionId)).resolves.toEqual({ orderId: 'order-id', status: 'pending' });
  });

  it('reuses the Stripe idempotency key if the local payment insert fails', async () => {
    process.env.APP_ORIGIN = 'http://localhost:3000';
    process.env.NODE_ENV = 'test';
    const order = { id: 'order-id', userId: 'user-id', status: 'PENDING', paymentStatus: 'pending', slotStart: new Date(Date.now() + 3600000), totalCents: 2000 };
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      order: { findUnique: jest.fn().mockResolvedValue(order) },
      checkoutPayment: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn().mockRejectedValueOnce(new Error('connection lost')).mockResolvedValue({}) },
    };
    tx.$transaction = jest.fn((fn) => fn(tx));
    const stripe = { accounts: { retrieveCurrent: jest.fn().mockResolvedValue({ country: 'FR' }) }, checkout: { sessions: { create: jest.fn().mockResolvedValue({ id: sessionId, url: 'https://checkout.stripe.com/c/pay/test' }) } } };
    const service = new StripeCheckoutService(tx, { ensure: jest.fn().mockResolvedValue({ state: 'ready' }) } as any);
    jest.spyOn(service, 'stripe', 'get').mockReturnValue(stripe as any);
    const request = { orderId: 'order-id', userId: 'user-id', currency: 'eur', orderTotalCents: 2000, lineItems: [{ name: 'Pizza', unitAmountCents: 2000, quantity: 1 }] };
    await expect(service.createCheckout(request)).rejects.toThrow('connection lost');
    await expect(service.createCheckout(request)).resolves.toEqual({ url: 'https://checkout.stripe.com/c/pay/test' });
    expect(stripe.checkout.sessions.create.mock.calls[0][1].idempotencyKey).toBe(stripe.checkout.sessions.create.mock.calls[1][1].idempotencyKey);
  });

  it('does not send a paid native return after a local verification failure', async () => {
    process.env.PAYMENTS_APP_SCHEME = 'com.ocadre.app';
    const payments = { checkoutReturn: jest.fn().mockRejectedValue(new Error('unverified')) };
    const controller = new StripeCheckoutReturnController(payments as any);
    const res: any = { redirect: jest.fn() };
    await controller.handle(sessionId, undefined, undefined, 'ios', res);
    expect(res.redirect).toHaveBeenCalledWith(302, expect.stringContaining('status=pending'));
  });
});

describe('Stripe webhook authentication', () => {
  const secret = 'whsec_' + 't'.repeat(32);
  const body = Buffer.from(JSON.stringify({ id: 'evt_test', object: 'event', type: 'checkout.session.completed', data: { object: { id: sessionId } } }));
  const webhooks = { secrets: jest.fn(async () => [secret]), configured: jest.fn(() => true), ensure: jest.fn() };
  const payments = { applyEvent: jest.fn() };
  beforeEach(() => jest.clearAllMocks());

  it('rejects missing and forged signatures before applying any payment', async () => {
    const controller = new StripeWebhookController(payments as any, webhooks as any);
    await expect(controller.handle({ rawBody: body } as any, undefined)).rejects.toThrow('signature');
    await expect(controller.handle({ rawBody: body } as any, 'forged')).rejects.toThrow('signature');
    expect(payments.applyEvent).not.toHaveBeenCalled();
  });

  it('accepts a correctly signed raw payload', async () => {
    const controller = new StripeWebhookController(payments as any, webhooks as any);
    const signature = Stripe.webhooks.generateTestHeaderString({ payload: body.toString(), secret });
    await expect(controller.handle({ rawBody: body } as any, signature)).resolves.toEqual({ received: true });
    expect(payments.applyEvent).toHaveBeenCalledTimes(1);
  });

  it('provides readiness without registering or modifying any webhook', async () => {
    const controller = new StripeWebhookController(payments as any, webhooks as any);
    await expect(controller.status()).resolves.toEqual({ configured: true });
    expect(webhooks.ensure).not.toHaveBeenCalled();
  });
});
