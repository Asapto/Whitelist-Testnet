#!/usr/bin/env node
/* Construit web/assets/data/menu-autres.json (restaurant de Freyming, identifiant technique « merlebach »).

   Sources, et rien d'autre :
   - docs/carte-2026-12/catalogue.json : relevé vérifié du dépliant Freyming (noms, compositions, prix,
     formats, étoile halal, piment, triangle calzone, suppléments). C'est la seule source des faits.
   - web/assets/data/menu.json (Forbach) : gabarit de structure (forme des groupes d'options, noms des
     familles, blocs « secteurs » et « commande ») et listes d'ingrédients proposés en supplément.
     Ces listes ne sont pas imprimées sur le dépliant : c'est une hypothèse héritée du fichier Forbach.

   Usage :
     node tools/build-freyming-catalogue.cjs           écrit le catalogue et copie les visuels repris de Forbach
     node tools/build-freyming-catalogue.cjs --check   n'écrit rien ; code de sortie 1 si le fichier diffère

   Aucun prix, ingrédient ou fait commercial n'est écrit ici en dur : tout montant vient du catalogue.
   Voir CARTE-FREYMING.md pour la liste des hypothèses. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CATALOGUE = path.join(ROOT, 'docs/carte-2026-12/catalogue.json');
const TEMPLATE = path.join(ROOT, 'web/assets/data/menu.json');
const OUTPUT = path.join(ROOT, 'web/assets/data/menu-autres.json');
const WEB = path.join(ROOT, 'web');
const SECTOR = 'merlebach';
const PREFIX = 'freyming--';
const PHOTO_DIR = 'assets/img/plats/freyming';

/* Plats hors pizzas : [identifiant du catalogue, slug Freyming, produit Forbach dont le visuel est repris].
   null = plat propre à Freyming, sans visuel (« photo à fournir »). Les pizzas sont appariées par numéro. */
const SLUGS = [
  ['flamm-flamm', 'flamm', 'forbach--flamm-tradition'],
  ['flamm-gratinee', 'flamm-gratinee', 'forbach--flamm-gratinee'],
  ['flamm-forestiere', 'flamm-forestiere', 'forbach--flamm-forestiere'],
  ['flamm-provencale', 'flamm-provencale', 'forbach--flamm-provencale'],
  ['flamm-raclette', 'flamm-raclette', 'forbach--flamm-raclette'],
  ['flamm-carbo', 'flamm-carbo', null],
  ['flamm-saumon', 'flamm-saumon', 'forbach--flamm-saumon'],
  ['flamm-poulet', 'flamm-poulet', 'forbach--flamm-poulet'],
  ['flamm-saint-jacques', 'flamm-saint-jacques', 'forbach--flamm-saint-jacques'],
  ['viande-escalope-panee', 'escalope-panee', 'forbach--escalope-panee'],
  ['viande-escalope-forestiere', 'escalope-forestiere', 'forbach--escalope-forestiere'],
  ['viande-escalope-parmigiana', 'escalope-parmigiana', 'forbach--escalope-parmigiana'],
  ['viande-escalope-curry', 'escalope-curry', 'forbach--escalope-curry'],
  ['viande-escalope-gorgonzola', 'escalope-gorgonzola', 'forbach--escalope-gorgonzola'],
  ['salade-fraicheur', 'salade-fraicheur', 'forbach--salade-fraicheur'],
  ['salade-vosgienne', 'salade-vosgienne', 'forbach--salade-vosgienne'],
  ['salade-oceane', 'salade-oceane', 'forbach--salade-oceane'],
  ['salade-nicoise', 'salade-nicoise', 'forbach--salade-nicoise'],
  ['salade-o-cadre', 'salade-ocadre', 'forbach--salade-ocadre'],
  ['salade-cesar', 'salade-cesar', 'forbach--salade-cesar'],
  ['salade-kebab', 'salade-kebab', 'forbach--salade-kebab'],
  ['salade-poulet-marine', 'salade-poulet-marine', 'forbach--salade-poulet-marine-chaud'],
  ['salade-saumon', 'salade-saumon', 'forbach--salade-saumon'],
  ['salade-parisienne', 'salade-parisienne', null],
  ['specialite-arancina-a-la-viande', 'arancini-viande', 'forbach--arancina-viande'],
  ['specialite-lasagnes-bolognaise', 'lasagnes-bolognaise', 'forbach--lasagnes-bolognaise'],
  ['dessert-pizza-nutella', 'pizza-dessert', 'forbach--pizza-nutella'],
  ['dessert-tiramisu', 'tiramisu', 'forbach--tiramisu'],
  ['boisson-sodas-33-cl', 'sodas-33', 'forbach--soda-33'],
  ['boisson-maxi-sodas-1-25-l', 'maxi-sodas', 'forbach--maxi-sodas'],
  ['boisson-eaux-minerales-50-cl', 'eaux-minerales-50', 'forbach--eau-50'],
  ['boisson-kronenbourg-25-cl', 'kronenbourg', 'forbach--kronenbourg'],
  ['boisson-heineken-33-cl', 'heineken', 'forbach--heineken'],
  ['boisson-desperados-33-cl', 'desperados', 'forbach--desperados'],
  ['boisson-vin-rose-75-cl', 'vin-rose', 'forbach--vin-rose'],
  ['boisson-vin-rouge-75-cl', 'vin-rouge', 'forbach--vin-rouge'],
  ['boisson-lambrusco-75-cl', 'lambrusco', null],
];
/* Familles du site (identifiants de Forbach) pour chaque catégorie du catalogue. */
const FAMILIES = { pizza: 'pizzas', flamm: 'flamms', specialite: 'specialites', viande: 'viandes', salade: 'salades', dessert: 'desserts', boisson: 'boissons' };
const FAMILY_ORDER = ['pizzas', 'flamms', 'pates', 'raviolis', 'specialites', 'viandes', 'salades', 'desserts', 'boissons'];
/* Fromages de la liste Forbach « 4 ingrédients au choix », rangés à Freyming dans « Légumes / fromage / sauce ». */
const CHEESES = ['mozzarella', 'chevre', 'raclette', 'mimolette', 'parmesan', 'emmental'];
const FORMAT_LABELS = { '29': ['29 cm', '29 cm'], '40': ['40 cm', '40 cm'], '40x60': ['40 × 60 cm', '40x60 cm'] };

