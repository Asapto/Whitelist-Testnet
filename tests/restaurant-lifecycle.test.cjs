const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../web');
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'assets/data', name), 'utf8'));

test('public pages expose only Forbach and Freyming restaurant choices', () => {
  for (const filename of fs.readdirSync(root).filter(name => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(root, filename), 'utf8');
    assert.doesNotMatch(html, /avold/i, filename);
    assert.doesNotMatch(html, /(?:restaurant|secteur)=(?!forbach|merlebach)[a-z-]+/i, filename);
  }
  for (const filename of ['menu.json', 'menu-autres.json']) {
    const menu = read(filename);
    assert.deepEqual(menu.secteurs.map(s => s.id), ['forbach', 'merlebach']);
    assert.equal(menu.secteurs.find(s => s.id === 'merlebach').nom, 'Freyming');
  }
});

/* Freyming : chaque produit, prix et montant d'option de menu-autres.json est comparé au relevé du dépliant
   (docs/carte-2026-12/catalogue.json), sans passer par le générateur. */
const repo = path.resolve(__dirname, '..');
const leaflet = JSON.parse(fs.readFileSync(path.join(repo, 'docs/carte-2026-12/catalogue.json'), 'utf8'));
const betting = read('menu-autres.json');
const bettingItems = betting.categories.flatMap(category => category.items.map(item => ({ ...item, famille: category.id })));
const cents = euros => Math.round(euros * 100);
const groupsOf = item => (item.options || []).map(key => ({ key, ...betting.options[key] }));
const amounts = (item, pattern) => groupsOf(item).filter(group => pattern.test(group.key)).flatMap(group => group.choix);

test('Freyming : le fichier publié est exactement la sortie du générateur, visuels compris', () => {
  const { build, PHOTO_DIR } = require('../tools/build-freyming-catalogue.cjs');
  const built = build();
  assert.equal(fs.readFileSync(path.join(root, 'assets/data/menu-autres.json'), 'utf8'), built.text);
  for (const { from, to } of built.report.photos) assert.ok(fs.readFileSync(path.join(root, to)).equals(fs.readFileSync(path.join(root, from))), to);
  const expected = built.report.photos.map(photo => path.posix.basename(photo.to)).sort();
  assert.deepEqual(fs.readdirSync(path.join(root, PHOTO_DIR)).sort(), expected);
  // Les 44 visuels du catalogue provisoire retiré ne sont plus publiés.
  assert.deepEqual(fs.readdirSync(path.join(root, 'assets/img/plats')).sort(), ['forbach', 'freyming']);
});

test('Freyming : identifiants freyming--, distincts de Forbach, familles de Forbach, tarifs non validés', () => {
  const forbachIds = read('menu.json').categories.flatMap(c => c.items.map(p => p.id));
  const ids = bettingItems.map(item => item.id);
  assert.equal(forbachIds.length, 77);
  assert.ok(forbachIds.every(id => id.startsWith('forbach--')));
  assert.ok(ids.every(id => /^freyming--[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)));
  assert.equal(new Set([...forbachIds, ...ids]).size, forbachIds.length + ids.length);
  assert.deepEqual(betting.categories.map(c => c.id), read('menu.json').categories.map(c => c.id));
  assert.deepEqual(betting.restaurant_ids, ['merlebach']);
  assert.equal(betting.tarifs_valides, false);
  assert.deepEqual(betting.secteurs, read('menu.json').secteurs);
  assert.deepEqual(betting.commande, read('menu.json').commande);
  assert.deepEqual(betting.suggestions, []);
  assert.match(betting.source_carte.fichiers.join(' '), /ocadre-betting-1\.jpg.*ocadre-betting-2\.jpg|ocadre-betting-2\.jpg.*ocadre-betting-1\.jpg/);
  assert.equal(betting.source_carte.depliant_date, false);
});

