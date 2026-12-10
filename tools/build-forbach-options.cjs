#!/usr/bin/env node
/* Écrit dans web/assets/data/menu.json (Forbach) les groupes d'options communs aux deux restaurants et, depuis les
   réponses A6 à A10 du propriétaire (10 décembre 2026), ce qu'il a décidé pour les deux restaurants : la pizza n° 29
   Spéciale, la marque « viande halal » et trois noms.

   Décision du propriétaire, 10 décembre 2026 (docs/carte-2026-12/reponses-proprietaire.json) : « ce que Betting
   propose, Forbach le propose aussi, le flyer de Forbach est plus ancien », « Options seulement ». Forbach garde
   donc ses produits, compositions, prix, formats et photos ; il reprend de Freyming, aux mêmes montants :
   calzone et pâte épaisse, double pâte fromage par taille, les trois tarifs de suppléments d'ingrédients, et les
   mêmes produits ouverts au calzone.

   Cet outil ne touche que :
   - les groupes d'options communs (remplacés par la sortie de tools/options-communes.cjs, la même que pour
     menu-autres.json), la liste « options » et le champ « calzone_autorisee » des pizzas et flamms ;
   - la pizza n° 29 Spéciale (réponse A6) : groupes « speciale-base » et « speciale-inclus » à la place de l'ancien
     « speciale-quatre », description, base et légende de la photo ;
   - la marque halal (réponse A7) : « halal_carte » et « halal_mention » des produits, note des sauces des pâtes ;
     pour un produit vendu dans les deux restaurants, étoile si l'un des deux dépliants l'imprime ;
   - les noms uniques (réponse A10) : « nom », « image_alt » et sous-titre de famille des produits renommés ;
   - le commentaire d'en-tête.
   Tout le reste de menu.json (prix, compositions, formats, photos, autres produits) reste écrit à la main et
   n'est pas modifié.

   Qui a droit au calzone : le triangle du dépliant Freyming (catalogue.json), pizza par numéro, flamm par nom.
   Un produit de Forbach absent du dépliant Freyming (pizza n° 27 Carbo) n'a pas de triangle : pas de calzone.

   Usage :
     node tools/build-forbach-options.cjs           réécrit menu.json
     node tools/build-forbach-options.cjs --check   n'écrit rien ; code de sortie 1 si le fichier diffère */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { sharedOptions, ownerRules, readSources, REFERENCE } = require('./options-communes.cjs');
const { SLUGS } = require('./build-freyming-catalogue.cjs');

const MENU = path.resolve(__dirname, '../web/assets/data/menu.json');
/* Groupes du dépliant Forbach, plus ancien, remplacés par les groupes communs. */
const SUPERSEDED = ['calzone', 'double-pate', 'extra-viande', 'extra-saumon', 'extra-legume', 'speciale-quatre'];
const NOTE = ' Options des pizzas et flamms (calzone, pâte épaisse, double pâte fromage, suppléments d’ingrédients) : alignées sur celles de Freyming, aux mêmes montants, par décision du propriétaire du 10 décembre 2026 (docs/carte-2026-12/reponses-proprietaire.json) ; écrites par tools/build-forbach-options.cjs, ne pas les modifier à la main.';
const NOTE_OWNER = ' Par décision du propriétaire du même jour (réponses A6, A7 et A10), la pizza n° 29 Spéciale (base sauce tomate ou crème, fromage, jusqu’à 3 ingrédients inclus, supplément au-delà), la marque « Viande halal » et trois noms (Pizza Nutella, Arancini, Poulet mariné) sont les mêmes qu’à Freyming ; eux aussi sont écrits par l’outil.';
const need = (condition, message) => { if (!condition) throw new Error(`Options de Forbach : ${message}`); };

