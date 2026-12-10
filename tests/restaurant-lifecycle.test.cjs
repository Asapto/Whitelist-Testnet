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
  // Visuels propres à Freyming (fournis par le propriétaire, message-c2) : présents dans le dossier, copiés de nulle part.
  assert.deepEqual(built.report.visuelsPropres, ['flamm-carbo', 'salade-parisienne', 'lambrusco'].map(name => `${PHOTO_DIR}/${name}.jpg`));
  assert.deepEqual(built.report.sansPhoto, []);
  const expected = [...built.report.photos.map(photo => photo.to), ...built.report.visuelsPropres].map(to => path.posix.basename(to)).sort();
  assert.deepEqual(fs.readdirSync(path.join(root, PHOTO_DIR)).sort(), expected);
  // Les 44 visuels du catalogue provisoire retiré ne sont plus publiés.
  assert.deepEqual(fs.readdirSync(path.join(root, 'assets/img/plats')).sort(), ['forbach', 'freyming']);
});

test('Freyming : identifiants freyming--, distincts de Forbach, familles de Forbach, tarifs non validés', () => {
  const forbachIds = read('menu.json').categories.flatMap(c => c.items.map(p => p.id));
  const ids = bettingItems.map(item => item.id);
  assert.equal(forbachIds.length, 76);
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
  // Réponse B10 : la mousse au chocolat, imprimée seulement à Forbach, est vendue aussi à Freyming, au prix du dépliant Forbach.
  const added = leaflet.produits.filter(product => product.id === owner.desserts.mousse_au_chocolat.produit);
  assert.deepEqual(added.map(product => [product.id, product.disponible.merlebach, product.prix_par_secteur.merlebach]), [['dessert-mousse-au-chocolat', false, null]]);
  const sold = leaflet.produits.filter(product => printed.includes(product) || added.includes(product));
  assert.deepEqual(bettingItems.filter(item => !item.ref_carte.startsWith('pates-fraiches/')).map(item => item.ref_carte).sort(), sold.map(product => product.id).sort());
  assert.equal(bettingItems.length, printed.length + 2 + 1);
  for (const product of absent.filter(entry => !added.includes(entry))) assert.ok(!bettingItems.some(item => item.ref_carte === product.id), product.id);
  // Compositions complétées par le propriétaire (B9 huile piquante, B11 mozzarella, B13 saucisson), recalculées ici sans les outils.
  const completed = (id, text) => {
    let result = text;
    for (const decision of [owner.sicilienne, owner.escalope_parmigiana]) if (decision.produit === id && !result.split(', ').includes(decision.ajout_composition)) result += `, ${decision.ajout_composition}`;
    if (owner.napolitaine.produit === id) result = result.replace(owner.napolitaine.mot, `${owner.napolitaine.mot} (${owner.napolitaine.precision})`);
    return result;
  };
  const changed = [];
  const families = { pizza: 'pizzas', flamm: 'flamms', specialite: 'specialites', viande: 'viandes', salade: 'salades', dessert: 'desserts', boisson: 'boissons' };
  for (const product of sold) {
    const item = bettingItems.find(entry => entry.ref_carte === product.id);
    const local = { ...product, ...(product.par_secteur.merlebach || {}) };
    const prices = added.includes(product) ? product.prix_par_secteur[owner.desserts.mousse_au_chocolat.prix_repris_de] : product.prix_par_secteur.merlebach;
    assert.equal(item.famille, families[product.categorie], product.id);
    // Nom : celui du dépliant, sauf les trois noms uniques décidés par le propriétaire (réponse A10).
    if (owner.noms.produits[product.id]) assert.equal(item.nom, owner.noms.produits[product.id], `${product.id} : nom unique`);
    else assert.ok(item.nom.toLocaleLowerCase('fr').includes((product.par_secteur.merlebach || {}).nom_imprime ? local.nom_imprime.toLocaleLowerCase('fr') : local.nom.toLocaleLowerCase('fr')), `${product.id} : nom`);
    // Composition imprimée, sauf la n° 29 : « 4 ingrédients au choix » est remplacé par la règle du propriétaire (réponse A6).
    if (product.numero === owner.pizza_speciale.numero && product.categorie === 'pizza') { assert.equal(local.composition_imprimee, '4 ingrédients au choix'); assert.doesNotMatch(item.desc, /4 ingrédients/); }
    else if (local.composition_imprimee) {
      assert.ok(item.desc.includes(completed(product.id, local.composition_imprimee)), `${product.id} : composition`);
      if (completed(product.id, local.composition_imprimee) !== local.composition_imprimee) changed.push(product.id);
    }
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
      // Piment : celui du dépliant Freyming, plus la Sicilienne (réponse B9 : « avec huile piquante », comme à Forbach).
      assert.equal(item.epice, product.marques.piment.merlebach === true || product.id === owner.sicilienne.produit, `${product.id} : piment`);
    }
    if (product.calzone) {
      const triangle = product.calzone.merlebach === true;
      assert.equal(item.calzone_autorisee, triangle, `${product.id} : triangle`);
      assert.equal(amounts(item, /^preparation/).some(choice => choice.id === 'calzone'), triangle, `${product.id} : calzone`);
    } else assert.equal(amounts(item, /^preparation/).length, 0, product.id);
  }
  // Écarts de composition avec le dépliant Freyming, nommés un par un ; le relevé, lui, garde le texte imprimé.
  assert.deepEqual(changed, ['pizza-01-napolitaine', 'pizza-03-sicilienne', 'viande-escalope-parmigiana']);
  const freymingItem = id => bettingItems.find(item => item.id === id);
  assert.equal(freymingItem('freyming--napolitaine').desc, 'Sauce tomate et fromage. Pepperoni (saucisson), jambon, champignons frais, olives');
  assert.equal(freymingItem('freyming--sicilienne').desc, 'Sauce tomate et fromage. Anchois, oignons, olives, huile piquante');
  assert.equal(freymingItem('freyming--sicilienne').epice, true);
  assert.deepEqual(bettingItems.filter(item => item.epice).map(item => item.id), ['freyming--sicilienne']);
  assert.equal(freymingItem('freyming--escalope-parmigiana').desc, 'Escalope de poulet panée, sauce tomate, aubergine, tomates, parmesan, mozzarella · Avec pâtes fraîches et salade');
  assert.equal(leaflet.produits.find(product => product.id === 'pizza-03-sicilienne').par_secteur.merlebach.composition_imprimee, 'Anchois, oignons, olives');
  assert.equal(leaflet.produits.find(product => product.id === 'pizza-03-sicilienne').marques.piment.merlebach, false);
  assert.equal(leaflet.produits.find(product => product.id === 'viande-escalope-parmigiana').par_secteur.merlebach.composition_imprimee, 'Escalope de poulet panée, sauce tomate, aubergine, tomates, parmesan');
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

test('Freyming : chaque plat a son visuel ; un plat propre à Freyming n’emprunte la photo d’aucun autre plat', () => {
  assert.deepEqual(bettingItems.filter(item => !item.image).map(item => item.id), []);
  // Plats imprimés seulement à Freyming : la Sucuk (vendue aussi à Forbach, réponse B5) et trois plats propres à Freyming.
  const own = bettingItems.filter(item => { const entry = leaflet.produits.find(product => product.id === item.ref_carte); return entry && entry.disponible.merlebach && !entry.disponible.forbach; });
  assert.deepEqual(own.map(item => item.id), ['freyming--sucuk', 'freyming--flamm-carbo', 'freyming--salade-parisienne', 'freyming--lambrusco']);
  const forbachFiles = fs.readdirSync(path.join(root, 'assets/img/plats/forbach')).map(name => [name, fs.readFileSync(path.join(root, 'assets/img/plats/forbach', name))]);
  for (const item of own) {
    assert.equal(item.image_alt, `${item.nom} — visuel d’illustration`, item.id);
    const bytes = fs.readFileSync(path.join(root, item.image));
    assert.deepEqual([bytes.readUInt16BE(0), bytes.length > 20000], [0xffd8, true], item.id);
    // La Sucuk est la copie de celle de Forbach ; les trois autres ne sont la copie d'aucune photo de Forbach.
    assert.deepEqual(forbachFiles.filter(([, other]) => other.equals(bytes)).map(([name]) => name), item.id === 'freyming--sucuk' ? ['sucuk.jpg'] : [], item.id);
  }
  // Les images sont celles que le propriétaire a envoyées (décision « photos », visuels_recus) : mêmes produits, mêmes fichiers.
  const received = Object.entries(owner.photos.visuels_recus.fichiers).flatMap(([file, ids]) => ids.map(id => [id, file]));
  assert.deepEqual(received.map(([id]) => id).sort(), [...own.map(item => item.id), 'forbach--sucuk', 'forbach--pizza-nutella', 'freyming--pizza-dessert'].sort());
  for (const [id, file] of received) {
    const item = [...forbachItems, ...bettingItems].find(entry => entry.id === id);
    assert.equal(item.image, `assets/img/plats/${id.replace('--', '/')}.jpg`, id);
    const first = [...forbachItems, ...bettingItems].find(entry => entry.id === owner.photos.visuels_recus.fichiers[file][0]);
    assert.ok(fs.readFileSync(path.join(root, item.image)).equals(fs.readFileSync(path.join(root, first.image))), id);
  }
  // Le contenu publié est celui dont l'empreinte est consignée : un fichier échangé, même partout à la fois, est vu.
  const sha256 = file => require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  assert.deepEqual(Object.keys(owner.photos.visuels_recus.empreintes_sha256), Object.keys(owner.photos.visuels_recus.fichiers));
  for (const [id, file] of received) assert.equal(sha256(path.join(root, 'assets/img/plats', id.replace('--', '/') + '.jpg')), owner.photos.visuels_recus.empreintes_sha256[file], id);
  assert.equal(new Set(Object.values(owner.photos.visuels_recus.fichiers).map(ids => fs.readFileSync(path.join(root, 'assets/img/plats', ids[0].replace('--', '/') + '.jpg')).toString('base64'))).size, 5);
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

test('Forbach : menu.json est un point fixe de l’outil ; appliqué à une carte plus ancienne, il rend la même carte', () => {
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
    // Réponse B5 : le n° 27 de Forbach est la Sucuk du dépliant Freyming ; elle suit son triangle, comme les autres.
    const product = leaflet.produits.find(entry => entry.categorie === 'pizza' && entry.numero === item.numero && (item.numero === 27 ? entry.id === owner.pizza_27.produit : entry.disponible.forbach));
    const triangle = product.disponible.merlebach ? !rules.pizzas_sans_triangle.includes(item.numero) : false;
    if (product.disponible.merlebach) assert.equal(product.calzone.merlebach, triangle, item.id);
    const imposed = product.format_impose.length > 0;
    assert.equal(item.calzone_autorisee, triangle, `${item.id} : calzone`);
    assert.deepEqual(keysOf(item), [...(imposed ? [] : [triangle ? 'preparation' : 'preparation-epaisse', 'double-pate']), ...SHARED.slice(4)], item.id);
  }
  assert.deepEqual(pizzas.filter(item => !item.calzone_autorisee).map(item => item.numero), [16, 26, 29, 30, 32, 34, 35]);
  assert.deepEqual(pizzas.filter(item => !keysOf(item).some(key => key === 'preparation' || key === 'preparation-epaisse')).map(item => item.numero), [34, 35]);
  assert.equal(pizzas.find(item => item.numero === 27).nom, 'Sucuk');
  for (const item of flamms) {
    const without = rules.flamms_sans_triangle.some(name => item.nom.toLocaleUpperCase('fr').endsWith(name));
    assert.equal(item.calzone_autorisee, !without, `${item.id} : calzone`);
    assert.deepEqual(keysOf(item), [...(without ? [] : ['preparation-calzone']), 'double-pate', ...SHARED.slice(4)], item.id);
  }
  assert.deepEqual(flamms.filter(item => !item.calzone_autorisee).map(item => item.id), ['forbach--flamm-poulet', 'forbach--flamm-saint-jacques']);
  // Aucun produit hors pizzas et flamms ne reçoit ces options ; même règle d'éligibilité qu'à Freyming, produit par produit.
  assert.ok(forbachItems.filter(item => !['pizzas', 'flamms'].includes(item.famille)).every(item => keysOf(item).length === 0));
  for (const item of pizzas) {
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
  for (const [menu, items, prices] of [[forbach, forbachItems, [1050, 2100, 3000]], [betting, bettingItems, [1050, 2100, 3000]]]) {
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
  const refOf = item => (item.famille === 'pizzas' ? (item.numero === owner.pizza_27.numero ? owner.pizza_27.produit : leaflet.produits.find(product => product.categorie === 'pizza' && product.numero === item.numero && product.disponible.forbach).id) : forbachRef.get(item.id));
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
  // Écarts avec le dépliant Forbach : la n° 33 Poivre gagne la marque (étoile du dépliant Freyming), aucune n'est perdue ;
  // le n° 27 Sucuk (réponse B5) arrive avec l'étoile de son dépliant, celui de Freyming.
  assert.deepEqual(gained, ['pizza-27-sucuk', 'pizza-33-poivre']);
  assert.deepEqual(lost, []);
  assert.equal(forbachItems.filter(item => item.halal_carte === true).length, 20);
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

test('Deux restaurants : un seul nom pour la Pizza Nutella, les Arancini et le Poulet mariné ; identifiants et photos inchangés (réponse A10)', () => {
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
  // La réponse A10 n'unifie que les noms. Les prix, eux, suivent la réponse B1 du même jour : ceux de Freyming dans les deux cartes.
  const product = id => leaflet.produits.find(entry => entry.id === id);
  assert.deepEqual([forbachItems.find(item => item.id === 'forbach--arancina-viande').prix, bettingItems.find(item => item.id === 'freyming--arancini-viande').prix], [product('specialite-arancina-a-la-viande').prix_par_secteur.merlebach.unique, product('specialite-arancina-a-la-viande').prix_par_secteur.merlebach.unique]);
  assert.deepEqual([forbachItems.find(item => item.id === 'forbach--salade-poulet-marine-chaud').prix, bettingItems.find(item => item.id === 'freyming--salade-poulet-marine').prix], [product('salade-poulet-marine').prix_par_secteur.merlebach.unique, product('salade-poulet-marine').prix_par_secteur.merlebach.unique]);
  assert.deepEqual(bettingItems.find(item => item.id === 'freyming--pizza-dessert').prix_formats.map(format => format.prix), Object.values(product('dessert-pizza-nutella').prix_par_secteur.merlebach));
  // Les anciens intitulés ne sont plus écrits nulle part dans les deux cartes ni dans les pages.
  for (const menu of [forbach, betting]) assert.doesNotMatch(JSON.stringify({ o: menu.options, c: menu.categories }), /Pizza dessert|Arancina|Arancini à la viande|Arancinis|Poulet mariné chaud/);
  for (const filename of fs.readdirSync(root).filter(name => name.endsWith('.html'))) assert.doesNotMatch(fs.readFileSync(path.join(root, filename), 'utf8'), /Pizza dessert|Arancina|Arancinis|Poulet mariné chaud/, filename);
  assert.equal(forbach.categories.find(category => category.id === 'specialites').sous_titre, 'Arancini et lasagnes bolognaise');
  assert.equal(betting.categories.find(category => category.id === 'specialites').sous_titre, 'Arancini et lasagnes bolognaise');
  for (const menu of [forbach, betting]) assert.equal(menu.categories.find(category => category.id === 'desserts').sous_titre, 'Pizza Nutella, tiramisu et mousse au chocolat');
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

/* Réponses du propriétaire du 10 décembre 2026 aux questions A11, A12, B1 à B5 et B9 à B13. Les mots reçus sont gardés
   tels quels ; les cartes sont comparées ici au relevé et au fichier de réponses, sans passer par les outils. */
const product = id => { const found = leaflet.produits.filter(entry => entry.id === id); assert.equal(found.length, 1, id); return found[0]; };
const { SLUGS: DISHES } = require('../tools/build-freyming-catalogue.cjs');
/* Produit du relevé pour un article de Forbach : pizza par numéro (le n° 27 est la Sucuk, réponse B5), autre plat par nom. */
const forbachProduct = item => {
  if (item.famille === 'pizzas') return item.numero === owner.pizza_27.numero ? product(owner.pizza_27.produit) : leaflet.produits.find(entry => entry.categorie === 'pizza' && entry.numero === item.numero && entry.disponible.forbach);
  const entry = DISHES.find(dish => dish[2] === item.id);
  return entry ? product(entry[0]) : null;
};
const offeredPrices = (menu, item) => {
  const format = (item.options || []).map(key => menu.options[key]).find(group => group.kind === 'format');
  return format ? format.choix.map(choice => cents(item.prix) + choice.priceDeltaCents) : [cents(item.prix)];
};
const html = name => fs.readFileSync(path.join(root, name), 'utf8');
const plain = text => text.replace(/<[^>]+>/g, '').replace(/&nbsp;|&#8239;|[  ]/g, ' ').replace(/\s+/g, ' ').trim();

test('Réponses A11 à B13 : mots du propriétaire consignés tels que reçus, chaque décision citée, points ouverts listés', () => {
  const texts = Object.fromEntries(answers.messages.map(message => [message.id, message.texte]));
  const received = {
    'message-a11': 'a11 les photos sont à nous',
    'message-a12': 'a12 la commande en ligne est toujours en service',
    'choix-a12': 'oui ajoute le bouton',
    'message-b1': 'b1 les prix de freyming sont les bons',
    'choix-b1': 'Oui, plats communs',
    'message-b2': 'b2 saint-avold est fermé définitivement',
    'message-b3': 'b3 freyming est ouvert les midis du lundi au vendredi',
    'message-b4': 'b4 le siège est au 35 rue Nationale à Betting',
    'message-b5': "b5 le n° 27 c'est Sucuk dans les deux restaurants",
    'message-b9': 'b9 la sicilienne est avec huile piquante',
    'message-b10': 'b10 mousse au chocolat et tiramisu dans les deux restaurants',
    'message-b11': 'b11 escalope parmigiana à 14,50 € avec mozzarella',
    'message-b12': 'b12 livraison offerte dès 35€ dans les deux restaurants',
    'message-b13': "b13 pepperoni c'est du saucisson , frais de livraison 5€ jusqu'à 25€, et dégressif jusqu'à 40€ (corrige fdp gratuit a partir de 40€)",
    'choix-livraison': 'oui',
  };
  for (const [id, text] of Object.entries(received)) { assert.equal(texts[id], text, id); assert.equal(answers.messages.find(message => message.id === id).date, '2026-12-10', id); }
  assert.equal(answers.messages.find(message => message.id === 'choix-livraison').question, 'Quels sont les frais entre 25 € et 40 € de commande (par exemple 4 € de 25 à 30 €, 3 € de 30 à 35 €, 2 € de 35 à 40 €) ?');
  const sources = { photos: ['message-a11', 'message-c1', 'message-c2'], commande_en_ligne: ['message-a12', 'choix-a12', 'message-c1'], prix: ['message-b1', 'choix-b1'], saint_avold: ['message-b2'], horaires_freyming: ['message-b3'], siege: ['message-b4'],
    pizza_27: ['message-b5', 'message-c2'], sicilienne: ['message-b9'], desserts: ['message-b10'], escalope_parmigiana: ['message-b11'], napolitaine: ['message-b13'], livraison: ['message-b12', 'message-b13', 'choix-livraison', 'message-b14'] };
  for (const [name, ids] of Object.entries(sources)) { assert.deepEqual(owner[name].sources, ids, name); assert.ok(owner[name].lecture.length > 40, name); }
  // Chaque message reçu est cité par une décision : aucune réponse n'est restée sans suite.
  const cited = new Set(Object.values(owner).flatMap(decision => decision.sources));
  for (const id of Object.keys(received)) assert.ok(cited.has(id), id);
  // B12 et B13 : les deux citations sont gardées, et le fichier dit laquelle remplace l'autre.
  assert.deepEqual(owner.livraison.remplace, { source: 'message-b12', par: 'message-b13', seuil_de_gratuite_abandonne: 35 });
  assert.match(answers.messages.find(message => message.id === 'message-b12').note, /remplacé/);
  const open = answers.non_tranche.join(' | ');
  for (const pattern of [/pas de minimum de commande/, /Pizza Nutella \(réponse b20\) : trois tailles dans les deux restaurants/, /mousse au chocolat à Freyming repris du dépliant Forbach/, /lecture proposée, non confirmée par écrit/, /la pizza Carbo n’existe plus à Forbach/, /photo de la Sucuk, d’abord à fournir, a été reçue le 10 décembre 2026 : message-c2/, /123RF/, /zones et communes livrées toujours non confirmées/, /plats vendus seulement à Forbach/]) assert.match(open, pattern);
  for (const name of ['prix', 'desserts', 'livraison', 'commande_en_ligne', 'pizza_27']) assert.ok(owner[name].points_ouverts.length, name);
  // La photo de la Sucuk n'est plus un point ouvert : le propriétaire l'a envoyée (message-c2, un fichier sans texte).
  assert.doesNotMatch(JSON.stringify([owner.pizza_27.points_ouverts, answers.non_tranche]), /Sucuk à fournir/);
  const upload = answers.messages.find(message => message.id === 'message-c2');
  assert.deepEqual([upload.date, upload.texte], ['2026-12-10', '(envoi du fichier visuels-carte-5-images.zip : sucuk.jpg, flamm-carbo.jpg, salade-parisienne.jpg, lambrusco.jpg, pizza-nutella.jpg)']);
  // L'origine ChatGPT est une lecture tirée de message-c1, pas un fait de l'envoi ; la réduction à 768 × 768 est dite.
  assert.match(upload.note, /sans texte.*1254 × 1254.*Lecture, non écrite par lui.*d’après message-c1.*ChatGPT.*PROMPTS-PHOTOS\.md/);
  assert.match(owner.photos.visuels_recus.lecture, /d’après message-c1, générées par lui dans ChatGPT \(lecture/);
  assert.match(owner.photos.visuels_recus.format_publie, /1254 × 1254.*réduites à 768 × 768.*pas octet pour octet/);
  assert.deepEqual(Object.keys(owner.photos.visuels_recus.fichiers), ['sucuk.jpg', 'flamm-carbo.jpg', 'salade-parisienne.jpg', 'lambrusco.jpg', 'pizza-nutella.jpg']);
  assert.equal(owner.photos.visuels_recus.source, 'message-c2');
  assert.equal(owner.desserts.mousse_au_chocolat.prix_confirme, false);
  // Les outils ne portent aucun de ces montants : ils les lisent dans le relevé et dans ce fichier.
  for (const file of ['tools/options-communes.cjs', 'tools/build-forbach-options.cjs', 'tools/build-freyming-catalogue.cjs']) {
    assert.doesNotMatch(fs.readFileSync(path.join(repo, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^'\n]*'|`[^`]*`/g, "''"), /\b(?:14\.5|4\.5|2500|3500|4000)\b/, file);
  }
});

test('Réponse B1 : les plats communs sont au prix de Freyming dans les deux cartes ; les plats propres à Forbach gardent le leur', () => {
  assert.deepEqual([owner.prix.grille_confirmee, owner.prix.forbach_prend_les_prix_de, owner.prix.portee], ['merlebach', 'merlebach', 'plats communs']);
  const aligned = [], own = [], differing = [];
  for (const item of forbachItems.filter(entry => !['pates', 'raviolis'].includes(entry.famille))) {
    const entry = forbachProduct(item);
    assert.ok(entry || ['forbach--sodas-50cl', 'forbach--san-pellegrino', 'forbach--bitburger', 'forbach--licorne-black'].includes(item.id), `${item.id} : produit du relevé`);
    const common = entry && entry.disponible.forbach && entry.disponible.merlebach;
    const sucuk = entry && entry.id === owner.pizza_27.produit;
    if (!common && !sucuk) {
      // Plat propre à Forbach : prix du dépliant Forbach, tel qu'imprimé.
      const printed = entry ? entry.prix_par_secteur.forbach : leaflet.produits.find(candidate => candidate.disponible.forbach && !candidate.disponible.merlebach && candidate.prix_par_secteur.forbach.unique === item.prix && item.nom.toLowerCase().startsWith(candidate.nom.toLowerCase().split(' ')[0])).prix_par_secteur.forbach;
      assert.deepEqual(offeredPrices(forbach, item), Object.values(printed).map(cents), `${item.id} : prix du dépliant Forbach`);
      own.push(item.id);
      continue;
    }
    const reference = entry.prix_par_secteur.merlebach;
    if (!sucuk && Object.keys(entry.prix_par_secteur.forbach).join('|') !== Object.keys(reference).join('|')) {
      // Formats imprimés différents : la réponse B1 n'en dit rien. Le produit est traité par une réponse à part (b20), testée plus bas.
      differing.push(entry.id);
      continue;
    }
    const twin = bettingItems.find(candidate => candidate.ref_carte === entry.id);
    assert.deepEqual(offeredPrices(forbach, item), Object.values(reference).map(cents), `${item.id} : prix de Freyming`);
    assert.deepEqual(offeredPrices(forbach, item), offeredPrices(betting, twin), `${item.id} : même prix dans les deux cartes`);
    assert.equal(item.prix_min_cents, twin.prix_min_cents, `${item.id} : prix minimum`);
    if (item.prix_formats) assert.deepEqual(item.prix_formats.map(format => cents(format.prix)), offeredPrices(forbach, item), `${item.id} : prix_formats`);
    aligned.push(item.id);
  }
  assert.equal(aligned.length, 68);
  assert.deepEqual(own, ['forbach--mousse-chocolat', 'forbach--sodas-50cl', 'forbach--san-pellegrino', 'forbach--bitburger', 'forbach--licorne-black']);
  assert.deepEqual(differing, [...owner.prix.formats_differents_non_modifies, ...owner.prix.formats_differents_repris_de_freyming]);
  assert.deepEqual(differing, ['dessert-pizza-nutella']);
  assert.deepEqual(owner.prix.formats_differents_non_modifies, []);
  // Pâtes et raviolis : un seul prix imprimé pour les deux dépliants.
  for (const [id, base] of [['forbach--pates-composer', 0], ['forbach--raviolis-maison', 1]]) assert.equal(forbachItems.find(item => item.id === id).prix, leaflet.pates_fraiches.bases[base].prix);
  // Quelques prix écrits ici en clair, tels qu'imprimés à Freyming (avant : ceux du dépliant Forbach).
  const price = id => offeredPrices(forbach, forbachItems.find(item => item.id === id));
  assert.deepEqual(price('forbach--sicilienne'), [950, 1900, 2700]);
  assert.deepEqual(price('forbach--bolognaise'), [980, 1950, 2850]);
  assert.deepEqual(price('forbach--kebab'), [1050, 2100, 3000]);
  assert.deepEqual(price('forbach--flamm-tradition'), [850, 1700, 2450]);
  assert.deepEqual(price('forbach--flamm-forestiere'), [950, 1900, 2750]);
  assert.deepEqual(price('forbach--salade-cesar'), [1300]);
  assert.deepEqual(price('forbach--eau-50'), [200]);
  assert.deepEqual(price('forbach--maxi-sodas'), [400]);
  assert.deepEqual(price('forbach--napolitaine'), [800, 1600, 2300]);
  // Aucun groupe « Format » orphelin, et le relevé garde les prix imprimés à Forbach.
  for (const menu of [forbach, betting]) { const used = new Set(menu.categories.flatMap(category => category.items.flatMap(item => item.options || []))); assert.deepEqual(Object.keys(menu.options).filter(key => !used.has(key)), [], 'groupe inutilisé'); }
  assert.deepEqual(product('pizza-03-sicilienne').prix_par_secteur.forbach, { 29: 9.5, 40: 19, '40x60': 26 });
  // La mention sous les prix dit d'où ils viennent ; plus de « non daté » ni de « à confirmer » pour les prix de Freyming.
  assert.match(forbach.mention_prix, /Prix confirmés par le restaurant le 10 décembre 2026 : ceux de la carte de Freyming pour les plats communs/);
  assert.match(forbach.mention_prix, /vendus seulement à Forbach gardent le prix de la carte de Forbach, plus ancienne/);
  assert.match(betting.mention_prix, /^Prix de la carte de Freyming, confirmés par le restaurant le 10 décembre 2026\./);
  assert.match(betting.mention_prix, /Mousse au chocolat : prix de la carte de Forbach, à confirmer\.$/);
  for (const page of ['carte.html', 'commander.html']) assert.ok(plain(html(page)).includes(forbach.mention_prix), `${page} : mention des prix`);
  const script = html('assets/js/order.js');
  assert.match(script, /MENU\.mention_prix/);
  for (const text of [script, ...fs.readdirSync(root).filter(name => name.endsWith('.html')).map(html)]) assert.doesNotMatch(text, /non daté|Tarifs de la carte Forbach fournie/);
  assert.doesNotMatch(JSON.stringify(betting.mention_prix) + betting.categories.map(category => JSON.stringify(category)).join(''), /non daté/);
  for (const menu of [forbach, betting]) { assert.equal(menu.tarifs_valides, false); assert.equal(menu.source_carte.prix_confirmes_le, '2026-12-10'); }
});

test('Réponse b20 : la Pizza Nutella est en trois tailles dans les deux restaurants, aux intitulés et prix imprimés à Freyming', () => {
  const message = answers.messages.find(entry => entry.id === 'message-b20');
  assert.equal(message.texte, 'b20 la pizza nutella est en 3 tailles dans les deux restaurants');
  assert.equal(message.date, '2026-12-10');
  const decision = owner.pizza_nutella;
  assert.deepEqual(decision.sources, ['message-b20', 'message-c1', 'message-c2']);
  assert.deepEqual([decision.produit, decision.nombre_de_tailles, decision.formats_repris_de, decision.identifiant_forbach], ['dessert-pizza-nutella', 3, 'merlebach', 'forbach--pizza-nutella']);
  assert.deepEqual(owner.prix.formats_differents_repris_de_freyming, [decision.produit]);
  // Mots du propriétaire et lecture du site séparés ; ce qu'il n'a pas dit reste listé comme ouvert.
  assert.match(decision.lecture, /^Mots du propriétaire : « la pizza nutella est en 3 tailles dans les deux restaurants »\. Lecture du site : /);
  assert.equal(decision.points_ouverts.length, 2);
  assert.match(decision.points_ouverts.join(' | '), /ceux du dépliant de Freyming.*4 et 8 personnes.*Composition et choix des fruits toujours différents/);
  const open = answers.non_tranche.filter(entry => /Pizza Nutella/.test(entry));
  assert.equal(open.length, 1);
  assert.match(open[0], /composition et le choix des fruits diffèrent.*un à trois fruits parmi banane, poire et ananas.*un fruit parmi cinq.*intitulés en nombre de personnes affichés à Forbach sont ceux du dépliant de Freyming/);
  assert.doesNotMatch(JSON.stringify([answers.non_tranche, owner.prix.points_ouverts]), /deux tailles à Forbach|Troisième taille|troisième taille/);
  // Le relevé garde ce que chaque dépliant imprime : deux tailles à Forbach, trois à Freyming.
  const printed = product(decision.produit);
  assert.deepEqual(Object.keys(printed.prix_par_secteur.forbach), ['Normale (4 personnes)', 'Maxi (8 personnes)']);
  const sizes = Object.entries(printed.prix_par_secteur.merlebach);
  assert.deepEqual(sizes, [['2-4 personnes', 11], ['4-8 personnes', 20], ['8-12 personnes', 30]]);
  // Les deux cartes : mêmes trois tailles, mêmes intitulés, mêmes prix, même groupe « Format », lus dans le relevé.
  const mine = forbachItems.find(item => item.id === decision.identifiant_forbach);
  const theirs = bettingItems.find(item => item.ref_carte === decision.produit);
  assert.equal(theirs.id, 'freyming--pizza-dessert');
  for (const item of [mine, theirs]) {
    assert.deepEqual(item.prix_formats, sizes.map(([nom, prix]) => ({ nom, prix })), item.id);
    assert.deepEqual([item.prix, item.prix_min_cents, item.options[0]], [sizes[0][1], cents(sizes[0][1]), 'fmt-parts-1100-2000-3000'], item.id);
  }
  assert.deepEqual(offeredPrices(forbach, mine), [1100, 2000, 3000]);
  assert.deepEqual(offeredPrices(forbach, mine), offeredPrices(betting, theirs));
  assert.deepEqual(forbach.options['fmt-parts-1100-2000-3000'], betting.options['fmt-parts-1100-2000-3000']);
  assert.deepEqual(forbach.options['fmt-parts-1100-2000-3000'].choix.map(choice => [choice.id, choice.nom, choice.priceDeltaCents, choice.isDefault]),
    [['2-4-personnes', '2-4 personnes', 0, true], ['4-8-personnes', '4-8 personnes', 900, false], ['8-12-personnes', '8-12 personnes', 1900, false]]);
  // L'ancien groupe à deux tailles n'existe plus : un ancien choix « normale » ou « maxi » ne correspond à rien.
  assert.equal(forbach.options['fmt-1100-2000'], undefined);
  assert.doesNotMatch(JSON.stringify(forbach), /Normale|Maxi ·|"maxi"|"normale"/);
  // Le reste du produit de Forbach ne change pas : nom, composition, un à trois fruits parmi trois, photo.
  assert.deepEqual([mine.nom, mine.desc, mine.image, mine.image_exemple, mine.options], ['Pizza Nutella', 'Nutella, crème dessert, banane et/ou poire et/ou ananas', 'assets/img/plats/forbach/pizza-nutella.jpg', 'Exemple : Nutella, crème dessert et banane.', ['fmt-parts-1100-2000-3000', 'fruits-nutella']]);
  const fruits = forbach.options['fruits-nutella'];
  assert.deepEqual([fruits.isRequired, fruits.minChoices, fruits.maxChoices, fruits.choix.map(choice => [choice.id, choice.priceDeltaCents])], [true, 1, 3, [['banane', 0], ['poire', 0], ['ananas', 0]]]);
  // Freyming : inchangé, un fruit parmi cinq, composition du dépliant.
  assert.deepEqual([theirs.desc, theirs.options], ['Base : Nutella. Nappage : chocolat. Fruits : poire, banane, ananas, pomme ou fraise (selon saison)', ['fmt-parts-1100-2000-3000', 'fruit-pizza-dessert']]);
  assert.deepEqual([betting.options['fruit-pizza-dessert'].maxChoices, betting.options['fruit-pizza-dessert'].choix.length], [1, 5]);
  // L'outil ne porte aucun de ces prix ni de ces intitulés, et la réponse n'ouvre pas la commande.
  for (const file of ['tools/options-communes.cjs', 'tools/build-forbach-options.cjs']) {
    assert.doesNotMatch(fs.readFileSync(path.join(repo, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), /8-12|4-8 personnes|\b(?:1100|2000|3000|1900)\b|\b(?:11|20|30)(?:\.0+)?\s*[,}\]]/, file);
  }
  assert.equal(forbach.tarifs_valides, false);
  assert.equal(betting.tarifs_valides, false);
});

test('Réponse B5 : le n° 27 est la Sucuk dans les deux restaurants, avec le visuel fourni par le propriétaire ; la Carbo n’est plus à Forbach', () => {
  const [mine, theirs] = [forbachItems, bettingItems].map(items => items.find(item => item.famille === 'pizzas' && item.numero === 27));
  assert.equal(mine.id, 'forbach--sucuk'); assert.equal(theirs.id, 'freyming--sucuk');
  for (const field of ['nom', 'desc', 'prix', 'prix_min_cents', 'base', 'calzone_autorisee', 'halal_carte', 'halal_mention', 'epice', 'prix_formats', 'options']) assert.deepEqual(mine[field], theirs[field], field);
  assert.deepEqual([mine.nom, mine.desc, mine.calzone_autorisee, mine.halal_carte], ['Sucuk', 'Sauce tomate et fromage. Saucisse turque, poivrons, champignons frais, olives', true, true]);
  assert.deepEqual(offeredPrices(forbach, mine), Object.values(product('pizza-27-sucuk').prix_par_secteur.merlebach).map(cents));
  // Visuel fourni par le propriétaire (message-c2) : rangé à Forbach, copié à l'identique à Freyming ; jamais celui de la Carbo.
  assert.deepEqual([mine.image, theirs.image], ['assets/img/plats/forbach/sucuk.jpg', 'assets/img/plats/freyming/sucuk.jpg']);
  for (const item of [mine, theirs]) assert.equal(item.image_alt, 'Sucuk — visuel d’illustration');
  assert.ok(fs.readFileSync(path.join(root, theirs.image)).equals(fs.readFileSync(path.join(root, mine.image))));
  // La sauce « Carbonara » des pâtes reste : seule la pizza Carbo est retirée.
  assert.doesNotMatch(JSON.stringify(forbach.categories.filter(category => ['pizzas', 'flamms'].includes(category.id))), /carbo/i);
  assert.ok(!forbachItems.some(item => /carbo/i.test(item.id + item.nom)));
  assert.ok(bettingItems.some(item => item.id === 'freyming--flamm-carbo'));
  for (const file of ['web/assets/img/plats/forbach/carbo.jpg', 'ios/Assets.xcassets/Dish_forbach__carbo.imageset']) assert.ok(!fs.existsSync(path.join(repo, file)), file);
  // Le relevé garde ce que chaque dépliant imprime.
  assert.deepEqual([product('pizza-27-carbo').disponible.forbach, product('pizza-27-sucuk').disponible.forbach], [true, false]);
  // Aucune photo du dossier Forbach n'est sans produit, et aucun produit de Forbach n'est sans photo.
  assert.deepEqual(fs.readdirSync(path.join(root, 'assets/img/plats/forbach')).sort(), forbachItems.filter(item => item.image).map(item => path.posix.basename(item.image)).sort());
  assert.deepEqual(forbachItems.filter(item => !item.image).map(item => item.id), []);
});

test('Réponses B9, B10, B11 et B13 : Sicilienne, desserts, escalope parmigiana et Napolitaine dans les deux cartes', () => {
  const pick = (items, id) => items.find(item => item.id === id);
  // B9
  for (const item of [pick(forbachItems, 'forbach--sicilienne'), pick(bettingItems, 'freyming--sicilienne')]) { assert.match(item.desc, /Anchois, oignons, olives, huile piquante$/); assert.equal(item.epice, true); }
  // B10 : mousse au chocolat dans les deux, au prix du dépliant Forbach ; photo de Forbach copiée à l'identique.
  const mousse = [pick(forbachItems, 'forbach--mousse-chocolat'), pick(bettingItems, 'freyming--mousse-chocolat')];
  for (const item of mousse) { assert.equal(item.nom, 'Mousse au chocolat'); assert.equal(item.prix, product('dessert-mousse-au-chocolat').prix_par_secteur.forbach.unique); assert.equal(item.famille, 'desserts'); }
  assert.ok(fs.readFileSync(path.join(root, mousse[1].image)).equals(fs.readFileSync(path.join(root, mousse[0].image))));
  // B10 : une seule ligne « Tiramisu », au prix de Freyming, parfum au choix ; plus de ligne « Tiramisu Nutella ».
  const tiramisu = [pick(forbachItems, 'forbach--tiramisu'), pick(bettingItems, 'freyming--tiramisu')];
  for (const [index, menu] of [forbach, betting].entries()) {
    const item = tiramisu[index];
    assert.deepEqual([item.nom, item.prix, item.prix_min_cents, item.desc, item.options], ['Tiramisu', product('dessert-tiramisu').prix_par_secteur.merlebach.unique, 400, 'Au choix : nature / nutella / speculos · La portion', ['parfum-tiramisu']]);
    assert.deepEqual(menu.options['parfum-tiramisu'].choix.map(choice => [choice.id, choice.priceDeltaCents]), [['nature', 0], ['nutella', 0], ['speculos', 0]]);
    assert.deepEqual([menu.options['parfum-tiramisu'].isRequired, menu.options['parfum-tiramisu'].minChoices, menu.options['parfum-tiramisu'].maxChoices], [true, 1, 1]);
    assert.deepEqual(menu.categories.find(category => category.id === 'desserts').items.map(entry => entry.nom), ['Pizza Nutella', 'Tiramisu', 'Mousse au chocolat']);
  }
  assert.deepEqual(forbach.options['parfum-tiramisu'], betting.options['parfum-tiramisu']);
  assert.doesNotMatch(JSON.stringify(forbach), /tiramisu-nutella|Tiramisu Nutella/);
  assert.ok(!fs.existsSync(path.join(root, 'assets/img/plats/forbach/tiramisu-nutella.jpg')));
  // B11
  assert.deepEqual(owner.escalope_parmigiana.prix, { unique: 14.5 });
  for (const item of [pick(forbachItems, 'forbach--escalope-parmigiana'), pick(bettingItems, 'freyming--escalope-parmigiana')]) {
    assert.equal(item.prix, owner.escalope_parmigiana.prix.unique); assert.equal(item.prix_min_cents, 1450);
    assert.equal(item.desc, 'Escalope de poulet panée, sauce tomate, aubergine, tomates, parmesan, mozzarella · Avec pâtes fraîches et salade');
  }
  // B13 : seul le mot « Pepperoni » est précisé ; le reste de la n° 1 ne change pas.
  assert.equal(pick(forbachItems, 'forbach--napolitaine').desc, 'Sauce tomate et fromage. Pepperoni (saucisson), jambon, champignons frais, olives'); // casse d'affichage : minuscule après une virgule
  assert.equal(pick(bettingItems, 'freyming--napolitaine').desc, 'Sauce tomate et fromage. Pepperoni (saucisson), jambon, champignons frais, olives');
  for (const item of [pick(forbachItems, 'forbach--napolitaine'), pick(bettingItems, 'freyming--napolitaine')]) assert.deepEqual([item.epice, item.prix, item.calzone_autorisee], [false, 8, true]);
  assert.equal(product('pizza-01-napolitaine').composition_imprimee, 'Pepperoni, Jambon, champignons frais, olives');
  // Comptes : 76 articles à Forbach, 75 à Freyming, 151 en tout.
  assert.deepEqual([forbachItems.length, bettingItems.length], [76, 75]);
});

test('Livraison (réponses B12, B13 et « oui ») : même barème par paliers dans les deux cartes, sans minimum, affiché en entier', () => {
  const { deliverySentence } = require('../tools/options-communes.cjs');
  const tiers = owner.livraison.paliers.map(tier => ({ des: tier.des, frais: tier.frais }));
  assert.deepEqual(tiers, [{ des: 0, frais: 5 }, { des: 25, frais: 4 }, { des: 30, frais: 3 }, { des: 35, frais: 2 }, { des: 40, frais: 0 }]);
  assert.deepEqual(owner.livraison.paliers.map(tier => tier.origine), ['message-b13', 'choix-livraison', 'choix-livraison', 'choix-livraison', 'message-b13']);
  assert.equal(owner.livraison.minimum_de_commande, 0); /* « pas de minimum de commande » (message-b14) */
  assert.equal(owner.livraison.minimum_source, 'message-b14');
  assert.equal(answers.messages.find(message => message.id === 'message-b14').texte, 'b14 pas de minimum de commande');
  assert.equal(owner.livraison.borne_basse_incluse, true);
  /* ni le drapeau ni le minimum ne sont écrits en dur dans les outils : ils suivent le fichier de réponses */
  assert.equal(owner.livraison.confirme, true);
  for (const tool of ['build-forbach-options.cjs', 'build-freyming-catalogue.cjs', 'options-communes.cjs']) {
    const source = fs.readFileSync(path.join(__dirname, '..', 'tools', tool), 'utf8');
    assert.doesNotMatch(source, /frais_livraison_valides: (true|false)|\{ minimum: 0,/, tool);
  }
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'web', 'carte.html'), 'utf8'), new RegExp(`${forbach.categories.length} familles · ${forbach.categories.flatMap(category => category.items).length} choix · Forbach`));
  for (const menu of [forbach, betting]) {
    assert.equal(menu.frais_livraison_valides, owner.livraison.confirme);
    assert.notEqual(menu.livraison_validee, true, 'les zones de livraison ne sont pas confirmées');
    for (const sector of menu.secteurs) assert.deepEqual(sector.livraison, { minimum: 0, paliers: tiers }, sector.id);
    assert.doesNotMatch(JSON.stringify(menu.secteurs), /gratuite_des|"frais":2\.5|"minimum":15/);
  }
  // Le barème écrit sur la page Livraison est celui des cartes, mot pour mot.
  const sentence = deliverySentence(tiers);
  assert.equal(sentence, '5 € pour moins de 25 € de commande ; 4 € de 25 € à moins de 30 € ; 3 € de 30 € à moins de 35 € ; 2 € de 35 € à moins de 40 € ; offerte à partir de 40 € de commande');
  const page = html('livraison.html');
  assert.equal(plain(page.match(/<p data-frais-livraison>([\s\S]*?)<\/p>/)[1]), `Livraison : ${sentence}.`);
  assert.deepEqual([...page.matchAll(/<li><span>([^<]+)<\/span><b>([^<]+)<\/b><\/li>/g)].map(match => [plain(match[1]), plain(match[2])]),
    [['Moins de 25 € de commande', '5 €'], ['De 25 € à moins de 30 €', '4 €'], ['De 30 € à moins de 35 €', '3 €'], ['De 35 € à moins de 40 €', '2 €'], ['À partir de 40 € de commande', 'Offerte']]);
  assert.match(plain(page), /Aucun minimum de commande n’est fixé à ce jour/);
  assert.match(plain(page), /plats, options et suppléments compris, avant frais de livraison/);
  // Plus aucune page ni script ne porte les anciennes valeurs de travail.
  const script = html('assets/js/order.js');
  assert.doesNotMatch(script, /gratuite_des|liv\.frais\b|deliveryFeeCents \/ 100|freeDeliveryFromCents/);
  assert.match(script, /frais_livraison_valides/);
  // Le serveur lit le même barème (server/src/common/delivery-fee.ts) et ne stocke plus de montant unique.
  const schema = fs.readFileSync(path.join(repo, 'server/prisma/schema.prisma'), 'utf8');
  assert.match(schema, /deliveryFeeTiers\s+Json/);
  assert.doesNotMatch(schema.split('model Order ')[0], /freeDeliveryFromCents|deliveryFeeCents/);
  assert.ok(fs.existsSync(path.join(repo, 'server/prisma/migrations/20261210120000_delivery_fee_tiers/migration.sql')));
  // Le relevé garde les barèmes imprimés sur les dépliants.
  assert.match(leaflet.regles.livraison.forbach.texte_imprime.join(' '), /OFFERTE plus de 25€/);
  assert.equal(leaflet.regles.livraison.merlebach.paliers[1].offert_a_partir_de, 40);
});

test('Réponse A12 : bouton « Commander sur ocadre.com » vers le service existant de chaque restaurant, sans ouvrir la commande ici', () => {
  const links = Object.fromEntries(forbach.secteurs.map(sector => [sector.id, sector.espace_client]));
  assert.deepEqual(links, { forbach: 'https://ocadre.com/pizzeria-forbach-ocadre/', merlebach: 'https://ocadre.com/pizzeria-merlebach-ocadre/' });
  assert.deepEqual(betting.secteurs.map(sector => sector.espace_client), Object.values(links));
  assert.equal(owner.commande_en_ligne.bouton, 'Commander sur ocadre.com');
  const expected = { 'index.html': 1, 'carte.html': 1, 'commander.html': 2, 'livraison.html': 1 };
  for (const [page, blocks] of Object.entries(expected)) {
    const anchors = [...html(page).matchAll(/<a [^>]*data-ocadre-lien="([a-z-]+)"[^>]*>([\s\S]*?)<\/a>/g)];
    assert.equal(anchors.length, blocks * 2, page);
    for (const [tag, id, label] of anchors) {
      assert.ok(tag.includes(`href="${links[id]}"`), `${page} ${id} : cible`);
      assert.match(tag, /target="_blank"/); assert.match(tag, /rel="noopener"/);
      assert.match(plain(label), /^Commander sur ocadre\.com( · (Forbach|Freyming))?$/, page);
      assert.match(tag, new RegExp(`aria-label="Commander sur ocadre\\.com, restaurant de ${id === 'forbach' ? 'Forbach' : 'Freyming'} \\(nouvel onglet\\)"`));
    }
    // Un lien par restaurant dans chaque bloc, et le texte dit la vérité : autre site, panier non transféré.
    assert.deepEqual(anchors.map(anchor => anchor[1]), Array(blocks).fill(['forbach', 'merlebach']).flat(), page);
    assert.match(plain(html(page)), /site de commande actuel d’O’Cadre/, page);
    assert.match(plain(html(page)), /panier préparé ici n’y est pas transféré|un panier préparé ici n’y est pas transféré/, page);
    assert.match(plain(html(page)), /La commande n’est pas encore ouverte sur ce site/, page);
  }
  const script = html('assets/js/order.js');
  assert.match(script, /function renderExternalOrder\(\)/);
  assert.match(script, /box\.hidden = ordersOpenHere\(\) \|\| !links/);
  assert.match(script, /target="_blank" rel="noopener" data-ocadre-lien=/);
  // Rien n'ouvre la commande sur ce site.
  for (const menu of [forbach, betting]) { assert.equal(menu.tarifs_valides, false); assert.equal(menu.commande.endpoint, ''); }
  assert.equal(leaflet.meta.tarifs_valides, false);
});

test('Réponses A11, B2, B3 et B4 : consignées, et le site dit déjà la même chose', () => {
  assert.equal(owner.photos.photos_des_depliants_au_restaurant, true);
  assert.equal(owner.saint_avold.ferme_definitivement, true);
  for (const menu of [forbach, betting]) {
    assert.deepEqual(menu.secteurs.map(sector => sector.id), ['forbach', 'merlebach']);
    // Freyming : midi du lundi au vendredi (fermé le samedi et le dimanche midi) ; Forbach : fermé le dimanche midi seulement.
    assert.deepEqual(menu.secteurs.find(sector => sector.id === 'merlebach').horaires.ferme_midi, [0, 6]);
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6].filter(day => !menu.secteurs.find(sector => sector.id === 'merlebach').horaires.ferme_midi.includes(day)), owner.horaires_freyming.midi_ouvert_jours);
    assert.deepEqual(menu.secteurs.find(sector => sector.id === 'forbach').horaires.ferme_midi, [0]);
  }
  assert.equal(owner.siege.adresse, '35 rue Nationale, 57800 Betting');
  assert.match(html('mentions-legales.html'), /<dt>Siège social<\/dt><dd>35 rue Nationale, 57800 Betting<\/dd>/);
  for (const page of fs.readdirSync(root).filter(name => name.endsWith('.html'))) assert.match(plain(html(page)), /fermé le dimanche midi, et le samedi midi à Freyming/, page);
});

test('Réponses b21 à b26 : carte bancaire en livraison, « Penne Rigate », sauce « Poulet mariné crème champignons », Rustico commune, pâtes à 9,80 € + la sauce', () => {
  const received = {
    'message-b21': 'b21 la carte bancaire est acceptée en livraison dans les deux restaurants',
    'message-b22': 'b22 penne rigate dans les deux restaurants',
    'message-b23': "b23 la sauce s'appelle poulet mariné crème champignons",
    'message-b24': 'b24 pignons de pin',
    'message-b25': 'b25 la rustico a la même composition dans les deux restaurants',
    'message-b26': 'b26 le prix des pâtes est 9,80 € + la sauce',
    'message-b27': 'b27 le premier fromage est compris dans le prix',
    'message-b28': "b28 les raviolis c'est 10,80 € + la sauce  et non mi bad le premier fromage n'est pas compris",
    'message-b28-correction': 'my bad lepremier gratuit',
  };
  for (const [id, text] of Object.entries(received)) { const message = answers.messages.find(entry => entry.id === id); assert.equal(message.texte, text, id); assert.equal(message.date, '2026-12-10', id); }
  const sources = { paiement_livraison: ['message-b21'], noms_pates: ['message-b22', 'message-b23'], sauce_rustico: ['message-b24', 'message-b25'], prix_pates: ['message-b26', 'message-b27', 'message-b28', 'message-b28-correction'] };
  for (const [name, ids] of Object.entries(sources)) {
    assert.deepEqual(owner[name].sources, ids, name); assert.deepEqual(owner[name].restaurants, BOTH, name);
    // Mots du propriétaire d'abord, lecture du site ensuite.
    assert.match(owner[name].lecture, /^Mots du propriétaire : « /, name);
    for (const id of ids) assert.ok(owner[name].lecture.includes(received[id].replace(/^b\d+ /, '')), `${name} cite ${id}`);
  }
  const pasta = leaflet.pates_fraiches;
  const sauce = id => pasta.sauces.find(entry => entry.id === id);
  const choiceOf = (menu, key, id) => { const found = menu.options[key].choix.filter(entry => entry.id === id); assert.equal(found.length, 1, `${key}/${id}`); return found[0]; };

  // b22 — même nom de forme, celui que Freyming imprime ; les identifiants des choix ne changent pas (paniers enregistrés).
  assert.deepEqual(owner.noms_pates.formes, { Penne: 'Penne Rigate' });
  assert.equal(pasta.bases[0].formes[1], 'Penne'); assert.equal(pasta.bases[0].par_secteur.merlebach.formes[1], 'Penne Rigate');
  for (const menu of [forbach, betting]) assert.deepEqual(menu.options['forme-pates'].choix.map(entry => entry.nom), ['Spaghettis', 'Penne Rigate', 'Fusilli', 'Tagliatelles', 'Gnocchis']);
  assert.deepEqual(forbach.options['forme-pates'].choix.map(entry => entry.id), ['spaghettis', 'penne', 'fusilli', 'tagliatelles', 'gnocchis']);
  assert.deepEqual(betting.options['forme-pates'].choix.map(entry => entry.id), ['spaghettis', 'penne-rigate', 'fusilli', 'tagliatelles', 'gnocchis']);
  assert.deepEqual([forbach.options['forme-pates'].defaut, betting.options['forme-pates'].defaut], ['penne', 'penne-rigate']);
  for (const items of [forbachItems, bettingItems]) assert.equal(items.find(item => /--pates-composer$/.test(item.id)).image_exemple, 'Exemple : penne rigate, sauce tomates-basilic et mozzarella.');

  // b23 — même nom de sauce, celui que Freyming imprime ; identifiant, supplément et marque halal inchangés.
  assert.deepEqual(owner.noms_pates.sauces, { 'sauce-creme-champignons-poulet-marine': 'Poulet mariné crème champignons' });
  assert.equal(sauce('sauce-creme-champignons-poulet-marine').nom, 'Crème champignons - poulet mariné');
  assert.equal(sauce('sauce-creme-champignons-poulet-marine').par_secteur.merlebach.nom_imprime, 'Poulet mariné crème champignons');
  for (const menu of [forbach, betting]) {
    const { isDefault, ...chicken } = choiceOf(menu, 'sauce-pates', 'creme-champignons-poulet-marine');
    assert.deepEqual(chicken, { id: 'creme-champignons-poulet-marine', nom: 'Poulet mariné crème champignons', priceDeltaCents: 400, description: HALAL_LABEL });
    assert.deepEqual(menu.options['sauce-pates'].choix.map(entry => [entry.id, entry.priceDeltaCents]), pasta.sauces.filter(entry => entry.disponible.merlebach).map(entry => [entry.id.replace(/^sauce-/, ''), cents(entry.supplement)]));
  }
  assert.deepEqual(forbach.options['sauce-pates'].choix.map(entry => entry.nom), betting.options['sauce-pates'].choix.map(entry => entry.nom));

  // b24, b25 — Rustico : même composition, la plus complète (Forbach), avec « pignons de pin » ; + 5 € inchangé (b19).
  const rustico = owner.sauce_rustico;
  assert.deepEqual([rustico.sauce, rustico.composition_reprise_de, rustico.correction], ['sauce-rustico', 'forbach', { imprime: 'pignons de pain', corrige: 'pignons de pin' }]);
  const printed = sauce('sauce-rustico');
  assert.equal(printed.detail_imprime, 'pesto tomate séchée, tomate cerise, copeaux parmesan, jambon de Parme, pignons de pain');
  assert.equal(printed.par_secteur.merlebach.detail_imprime, 'pesto tomate séchée, jambon de Parme');
  assert.equal(rustico.composition, printed.detail_imprime.replace('pignons de pain', 'pignons de pin'));
  for (const part of printed.par_secteur.merlebach.detail_imprime.split(', ')) assert.ok(rustico.composition.split(', ').includes(part), part);
  for (const menu of [forbach, betting]) {
    const { isDefault, ...line } = choiceOf(menu, 'sauce-pates', 'rustico');
    assert.deepEqual(line, { id: 'rustico', nom: 'Rustico', priceDeltaCents: cents(owner.sauces_pates_rustico_scampi.supplement_euros), description: 'Pesto tomate séchée, tomate cerise, copeaux parmesan, jambon de Parme, pignons de pin' });
  }
  // Le propriétaire n'a pas dit lequel des deux textes vaut : c'est dit comme une lecture, et listé comme point ouvert.
  assert.match(rustico.lecture, /Lecture du site : il n’a pas dit lequel des deux textes vaut/);
  assert.match(rustico.points_ouverts.join(' | '), /Laquelle des deux compositions imprimées vaut/);
  assert.equal(rustico.texte_choisi_par, 'site');
  // « pignons de pain » : plus rien de ce qu'un client lit ; le relevé garde le texte imprimé.
  for (const menu of [forbach, betting]) assert.doesNotMatch(JSON.stringify(menu), /pignons de pain|Crème champignons - poulet mariné|"nom":"Penne"/);
  for (const filename of fs.readdirSync(root).filter(name => name.endsWith('.html'))) assert.doesNotMatch(html(filename), /pignons de pain/, filename);
  for (const filename of fs.readdirSync(path.join(root, 'assets/js'))) assert.doesNotMatch(html(`assets/js/${filename}`), /pignons de pain/, filename);

  // b26 — 9,80 € + la sauce : confirmé, aucun prix modifié ; le minimum affiché est la base plus la sauce la moins chère.
  const price = owner.prix_pates;
  assert.deepEqual([price.base, price.base_euros, price.sauce_en_supplement, price.minimum_euros, price.confirme], ['pates', 9.8, true, 10.8, true]);
  assert.equal(pasta.bases[0].prix, price.base_euros);
  const cheapest = Math.min(...pasta.sauces.map(entry => cents(entry.supplement)));
  for (const items of [forbachItems, bettingItems]) {
    const item = items.find(entry => /--pates-composer$/.test(entry.id));
    assert.deepEqual([item.prix, item.prix_min_cents], [price.base_euros, cents(price.base_euros) + cheapest]);
    assert.equal(item.prix_min_cents, cents(price.minimum_euros));
    assert.match(item.desc, /Base 9,80 € ; .*sauce maison à choisir en supplément/);
    // Raviolis : non mentionnés par la réponse, inchangés.
    const raviolis = items.find(entry => /--raviolis-maison$/.test(entry.id));
    assert.deepEqual([raviolis.prix, raviolis.prix_min_cents], [pasta.bases[1].prix, cents(pasta.bases[1].prix) + cheapest]);
  }
  assert.equal(price.points_ouverts.length, 1);
  assert.match(price.points_ouverts.join(' | '), /Gratiné/);
  for (const menu of [forbach, betting]) assert.equal(menu.tarifs_valides, false);

  // b21 — une phrase sur la page Livraison, pour les deux restaurants ; le formulaire propose la carte bancaire ; aucun paiement en ligne.
  const card = owner.paiement_livraison;
  assert.equal(card.carte_bancaire_en_livraison, true);
  assert.equal(card.phrase_du_site, 'Carte bancaire acceptée en livraison, à Forbach comme à Freyming.');
  const page = html('livraison.html');
  assert.deepEqual([...page.matchAll(/<p data-paiement-livraison>([\s\S]*?)<\/p>/g)].map(match => plain(match[1])), [card.phrase_du_site]);
  assert.doesNotMatch(plain(page), /paiement en ligne|payer en ligne|espèces uniquement|pas de carte/i);
  assert.match(html('commander.html'), /<input type="radio" name="paiement" id="pay-cb" value="Carte bancaire" checked><label for="pay-cb">Carte bancaire<\/label>/);
  assert.match(plain(html('commander.html')), /Aucun paiement en ligne : vous indiquez seulement le moyen prévu\./);
  assert.deepEqual(leaflet.regles.paiement.mention_carte_en_livraison, { forbach: 'CARTE BANCAIRE ACCEPTÉE EN LIVRAISON', 'saint-avold': 'CARTE BANCAIRE ACCEPTÉE EN LIVRAISON', merlebach: null });
  assert.match(card.points_ouverts.join(' | '), /Espèces.*Tickets restaurant.*la réponse ne parle que de la carte bancaire/);

  // Points encore ouverts : listés ; ceux que les réponses tranchent ne le sont plus.
  const open = answers.non_tranche.join(' | ');
  for (const pattern of [/Laquelle|laquelle des deux compositions imprimées de Rustico vaut/, /premier fromage compris, raviolis à 10,80 € \+ la sauce : confirmés/, /raviolis à 10,80 € \+ la sauce : confirmés/, /neuf autres sauces n’ont aucune composition imprimée/, /Paiement en livraison \(réponse b21\)/, /poulet mariné chaud/]) assert.match(open, pattern);
  assert.doesNotMatch(open, /« pignons de pain » \/ « pignons de pin »|restent ceux de chaque dépliant/);
  assert.doesNotMatch(JSON.stringify([owner.noms.points_ouverts, owner.sauces_pates_rustico_scampi.points_ouverts]), /non tranché|ne sont pas tranchés|non confirmée/);
  // Chaque message reçu est cité par une décision.
  const cited = new Set(Object.values(owner).flatMap(decision => decision.sources));
  for (const message of answers.messages) assert.ok(cited.has(message.id) || /^message-b17/.test(message.id), message.id);
  // Les outils ne portent ni ces libellés ni ce prix : ils les lisent dans le relevé et le fichier de réponses.
  for (const file of ['tools/options-communes.cjs', 'tools/build-forbach-options.cjs', 'tools/build-freyming-catalogue.cjs']) {
    assert.doesNotMatch(fs.readFileSync(path.join(repo, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), /Penne|pignons|Poulet mariné crème|[Cc]arte bancaire|à Forbach comme à Freyming|\b9\.8\b|\b980\b/, file);
  }
});

test('Rustico et paiement en livraison : le fichier de réponses suffit à trancher, les outils suivent et --check voit un écart', () => {
  const os = require('node:os');
  const { readSources, ownerRules } = require('../tools/options-communes.cjs');
  const { apply } = require('../tools/build-forbach-options.cjs');
  const { build } = require('../tools/build-freyming-catalogue.cjs');
  const current = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/menu.json'), 'utf8'));
  const withRustico = change => { const sources = readSources(); change(sources.answers.decisions.sauce_rustico); return sources; };
  const descriptions = sources => [apply(structuredClone(current), sources).menu, build({ sources }).menu].map(menu => menu.options['sauce-pates'].choix.find(entry => entry.id === 'rustico').description);
  const short = readSources().catalogue.pates_fraiches.sauces.find(entry => entry.id === 'sauce-rustico').par_secteur.merlebach.detail_imprime;
  const capital = text => text.charAt(0).toUpperCase() + text.slice(1);

  // Le propriétaire choisit le texte court de Freyming : la correction, sans objet dans ce texte, ne bloque rien.
  const chosen = withRustico(rustico => Object.assign(rustico, { texte_choisi_par: 'proprietaire', composition_reprise_de: 'merlebach', composition: short, points_ouverts: [] }));
  assert.deepEqual(descriptions(chosen), [capital(short), capital(short)]);
  // Tant que c'est une lecture du site, le texte court n'est pas accepté : il n'est pas le plus complet.
  assert.throws(() => ownerRules(withRustico(rustico => Object.assign(rustico, { composition_reprise_de: 'merlebach', composition: short }))), /la lecture du site doit reprendre le texte le plus complet/);
  assert.throws(() => ownerRules(withRustico(rustico => { rustico.points_ouverts = []; })), /rester listée comme point ouvert/);
  assert.throws(() => ownerRules(withRustico(rustico => { delete rustico.texte_choisi_par; })), /texte_choisi_par/);

  // Le propriétaire précise la correction : la composition déjà corrigée de menu.json est remplacée, la marque halal éventuelle reste à part.
  const precise = withRustico(rustico => { rustico.correction.corrige += ' grillés'; rustico.composition += ' grillés'; });
  const [atForbach, atFreyming] = descriptions(precise);
  assert.equal(atForbach, atFreyming); assert.match(atForbach, /, pignons de pin grillés$/);
  const applied = apply(structuredClone(current), precise);
  assert.equal(applied.changes.length, 1);
  assert.equal(apply(structuredClone(applied.menu), precise).changes.length, 0, 'idempotent');
  // Garde-fous conservés : le champ de contrôle doit suivre, la faute doit exister dans un texte imprimé.
  assert.throws(() => ownerRules(withRustico(rustico => { rustico.composition += ' grillés'; })), /le champ « composition » n’est pas le texte imprimé repris, corrigé/);
  assert.throws(() => ownerRules(withRustico(rustico => { rustico.correction.imprime = 'pignon'; })), /correction introuvable dans les textes imprimés/);

  // b21 — la phrase de livraison.html est comparée (--check) ou écrite à partir du fichier de réponses.
  const { payment } = ownerRules();
  assert.equal(payment.page(), true, 'web/livraison.html porte la phrase du fichier de réponses');
  const copy = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ocadre-livraison-')), 'livraison.html');
  try {
    const page = html('livraison.html');
    fs.writeFileSync(copy, page.replace(/(<p data-paiement-livraison>)[\s\S]*?(<\/p>)/, '$1Autre phrase.$2'));
    assert.equal(payment.page({ file: copy }), false);
    assert.equal(fs.readFileSync(copy, 'utf8').includes('Autre phrase.'), true, 'la comparaison n’écrit rien');
    assert.equal(payment.page({ file: copy, write: true }), false);
    assert.equal(fs.readFileSync(copy, 'utf8'), page);
    fs.writeFileSync(copy, page.replace(/<p data-paiement-livraison>[\s\S]*?<\/p>/, ''));
    assert.throws(() => payment.page({ file: copy }), /un seul paragraphe « data-paiement-livraison » attendu/);
  } finally { fs.rmSync(path.dirname(copy), { recursive: true, force: true }); }
});