test('Freyming : tous les produits du dépliant, et seulement eux, avec nom, composition, prix, formats et marques', () => {
  const printed = leaflet.produits.filter(product => product.disponible.merlebach);
  const absent = leaflet.produits.filter(product => !product.disponible.merlebach);
  assert.equal(printed.length, 72);
  assert.deepEqual(bettingItems.filter(item => !item.ref_carte.startsWith('pates-fraiches/')).map(item => item.ref_carte).sort(), printed.map(product => product.id).sort());
  assert.equal(bettingItems.length, printed.length + 2);
  for (const product of absent) assert.ok(!bettingItems.some(item => item.ref_carte === product.id), product.id);
  const families = { pizza: 'pizzas', flamm: 'flamms', specialite: 'specialites', viande: 'viandes', salade: 'salades', dessert: 'desserts', boisson: 'boissons' };
  for (const product of printed) {
    const item = bettingItems.find(entry => entry.ref_carte === product.id);
    const local = { ...product, ...(product.par_secteur.merlebach || {}) };
    const prices = product.prix_par_secteur.merlebach;
    assert.equal(item.famille, families[product.categorie], product.id);
    assert.ok(item.nom.toLocaleLowerCase('fr').includes((product.par_secteur.merlebach || {}).nom_imprime ? local.nom_imprime.toLocaleLowerCase('fr') : local.nom.toLocaleLowerCase('fr')), `${product.id} : nom`);
    if (local.composition_imprimee) assert.ok(item.desc.includes(local.composition_imprimee), `${product.id} : composition`);
    if (local.mention_imprimee) assert.ok(item.desc.toLowerCase().includes(local.mention_imprimee.replace(/^\(|\)$/g, '').toLowerCase()), `${product.id} : mention`);
    // Prix : chaque format imprimé, et aucun autre.
    const format = groupsOf(item).find(group => group.kind === 'format');
    const offered = format ? format.choix.map(choice => cents(item.prix) + choice.priceDeltaCents) : [cents(item.prix)];
    assert.deepEqual(offered, Object.values(prices).map(cents), `${product.id} : prix`);
    if (format) {
      assert.deepEqual(item.prix_formats.map(entry => cents(entry.prix)), offered, `${product.id} : prix_formats`);
      assert.deepEqual(format.choix.map(choice => choice.formatKey), Object.keys(prices).map(key => key.replace(/ personnes$/, '')), `${product.id} : formats`);
    } else assert.deepEqual(Object.keys(prices), ['unique'], product.id);
    assert.equal(item.prix_min_cents, Math.min(...offered), `${product.id} : prix minimum`);
    // Marques imprimées. L'étoile contredite par la composition (salade O’Cadre) n'est pas relayée.
    const star = product.marques.halal_etoile_verte.merlebach === true && product.halal_incoherent_avec_composition !== true;
    assert.equal(item.halal_carte === true, star, `${product.id} : étoile halal`);
    // La légende imprime « disponibles avec ✱ Viande Halal » : jamais un « Halal » sans réserve à Freyming.
    assert.equal(item.halal_mention, star ? 'Étoile verte du dépliant : viande halal' : undefined, `${product.id} : libellé de l’étoile`);
    if (product.categorie === 'pizza') {
      assert.equal(item.numero, product.numero, `${product.id} : numéro`);
      assert.equal(item.epice, product.marques.piment.merlebach === true, `${product.id} : piment`);
    }
    if (product.calzone) {
      const triangle = product.calzone.merlebach === true;
      assert.equal(item.calzone_autorisee, triangle, `${product.id} : triangle`);
      assert.equal(amounts(item, /^preparation/).some(choice => choice.id === 'calzone'), triangle, `${product.id} : calzone`);
    } else assert.equal(amounts(item, /^preparation/).length, 0, product.id);
  }
  assert.deepEqual(bettingItems.filter(item => item.halal_carte).length, printed.filter(product => product.marques.halal_etoile_verte.merlebach).length - 1);
});

