/* Integration tests against a dedicated local audit database only. No Stripe calls. */
const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
require('ts-node/register');
const { PrismaService } = require('../src/prisma/prisma.service.ts');
const { OrdersService } = require('../src/orders.service.ts');
const { parisParts, addDays } = require('../src/common/time.ts');

const database = new URL(process.env.DATABASE_URL || 'postgresql://invalid/');
if (process.env.NODE_ENV !== 'test' || !['localhost', '127.0.0.1'].includes(database.hostname) || database.pathname !== '/ocadre_audit') {
  throw new Error('These tests require NODE_ENV=test and a dedicated local ocadre_audit database.');
}
const prisma = new PrismaService();
const service = new OrdersService(prisma, {});
const suffix = randomUUID();
const restaurantId = `audit-restaurant-${suffix}`;
const categoryId = `audit-category-${suffix}`;
const productId = `audit-product-${suffix}`;
const choiceId = `audit-choice-${suffix}`;
// Barème du propriétaire (10 décembre 2026), tel que le seed l'enregistre : bornes basses incluses, en centimes.
const TIERS = [{ fromCents: 0, feeCents: 500 }, { fromCents: 2500, feeCents: 400 }, { fromCents: 3000, feeCents: 300 }, { fromCents: 3500, feeCents: 200 }, { fromCents: 4000, feeCents: 0 }];
let user, otherUser, foreignAddress, slot;

before(async () => {
  process.env.PRICES_VALIDATED = 'true';
  process.env.ORDERS_ENABLED = 'true';
  await prisma.$connect();
  user = await prisma.user.create({ data: { email: `${suffix}@example.test`, password: 'fixture-not-a-real-credential', name: 'Audit Fixture' } });
  otherUser = await prisma.user.create({ data: { email: `other-${suffix}@example.test`, password: 'fixture-not-a-real-credential', name: 'Other Audit Fixture' } });
  foreignAddress = await prisma.address.create({ data: { userId: otherUser.id, label: 'Fixture', street: '1 rue du Test', postalCode: '57600', city: 'Forbach' } });
  await prisma.restaurant.create({ data: { id: restaurantId, slug: restaurantId, name: 'Isolated audit fixture', street: 'Fixture', postalCode: '57600', city: 'Fixture', phone: '0612345678', deliveryPostalCodes: ['57600'], slotCapacity: 4, deliveryFeeTiers: TIERS,
    openingHours: { create: [1, 2, 3, 4, 5, 6, 7].map(dayOfWeek => ({ dayOfWeek, opensAt: '00:00', closesAt: '23:59' })) } } });
  await prisma.category.create({ data: { id: categoryId, slug: categoryId, name: 'Fixture', sortOrder: 999 } });
  await prisma.product.create({ data: { id: productId, slug: productId, categoryId, name: 'Fixture pizza', description: 'Fixture', ingredients: [], allergens: [], basePriceCents: 2000, restaurantIds: [restaurantId], sortOrder: 1,
    optionGroups: { create: { name: 'Pâte', isRequired: true, minChoices: 1, maxChoices: 1, sortOrder: 0, choices: { create: { id: choiceId, name: 'Fine', priceDeltaCents: 100, sortOrder: 0 } } } } } });
  const date = addDays(parisParts(new Date()).date, 1);
  slot = (await service.slots(restaurantId, 'PICKUP', date)).find(s => s.available).start;
});

beforeEach(async () => { await prisma.order.deleteMany({ where: { restaurantId } }); });
after(async () => {
  await prisma.order.deleteMany({ where: { restaurantId } });
  await prisma.restaurant.deleteMany({ where: { id: restaurantId } });
  await prisma.category.deleteMany({ where: { id: categoryId } });
  if (user && otherUser) await prisma.user.deleteMany({ where: { id: { in: [user.id, otherUser.id] } } });
  await prisma.$disconnect();
});

function dto(clientRequestId = randomUUID()) { return { restaurantId, clientRequestId, mode: 'PICKUP', slotStart: slot, contactPhone: '0612345678', items: [{ productId, quantity: 1, choiceIds: [choiceId] }] }; }

test('concurrent retries create one order for one request identifier', async () => {
  const request = dto();
  const orders = await Promise.all(Array.from({ length: 10 }, () => service.create(user, structuredClone(request))));
  assert.equal(new Set(orders.map(o => o.id)).size, 1);
  assert.equal(await prisma.order.count({ where: { userId: user.id, clientRequestId: request.clientRequestId } }), 1);
});

