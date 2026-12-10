import { Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Put, Query, Req, Res, UnauthorizedException, UseGuards, BadRequestException } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Address, User } from '@prisma/client';
import { PrismaService } from './prisma/prisma.service';
import { AdminGuard, AuthGuard, CurrentUser, isAdminUser } from './common/auth';
import { OrdersService } from './orders.service';
import { parisParts, toMin, addDays } from './common/time';
import * as D from './dto';
import { catalogueSettings } from './common/catalogue';
import { DeliveryFeeTier, parseDeliveryFeeTiers } from './common/delivery-fee';

/** Stored schedule as served by the API; a malformed one is served empty (and delivery orders are refused). */
const feeTiers = (stored: unknown): DeliveryFeeTier[] => { try { return parseDeliveryFeeTiers(stored); } catch { return []; } };
import type { Request, Response } from 'express';
import { WebSessionsService, requireWebOrigin } from './common/web-sessions';
import { DateStringPipe, OpaqueIdPipe } from './common/validation';

const userDto = (u: User): D.UserDto => ({ id: u.id, email: u.email, name: u.name, phone: u.phone, isAdmin: isAdminUser(u), createdAt: u.createdAt.toISOString() });
const DUMMY_PASSWORD_HASH = '$2b$12$pHGUrRvpEV9zBnepsBt/d.7o/ovQamNCuxdU.g1LfBL0vzvw5F1dG';

@ApiTags('auth')
@Controller()
export class AuthController {
  constructor(private prisma: PrismaService, private jwt: JwtService, private sessions: WebSessionsService) {}

