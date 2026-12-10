/* Groupes d'options communs aux deux restaurants (pizzas et flamms) : préparation (calzone, pâte épaisse),
   double pâte fromage, suppléments d'ingrédients. Le propriétaire a répondu le 10 décembre 2026 : « Montant
   identique pour les 2 restos, par taille » et « ce que Betting propose, Forbach le propose aussi ».

   Sources, et rien d'autre (aucun montant n'est écrit ici en dur) :
   - docs/carte-2026-12/catalogue.json : ce que le dépliant Freyming imprime (montants par format, triangles) ;
   - docs/carte-2026-12/reponses-proprietaire.json : ce que le propriétaire a répondu (calzone et pâte épaisse en
     40x60 cm, double pâte par taille, Forbach aligné sur les options de Freyming) ;
   - docs/carte-2026-12/supplements-ingredients.json : liste des ingrédients proposés en supplément (hypothèse) ;
   - docs/carte-2026-12/speciale-ingredients.json : ingrédients proposés comme « inclus » sur la n° 29 (hypothèse).

   Depuis les réponses A6 à A10 du 10 décembre 2026, ownerRules() donne aussi aux deux outils ce que le propriétaire
   a décidé pour les deux restaurants : groupes de la pizza n° 29 Spéciale (base tomate ou crème, jusqu'à 3
   ingrédients inclus), marque « viande halal » commune, noms uniques, délai minimum de commande.

   Depuis les réponses A11 à B13 du même jour, ownerRules() donne en plus : la grille de prix confirmée (Freyming) et
   sa portée à Forbach (plats communs), le n° 27 Sucuk dans les deux restaurants, les ingrédients à ajouter à une
   composition (Sicilienne, escalope parmigiana), la précision « Pepperoni (saucisson) », les desserts communs, le
   barème de livraison par paliers et la mention affichée sous les prix. Les montants viennent toujours du relevé
   ou du fichier de réponses.

   Réponse b20 du même jour : la Pizza Nutella est en trois tailles dans les deux restaurants ; ownerRules() dit quel
   produit de Forbach prend les tailles imprimées à Freyming (prices.adopted).

   Réponses b21 à b26 du même jour : ownerRules().pasta donne le nom unique d'une forme (« Penne Rigate ») et d'une
   sauce (« Poulet mariné crème champignons »), la composition commune de la sauce Rustico (« pignons de pin ») et
   vérifie le prix des pâtes (9,80 € + la sauce) ; ownerRules().payment porte la phrase de la page Livraison,
   que les deux outils comparent (--check) ou écrivent dans web/livraison.html (payment.page).

   Utilisé par tools/build-freyming-catalogue.cjs (menu-autres.json) et tools/build-forbach-options.cjs (menu.json). */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const CATALOGUE = path.join(ROOT, 'docs/carte-2026-12/catalogue.json');
const ANSWERS = path.join(ROOT, 'docs/carte-2026-12/reponses-proprietaire.json');
const INGREDIENTS = path.join(ROOT, 'docs/carte-2026-12/supplements-ingredients.json');
const SPECIALE = path.join(ROOT, 'docs/carte-2026-12/speciale-ingredients.json');
const DELIVERY_PAGE = path.join(ROOT, 'web/livraison.html');
/* Restaurant dont le dépliant imprime ces options ; l'autre les reprend (réponse du propriétaire). */
const REFERENCE = 'merlebach';
const FORMATS = ['29', '40', '40x60'];
const PREPARATION_KEYS = ['preparation', 'preparation-calzone', 'preparation-epaisse'];

const need = (condition, message) => { if (!condition) throw new Error(`Options communes : ${message}`); };
const cents = (euros) => {
  const value = Math.round(euros * 100);
  if (typeof euros !== 'number' || !Number.isFinite(euros) || Math.abs(euros * 100 - value) > 1e-6 || value < 0) throw new Error(`Montant invalide : ${euros}`);
  return value;
};
const mapByFormat = (prices) => Object.fromEntries(Object.entries(prices).map(([key, value]) => [key, cents(value)]));
const group = (label, extra, choix) => ({ label, kind: 'standard', isRequired: false, minChoices: 0, maxChoices: 1, defaut: null, ...extra, choix });
const choice = (id, nom, priceDeltaCents, extra = {}) => ({ id, nom, priceDeltaCents, ...extra, isDefault: extra.isDefault === true });
/* unavailable : formats sans montant (ni imprimé, ni donné par le propriétaire). Ils sont déclarés (unavailableFormats)
   pour que l'import serveur distingue « non proposé » d'une clé oubliée. Plus aucun groupe commun n'en a depuis le
   10 décembre 2026 ; le mécanisme reste pour un futur format sans prix. */
const byFormat = (id, nom, prices, unavailable = []) => { const map = mapByFormat(prices); return choice(id, nom, Object.values(map)[0], { priceDeltaByFormat: map, ...(unavailable.length ? { unavailableFormats: unavailable } : {}) }); };
const sameMap = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

/* Visuels envoyés par le propriétaire (décision « photos », visuels_recus) : l'empreinte SHA-256 de chaque fichier
   publié est consignée dans le fichier de réponses. Renvoie les fichiers publiés (chemins relatifs à web/) qui manquent
   ou dont le contenu n'est plus celui consigné. « prefix » limite le contrôle aux produits d'un restaurant. */
