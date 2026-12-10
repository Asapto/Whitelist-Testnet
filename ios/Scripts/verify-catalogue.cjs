const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const iosRoot = path.resolve(__dirname, '..');
const menu = JSON.parse(fs.readFileSync(path.resolve(iosRoot, '../web/assets/data/menu.json'), 'utf8'));
const otherMenu = JSON.parse(fs.readFileSync(path.resolve(iosRoot, '../web/assets/data/menu-autres.json'), 'utf8'));
const forbachProducts = menu.categories.flatMap(category => category.items);
const otherProducts = otherMenu.categories.flatMap(category => category.items);
const products = [...forbachProducts, ...otherProducts];
const source = fs.readFileSync(path.join(iosRoot, 'Sources/App/ProductPhotos.swift'), 'utf8');
const entries = [...source.matchAll(/^        "([a-z0-9-]+)": "(Dish_[a-z0-9_]+)",$/gm)];
const mapping = new Map(entries.map(match => [match[1], match[2]]));
const pathEntries = [...source.matchAll(/^        "(assets\/img\/plats\/[^\"]+)": "(Dish_[a-z0-9_]+)",$/gm)];
const imagePaths = new Map(pathEntries.map(match => [match[1], match[2]]));
// Counts are derived from the catalogues; a dish without its own photo has no bundled image.
const illustrated = products.filter(product => product.image !== undefined);
const withoutPhoto = products.filter(product => product.image === undefined);
assert.equal(forbachProducts.length, 76);
assert.ok(forbachProducts.every(product => product.id.startsWith('forbach--')));
// Owner's answer of 10 December 2026: n° 27 is the Sucuk at Forbach too. Since the five pictures he sent the same day
// (Sucuk, Flamm Carbo, Parisienne salad, Lambrusco, square Pizza Nutella), every dish of both menus has its own photo.
assert.deepEqual(withoutPhoto.map(product => product.id), []);
for (const id of ['forbach--sucuk', 'freyming--sucuk', 'freyming--flamm-carbo', 'freyming--salade-parisienne', 'freyming--lambrusco']) assert.ok(mapping.has(id), `Photo expected: ${id}`);
assert.ok(otherProducts.length > 0 && otherProducts.every(product => product.id.startsWith('freyming--')));
assert.equal(new Set(products.map(product => product.id)).size, products.length);
assert.equal(entries.length, illustrated.length);
assert.equal(mapping.size, illustrated.length);
assert.equal(new Set(mapping.values()).size, illustrated.length);
assert.equal(imagePaths.size, illustrated.length);
assert.deepEqual(menu.restaurant_ids, ['forbach']);
assert.deepEqual(otherMenu.restaurant_ids, ['merlebach']);
assert.deepEqual([...mapping.keys()].sort(), illustrated.map(product => product.id).sort());
for (const product of withoutPhoto) assert.ok(!mapping.has(product.id) && !source.includes(`"${product.id}"`), `No photo expected: ${product.id}`);

