/* Empty disposable local database only: exercises the complete SQL upgrade and repeated seed. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
require('ts-node/register');
const { PrismaClient } = require('@prisma/client');
const { OrdersService } = require('../src/orders.service.ts');
const { CatalogController } = require('../src/controllers.ts');

const database = new URL(process.env.DATABASE_URL || 'postgresql://invalid/');
if (process.env.NODE_ENV !== 'test' || !['localhost', '127.0.0.1'].includes(database.hostname) || !/^\/ocadre_menu_audit_closed_[a-z0-9]+$/.test(database.pathname)) {
  throw new Error('Requires NODE_ENV=test and an empty disposable local ocadre_menu_audit_closed_<suffix> database.');
}
const prisma = new PrismaClient();
const server = path.resolve(__dirname, '..');

test('closure migration and repeated seed preserve historical orders while rejecting every new public path', async () => {
  try {
    const tables = await prisma.$queryRawUnsafe("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    assert.equal(tables.length, 0, 'Use an empty dedicated database; existing tables are never overwritten.');
    const migrations = path.join(server, 'prisma/migrations');
    const apply = async name => {
      const sql = fs.readFileSync(path.join(migrations, name, 'migration.sql'), 'utf8');
      // These repository migrations contain only simple DDL/DML, with no procedural SQL.
      for (const statement of sql.split(';').map(s => s.trim()).filter(Boolean)) await prisma.$executeRawUnsafe(statement);
    };
    const names = fs.readdirSync(migrations).filter(name => fs.statSync(path.join(migrations, name)).isDirectory()).sort();
    const closure = '20261209140000_close_restaurant';
    for (const name of names.filter(name => name < closure)) await apply(name);
    await prisma.$executeRawUnsafe(`INSERT INTO restaurants (id,slug,name,street,"postalCode",city,phone,"deliveryPostalCodes","updatedAt") VALUES ('saint-avold','saint-avold','Legacy restaurant','Legacy street','57500','Legacy city','0300000000',ARRAY['57500'],NOW())`);
    await prisma.user.create({ data: { id: 'legacy-user', email: 'legacy@example.test', password: 'fixture-only', name: 'Legacy fixture' } });
    await prisma.order.create({ data: { id: 'legacy-order', userId: 'legacy-user', restaurantId: 'saint-avold', mode: 'PICKUP', status: 'COMPLETED', paymentStatus: 'paid', slotStart: new Date('2026-01-01T18:00:00Z'), slotEnd: new Date('2026-01-01T18:15:00Z'), customerName: 'Legacy fixture', contactPhone: '0600000000', subtotalCents: 850, supplementsCents: 0, deliveryFeeCents: 0, totalCents: 850, items: { create: [{ productName: 'Historical pizza', basePriceCents: 850, choices: [], unitPriceCents: 850, quantity: 1, lineTotalCents: 850 }] } } });
    for (const name of names.filter(name => name >= closure)) await apply(name);
    const snapshot = await prisma.order.findUnique({ where: { id: 'legacy-order' }, include: { items: true } });
    for (let attempt = 0; attempt < 2; attempt++) {
      const seed = spawnSync(process.execPath, ['-r', 'ts-node/register', 'prisma/seed.ts'], { cwd: server, env: process.env, encoding: 'utf8' });
      assert.equal(seed.status, 0, seed.stderr);
      const closed = await prisma.restaurant.findUnique({ where: { id: 'saint-avold' } });
      assert.equal(closed.isActive, false); assert.equal(closed.isOpenForOrders, false); assert.equal(closed.deliveryEnabled, false);
      assert.deepEqual(await prisma.order.findUnique({ where: { id: 'legacy-order' }, include: { items: true } }), snapshot);
    }
    assert.equal(await prisma.restaurant.count(), 3); // closed row is retained, never recreated as active
    // Delivery fee by tiers (owner's answers of 10 December 2026). The migration keeps what the closed row had (the
    // former column defaults, as a schedule); the seed writes the owner's schedule and no minimum for the two open ones.
    const columns = (await prisma.$queryRawUnsafe(`SELECT column_name FROM information_schema.columns WHERE table_name = 'restaurants'`)).map(row => row.column_name);
    assert.ok(columns.includes('deliveryFeeTiers') && !columns.includes('deliveryFeeCents') && !columns.includes('freeDeliveryFromCents'));
    assert.deepEqual((await prisma.restaurant.findUnique({ where: { id: 'saint-avold' } })).deliveryFeeTiers, [{ fromCents: 0, feeCents: 250 }, { fromCents: 3000, feeCents: 0 }]);
    const schedule = [{ fromCents: 0, feeCents: 500 }, { fromCents: 2500, feeCents: 400 }, { fromCents: 3000, feeCents: 300 }, { fromCents: 3500, feeCents: 200 }, { fromCents: 4000, feeCents: 0 }];
    for (const id of ['forbach', 'merlebach']) {
      const open = await prisma.restaurant.findUnique({ where: { id } });
      assert.deepEqual(open.deliveryFeeTiers, schedule, id); assert.equal(open.deliveryMinimumCents, 0, id);
    }
    const catalogueSize = ['menu.json', 'menu-autres.json'].reduce((total, name) => total + JSON.parse(fs.readFileSync(path.resolve(server, '../web/assets/data', name), 'utf8')).categories.reduce((sum, category) => sum + category.items.length, 0), 0);
    assert.equal(await prisma.product.count({ where: { isAvailable: true } }), catalogueSize);
    assert.equal(await prisma.product.count({ where: { restaurantIds: { has: 'saint-avold' } } }), 0);
    const service = new OrdersService(prisma, {});
    const controller = new CatalogController(prisma, service);
    assert.deepEqual(new Set((await controller.restaurants()).items.map(r => r.id)), new Set(['forbach', 'merlebach']));
    for (const r of (await controller.restaurants()).items) { assert.deepEqual(r.deliveryFeeTiers, schedule, r.id); assert.equal(r.minimumDeliveryCents, 0, r.id); assert.equal('deliveryFeeCents' in r, false); assert.equal('freeDeliveryFromCents' in r, false); }
    await assert.rejects(controller.menu('saint-avold'), /Restaurant introuvable/);
    for (const mode of ['PICKUP', 'DELIVERY']) {
      await assert.rejects(service.slots('saint-avold', mode, '2026-12-09'), /Restaurant introuvable/);
      process.env.PRICES_VALIDATED = 'true'; process.env.ORDERS_ENABLED = 'true';
      await assert.rejects(service.create({ id: 'legacy-user', name: 'Legacy fixture' }, { restaurantId: 'saint-avold', mode, slotStart: new Date().toISOString(), contactPhone: '0600000000', items: [{ productId: 'freyming--escalope-panee', quantity: 1, choiceIds: [] }] }), /restaurant est fermé/);
    }
    assert.equal((await service.get('legacy-user', 'legacy-order')).items[0].productName, 'Historical pizza');
    assert.equal((await service.list('legacy-user')).length, 1);
    assert.equal(await prisma.order.count(), 1);
  } finally { await prisma.$disconnect(); }
});
