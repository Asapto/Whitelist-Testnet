#!/usr/bin/env node
/* Construit web/assets/data/menu-autres.json (restaurant de Freyming, identifiant technique « merlebach »).

   Sources, et rien d'autre :
   - docs/carte-2026-12/catalogue.json : relevé vérifié du dépliant Freyming (noms, compositions, prix,
     formats, étoile halal, piment, triangle calzone, suppléments). C'est la seule source des faits imprimés.
   - docs/carte-2026-12/reponses-proprietaire.json : réponses du propriétaire (10 décembre 2026), pour ce que
     le dépliant n'imprime pas (calzone et pâte épaisse en 40x60 cm) et pour ce qu'il a décidé à la place du
     dépliant (réponses A6 à A10 : n° 29 Spéciale, marque « viande halal » commune aux deux restaurants, noms
     uniques). Lu par tools/options-communes.cjs, qui écrit les mêmes groupes d'options dans la carte de Forbach
     (tools/build-forbach-options.cjs).
     Depuis les réponses A11 à B13 du même jour : prix confirmés (B1), Sicilienne avec huile piquante et marque
     « épicé » (B9), mousse au chocolat ajoutée au prix du dépliant Forbach (B10), escalope parmigiana avec
     mozzarella (B11), « Pepperoni (saucisson) » sur la n° 1 (B13), barème de livraison par paliers (B12, B13).
   - docs/carte-2026-12/supplements-ingredients.json : ingrédients proposés en supplément (hypothèse, non imprimée).
   - docs/carte-2026-12/speciale-ingredients.json : ingrédients proposés comme inclus sur la n° 29 (hypothèse).
   - web/assets/data/menu.json (Forbach) : gabarit de structure (noms des familles, blocs « secteurs » et
     « commande », libellés des groupes des pâtes).

   Usage :
     node tools/build-freyming-catalogue.cjs           écrit le catalogue et copie les visuels repris de Forbach
     node tools/build-freyming-catalogue.cjs --check   n'écrit rien ; code de sortie 1 si le fichier diffère, si un
                                                       visuel repris n'est plus la copie de celui de Forbach, ou si
                                                       le dossier Freyming contient un fichier qui n'est le visuel
                                                       d'aucun produit

   Visuels : un plat vendu aussi à Forbach reprend le visuel de Forbach, copié à l'identique. Un plat propre à
   Freyming (table SLUGS, marque PROPRE) a son propre fichier dans le dossier Freyming, fourni par le propriétaire
   le 10 décembre 2026 (reponses-proprietaire.json, message-c2) ; l'outil ne le copie pas : il vérifie qu'il existe
   et que son contenu est celui dont l'empreinte SHA-256 est consignée dans ce fichier (visuels_recus). Avec --check,
   la même comparaison porte sur les sept fichiers publiés issus de cet envoi (code de sortie 1 sinon).

   Aucun prix, ingrédient ou fait commercial n'est écrit ici en dur : tout montant vient du catalogue ou,
   pour le 40x60 cm du calzone et de la pâte épaisse, de la réponse datée du propriétaire.
   Voir CARTE-FREYMING.md pour la liste des hypothèses. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { sharedOptions, ownerRules, readSources, alteredReceivedVisuals, formatGroup: sharedFormatGroup, minimumPriceCents, nameList, FORMAT_LABELS } = require('./options-communes.cjs');

const ROOT = path.resolve(__dirname, '..');
const TEMPLATE = path.join(ROOT, 'web/assets/data/menu.json');
const OUTPUT = path.join(ROOT, 'web/assets/data/menu-autres.json');
const WEB = path.join(ROOT, 'web');
const SECTOR = 'merlebach';
const PREFIX = 'freyming--';
const PHOTO_DIR = 'assets/img/plats/freyming';

/* Visuel propre à Freyming : le fichier <slug>.jpg est déposé dans le dossier Freyming, il n'est copié de nulle part. */
const PROPRE = Symbol('visuel propre à Freyming');
/* Plats hors pizzas : [identifiant du catalogue, slug Freyming, produit Forbach dont le visuel est repris].
   PROPRE = plat propre à Freyming, avec son propre visuel. null = plat sans visuel (aucun aujourd'hui : jusqu'au
   10 décembre 2026, c'était le cas des trois plats marqués PROPRE). Les pizzas sont appariées par numéro. */
