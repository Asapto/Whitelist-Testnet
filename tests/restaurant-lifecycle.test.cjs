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
   (docs/carte-2026-12/catalogue.json) et, pour ce que le dépliant n'imprime pas, aux réponses datées du propriétaire
   (docs/carte-2026-12/reponses-proprietaire.json), sans passer par le générateur. */
const repo = path.resolve(__dirname, '..');
const leaflet = JSON.parse(fs.readFileSync(path.join(repo, 'docs/carte-2026-12/catalogue.json'), 'utf8'));
const answers = JSON.parse(fs.readFileSync(path.join(repo, 'docs/carte-2026-12/reponses-proprietaire.json'), 'utf8'));
const betting = read('menu-autres.json');
const forbach = read('menu.json');
const SHARED = ['preparation', 'preparation-calzone', 'preparation-epaisse', 'double-pate', 'extra-legume-fromage', 'extra-viande', 'extra-saumon-saint-jacques-escargots'];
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

test('Freyming : suppléments du dépliant, format par format ; pâte épaisse et calzone en 40x60 au montant donné par le propriétaire', () => {
  const rules = leaflet.regles;
  const map = prices => Object.fromEntries(Object.entries(prices).map(([key, value]) => [key, cents(value)]));
  // Le relevé du dépliant dit toujours ce qui est imprimé : rien en 40x60. Ce montant vient de la réponse du propriétaire.
  assert.deepEqual(Object.keys(rules.calzone.merlebach.supplement), ['29', '40']);
  assert.match(rules.calzone.merlebach.note, /Aucun prix imprimé en 40x60/);
  const owner = answers.decisions.calzone_et_pate_epaisse;
  assert.equal(answers.date, '2026-12-10');
  assert.deepEqual(owner.supplement_hors_depliant, { '40x60': 2 });
  assert.deepEqual(owner.restaurants, ['forbach', 'merlebach']);
  assert.ok(owner.sources.every(id => answers.messages.some(message => message.id === id && message.texte)));
  assert.match(answers.messages.map(message => message.texte).join(' | '), /Le calzone existe en 40x60 cm.*\| \+2 €/);
  const preparation = map({ ...rules.calzone.merlebach.supplement, ...owner.supplement_hors_depliant });
  assert.deepEqual(preparation, { '29': 100, '40': 200, '40x60': 200 });
  assert.deepEqual(answers.decisions.double_pate_fromage.prix, rules.double_pate_fromage.merlebach.prix);
  const tiers = Object.fromEntries(rules.supplements_ingredients.merlebach.map(entry => [entry.libelle_imprime, map(entry.prix)]));
  assert.deepEqual(Object.keys(tiers), ['LÉGUMES / FROMAGE / SAUCE', 'VIANDE / POISSON', 'SAUMON / SAINT-JACQUES / ESCARGOTS']);
  const expected = {
    'preparation': preparation, 'preparation-calzone': preparation, 'preparation-epaisse': preparation,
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
        // Chaque supplément a un montant dans chaque format du produit : plus aucun format « non proposé ».
        assert.equal(choice.unavailableFormats, undefined, `${item.id}/${group.key}/${choice.id}`);
        assert.deepEqual(formats.filter(key => !(key in choice.priceDeltaByFormat)), []);
        checked++;
      }
    }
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

/* Forbach : par décision du propriétaire (10 décembre 2026, « Options seulement »), les options des pizzas et flamms
   sont celles de Freyming, aux mêmes montants. Produits, compositions et prix de Forbach ne sont pas concernés. */
const forbachItems = forbach.categories.flatMap(category => category.items.map(item => ({ ...item, famille: category.id })));

test('Deux restaurants : les groupes d’options communs sont strictement identiques (« montant identique pour les 2 restos »)', () => {
  assert.deepEqual(answers.decisions.options_forbach.groupes, SHARED);
  for (const key of SHARED) {
    assert.ok(forbach.options[key] && betting.options[key], key);
    assert.deepEqual(forbach.options[key], betting.options[key], key);
  }
  // Aucun autre groupe de préparation, de double pâte ou de supplément d'ingrédient ne traîne dans l'une des deux cartes.
  for (const menu of [forbach, betting]) {
    assert.deepEqual(Object.keys(menu.options).filter(key => /^(preparation|double-pate|extra-|calzone)/.test(key)), SHARED);
    assert.ok(Object.values(menu.options).every(group => group.choix.every(choice => choice.unavailableFormats === undefined)));
    assert.ok(!JSON.stringify(menu.options).includes('"fermee"'));
  }
  // Les montants eux-mêmes, écrits ici en clair : calzone et pâte épaisse 1 / 2 / 2 €, double pâte 2 / 4 / 6 €, suppléments 1-2-3, 2-4-6, 3-6-9 €.
  const amounts = key => forbach.options[key].choix.map(choice => choice.priceDeltaByFormat);
  for (const key of SHARED.slice(0, 3)) for (const map of amounts(key)) assert.deepEqual(map, { '29': 100, '40': 200, '40x60': 200 }, key);
  assert.deepEqual(amounts('double-pate'), [{ '29': 200, '40': 400, '40x60': 600 }]);
  const tier = (key, id) => forbach.options[key].choix.find(choice => choice.id === id).priceDeltaByFormat;
  for (const id of ['mozzarella', 'chevre', 'raclette', 'mimolette', 'parmesan', 'emmental', 'olives']) assert.deepEqual(tier('extra-legume-fromage', id), { '29': 100, '40': 200, '40x60': 300 }, id);
  assert.deepEqual(tier('extra-viande', 'jambon'), { '29': 200, '40': 400, '40x60': 600 });
  for (const id of ['saumon', 'noix-de-saint-jacques', 'escargots']) assert.deepEqual(tier('extra-saumon-saint-jacques-escargots', id), { '29': 300, '40': 600, '40x60': 900 }, id);
});

test('Forbach : menu.json porte exactement les options communes écrites par l’outil ; produits et prix inchangés par lui', () => {
  const { apply } = require('../tools/build-forbach-options.cjs');
  const text = fs.readFileSync(path.join(root, 'assets/data/menu.json'), 'utf8');
  const applied = apply(JSON.parse(text));
  assert.equal(applied.text, text);
  assert.deepEqual(applied.changes, []);
  assert.equal(forbach.tarifs_valides, false);
  assert.match(forbach._commentaire, /décision du propriétaire du 10 décembre 2026/);
  // L'outil ne touche qu'aux options : appliqué à une carte Forbach portant les anciens groupes, il rend la même carte.
  const older = JSON.parse(text);
  for (const key of SHARED) delete older.options[key];
  older.options = { calzone: { label: 'Préparation', kind: 'standard', isRequired: false, minChoices: 0, maxChoices: 1, defaut: null, choix: [] }, ...older.options };
  for (const item of older.categories.flatMap(category => category.items)) if (item.options) item.options = item.options.map(key => (SHARED.includes(key) ? 'calzone' : key)).filter((key, index, keys) => keys.indexOf(key) === index);
  const rebuilt = apply(older).menu;
  assert.deepEqual(rebuilt.categories, forbach.categories);
  assert.deepEqual(Object.fromEntries(Object.entries(rebuilt.options).filter(([key]) => key !== 'calzone')), Object.fromEntries(Object.entries(forbach.options)));
});

test('Forbach : calzone selon les triangles du dépliant Freyming, pâte épaisse sur les pizzas sans pâte imposée, double pâte par taille', () => {
  const rules = leaflet.regles.calzone.merlebach;
  const keysOf = item => (item.options || []).filter(key => SHARED.includes(key));
  const pizzas = forbachItems.filter(item => item.famille === 'pizzas'), flamms = forbachItems.filter(item => item.famille === 'flamms');
  assert.equal(pizzas.length, 35); assert.equal(flamms.length, 8);
  for (const item of pizzas) {
    const product = leaflet.produits.find(entry => entry.categorie === 'pizza' && entry.numero === item.numero && entry.disponible.forbach);
    // Pizza de Forbach absente du dépliant Freyming (n° 27 Carbo) : pas de triangle, donc pas de calzone.
    const triangle = product.disponible.merlebach ? !rules.pizzas_sans_triangle.includes(item.numero) : false;
    if (product.disponible.merlebach) assert.equal(product.calzone.merlebach, triangle, item.id);
    const imposed = product.format_impose.length > 0;
    assert.equal(item.calzone_autorisee, triangle, `${item.id} : calzone`);
    assert.deepEqual(keysOf(item), [...(imposed ? [] : [triangle ? 'preparation' : 'preparation-epaisse', 'double-pate']), ...SHARED.slice(4)], item.id);
  }
  assert.deepEqual(pizzas.filter(item => !item.calzone_autorisee).map(item => item.numero), [16, 26, 27, 29, 30, 32, 34, 35]);
  assert.deepEqual(pizzas.filter(item => !keysOf(item).some(key => key === 'preparation' || key === 'preparation-epaisse')).map(item => item.numero), [34, 35]);
  assert.equal(pizzas.find(item => item.numero === 27).nom, 'Carbo');
  for (const item of flamms) {
    const without = rules.flamms_sans_triangle.some(name => item.nom.toLocaleUpperCase('fr').endsWith(name));
    assert.equal(item.calzone_autorisee, !without, `${item.id} : calzone`);
    assert.deepEqual(keysOf(item), [...(without ? [] : ['preparation-calzone']), 'double-pate', ...SHARED.slice(4)], item.id);
  }
  assert.deepEqual(flamms.filter(item => !item.calzone_autorisee).map(item => item.id), ['forbach--flamm-poulet', 'forbach--flamm-saint-jacques']);
  // Aucun produit hors pizzas et flamms ne reçoit ces options ; même règle d'éligibilité qu'à Freyming, produit par produit.
  assert.ok(forbachItems.filter(item => !['pizzas', 'flamms'].includes(item.famille)).every(item => keysOf(item).length === 0));
  for (const item of pizzas.filter(entry => entry.numero !== 27)) {
    const other = bettingItems.find(entry => entry.famille === 'pizzas' && entry.numero === item.numero);
    assert.deepEqual(keysOf(item), other.options.filter(key => SHARED.includes(key)), `n° ${item.numero}`);
  }
});