  private async createUser(dto: D.SignupDto): Promise<User> {
    const email = dto.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('Un compte existe déjà avec cet e-mail.');
    try { return await this.prisma.user.create({ data: { email, name: dto.name.trim(), password: await bcrypt.hash(dto.password, 12) } }); }
    catch (error) { if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Un compte existe déjà avec cet e-mail.'); throw error; }
  }

  private async authenticate(dto: D.LoginDto): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.trim().toLowerCase() } });
    const valid = await bcrypt.compare(dto.password, user?.password || DUMMY_PASSWORD_HASH);
    if (!user || !valid) throw new UnauthorizedException('E-mail ou mot de passe incorrect.');
    if (bcrypt.getRounds(user.password) < 12) await this.prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(dto.password, 12) } });
    return user;
  }

  @Post('signup') @ApiOkResponse({ type: D.AuthResponseDto })
  async signup(@Body() dto: D.SignupDto): Promise<D.AuthResponseDto> {
    const u = await this.createUser(dto);
    return { token: await this.jwt.signAsync({ sub: u.id }), user: { id: u.id, email: u.email, name: u.name } };
  }

  @Post('auth/login') @ApiOkResponse({ type: D.AuthResponseDto })
  async login(@Body() dto: D.LoginDto): Promise<D.AuthResponseDto> {
    const u = await this.authenticate(dto);
    return { token: await this.jwt.signAsync({ sub: u.id }), user: { id: u.id, email: u.email, name: u.name } };
  }

  @Post('auth/web/signup') @ApiOkResponse({ type: D.WebAuthResponseDto })
  async webSignup(@Body() dto: D.SignupDto, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<D.WebAuthResponseDto> {
    requireWebOrigin(req);
    const user = await this.createUser(dto);
    return { user: { id: user.id, email: user.email, name: user.name }, csrfToken: await this.sessions.create(user.id, req, res) };
  }

  @Post('auth/web/login') @ApiOkResponse({ type: D.WebAuthResponseDto })
  async webLogin(@Body() dto: D.LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<D.WebAuthResponseDto> {
    requireWebOrigin(req);
    const user = await this.authenticate(dto);
    return { user: { id: user.id, email: user.email, name: user.name }, csrfToken: await this.sessions.create(user.id, req, res) };
  }

  @Get('auth/web/session') @UseGuards(AuthGuard)
  webSession(@CurrentUser() user: User, @Req() req: Request & { csrfToken?: string }) {
    if (!req.csrfToken) throw new UnauthorizedException('Veuillez vous connecter depuis le site.');
    return { user: userDto(user), csrfToken: req.csrfToken };
  }

  @Post('auth/web/logout') @UseGuards(AuthGuard)
  async webLogout(@Req() req: Request & { webSessionId?: string }, @Res({ passthrough: true }) res: Response) {
    if (!req.webSessionId) throw new UnauthorizedException('Veuillez vous connecter depuis le site.');
    await this.sessions.revoke(req, res);
    return { success: true };
  }

  @Get('auth/me') @UseGuards(AuthGuard) @ApiBearerAuth() @ApiOkResponse({ type: D.MeResponseDto })
  me(@CurrentUser() u: User): D.MeResponseDto {
    return { user: userDto(u) };
  }

  @Patch('profile') @UseGuards(AuthGuard) @ApiBearerAuth() @ApiOkResponse({ type: D.MeResponseDto })
  async profile(@CurrentUser() u: User, @Body() dto: D.UpdateProfileDto): Promise<D.MeResponseDto> {
    const up = await this.prisma.user.update({ where: { id: u.id }, data: { name: dto.name?.trim() || undefined, phone: dto.phone === '' ? null : dto.phone } });
    return { user: userDto(up) };
  }
}

@ApiTags('catalogue')
@Controller()
export class CatalogController {
  constructor(private prisma: PrismaService, private orders: OrdersService) {}

  @Get('settings')
  settings() { return catalogueSettings(); }

  @Get('restaurants') @ApiOkResponse({ type: D.RestaurantListDto })
  async restaurants(): Promise<D.RestaurantListDto> {
    const rs = await this.prisma.restaurant.findMany({ where: { isActive: true }, include: { openingHours: true }, orderBy: { slug: 'desc' } });
    const now = parisParts(new Date());
    const days = ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
    return {
      items: rs.map((r) => {
        const hours = r.openingHours.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.opensAt.localeCompare(b.opensAt));
        const open = hours.some((h) => h.dayOfWeek === now.dayOfWeek && now.minutes >= toMin(h.opensAt) && now.minutes < toMin(h.closesAt));
        let next: string | null = null;
        if (!open) {
          for (let i = 0; i < 8 && !next; i++) {
            const dow = ((now.dayOfWeek - 1 + i) % 7) + 1;
            const h = hours.find((x) => x.dayOfWeek === dow && (i > 0 || toMin(x.opensAt) > now.minutes));
            if (h) next = `${i === 0 ? "aujourd'hui" : i === 1 ? 'demain' : days[dow]} ${h.opensAt.replace(':', 'h')}`;
          }
        }
        return {
          id: r.id, slug: r.slug, name: r.name, street: r.street, postalCode: r.postalCode, city: r.city, phone: r.phone, imageUrl: r.imageUrl,
          deliveryEnabled: r.deliveryEnabled, deliveryFeeTiers: feeTiers(r.deliveryFeeTiers), minimumDeliveryCents: r.deliveryMinimumCents, deliveryPostalCodes: r.deliveryPostalCodes, isOpenForOrders: r.isOpenForOrders, isActive: r.isActive,
          openingHours: hours.map((h) => ({ dayOfWeek: h.dayOfWeek, opensAt: h.opensAt, closesAt: h.closesAt })), isOpenNow: open && r.isOpenForOrders, nextOpeningLabel: open ? null : next,
        };
      }),
    };
  }

  @Get('restaurants/:id/slots') @ApiOkResponse({ type: D.SlotListDto })
  @ApiQuery({ name: 'mode', enum: ['DELIVERY', 'PICKUP'] }) @ApiQuery({ name: 'date' })
  async slots(@Param('id', OpaqueIdPipe) id: string, @Query('mode') mode: string, @Query('date', DateStringPipe) date: string): Promise<D.SlotListDto> {
    if (!['DELIVERY', 'PICKUP'].includes(mode)) throw new BadRequestException('Mode invalide.');
    return { date, slots: await this.orders.slots(id, mode, date) };
  }

  @Get('menu') @ApiOkResponse({ type: D.MenuDto })
  @ApiQuery({ name: 'restaurantId', type: String, required: false, description: 'Restaurant demandé ; Forbach par défaut.' })
  async menu(@Query('restaurantId') restaurantId: string = 'forbach'): Promise<D.MenuDto> {
    new OpaqueIdPipe().transform(restaurantId);
    if (!await this.prisma.restaurant.findFirst({ where: { id: restaurantId, isActive: true }, select: { id: true } })) throw new NotFoundException('Restaurant introuvable.');
    const cats = await this.prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        products: {
          where: { isAvailable: true, restaurantIds: { has: restaurantId } },
          orderBy: { sortOrder: 'asc' },
          include: { optionGroups: { orderBy: { sortOrder: 'asc' }, include: { choices: { orderBy: { sortOrder: 'asc' } } } } },
        },
      },
    });
    return {
      categories: cats.filter((c) => c.products.length > 0).map((c) => ({
        id: c.id, slug: c.slug, name: c.name, description: c.description, sortOrder: c.sortOrder,
        products: c.products.map((p) => ({
          id: p.id, categoryId: p.categoryId, name: p.name, description: p.description, ingredients: p.ingredients, allergens: p.allergens,
          basePriceCents: p.basePriceCents, minimumPriceCents: p.minimumPriceCents, priceFormats: p.priceFormats as unknown as D.PriceFormatDto[] | null,
          menuNumber: p.menuNumber, halalOnMenu: p.halalOnMenu, restaurantIds: p.restaurantIds, imageUrl: p.imageUrl, isFeatured: p.isFeatured, isAvailable: p.isAvailable, sortOrder: p.sortOrder,
          optionGroups: p.optionGroups.map((g) => ({
            id: g.id, name: g.name, kind: g.kind as 'standard' | 'format', isRequired: g.isRequired, minChoices: g.minChoices, maxChoices: g.maxChoices, sortOrder: g.sortOrder,
            choices: g.choices.map((ch) => ({ id: ch.id, name: ch.name, priceDeltaCents: ch.priceDeltaCents, formatKey: ch.formatKey, priceDeltaByFormat: ch.priceDeltaByFormat as Record<string, number> | null, isDefault: ch.isDefault, sortOrder: ch.sortOrder })),
          })),
        })),
      })),
    };
  }
}