/* Fonction pure : menu.json (objet) -> menu.json avec les options communes. Idempotente. */
function apply(current, sources = readSources()) {
  const menu = structuredClone(current);
  const { catalogue } = sources;
  const shared = sharedOptions(sources);
  const owner = ownerRules(sources);
  const replaced = new Set([...SUPERSEDED, ...shared.keys, ...owner.special.keys]);

  /* Groupes : les communs prennent la place des anciens, les autres gardent leur contenu et leur ordre. */
  const options = {};
  let placed = false;
  for (const [key, value] of Object.entries(menu.options)) {
    if (!replaced.has(key)) { options[key] = value; continue; }
    if (!placed) { Object.assign(options, structuredClone(shared.options), structuredClone(owner.special.options)); placed = true; }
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
  /* Produit du relevé pour un plat de Forbach hors pizzas et flamms : la table des plats communs (SLUGS). Un plat
     vendu seulement à Forbach n'y figure pas : il garde sa marque et son nom, l'outil n'y touche pas. */
  const otherSources = new Map(SLUGS.filter(([, , forbachId]) => forbachId).map(([id, , forbachId]) => [forbachId, id]));
  const other = (item) => {
    if (!otherSources.has(item.id)) return null;
    const found = catalogue.produits.filter((product) => product.id === otherSources.get(item.id) && product.disponible.forbach);
    need(found.length === 1, `produit du relevé introuvable pour ${item.id}`);
    return found[0];
  };
  const changes = [];
  const change = (champ, item, avant, apres) => changes.push({ champ, id: item.id, numero: item.numero ?? null, nom: item.nom, avant, apres });
  /* Réponses A7 (marque halal commune) et A10 (nom unique) : appliquées à tout produit rattaché au relevé. */
  const ownerMarks = (category, item, product) => {
    const halal = owner.halal.of(product);
    need(halal || product.marques.halal_etoile_verte.forbach !== true || owner.halal.exceptions.includes(product.id), `étoile imprimée perdue : ${item.id}`);
    if ((item.halal_carte === true) !== halal) change('halal_carte', item, item.halal_carte === true, halal);
    item.halal_carte = halal;
    const name = owner.names.get(product.id);
    if (name && item.nom !== name) {
      change('nom', item, item.nom, name);
      if (item.image_alt) { need(item.image_alt.startsWith(item.nom), `texte alternatif de ${item.id}`); item.image_alt = name + item.image_alt.slice(item.nom.length); }
      if (category.sous_titre.includes(item.nom)) category.sous_titre = category.sous_titre.replace(item.nom, name);
      item.nom = name;
    }
  };
  const named = new Set();
  for (const category of menu.categories) {
    const pizza = category.id === 'pizzas';
    for (const item of category.items) {
      const keys = item.options || [];
      if (!pizza && category.id !== 'flamms') {
        need(!keys.some((key) => replaced.has(key)), `option commune hors pizzas et flamms : ${item.id}`);
        const product = other(item);
        if (product) { ownerMarks(category, item, product); named.add(product.id); }
        /* Même libellé de marque dans les deux cartes, y compris pour un plat propre à Forbach. */
        if (item.halal_carte === true) item.halal_mention = owner.halal.label; else delete item.halal_mention;
        continue;
      }
      const product = leaflet(item, pizza);
      ownerMarks(category, item, product);
      named.add(product.id);
      if (item.halal_carte === true) item.halal_mention = owner.halal.label; else delete item.halal_mention;
      const triangle = product.disponible[REFERENCE] === true && product.calzone[REFERENCE] === true;
      const imposed = (product.format_impose || []).length > 0;
      const kept = keys.filter((key) => !replaced.has(key));
      need(kept.length === 1 && /^fmt-/.test(kept[0]) && menu.options[kept[0]], `options propres de ${item.id}`);
      /* n° 29 Spéciale (réponse A6) : base au choix, jusqu'à 3 ingrédients inclus, puis les suppléments ordinaires. */
      const special = pizza && item.numero === owner.special.numero;
      need(special === (product.au_choix === true), `pizza au choix : ${item.id}`);
      if (special) { kept.push(...owner.special.keys); item.desc = owner.special.desc; item.base = owner.special.base; need(item.image && item.image_exemple, 'photo de la Spéciale'); item.image_exemple = owner.special.example; }
      if (item.calzone_autorisee !== triangle) change('calzone_autorisee', item, item.calzone_autorisee, triangle);
      item.calzone_autorisee = triangle;
      item.options = [...kept, ...shared.keysFor({ pizza, triangle, imposed })];
    }
  }
  need([...owner.names.keys()].every((id) => named.has(id)), 'nom unique sans produit à Forbach');
  /* Sauces des pâtes : même note « viande halal » qu'à Freyming quand un des deux dépliants imprime l'étoile. */
  for (const sauce of menu.options['sauce-pates'].choix) {
    const found = catalogue.pates_fraiches.sauces.filter((entry) => entry.id === `sauce-${sauce.id}` && entry.disponible.forbach);
    need(found.length === 1, `sauce du relevé introuvable : ${sauce.id}`);
    const notes = (sauce.description || '').split(' · ').filter((note) => note && note !== owner.halal.label);
    if (owner.halal.ofSauce(found[0])) notes.push(owner.halal.label);
    if (notes.length) sauce.description = notes.join(' · '); else delete sauce.description;
  }
  /* Réponse A9 : le délai minimum confirmé est bien celui de la carte. Réponse A8 : aucun allergène publié. */
  need(menu.commande.delai_preparation_min === owner.delaiMinimumMin, 'délai minimum de commande différent de la réponse du propriétaire');
  need(menu.categories.every((category) => category.items.every((item) => item.allergens === undefined)), 'allergènes : aucune liste fournie par le propriétaire');
  menu._commentaire = menu._commentaire.replace(NOTE_OWNER, '').replace(NOTE, '') + NOTE + NOTE_OWNER;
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
  console.log(JSON.stringify({ produits: items.length, calzone: items.filter((item) => item.calzone_autorisee).length, halal: items.filter((item) => item.halal_carte).length, modifications: changes }, null, 1));
}

module.exports = { apply, MENU, SUPERSEDED };
