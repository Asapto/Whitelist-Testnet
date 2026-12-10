#!/usr/bin/env node
/* Écrit dans web/assets/data/menu.json (Forbach) les groupes d'options communs aux deux restaurants et, depuis les
   réponses A6 à A10 du propriétaire (10 décembre 2026), ce qu'il a décidé pour les deux restaurants : la pizza n° 29
   Spéciale, la marque « viande halal » et trois noms.

   Décision du propriétaire, 10 décembre 2026 (docs/carte-2026-12/reponses-proprietaire.json) : « ce que Betting
   propose, Forbach le propose aussi, le flyer de Forbach est plus ancien », « Options seulement ». Forbach garde
   donc ses produits, compositions, prix, formats et photos ; il reprend de Freyming, aux mêmes montants :
   calzone et pâte épaisse, double pâte fromage par taille, les trois tarifs de suppléments d'ingrédients, et les
   mêmes produits ouverts au calzone.

   Réponses A11 à B13 du même jour (même fichier) :
   - B1 « les prix de freyming sont les bons », « Oui, plats communs » : un plat que le relevé (catalogue.json) donne
     comme vendu dans les deux restaurants (pizza par numéro, autre plat par nom) prend le prix de Freyming, format
     par format. Un plat propre à Forbach garde son prix. Cette réponse n'ajoute ni ne retire aucun format ;
   - B5 : le n° 27 devient la Sucuk de la carte de Freyming et remplace la pizza Carbo. Son visuel, fourni par le
     propriétaire le même jour (message-c2), est le fichier sucuk.jpg du dossier Forbach ; Freyming le copie ;
   - B10 : une seule ligne « Tiramisu » avec le parfum au choix imprimé à Freyming ; « Tiramisu Nutella » est retiré ;
   - B11 : escalope parmigiana au prix de Freyming, composition avec mozzarella ;
   - B13 : « Pepperoni (saucisson) » dans la composition de la n° 1 ;
   - B12, B13 : barème de livraison par paliers dans les blocs « secteurs », sans minimum de commande.

   Réponse b20 du même jour : « la pizza nutella est en 3 tailles dans les deux restaurants ». La Pizza Nutella de
   Forbach prend le groupe « Format » de celle de Freyming (trois tailles, intitulés et prix du dépliant Freyming, lus
   dans le relevé par le générateur de Freyming). Son nom, sa composition et ses fruits ne changent pas (son visuel a été
   remplacé à la main le même jour par l'image carrée fournie par le propriétaire, message-c2 : même fichier).
   Les deux visuels fournis par le propriétaire et rangés à Forbach (sucuk.jpg, pizza-nutella.jpg) sont comparés à
   l'empreinte SHA-256 consignée dans reponses-proprietaire.json (visuels_recus) : un contenu différent arrête l'outil.

   Réponses b21 à b26 du même jour : la forme « Penne » s'appelle « Penne Rigate » et la sauce « Crème champignons -
   poulet mariné » s'appelle « Poulet mariné crème champignons », comme à Freyming (b22, b23) ; la sauce Rustico a la
   même composition dans les deux restaurants, avec « pignons de pin » (b24, b25) ; le prix des pâtes, 9,80 € + la
   sauce, est confirmé et seulement vérifié (b26). Les identifiants des choix ne changent pas.

   Cet outil ne touche que :
   - les groupes d'options communs (remplacés par la sortie de tools/options-communes.cjs, la même que pour
     menu-autres.json), la liste « options » et le champ « calzone_autorisee » des pizzas et flamms ;
   - la pizza n° 29 Spéciale (réponse A6) : groupes « speciale-base » et « speciale-inclus » à la place de l'ancien
     « speciale-quatre », description, base et légende de la photo ;
   - la marque halal (réponse A7) : « halal_carte » et « halal_mention » des produits, note des sauces des pâtes ;
     pour un produit vendu dans les deux restaurants, étoile si l'un des deux dépliants l'imprime ;
   - les noms uniques (réponse A10) : « nom », « image_alt » et sous-titre de famille des produits renommés ;
   - les prix des plats communs (« prix », « prix_formats », « prix_min_cents », groupe « Format »), le n° 27, la ligne
     « Tiramisu », la composition de la n° 1, « secteurs[].livraison », « frais_livraison_valides », « mention_prix » ;
   - pâtes (réponses b22 à b25) : nom du choix « penne » du groupe « forme-pates », nom du choix
     « creme-champignons-poulet-marine » et composition du choix « rustico » du groupe « sauce-pates », nom de la forme
     dans la légende « Exemple : … » des pâtes à composer ;
   - la casse des compositions des pizzas et flamms (minuscule après une virgule, affichage seulement) ;
   - le commentaire d'en-tête et la note de « source_carte ».
   Tout le reste de menu.json (compositions, formats, photos, prix des plats propres à Forbach) reste écrit à la main
   et n'est pas modifié.

   Qui a droit au calzone : le triangle du dépliant Freyming (catalogue.json), pizza par numéro, flamm par nom.
   Le n° 27 Sucuk suit le triangle de Freyming, comme les autres pizzas communes.

   Usage :
     node tools/build-forbach-options.cjs           réécrit menu.json
     node tools/build-forbach-options.cjs --check   n'écrit rien ; code de sortie 1 si le fichier diffère, si la photo
                                                    d'un produit manque, ou si une photo du dossier Forbach n'est
                                                    celle d'aucun produit (à l'écriture, ces photos de produits
                                                    retirés sont supprimées) */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { sharedOptions, ownerRules, readSources, alteredReceivedVisuals, REFERENCE, formatGroup, minimumPriceCents, nameList, slug } = require('./options-communes.cjs');