const SLUGS = [
  ['flamm-flamm', 'flamm', 'forbach--flamm-tradition'],
  ['flamm-gratinee', 'flamm-gratinee', 'forbach--flamm-gratinee'],
  ['flamm-forestiere', 'flamm-forestiere', 'forbach--flamm-forestiere'],
  ['flamm-provencale', 'flamm-provencale', 'forbach--flamm-provencale'],
  ['flamm-raclette', 'flamm-raclette', 'forbach--flamm-raclette'],
  ['flamm-carbo', 'flamm-carbo', PROPRE],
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
  ['salade-parisienne', 'salade-parisienne', PROPRE],
  ['specialite-arancina-a-la-viande', 'arancini-viande', 'forbach--arancina-viande'],
  ['specialite-lasagnes-bolognaise', 'lasagnes-bolognaise', 'forbach--lasagnes-bolognaise'],
  ['dessert-pizza-nutella', 'pizza-dessert', 'forbach--pizza-nutella'],
  ['dessert-tiramisu', 'tiramisu', 'forbach--tiramisu'],
  /* Imprimée seulement à Forbach ; vendue aussi à Freyming par décision du propriétaire (réponse B10). */
  ['dessert-mousse-au-chocolat', 'mousse-chocolat', 'forbach--mousse-chocolat'],
  ['boisson-sodas-33-cl', 'sodas-33', 'forbach--soda-33'],
  ['boisson-maxi-sodas-1-25-l', 'maxi-sodas', 'forbach--maxi-sodas'],
  ['boisson-eaux-minerales-50-cl', 'eaux-minerales-50', 'forbach--eau-50'],
  ['boisson-kronenbourg-25-cl', 'kronenbourg', 'forbach--kronenbourg'],
  ['boisson-heineken-33-cl', 'heineken', 'forbach--heineken'],
  ['boisson-desperados-33-cl', 'desperados', 'forbach--desperados'],
  ['boisson-vin-rose-75-cl', 'vin-rose', 'forbach--vin-rose'],
  ['boisson-vin-rouge-75-cl', 'vin-rouge', 'forbach--vin-rouge'],
  ['boisson-lambrusco-75-cl', 'lambrusco', PROPRE],
];
/* Familles du site (identifiants de Forbach) pour chaque catégorie du catalogue. */
const FAMILIES = { pizza: 'pizzas', flamm: 'flamms', specialite: 'specialites', viande: 'viandes', salade: 'salades', dessert: 'desserts', boisson: 'boissons' };
const FAMILY_ORDER = ['pizzas', 'flamms', 'pates', 'raviolis', 'specialites', 'viandes', 'salades', 'desserts', 'boissons'];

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