const addrDto = (a: Address): D.AddressDto => ({ id: a.id, label: a.label, street: a.street, postalCode: a.postalCode, city: a.city, instructions: a.instructions, isDefault: a.isDefault, createdAt: a.createdAt.toISOString() });

@ApiTags('compte')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller()
export class AccountController {
  constructor(private prisma: PrismaService) {}

  @Get('favorites') @ApiOkResponse({ type: D.FavoritesDto })
  async favorites(@CurrentUser() u: User): Promise<D.FavoritesDto> {
    const f = await this.prisma.favorite.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' } });
    return { productIds: f.map((x) => x.productId) };
  }
  @Put('favorites/:productId') @ApiOkResponse({ type: D.FavoriteToggleDto })
  async addFav(@CurrentUser() u: User, @Param('productId', OpaqueIdPipe) productId: string): Promise<D.FavoriteToggleDto> {
    if (!(await this.prisma.product.findUnique({ where: { id: productId } }))) throw new NotFoundException('Produit introuvable.');
    await this.prisma.favorite.upsert({ where: { userId_productId: { userId: u.id, productId } }, create: { userId: u.id, productId }, update: {} });
    return { productId, isFavorite: true };
  }
  @Delete('favorites/:productId') @ApiOkResponse({ type: D.FavoriteToggleDto })
  async delFav(@CurrentUser() u: User, @Param('productId', OpaqueIdPipe) productId: string): Promise<D.FavoriteToggleDto> {
    await this.prisma.favorite.deleteMany({ where: { userId: u.id, productId } });
    return { productId, isFavorite: false };
  }

