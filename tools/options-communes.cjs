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

   Utilisé par tools/build-freyming-catalogue.cjs (menu-autres.json) et tools/build-forbach-options.cjs (menu.json). */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CATALOGUE = path.join(ROOT, 'docs/carte-2026-12/catalogue.json');
const ANSWERS = path.join(ROOT, 'docs/carte-2026-12/reponses-proprietaire.json');
const INGREDIENTS = path.join(ROOT, 'docs/carte-2026-12/supplements-ingredients.json');
const SPECIALE = path.join(ROOT, 'docs/carte-2026-12/speciale-ingredients.json');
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

function readSources() {
  const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  return { catalogue: read(CATALOGUE), answers: read(ANSWERS), ingredients: read(INGREDIENTS), speciale: read(SPECIALE) };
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
  return { special, halal, names, delaiMinimumMin };
}

module.exports = { ownerRules, slug, RESTAURANTS, SPECIALE, sharedOptions, readSources, REFERENCE, FORMATS, PREPARATION_KEYS, CATALOGUE, ANSWERS, INGREDIENTS };