const assetRoot = path.join(iosRoot, 'Assets.xcassets');
JSON.parse(fs.readFileSync(path.join(assetRoot, 'Contents.json'), 'utf8'));
const dishSets = fs.readdirSync(assetRoot).filter(name => /^Dish_.*\.imageset$/.test(name));
assert.equal(dishSets.length, illustrated.length);
let jsonCount = 0;
const missing = [];
for (const directory of fs.readdirSync(assetRoot)) {
  const contentsPath = path.join(assetRoot, directory, 'Contents.json');
  if (!fs.existsSync(contentsPath)) continue;
  const contents = JSON.parse(fs.readFileSync(contentsPath, 'utf8'));
  jsonCount++;
  for (const image of contents.images ?? []) {
    if (!image.filename) continue;
    const target = path.join(assetRoot, directory, image.filename);
    if (!fs.existsSync(target)) {
      if (directory.startsWith('Dish_') && process.argv.includes('--allow-missing-photos')) { missing.push(directory); continue; }
      throw new Error(`Missing image: ${target}`);
    }
    if (image.filename.endsWith('.jpg')) {
      const bytes = fs.readFileSync(target);
      assert.equal(bytes.readUInt16BE(0), 0xffd8, `Invalid JPEG: ${target}`);
    }
  }
}
for (const product of illustrated) {
  assert.equal(product.image, `assets/img/plats/${product.id.replace('--', '/')}.jpg`);
  const contents = JSON.parse(fs.readFileSync(path.join(assetRoot, `${mapping.get(product.id)}.imageset/Contents.json`), 'utf8'));
  assert.equal(contents.images[0].filename, path.posix.basename(product.image));
  assert.equal(imagePaths.get(product.image), mapping.get(product.id));
  const target = path.join(assetRoot, `${mapping.get(product.id)}.imageset`, contents.images[0].filename);
  const original = path.resolve(iosRoot, '../web', product.image);
  if (fs.existsSync(target)) {
    assert.ok(fs.existsSync(original), `Source missing: ${product.id}`);
    assert.ok(fs.readFileSync(target).equals(fs.readFileSync(original)), `Outdated photo: ${product.id}`);
  }
}
assert.ok(mapping.get('forbach--reine') && mapping.get('freyming--reine'));
assert.notEqual(mapping.get('forbach--reine'), mapping.get('freyming--reine'));
assert.notEqual(imagePaths.get('assets/img/plats/forbach/reine.jpg'), imagePaths.get('assets/img/plats/freyming/reine.jpg'));
assert.equal(imagePaths.get('assets/img/plats/reine.jpg'), undefined);
const square = fs.readFileSync(path.join(iosRoot, 'Sources/Views/ContentView.swift'), 'utf8');
assert.ok(square.includes('productId != nil && (url ?? "").isEmpty'), 'A product without a photo must render the neutral frame');
const models = fs.readFileSync(path.join(iosRoot, 'Sources/API/Generated/Models.swift'), 'utf8');
for (const field of ['kind: String? = nil', 'formatKey: String? = nil', 'priceDeltaByFormat: [String: Int]? = nil',
                     'minimumPriceCents: Int? = nil', 'priceFormats: [ProductPriceFormatDto]? = nil', 'menuNumber: Int? = nil', 'halalOnMenu: Bool? = nil']) {
  assert.ok(models.includes(field), `Missing optional API field: ${field}`);
}
const core = fs.readFileSync(path.join(iosRoot, 'Sources/Models/CatalogPricing.swift'), 'utf8');
assert.ok(core.includes('effectiveChoicePrice(choice, selectedFormat: format)'));
assert.ok(core.includes('guard let price = prices[format]'));
const checkout = fs.readFileSync(path.join(iosRoot, 'Sources/Views/CartView.swift'), 'utf8');
const refreshIndex = checkout.indexOf('try await model.refreshCartForCheckout');
assert.ok(refreshIndex >= 0 && refreshIndex < checkout.indexOf('APIClient.shared.create(body: body)'));
assert.ok(checkout.includes('== reviewedItems'));
assert.ok(checkout.includes('restaurantId: reviewedRestaurantId'));
// Delivery fee by tiers (owner, 10 December 2026): the app reads the API schedule and computes on the amount before fee.
assert.ok(models.includes('var deliveryFeeTiers: [DeliveryFeeTierDto]'));
assert.ok(/struct DeliveryFeeTierDto: Codable, Hashable \{\s+var fromCents: Double\s+var feeCents: Double\s+\}/.test(models));
const restaurantDto = models.slice(models.indexOf('struct RestaurantDto'), models.indexOf('struct RestaurantListDto'));
assert.ok(!/deliveryFeeCents|freeDeliveryFromCents/.test(restaurantDto), 'RestaurantDto must not keep the single-fee fields');
assert.ok(core.includes('for tier in tiers where Double(amountCents) >= tier.fromCents { fee = tier.feeCents }'));
assert.ok(checkout.includes('DeliveryFee.cents(tiers: feeTiers, amountCents: subtotal + supplements)'));
assert.ok(checkout.includes('DeliveryFee.schedule(feeTiers)'));
assert.ok(!/freeDeliveryFrom|restaurant\?\.deliveryFeeCents/.test(checkout));
for (const tier of [...menu.secteurs, ...otherMenu.secteurs].flatMap(sector => sector.livraison.paliers)) assert.ok(Number.isInteger(Math.round(tier.des * 100)) && tier.frais >= 0);
// Existing ordering service (owner, 10 December 2026): same addresses as the catalogues, shown with each closed-orders message.
const externalLinks = Object.fromEntries([...core.matchAll(/^        "([a-z-]+)": "(https:\/\/ocadre\.com\/[a-z0-9-]+\/)",$/gm)].map(match => [match[1], match[2]]));
assert.deepEqual(externalLinks, Object.fromEntries(menu.secteurs.map(sector => [sector.id, sector.espace_client])));
assert.deepEqual(externalLinks, Object.fromEntries(otherMenu.secteurs.map(sector => [sector.id, sector.espace_client])));
assert.ok(core.includes('static let label = "Commander sur ocadre.com"') && core.includes('Le panier préparé ici n’y est pas transféré.'));
const menuViews = fs.readFileSync(path.join(iosRoot, 'Sources/Views/MenuViews.swift'), 'utf8');
for (const [name, text] of [['CartView', checkout], ['MenuViews', menuViews]]) {
  const closed = text.indexOf('Les commandes en ligne ne sont pas encore ouvertes.');
  const link = text.indexOf('Link(ExternalOrdering.label, destination: link)');
  assert.ok(closed >= 0 && link > closed && link - closed < 500, `${name}: ocadre.com link next to the closed-orders message`);
}
const app = fs.readFileSync(path.join(iosRoot, 'Sources/Models/AppStore.swift'), 'utf8');
assert.ok(app.includes('APIClient.shared.menu(restaurantId: target)'));
assert.ok(app.includes('catalogues[item.restaurantId]'));
assert.ok(app.includes('catalogueRequestId == requestId'));
assert.ok(!app.includes('APIClient.shared.menu()'));
console.log(JSON.stringify({ products: products.length, mapping: mapping.size, dishAssets: dishSets.length,
                            forbach: forbachProducts.length, others: otherProducts.length, withoutPhoto: withoutPhoto.length, imagePaths: imagePaths.size,
                            parsedAssetJSON: jsonCount + 1, pendingPhotos: missing.length,
                            verification: 'Static resource and reference checks only; XCTest and iOS build require Xcode.' }));
