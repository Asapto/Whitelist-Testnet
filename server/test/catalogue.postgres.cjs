/* Dedicated disposable catalogue database only. No payments or production writes. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
require('ts-node/register');
const { PrismaService } = require('../src/prisma/prisma.service.ts');
const { OrdersService } = require('../src/orders.service.ts');
const { CatalogController } = require('../src/controllers.ts');
const { readCatalogue, readOtherCatalogue, catalogueOptionId } = require('../src/common/catalogue.ts');
const { priceSelectedOptions } = require('../src/common/product-options.ts');
const { parisParts, addDays } = require('../src/common/time.ts');

const database = new URL(process.env.DATABASE_URL || 'postgresql://invalid/');
if (process.env.NODE_ENV !== 'test' || !['localhost', '127.0.0.1'].includes(database.hostname) || !/^\/ocadre_menu_audit(?:_[a-z0-9]+|_closed_[a-z0-9]+)?$/.test(database.pathname)) {
  throw new Error('These tests require NODE_ENV=test and a dedicated local ocadre_menu_audit database.');
}
const prisma = new PrismaService();
const service = new OrdersService(prisma, {});
const catalogue = readCatalogue();
const suffix = randomUUID();
let products, user, restaurant, slot;
const defaults = (product) => product.optionGroups.flatMap((group) => group.choices.filter((choice) => choice.isDefault).map((choice) => choice.id));
const option = (product, key, id) => catalogueOptionId(product.id, key, id);
const product = (id) => products.find((entry) => entry.id === id || entry.id === `forbach--${id}`);

before(async () => {
  await prisma.$connect();
  products = await prisma.product.findMany({ where: { isAvailable: true, restaurantIds: { has: 'forbach' } }, include: { optionGroups: { orderBy: { sortOrder: 'asc' }, include: { choices: { orderBy: { sortOrder: 'asc' } } } } } });
  user = await prisma.user.create({ data: { email: `${suffix}@example.test`, password: 'fixture-not-a-real-credential', name: 'Menu audit fixture' } });
  restaurant = await prisma.restaurant.findUnique({ where: { id: 'forbach' } });
  slot = (await service.slots(restaurant.id, 'PICKUP', addDays(parisParts(new Date()).date, 1))).find((entry) => entry.available).start;
});

after(async () => {
  if (user) await prisma.order.deleteMany({ where: { userId: user.id } });
  if (user) await prisma.user.delete({ where: { id: user.id } });
  await prisma.$disconnect();
});

test('all 76 seeded products expose matching IDs, metadata and valid minimum defaults', () => {
  assert.equal(products.length, 76);
  for (const category of catalogue.categories) for (const source of category.items) {
    const saved = product(source.id);
    assert.ok(saved, source.id);
    assert.equal(saved.minimumPriceCents, source.prix_min_cents ?? null);
    assert.equal(saved.menuNumber, source.numero ?? null);
    assert.equal(saved.halalOnMenu, source.halal_carte ?? null);
    // A required group without a default (the tiramisu flavour, no price difference) takes its first choice here.
    const picked = [...defaults(saved), ...saved.optionGroups.filter((group) => group.isRequired && !group.choices.some((choice) => choice.isDefault)).map((group) => group.choices[0].id)];
    assert.equal(saved.basePriceCents + priceSelectedOptions(saved, picked).delta, source.prix_min_cents);
    assert.deepEqual(new Set(saved.optionGroups.map((group) => group.id)), new Set((source.options ?? category.options ?? []).map((key) => catalogueOptionId(source.id, key))));
    for (const group of saved.optionGroups) for (const choice of group.choices) assert.ok(choice.id.length <= 100);
  }
});

test('API returns persisted format rules and optional metadata', async () => {
  const menu = await new CatalogController(prisma, service).menu();
  assert.equal(menu.categories.length, 9);
  assert.equal(menu.categories.reduce((total, category) => total + category.products.length, 0), 76);
  const p = menu.categories.flatMap((category) => category.products).find((entry) => entry.id === product('napolitaine').id);
  assert.deepEqual(p.priceFormats, [{ name: '29 cm', priceCents: 800 }, { name: '40 cm', priceCents: 1600 }, { name: '40x60 cm', priceCents: 2300 }]);
  assert.equal(p.minimumPriceCents, 800);
  assert.equal(p.menuNumber, 1);
  assert.equal(p.optionGroups.find((group) => group.kind === 'format').choices[1].formatKey, '40');
  assert.deepEqual(p.optionGroups.find((group) => group.id.endsWith('--extra-saumon-saint-jacques-escargots')).choices[0].priceDeltaByFormat, { '29': 300, '40': 600, '40x60': 900 });
  // Owner's answer of 10 December 2026: Forbach takes Freyming's options at the same amounts, size by size.
  for (const id of ['calzone', 'epaisse']) assert.deepEqual(p.optionGroups.find((group) => group.id.endsWith('--preparation')).choices.find((choice) => choice.id.endsWith('--' + id)).priceDeltaByFormat, { '29': 100, '40': 200, '40x60': 200 });
  assert.deepEqual(p.optionGroups.find((group) => group.id.endsWith('--double-pate')).choices[0].priceDeltaByFormat, { '29': 200, '40': 400, '40x60': 600 });
});

test('every printed pizza and flamm format matches source plus size-dependent supplements', () => {
  for (const category of catalogue.categories.filter((entry) => ['pizzas', 'flamms'].includes(entry.id))) for (const source of category.items) {
    const saved = product(source.id);
    const format = saved.optionGroups.find((group) => group.kind === 'format');
    for (const [index, choice] of format.choices.entries()) {
      const ids = defaults(saved).filter((id) => !format.choices.some((entry) => entry.id === id));
      ids.push(choice.id, option(saved, 'extra-viande', 'jambon'), option(saved, 'extra-saumon-saint-jacques-escargots', 'saumon'), option(saved, 'extra-legume-fromage', 'olives'));
      // n° 29 Spéciale : les suppléments ne se paient qu'une fois les trois ingrédients inclus choisis.
      if (saved.optionGroups.some((group) => group.id === catalogueOptionId(saved.id, 'speciale-inclus'))) ids.push(...['bacon', 'thon', 'mais'].map((id) => option(saved, 'speciale-inclus', id)));
      const supplement = ({ '29': 600, '40': 1200, '40x60': 1800 })[choice.formatKey];
      assert.equal(saved.basePriceCents + priceSelectedOptions(saved, ids).delta, Math.round(source.prix_formats[index].prix * 100) + supplement, `${source.id}/${choice.formatKey}`);
    }
  }
});

test('menus stay isolated: 76 Forbach products, the Freyming leaflet products apart', async () => {
  const controller = new CatalogController(prisma, service);
  const expectedOtherIds = readOtherCatalogue().categories.flatMap((category) => category.items.map((p) => p.id));
  const idsFor = (menu) => menu.categories.flatMap((category) => category.products.map((p) => p.id));
  const forbachIds = idsFor(await controller.menu());
  assert.equal(forbachIds.length, 76);
  assert.ok(forbachIds.every((id) => id.startsWith('forbach--')));
  for (const restaurantId of ['merlebach']) {
    const menu = await controller.menu(restaurantId), ids = idsFor(menu);
    assert.deepEqual(new Set(ids), new Set(expectedOtherIds));
    assert.equal(ids.length, expectedOtherIds.length);
    assert.ok(ids.every((id) => id.startsWith('freyming--')));
    assert.ok(ids.every((id) => !id.startsWith('forbach--')));
    for (const category of menu.categories) for (const p of category.products) {
      assert.deepEqual(p.restaurantIds, ['merlebach']);
      // A dish without its own photo has no image at all, never the category picture.
      const source = readOtherCatalogue().categories.flatMap((entry) => entry.items).find((item) => item.id === p.id);
      assert.equal(p.imageUrl === null, !source.image, p.id);
    }
  }
  assert.equal(await prisma.product.count({ where: { isAvailable: true } }), 76 + expectedOtherIds.length);
  await assert.rejects(controller.menu('unknown-restaurant'), /Restaurant introuvable/);
  await assert.rejects(controller.menu('../invalid'), /Identifiant invalide/);
});

test('a valid available product cannot cross restaurant boundaries when creating an order', async () => {
  process.env.PRICES_VALIDATED = 'true'; process.env.ORDERS_ENABLED = 'true';
  const other = await prisma.product.findFirst({ where: { isAvailable: true, restaurantIds: { has: 'merlebach' } }, include: { optionGroups: { include: { choices: true } } } });
  await assert.rejects(service.create(user, { restaurantId: 'forbach', mode: 'PICKUP', slotStart: slot, contactPhone: '0612345678', items: [{ productId: other.id, quantity: 1, choiceIds: defaults(other) }] }), /n'est pas proposé par ce restaurant/);
  const p = product('napolitaine');
  const otherSlot = (await service.slots('merlebach', 'PICKUP', addDays(parisParts(new Date()).date, 1))).find((entry) => entry.available).start;
  await assert.rejects(service.create(user, { restaurantId: 'merlebach', mode: 'PICKUP', slotStart: otherSlot, contactPhone: '0612345678', items: [{ productId: p.id, quantity: 1, choiceIds: defaults(p) }] }), /n'est pas proposé par ce restaurant/);
  assert.equal(await prisma.order.count({ where: { userId: user.id } }), 0);
});

test('Freyming orders: calzone and thick dough priced +1 / +2 / +2 € in 29, 40 and 40x60 cm, with the seeded options', async () => {
  process.env.PRICES_VALIDATED = 'true'; process.env.ORDERS_ENABLED = 'true';
  const p = await prisma.product.findUnique({ where: { id: 'freyming--napolitaine' }, include: { optionGroups: { include: { choices: true } } } });
  // Each order takes the first slot still available: a slot holds a limited number of orders.
  const freeSlot = async () => (await service.slots('merlebach', 'PICKUP', addDays(parisParts(new Date()).date, 1))).find((entry) => entry.available).start;
  const order = async (choiceIds) => service.create(user, { restaurantId: 'merlebach', clientRequestId: randomUUID(), mode: 'PICKUP', slotStart: await freeSlot(), contactPhone: '0612345678', items: [{ productId: p.id, quantity: 1, choiceIds }] });
  const format = (key) => option(p, 'fmt-800-1600-2300', key);
  // 29 and 40 cm are printed on the leaflet; 40x60 (+2 €) is the owner's answer of 10 December 2026.
  for (const id of ['calzone', 'epaisse']) assert.deepEqual(p.optionGroups.flatMap((group) => group.choices).find((choice) => choice.id === option(p, 'preparation', id)).priceDeltaByFormat, { 29: 100, 40: 200, '40x60': 200 });
  assert.equal((await order([format('29'), option(p, 'preparation', 'calzone')])).totalCents, 900);
  assert.equal((await order([format('40'), option(p, 'preparation', 'epaisse'), option(p, 'double-pate', 'double')])).totalCents, 2200);
  assert.equal((await order([format('40x60'), option(p, 'double-pate', 'double'), option(p, 'extra-saumon-saint-jacques-escargots', 'escargots')])).totalCents, 3800);
  // 40x60 cm: 23 € + 2 €.
  for (const id of ['calzone', 'epaisse']) assert.equal((await order([format('40x60'), option(p, 'preparation', id)])).totalCents, 2500);
  const before = await prisma.order.count({ where: { userId: user.id } });
  await assert.rejects(order([format('29'), option(p, 'preparation', 'calzone'), option(p, 'preparation', 'epaisse')]), /incomplet ou trop nombreux/);
  assert.equal(await prisma.order.count({ where: { userId: user.id } }), before);
});

// Owner's answers of 10 December 2026 (A6, A7, A10), as persisted by the seed and served by the API.
test('Freyming Spéciale orders: free base, three included ingredients, paid supplements beyond; shared halal mark and names', async () => {
  process.env.PRICES_VALIDATED = 'true'; process.env.ORDERS_ENABLED = 'true';
  const p = await prisma.product.findUnique({ where: { id: 'freyming--speciale' }, include: { optionGroups: { orderBy: { sortOrder: 'asc' }, include: { choices: true } } } });
  assert.deepEqual(p.optionGroups.map((group) => [group.name, group.isRequired, group.minChoices, group.maxChoices]).slice(1, 3), [['Base', true, 1, 1], ['Jusqu’à 3 ingrédients inclus', false, 0, 3]]);
  assert.equal(p.description, 'Base sauce tomate ou crème, fromage. Jusqu’à 3 ingrédients au choix inclus ; au-delà, en supplément');
  const freeSlot = async () => (await service.slots('merlebach', 'PICKUP', addDays(parisParts(new Date()).date, 1))).find((entry) => entry.available).start;
  const order = async (choiceIds) => service.create(user, { restaurantId: 'merlebach', clientRequestId: randomUUID(), mode: 'PICKUP', slotStart: await freeSlot(), contactPhone: '0612345678', items: [{ productId: p.id, quantity: 1, choiceIds }] });
  const format = (key) => option(p, 'fmt-1050-2100-3000', key);
  const three = ['jambon', 'champignons-frais', 'saumon'].map((id) => option(p, 'speciale-inclus', id));
  const paid = [option(p, 'extra-legume-fromage', 'olives'), option(p, 'extra-viande', 'merguez'), option(p, 'extra-saumon-saint-jacques-escargots', 'saumon')];
  // Printed prices 10,50 / 21 / 30 €; base only, then three included ingredients, then +1+2+3 / +2+4+6 / +3+6+9 €.
  assert.equal((await order([format('29'), option(p, 'speciale-base', 'creme')])).totalCents, 1050);
  assert.equal((await order([format('40'), option(p, 'speciale-base', 'sauce-tomate'), ...three])).totalCents, 2100);
  assert.equal((await order([format('40x60'), option(p, 'speciale-base', 'creme'), ...three, ...paid])).totalCents, 4800);
  const before = await prisma.order.count({ where: { userId: user.id } });
  await assert.rejects(order([format('29'), option(p, 'speciale-base', 'creme'), ...three, option(p, 'speciale-inclus', 'olives')]), /incomplet ou trop nombreux/);
  await assert.rejects(order([format('29'), ...three]), /incomplet ou trop nombreux/);
  // While an included slot is free, the same ingredient may not be charged as a supplement; no order is created.
  await assert.rejects(order([format('29'), option(p, 'speciale-base', 'sauce-tomate'), paid[0]]), /ingrédients inclus encore disponibles/);
  await assert.rejects(order([format('40'), option(p, 'speciale-base', 'creme'), three[0], three[1], paid[1]]), /ingrédients inclus encore disponibles/);
  assert.equal(await prisma.order.count({ where: { userId: user.id } }), before);
  const saved = Object.fromEntries((await prisma.product.findMany({ where: { id: { in: ['forbach--poivre', 'freyming--poivre', 'forbach--salade-poulet-marine-chaud', 'freyming--salade-poulet-marine', 'forbach--salade-ocadre', 'freyming--salade-ocadre', 'forbach--pizza-nutella', 'freyming--pizza-dessert', 'forbach--arancina-viande', 'freyming--arancini-viande'] } } })).map((entry) => [entry.id, entry]));
  for (const id of ['forbach--poivre', 'freyming--poivre', 'forbach--salade-poulet-marine-chaud', 'freyming--salade-poulet-marine']) assert.equal(saved[id].halalOnMenu, true, id);
  for (const id of ['forbach--salade-ocadre', 'freyming--salade-ocadre']) assert.equal(saved[id].halalOnMenu, false, id);
  assert.deepEqual(['forbach--pizza-nutella', 'freyming--pizza-dessert', 'forbach--arancina-viande', 'freyming--arancini-viande', 'forbach--salade-poulet-marine-chaud', 'freyming--salade-poulet-marine'].map((id) => saved[id].name), ['Pizza Nutella', 'Pizza Nutella', 'Arancini', 'Arancini', 'Poulet mariné', 'Poulet mariné']);
  assert.equal(await prisma.product.count({ where: { isAvailable: true, NOT: { allergens: { isEmpty: true } } } }), 0);
});

test('a shared category never serves one restaurant\u2019s subtitle to the other', async () => {
  const controller = new CatalogController(prisma, service);
  const local = { forbach: readCatalogue(), merlebach: readOtherCatalogue() };
  for (const [restaurantId, source] of Object.entries(local)) for (const category of (await controller.menu(restaurantId)).categories) {
    const own = source.categories.find((entry) => entry.id === category.id).sous_titre;
    assert.ok(category.description === null || category.description === own, `${restaurantId}/${category.id}`);
  }
});

test('Forbach: calzone on 28 pizzas and 6 flamms (Freyming triangles), thick dough on 33 pizzas; Bacon and Kansas only offer 29 cm', () => {
  const offers = (p, id) => p.optionGroups.some((g) => /--preparation(-calzone|-epaisse)?$/.test(g.id) && g.choices.some((c) => c.id.endsWith('--' + id)));
  const numbers = (list) => list.map((p) => p.menuNumber).sort((a, b) => a - b);
  const pizzas = products.filter((p) => p.categoryId === 'pizzas'), flamms = products.filter((p) => p.categoryId === 'flamms');
  assert.deepEqual(numbers(pizzas.filter((p) => !offers(p, 'calzone'))), [16, 26, 29, 30, 32, 34, 35]);
  // Owner's answer of 10 December 2026: n° 27 is the Sucuk, exactly as at Freyming, calzone included.
  assert.equal(pizzas.find((p) => p.menuNumber === 27).id, 'forbach--sucuk');
  // Its picture is the one the owner sent the same day; the retired Carbo picture is never reused.
  assert.match(pizzas.find((p) => p.menuNumber === 27).imageUrl, /\/assets\/img\/plats\/forbach\/sucuk\.jpg$/);
  assert.equal(pizzas.filter((p) => offers(p, 'calzone')).length, 28);
  assert.deepEqual(numbers(pizzas.filter((p) => !offers(p, 'epaisse'))), [34, 35]);
  assert.deepEqual(flamms.filter((p) => !offers(p, 'calzone')).map((p) => p.id).sort(), ['forbach--flamm-poulet', 'forbach--flamm-saint-jacques']);
  assert.equal(flamms.filter((p) => offers(p, 'calzone')).length, 6);
  assert.ok(flamms.every((p) => !offers(p, 'epaisse')));
  assert.ok(!products.some((p) => p.optionGroups.some((g) => g.id.endsWith('--calzone'))));
  for (const id of ['bacon', 'kansas']) {
    const p = product(id);
    assert.deepEqual(p.optionGroups.find((g) => g.kind === 'format').choices.map((c) => c.formatKey), ['29']);
    assert.ok(!p.optionGroups.some((g) => g.id.endsWith('--double-pate')));
    assert.throws(() => priceSelectedOptions(p, [...defaults(p), option(p, 'preparation', 'calzone')]));
  }
});

test('orders use DB prices, a single format delta and authoritative snapshots despite client amounts', async () => {
  process.env.PRICES_VALIDATED = 'true'; process.env.ORDERS_ENABLED = 'true';
  const p = product('napolitaine');
  const choiceIds = [option(p, 'fmt-800-1600-2300', '40'), option(p, 'preparation', 'calzone'), option(p, 'double-pate', 'double'), option(p, 'extra-viande', 'jambon'), option(p, 'extra-saumon-saint-jacques-escargots', 'saumon'), option(p, 'extra-legume-fromage', 'olives')];
  // 40 cm : 16 € + calzone 2 € + double pâte 4 € + jambon 4 € + saumon 6 € + olives 2 € = 34 € ; suppléments au-delà de la base 8 € : 26 €.
  const order = await service.create(user, { restaurantId: restaurant.id, clientRequestId: randomUUID(), mode: 'PICKUP', slotStart: slot, contactPhone: '0612345678', totalCents: 1, items: [{ productId: p.id, quantity: 2, choiceIds, unitPriceCents: 1 }] });
  assert.equal(order.items[0].unitPriceCents, 3400);
  assert.equal(order.totalCents, 6800);
  assert.equal(order.supplementsCents, 5200);
  assert.equal(order.items[0].choices.find((c) => c.choiceName === 'Saumon').priceDeltaCents, 600);
  const special = product('speciale');
  // n° 29 (réponse du propriétaire du 10 décembre 2026) : une base, jusqu'à 3 ingrédients inclus, puis les suppléments payants.
  const included = catalogueOptionId(special.id, 'speciale-inclus');
  const allSupplements = special.optionGroups.flatMap((group) => group.kind === 'format' || group.isRequired ? group.choices.filter((choice) => choice.isDefault).map((choice) => choice.id) : group.id === included ? group.choices.slice(0, group.maxChoices).map((choice) => choice.id) : group.choices.map((choice) => choice.id));
  // Format, base, 3 ingrédients inclus, pâte épaisse, double pâte, 18 légumes ou fromages, 15 viandes ou poissons, saumon, Saint-Jacques, escargots.
  assert.equal(allSupplements.length, 43);
  const full = await service.create(user, { restaurantId: restaurant.id, clientRequestId: randomUUID(), mode: 'PICKUP', slotStart: slot, contactPhone: '0612345678', items: [{ productId: special.id, quantity: 1, choiceIds: allSupplements }] });
  // 29 cm : 10,50 + 1 + 2 + 18 x 1 + 15 x 2 + 3 x 3 = 70,50 €.
  assert.equal(full.totalCents, 7050);
});

test('pasta/ravioli sauces are mandatory, first cheese included and optional same second cheese is 50 cents', () => {
  for (const [id, base] of [['pates-composer', 980], ['raviolis-maison', 1080]]) {
    const p = product(id), ids = defaults(p).filter((cid) => !cid.includes('--fromage-inclus--'));
    ids.push(option(p, 'fromage-inclus', 'emmental'));
    assert.equal(p.basePriceCents + priceSelectedOptions(p, ids).delta, base + 100);
    assert.throws(() => priceSelectedOptions(p, ids.filter((cid) => !cid.includes('--sauce-pates--'))));
    assert.equal(priceSelectedOptions(p, [...ids, option(p, 'deuxieme-fromage', 'emmental')]).delta, 150);
    assert.ok(ids.includes(option(p, 'fromage-inclus', 'emmental')));
  }
});

test('Spéciale needs one base, accepts zero to three included ingredients, charges beyond; Nutella comes in three sizes', () => {
  const p = product('speciale'), ids = defaults(p);
  // Défauts : le format 29 cm et la base « Sauce tomate » ; aucun ingrédient coché d'avance.
  assert.deepEqual(ids, [option(p, 'fmt-1050-2100-3000', '29'), option(p, 'speciale-base', 'sauce-tomate')]);
  assert.deepEqual(p.optionGroups.map((group) => [group.name, group.isRequired, group.minChoices, group.maxChoices]).slice(1, 3), [['Base', true, 1, 1], ['Jusqu’à 3 ingrédients inclus', false, 0, 3]]);
  assert.equal(p.basePriceCents + priceSelectedOptions(p, ids).delta, 1050);
  const three = ['jambon', 'champignons-frais', 'saumon'].map((id) => option(p, 'speciale-inclus', id));
  const cream = [option(p, 'fmt-1050-2100-3000', '40x60'), option(p, 'speciale-base', 'creme')];
  assert.equal(p.basePriceCents + priceSelectedOptions(p, [...ids, ...three]).delta, 1050);
  assert.equal(p.basePriceCents + priceSelectedOptions(p, [...cream, ...three]).delta, 3000);
  // Au-delà de trois : suppléments payants, 3 + 6 + 9 € en 40x60 cm.
  assert.equal(p.basePriceCents + priceSelectedOptions(p, [...cream, ...three, option(p, 'extra-legume-fromage', 'olives'), option(p, 'extra-viande', 'merguez'), option(p, 'extra-saumon-saint-jacques-escargots', 'saumon')]).delta, 4800);
  assert.throws(() => priceSelectedOptions(p, [...ids, ...three, option(p, 'speciale-inclus', 'olives')]));
  // Une place incluse libre : pas de supplément payant pour un ingrédient de la liste ; les escargots (supplément seulement) restent facturés.
  assert.throws(() => priceSelectedOptions(p, [...ids, option(p, 'extra-legume-fromage', 'olives')]), /ingrédients inclus encore disponibles/);
  assert.equal(p.basePriceCents + priceSelectedOptions(p, [...ids, option(p, 'extra-saumon-saint-jacques-escargots', 'escargots')]).delta, 1350);
  assert.throws(() => priceSelectedOptions(p, ids.slice(0, 1)));
  assert.throws(() => priceSelectedOptions(p, [...ids, option(p, 'speciale-base', 'creme')]));
  const nutella = product('pizza-nutella');
  // Owner's answer b20 (10 December 2026): three sizes at Forbach too, with Freyming's printed labels and prices.
  const sizes = nutella.optionGroups.find((group) => group.kind === 'format');
  assert.deepEqual(sizes.choices.map((choice) => [choice.name, nutella.basePriceCents + choice.priceDeltaCents]), [['2-4 personnes', 1100], ['4-8 personnes', 2000], ['8-12 personnes', 3000]]);
  for (const [size, cents] of [['2-4-personnes', 1100], ['4-8-personnes', 2000], ['8-12-personnes', 3000]]) {
    const chosen = option(nutella, 'fmt-parts-1100-2000-3000', size);
    assert.equal(nutella.basePriceCents + priceSelectedOptions(nutella, [chosen, option(nutella, 'fruits-nutella', 'ananas')]).delta, cents);
    assert.equal(nutella.basePriceCents + priceSelectedOptions(nutella, [chosen, option(nutella, 'fruits-nutella', 'banane'), option(nutella, 'fruits-nutella', 'poire'), option(nutella, 'fruits-nutella', 'ananas')]).delta, cents);
    assert.throws(() => priceSelectedOptions(nutella, [chosen]));
  }
  // The former two-size choices are gone from the persisted product: an old cart line cannot be priced.
  assert.ok(!nutella.optionGroups.some((group) => group.choices.some((choice) => /--fmt-1100-2000--/.test(choice.id))));
  for (const old of ['normale', 'maxi']) assert.throws(() => priceSelectedOptions(nutella, [`forbach--pizza-nutella--fmt-1100-2000--${old}`, option(nutella, 'fruits-nutella', 'banane')]));
});

test('owner answers of 10 December 2026 as seeded: Freyming prices at Forbach, one tiramisu line, delivery fee by tiers in both restaurants', async () => {
  process.env.PRICES_VALIDATED = 'true'; process.env.ORDERS_ENABLED = 'true';
  const schedule = [{ fromCents: 0, feeCents: 500 }, { fromCents: 2500, feeCents: 400 }, { fromCents: 3000, feeCents: 300 }, { fromCents: 3500, feeCents: 200 }, { fromCents: 4000, feeCents: 0 }];
  const published = (await new CatalogController(prisma, service).restaurants()).items;
  assert.deepEqual(published.map((r) => [r.id, r.deliveryFeeTiers, r.minimumDeliveryCents]).sort(), [['forbach', schedule, 0], ['merlebach', schedule, 0]]);
  // Common dishes: the same persisted prices in both restaurants, format by format.
  const other = (id) => prisma.product.findUnique({ where: { id }, include: { optionGroups: { orderBy: { sortOrder: 'asc' }, include: { choices: { orderBy: { sortOrder: 'asc' } } } } } });
  const formats = (p) => (p.optionGroups.find((group) => group.kind === 'format')?.choices ?? [{ priceDeltaCents: 0 }]).map((choice) => p.basePriceCents + choice.priceDeltaCents);
  for (const [mine, theirs, expected] of [['sicilienne', 'freyming--sicilienne', [950, 1900, 2700]], ['sucuk', 'freyming--sucuk', [1050, 2100, 3000]], ['flamm-tradition', 'freyming--flamm', [850, 1700, 2450]],
    ['escalope-parmigiana', 'freyming--escalope-parmigiana', [1450]], ['tiramisu', 'freyming--tiramisu', [400]], ['mousse-chocolat', 'freyming--mousse-chocolat', [300]]]) {
    assert.deepEqual(formats(product(mine)), expected, mine);
    assert.deepEqual(formats(await other(theirs)), expected, theirs);
  }
  assert.equal(product('carbo'), undefined);
  assert.equal(product('tiramisu-nutella'), undefined);
  for (const id of ['forbach--carbo', 'forbach--tiramisu-nutella']) { const retired = await prisma.product.findUnique({ where: { id } }); assert.ok(retired === null || retired.isAvailable === false, id); }
  assert.match(product('sicilienne').description, /huile piquante$/);
  assert.match(product('napolitaine').description, /Pepperoni \(saucisson\)/);
  assert.match(product('escalope-parmigiana').description, /parmesan, mozzarella/);
  // Tiramisu: one line, the flavour is a required choice without price difference.
  const tiramisu = product('tiramisu');
  await assert.rejects(service.create(user, { restaurantId: 'forbach', mode: 'PICKUP', slotStart: slot, contactPhone: '0612345678', items: [{ productId: tiramisu.id, quantity: 1, choiceIds: [] }] }), /Parfum/);
  const flavoured = await service.create(user, { restaurantId: 'forbach', mode: 'PICKUP', slotStart: slot, contactPhone: '0612345678', items: [{ productId: tiramisu.id, quantity: 1, choiceIds: [option(tiramisu, 'parfum-tiramisu', 'speculos')] }] });
  assert.equal(flavoured.totalCents, 400);
  // Delivery at Forbach on real seeded prices: fee read on the amount before fee, lower bounds included.
  const address = await prisma.address.create({ data: { userId: user.id, label: 'Fixture', street: '2 rue du Test', postalCode: restaurant.deliveryPostalCodes[0], city: 'Forbach' } });
  const p = product('sicilienne'), q = product('napolitaine'), water = product('eau-50');
  const line = (item, key, quantity = 1) => ({ productId: item.id, quantity, choiceIds: defaults(item).filter((id) => !/--fmt-[0-9-]+--/.test(id)).concat(key ? [item.optionGroups.find((group) => group.kind === 'format').choices.find((choice) => choice.formatKey === key).id] : []) });
  for (const [items, amount, fee] of [
    [[line(p, '29')], 950, 500], [[line(p, '29'), line(q, '29'), line(water, null, 3)], 2350, 500], [[line(p, '29'), line(q, '40')], 2550, 400],
    [[line(p, '29'), line(q, '40'), line(water, null, 2)], 2950, 400], [[line(q, '40'), line(q, '29'), line(water, null, 3)], 3000, 300],
    [[line(p, '40'), line(q, '40')], 3500, 200], [[line(p, '40'), line(q, '40'), line(water, null, 2)], 3900, 200], [[line(q, '40'), line(q, '40'), line(q, '29')], 4000, 0]]) {
    const deliverySlot = (await service.slots('forbach', 'DELIVERY', addDays(parisParts(new Date()).date, 1))).find((entry) => entry.available).start;
    const created = await service.create(user, { restaurantId: 'forbach', mode: 'DELIVERY', addressId: address.id, slotStart: deliverySlot, contactPhone: '0612345678', items });
    assert.equal(created.subtotalCents + created.supplementsCents, amount, String(amount));
    assert.equal(created.deliveryFeeCents, fee, String(amount));
    assert.equal(created.totalCents, amount + fee, String(amount));
  }
  await prisma.order.deleteMany({ where: { userId: user.id } });
  await prisma.address.delete({ where: { id: address.id } });
});

test('ordering and payments remain disabled without explicit test opt-in', () => {
  process.env.PRICES_VALIDATED = 'false'; process.env.ORDERS_ENABLED = 'false';
  const { catalogueSettings } = require('../src/common/catalogue.ts');
  assert.equal(catalogueSettings().ordersEnabled, false);
  assert.equal(catalogueSettings().paymentsEnabled, false);
});