  @Get('addresses') @ApiOkResponse({ type: D.AddressListDto })
  async addresses(@CurrentUser() u: User): Promise<D.AddressListDto> {
    const a = await this.prisma.address.findMany({ where: { userId: u.id }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] });
    return { items: a.map(addrDto) };
  }
  @Post('addresses') @ApiOkResponse({ type: D.AddressDto })
  async addAddress(@CurrentUser() u: User, @Body() dto: D.CreateAddressDto): Promise<D.AddressDto> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${u.id} FOR UPDATE`;
      const count = await tx.address.count({ where: { userId: u.id } });
      if (count >= 50) throw new BadRequestException('Vous pouvez enregistrer au maximum 50 adresses.');
      const isDefault = count === 0 || !!dto.isDefault;
      if (isDefault) await tx.address.updateMany({ where: { userId: u.id }, data: { isDefault: false } });
      return addrDto(await tx.address.create({ data: { ...dto, isDefault, userId: u.id } }));
    });
  }
  @Patch('addresses/:id') @ApiOkResponse({ type: D.AddressDto })
  async editAddress(@CurrentUser() u: User, @Param('id', OpaqueIdPipe) id: string, @Body() dto: D.UpdateAddressDto): Promise<D.AddressDto> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${u.id} FOR UPDATE`;
      if (!(await tx.address.findFirst({ where: { id, userId: u.id } }))) throw new NotFoundException('Adresse introuvable.');
      if (dto.isDefault) await tx.address.updateMany({ where: { userId: u.id }, data: { isDefault: false } });
      return addrDto(await tx.address.update({ where: { id }, data: dto }));
    });
  }
  @Delete('addresses/:id') @ApiOkResponse({ type: D.SuccessDto })
  async delAddress(@CurrentUser() u: User, @Param('id', OpaqueIdPipe) id: string): Promise<D.SuccessDto> {
    const r = await this.prisma.address.deleteMany({ where: { id, userId: u.id } });
    if (!r.count) throw new NotFoundException('Adresse introuvable.');
    return { success: true };
  }
}

@ApiTags('commandes')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private orders: OrdersService) {}
  @Post() @ApiOkResponse({ type: D.OrderDto })
  create(@CurrentUser() u: User, @Body() dto: D.CreateOrderDto): Promise<D.OrderDto> { return this.orders.create(u, dto); }
  @Get() @ApiOkResponse({ type: D.OrderSummaryListDto })
  async list(@CurrentUser() u: User): Promise<D.OrderSummaryListDto> { return { items: await this.orders.list(u.id) }; }
  @Get(':id') @ApiOkResponse({ type: D.OrderDto })
  get(@CurrentUser() u: User, @Param('id', OpaqueIdPipe) id: string): Promise<D.OrderDto> { return this.orders.get(u.id, id); }
  @Post(':id/checkout') @ApiOkResponse({ type: D.CheckoutResponseDto })
  async checkout(@CurrentUser() u: User, @Param('id', OpaqueIdPipe) id: string, @Query('client') client?: string): Promise<D.CheckoutResponseDto> {
    if (client && !['web', 'ios'].includes(client)) throw new BadRequestException('Client invalide.');
    return { checkoutUrl: await this.orders.checkout(u.id, id, client === 'web' ? 'web' : 'ios') };
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AuthGuard, AdminGuard)
@Controller('admin/orders')
export class AdminController {
  constructor(private orders: OrdersService) {}
  @Get() @ApiOkResponse({ type: D.OrderListDto }) @ApiQuery({ name: 'restaurantId' }) @ApiQuery({ name: 'date', required: false })
  async list(@Query('restaurantId', OpaqueIdPipe) restaurantId: string, @Query('date', new DateStringPipe(true)) date?: string): Promise<D.OrderListDto> {
    return { items: await this.orders.adminList(restaurantId, date || undefined) };
  }
  @Patch(':id/status') @ApiOkResponse({ type: D.OrderDto })
  status(@Param('id', OpaqueIdPipe) id: string, @Body() dto: D.UpdateStatusDto): Promise<D.OrderDto> { return this.orders.adminStatus(id, dto.status); }
}

export { addDays };
