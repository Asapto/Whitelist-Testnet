/* Resource-only generator. Prices, recipes and options remain API data. */
const fs = require('node:fs');
const path = require('node:path');

const iosRoot = path.resolve(__dirname, '..');
const fusionRoot = path.resolve(iosRoot, '..');
const webRoot = path.join(fusionRoot, 'web');
const assetsRoot = path.join(iosRoot, 'Assets.xcassets');
const forbach = JSON.parse(fs.readFileSync(path.join(webRoot, 'assets/data/menu.json'), 'utf8'));
const others = JSON.parse(fs.readFileSync(path.join(webRoot, 'assets/data/menu-autres.json'), 'utf8'));
const forbachProducts = forbach.categories.flatMap(category => category.items);
const otherProducts = others.categories.flatMap(category => category.items);
const products = [...forbachProducts, ...otherProducts];
const shouldCopy = process.argv.includes('--copy');
const catalogueOnly = process.argv.includes('--catalogues-only');
if (shouldCopy === catalogueOnly) throw new Error('Choose --catalogues-only or --copy.');
// Counts are derived from the two catalogues. IDs are `forbach--<slug>` or `freyming--<slug>`,
// photos live in `assets/img/plats/<forbach|freyming>/<slug>.jpg`.
if (!forbachProducts.length || !otherProducts.length || new Set(products.map(product => product.id)).size !== products.length) {
  throw new Error('Expected two non-empty catalogues with distinct product IDs.');
}
if (!forbachProducts.every(product => product.id.startsWith('forbach--')) || !otherProducts.every(product => product.id.startsWith('freyming--'))) {
  throw new Error('Expected forbach-- IDs in menu.json and freyming-- IDs in menu-autres.json.');
}
// A dish without a photo of its own gets no bundled image: the app shows a neutral frame. None is in that case since
// the owner sent the five missing pictures on 10 December 2026 (Sucuk in both restaurants, three Freyming dishes).
const withoutPhoto = products.filter(product => product.image === undefined);
const photographed = list => list.filter(product => product.image !== undefined).length;
const resources = products.filter(product => product.image !== undefined).map(product => {
  if (!/^[a-z0-9]+(?:--?[a-z0-9]+)*$/.test(product.id)) throw new Error(`Unsafe product ID: ${product.id}`);
  const isForbach = product.id.startsWith('forbach--');
  const folder = isForbach ? 'forbach' : 'freyming';
  const slug = product.id.slice(folder.length + 2);
  const expectedPath = `assets/img/plats/${folder}/${slug}.jpg`;
  if (product.image !== expectedPath) throw new Error(`Unexpected photo path: ${product.id}`);
  return {
    id: product.id,
    asset: `Dish_${product.id.replaceAll('-', '_')}`,
    filename: `${slug}.jpg`,
    imagePath: product.image,
    isForbach,
    source: path.join(webRoot, product.image),
  };
});
const missing = resources.filter(resource => !fs.existsSync(resource.source));
if (shouldCopy && missing.length) throw new Error(`Missing ${missing.length} photos: ${missing.map(resource => resource.id).join(', ')}`);

const expected = new Set(resources.map(resource => `${resource.asset}.imageset`));
for (const name of fs.readdirSync(assetsRoot)) {
  if (!name.startsWith('Dish_') || !name.endsWith('.imageset') || expected.has(name)) continue;
  const target = path.resolve(assetsRoot, name);
  // Verify a direct child in this named asset directory before deleting retired dish resources.
  if (path.dirname(target) !== assetsRoot || !target.startsWith(`${assetsRoot}${path.sep}Dish_`)) {
    throw new Error(`Refusing deletion outside dish assets: ${target}`);
  }
  fs.rmSync(target, { recursive: true });
}
for (const resource of resources) {
  const directory = path.join(assetsRoot, `${resource.asset}.imageset`);
  fs.mkdirSync(directory, { recursive: true });
  const contents = {
    images: [{ idiom: 'universal', filename: resource.filename }],
    info: { author: 'xcode', version: 1 },
  };
  fs.writeFileSync(path.join(directory, 'Contents.json'), `${JSON.stringify(contents, null, 2)}\n`);
  // --catalogues-only still bundles every photo already present in the web folder.
  if (fs.existsSync(resource.source)) fs.copyFileSync(resource.source, path.join(directory, resource.filename));
}
const mapping = resources.map(resource => `        ${JSON.stringify(resource.id)}: ${JSON.stringify(resource.asset)},`).join('\n');
const paths = resources.map(resource => `        ${JSON.stringify(resource.imagePath)}: ${JSON.stringify(resource.asset)},`).join('\n');
const swift = `import Foundation

/// Resource mapping for ${photographed(forbachProducts)} Forbach and ${photographed(otherProducts)} Freyming products with a photo; no menu prices are embedded here.
/// Dishes without a photo of their own are absent on purpose (${withoutPhoto.length}): no other dish's picture is shown.
enum ProductPhotos {
    static let assets: [String: String] = [
${mapping}
    ]

    static let imagePaths: [String: String] = [
${paths}
    ]

    static func asset(for productId: String?, url: String?) -> String? {
        if let productId, let name = assets[productId.lowercased()] { return name }
        guard let url, let location = URL(string: url),
              let range = location.path.range(of: "assets/img/plats/", options: .backwards) else { return nil }
        return imagePaths[String(location.path[range.lowerBound...])]
    }
}
`;
fs.writeFileSync(path.join(iosRoot, 'Sources/App/ProductPhotos.swift'), swift);
console.log(JSON.stringify({ products: products.length, forbach: forbachProducts.length, others: otherProducts.length,
                            catalogues: resources.length, copied: resources.length - missing.length,
                            withoutPhoto: withoutPhoto.map(product => product.id), missingSourcePhotos: missing.length }));
