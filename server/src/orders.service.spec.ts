import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto';
import { readCatalogue, readOtherCatalogue } from './common/catalogue';
import { deliveryFeeCents, parseDeliveryFeeTiers, tiersFromCatalogue } from './common/delivery-fee';

describe('Whitelist delivery rules', () => {
  const environment = { ...process.env };
  afterEach(() => { process.env = { ...environment }; });

  // The published schedule (owner's answer of 10 December 2026), read from the catalogue: identical in both restaurants.
  const published = tiersFromCatalogue(readCatalogue().secteurs[0].livraison.paliers);

  function fixture(price: number, mode: 'DELIVERY' | 'PICKUP' = 'DELIVERY', restaurantData: Record<string, unknown> = {}) {
    process.env.PRICES_VALIDATED = 'true';
    process.env.ORDERS_ENABLED = 'true';
    const slot = '2027-01-02T18:00:00.000Z';
    const restaurant = { id: 'forbach', isActive: true, isOpenForOrders: true, deliveryEnabled: true, deliveryPostalCodes: ['57600'], deliveryFeeTiers: published, deliveryMinimumCents: 0, ...restaurantData };
    const prisma: any = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      restaurant: { findUnique: jest.fn().mockResolvedValue(restaurant) },
      address: { findFirst: jest.fn().mockResolvedValue({ street: '1 rue du Test', postalCode: '57600', city: 'Forbach', instructions: null }) },
      product: { findMany: jest.fn().mockResolvedValue([{ id: 'test', name: 'Test', basePriceCents: price, isAvailable: true, restaurantIds: ['forbach'], optionGroups: [] }]) },
      order: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockImplementation(({ data }) => Promise.resolve(data)) },
    };
    prisma.$transaction = jest.fn((callback) => callback(prisma));
    const service = new OrdersService(prisma as any, {} as any);
    jest.spyOn(service as any, 'slotsFor').mockResolvedValue([{ start: slot, end: '2027-01-02T18:15:00.000Z', label: '19h00', available: true }]);
    jest.spyOn(service, 'toDto').mockImplementation((order) => order as any);
    const dto: CreateOrderDto = { restaurantId: 'forbach', mode, slotStart: slot, addressId: 'address', contactPhone: '0612345678', items: [{ productId: 'test', quantity: 1, choiceIds: [] }] };
    return { service, prisma, dto };
  }

  it('publishes the same five-tier schedule in both catalogues, with no minimum order', () => {
    expect(published).toEqual([{ fromCents: 0, feeCents: 500 }, { fromCents: 2500, feeCents: 400 }, { fromCents: 3000, feeCents: 300 }, { fromCents: 3500, feeCents: 200 }, { fromCents: 4000, feeCents: 0 }]);
    for (const catalogue of [readCatalogue(), readOtherCatalogue()]) for (const sector of catalogue.secteurs) {
      expect(tiersFromCatalogue(sector.livraison.paliers)).toEqual(published);
      expect(sector.livraison.minimum).toBe(0);
    }
  });

  it('accepts a small delivery order now that no minimum is set, and still enforces a configured minimum', async () => {
    const small = fixture(300);
    await small.service.create({ id: 'user', name: 'Client' } as any, small.dto);
    expect(small.prisma.order.create.mock.calls[0][0].data).toMatchObject({ deliveryFeeCents: 500, totalCents: 800 });
    const { service, dto, prisma } = fixture(1400, 'DELIVERY', { deliveryMinimumCents: 1500 });
    await expect(service.create({ id: 'user', name: 'Client' } as any, dto)).rejects.toThrow('minimum de livraison');
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  it('refuses a delivery order when the stored schedule is malformed, and never needs it for pickup', async () => {
    for (const deliveryFeeTiers of [null, [], [{ fromCents: 100, feeCents: 500 }], [{ fromCents: 0, feeCents: 500 }, { fromCents: 0, feeCents: 0 }], [{ fromCents: 0, feeCents: -1 }], [{ fromCents: 0, feeCents: 2.5 }]]) {
      const { service, dto, prisma } = fixture(2000, 'DELIVERY', { deliveryFeeTiers });
      await expect(service.create({ id: 'user', name: 'Client' } as any, dto)).rejects.toThrow('frais de livraison');
      expect(prisma.order.create).not.toHaveBeenCalled();
      expect(() => parseDeliveryFeeTiers(deliveryFeeTiers)).toThrow();
    }
    const pickup = fixture(2000, 'PICKUP', { deliveryFeeTiers: null });
    await pickup.service.create({ id: 'user', name: 'Client' } as any, pickup.dto);
    expect(pickup.prisma.order.create.mock.calls[0][0].data).toMatchObject({ deliveryFeeCents: 0, totalCents: 2000 });
  });

  it('reads the tier on the subtotal of dishes, options included, before the fee', async () => {
    const { service, dto, prisma } = fixture(2400);
    prisma.product.findMany.mockResolvedValue([{ id: 'test', name: 'Test', basePriceCents: 2400, isAvailable: true, restaurantIds: ['forbach'],
      optionGroups: [{ id: 'extras', name: 'Extras', kind: 'standard', isRequired: false, minChoices: 0, maxChoices: 1, choices: [{ id: 'extra', name: 'Extra', priceDeltaCents: 100 }] }] }]);
    dto.items[0].choiceIds = ['extra'];
    await service.create({ id: 'user', name: 'Client' } as any, dto);
    // 24,00 € + 1,00 € de supplément = 25,00 € : palier à 4 €, et non 5 €.
    expect(prisma.order.create.mock.calls[0][0].data).toMatchObject({ subtotalCents: 2400, supplementsCents: 100, deliveryFeeCents: 400, totalCents: 2900 });
    expect(deliveryFeeCents(published, 0)).toBe(500);
    expect(() => deliveryFeeCents(published, -1)).toThrow();
    expect(() => deliveryFeeCents(published, 24.99)).toThrow();
  });

  // Each bound belongs to the upper tier (inclusive lower bound): 24,99 € pays 5 €, 25,00 € pays 4 €, 40,00 € is free.
  it.each([[1, 'DELIVERY', 500], [2499, 'DELIVERY', 500], [2500, 'DELIVERY', 400], [2999, 'DELIVERY', 400], [3000, 'DELIVERY', 300], [3499, 'DELIVERY', 300],
    [3500, 'DELIVERY', 200], [3999, 'DELIVERY', 200], [4000, 'DELIVERY', 0], [9000, 'DELIVERY', 0], [1000, 'PICKUP', 0], [4500, 'PICKUP', 0]] as const)('calculates %i cents in %s with %i cents fees', async (price, mode, fee) => {
    const { service, dto, prisma } = fixture(price, mode);
    await service.create({ id: 'user', name: 'Client' } as any, dto);
    expect(prisma.order.create.mock.calls[0][0].data).toMatchObject({ deliveryFeeCents: fee, totalCents: price + fee });
  });

  it('rejects creation when ordering is closed', async () => {
    const { service, dto, prisma } = fixture(2000);
    process.env.ORDERS_ENABLED = 'false';
    await expect(service.create({ id: 'user' } as any, dto)).rejects.toThrow('pas encore ouvertes');
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  it('refuses available products belonging to another restaurant or no restaurant', async () => {
    for (const restaurantIds of [['merlebach'], []]) {
      const { service, dto, prisma } = fixture(2000);
      prisma.product.findMany.mockResolvedValue([{ id: 'test', name: 'Test', basePriceCents: 2000, isAvailable: true, restaurantIds, optionGroups: [] }]);
      await expect(service.create({ id: 'user' } as any, dto)).rejects.toThrow("n'est pas proposé par ce restaurant");
      expect(prisma.order.create).not.toHaveBeenCalled();
    }
  });

  it('refuses a permanently closed restaurant even if ordering was left enabled', async () => {
    const { service, dto, prisma } = fixture(2000, 'PICKUP');
    dto.restaurantId = 'saint-avold';
    prisma.restaurant.findUnique.mockResolvedValue({ id: 'saint-avold', isActive: false, isOpenForOrders: true });
    await expect(service.create({ id: 'user' } as any, dto)).rejects.toThrow('restaurant est fermé');
    expect(prisma.product.findMany).not.toHaveBeenCalled();
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  it('exposes no slots for a permanently closed restaurant', async () => {
    const { service, prisma } = fixture(2000);
    (service as any).slotsFor.mockRestore();
    prisma.restaurant.findUnique.mockResolvedValue({ id: 'saint-avold', isActive: false, isOpenForOrders: true, openingHours: [] });
    await expect(service.slots('saint-avold', 'PICKUP', '2027-01-02')).rejects.toThrow('Restaurant introuvable');
  });

  it('does not open a new payment for an old pending order at a closed restaurant', async () => {
    const { prisma } = fixture(2000);
    process.env.STRIPE_SECRET_KEY = 'sk_test_' + 'x'.repeat(30);
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_' + 'x'.repeat(30);
    prisma.order.findFirst = jest.fn().mockResolvedValue({ restaurant: { isActive: false }, paymentStatus: 'pending', status: 'PENDING' });
    const payments: any = { createCheckout: jest.fn() };
    await expect(new OrdersService(prisma, payments).checkout('user', 'old-order')).rejects.toThrow('restaurant est fermé');
    expect(payments.createCheckout).not.toHaveBeenCalled();
  });

  it('rejects invalid quantities and duplicate choices before creating an order', async () => {
    const { service, dto, prisma } = fixture(2000);
    dto.items[0].quantity = -1;
    await expect(service.create({ id: 'user' } as any, dto)).rejects.toThrow('Article ou options invalides');
    dto.items[0].quantity = 1;
    dto.items[0].choiceIds = ['choice', 'choice'];
    await expect(service.create({ id: 'user' } as any, dto)).rejects.toThrow('Article ou options invalides');
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  it('accepts 50 distinct persisted choices and rejects 51 before querying products', async () => {
    const { service, dto, prisma } = fixture(1000, 'PICKUP');
    const choices = Array.from({ length: 50 }, (_, index) => ({ id: `choice-${index}`, name: `Choice ${index}`, priceDeltaCents: 0 }));
    prisma.product.findMany.mockResolvedValue([{ id: 'test', name: 'Test', basePriceCents: 1000, isAvailable: true, restaurantIds: ['forbach'], optionGroups: [{ id: 'extras', name: 'Extras', kind: 'standard', isRequired: false, minChoices: 0, maxChoices: 50, choices }] }]);
    dto.items[0].choiceIds = choices.map((choice) => choice.id);
    await service.create({ id: 'user', name: 'Client' } as any, dto);
    expect(prisma.order.create).toHaveBeenCalledTimes(1);
    prisma.product.findMany.mockClear();
    dto.items[0].choiceIds.push('choice-51');
    await expect(service.create({ id: 'user' } as any, dto)).rejects.toThrow('Article ou options invalides');
    expect(prisma.product.findMany).not.toHaveBeenCalled();
  });

  it('returns the original order when the same client request is retried', async () => {
    const { service, dto, prisma } = fixture(2000);
    dto.clientRequestId = 'c5c6e5db-b4f3-4f22-8a73-e5a173615d34';
    await service.create({ id: 'user', name: 'Client' } as any, dto);
    const created = prisma.order.create.mock.calls[0][0].data;
    prisma.order.findUnique.mockResolvedValue(created);
    const replay = await service.create({ id: 'user', name: 'Client' } as any, dto);
    expect(replay).toBe(created);
    expect(prisma.order.create).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('refuses reuse of a request identifier for a different cart', async () => {
    const { service, dto, prisma } = fixture(2000);
    dto.clientRequestId = 'c5c6e5db-b4f3-4f22-8a73-e5a173615d34';
    await service.create({ id: 'user', name: 'Client' } as any, dto);
    prisma.order.findUnique.mockResolvedValue(prisma.order.create.mock.calls[0][0].data);
    dto.items[0].quantity = 2;
    await expect(service.create({ id: 'user', name: 'Client' } as any, dto)).rejects.toThrow('un autre panier');
    expect(prisma.order.create).toHaveBeenCalledTimes(1);
  });

  it('does not reserve a full slot inside the reservation transaction', async () => {
    const { service, dto, prisma } = fixture(2000);
    (service as any).slotsFor.mockResolvedValue([{ start: dto.slotStart, end: dto.slotStart, label: '19h00', available: false }]);
    await expect(service.create({ id: 'user' } as any, dto)).rejects.toThrow('créneau est complet');
    expect(prisma.order.create).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).toHaveBeenCalled();
  });
});