const { SLUGS, build: buildFreyming } = require('./build-freyming-catalogue.cjs');

const MENU = path.resolve(__dirname, '../web/assets/data/menu.json');
/* Groupes du dépliant Forbach, plus ancien, remplacés par les groupes communs. */
const SUPERSEDED = ['calzone', 'double-pate', 'extra-viande', 'extra-saumon', 'extra-legume', 'speciale-quatre'];
const NOTE = ' Options des pizzas et flamms (calzone, pâte épaisse, double pâte fromage, suppléments d’ingrédients) : alignées sur celles de Freyming, aux mêmes montants, par décision du propriétaire du 10 décembre 2026 (docs/carte-2026-12/reponses-proprietaire.json) ; écrites par tools/build-forbach-options.cjs, ne pas les modifier à la main.';
const NOTE_OWNER = ' Par décision du propriétaire du même jour (réponses A6, A7 et A10), la pizza n° 29 Spéciale (base sauce tomate ou crème, fromage, jusqu’à 3 ingrédients inclus, supplément au-delà), la marque « Viande halal » et trois noms (Pizza Nutella, Arancini, Poulet mariné) sont les mêmes qu’à Freyming ; eux aussi sont écrits par l’outil.';
/* la mention du minimum de commande suit le fichier de réponses (owner.delivery.minimumPhrase) */
const noteAnswers = (minimumPhrase) => ` Réponses A11 à B13 du même jour : les plats communs aux deux restaurants prennent les prix de Freyming, confirmés par le propriétaire (B1) ; le n° 27 est la Sucuk, avec le visuel fourni par le propriétaire (B5, message-c2) ; une seule ligne Tiramisu avec parfum au choix (B10) ; escalope parmigiana au prix de Freyming (B11) ; le pepperoni de la n° 1 est du saucisson (B13) ; frais de livraison par paliers, ${minimumPhrase} (B12, B13). Écrits par le même outil. tarifs_valides reste false ; la commande en ligne existante est celle d’ocadre.com (A12, secteurs[].espace_client).`;
const NOTE_ANSWERS_PATTERN = / Réponses A11 à B13 du même jour : .*?secteurs\[\]\.espace_client\)\./;
const PHOTO_DIR = 'assets/img/plats/forbach';
const WEB = path.resolve(__dirname, '../web');
const need = (condition, message) => { if (!condition) throw new Error(`Options de Forbach : ${message}`); };
const capital = (text) => text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
/* Affichage seulement : le dépliant Forbach imprime des capitales au milieu d'une composition (« Jambon, Champignons
   frais », « Crème fraîche, Lardons »). Après une virgule, l'initiale passe en minuscule, comme à Freyming. Aucun mot
   n'est ajouté, retiré ni déplacé ; un nom propre placé après une virgule arrête l'outil plutôt que d'être abîmé. */
