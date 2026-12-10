import { BadRequestException, ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import { PrismaService } from './prisma/prisma.service';
import { StripeCheckoutService } from './stripe-checkout/stripe-checkout.service';
import { CreateOrderDto, OrderDto, OrderSummaryDto } from './dto';
import { addDays, label, parisParts, parisToUtc, toMin } from './common/time';
import { catalogueSettings } from './common/catalogue';
import { isPriceCents, priceSelectedOptions } from './common/product-options';
import { deliveryFeeCents, parseDeliveryFeeTiers } from './common/delivery-fee';
import { createHash } from 'crypto';

const orderInclude = { items: true, restaurant: true } satisfies Prisma.OrderInclude;
type FullOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

@Injectable()
export class OrdersService implements OnModuleInit {
  constructor(private prisma: PrismaService, private payments: StripeCheckoutService) {}

  onModuleInit() {
    this.payments.onPaymentChanged(async (orderId, status, tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'order-state:' + orderId}))::text`;
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) return;
      const data: Prisma.OrderUpdateInput = { paymentStatus: status };
      if (status === 'paid' && order.status === 'PENDING') data.status = 'CONFIRMED';
      if (status === 'refunded' && order.status !== 'COMPLETED') data.status = 'CANCELLED';
      await tx.order.update({ where: { id: orderId }, data });
    });
  }

  async slots(restaurantId: string, mode: string, date: string, ignoreLead = false) {
    return this.slotsFor(this.prisma, restaurantId, mode, date, ignoreLead);
  }

  private async slotsFor(db: Prisma.TransactionClient | PrismaService, restaurantId: string, mode: string, date: string, ignoreLead = false) {
    if (!['DELIVERY', 'PICKUP'].includes(mode)) throw new BadRequestException('Mode invalide.');
    const r = await db.restaurant.findUnique({ where: { id: restaurantId }, include: { openingHours: true } });
    if (!r || !r.isActive) throw new NotFoundException('Restaurant introuvable.');
    const now = new Date();
    const today = parisParts(now).date;
    if (date !== today && date !== addDays(today, 1)) throw new BadRequestException("Choisissez aujourd'hui ou demain.");
    if (!r.isOpenForOrders || (mode === 'DELIVERY' && !r.deliveryEnabled)) return [];
    const [y, m, d] = date.split('-').map(Number);
    const dow = ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1;
    const earliest = now.getTime() + (mode === 'DELIVERY' ? 45 : 30) * 60000;
    const out: { start: Date; end: Date; label: string }[] = [];
    for (const h of r.openingHours.filter((x) => x.dayOfWeek === dow).sort((a, b) => a.opensAt.localeCompare(b.opensAt))) {
      for (let t = toMin(h.opensAt); t + 15 <= toMin(h.closesAt); t += 15) {
        const start = parisToUtc(date, t);
        if (!ignoreLead && start.getTime() < earliest) continue;
        out.push({ start, end: new Date(start.getTime() + 15 * 60000), label: label(t) });
      }
    }
    if (!out.length) return [];
    const counts = await db.order.groupBy({
      by: ['slotStart'],
      where: { restaurantId, slotStart: { in: out.map((s) => s.start) }, status: { not: 'CANCELLED' }, paymentStatus: { in: ['pending', 'paid', 'disputed'] } },
      _count: true,
    });
    const map = new Map(counts.map((c) => [c.slotStart.getTime(), c._count]));
    return out.map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString(), label: s.label, available: (map.get(s.start.getTime()) ?? 0) < r.slotCapacity }));
  }

  async create(user: User, dto: CreateOrderDto): Promise<OrderDto> {
    if (!dto || !['DELIVERY', 'PICKUP'].includes(dto.mode) || !Array.isArray(dto.items) || dto.items.length < 1 || dto.items.length > 50) {
      throw new BadRequestException('Commande invalide.');
    }
    for (const item of dto.items) {
      if (!item || typeof item.productId !== 'string' || item.productId.length > 100 || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20
        || !Array.isArray(item.choiceIds) || item.choiceIds.length > 50 || item.choiceIds.some((id) => typeof id !== 'string' || id.length > 100)
        || new Set(item.choiceIds).size !== item.choiceIds.length) throw new BadRequestException('Article ou options invalides.');
    }
    const slotStart = new Date(dto.slotStart);
    if (isNaN(slotStart.getTime())) throw new BadRequestException('Créneau invalide.');
    const requestId = dto.clientRequestId?.toLowerCase();
    if (requestId && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(requestId)) throw new BadRequestException('Identifiant de commande invalide.');
    const fingerprint = createHash('sha256').update(JSON.stringify({
      restaurantId: dto.restaurantId, mode: dto.mode, slotStart: slotStart.toISOString(), addressId: dto.mode === 'DELIVERY' ? dto.addressId : null,
      contactPhone: dto.contactPhone, note: dto.note || '',
      items: dto.items.map((item) => ({ productId: item.productId, quantity: item.quantity, choiceIds: [...item.choiceIds].sort() }))
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
    })).digest('hex');
    return this.prisma.$transaction(async (db) => {
    if (requestId) {
      await db.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'order-request:' + user.id + ':' + requestId}))::text`;
      const previous = await db.order.findUnique({ where: { userId_clientRequestId: { userId: user.id, clientRequestId: requestId } }, include: orderInclude });
      if (previous) {
        if (previous.requestFingerprint !== fingerprint) throw new ConflictException('Cette référence a déjà été utilisée pour un autre panier.');
        return this.toDto(previous);
      }
    }
    if (!catalogueSettings().ordersEnabled) throw new BadRequestException('Les commandes en ligne ne sont pas encore ouvertes. Les tarifs doivent être validés par le restaurant.');
    // Every reservation for a restaurant/slot uses this lock, across all API instances.
    // Availability and insertion share its transaction so concurrent requests cannot overbook.
    await db.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'order-slot:' + dto.restaurantId + ':' + slotStart.toISOString()}))::text`;
    const r = await db.restaurant.findUnique({ where: { id: dto.restaurantId } });
    if (!r) throw new BadRequestException('Restaurant introuvable.');
    if (!r.isActive) throw new BadRequestException('Ce restaurant est fermé. Choisissez un restaurant en activité.');
    if (!r.isOpenForOrders) throw new BadRequestException('Ce restaurant ne prend pas de commandes pour le moment.');
    let address: { street: string; postalCode: string; city: string; instructions: string | null } | null = null;
    if (dto.mode === 'DELIVERY') {
      if (!r.deliveryEnabled) throw new BadRequestException("La livraison n'est pas disponible pour ce restaurant.");
      const a = dto.addressId ? await db.address.findFirst({ where: { id: dto.addressId, userId: user.id } }) : null;
      if (!a) throw new BadRequestException('Choisissez une adresse de livraison.');
      if (!r.deliveryPostalCodes.includes(a.postalCode)) throw new BadRequestException(`Nous ne livrons pas le ${a.postalCode} depuis ce restaurant.`);
      address = a;
    }
    const date = parisParts(slotStart).date;
    const slots = await this.slotsFor(db, r.id, dto.mode, date);
    const slot = slots.find((s) => new Date(s.start).getTime() === slotStart.getTime());
    if (!slot) throw new BadRequestException("Ce créneau n'est plus disponible, choisissez-en un autre.");
    if (!slot.available) throw new ConflictException('Ce créneau est complet, choisissez-en un autre.');

    const products = await db.product.findMany({
      where: { id: { in: dto.items.map((i) => i.productId) } },
      include: { optionGroups: { include: { choices: true } } },
    });
    let subtotal = 0;
    let supplements = 0;
    const items: Prisma.OrderItemCreateWithoutOrderInput[] = [];
    for (const it of dto.items) {
      if (new Set(it.choiceIds).size !== it.choiceIds.length) throw new BadRequestException('Une option ne peut être choisie plusieurs fois.');
      const p = products.find((x) => x.id === it.productId);
      if (!p || !p.isAvailable) throw new ConflictException(`${p?.name ?? 'Un produit'} n'est plus disponible.`);
      if (!Array.isArray(p.restaurantIds) || !p.restaurantIds.includes(r.id)) throw new BadRequestException(`${p.name} n'est pas proposé par ce restaurant.`);
      const { chosen, delta } = priceSelectedOptions(p, it.choiceIds);
      if (!isPriceCents(p.basePriceCents) || !Number.isSafeInteger(p.basePriceCents + delta) || p.basePriceCents + delta <= 0) throw new BadRequestException('Le prix de cet article doit être vérifié par le restaurant.');
      subtotal += p.basePriceCents * it.quantity;
      supplements += delta * it.quantity;
      items.push({
        product: { connect: { id: p.id } }, productName: p.name, imageUrl: p.imageUrl, basePriceCents: p.basePriceCents,
        choices: chosen as unknown as Prisma.InputJsonValue, unitPriceCents: p.basePriceCents + delta, quantity: it.quantity,
        lineTotalCents: (p.basePriceCents + delta) * it.quantity,
      });
    }
    if (dto.mode === 'DELIVERY' && subtotal + supplements < r.deliveryMinimumCents) {
      throw new BadRequestException(`Le minimum de livraison est de ${(r.deliveryMinimumCents / 100).toFixed(2)} €.`);
    }
    // Tiered fee, read on the subtotal of the dishes (options and supplements included) before any fee: same amount
    // and same inclusive lower bounds as the website. A malformed stored schedule refuses the order instead of guessing.
    let fee = 0;
    if (dto.mode === 'DELIVERY') {
      try { fee = deliveryFeeCents(parseDeliveryFeeTiers(r.deliveryFeeTiers), subtotal + supplements); }
      catch { throw new ConflictException('Les frais de livraison de ce restaurant ne sont pas configurés. Appelez le restaurant.'); }
    }
    if (!Number.isSafeInteger(subtotal + supplements + fee) || subtotal + supplements + fee > 10000000 || fee < 0) throw new BadRequestException('Montant de commande invalide.');
    const order = await db.order.create({
      data: {
        user: { connect: { id: user.id } }, restaurant: { connect: { id: r.id } }, mode: dto.mode,
        slotStart, slotEnd: new Date(slot.end),
        deliveryStreet: address?.street, deliveryPostalCode: address?.postalCode, deliveryCity: address?.city, deliveryInstructions: address?.instructions,
        customerName: user.name, contactPhone: dto.contactPhone, note: dto.note || null,
        clientRequestId: requestId || null, requestFingerprint: requestId ? fingerprint : null,
        subtotalCents: subtotal, supplementsCents: supplements, deliveryFeeCents: fee, totalCents: subtotal + supplements + fee,
        items: { create: items },
      },
      include: orderInclude,
    });
    return this.toDto(order);
    }, { timeout: 10000, maxWait: 10000 });
  }

  async list(userId: string): Promise<OrderSummaryDto[]> {
    const orders = await this.prisma.order.findMany({ where: { userId }, include: orderInclude, orderBy: { createdAt: 'desc' }, take: 100 });
    return orders.map((o) => ({
      id: o.id, orderNumber: o.orderNumber, status: o.status, paymentStatus: o.paymentStatus, mode: o.mode, restaurantName: o.restaurant.name,
      slotStart: o.slotStart.toISOString(), itemCount: o.items.reduce((s, i) => s + i.quantity, 0), totalCents: o.totalCents,
      firstItemImageUrl: o.items[0]?.imageUrl ?? null, createdAt: o.createdAt.toISOString(),
    }));
  }

  async get(userId: string, id: string): Promise<OrderDto> {
    const o = await this.prisma.order.findFirst({ where: { id, userId }, include: orderInclude });
    if (!o) throw new NotFoundException('Commande introuvable.');
    return this.toDto(o);
  }

  async checkout(userId: string, id: string, client: 'web' | 'ios' = 'ios'): Promise<string> {
    if (!catalogueSettings().paymentsEnabled) throw new BadRequestException('Le paiement en ligne n’est pas encore activé.');
    const o = await this.prisma.order.findFirst({ where: { id, userId }, include: orderInclude });
    if (!o) throw new NotFoundException('Commande introuvable.');
    if (!o.restaurant.isActive) throw new ConflictException('Ce restaurant est fermé. Le paiement de cette commande est indisponible.');
    if (!['pending', 'expired'].includes(o.paymentStatus)) throw new ConflictException('Cette commande est déjà réglée.');
    if (o.status === 'CANCELLED') throw new ConflictException('Cette commande a été annulée.');
    if (o.status !== 'PENDING' || o.slotStart.getTime() <= Date.now()) throw new ConflictException('Cette commande ne peut plus être réglée. Choisissez un nouveau créneau.');
    const lineItems = o.items.map((i) => ({ name: i.productName, unitAmountCents: i.unitPriceCents, quantity: i.quantity }));
    if (o.deliveryFeeCents > 0) lineItems.push({ name: 'Frais de livraison', unitAmountCents: o.deliveryFeeCents, quantity: 1 });
    const { url } = await this.payments.createCheckout({ orderId: o.id, userId, lineItems, orderTotalCents: o.totalCents, currency: 'eur', client });
    return url;
  }

  async adminList(restaurantId: string, date?: string): Promise<OrderDto[]> {
    const d = date ?? parisParts(new Date()).date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d + 'T12:00:00Z')) || new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) !== d) throw new BadRequestException('Date invalide.');
    const from = parisToUtc(d, 0);
    const to = parisToUtc(addDays(d, 1), 0);
    const orders = await this.prisma.order.findMany({
      where: { restaurantId, paymentStatus: { in: ['paid', 'disputed', 'refunded'] }, slotStart: { gte: from, lt: to } },
      include: orderInclude, orderBy: { slotStart: 'asc' },
    });
    return orders.map((o) => this.toDto(o));
  }

  async adminStatus(id: string, status: string): Promise<OrderDto> {
    return this.prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'order-state:' + id}))::text`;
    const o = await db.order.findUnique({ where: { id }, include: orderInclude });
    if (!o) throw new NotFoundException('Commande introuvable.');
    const ok =
      (status === 'CANCELLED' && o.status !== 'COMPLETED') ||
      (o.paymentStatus === 'paid' &&
        ((o.status === 'CONFIRMED' && status === 'PREPARING') ||
          (o.status === 'PREPARING' && status === 'READY' && o.mode === 'PICKUP') ||
          (o.status === 'PREPARING' && status === 'OUT_FOR_DELIVERY' && o.mode === 'DELIVERY') ||
          (['READY', 'OUT_FOR_DELIVERY'].includes(o.status) && status === 'COMPLETED')));
    if (!ok) throw new BadRequestException(`Transition ${o.status} → ${status} non autorisée.`);
    if (status === 'CANCELLED' && o.paymentStatus === 'pending') await this.payments.expirePendingCheckouts(id, db);
    const u = await db.order.update({ where: { id }, data: { status: status as any }, include: orderInclude });
    return this.toDto(u);
    }, { timeout: 60000, maxWait: 10000 });
  }

  toDto(o: FullOrder): OrderDto {
    return {
      id: o.id, orderNumber: o.orderNumber, status: o.status, paymentStatus: o.paymentStatus, mode: o.mode,
      restaurant: { id: o.restaurant.id, name: o.restaurant.name, city: o.restaurant.city, phone: o.restaurant.phone },
      slotStart: o.slotStart.toISOString(), slotEnd: o.slotEnd.toISOString(),
      deliveryAddress: o.deliveryStreet ? { street: o.deliveryStreet, postalCode: o.deliveryPostalCode ?? '', city: o.deliveryCity ?? '', instructions: o.deliveryInstructions } : null,
      contactPhone: o.contactPhone, customerName: o.customerName, note: o.note,
      items: o.items.map((i) => ({
        id: i.id, productId: i.productId, productName: i.productName, imageUrl: i.imageUrl, basePriceCents: i.basePriceCents,
        choices: i.choices as unknown as { groupName: string; choiceName: string; priceDeltaCents: number }[],
        unitPriceCents: i.unitPriceCents, quantity: i.quantity, lineTotalCents: i.lineTotalCents,
      })),
      subtotalCents: o.subtotalCents, supplementsCents: o.supplementsCents, deliveryFeeCents: o.deliveryFeeCents, totalCents: o.totalCents,
      createdAt: o.createdAt.toISOString(), updatedAt: o.updatedAt.toISOString(),
    };
  }
}