function alteredReceivedVisuals(answers, webDir, prefix = '') {
  const received = answers.decisions.photos.visuels_recus;
  const hashes = received.empreintes_sha256 || {};
  const files = Object.keys(received.fichiers);
  need(files.length > 0 && files.every((file) => /^[0-9a-f]{64}$/.test(hashes[file])) && Object.keys(hashes).length === files.length, 'empreintes des visuels reçus absentes du fichier de réponses');
  return files.flatMap((file) => received.fichiers[file].filter((id) => id.startsWith(prefix)).map((id) => [`assets/img/plats/${id.replace('--', '/')}.jpg`, hashes[file]]))
    .filter(([image, hash]) => { const full = path.join(webDir, image); return !fs.existsSync(full) || crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex') !== hash; })
    .map(([image]) => image);
}
function readSources() {
  const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  return { catalogue: read(CATALOGUE), answers: read(ANSWERS), ingredients: read(INGREDIENTS), speciale: read(SPECIALE) };
}
/* Groupe « Format » des pizzas et flamms, nommé d'après ses prix (fmt-950-1900-2700). Écrit de la même façon dans les
   deux cartes ; créé dans « options » s'il n'y est pas encore. Renvoie la clé du groupe. */
const FORMAT_LABELS = { '29': ['29 cm', '29 cm'], '40': ['40 cm', '40 cm'], '40x60': ['40 × 60 cm', '40x60 cm'] };
function formatGroup(options, prices) {
  const keys = Object.keys(prices);
  need(keys.length && keys.every((format) => FORMAT_LABELS[format]) && keys[0] === FORMATS[0], `formats ${keys.join()}`);
  const key = 'fmt-' + FORMATS.map((format) => (format in prices ? cents(prices[format]) : 'x')).join('-');
  if (!options[key]) {
    const base = cents(prices[keys[0]]);
    options[key] = group('Format', { kind: 'format', isRequired: true, minChoices: 1, defaut: keys[0] },
      keys.map((format, index) => choice(format, FORMAT_LABELS[format][0], cents(prices[format]) - base, { formatKey: format, isDefault: index === 0 })));
  }
  return key;
}
/* Prix minimum affiché : même calcul que web/assets/js/order.js (base + choix obligatoires les moins chers). */
function minimumPriceCents(item, options) {
  const groups = (item.options || []).map((key) => options[key]);
  const formatChoices = (groups.find((entry) => entry.kind === 'format') || { choix: [null] }).choix;
  return Math.min(...formatChoices.map((format) => groups.reduce((total, entry) => {
    if (entry.kind === 'format') return total + format.priceDeltaCents;
    const amounts = entry.choix.map((option) => (option.priceDeltaByFormat ? option.priceDeltaByFormat[format && format.formatKey] : option.priceDeltaCents)).filter((amount) => amount != null).sort((a, b) => a - b);
    need(amounts.length >= entry.minChoices, `groupe obligatoire sans choix : ${item.id}`);
    return total + amounts.slice(0, entry.minChoices).reduce((sum, amount) => sum + amount, 0);
  }, cents(item.prix))));
}
/* « Pizza Nutella, tiramisu et mousse au chocolat » : le premier nom tel quel, les suivants sans majuscule initiale. */
const nameList = (names) => { const list = names.map((name, index) => (index ? name.charAt(0).toLocaleLowerCase('fr') + name.slice(1) : name)); return list.length > 1 ? `${list.slice(0, -1).join(', ')} et ${list.at(-1)}` : list.join(''); };
/* Ajoute un ingrédient à la fin d'une composition s'il n'y est pas déjà (réponses B9 et B11). */
const withIngredient = (composition, ingredient) => (composition.toLocaleLowerCase('fr').split(/,\s*/).includes(ingredient.toLocaleLowerCase('fr')) ? composition : `${composition}, ${ingredient}`);
/* Précise un mot imprimé : « Pepperoni » -> « Pepperoni (saucisson) » (réponse B13). Idempotent. */
const withPrecision = (text, word, precision) => {
  const pattern = new RegExp(`(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?! \\()`, 'i');
  need(new RegExp(word, 'i').test(text), `mot « ${word} » absent de « ${text} »`);
  return text.includes(`(${precision})`) ? text : text.replace(pattern, `$1 (${precision})`);
};
const euroText = (value) => { const amount = cents(value); return (amount % 100 ? (amount / 100).toFixed(2).replace('.', ',') : String(amount / 100)) + ' €'; };
/* Barème de livraison en clair, depuis les paliers : même phrase sur le site (order.js, livraison.html) et dans les documents. */
function deliverySentence(tiers) {
  return tiers.map((tier, index) => {
    const next = tiers[index + 1];
    const range = !index ? `pour moins de ${euroText(next.des)} de commande` : next ? `de ${euroText(tier.des)} à moins de ${euroText(next.des)}` : `à partir de ${euroText(tier.des)} de commande`;
    return tier.frais ? `${euroText(tier.frais)} ${range}` : `offerte ${range}`;
  }).join(' ; ');
}
const slug = (value) => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[œŒ]/g, 'oe').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const RESTAURANTS = ['forbach', REFERENCE];

/* Renvoie { options, keys, keysFor } : les sept groupes, leurs clés, et la liste des clés d'un produit. */
function sharedOptions({ catalogue, answers, ingredients } = readSources()) {
  const rules = catalogue.regles;
  const decisions = answers.decisions;
  need(/^\d{4}-\d{2}-\d{2}$/.test(answers.date) && Array.isArray(answers.messages) && answers.messages.length, 'réponses du propriétaire non datées ou sans citation');
  const quoted = new Set(answers.messages.map((message) => message.id));
  for (const [name, decision] of Object.entries(decisions)) need(decision.sources.length && decision.sources.every((id) => quoted.has(id)), `décision ${name} sans citation`);
  const both = (decision) => ['forbach', REFERENCE].every((id) => decision.restaurants.includes(id));
  const options = {};

  /* « SUPPLÉMENT PÂTE ÉPAISSE / CALZONE » : 29 et 40 cm imprimés à Freyming ; le 40x60 cm, non imprimé, vient de la
     réponse du propriétaire. Le relevé du dépliant n'est pas modifié : il ne doit toujours rien dire du 40x60. */
  const printed = rules.calzone[REFERENCE];
  need(/PÂTE ÉPAISSE \/ CALZONE/.test(printed.libelle_supplement) && Object.keys(printed.supplement).join() === '29,40', 'supplément pâte épaisse / calzone imprimé inattendu');
  const answered = decisions.calzone_et_pate_epaisse;
  need(both(answered) && Object.keys(answered.supplement_hors_depliant).every((format) => FORMATS.includes(format) && !(format in printed.supplement)), 'réponse sur le calzone : formats inattendus');
  const supplement = { ...printed.supplement, ...answered.supplement_hors_depliant };
  const missing = FORMATS.filter((format) => !(format in supplement));
  const calzone = byFormat('calzone', 'En calzone', supplement, missing);
  const epaisse = byFormat('epaisse', 'Pâte épaisse', supplement, missing);
  options['preparation'] = group('Préparation', {}, [calzone, epaisse]);
  options['preparation-calzone'] = group('Préparation', {}, [calzone]);
  options['preparation-epaisse'] = group('Préparation', {}, [epaisse]);

  /* Double pâte fromage : montant par taille, identique dans les deux restaurants (réponse du propriétaire),
     et identique à ce que le dépliant Freyming imprime : les deux sources doivent concorder. */
  const doublePate = decisions.double_pate_fromage;
  need(both(doublePate) && sameMap(doublePate.prix, rules.double_pate_fromage[REFERENCE].prix) && Object.keys(doublePate.prix).join() === FORMATS.join(), 'double pâte : la réponse du propriétaire et le dépliant Freyming diffèrent');
  options['double-pate'] = group('Double pâte fromage', {}, [byFormat('double', 'Double pâte fromage', doublePate.prix)]);

  /* Suppléments d'ingrédients : les trois lignes de tarif imprimées à Freyming ; liste d'ingrédients = hypothèse. */
  const tiers = rules.supplements_ingredients[REFERENCE];
  need(tiers.length === ingredients.groupes.length, 'lignes de supplément');
  const seen = new Set();
  const extras = ingredients.groupes.map((entry) => {
    const tier = tiers.filter((line) => line.libelle_imprime === entry.libelle_imprime);
    need(tier.length === 1 && Object.keys(tier[0].prix).join() === FORMATS.join(), `ligne de supplément ${entry.libelle_imprime}`);
    for (const ingredient of entry.ingredients) { need(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(ingredient.id) && ingredient.nom && !seen.has(ingredient.id), `ingrédient ${ingredient.id}`); seen.add(ingredient.id); }
    options[entry.cle] = group(entry.label, { maxChoices: entry.ingredients.length }, entry.ingredients.map((ingredient) => byFormat(ingredient.id, ingredient.nom, tier[0].prix)));
    return entry.cle;
  });

  const keys = Object.keys(options);
  need(sameMap(Object.fromEntries(keys.map((key) => [key, 1])), Object.fromEntries(decisions.options_forbach.groupes.map((key) => [key, 1]))) && decisions.options_forbach.reprend_les_options_de === REFERENCE, 'groupes alignés à Forbach');
  /* « En calzone » : seulement avec le triangle du dépliant Freyming. « Pâte épaisse » : pizzas sans pâte imposée,
     aucune flamm (hypothèse, le propriétaire n'a pas dit sur quels produits). Double pâte : sauf pâte imposée. */
  const keysFor = ({ pizza, triangle, imposed }) => {
    need(!(imposed && triangle), 'triangle sur une pâte imposée');
    const list = [];
    if (pizza && !imposed) list.push(triangle ? 'preparation' : 'preparation-epaisse');
    else if (!pizza && triangle) list.push('preparation-calzone');
    if (!imposed) list.push('double-pate');
    list.push(...extras);
    return list;
  };
  return { options, keys, keysFor };
}

/* Décisions du propriétaire valables pour les deux restaurants (réponses A6 à A10, 10 décembre 2026).
   Renvoie :
   - special : { numero, keys, options, desc, base, example } pour la pizza n° 29 Spéciale ;
   - halal : { label, of(produit du relevé), ofSauce(sauce du relevé), exceptions } ;
   - names : Map identifiant du relevé -> nom unique ;
   - delaiMinimumMin : délai minimum confirmé, à comparer à commande.delai_preparation_min. */
function ownerRules({ catalogue, answers, speciale } = readSources()) {
  const decisions = answers.decisions;
  const quoted = new Set(answers.messages.map((message) => message.id));
  const cited = (decision, name) => { need(decision && Array.isArray(decision.sources) && decision.sources.length && decision.sources.every((id) => quoted.has(id)) && decision.lecture, `décision ${name} sans citation ou sans lecture`); return decision; };
  const both = (decision) => RESTAURANTS.every((id) => decision.restaurants.includes(id));

  /* A6 — n° 29 Spéciale : « base sauce tomate ou crème + fromage et le reste […] au choix jusqu'à 3 et si plus c'est
     supplément ». Une base obligatoire sans supplément, puis 0 à 3 ingrédients inclus ; le 4e passe par les groupes de
     suppléments ordinaires (tools/options-communes.cjs, keysFor). Aucun montant ici : tout est inclus dans le prix. */
  const rule = cited(decisions.pizza_speciale, 'pizza_speciale');
  const printed = catalogue.produits.filter((product) => product.categorie === 'pizza' && product.numero === rule.numero);
  need(both(rule) && printed.length === 1 && printed[0].au_choix === true && RESTAURANTS.every((id) => printed[0].disponible[id]), 'pizza Spéciale du relevé');
  need(printed[0].composition_imprimee === rule.remplace, 'mention imprimée de la Spéciale');
  const [baseKey, includedKey] = rule.groupes;
  const { minimum, maximum } = rule.ingredients_inclus;
  need(rule.groupes.length === 2 && rule.bases.length >= 2 && rule.fromage_inclus === true && rule.au_dela === 'supplement'
    && Number.isInteger(minimum) && Number.isInteger(maximum) && minimum === 0 && maximum >= 1 && maximum < speciale.ingredients.length, 'règle de la Spéciale');
  /* Base proposée d'abord : celle que les dépliants impriment (« Base sauce tomate et fromage »). */
  const printedBase = rule.bases.filter((name) => slug(name) === slug(printed[0].base[0]));
  need(printedBase.length === 1 && /fromage/.test(printed[0].base[1] || ''), 'base imprimée de la Spéciale');
  const bases = [...printedBase, ...rule.bases.filter((name) => name !== printedBase[0])];
  need(new Set(speciale.ingredients.map(slug)).size === speciale.ingredients.length && speciale.ingredients.every((name) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug(name))), 'ingrédients de la Spéciale');
  const lower = (name) => name.toLocaleLowerCase('fr');
  /* Légende de la photo : elle montre plus d'ingrédients que le nombre inclus (vérifié sur l'image, voir la note de
     la décision) ; la carte doit le dire au lieu de laisser croire qu'ils sont tous compris. Le serveur, le site et
     l'application refusent un supplément payant tant qu'une place d'ingrédient inclus reste libre : la règle est
     déduite des groupes (un groupe gratuit plafonné), rien n'est à écrire dans les catalogues. */
  const shown = (rule.photo || {}).ingredients_visibles;
  need(rule.inclus_avant_supplement === true && Array.isArray(shown) && shown.length > maximum && shown.every((name) => name && name === lower(name)), 'photo de la Spéciale');
  const extra = shown.length - maximum;
  const special = {
    numero: rule.numero,
    keys: [baseKey, includedKey],
    options: {
      [baseKey]: group('Base', { isRequired: true, minChoices: 1, defaut: slug(bases[0]) }, bases.map((name, index) => choice(slug(name), name, 0, { isDefault: index === 0 }))),
      [includedKey]: group(`Jusqu’à ${maximum} ingrédients inclus`, { minChoices: minimum, maxChoices: maximum }, speciale.ingredients.map((name) => choice(slug(name), name, 0))),
    },
    base: `${bases.map(lower).join(' ou ')}, et fromage`,
    desc: `Base ${bases.map(lower).join(' ou ')}, fromage. Jusqu’à ${maximum} ingrédients au choix inclus ; au-delà, en supplément`,
    example: `Photo d’illustration : ${shown.slice(0, -1).join(', ')} et ${shown.at(-1)}, soit ${maximum} ingrédients inclus et ${extra} en supplément.`,
  };

  /* A7 — « halal forbach et freyming » : même marque dans les deux restaurants. Produit vendu dans les deux : étoile
     si l'un des deux dépliants l'imprime. Produit vendu dans un seul : la marque de son dépliant. Exception gardée :
     étoile contredite par la composition (salade O'Cadre, jambon de Parme), affichée nulle part. */
  const mark = cited(decisions.halal, 'halal');
  const incoherent = catalogue.produits.filter((product) => product.halal_incoherent_avec_composition === true).map((product) => product.id);
  need(both(mark) && mark.libelle && !/certifi/i.test(mark.libelle) && JSON.stringify(incoherent) === JSON.stringify(mark.exceptions), 'décision halal');
  const union = (available, stars) => RESTAURANTS.some((id) => available[id] === true && stars[id] === true);
  const halal = {
    label: mark.libelle,
    exceptions: mark.exceptions,
    of: (product) => !mark.exceptions.includes(product.id) && union(product.disponible, product.marques.halal_etoile_verte),
    ofSauce: (sauce) => union(sauce.disponible, sauce.halal_etoile_verte),
  };

  /* A10 — un seul nom par produit dans les deux restaurants. Clés : identifiants du relevé. */
  const naming = cited(decisions.noms, 'noms');
  const names = new Map(Object.entries(naming.produits));
  need(both(naming) && names.size && [...names].every(([id, name]) => name && name.trim() === name && catalogue.produits.filter((product) => product.id === id && RESTAURANTS.every((restaurant) => product.disponible[restaurant])).length === 1), 'noms uniques');

  /* A8 : rien à publier. A9 : délai minimum confirmé. */
  need(cited(decisions.allergenes, 'allergenes').fournis === false, 'allergènes : aucune liste fournie');
  const delaiMinimumMin = cited(decisions.creneaux, 'creneaux').delai_minimum_min;
  need(Number.isInteger(delaiMinimumMin) && delaiMinimumMin > 0, 'délai minimum');

  /* ---------- réponses A11 à B13 (10 décembre 2026) ---------- */
  const product = (id) => { const found = catalogue.produits.filter((entry) => entry.id === id); need(found.length === 1, `produit du relevé : ${id}`); return found[0]; };
  const soldAt = (entry, restaurant) => entry.disponible[restaurant] === true;

  /* B1 — « les prix de freyming sont les bons », « Oui, plats communs » : la grille imprimée à Freyming est confirmée ;
     un plat que le relevé donne comme vendu dans les deux restaurants prend à Forbach le prix de Freyming, format par
     format. alignedPrices() renvoie ces prix, ou null si le plat n'est pas commun ou si ses formats diffèrent. */
  const pricing = cited(decisions.prix, 'prix');
  need(both(pricing) && pricing.grille_confirmee === REFERENCE && pricing.forbach_prend_les_prix_de === REFERENCE && pricing.portee === 'plats communs'
    && /^\d{4}-\d{2}-\d{2}$/.test(pricing.date_confirmation) && Array.isArray(pricing.formats_differents_non_modifies) && Array.isArray(pricing.formats_differents_repris_de_freyming), 'décision sur les prix');
  const sameFormats = (entry) => Object.keys(entry.prix_par_secteur.forbach).join('|') === Object.keys(entry.prix_par_secteur[REFERENCE]).join('|');
  const differing = catalogue.produits.filter((entry) => RESTAURANTS.every((id) => soldAt(entry, id)) && !sameFormats(entry)).map((entry) => entry.id);
  /* Un plat commun dont les formats imprimés diffèrent est soit laissé tel quel, soit, sur réponse du propriétaire,
     vendu à Forbach dans les formats de Freyming (b20, Pizza Nutella). Le relevé garde ce que chaque dépliant imprime. */
  need(JSON.stringify(differing) === JSON.stringify([...pricing.formats_differents_non_modifies, ...pricing.formats_differents_repris_de_freyming]), `plats communs aux formats différents : ${differing.join()}`);
  /* b20 — « la pizza nutella est en 3 tailles dans les deux restaurants » : Forbach prend les tailles imprimées à
     Freyming (intitulés et prix du relevé). Le nombre de tailles donné par le propriétaire doit être celui du dépliant. */
  const sizes = cited(decisions.pizza_nutella, 'pizza_nutella');
  const sized = product(sizes.produit);
  need(both(sizes) && sizes.formats_repris_de === REFERENCE && JSON.stringify(pricing.formats_differents_repris_de_freyming) === JSON.stringify([sized.id])
    && RESTAURANTS.every((id) => soldAt(sized, id)) && Number.isInteger(sizes.nombre_de_tailles)
    && Object.keys(sized.prix_par_secteur[REFERENCE]).length === sizes.nombre_de_tailles && Object.keys(sized.prix_par_secteur.forbach).length < sizes.nombre_de_tailles
    && /^forbach--[a-z0-9-]+$/.test(sizes.identifiant_forbach), 'décision sur les tailles de la Pizza Nutella');
  const prices = {
    reference: REFERENCE,
    date: pricing.date_confirmation,
    differing: pricing.formats_differents_non_modifies,
    /* Produit du relevé -> identifiant du produit de Forbach qui prend le groupe « Format » de Freyming. */
    adopted: new Map([[sized.id, sizes.identifiant_forbach]]),
    aligned: (entry) => (RESTAURANTS.every((id) => soldAt(entry, id)) && sameFormats(entry) ? entry.prix_par_secteur[REFERENCE] : null),
  };

  /* B5 — « le n° 27 c'est Sucuk dans les deux restaurants » : à Forbach, la Sucuk du dépliant Freyming remplace la Carbo. */
  const twentySeven = cited(decisions.pizza_27, 'pizza_27');
  const sucuk = product(twentySeven.produit);
  const replacedPizza = product(twentySeven.remplace_a_forbach);
  need(both(twentySeven) && [sucuk, replacedPizza].every((entry) => entry.categorie === 'pizza' && entry.numero === twentySeven.numero)
    && soldAt(sucuk, REFERENCE) && !soldAt(sucuk, 'forbach') && soldAt(replacedPizza, 'forbach') && !soldAt(replacedPizza, REFERENCE)
    && /^forbach--[a-z0-9-]+$/.test(twentySeven.identifiant_forbach) && /^forbach--[a-z0-9-]+$/.test(twentySeven.identifiant_retire)
    && twentySeven.identifiant_forbach !== twentySeven.identifiant_retire, 'décision sur le n° 27');
  const number27 = { numero: twentySeven.numero, product: sucuk, replaced: replacedPizza, forbachId: twentySeven.identifiant_forbach, retiredId: twentySeven.identifiant_retire };

  /* B9, B11 — ingrédient ajouté à la composition quand le dépliant du restaurant ne l'imprime pas ; B9 : marque « épicé ». */
  const sicilienne = cited(decisions.sicilienne, 'sicilienne');
  const parmigiana = cited(decisions.escalope_parmigiana, 'escalope_parmigiana');
  const additions = new Map();
  for (const [name, decision] of [['sicilienne', sicilienne], ['escalope_parmigiana', parmigiana]]) {
    const entry = product(decision.produit);
    need(both(decision) && RESTAURANTS.every((id) => soldAt(entry, id)) && decision.ajout_composition && decision.ajout_composition === lower(decision.ajout_composition)
      && entry.composition_imprimee.split(', ').includes(decision.ajout_composition), `décision ${name} : ingrédient absent de la composition imprimée à Forbach`);
    additions.set(entry.id, decision.ajout_composition);
  }
  need(sicilienne.epice === true && product(sicilienne.produit).marques.piment.forbach === true, 'Sicilienne : piment imprimé à Forbach');
  const spicy = new Set([sicilienne.produit]);
  /* B11 — « 14,50 € » : le montant du propriétaire doit être celui que le dépliant Freyming imprime (grille confirmée). */
  need(sameMap(parmigiana.prix, product(parmigiana.produit).prix_par_secteur[REFERENCE]), 'escalope parmigiana : le prix du propriétaire et le dépliant Freyming diffèrent');

  /* B13 — « pepperoni c'est du saucisson ». */
  const napolitaine = cited(decisions.napolitaine, 'napolitaine');
  need(both(napolitaine) && napolitaine.mot && napolitaine.precision && RESTAURANTS.every((id) => soldAt(product(napolitaine.produit), id)), 'décision sur la Napolitaine');
  const precisions = new Map([[napolitaine.produit, { word: napolitaine.mot, precision: napolitaine.precision }]]);
  const composition = (id, text) => {
    let result = text;
    if (additions.has(id)) result = withIngredient(result, additions.get(id));
    if (precisions.has(id)) result = withPrecision(result, precisions.get(id).word, precisions.get(id).precision);
    return result;
  };

  /* B10 — mousse au chocolat et tiramisu dans les deux restaurants (lecture : voir le fichier de réponses). */
  const sweets = cited(decisions.desserts, 'desserts');
  const mousse = product(sweets.mousse_au_chocolat.produit);
  const tiramisu = product(sweets.tiramisu.produit);
  need(both(sweets) && sweets.mousse_au_chocolat.ajoutee_a === REFERENCE && sweets.mousse_au_chocolat.prix_repris_de === 'forbach' && sweets.mousse_au_chocolat.prix_confirme === false
    && soldAt(mousse, 'forbach') && !soldAt(mousse, REFERENCE) && mousse.prix_par_secteur.forbach, 'décision sur la mousse au chocolat');
  need(sweets.tiramisu.une_seule_ligne === true && sweets.tiramisu.parfums_repris_de === REFERENCE && RESTAURANTS.every((id) => soldAt(tiramisu, id))
    && /^Au choix : /.test((tiramisu.par_secteur[REFERENCE] || {}).mention_imprimee || '') && sweets.tiramisu.remplace_a_forbach[0] === tiramisu.id
    && sweets.tiramisu.remplace_a_forbach.slice(1).every((id) => soldAt(product(id), 'forbach') && !soldAt(product(id), REFERENCE))
    && /^forbach--[a-z0-9-]+$/.test(sweets.tiramisu.identifiant_retire), 'décision sur le tiramisu');
  const desserts = {
    /* Produit du relevé vendu aussi à Freyming par décision du propriétaire, au prix d'un autre dépliant. */
    added: new Map([[mousse.id, { prices: mousse.prix_par_secteur[sweets.mousse_au_chocolat.prix_repris_de], from: sweets.mousse_au_chocolat.prix_repris_de }]]),
    tiramisu: { product: tiramisu, merged: sweets.tiramisu.remplace_a_forbach.slice(1), retiredId: sweets.tiramisu.identifiant_retire },
  };

  /* B12, B13 et « oui » — frais de livraison par paliers, mêmes dans les deux restaurants ; aucun minimum donné. */
  const shipping = cited(decisions.livraison, 'livraison');
  const tiers = shipping.paliers.map((tier) => ({ des: tier.des, frais: tier.frais }));
  /* Rien n'est écrit en dur : « confirme » donne frais_livraison_valides, « minimum_de_commande » (null = aucun) le minimum. */
  const minimumOrder = shipping.minimum_de_commande === null ? 0 : shipping.minimum_de_commande;
  need(both(shipping) && typeof shipping.confirme === 'boolean' && shipping.borne_basse_incluse === true && typeof minimumOrder === 'number' && cents(minimumOrder) >= 0
    && tiers.length >= 2 && tiers[0].des === 0 && tiers.at(-1).frais === 0
    && tiers.every((tier, index) => cents(tier.des) >= 0 && cents(tier.frais) >= 0 && (!index || (tier.des > tiers[index - 1].des && tier.frais < tiers[index - 1].frais)))
    && shipping.paliers.every((tier) => shipping.sources.includes(tier.origine))
    && shipping.remplace && shipping.sources.includes(shipping.remplace.source) && shipping.sources.includes(shipping.remplace.par)
    && shipping.remplace.seuil_de_gratuite_abandonne !== tiers.at(-1).des, 'décision sur la livraison');
  const delivery = { block: () => ({ minimum: minimumOrder, paliers: tiers.map((tier) => ({ ...tier })) }), confirmed: shipping.confirme, minimum: minimumOrder, minimumPhrase: minimumOrder ? `minimum de commande de ${euroText(minimumOrder)}` : 'sans minimum de commande', tiers, sentence: deliverySentence(tiers), basis: shipping.montant_de_reference };

  /* b22 à b26 — pâtes fraîches. Tout vient du relevé et du fichier de réponses :
     - b22, b23 : un seul nom dans les deux restaurants pour une forme et une sauce, celui que Freyming imprime ;
     - b24, b25 : sauce Rustico, même composition dans les deux restaurants = le texte imprimé d'un dépliant
       (composition_reprise_de), avec la correction d'orthographe du propriétaire ; l'autre texte doit en être un
       sous-ensemble ; le champ « composition » du fichier de réponses sert de contrôle ;
     - b26 : « 9,80 € + la sauce » confirme le prix affiché ; rien n'est modifié, on vérifie.
     Les identifiants des choix ne changent pas : un panier enregistré reste valable. */
  const printedPasta = catalogue.pates_fraiches;
  const pastaSauce = (id) => { const found = printedPasta.sauces.filter((entry) => entry.id === id && RESTAURANTS.every((restaurant) => soldAt(entry, restaurant))); need(found.length === 1, `sauce du relevé : ${id}`); return found[0]; };
  const pastaNaming = cited(decisions.noms_pates, 'noms_pates');
  const pastaPricing = cited(decisions.prix_pates, 'prix_pates');
  const pastaBase = printedPasta.bases.find((entry) => entry.id === pastaPricing.base);
  need(pastaBase && Array.isArray(pastaBase.formes), 'base des pâtes du relevé');
  const referenceShapes = ((pastaBase.par_secteur || {})[pastaNaming.noms_repris_de] || {}).formes || pastaBase.formes;
  const shapeNames = new Map(Object.entries(pastaNaming.formes));
  const sauceNames = new Map(Object.entries(pastaNaming.sauces));
  need(both(pastaNaming) && pastaNaming.noms_repris_de === REFERENCE && shapeNames.size && sauceNames.size
    && [...shapeNames].every(([printed, name]) => pastaBase.formes.includes(printed) && referenceShapes[pastaBase.formes.indexOf(printed)] === name)
    && [...sauceNames].every(([id, name]) => (pastaSauce(id).par_secteur[REFERENCE] || {}).nom_imprime === name), 'noms des pâtes : chaque nom doit être celui que Freyming imprime');
  const rustico = cited(decisions.sauce_rustico, 'sauce_rustico');
  const rusticoSauce = pastaSauce(rustico.sauce);
  const printedDetail = (sauce, restaurant) => (sauce.par_secteur[restaurant] || {}).detail_imprime || sauce.detail_imprime;
  const taken = printedDetail(rusticoSauce, rustico.composition_reprise_de);
  const { imprime: misprint, corrige: corrected } = rustico.correction || {};
  const printedParts = (id) => (printedDetail(rusticoSauce, id) || '').split(', ');
  /* La correction porte sur un ingrédient imprimé par un des deux dépliants ; elle ne s'applique que si le texte
     repris porte la faute (le texte court de Freyming ne la porte pas : il est alors repris tel quel). */
  need(both(rustico) && RESTAURANTS.includes(rustico.composition_reprise_de) && taken && misprint && corrected && misprint !== corrected
    && RESTAURANTS.some((id) => printedParts(id).includes(misprint)) && taken.split(', ').filter((part) => part === misprint).length <= 1, 'sauce Rustico : correction introuvable dans les textes imprimés');
  const rusticoDetail = taken.split(', ').map((part) => (part === misprint ? corrected : part)).join(', ');
  need(rusticoDetail === rustico.composition, 'sauce Rustico : le champ « composition » n’est pas le texte imprimé repris, corrigé');
  /* Tant que le choix du texte est une lecture du site (texte_choisi_par : « site »), il doit se justifier : l'autre
     texte imprimé est un sous-ensemble du texte repris, et le point reste listé comme ouvert. Quand le propriétaire
     a choisi (« proprietaire »), son choix vaut tel quel. */
  need(['site', 'proprietaire'].includes(rustico.texte_choisi_par), 'sauce Rustico : texte_choisi_par (« site » ou « proprietaire »)');
  if (rustico.texte_choisi_par === 'site') need((rustico.points_ouverts || []).length > 0 && RESTAURANTS.every((id) => printedParts(id).every((part) => part === misprint || rusticoDetail.split(', ').includes(part))), 'sauce Rustico : la lecture du site doit reprendre le texte le plus complet et rester listée comme point ouvert');
  const cheapestSauce = Math.min(...printedPasta.sauces.filter((entry) => RESTAURANTS.some((id) => soldAt(entry, id))).map((entry) => cents(entry.supplement)));
  need(both(pastaPricing) && pastaPricing.confirme === true && pastaPricing.sauce_en_supplement === true && cents(pastaPricing.base_euros) === cents(pastaBase.prix)
    && !RESTAURANTS.some((id) => ((pastaBase.par_secteur || {})[id] || {}).prix !== undefined) && cheapestSauce > 0
    && cents(pastaPricing.minimum_euros) === cents(pastaBase.prix) + cheapestSauce, 'prix des pâtes : la réponse du propriétaire et le relevé diffèrent');
  const pasta = {
    baseId: pastaBase.id,
    minimumCents: cents(pastaBase.prix) + cheapestSauce,
    /* Nom affiché d'une forme imprimée, d'une sauce du relevé (null : le nom imprimé reste). */
    shape: (printed) => shapeNames.get(printed) || printed,
    sauceName: (sauce) => sauceNames.get(sauce.id) || null,
    /* Composition affichée d'une sauce (null : celle que le dépliant du restaurant imprime, s'il y en a une). */
    sauceDetail: (sauce) => (sauce.id === rusticoSauce.id ? rusticoDetail : null),
    printedDetails: (sauce) => RESTAURANTS.map((id) => printedDetail(sauce, id)).filter(Boolean),
    /* Légende « Exemple : penne, sauce… » : même nom de forme que dans le groupe d'options. Idempotent. */
    example: (text) => [...shapeNames].reduce((result, [printed, name]) => result.split(lower(name)).map((part) => part.split(lower(printed)).join(lower(name))).join(lower(name)), text),
  };
  /* b21 — carte bancaire acceptée en livraison dans les deux restaurants : consigné ; la phrase de la page Livraison
     (paragraphe « data-paiement-livraison ») est celle du fichier de réponses : payment.page() la compare (--check)
     ou l'écrit. */
  const cardOnDelivery = cited(decisions.paiement_livraison, 'paiement_livraison');
  need(both(cardOnDelivery) && cardOnDelivery.carte_bancaire_en_livraison === true && typeof cardOnDelivery.phrase_du_site === 'string' && cardOnDelivery.phrase_du_site.trim() === cardOnDelivery.phrase_du_site && cardOnDelivery.phrase_du_site.length > 0, 'décision sur le paiement en livraison');
  const paymentPage = ({ write = false, file = DELIVERY_PAGE } = {}) => {
    const html = fs.readFileSync(file, 'utf8');
    const pattern = /(<p data-paiement-livraison>)([\s\S]*?)(<\/p>)/g;
    need([...html.matchAll(pattern)].length === 1, 'page Livraison : un seul paragraphe « data-paiement-livraison » attendu');
    const sentence = cardOnDelivery.phrase_du_site.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const text = html.replace(pattern, (_all, open, _old, close) => open + sentence + close);
    if (write && text !== html) fs.writeFileSync(file, text);
    return text === html;
  };

  /* A12 — bouton vers le service de commande existant ; A11, B2, B3, B4 : réponses consignées, vérifiées par les outils. */
  const ordering = cited(decisions.commande_en_ligne, 'commande_en_ligne');
  need(both(ordering) && ordering.service_existant_en_service === true && ordering.bouton && ordering.lien === 'secteurs[].espace_client', 'décision sur la commande en ligne');
  /* SMS : la fin de la question A12 (« Un des numéros reçoit-il les SMS ? ») est sans réponse. Tant que le fichier de
     réponses ne porte pas « sms_confirme: true » dans cette décision, l'envoi par SMS n'est pas proposé : les deux
     numéros du site sont des lignes fixes, et un client pourrait croire sa commande transmise. */
  const smsConfirmed = ordering.sms_confirme === true;
  cited(decisions.photos, 'photos');
  need(cited(decisions.saint_avold, 'saint_avold').ferme_definitivement === true, 'Saint-Avold');
  const lunch = cited(decisions.horaires_freyming, 'horaires_freyming');
  need(lunch.restaurant === REFERENCE && Array.isArray(lunch.midi_ouvert_jours), 'horaires de Freyming');
  const headOffice = cited(decisions.siege, 'siege').adresse;
  /* Contrôle des blocs « secteurs » d'une carte : liens du service existant, midi de Freyming, pas de Saint-Avold. */
  const checkSectors = (sectors) => {
    need(sectors.length === RESTAURANTS.length && RESTAURANTS.every((id) => sectors.some((sector) => sector.id === id && /^https:\/\/ocadre\.com\/[a-z0-9-]+\/$/.test(sector.espace_client || ''))), 'secteurs : Forbach et Freyming, avec le lien de commande existant');
    need(new Set(sectors.map((sector) => sector.espace_client)).size === sectors.length, 'un lien de commande par restaurant');
    const closed = sectors.find((sector) => sector.id === REFERENCE).horaires.ferme_midi;
    need(JSON.stringify([0, 1, 2, 3, 4, 5, 6].filter((day) => !closed.includes(day))) === JSON.stringify(lunch.midi_ouvert_jours), 'midis de Freyming : la carte et la réponse du propriétaire diffèrent');
  };
  /* Mention affichée sous les prix (texte du site, sans montant). */
  const frenchDate = new Date(`${pricing.date_confirmation}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const notices = {
    forbach: `Prix confirmés par le restaurant le ${frenchDate} : ceux de la carte de Freyming pour les plats communs aux deux restaurants. Les plats vendus seulement à Forbach gardent le prix de la carte de Forbach, plus ancienne. La commande n’est pas encore ouverte sur ce site.`,
    [REFERENCE]: `Prix de la carte de Freyming, confirmés par le restaurant le ${frenchDate}. La commande n’est pas encore ouverte sur ce site.`,
  };
  return { pasta, payment: { cardOnDeliverySentence: cardOnDelivery.phrase_du_site, page: paymentPage }, special, halal, names, delaiMinimumMin, prices, number27, composition, spicy, desserts, delivery, ordering: { label: ordering.bouton, sms: smsConfirmed }, checkSectors, headOffice, notices, frenchDate };
}

module.exports = { alteredReceivedVisuals, ownerRules, formatGroup, minimumPriceCents, nameList, withIngredient, withPrecision, deliverySentence, euroText, FORMAT_LABELS, slug, RESTAURANTS, SPECIALE, sharedOptions, readSources, REFERENCE, FORMATS, PREPARATION_KEYS, CATALOGUE, ANSWERS, INGREDIENTS };