const PROPER = /^(Parme|Saint|Nutella|Coca|Sprite|Fanta|Oasis|Ice|Orangina|O’Cadre)/;
const midSentenceCase = (text) => text.replace(/, (\p{Lu})(?=\p{Ll})/gu, (match, letter, offset) => { need(!PROPER.test(text.slice(offset + 2)), `nom propre après une virgule : ${text}`); return `, ${letter.toLocaleLowerCase('fr')}`; });

/* Fonction pure : menu.json (objet) -> menu.json avec les options communes. Idempotente. */
function apply(current, sources = readSources()) {
  const menu = structuredClone(current);
  const { catalogue } = sources;
  const shared = sharedOptions(sources);
  const owner = ownerRules(sources);
  const changes = [];
  const change = (champ, item, avant, apres) => changes.push({ champ, id: item.id, numero: item.numero ?? null, nom: item.nom, avant, apres });
  /* Carte de Freyming telle que son générateur l'écrit : source du n° 27 Sucuk et de la ligne « Tiramisu » (B5, B10). */
  const freyming = buildFreyming({ sources, template: current }).menu;
  const freymingItem = (ref) => { const found = freyming.categories.flatMap((category) => category.items).filter((item) => item.ref_carte === ref); need(found.length === 1, `produit de Freyming introuvable : ${ref}`); return found[0]; };

  /* B5 — n° 27 : la Sucuk de Freyming remplace la Carbo. La photo de la Carbo n'est jamais reprise : le visuel de
     la Sucuk est celui que le propriétaire a fourni (message-c2), rangé dans le dossier Forbach sous le slug du
     produit ; Freyming le copie, comme pour les autres plats communs. Ses options (format, préparation, suppléments) et sa marque halal sont écrites plus bas, comme pour toute pizza. */
  {
    const pizzas = menu.categories.find((category) => category.id === 'pizzas').items;
    const index = pizzas.findIndex((item) => item.numero === owner.number27.numero);
    need(index >= 0 && [owner.number27.retiredId, owner.number27.forbachId].includes(pizzas[index].id), 'n° 27 de Forbach');
    const model = freymingItem(owner.number27.product.id);
    need(model.numero === owner.number27.numero, 'n° 27 de Freyming');
    if (pizzas[index].id !== owner.number27.forbachId) change('produit', { id: owner.number27.forbachId, numero: model.numero, nom: model.nom }, `${pizzas[index].id} (${pizzas[index].nom})`, `${owner.number27.forbachId} (${model.nom})`);
    const formatKey = model.options.find((key) => /^fmt-/.test(key));
    if (!menu.options[formatKey]) menu.options[formatKey] = structuredClone(freyming.options[formatKey]);
    pizzas[index] = { id: owner.number27.forbachId, nom: model.nom, desc: model.desc, prix: model.prix, prix_min_cents: model.prix_min_cents,
      image: `${PHOTO_DIR}/${owner.number27.forbachId.replace(/^forbach--/, '')}.jpg`, image_alt: `${model.nom} — visuel d’illustration`, numero: model.numero, base: model.base,
      calzone_autorisee: model.calzone_autorisee, halal_carte: model.halal_carte, epice: model.epice, options: [formatKey], prix_formats: structuredClone(model.prix_formats) };
  }
  /* B10 — une seule ligne « Tiramisu », avec le parfum au choix imprimé à Freyming ; la ligne « Tiramisu Nutella » est retirée. */
  {
    const category = menu.categories.find((entry) => entry.id === 'desserts');
    const model = freymingItem(owner.desserts.tiramisu.product.id);
    const key = model.options.find((entry) => /^parfum-/.test(entry));
    need(key && model.options.length === 1, 'parfum du tiramisu de Freyming');
    const merged = new Map(SLUGS.map(([id, , forbachId]) => [id, forbachId]));
    const line = category.items.find((item) => item.id === merged.get(owner.desserts.tiramisu.product.id));
    need(line && line.image, 'ligne Tiramisu de Forbach');
    const before = category.items.length;
    category.items = category.items.filter((item) => item.id !== owner.desserts.tiramisu.retiredId);
    if (category.items.length !== before) change('produit', line, `${line.id} + ${owner.desserts.tiramisu.retiredId}`, `${line.id} (parfum au choix)`);
    menu.options[key] = structuredClone(freyming.options[key]);
    line.desc = model.desc;
    line.options = [key];
    category.sous_titre = nameList(category.items.map((item) => item.nom));
  }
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
    /* Le n° 27 de Forbach est, par décision du propriétaire, la Sucuk du dépliant Freyming (et plus la Carbo). */
    const found = catalogue.produits.filter((product) => (pizza
      ? product.categorie === 'pizza' && product.numero === item.numero && (product.id === owner.number27.product.id || (product.disponible.forbach && product.id !== owner.number27.replaced.id))
      : product.disponible.forbach && product.id === flammSources.get(item.id)));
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
  /* B1 — prix de Freyming pour un plat commun. « prix » : objet { format: euros } ou { unique: euros } du relevé. */
  const pricing = { alignes: [], inchanges: [], propres: [], formatsDifferents: [], formatsRepris: [] };
  const euros = (value) => Math.round(value * 100);
  const alignPrices = (item, product) => {
    const number27 = product.id === owner.number27.product.id;
    const target = number27 ? product.prix_par_secteur[REFERENCE] : owner.prices.aligned(product);
    if (owner.prices.adopted.has(product.id)) {
      /* b20 — formats imprimés différents, tailles de Freyming reprises à Forbach : le groupe « Format » du produit de
         Freyming remplace celui de Forbach, avec ses intitulés et ses prix. Rien d'autre ne change sur le produit. */
      const model = freymingItem(product.id);
      const key = model.options.find((entry) => freyming.options[entry].kind === 'format');
      const formatKey = (item.options || []).find((entry) => (menu.options[entry] || {}).kind === 'format');
      need(item.id === owner.prices.adopted.get(product.id) && key && formatKey && model.prix_formats.length === freyming.options[key].choix.length, `formats repris de Freyming : ${item.id}`);
      const before = Object.fromEntries(item.prix_formats.map((format) => [format.nom, format.prix]));
      menu.options[key] = structuredClone(freyming.options[key]);
      item.options = item.options.map((entry) => (entry === formatKey ? key : entry));
      item.prix_formats = structuredClone(model.prix_formats);
      item.prix = model.prix;
      const after = Object.fromEntries(item.prix_formats.map((format) => [format.nom, format.prix]));
      if (JSON.stringify(before) !== JSON.stringify(after)) change('formats', item, before, after);
      pricing.formatsRepris.push(item.id);
      aligned.add(item);
      return;
    }
    if (!target) {
      if (owner.prices.differing.includes(product.id)) pricing.formatsDifferents.push({ id: item.id, nom: item.nom, forbach: product.prix_par_secteur.forbach, freyming: product.prix_par_secteur[REFERENCE] });
      else pricing.propres.push(item.id);
      return;
    }
    const before = item.prix_formats ? Object.fromEntries(item.prix_formats.map((format) => [format.nom, format.prix])) : { unique: item.prix };
    const formatKey = (item.options || []).find((key) => (menu.options[key] || {}).kind === 'format');
    if (Object.keys(target).join() === 'unique') {
      need(!formatKey && !item.prix_formats, `format inattendu : ${item.id}`);
      item.prix = target.unique;
    } else {
      need(formatKey && item.prix_formats && item.prix_formats.length === Object.keys(target).length
        && menu.options[formatKey].choix.map((entry) => entry.formatKey).join() === Object.keys(target).join(), `formats de ${item.id}`);
      const key = formatGroup(menu.options, target);
      item.options = item.options.map((entry) => (entry === formatKey ? key : entry));
      item.prix_formats = item.prix_formats.map((format, index) => ({ nom: format.nom, prix: Object.values(target)[index] }));
      item.prix = Object.values(target)[0];
    }
    const after = item.prix_formats ? Object.fromEntries(item.prix_formats.map((format) => [format.nom, format.prix])) : { unique: item.prix };
    if (number27) pricing.repris = [item.id];
    else if (JSON.stringify(before) !== JSON.stringify(after)) { change('prix', item, before, after); pricing.alignes.push(item.id); }
    else pricing.inchanges.push(item.id);
    aligned.add(item);
  };
  const aligned = new Set();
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
        if (product) {
          ownerMarks(category, item, product); named.add(product.id); alignPrices(item, product);
          /* B11 mozzarella, B13 : composition complétée, le reste de la description (« · Avec pâtes… ») est gardé. */
          const [head, ...tail] = item.desc.split(' · ');
          const completed = product.composition_imprimee ? owner.composition(product.id, head) : head;
          if (completed !== head) { change('desc', item, item.desc, [completed, ...tail].join(' · ')); item.desc = [completed, ...tail].join(' · '); }
        } else if (!['pates', 'raviolis'].includes(category.id)) pricing.propres.push(item.id);
        /* Même libellé de marque dans les deux cartes, y compris pour un plat propre à Forbach. */
        if (item.halal_carte === true) item.halal_mention = owner.halal.label; else delete item.halal_mention;
        continue;
      }
      const product = leaflet(item, pizza);
      ownerMarks(category, item, product);
      named.add(product.id);
      alignPrices(item, product);
      /* B13 « Pepperoni (saucisson) » ; B9 (huile piquante) est déjà imprimé à Forbach. */
      { const completed = owner.composition(product.id, item.desc); if (completed !== item.desc) { change('desc', item, item.desc, completed); item.desc = completed; } }
      { const cased = midSentenceCase(item.desc); if (cased !== item.desc) { change('casse', item, item.desc, cased); item.desc = cased; } }
      need(!owner.spicy.has(product.id) || item.epice === true, `marque « épicé » attendue : ${item.id}`);
      if (item.halal_carte === true) item.halal_mention = owner.halal.label; else delete item.halal_mention;
      const triangle = product.disponible[REFERENCE] === true && product.calzone[REFERENCE] === true;
      const imposed = (product.format_impose || []).length > 0;
      /* alignPrices a pu remplacer le groupe « Format » : on relit la liste du produit, pas celle du début de boucle. */
      const kept = item.options.filter((key) => !replaced.has(key));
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
  /* Pâtes et raviolis à composer : un seul prix imprimé pour les trois dépliants, rien à aligner ; on le vérifie. */
  for (const [categoryId, baseId] of [['pates', 'pates'], ['raviolis', 'raviolis']]) {
    const base = catalogue.pates_fraiches.bases.find((entry) => entry.id === baseId);
    const items = menu.categories.find((category) => category.id === categoryId).items;
    need(items.length === 1 && base && items[0].prix === base.prix && !(base.par_secteur || {})[REFERENCE]?.prix, `prix des ${categoryId}`);
    pricing.inchanges.push(items[0].id);
  }
  /* b22 à b26 — pâtes : nom unique d'une forme (« Penne Rigate ») et d'une sauce, composition commune de Rustico
     (plus bas, avec les sauces), prix « 9,80 € + la sauce » vérifié. Les identifiants des choix ne changent pas. */
  {
    const base = catalogue.pates_fraiches.bases.find((entry) => entry.id === owner.pasta.baseId);
    const item = menu.categories.find((category) => category.id === base.id).items[0];
    need(item.options.includes('forme-pates') && item.prix_min_cents === owner.pasta.minimumCents, 'prix des pâtes : 9,80 € + la sauce');
    for (const shape of menu.options['forme-pates'].choix) {
      const printed = base.formes.filter((name) => slug(name) === shape.id);
      need(printed.length === 1, `forme de pâtes du relevé introuvable : ${shape.id}`);
      const name = owner.pasta.shape(printed[0]);
      if (shape.nom !== name) { change('nom', { id: `forme-pates/${shape.id}`, nom: shape.nom }, shape.nom, name); shape.nom = name; }
    }
    for (const entry of menu.categories.flatMap((category) => category.items)) {
      if (!entry.image_exemple || !(entry.options || []).includes('forme-pates')) continue;
      const example = owner.pasta.example(entry.image_exemple);
      if (example !== entry.image_exemple) { change('image_exemple', entry, entry.image_exemple, example); entry.image_exemple = example; }
    }
  }
  /* Groupes « Format » qui ne servent plus à aucun produit : retirés. Prix minimum des produits modifiés : recalculé. */
  const used = new Set(menu.categories.flatMap((category) => category.items.flatMap((item) => item.options || [])));
  for (const key of Object.keys(menu.options)) if (/^fmt-/.test(key) && !used.has(key)) delete menu.options[key];
  for (const item of menu.categories.flatMap((category) => category.items)) if (aligned.has(item) || (item.options || []).some((key) => /^parfum-/.test(key))) item.prix_min_cents = minimumPriceCents(item, menu.options);
  /* Cohérence : le groupe « Format » de chaque produit donne exactement ses « prix_formats ». */
  for (const item of menu.categories.flatMap((category) => category.items)) {
    const format = (item.options || []).map((key) => menu.options[key]).find((entry) => entry.kind === 'format');
    need(!format === !item.prix_formats && (!format || JSON.stringify(format.choix.map((entry) => euros(item.prix) + entry.priceDeltaCents)) === JSON.stringify(item.prix_formats.map((entry) => euros(entry.prix)))), `formats et prix incohérents : ${item.id}`);
  }
  need(pricing.formatsDifferents.length === owner.prices.differing.length && pricing.formatsRepris.length === owner.prices.adopted.size, 'plats communs aux formats différents');
  /* B12, B13 — barème de livraison par paliers, sans minimum ; A12, B3 : liens et horaires vérifiés. */
  owner.checkSectors(menu.secteurs);
  for (const sector of menu.secteurs) sector.livraison = owner.delivery.block();
  const { _commentaire, tarifs_valides: valid, frais_livraison_valides: _fees, mention_prix: _notice, ...others } = menu;
  for (const key of Object.keys(menu)) delete menu[key];
  Object.assign(menu, { _commentaire, tarifs_valides: valid, frais_livraison_valides: owner.delivery.confirmed, mention_prix: owner.notices.forbach, ...others });
  menu.source_carte.note = `Carte de Forbach. Depuis le ${owner.frenchDate}, les plats communs aux deux restaurants sont aux prix de la carte de Freyming, confirmés par le propriétaire (réponse B1, docs/carte-2026-12/reponses-proprietaire.json) ; les plats vendus seulement à Forbach gardent le prix du dépliant Forbach.`;
  menu.source_carte.prix_confirmes_le = owner.prices.date;
  need([...owner.names.keys()].every((id) => named.has(id)), 'nom unique sans produit à Forbach');
  /* Sauces des pâtes : même note « viande halal » qu'à Freyming quand un des deux dépliants imprime l'étoile. */
  for (const sauce of menu.options['sauce-pates'].choix) {
    const found = catalogue.pates_fraiches.sauces.filter((entry) => entry.id === `sauce-${sauce.id}` && entry.disponible.forbach);
    need(found.length === 1, `sauce du relevé introuvable : ${sauce.id}`);
    const name = owner.pasta.sauceName(found[0]);
    if (name && sauce.nom !== name) { change('nom', { id: `sauce-pates/${sauce.id}`, nom: sauce.nom }, sauce.nom, name); sauce.nom = name; }
    let notes = (sauce.description || '').split(' · ').filter((note) => note && note !== owner.halal.label);
    /* b24, b25 : la composition affichée (imprimée, ou une composition commune précédente) laisse la place à la
       composition commune du fichier de réponses. La seule autre note d'une sauce de Forbach est la marque halal,
       déjà écartée : au plus une note reste, et c'est la composition. */
    const detail = owner.pasta.sauceDetail(found[0]);
    if (detail) {
      need(notes.length <= 1, `composition de la sauce ${sauce.id} : une seule note attendue`);
      const before = notes.join(' · ');
      notes = [capital(detail)];
      if (before !== notes[0]) change('description', { id: `sauce-pates/${sauce.id}`, nom: sauce.nom }, sauce.description, notes[0]);
    }
    if (owner.halal.ofSauce(found[0])) notes.push(owner.halal.label);
    if (notes.length) sauce.description = notes.join(' · '); else delete sauce.description;
  }
  /* Réponse A9 : le délai minimum confirmé est bien celui de la carte. Réponse A8 : aucun allergène publié. */
  /* SMS sans réponse du propriétaire (fin de A12) : le dernier écran propose l'appel, pas le SMS. Freyming reprend ce bloc. */
  menu.commande.sms_commande = owner.ordering.sms;
  need(menu.commande.delai_preparation_min === owner.delaiMinimumMin, 'délai minimum de commande différent de la réponse du propriétaire');
  need(menu.categories.every((category) => category.items.every((item) => item.allergens === undefined)), 'allergènes : aucune liste fournie par le propriétaire');
  menu._commentaire = menu._commentaire.replace(NOTE_ANSWERS_PATTERN, '').replace(NOTE_OWNER, '').replace(NOTE, '') + NOTE + NOTE_OWNER + noteAnswers(owner.delivery.minimumPhrase);
  need(menu.tarifs_valides === false, 'tarifs_valides doit rester false');
  return { menu, text: JSON.stringify(menu, null, 2) + '\n', changes, pricing };
}