test('concurrent different payloads cannot reuse one request identifier', async () => {
  const first = dto(), second = structuredClone(first); second.items[0].quantity = 2;
  const results = await Promise.allSettled([service.create(user, first), service.create(user, second)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  const rejected = results.find(r => r.status === 'rejected');
  assert.equal(rejected.reason.getStatus(), 409);
  assert.equal(await prisma.order.count({ where: { restaurantId } }), 1);
});

test('a capacity of four permits exactly four of twelve concurrent reservations', async () => {
  const results = await Promise.allSettled(Array.from({ length: 12 }, () => service.create(user, dto())));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 4);
  assert.equal(await prisma.order.count({ where: { restaurantId } }), 4);
  for (const result of results.filter(r => r.status === 'rejected')) assert.equal(result.reason.getStatus(), 409);
});

test('invalid choices and quantities never create an order', async () => {
  for (const patch of [{ quantity: -1 }, { choiceIds: [choiceId, choiceId] }, { choiceIds: ['another-products-choice'] }]) {
    const request = dto(); Object.assign(request.items[0], patch);
    await assert.rejects(service.create(user, request));
  }
  assert.equal(await prisma.order.count({ where: { restaurantId } }), 0);
});

test('the total comes from the database, including option supplements', async () => {
  const request = dto(); request.totalCents = 1; request.items[0].unitPriceCents = 1;
  const created = await service.create(user, request);
  assert.equal(created.totalCents, 2100);
  assert.equal(created.items[0].unitPriceCents, 2100);
});

test('a customer cannot order with another customer’s delivery address', async () => {
  const request = dto(); request.mode = 'DELIVERY'; request.addressId = foreignAddress.id;
  await assert.rejects(service.create(user, request), /adresse de livraison/);
  assert.equal(await prisma.order.count({ where: { restaurantId } }), 0);
});

test('delivery fee follows the persisted tiers on the amount before fee, inclusive lower bounds, no minimum', async () => {
  const address = await prisma.address.create({ data: { userId: user.id, label: 'Fixture', street: '2 rue du Test', postalCode: '57600', city: 'Forbach' } });
  const deliverySlot = (await service.slots(restaurantId, 'DELIVERY', addDays(parisParts(new Date()).date, 1))).find(s => s.available).start;
  const stored = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
  assert.deepEqual(stored.deliveryFeeTiers, TIERS);
  assert.equal(stored.deliveryMinimumCents, 0);
  try {
    // The fixture pizza costs 20,00 € plus a 1,00 € choice; the base price is moved to land on each bound.
    for (const [amount, fee] of [[200, 500], [2499, 500], [2500, 400], [2999, 400], [3000, 300], [3499, 300], [3500, 200], [3999, 200], [4000, 0], [8000, 0]]) {
      await prisma.order.deleteMany({ where: { restaurantId } });
      await prisma.product.update({ where: { id: productId }, data: { basePriceCents: amount - 100 } });
      const request = dto(); request.mode = 'DELIVERY'; request.addressId = address.id; request.slotStart = deliverySlot;
      const created = await service.create(user, request);
      assert.equal(created.subtotalCents + created.supplementsCents, amount, String(amount));
      assert.equal(created.deliveryFeeCents, fee, String(amount));
      assert.equal(created.totalCents, amount + fee, String(amount));
      assert.equal((await prisma.order.findUnique({ where: { id: created.id } })).deliveryFeeCents, fee, String(amount));
    }
    // Pickup never pays a fee, whatever the schedule.
    await prisma.order.deleteMany({ where: { restaurantId } });
    const pickup = await service.create(user, dto());
    assert.equal(pickup.deliveryFeeCents, 0);
    // A malformed stored schedule refuses the delivery order: no fee is guessed.
    await prisma.restaurant.update({ where: { id: restaurantId }, data: { deliveryFeeTiers: [{ fromCents: 100, feeCents: 500 }] } });
    const request = dto(); request.mode = 'DELIVERY'; request.addressId = address.id; request.slotStart = deliverySlot;
    await assert.rejects(service.create(user, request), /livraison/i);
  } finally {
    await prisma.order.deleteMany({ where: { restaurantId } });
    await prisma.restaurant.update({ where: { id: restaurantId }, data: { deliveryFeeTiers: TIERS } });
    await prisma.product.update({ where: { id: productId }, data: { basePriceCents: 2000 } });
    await prisma.address.delete({ where: { id: address.id } });
  }
});