test('Freyming : suppléments du dépliant, format par format ; pâte épaisse et calzone sans prix en 40x60', () => {
  const rules = leaflet.regles;
  const map = prices => Object.fromEntries(Object.entries(prices).map(([key, value]) => [key, cents(value)]));
  assert.deepEqual(Object.keys(rules.calzone.merlebach.supplement), ['29', '40']);
  const tiers = Object.fromEntries(rules.supplements_ingredients.merlebach.map(entry => [entry.libelle_imprime, map(entry.prix)]));
  assert.deepEqual(Object.keys(tiers), ['LÉGUMES / FROMAGE / SAUCE', 'VIANDE / POISSON', 'SAUMON / SAINT-JACQUES / ESCARGOTS']);
  const expected = {
    'preparation': map(rules.calzone.merlebach.supplement), 'preparation-calzone': map(rules.calzone.merlebach.supplement), 'preparation-epaisse': map(rules.calzone.merlebach.supplement),
    'double-pate': map(rules.double_pate_fromage.merlebach.prix),
    'extra-legume-fromage': tiers['LÉGUMES / FROMAGE / SAUCE'], 'extra-viande': tiers['VIANDE / POISSON'], 'extra-saumon-saint-jacques-escargots': tiers['SAUMON / SAINT-JACQUES / ESCARGOTS'],
  };
  let checked = 0;
  for (const item of bettingItems.filter(entry => ['pizzas', 'flamms'].includes(entry.famille))) {
    const formats = groupsOf(item).find(group => group.kind === 'format').choix.map(choice => choice.formatKey);
    for (const group of groupsOf(item).filter(entry => entry.kind !== 'format' && entry.key !== 'speciale-quatre')) {
      assert.ok(expected[group.key], `${item.id} : groupe inattendu ${group.key}`);
      for (const choice of group.choix) {
        assert.deepEqual(choice.priceDeltaByFormat, expected[group.key], `${item.id}/${group.key}/${choice.id}`);
        assert.equal(choice.priceDeltaCents, expected[group.key]['29']);
        assert.ok(formats.some(key => key in choice.priceDeltaByFormat));
        // Un format sans montant imprimé est déclaré, jamais simplement oublié : seul le 40x60 de la préparation l'est.
        assert.deepEqual(choice.unavailableFormats, /^preparation/.test(group.key) ? ['40x60'] : undefined, `${item.id}/${group.key}/${choice.id}`);
        assert.deepEqual(formats.filter(key => !(key in choice.priceDeltaByFormat)), (choice.unavailableFormats || []).filter(key => formats.includes(key)));
        checked++;
      }
    }
    assert.ok(!amounts(item, /^preparation/).some(choice => '40x60' in choice.priceDeltaByFormat), `${item.id} : aucun prix 40x60 inventé`);
    assert.ok(groupsOf(item).filter(group => /^preparation/.test(group.key)).every(group => group.maxChoices === 1 && !group.isRequired));
    const imposed = /^Double pâte fromage/.test(item.desc);
    assert.equal(groupsOf(item).some(group => group.key === 'double-pate'), !imposed, item.id);
    assert.equal(amounts(item, /^preparation/).some(choice => choice.id === 'epaisse'), item.famille === 'pizzas' && !imposed, item.id);
  }
  assert.ok(checked > 1000);
  const ids = key => betting.options[key].choix.map(choice => choice.id);
  assert.ok(['saumon', 'noix-de-saint-jacques', 'escargots'].every(id => ids('extra-saumon-saint-jacques-escargots').includes(id)));
  assert.ok(!ids('extra-viande').some(id => /saint-jacques|escargot|saumon/.test(id)));
  assert.ok(['mozzarella', 'chevre', 'raclette', 'mimolette', 'parmesan', 'emmental'].every(id => ids('extra-legume-fromage').includes(id)));
  assert.ok(Object.values(betting.options).every(group => group.choix.every(choice => !/sauce/i.test(choice.nom)) || /^Sauce/.test(group.label)));
  // « n° 29 SPÉCIALE : 4 ingrédients au choix », inclus dans le prix.
  const special = bettingItems.find(item => item.numero === 29);
  assert.ok(special.options.includes('speciale-quatre'));
  assert.deepEqual([betting.options['speciale-quatre'].minChoices, betting.options['speciale-quatre'].maxChoices], [4, 4]);
  assert.ok(betting.options['speciale-quatre'].choix.every(choice => choice.priceDeltaCents === 0 && !choice.priceDeltaByFormat));
});