/* template : carte de Forbach servant de gabarit (par défaut, menu.json tel qu'il est sur le disque). */
function build({ sources = readSources(), template = JSON.parse(fs.readFileSync(TEMPLATE, 'utf8')) } = {}) {
  const catalogue = sources.catalogue;
  const rules = catalogue.regles;
  const forbachItems = new Map(template.categories.flatMap((category) => category.items.map((item) => [item.id, item])));
  const forbachIds = new Set(forbachItems.keys());
  const options = {};
  const report = { sansPhoto: [], photos: [], visuelsPropres: [], haltesHalal: [], halalRepris: [], renommes: [], ajoutes: [], compositions: [] };

  /* ---------- groupes d'options ---------- */
  const group = (label, extra, choix) => ({ label, kind: 'standard', isRequired: false, minChoices: 0, maxChoices: 1, defaut: null, ...extra, choix });
  const choice = (id, nom, priceDeltaCents, extra = {}) => ({ id, nom, priceDeltaCents, ...extra, isDefault: extra.isDefault === true });

  /* Préparation (calzone, pâte épaisse), double pâte fromage et suppléments d'ingrédients : groupes communs aux deux
     restaurants, écrits par tools/options-communes.cjs (dépliant Freyming + réponses du propriétaire). */
  const shared = sharedOptions(sources);
  Object.assign(options, shared.options);
  const preparation = rules.calzone[SECTOR];

  /* Décisions du propriétaire communes aux deux restaurants (réponses A6 à A10, 10 décembre 2026).
     n° 29 Spéciale : le dépliant imprime « 4 ingrédients au choix » ; le propriétaire a répondu « base sauce tomate
     ou crème + fromage », jusqu'à 3 ingrédients au choix, supplément au-delà. Mêmes groupes qu'à Forbach. */
  const owner = ownerRules(sources);
  Object.assign(options, owner.special.options);

  const formatGroup = (prices) => sharedFormatGroup(options, prices);

  /* ---------- pâtes fraîches ---------- */
  const pasta = catalogue.pates_fraiches;
  const sauceTemplate = template.options['sauce-pates'];
  const sauces = pasta.sauces.filter((sauce) => sauce.disponible[SECTOR]).map((sauce, index) => {
    const local = sauce.par_secteur[SECTOR] || {};
    const notes = [];
    /* b24, b25 : composition commune aux deux restaurants quand le propriétaire en a donné une (Rustico). */
    const detail = owner.pasta.sauceDetail(sauce) || local.detail_imprime || sauce.detail_imprime;
    if (detail) notes.push(cap(detail));
    if (sauce.piment) notes.push('Épicé') /* le piment imprimé à côté de la sauce sur le dépliant ; même mot que l’étiquette des plats */;
    if (owner.halal.ofSauce(sauce)) notes.push(owner.halal.label);
    return choice(sauce.id.replace(/^sauce-/, ''), owner.pasta.sauceName(sauce) || local.nom_imprime || sauce.nom, cents(sauce.supplement), { ...(notes.length ? { description: notes.join(' · ') } : {}), isDefault: index === 0 });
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
  /* Identifiant d'un choix : le nom imprimé à Freyming. Nom affiché : celui du propriétaire s'il en a donné un (b22). */
  const printedShapes = ((pates.par_secteur || {})[SECTOR] || {}).formes || pates.formes;
  const defaultShape = printedShapes.find((name) => slug(name).startsWith(template.options['forme-pates'].defaut)) || printedShapes[0];
  const shapes = printedShapes.map((name) => owner.pasta.shape(name));
  options['forme-pates'] = group(template.options['forme-pates'].label, { isRequired: true, minChoices: 1, defaut: slug(defaultShape) },
    printedShapes.map((name, index) => choice(slug(name), shapes[index], 0, { isDefault: name === defaultShape })));
  options['farce-raviolis'] = group(template.options['farce-raviolis'].label, { isRequired: true, minChoices: 1, defaut: slug(raviolis.farces[0].nom) },
    raviolis.farces.map((entry, index) => choice(slug(entry.nom), entry.nom, cents(entry.supplement), { isDefault: index === 0 })));

  /* ---------- produits ---------- */
  const families = Object.fromEntries(FAMILY_ORDER.map((id) => [id, []]));
  const usedSlugs = new Set();
  const usedSources = new Set();
  const photo = (item, productSlug, forbachId) => {
    if (!forbachId) { report.sansPhoto.push(`${item.nom} (${PREFIX}${productSlug})`); return; }
    if (forbachId === PROPRE) {
      item.image = `${PHOTO_DIR}/${productSlug}.jpg`;
      item.image_alt = `${item.nom} — visuel d’illustration`;
      need(fs.existsSync(path.join(WEB, item.image)), `visuel propre à Freyming introuvable : ${item.image}`);
      report.visuelsPropres.push(item.image);
      return;
    }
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
  /* Légende imprimée : « Nos plats disponibles avec ✱ Viande Halal △ Calzone », sans organisme de certification.
     Depuis la réponse A7 du propriétaire (« halal forbach et freyming »), la marque est commune aux deux restaurants
     et porte le même libellé court dans les deux cartes (reponses-proprietaire.json, décision halal). */
  need(/disponibles avec ✱ Viande Halal/.test(preparation.regle_imprimee), 'légende de l’étoile halal');
  const HALAL_MENTION = owner.halal.label;
  const explicit = new Map(SLUGS.map(([id, productSlug, forbachId]) => [id, { productSlug, forbachId }]));
  const BASES = [[/^sauce tomate\|fromage \(base\)$/, 'sauce tomate et fromage'], [/^base poivrée$/, 'poivrée'], [/^crème \(moitié\)\|sauce tomate \(moitié\)\|fromage \(base\)$/, 'moitié crème, moitié sauce tomate'], [/^crème fraîche$/, 'crème fraîche'], [/^carbonara$/, 'carbonara']];

  for (const source of catalogue.produits) {
    /* Produit non imprimé à Freyming mais vendu ici par décision du propriétaire (mousse au chocolat, réponse B10) :
       le relevé continue de dire qu'il n'est pas imprimé ; son prix est celui du dépliant désigné par la réponse. */
    const added = !source.disponible[SECTOR] ? owner.desserts.added.get(source.id) : null;
    if (!source.disponible[SECTOR] && !added) continue;
    const local = { ...source, ...(source.par_secteur[SECTOR] || {}) };
    const prices = added ? added.prices : source.prix_par_secteur[SECTOR];
    need(prices && Object.keys(prices).length, `prix absent pour ${source.id}`);
    if (added) report.ajoutes.push({ ref: source.id, prix_repris_de: added.from });
    const family = FAMILIES[source.categorie];
    need(family, `catégorie ${source.categorie}`);
    /* Composition imprimée, complétée par les réponses du propriétaire (B9 huile piquante, B11 mozzarella, B13 saucisson). */
    const printedComposition = (local.composition_imprimee || '').trim();
    const composition = printedComposition ? owner.composition(source.id, printedComposition) : printedComposition;
    if (composition !== printedComposition) report.compositions.push({ ref: source.id, imprime: printedComposition, affiche: composition });
    const halalPrinted = source.marques.halal_etoile_verte[SECTOR] === true;
    /* Étoile imprimée mais contredite par la composition (catalogue : halal_incoherent_avec_composition) :
       l'étoile n'est pas relayée tant que le restaurant n'a pas confirmé. Étoile imprimée seulement sur le
       dépliant de l'autre restaurant pour un produit vendu dans les deux : reprise ici (réponse A7). */
    const halal = owner.halal.of(source);
    need(halal || !halalPrinted || owner.halal.exceptions.includes(source.id), `étoile imprimée perdue : ${source.id}`);
    if (halalPrinted && !halal) report.haltesHalal.push(source.id);
    if (halal && !halalPrinted) report.halalRepris.push(source.id);
    const item = { id: null, nom: local.nom, desc: '', prix: null, prix_min_cents: null };
    let productSlug, forbachId = null, keys = [];

    if (family === 'pizzas' || family === 'flamms') {
      const pizza = family === 'pizzas';
      need(pizza === Number.isInteger(source.numero), `numéro de ${source.id}`);
      if (pizza) {
        productSlug = slug(local.nom);
        const match = [...forbachItems.values()].find((entry) => entry.numero === source.numero);
        if (source.disponible.forbach) { need(match, `pizza Forbach n° ${source.numero}`); forbachId = match.id; }
        /* n° 27 Sucuk (réponse B5) : imprimée seulement à Freyming, vendue aussi à Forbach, qui en porte le visuel
           (fourni par le propriétaire, message-c2). Repris comme les autres ; celui de la Carbo ne l'est jamais. */
        else if (source.id === owner.number27.product.id && match && match.id === owner.number27.forbachId && match.image) forbachId = match.id;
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
      if (pizza) item.epice = source.marques.piment[SECTOR] === true || owner.spicy.has(source.id);
      keys.push(formatGroup(prices));
      if (local.au_choix) {
        /* La mention imprimée « 4 ingrédients au choix » est remplacée par la règle donnée par le propriétaire. */
        need(pizza && source.numero === owner.special.numero && item.desc.endsWith(composition), 'pizza au choix inattendue');
        item.base = owner.special.base;
        item.desc = owner.special.desc;
        keys.push(...owner.special.keys);
      }
      /* « En calzone » : seulement avec le triangle. « Pâte épaisse » : pizzas sans pâte imposée (hypothèse). */
      keys.push(...shared.keysFor({ pizza, triangle, imposed }));
      item.prix_formats = formats.map((format) => ({ nom: FORMAT_LABELS[format][1], prix: prices[format] }));
      item.prix = prices[formats[0]];
      /* Même photo qu'à Forbach, même légende, écrite depuis la décision du propriétaire (et non recopiée de menu.json). */
      if (local.au_choix && forbachId && forbachItems.get(forbachId).image_exemple) item.image_exemple = owner.special.example;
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
        /* « Pizza dessert » du dépliant (nommée « Pizza Nutella » par le propriétaire) : trois tailles imprimées en nombre de personnes. */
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
        /* Le visuel repris de Forbach (pizza carrée, fournie par le propriétaire, message-c2) montre de la banane. */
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
    /* Nom unique décidé par le propriétaire (réponse A10) : il remplace le nom imprimé, rien d'autre ne change. */
    if (owner.names.has(source.id) && item.nom !== owner.names.get(source.id)) { report.renommes.push({ ref: source.id, avant: item.nom, apres: owner.names.get(source.id) }); item.nom = owner.names.get(source.id); }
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
    if (forbachItems.get(forbachId).image_exemple) item.image_exemple = owner.pasta.example(forbachItems.get(forbachId).image_exemple);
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
  for (const item of Object.values(families).flat()) item.prix_min_cents = minimumPriceCents(item, options);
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
    desserts: nameList(families.desserts.map((item) => item.nom)),
    boissons: 'Sodas, eaux, bières et vins',
  };
  const categories = FAMILY_ORDER.map((id) => {
    const model = template.categories.find((category) => category.id === id);
    const first = families[id].find((item) => item.image);
    need(model && families[id].length && first, `famille ${id}`);
    return { id, nom: model.nom, sous_titre: subtitles[id], image: first.image, image_largeur: model.image_largeur, items: families[id] };
  });
  const sector = catalogue.secteurs.find((entry) => entry.id === SECTOR);
  /* Blocs « secteurs » : ceux de menu.json, avec le barème de livraison donné par le propriétaire (réponses B12, B13). */
  owner.checkSectors(template.secteurs);
  const sectors = template.secteurs.map((entry) => ({ ...structuredClone(entry), livraison: owner.delivery.block() }));
  const addedNames = Object.values(families).flat().filter((item) => owner.desserts.added.has(item.ref_carte)).map((item) => item.nom);
  need(addedNames.length === owner.desserts.added.size, 'produit ajouté par le propriétaire introuvable');
  const menu = {
    _commentaire: `Carte du restaurant de Freyming, générée par tools/build-freyming-catalogue.cjs à partir du relevé du dépliant Freyming (docs/carte-2026-12/catalogue.json). Ne pas modifier à la main. Le calzone et la pâte épaisse en 40x60 cm (+ 2 €) ne sont pas imprimés : ils viennent de la réponse du propriétaire du 10 décembre 2026 (docs/carte-2026-12/reponses-proprietaire.json). Par décision du propriétaire du même jour (réponses A6, A7 et A10), la pizza n° 29 Spéciale (base sauce tomate ou crème, fromage, jusqu’à 3 ingrédients inclus, supplément au-delà), la marque « Viande halal » et trois noms (Pizza Nutella, Arancini, Poulet mariné) sont les mêmes qu’à Forbach et ne suivent plus le dépliant sur ces points. Réponses A11 à B13 du même jour : les prix du dépliant Freyming sont confirmés par le propriétaire (B1) ; la Sicilienne est avec huile piquante (B9) ; la mousse au chocolat est ajoutée au prix du dépliant Forbach, à confirmer (B10) ; l’escalope parmigiana mentionne la mozzarella (B11) ; le pepperoni de la n° 1 est du saucisson (B13) ; les frais de livraison suivent le barème par paliers donné par le propriétaire, ${owner.delivery.minimumPhrase} (B12, B13). tarifs_valides reste false : commandes et paiements restent fermés sur ce site tant qu’ils ne sont pas activés ; la commande en ligne existante est celle d’ocadre.com (A12, secteurs[].espace_client). Le bloc « commande » est repris tel quel de menu.json. Les intitulés et identifiants de familles sont ceux de Forbach. Visuels : ceux de Forbach pour les plats communs, copiés à l’identique ; visuels propres à Freyming pour la flamm Carbo, la salade Parisienne et le Lambrusco, fournis par le propriétaire le 10 décembre 2026 (message-c2). Hypothèses : CARTE-FREYMING.md.`,
    tarifs_valides: false,
    frais_livraison_valides: owner.delivery.confirmed,
    mention_prix: owner.notices[SECTOR] + addedNames.map((name) => ` ${name} : prix de la carte de Forbach, à confirmer.`).join(''),
    devise: template.devise,
    commande: template.commande,
    secteurs: sectors,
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
      note: `Dépliant non daté. Ses prix ont été confirmés par le propriétaire le ${owner.frenchDate} (réponse B1, docs/carte-2026-12/reponses-proprietaire.json).`,
      prix_confirmes_le: owner.prices.date,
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
  const expected = new Set([...report.photos.map(({ to }) => to), ...report.visuelsPropres].map((to) => path.basename(to)));
  const orphans = fs.existsSync(photoDir) ? fs.readdirSync(photoDir).filter((name) => !expected.has(name)) : [];
  /* b21 : la phrase de paiement de la page Livraison est celle du fichier de réponses (comparée, ou écrite). */
  const payment = ownerRules().payment;
  /* Visuels envoyés par le propriétaire (message-c2) : contenu comparé à l'empreinte consignée dans le fichier de réponses. */
  const altered = () => alteredReceivedVisuals(readSources().answers, WEB);
  if (process.argv.includes('--check')) {
    if (current !== text || stale.length || orphans.length || altered().length || !payment.page()) { console.error('menu-autres.json, les visuels Freyming ou la phrase de paiement de livraison.html ne sont plus à jour : relancer node tools/build-freyming-catalogue.cjs'); process.exit(1); }
  } else {
    fs.writeFileSync(OUTPUT, text);
    payment.page({ write: true });
    fs.mkdirSync(path.join(WEB, PHOTO_DIR), { recursive: true });
    for (const { from, to } of report.photos) fs.copyFileSync(path.join(WEB, from), path.join(WEB, to));
    for (const name of orphans) fs.rmSync(path.join(photoDir, name));
    need(!altered().length, `visuel fourni par le propriétaire modifié ou absent (empreinte de reponses-proprietaire.json) : ${altered().join(', ')}`);
  }
  console.log(JSON.stringify({ produits: menu.categories.reduce((total, category) => total + category.items.length, 0),
    familles: Object.fromEntries(menu.categories.map((category) => [category.id, category.items.length])),
    visuels: report.photos.length + report.visuelsPropres.length, visuelsPropres: report.visuelsPropres, sansPhoto: report.sansPhoto, etoileHalalNonRelayee: report.haltesHalal,
    halalReprisDeForbach: report.halalRepris, renommes: report.renommes, ajoutes: report.ajoutes, compositions: report.compositions }, null, 1));
}

module.exports = { build, OUTPUT, PHOTO_DIR, SLUGS, PROPRE };