const slug = (value) => String(value).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/Œ/g, 'oe').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const cents = (euros) => {
  const value = Math.round(euros * 100);
  if (typeof euros !== 'number' || !Number.isFinite(euros) || Math.abs(euros * 100 - value) > 1e-6 || value < 0) throw new Error(`Montant invalide : ${euros}`);
  return value;
};
const euros = (value) => (value / 100).toFixed(2).replace('.', ',') + ' €';
const sentence = (printed) => { const lower = printed.toLocaleLowerCase('fr'); return lower.charAt(0).toLocaleUpperCase('fr') + lower.slice(1); };
const cap = (text) => text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} ou ${names[names.length - 1]}` : names.join(''));
const need = (condition, message) => { if (!condition) throw new Error(`Catalogue Freyming : ${message}`); };
const mapByFormat = (prices) => Object.fromEntries(Object.entries(prices).map(([key, value]) => [key, cents(value)]));

function build() {
  const catalogue = JSON.parse(fs.readFileSync(CATALOGUE, 'utf8'));
  const template = JSON.parse(fs.readFileSync(TEMPLATE, 'utf8'));
  const rules = catalogue.regles;
  const forbachItems = new Map(template.categories.flatMap((category) => category.items.map((item) => [item.id, item])));
  const forbachIds = new Set(forbachItems.keys());
  const options = {};
  const report = { sansPhoto: [], photos: [], haltesHalal: [] };

  /* ---------- groupes d'options ---------- */
  const group = (label, extra, choix) => ({ label, kind: 'standard', isRequired: false, minChoices: 0, maxChoices: 1, defaut: null, ...extra, choix });
  const choice = (id, nom, priceDeltaCents, extra = {}) => ({ id, nom, priceDeltaCents, ...extra, isDefault: extra.isDefault === true });
  /* unavailable : formats où le dépliant n'imprime aucun montant. Ils sont déclarés (unavailableFormats) pour que
     l'import serveur distingue « non proposé » d'une clé oubliée ; à l'exécution, seule l'absence de la clé compte. */
  const byFormat = (id, nom, prices, unavailable = []) => { const map = mapByFormat(prices); return choice(id, nom, Object.values(map)[0], { priceDeltaByFormat: map, ...(unavailable.length ? { unavailableFormats: unavailable } : {}) }); };
  const templateChoices = (key) => { need(template.options[key] && Array.isArray(template.options[key].choix), `gabarit Forbach sans groupe ${key}`); return template.options[key].choix; };

  /* « SUPPLÉMENT PÂTE ÉPAISSE / CALZONE » : montants imprimés en 29 et 40 cm seulement.
     Un format absent de la table = choix non proposé dans ce format (aucun prix n'est inventé en 40x60). */
  const preparation = rules.calzone[SECTOR];
  need(/PÂTE ÉPAISSE \/ CALZONE/.test(preparation.libelle_supplement) && !('40x60' in preparation.supplement), 'supplément pâte épaisse / calzone inattendu');
  const notPrinted = Object.keys(FORMAT_LABELS).filter((format) => !(format in preparation.supplement));
  need(notPrinted.join() === '40x60', 'formats sans montant de pâte épaisse / calzone');
  const calzone = byFormat('calzone', 'En calzone', preparation.supplement, notPrinted);
  const epaisse = byFormat('epaisse', 'Pâte épaisse', preparation.supplement, notPrinted);
  options['preparation'] = group('Préparation', {}, [calzone, epaisse]);
  options['preparation-calzone'] = group('Préparation', {}, [calzone]);
  options['preparation-epaisse'] = group('Préparation', {}, [epaisse]);

  const doublePate = rules.double_pate_fromage[SECTOR];
  options['double-pate'] = group('Double pâte fromage', {}, [byFormat('double', 'Double pâte fromage', doublePate.prix)]);

  const supplements = rules.supplements_ingredients[SECTOR];
  const tier = (pattern) => { const found = supplements.filter((entry) => pattern.test(entry.libelle_imprime)); need(found.length === 1, `ligne de supplément ${pattern}`); return found[0].prix; };
  const vegetables = templateChoices('extra-legume');
  const meats = templateChoices('extra-viande');
  const included = templateChoices('speciale-quatre');
  const cheeses = CHEESES.map((id) => { const found = included.find((entry) => entry.id === id); need(found, `fromage ${id} absent du gabarit`); return found; });
  const scallops = meats.filter((entry) => /saint-jacques/.test(entry.id));
  need(scallops.length === 1, 'Saint-Jacques absentes du gabarit');
  const salmon = templateChoices('extra-saumon');
  const low = [...vegetables, ...cheeses].map((entry) => byFormat(entry.id, entry.nom, tier(/^LÉGUMES \/ FROMAGE \/ SAUCE$/)));
  options['extra-legume-fromage'] = group('Suppléments légumes ou fromage', { maxChoices: low.length }, low);
  const middle = meats.filter((entry) => !scallops.includes(entry)).map((entry) => byFormat(entry.id, entry.nom, tier(/^VIANDE \/ POISSON$/)));
  options['extra-viande'] = group('Suppléments viande ou poisson', { maxChoices: middle.length }, middle);
  const high = [...salmon, ...scallops, { id: 'escargots', nom: 'Escargots' }].map((entry) => byFormat(entry.id, entry.nom, tier(/^SAUMON \/ SAINT-JACQUES \/ ESCARGOTS$/)));
  options['extra-saumon-saint-jacques-escargots'] = group('Suppléments saumon, Saint-Jacques ou escargots', { maxChoices: high.length }, high);
  const EXTRAS = ['extra-legume-fromage', 'extra-viande', 'extra-saumon-saint-jacques-escargots'];

  /* n° 29 : « 4 ingrédients au choix ». Aucune liste imprimée : liste et choix par défaut repris de Forbach. */
  const specialTemplate = template.options['speciale-quatre'];
  const specialId = (entry) => slug(entry.nom);
  const specialDefaults = [].concat(specialTemplate.defaut || []);
  options['speciale-quatre'] = group(specialTemplate.label, { isRequired: true, minChoices: 4, maxChoices: 4,
    defaut: included.filter((entry) => specialDefaults.includes(entry.id)).map(specialId) },
    included.map((entry) => choice(specialId(entry), entry.nom, 0, { isDefault: specialDefaults.includes(entry.id) })));
  need(options['speciale-quatre'].defaut.length === 4, 'choix par défaut de la Spéciale');

  const formatGroup = (prices) => {
    const keys = Object.keys(prices);
    const key = 'fmt-' + ['29', '40', '40x60'].map((format) => (format in prices ? cents(prices[format]) : 'x')).join('-');
    if (!options[key]) {
      const base = cents(prices[keys[0]]);
      options[key] = group('Format', { kind: 'format', isRequired: true, minChoices: 1, defaut: keys[0] },
        keys.map((format, index) => { need(FORMAT_LABELS[format], `format ${format}`); return choice(format, FORMAT_LABELS[format][0], cents(prices[format]) - base, { formatKey: format, isDefault: index === 0 }); }));
    }
    return key;
  };

  /* ---------- pâtes fraîches ---------- */
  const pasta = catalogue.pates_fraiches;
  const sauceTemplate = template.options['sauce-pates'];
  const sauces = pasta.sauces.filter((sauce) => sauce.disponible[SECTOR]).map((sauce, index) => {
    const local = sauce.par_secteur[SECTOR] || {};
    const notes = [];
    const detail = local.detail_imprime || sauce.detail_imprime;
    if (detail) notes.push(cap(detail));
    if (sauce.piment) notes.push('Piment imprimé sur le dépliant');
    if (sauce.halal_etoile_verte[SECTOR]) notes.push('Étoile verte du dépliant : viande halal');
    return choice(sauce.id.replace(/^sauce-/, ''), local.nom_imprime || sauce.nom, cents(sauce.supplement), { ...(notes.length ? { description: notes.join(' · ') } : {}), isDefault: index === 0 });
  });
  options['sauce-pates'] = group(sauceTemplate.label, { isRequired: true, minChoices: 1, defaut: sauces[0].id }, sauces);
  const cheeseChoices = [...pasta.fromages.choix, ...((pasta.fromages.par_secteur[SECTOR] || {}).choix_supplementaires || [])];
  need(pasta.fromages.inclus === 1, 'un fromage inclus attendu');
  const defaultCheese = template.options['fromage-inclus'].defaut;
  options['fromage-inclus'] = group(template.options['fromage-inclus'].label, { isRequired: true, minChoices: 1, defaut: defaultCheese },
    cheeseChoices.map((entry) => choice(slug(entry.nom), entry.nom, cents(entry.supplement), { isDefault: slug(entry.nom) === defaultCheese })));
  need(options['fromage-inclus'].choix.filter((entry) => entry.isDefault).length === 1, 'fromage par défaut');
  /* Le « 2e fromage + 0,50 € » est proposé parmi les trois fromages ; « Gratiné (au four) » n'y figure pas (hypothèse). */
  const second = cents(pasta.fromages.deuxieme_fromage_supplement);
  options['deuxieme-fromage'] = group(`Deuxième fromage (+${euros(second)})`, {}, pasta.fromages.choix.map((entry) => choice(slug(entry.nom), entry.nom, second)));
  const [pates, raviolis] = ['pates', 'raviolis'].map((id) => { const base = pasta.bases.find((entry) => entry.id === id); need(base, `base ${id}`); return base; });
  const shapes = ((pates.par_secteur || {})[SECTOR] || {}).formes || pates.formes;
  const defaultShape = shapes.find((name) => slug(name).startsWith(template.options['forme-pates'].defaut)) || shapes[0];
  options['forme-pates'] = group(template.options['forme-pates'].label, { isRequired: true, minChoices: 1, defaut: slug(defaultShape) },
    shapes.map((name) => choice(slug(name), name, 0, { isDefault: name === defaultShape })));
  options['farce-raviolis'] = group(template.options['farce-raviolis'].label, { isRequired: true, minChoices: 1, defaut: slug(raviolis.farces[0].nom) },
    raviolis.farces.map((entry, index) => choice(slug(entry.nom), entry.nom, cents(entry.supplement), { isDefault: index === 0 })));

  /* ---------- produits ---------- */
  const families = Object.fromEntries(FAMILY_ORDER.map((id) => [id, []]));
  const usedSlugs = new Set();
  const usedSources = new Set();
  const photo = (item, productSlug, forbachId) => {
    if (!forbachId) { report.sansPhoto.push(`${item.nom} (${PREFIX}${productSlug})`); return; }
    const source = forbachItems.get(forbachId);
    need(source && source.image && fs.existsSync(path.join(WEB, source.image)), `visuel Forbach introuvable pour ${forbachId}`);
    need(!usedSources.has(forbachId), `visuel ${forbachId} attribué deux fois`);
    usedSources.add(forbachId);
    item.image = `${PHOTO_DIR}/${productSlug}.jpg`;
    item.image_alt = `${item.nom} — visuel d’illustration`;
    report.photos.push({ from: source.image, to: item.image });
  };
  const identify = (productSlug) => {
    const id = PREFIX + productSlug;
    need(/^[a-z0-9]+(?:--?[a-z0-9]+)*$/.test(id) && !usedSlugs.has(id) && !forbachIds.has(id), `identifiant ${id}`);
    usedSlugs.add(id);
    return id;
  };
  /* Légende imprimée : « Nos plats disponibles avec ✱ Viande Halal △ Calzone ». L'étoile signale une disponibilité,
     sans organisme de certification : le site écrit d'où vient la marque au lieu d'un « Halal » sans réserve. */
  need(/disponibles avec ✱ Viande Halal/.test(preparation.regle_imprimee), 'légende de l’étoile halal');
  const HALAL_MENTION = 'Étoile verte du dépliant : viande halal';
  const explicit = new Map(SLUGS.map(([id, productSlug, forbachId]) => [id, { productSlug, forbachId }]));
  const BASES = [[/^sauce tomate\|fromage \(base\)$/, 'sauce tomate et fromage'], [/^base poivrée$/, 'poivrée'], [/^crème \(moitié\)\|sauce tomate \(moitié\)\|fromage \(base\)$/, 'moitié crème, moitié sauce tomate'], [/^crème fraîche$/, 'crème fraîche'], [/^carbonara$/, 'carbonara']];

  for (const source of catalogue.produits) {
    if (!source.disponible[SECTOR]) continue;
    const local = { ...source, ...(source.par_secteur[SECTOR] || {}) };
    const prices = source.prix_par_secteur[SECTOR];
    need(prices && Object.keys(prices).length, `prix absent pour ${source.id}`);
    const family = FAMILIES[source.categorie];
    need(family, `catégorie ${source.categorie}`);
    const composition = (local.composition_imprimee || '').trim();
    const halalPrinted = source.marques.halal_etoile_verte[SECTOR] === true;
    /* Étoile imprimée mais contredite par la composition (catalogue : halal_incoherent_avec_composition) :
       l'étoile n'est pas relayée tant que le restaurant n'a pas confirmé. */
    const halal = halalPrinted && source.halal_incoherent_avec_composition !== true;
    if (halalPrinted && !halal) report.haltesHalal.push(source.id);
    const item = { id: null, nom: local.nom, desc: '', prix: null, prix_min_cents: null };
    let productSlug, forbachId = null, keys = [];

    if (family === 'pizzas' || family === 'flamms') {
      const pizza = family === 'pizzas';
      need(pizza === Number.isInteger(source.numero), `numéro de ${source.id}`);
      if (pizza) {
        productSlug = slug(local.nom);
        const match = [...forbachItems.values()].find((entry) => entry.numero === source.numero);
        if (source.disponible.forbach) { need(match, `pizza Forbach n° ${source.numero}`); forbachId = match.id; }
        item.numero = source.numero;
      } else {
        need(explicit.has(source.id), `plat sans correspondance : ${source.id}`);
        ({ productSlug, forbachId } = explicit.get(source.id));
        item.nom = /^flamm$/i.test(local.nom) ? local.nom : `Flamm ${local.nom}`;
      }
      const base = BASES.find(([pattern]) => pattern.test(local.base.join('|')));
      need(base, `base de ${source.id} : ${local.base.join('|')}`);
      item.base = base[1];
      const printedBase = pizza ? rules.bases_imprimees.pizzas : rules.bases_imprimees.flamms;
      need(/^Base /.test(printedBase), 'base imprimée');
      const lead = pizza ? cap(printedBase.replace(/^Base /, '')) : printedBase;
      item.desc = local.base_explicite_dans_la_composition ? composition : `${lead} ${composition}`;
      if (local.mention_imprimee) item.desc += ` · ${cap(local.mention_imprimee.replace(/^\(|\)$/g, ''))}`;
      const formats = Object.keys(prices);
      need(formats.every((format) => FORMAT_LABELS[format]) && formats[0] === '29', `formats de ${source.id}`);
      if (formats.length === 1) item.desc += ` · Uniquement en ${FORMAT_LABELS[formats[0]][1]}`;
      const triangle = source.calzone[SECTOR] === true;
      const imposed = (local.format_impose || []).length > 0;
      item.calzone_autorisee = triangle;
      item.halal_carte = halal;
      if (pizza) item.epice = source.marques.piment[SECTOR] === true;
      keys.push(formatGroup(prices));
      if (local.au_choix) keys.push('speciale-quatre');
      /* « En calzone » : seulement avec le triangle. « Pâte épaisse » : pizzas sans pâte imposée (hypothèse). */
      if (pizza && !imposed) keys.push(triangle ? 'preparation' : 'preparation-epaisse');
      else if (!pizza && triangle) keys.push('preparation-calzone');
      need(!(imposed && triangle), `triangle sur une pâte imposée : ${source.id}`);
      if (!imposed) keys.push('double-pate');
      keys.push(...EXTRAS);
      item.prix_formats = formats.map((format) => ({ nom: FORMAT_LABELS[format][1], prix: prices[format] }));
      item.prix = prices[formats[0]];
      if (local.au_choix && forbachId && forbachItems.get(forbachId).image_exemple) item.image_exemple = forbachItems.get(forbachId).image_exemple;
    } else {
      need(explicit.has(source.id), `plat sans correspondance : ${source.id}`);
      ({ productSlug, forbachId } = explicit.get(source.id));
      if ((source.par_secteur[SECTOR] || {}).nom_imprime) item.nom = sentence(local.nom_imprime);
      const unit = source.unite_imprimee ? source.unite_imprimee.replace(/^\(|\)$/g, '') : '';
      const parts = [];
      if (composition) parts.push(composition);
      if (family === 'viandes') { need(/accompagnées de pâtes fraîches et de salade/.test(rules.viandes), 'mention viandes'); parts.push('Avec pâtes fraîches et salade'); }
      if (local.mention_imprimee) parts.push(local.mention_imprimee);
      if (unit) parts.push(unit);
      if (family !== 'boissons') item.halal_carte = halal;
      if (family === 'boissons') {
        need(source.contenance, `contenance de ${source.id}`);
        item.nom = `${local.nom} ${source.contenance}`;
        parts.push(source.contenance);
        if (source.degre_alcool) parts.push(source.degre_alcool);
        if (local.choix_imprimes) {
          parts.push(local.choix_imprimes.join(', '));
          const key = `choix-${productSlug}`;
          options[key] = group('Boisson', { isRequired: true, minChoices: 1 }, local.choix_imprimes.map((name) => choice(slug(name), name, 0)));
          keys.push(key);
        }
        const volume = source.contenance.match(/^(\d+(?:,\d+)?) (cl|L)$/);
        need(volume, `contenance ${source.contenance}`);
        item.halal_carte = false;
        item.volume_ml = Math.round(parseFloat(volume[1].replace(',', '.')) * (volume[2] === 'L' ? 1000 : 10));
        if (source.degre_alcool) { const degree = source.degre_alcool.match(/^(\d+(?:,\d+)?)°$/); need(degree, `degré ${source.degre_alcool}`); item.alcool_degres = parseFloat(degree[1].replace(',', '.')); }
      }
      const names = Object.keys(prices);
      if (names.length === 1) { need(names[0] === 'unique', `prix de ${source.id}`); item.prix = prices.unique; }
      else {
        /* Pizza dessert : trois tailles imprimées en nombre de personnes. */
        const base = cents(prices[names[0]]);
        const key = `fmt-parts-${names.map((name) => cents(prices[name])).join('-')}`;
        options[key] = group('Format', { kind: 'format', isRequired: true, minChoices: 1, defaut: slug(names[0]) },
          names.map((name, index) => { need(/^\d+-\d+ personnes$/.test(name), `taille ${name}`); return choice(slug(name), name, cents(prices[name]) - base, { formatKey: name.replace(/ personnes$/, ''), isDefault: index === 0 }); }));
        keys.push(key);
        item.prix = prices[names[0]];
        item.prix_formats = names.map((name) => ({ nom: name, prix: prices[name] }));
        const fruits = composition.match(/Fruits : (.+) \(selon saison\)$/);
        need(fruits, 'fruits de la pizza dessert');
        /* « poire, banane, ananas, pomme ou fraise (selon saison) » : un fruit au choix (hypothèse sur le nombre). */
        options['fruit-pizza-dessert'] = group('Fruit au choix (selon saison)', { isRequired: true, minChoices: 1 }, fruits[1].split(/, | ou /).map((name) => choice(slug(name), cap(name), 0)));
        /* Le visuel repris de Forbach montre une pizza Nutella à la banane. */
        item.image_exemple = 'Exemple avec banane.';
        keys.push('fruit-pizza-dessert');
      }
      if (/^Au choix : /.test(local.mention_imprimee || '')) {
        const flavours = local.mention_imprimee.replace(/^Au choix : /, '').split(' / ');
        const key = `parfum-${productSlug}`;
        options[key] = group('Parfum', { isRequired: true, minChoices: 1 }, flavours.map((name) => choice(slug(name), cap(name), 0)));
        keys.push(key);
      }
      item.desc = parts.join(' · ');
      need(item.desc, `description vide pour ${source.id}`);
    }
    if (item.halal_carte) item.halal_mention = HALAL_MENTION;
    item.id = identify(productSlug);
    photo(item, productSlug, forbachId);
    if (keys.length) item.options = keys;
    item.ref_carte = source.id;
    families[family].push(item);
  }

  /* Pâtes et raviolis à composer : « PÂTES 9,80 € ou RAVIOLIS 10,80 € + 1 SAUCE + 1 FROMAGE (le 2e + 0,50 €) ». */
  const from = `dès +${euros(Math.min(...sauces.map((sauce) => sauce.priceDeltaCents)))}`;
  const compose = (base, productSlug, forbachId, nom, desc, keys) => {
    const item = { id: identify(productSlug), nom, desc, prix: base.prix, prix_min_cents: null };
    photo(item, productSlug, forbachId);
    item.options = keys;
    if (forbachItems.get(forbachId).image_exemple) item.image_exemple = forbachItems.get(forbachId).image_exemple;
    item.ref_carte = `${pasta.id}/${base.id}`;
    return item;
  };
  families.pates.push(compose(pates, 'pates-composer', 'forbach--pates-composer', 'Pâtes fraîches à composer',
    `${list(shapes)}. ${pasta.mention_imprimee} Base ${euros(cents(pates.prix))} ; une sauce maison à choisir en supplément (${from}). Un fromage inclus.`,
    ['forme-pates', 'sauce-pates', 'fromage-inclus', 'deuxieme-fromage']));
  families.raviolis.push(compose(raviolis, 'raviolis-maison', 'forbach--raviolis-maison', 'Raviolis à composer',
    `${list(raviolis.farces.map((entry) => entry.nom + (entry.supplement ? ` (+${euros(cents(entry.supplement))})` : '')))}. ${pasta.titre_imprime} ${pasta.mention_imprimee.toLocaleLowerCase('fr')} Base ${euros(cents(raviolis.prix))} ; une sauce maison à choisir en supplément (${from}). Un fromage inclus.`,
    ['farce-raviolis', 'sauce-pates', 'fromage-inclus', 'deuxieme-fromage']));

  /* Prix minimum affiché : même calcul que web/assets/js/order.js (base + choix obligatoires les moins chers). */
  for (const item of Object.values(families).flat()) {
    const groups = (item.options || []).map((key) => options[key]);
    const formatChoices = (groups.find((entry) => entry.kind === 'format') || { choix: [null] }).choix;
    item.prix_min_cents = Math.min(...formatChoices.map((format) => groups.reduce((total, entry) => {
      if (entry.kind === 'format') return total + format.priceDeltaCents;
      const amounts = entry.choix.map((option) => (option.priceDeltaByFormat ? option.priceDeltaByFormat[format && format.formatKey] : option.priceDeltaCents)).filter((amount) => amount != null).sort((a, b) => a - b);
      need(amounts.length >= entry.minChoices, `groupe obligatoire sans choix : ${item.id}`);
      return total + amounts.slice(0, entry.minChoices).reduce((sum, amount) => sum + amount, 0);
    }, cents(item.prix))));
  }
  need(explicit.size === SLUGS.length && SLUGS.every(([id]) => Object.values(families).flat().some((item) => item.ref_carte === id)), 'table des plats : entrée inutilisée');

  const count = (id) => families[id].length;
  const subtitles = {
    pizzas: `${count('pizzas')} recettes · 29 cm, 40 cm ou 40 × 60 cm`,
    flamms: `${count('flamms')} recettes · 29 cm, 40 cm ou 40 × 60 cm`,
    pates: `${shapes.length} formes, ${sauces.length} sauces maison et fromage au choix`,
    raviolis: `${raviolis.farces.length} farces, ${sauces.length} sauces maison et fromage au choix`,
    specialites: families.specialites.map((item) => item.nom).join(' et ').replace(/ et L/, ' et l'),
    viandes: `${count('viandes')} escalopes de poulet, pâtes fraîches et salade`,
    salades: `${count('salades')} recettes`,
    desserts: families.desserts.map((item) => item.nom).join(' et ').replace(/ et T/, ' et t'),
    boissons: 'Sodas, eaux, bières et vins',
  };
  const categories = FAMILY_ORDER.map((id) => {
    const model = template.categories.find((category) => category.id === id);
    const first = families[id].find((item) => item.image);
    need(model && families[id].length && first, `famille ${id}`);
    return { id, nom: model.nom, sous_titre: subtitles[id], image: first.image, image_largeur: model.image_largeur, items: families[id] };
  });
  const sector = catalogue.secteurs.find((entry) => entry.id === SECTOR);
  const menu = {
    _commentaire: 'Carte du restaurant de Freyming, générée par tools/build-freyming-catalogue.cjs à partir du relevé du dépliant Freyming (docs/carte-2026-12/catalogue.json). Ne pas modifier à la main. Le dépliant n’est pas daté : les prix restent à confirmer par le restaurant (tarifs_valides = false) ; commandes et paiements restent fermés tant qu’ils ne sont pas activés. Les blocs « secteurs » (dont les frais de livraison) et « commande » sont repris tels quels de menu.json et ne sont pas les barèmes imprimés. Les intitulés et identifiants de familles sont ceux de Forbach. Hypothèses et plats sans photo : CARTE-FREYMING.md.',
    tarifs_valides: false,
    devise: template.devise,
    commande: template.commande,
    secteurs: template.secteurs,
    options,
    categories,
    suggestions: [],
    restaurant_ids: [SECTOR],
    source_carte: {
      restaurant: 'Freyming',
      fichiers: sector.depliant.map((name) => name.replace(/ \(.*\)$/, '')),
      origine: 'Scans du dépliant Freyming publiés sur ocadre.com',
      date_lecture: catalogue.meta.date_de_construction,
      depliant_date: catalogue.meta.depliants_dates,
      releve: 'docs/carte-2026-12/catalogue.json',
      note: 'Dépliant non daté : aucun prix n’est « en vigueur » tant que le restaurant ne l’a pas confirmé.',
    },
  };
  need(menu.tarifs_valides === false && catalogue.meta.tarifs_valides === false && catalogue.meta.depliants_dates === false, 'statut des tarifs');
  return { menu, text: JSON.stringify(menu, null, 2) + '\n', report };
}

if (require.main === module) {
  const { text, report, menu } = build();
  const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : '';
  const stale = report.photos.filter(({ from, to }) => !fs.existsSync(path.join(WEB, to)) || !fs.readFileSync(path.join(WEB, to)).equals(fs.readFileSync(path.join(WEB, from))));
  /* Un fichier du dossier Freyming qui n'est le visuel d'aucun produit : signalé par --check, supprimé à l'écriture. */
  const photoDir = path.join(WEB, PHOTO_DIR);
  const expected = new Set(report.photos.map(({ to }) => path.basename(to)));
  const orphans = fs.existsSync(photoDir) ? fs.readdirSync(photoDir).filter((name) => !expected.has(name)) : [];
  if (process.argv.includes('--check')) {
    if (current !== text || stale.length || orphans.length) { console.error('menu-autres.json ou les visuels Freyming ne sont plus à jour : relancer node tools/build-freyming-catalogue.cjs'); process.exit(1); }
  } else {
    fs.writeFileSync(OUTPUT, text);
    fs.mkdirSync(path.join(WEB, PHOTO_DIR), { recursive: true });
    for (const { from, to } of report.photos) fs.copyFileSync(path.join(WEB, from), path.join(WEB, to));
    for (const name of orphans) fs.rmSync(path.join(photoDir, name));
  }
  console.log(JSON.stringify({ produits: menu.categories.reduce((total, category) => total + category.items.length, 0),
    familles: Object.fromEntries(menu.categories.map((category) => [category.id, category.items.length])),
    visuels: report.photos.length, sansPhoto: report.sansPhoto, etoileHalalNonRelayee: report.haltesHalal }, null, 1));
}

module.exports = { build, OUTPUT, PHOTO_DIR };
