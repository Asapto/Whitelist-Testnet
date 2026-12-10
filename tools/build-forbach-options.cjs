#!/usr/bin/env node
/* Écrit dans web/assets/data/menu.json (Forbach) les groupes d'options communs aux deux restaurants.

   Décision du propriétaire, 10 décembre 2026 (docs/carte-2026-12/reponses-proprietaire.json) : « ce que Betting
   propose, Forbach le propose aussi, le flyer de Forbach est plus ancien », « Options seulement ». Forbach garde
   donc ses produits, compositions, prix, formats et photos ; il reprend de Freyming, aux mêmes montants :
   calzone et pâte épaisse, double pâte fromage par taille, les trois tarifs de suppléments d'ingrédients, et les
   mêmes produits ouverts au calzone.

   Cet outil ne touche que : les groupes d'options communs (remplacés par la sortie de tools/options-communes.cjs,
   la même que pour menu-autres.json), la liste « options » et le champ « calzone_autorisee » des pizzas et flamms,
   et le commentaire d'en-tête. Tout le reste de menu.json reste écrit à la main et n'est pas modifié.

   Qui a droit au calzone : le triangle du dépliant Freyming (catalogue.json), pizza par numéro, flamm par nom.
   Un produit de Forbach absent du dépliant Freyming (pizza n° 27 Carbo) n'a pas de triangle : pas de calzone.

   Usage :
     node tools/build-forbach-options.cjs           réécrit menu.json
     node tools/build-forbach-options.cjs --check   n'écrit rien ; code de sortie 1 si le fichier diffère */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { sharedOptions, readSources, REFERENCE } = require('./options-communes.cjs');
const { SLUGS } = require('./build-freyming-catalogue.cjs');

const MENU = path.resolve(__dirname, '../web/assets/data/menu.json');
/* Groupes du dépliant Forbach, plus ancien, remplacés par les groupes communs. */
const SUPERSEDED = ['calzone', 'double-pate', 'extra-viande', 'extra-saumon', 'extra-legume'];
const NOTE = ' Options des pizzas et flamms (calzone, pâte épaisse, double pâte fromage, suppléments d’ingrédients) : alignées sur celles de Freyming, aux mêmes montants, par décision du propriétaire du 10 décembre 2026 (docs/carte-2026-12/reponses-proprietaire.json) ; écrites par tools/build-forbach-options.cjs, ne pas les modifier à la main.';
const need = (condition, message) => { if (!condition) throw new Error(`Options de Forbach : ${message}`); };

/* Fonction pure : menu.json (objet) -> menu.json avec les options communes. Idempotente. */
function apply(current, sources = readSources()) {
  const menu = structuredClone(current);
  const { catalogue } = sources;
  const shared = sharedOptions(sources);
  const replaced = new Set([...SUPERSEDED, ...shared.keys]);

  /* Groupes : les communs prennent la place des anciens, les autres gardent leur contenu et leur ordre. */
  const options = {};
  let placed = false;
  for (const [key, value] of Object.entries(menu.options)) {
    if (!replaced.has(key)) { options[key] = value; continue; }
    if (!placed) { Object.assign(options, structuredClone(shared.options)); placed = true; }
  }
  need(placed, 'aucun groupe à remplacer');
  menu.options = options;

  /* Triangle du dépliant Freyming pour un produit de Forbach. */
  const flammSources = new Map(SLUGS.filter(([id, , forbachId]) => /^flamm-/.test(id) && forbachId).map(([id, , forbachId]) => [forbachId, id]));
  const leaflet = (item, pizza) => {
    const found = catalogue.produits.filter((product) => product.disponible.forbach && (pizza
      ? product.categorie === 'pizza' && product.numero === item.numero
      : product.id === flammSources.get(item.id)));
    need(found.length === 1, `produit du relevé introuvable pour ${item.id}`);
    return found[0];
  };
  const changes = [];
  for (const category of menu.categories) {
    const pizza = category.id === 'pizzas';
    for (const item of category.items) {
      const keys = item.options || [];
      if (!pizza && category.id !== 'flamms') { need(!keys.some((key) => replaced.has(key)), `option commune hors pizzas et flamms : ${item.id}`); continue; }
      const product = leaflet(item, pizza);
      const triangle = product.disponible[REFERENCE] === true && product.calzone[REFERENCE] === true;
      const imposed = (product.format_impose || []).length > 0;
      const kept = keys.filter((key) => !replaced.has(key));
      need(kept.length && kept.every((key) => /^fmt-/.test(key) || key === 'speciale-quatre') && kept.every((key) => menu.options[key]), `options propres de ${item.id}`);
      if (item.calzone_autorisee !== triangle) changes.push({ id: item.id, numero: item.numero ?? null, nom: item.nom, avant: item.calzone_autorisee, apres: triangle });
      item.calzone_autorisee = triangle;
      item.options = [...kept, ...shared.keysFor({ pizza, triangle, imposed })];
    }
  }
  menu._commentaire = menu._commentaire.replace(NOTE, '') + NOTE;
  need(menu.tarifs_valides === false, 'tarifs_valides doit rester false');
  return { menu, text: JSON.stringify(menu, null, 2) + '\n', changes };
}

if (require.main === module) {
  const current = fs.readFileSync(MENU, 'utf8');
  const { text, changes, menu } = apply(JSON.parse(current));
  if (process.argv.includes('--check')) {
    if (current !== text) { console.error('menu.json : les options communes ne sont plus à jour, relancer node tools/build-forbach-options.cjs'); process.exit(1); }
  } else fs.writeFileSync(MENU, text);
  const items = menu.categories.filter((category) => ['pizzas', 'flamms'].includes(category.id)).flatMap((category) => category.items);
  console.log(JSON.stringify({ produits: items.length, calzone: items.filter((item) => item.calzone_autorisee).length, calzoneModifie: changes }, null, 1));
}

module.exports = { apply, MENU, SUPERSEDED };
