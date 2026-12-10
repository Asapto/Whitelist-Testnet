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
/* Réponses A6 à A10 du propriétaire (10 décembre 2026), relues ici sans passer par les outils. */
const owner = answers.decisions;
const SPECIAL = ['speciale-base', 'speciale-inclus'];
const HALAL_LABEL = 'Viande halal';
const BOTH = ['forbach', 'merlebach'];
/* Marque halal attendue : produit vendu dans les deux restaurants = étoile si l'un des deux dépliants l'imprime ;
   produit d'un seul restaurant = son dépliant ; jamais sur un produit dont la composition contredit l'étoile. */
const halalExpected = product => product.halal_incoherent_avec_composition !== true && BOTH.some(id => product.disponible[id] && product.marques.halal_etoile_verte[id] === true);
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
    // Nom : celui du dépliant, sauf les trois noms uniques décidés par le propriétaire (réponse A10).
    if (owner.noms.produits[product.id]) assert.equal(item.nom, owner.noms.produits[product.id], `${product.id} : nom unique`);
    else assert.ok(item.nom.toLocaleLowerCase('fr').includes((product.par_secteur.merlebach || {}).nom_imprime ? local.nom_imprime.toLocaleLowerCase('fr') : local.nom.toLocaleLowerCase('fr')), `${product.id} : nom`);
    // Composition imprimée, sauf la n° 29 : « 4 ingrédients au choix » est remplacé par la règle du propriétaire (réponse A6).
    if (product.numero === owner.pizza_speciale.numero && product.categorie === 'pizza') { assert.equal(local.composition_imprimee, '4 ingrédients au choix'); assert.doesNotMatch(item.desc, /4 ingrédients/); }
    else if (local.composition_imprimee) assert.ok(item.desc.includes(local.composition_imprimee), `${product.id} : composition`);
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
    // Marque halal : commune aux deux restaurants (réponse A7). L'étoile contredite par la composition (salade O’Cadre) n'est pas relayée.
    const star = halalExpected(product);
    assert.equal(item.halal_carte === true, star, `${product.id} : étoile halal`);
    // Même libellé court dans les deux cartes ; aucun organisme de certification.
    assert.equal(item.halal_mention, star ? HALAL_LABEL : undefined, `${product.id} : libellé de l’étoile`);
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
  // Écarts avec le dépliant Freyming, nommés un par un : une étoile reprise de Forbach, une étoile retenue.
  const starred = bettingItems.filter(item => item.halal_carte).map(item => item.ref_carte);
  const printedStars = printed.filter(product => product.marques.halal_etoile_verte.merlebach).map(product => product.id);
  assert.deepEqual(starred.filter(id => !printedStars.includes(id)), ['salade-poulet-marine']);
  assert.deepEqual(printedStars.filter(id => !starred.includes(id)), ['salade-o-cadre']);
  assert.equal(starred.length, 20);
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
    for (const group of groupsOf(item).filter(entry => entry.kind !== 'format' && !SPECIAL.includes(entry.key))) {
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
  // Aucun supplément « sauce » : le mot n'apparaît que dans les sauces des pâtes et dans la base (sans supplément) de la n° 29.
  assert.ok(Object.entries(betting.options).every(([key, group]) => group.choix.every(choice => !/sauce/i.test(choice.nom)) || /^Sauce/.test(group.label) || key === 'speciale-base'));
  // n° 29 Spéciale : voir le test « Deux restaurants : pizza n° 29 Spéciale » plus bas.
  assert.equal(betting.options['speciale-quatre'], undefined);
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
  for (const key of SPECIAL) assert.deepEqual(forbach.options[key], betting.options[key], key);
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
  // Et à une carte portant encore l'ancien groupe « 4 ingrédients inclus », les anciens noms et sans la marque du n° 33.
  older.options['speciale-quatre'] = { label: '4 ingrédients inclus au choix', kind: 'standard', isRequired: true, minChoices: 4, maxChoices: 4, defaut: null, choix: [] };
  for (const key of SPECIAL) delete older.options[key];
  const olderItems = older.categories.flatMap(category => category.items);
  const olderSpecial = olderItems.find(item => item.numero === 29);
  olderSpecial.options = olderSpecial.options.filter(key => !SPECIAL.includes(key)); olderSpecial.options.splice(1, 0, 'speciale-quatre');
  olderSpecial.desc = 'Sauce tomate et fromage. 4 ingrédients au choix'; olderSpecial.base = 'sauce tomate et fromage';
  for (const item of olderItems) delete item.halal_mention;
  olderItems.find(item => item.numero === 33).halal_carte = false;
  for (const [id, name] of [['forbach--arancina-viande', 'Arancina à la viande'], ['forbach--salade-poulet-marine-chaud', 'Poulet mariné chaud']]) { const item = olderItems.find(entry => entry.id === id); item.image_alt = item.image_alt.replace(item.nom, name); item.nom = name; }
  older.categories.find(category => category.id === 'specialites').sous_titre = 'Arancina à la viande et lasagnes bolognaise';
  for (const choice of older.options['sauce-pates'].choix) if (choice.description === HALAL_LABEL) delete choice.description;
  const reapplied = apply(older);
  assert.deepEqual(reapplied.changes.map(change => [change.champ, change.id, change.avant, change.apres]), [
    ['halal_carte', 'forbach--poivre', false, true],
    ['nom', 'forbach--arancina-viande', 'Arancina à la viande', 'Arancini'],
    ['nom', 'forbach--salade-poulet-marine-chaud', 'Poulet mariné chaud', 'Poulet mariné'],
  ]);
  const rebuilt = reapplied.menu;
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

/* Réponses du propriétaire du 10 décembre 2026 aux questions A6 à A10. Les mots reçus sont gardés tels quels. */
test('Réponses A6 à A10 : mots du propriétaire consignés tels que reçus, lecture et points ouverts séparés', () => {
  const texts = Object.fromEntries(answers.messages.map(message => [message.id, message.texte]));
  assert.equal(texts['message-a6'], "a6 la pizza spéciale c'est base sauce tomate ou crême + fromage et le reste des aliments c'est au choix jusqu'à 3 et si plus c'est supplément");
  assert.equal(texts['message-a7'], 'a7 halal forbach et freyming');
  assert.equal(texts['message-a8'], "a8 je te fournirai les allè_genes ultérierement");
  assert.equal(texts['message-a9'], 'a9 30min');
  assert.equal(texts['message-a10'], 'a10 Pizza nutella , arancini, poulet mariné');
  for (const [name, id] of [['pizza_speciale', 'message-a6'], ['halal', 'message-a7'], ['allergenes', 'message-a8'], ['creneaux', 'message-a9'], ['noms', 'message-a10']]) {
    assert.deepEqual(owner[name].sources, [id], name);
    assert.ok(owner[name].lecture.length > 40, name);
    assert.equal(answers.messages.find(message => message.id === id).date, '2026-12-10');
  }
  for (const name of ['pizza_speciale', 'halal', 'creneaux', 'noms']) assert.ok(owner[name].points_ouverts.length, name);
  const open = answers.non_tranche.join(' | ');
  for (const pattern of [/moins de trois ingrédients/, /saumon, noix de Saint-Jacques/, /même ingrédient deux fois/i, /salade O’Cadre/, /pas de 15 minutes/, /horizon de deux jours/, /Allergènes/]) assert.match(open, pattern);
  // Points relevés à la vérification du 10 décembre 2026 : listés pour le propriétaire, dans la décision et dans non_tranche.
  for (const pattern of [/Œuf, ananas et miel/, /escargots n’existent qu’en supplément/, /deuxième portion payante/, /toute la viande halal dans les deux restaurants/, /poulet mariné chaud/]) assert.match(open, pattern);
  for (const [name, pattern] of [['pizza_speciale', /Œuf, ananas et miel/], ['pizza_speciale', /escargots/], ['halal', /toute la viande est halal/], ['noms', /poulet mariné chaud/]]) assert.ok(owner[name].points_ouverts.some(point => pattern.test(point)), `${name} ${pattern}`);
  assert.doesNotMatch(JSON.stringify(answers), /certifié|AVS|ARGML|Achahada/i);
});

test('Deux restaurants : pizza n° 29 Spéciale, base tomate ou crème, jusqu’à 3 ingrédients inclus, suppléments payants au-delà (réponse A6)', () => {
  const rule = owner.pizza_speciale;
  assert.deepEqual([rule.numero, rule.groupes, rule.bases, rule.fromage_inclus, rule.ingredients_inclus, rule.au_dela], [29, SPECIAL, ['Sauce tomate', 'Crème'], true, { minimum: 0, maximum: 3 }, 'supplement']);
  const list = JSON.parse(fs.readFileSync(path.join(repo, 'docs/carte-2026-12/speciale-ingredients.json'), 'utf8')).ingredients;
  assert.equal(list.length, 38);
  // Le relevé du dépliant dit toujours ce qui est imprimé.
  assert.equal(leaflet.produits.find(product => product.id === 'pizza-29-speciale').composition_imprimee, '4 ingrédients au choix');
  for (const [menu, items, prices] of [[forbach, forbachItems, [1050, 1950, 2900]], [betting, bettingItems, [1050, 2100, 3000]]]) {
    const item = items.find(entry => entry.famille === 'pizzas' && entry.numero === 29);
    assert.equal(items.filter(entry => (entry.options || []).some(key => SPECIAL.includes(key))).length, 1);
    assert.equal(item.nom, 'Spéciale');
    assert.equal(item.desc, 'Base sauce tomate ou crème, fromage. Jusqu’à 3 ingrédients au choix inclus ; au-delà, en supplément');
    assert.doesNotMatch(JSON.stringify(item), /4 ingrédients|quatre/i);
    // La photo montre quatre ingrédients (décision, « photo ») : la légende dit que trois sont inclus, pas « Exemple : … ».
    assert.deepEqual(rule.photo.ingredients_visibles, ['jambon', 'champignons', 'poivrons', 'olives']);
    assert.equal(item.image_exemple, 'Photo d’illustration : jambon, champignons, poivrons et olives, soit 3 ingrédients inclus et 1 en supplément.');
    // Format, base, ingrédients inclus, pâte épaisse (pas de calzone), double pâte, puis les trois groupes de suppléments payants.
    assert.deepEqual(item.options, [`fmt-${prices.join('-')}`, ...SPECIAL, 'preparation-epaisse', 'double-pate', ...SHARED.slice(4)]);
    assert.equal(item.calzone_autorisee, false);
    assert.deepEqual(item.prix_formats.map(format => cents(format.prix)), prices);
    assert.equal(item.prix_min_cents, prices[0]);
    const base = menu.options['speciale-base'], included = menu.options['speciale-inclus'];
    assert.deepEqual([base.isRequired, base.minChoices, base.maxChoices, base.defaut], [true, 1, 1, 'sauce-tomate']);
    assert.deepEqual(base.choix.map(choice => [choice.id, choice.nom, choice.priceDeltaCents, choice.isDefault]), [['sauce-tomate', 'Sauce tomate', 0, true], ['creme', 'Crème', 0, false]]);
    assert.deepEqual([included.isRequired, included.minChoices, included.maxChoices, included.defaut], [false, 0, 3, null]);
    assert.deepEqual(included.choix.map(choice => choice.nom), list);
    assert.ok([...base.choix, ...included.choix].every(choice => choice.priceDeltaCents === 0 && !choice.priceDeltaByFormat));
    assert.ok(included.choix.every(choice => choice.isDefault === false));
    assert.equal(menu.options['speciale-quatre'], undefined);
    // Règle « inclus avant supplément » : déduite des groupes par le site, le serveur et l’application. Elle suppose que
    // les mêmes ingrédients portent le même nom dans les deux listes ; seuls ces écarts existent, et sont des points ouverts.
    assert.equal(rule.inclus_avant_supplement, true);
    const paidNames = SHARED.slice(4).flatMap(key => menu.options[key].choix.map(choice => choice.nom));
    assert.deepEqual(list.filter(name => !paidNames.includes(name)), ['Œuf', 'Ananas', 'Miel']);
    assert.deepEqual(paidNames.filter(name => !list.includes(name)), ['Escargots']);
    // Le quatrième ingrédient se paie au tarif ordinaire des suppléments, par format.
    const tiers = SHARED.slice(4).map(key => menu.options[key].choix[0].priceDeltaByFormat);
    assert.deepEqual(tiers, [{ '29': 100, '40': 200, '40x60': 300 }, { '29': 200, '40': 400, '40x60': 600 }, { '29': 300, '40': 600, '40x60': 900 }]);
  }
});

test('Deux restaurants : même marque « Viande halal », même libellé, salade O’Cadre exclue, aucun organisme nommé (réponse A7)', () => {
  assert.equal(owner.halal.libelle, HALAL_LABEL);
  assert.deepEqual(owner.halal.exceptions, ['salade-o-cadre']);
  const { SLUGS } = require('../tools/build-freyming-catalogue.cjs');
  const forbachRef = new Map(SLUGS.filter(entry => entry[2]).map(entry => [entry[2], entry[0]]));
  const refOf = item => (item.famille === 'pizzas' ? leaflet.produits.find(product => product.categorie === 'pizza' && product.numero === item.numero && product.disponible.forbach).id : forbachRef.get(item.id));
  const gained = [], lost = [];
  for (const item of forbachItems) {
    const product = leaflet.produits.find(entry => entry.id === refOf(item));
    assert.equal(item.halal_mention, item.halal_carte === true ? HALAL_LABEL : undefined, item.id);
    if (!product) { assert.notEqual(item.halal_carte, true, `${item.id} : plat propre à Forbach, sans étoile imprimée`); continue; }
    assert.equal(item.halal_carte === true, halalExpected(product), item.id);
    const printed = product.marques.halal_etoile_verte.forbach === true;
    if (item.halal_carte === true && !printed) gained.push(product.id);
    if (item.halal_carte !== true && printed) lost.push(product.id);
    // Même marque dans l'autre carte, produit par produit.
    const twin = bettingItems.find(entry => entry.ref_carte === product.id);
    if (twin) { assert.equal(twin.halal_carte === true, item.halal_carte === true, product.id); assert.equal(twin.halal_mention, item.halal_mention, product.id); }
  }
  // Écarts avec le dépliant Forbach : la n° 33 Poivre gagne la marque (étoile du dépliant Freyming), aucune n'est perdue.
  assert.deepEqual(gained, ['pizza-33-poivre']);
  assert.deepEqual(lost, []);
  assert.equal(forbachItems.filter(item => item.halal_carte === true).length, 19);
  for (const [items, id] of [[forbachItems, 'forbach--salade-ocadre'], [bettingItems, 'freyming--salade-ocadre']]) {
    const salad = items.find(item => item.id === id);
    assert.match(salad.desc, /jambon de Parme/);
    assert.notEqual(salad.halal_carte, true); assert.equal(salad.halal_mention, undefined);
  }
  // Sauces des pâtes : même note dans les deux cartes, sur les deux sauces étoilées des deux dépliants.
  for (const menu of [forbach, betting]) assert.deepEqual(menu.options['sauce-pates'].choix.filter(choice => /halal/i.test(choice.description || '')).map(choice => [choice.id, choice.description]), [['bolognaise', HALAL_LABEL], ['creme-champignons-poulet-marine', HALAL_LABEL]]);
  for (const sauce of leaflet.pates_fraiches.sauces) assert.equal(BOTH.some(id => sauce.halal_etoile_verte[id] === true), ['sauce-bolognaise', 'sauce-creme-champignons-poulet-marine'].includes(sauce.id), sauce.id);
  // Un seul libellé, nulle part « Étoile verte du dépliant » ni un « Halal » nu, et aucun organisme.
  for (const menu of [forbach, betting]) {
    const text = JSON.stringify({ options: menu.options, categories: menu.categories });
    assert.deepEqual([...new Set(text.match(/[^"]*halal[^"]*/gi))].filter(value => value !== 'halal_carte' && value !== 'halal_mention'), [HALAL_LABEL]);
    assert.doesNotMatch(text, /certifi|AVS|ARGML|Achahada/i);
  }
  const script = fs.readFileSync(path.join(root, 'assets/js/order.js'), 'utf8');
  assert.match(script, /item\.halal_mention \|\| "Viande halal"/);
  assert.doesNotMatch(script, /"Halal"|Étoile verte/);
});

test('Deux restaurants : un seul nom pour la Pizza Nutella, les Arancini et le Poulet mariné ; identifiants, prix et photos inchangés (réponse A10)', () => {
  assert.deepEqual(owner.noms.produits, { 'dessert-pizza-nutella': 'Pizza Nutella', 'specialite-arancina-a-la-viande': 'Arancini', 'salade-poulet-marine': 'Poulet mariné' });
  const expected = [
    ['forbach--pizza-nutella', 'freyming--pizza-dessert', 'Pizza Nutella', 'desserts'],
    ['forbach--arancina-viande', 'freyming--arancini-viande', 'Arancini', 'specialites'],
    ['forbach--salade-poulet-marine-chaud', 'freyming--salade-poulet-marine', 'Poulet mariné', 'salades'],
  ];
  for (const [forbachId, freymingId, name, family] of expected) {
    for (const [items, id] of [[forbachItems, forbachId], [bettingItems, freymingId]]) {
      const item = items.find(entry => entry.id === id);
      assert.equal(item.nom, name, id); assert.equal(item.famille, family, id);
      assert.equal(item.image_alt, `${name} — visuel d’illustration`, id);
      assert.equal(item.image, `assets/img/plats/${id.replace('--', '/')}.jpg`, id);
    }
  }
  // Compositions et prix : chacun garde ceux de son dépliant (seuls les noms sont unifiés).
  const product = id => leaflet.produits.find(entry => entry.id === id);
  assert.deepEqual([forbachItems.find(item => item.id === 'forbach--arancina-viande').prix, bettingItems.find(item => item.id === 'freyming--arancini-viande').prix], [product('specialite-arancina-a-la-viande').prix_par_secteur.forbach.unique, product('specialite-arancina-a-la-viande').prix_par_secteur.merlebach.unique]);
  assert.deepEqual([forbachItems.find(item => item.id === 'forbach--salade-poulet-marine-chaud').prix, bettingItems.find(item => item.id === 'freyming--salade-poulet-marine').prix], [product('salade-poulet-marine').prix_par_secteur.forbach.unique, product('salade-poulet-marine').prix_par_secteur.merlebach.unique]);
  assert.deepEqual(bettingItems.find(item => item.id === 'freyming--pizza-dessert').prix_formats.map(format => format.prix), Object.values(product('dessert-pizza-nutella').prix_par_secteur.merlebach));
  // Les anciens intitulés ne sont plus écrits nulle part dans les deux cartes ni dans les pages.
  for (const menu of [forbach, betting]) assert.doesNotMatch(JSON.stringify({ o: menu.options, c: menu.categories }), /Pizza dessert|Arancina|Arancini à la viande|Arancinis|Poulet mariné chaud/);
  for (const filename of fs.readdirSync(root).filter(name => name.endsWith('.html'))) assert.doesNotMatch(fs.readFileSync(path.join(root, filename), 'utf8'), /Pizza dessert|Arancina|Arancinis|Poulet mariné chaud/, filename);
  assert.equal(forbach.categories.find(category => category.id === 'specialites').sous_titre, 'Arancini et lasagnes bolognaise');
  assert.equal(betting.categories.find(category => category.id === 'specialites').sous_titre, 'Arancini et lasagnes bolognaise');
  assert.equal(betting.categories.find(category => category.id === 'desserts').sous_titre, 'Pizza Nutella et tiramisu');
  // Le relevé garde les noms imprimés.
  assert.equal(product('dessert-pizza-nutella').par_secteur.merlebach.nom_imprime, 'PIZZA DESSERT');
  assert.equal(product('specialite-arancina-a-la-viande').nom, 'Arancina à la viande');
  assert.equal(product('salade-poulet-marine').nom, 'Poulet mariné chaud');
});

test('Réponses A8 et A9 : aucun allergène publié ; délai minimum de 30 minutes confirmé, pas et horizon inchangés', () => {
  assert.equal(owner.allergenes.fournis, false);
  for (const menu of [forbach, betting]) {
    assert.ok(menu.categories.every(category => category.items.every(item => item.allergens === undefined)));
    assert.doesNotMatch(JSON.stringify({ o: menu.options, c: menu.categories }), /allerg/i);
    assert.equal(menu.commande.delai_preparation_min, owner.creneaux.delai_minimum_min);
    assert.deepEqual([menu.commande.delai_preparation_min, menu.commande.pas_creneau_min, menu.commande.jours_a_l_avance], [30, 15, 2]);
    assert.equal(menu.tarifs_valides, false);
  }
  assert.match(owner.creneaux.points_ouverts.join(' '), /15 minutes.*deux jours.*ne sont pas confirmés/);
});