test('Freyming : pâtes et raviolis à composer, desserts et boissons au choix du dépliant', () => {
  const pasta = leaflet.pates_fraiches, option = key => betting.options[key];
  const pates = bettingItems.find(item => item.ref_carte === 'pates-fraiches/pates'), raviolis = bettingItems.find(item => item.ref_carte === 'pates-fraiches/raviolis');
  assert.equal(pates.prix, pasta.bases[0].prix); assert.equal(raviolis.prix, pasta.bases[1].prix);
  assert.deepEqual(pates.options, ['forme-pates', 'sauce-pates', 'fromage-inclus', 'deuxieme-fromage']);
  assert.deepEqual(raviolis.options, ['farce-raviolis', 'sauce-pates', 'fromage-inclus', 'deuxieme-fromage']);
  assert.deepEqual(option('forme-pates').choix.map(choice => choice.nom), pasta.bases[0].par_secteur.merlebach.formes);
  assert.deepEqual(option('farce-raviolis').choix.map(choice => [choice.nom, choice.priceDeltaCents]), pasta.bases[1].farces.map(entry => [entry.nom, cents(entry.supplement)]));
  const sauces = pasta.sauces.filter(sauce => sauce.disponible.merlebach);
  assert.equal(sauces.length, 11);
  assert.deepEqual(option('sauce-pates').choix.map(choice => [choice.nom, choice.priceDeltaCents]), sauces.map(sauce => [(sauce.par_secteur.merlebach || {}).nom_imprime || sauce.nom, cents(sauce.supplement)]));
  assert.equal(option('sauce-pates').minChoices, 1);
  assert.deepEqual(option('fromage-inclus').choix.map(choice => [choice.nom, choice.priceDeltaCents]), [...pasta.fromages.choix, ...pasta.fromages.par_secteur.merlebach.choix_supplementaires].map(entry => [entry.nom, cents(entry.supplement)]));
  assert.ok(option('deuxieme-fromage').choix.every(choice => choice.priceDeltaCents === cents(pasta.fromages.deuxieme_fromage_supplement)));
  const cheapest = Math.min(...sauces.map(sauce => cents(sauce.supplement)));
  assert.equal(pates.prix_min_cents, cents(pates.prix) + cheapest); assert.equal(raviolis.prix_min_cents, cents(raviolis.prix) + cheapest);
  const tiramisu = leaflet.produits.find(product => product.id === 'dessert-tiramisu').par_secteur.merlebach.mention_imprimee;
  assert.deepEqual(option('parfum-tiramisu').choix.map(choice => choice.nom.toLowerCase()), tiramisu.replace('Au choix : ', '').split(' / '));
  for (const [id, key] of [['boisson-sodas-33-cl', 'choix-sodas-33'], ['boisson-maxi-sodas-1-25-l', 'choix-maxi-sodas']]) {
    assert.deepEqual(option(key).choix.map(choice => choice.nom), leaflet.produits.find(product => product.id === id).par_secteur.merlebach.choix_imprimes);
  }
  for (const key of ['parfum-tiramisu', 'choix-sodas-33', 'choix-maxi-sodas', 'fruit-pizza-dessert']) assert.ok(option(key).choix.every(choice => choice.priceDeltaCents === 0), key);
});

test('Freyming : un plat sans visuel propre n’emprunte la photo d’aucun autre plat', () => {
  const without = bettingItems.filter(item => !item.image);
  assert.deepEqual(without.map(item => item.ref_carte), leaflet.produits.filter(product => product.disponible.merlebach && !product.disponible.forbach).map(product => product.id));
  const images = bettingItems.filter(item => item.image).map(item => item.image);
  assert.equal(new Set(images).size, images.length);
  for (const item of bettingItems.filter(entry => entry.image)) {
    assert.equal(item.image, `assets/img/plats/freyming/${item.id.slice('freyming--'.length)}.jpg`);
    assert.ok(fs.existsSync(path.join(root, item.image)), item.image);
  }
  for (const category of betting.categories) assert.ok(category.items.some(item => item.image === category.image), category.id);
  for (const file of ['server/prisma/seed.ts']) assert.doesNotMatch(fs.readFileSync(path.join(repo, file), 'utf8'), /product\.image \|\| category\.image/);
});
