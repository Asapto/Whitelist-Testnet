/* Groupes d'options communs aux deux restaurants (pizzas et flamms) : préparation (calzone, pâte épaisse),
   double pâte fromage, suppléments d'ingrédients. Le propriétaire a répondu le 10 décembre 2026 : « Montant
   identique pour les 2 restos, par taille » et « ce que Betting propose, Forbach le propose aussi ».

   Sources, et rien d'autre (aucun montant n'est écrit ici en dur) :
   - docs/carte-2026-12/catalogue.json : ce que le dépliant Freyming imprime (montants par format, triangles) ;
   - docs/carte-2026-12/reponses-proprietaire.json : ce que le propriétaire a répondu (calzone et pâte épaisse en
     40x60 cm, double pâte par taille, Forbach aligné sur les options de Freyming) ;
   - docs/carte-2026-12/supplements-ingredients.json : liste des ingrédients proposés en supplément (hypothèse).

   Utilisé par tools/build-freyming-catalogue.cjs (menu-autres.json) et tools/build-forbach-options.cjs (menu.json). */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CATALOGUE = path.join(ROOT, 'docs/carte-2026-12/catalogue.json');
const ANSWERS = path.join(ROOT, 'docs/carte-2026-12/reponses-proprietaire.json');
const INGREDIENTS = path.join(ROOT, 'docs/carte-2026-12/supplements-ingredients.json');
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
  return { catalogue: read(CATALOGUE), answers: read(ANSWERS), ingredients: read(INGREDIENTS) };
}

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

module.exports = { sharedOptions, readSources, REFERENCE, FORMATS, PREPARATION_KEYS, CATALOGUE, ANSWERS, INGREDIENTS };