if (require.main === module) {
  const current = fs.readFileSync(MENU, 'utf8');
  const { text, changes, menu, pricing } = apply(JSON.parse(current));
  /* Photo du dossier Forbach qui n'est celle d'aucun produit (produit retiré : Carbo, Tiramisu Nutella) : signalée par --check, supprimée à l'écriture. */
  const photoDir = path.join(WEB, PHOTO_DIR);
  const expected = new Set(menu.categories.flatMap((category) => category.items).filter((item) => item.image).map((item) => { need(item.image.startsWith(`${PHOTO_DIR}/`), `photo de ${item.id}`); return path.basename(item.image); }));
  const orphans = fs.readdirSync(photoDir).filter((name) => !expected.has(name));
  const missing = [...expected].filter((name) => !fs.existsSync(path.join(photoDir, name)));
  need(!missing.length, `photo introuvable dans ${PHOTO_DIR} : ${missing.join(', ')}`);
  /* Visuels envoyés par le propriétaire (message-c2) : le contenu publié est celui dont l'empreinte est consignée. */
  const altered = alteredReceivedVisuals(readSources().answers, WEB, 'forbach--');
  need(!altered.length, `visuel fourni par le propriétaire modifié ou absent (empreinte de reponses-proprietaire.json) : ${altered.join(', ')}`);
  /* b21 : la phrase de paiement de la page Livraison est celle du fichier de réponses (comparée, ou écrite). */
  const payment = ownerRules().payment;
  if (process.argv.includes('--check')) {
    if (current !== text || orphans.length || !payment.page()) { console.error('menu.json, les photos de Forbach ou la phrase de paiement de livraison.html ne sont plus à jour, relancer node tools/build-forbach-options.cjs'); process.exit(1); }
  } else {
    fs.writeFileSync(MENU, text);
    payment.page({ write: true });
    for (const name of orphans) fs.rmSync(path.join(photoDir, name));
  }
  const items = menu.categories.filter((category) => ['pizzas', 'flamms'].includes(category.id)).flatMap((category) => category.items);
  console.log(JSON.stringify({ produits: items.length, calzone: items.filter((item) => item.calzone_autorisee).length, halal: items.filter((item) => item.halal_carte).length, prix: { alignes: pricing.alignes.length, communsDejaAuMemePrix: pricing.inchanges, propresAForbach: pricing.propres, formatsDifferents: pricing.formatsDifferents, formatsReprisDeFreyming: pricing.formatsRepris }, modifications: changes }, null, 1));
}

module.exports = { apply, MENU, SUPERSEDED };
