# Ô Cadre — projet fusionné, design « Le Carré »

Le projet fusionné adopte le nouveau design fourni : fond brun `#241a18`, crème `#f4efe6`, rouge `#e0211a`, titres Mona Sans et Playfair Display, cadres concentriques, photos cadrées et boutons rectangulaires. La feuille principale est `web/assets/css/ocadre.css` ; le compte et l’application native reprennent cette direction.

La piste 1 du logo modernisé est intégrée aux huit pages et à l’application : logo agrandi d’environ 15 %, fond transparent et contraste adapté aux sections claires du site. Ses déclinaisons pour l’icône iOS, le navigateur et les favoris iPhone sont incluses. Les formats et limites de vérification sont détaillés dans [LOGO.md](LOGO.md).

Le projet réunit :

- `web/` : nouveau site « Le Carré » et commande enrichie, avec compte, favoris, profil, adresses et suivi des commandes.
- `ios/` : application SwiftUI harmonisée avec le nouveau design, logo et photos embarqués, mêmes fonctions et même API.
- `server/` : API NestJS/PostgreSQL commune, catalogue, authentification, commandes, administration et intégration Stripe.
- `tests/` : vérifications du client web et parcours avec API simulée.

La carte de Forbach comprend 76 produits (les deux menus fournis, puis les réponses du propriétaire du 10 décembre 2026 : n° 27 Sucuk à la place de la Carbo, une seule ligne Tiramisu), avec leurs formats et compositions ; depuis le 10 décembre 2026, par décision du propriétaire, ses options de pizzas et flamms (calzone, pâte épaisse, double pâte fromage, suppléments) sont celles de Freyming, aux mêmes montants. La carte de Freyming comprend 75 produits : les 74 transcrits du dépliant Freyming publié par le restaurant et la mousse au chocolat ajoutée par le propriétaire ; ses prix ont été confirmés le 10 décembre 2026 et s’appliquent aussi, à Forbach, aux plats communs aux deux cartes : voir [CARTE-FREYMING.md](CARTE-FREYMING.md). Les frais de livraison suivent un barème par paliers commun aux deux restaurants (5 € sous 25 € de commande, puis 4 €, 3 €, 2 €, offerte dès 40 €), sans minimum de commande à ce jour. Tant que la commande n’est pas ouverte ici, un bouton « Commander sur ocadre.com » renvoie au service de commande existant du restaurant. Les 76 produits Forbach et les 75 produits Freyming possèdent une image d’illustration, soit 151 photos également embarquées dans l’application ; jusqu’au 10 décembre 2026, cinq plats (la Sucuk n° 27 dans les deux restaurants et trois plats propres à Freyming) n’avaient pas de photo et n’en empruntaient aucune : le propriétaire a envoyé ces images ce jour-là, avec une Pizza Nutella carrée qui remplace l’ancien visuel rond (`docs/carte-2026-12/reponses-proprietaire.json`, message-c2), et plus aucun plat n’est sans photo. Les photos se chargent à la demande ; les plats à composer et les boissons au choix présentent un exemple. Les détails et limites figurent dans [CARTE-FORBACH.md](CARTE-FORBACH.md) et [PHOTOS.md](PHOTOS.md). La galerie, les originaux et les prompts sont livrés séparément avec les visuels.

Les effets de verre dépoli, particules, fonds lumineux, typographie animée et morphing de la pizza sont intégrés dans `ambiance.css` et `ambiance.js`. Un bouton permet de réduire les effets ; le réglage système est prioritaire. La page [livraison](web/livraison.html) montre les deux rayons de **15 km à titre indicatif**, en attente de confirmation du restaurant. Sa recherche porte sur les centres de communes ; elle ne valide ni ne bloque une commande. Voir [DESIGN-ANIME-LIVRAISON.md](DESIGN-ANIME-LIVRAISON.md).

## Voir le site

Utiliser Node.js 24.15 ou plus récent (ou 22.22.2 dans la branche 22). Sous Windows, double-cliquer sur `Apercu.cmd` : le navigateur s’ouvre lorsque le serveur est prêt. Si le site est déjà lancé, cette instance est réutilisée. Si le port appartient à un autre service, le lanceur s’arrête avec une explication. On peut aussi lancer, depuis ce dossier :

```sh
npm run preview
```

Cet aperçu fonctionne sans installation de dépendances et permet de consulter le site et de préparer un panier. Les fonctions de compte et les commandes avec suivi demandent le serveur commun. En son absence, le site indique que le récapitulatif doit être transmis au restaurant et conserve le panier. L’ouverture directe des fichiers HTML ne suffit pas pour charger la carte.

## Lancer le projet complet

Suivre [server/README.md](server/README.md) pour configurer PostgreSQL et `server/.env`, installer les dépendances, initialiser le catalogue et démarrer le serveur. Le site et l’API sont alors accessibles sur <http://localhost:3000>. Aucun compte, mot de passe administrateur ou secret Stripe n’est livré.

Les deux restaurants en activité sont Forbach et Freyming (identifiant technique stable `merlebach`). `web/assets/data/menu.json` contient les 76 produits Forbach dans 9 catégories ; `menu-autres.json` contient les 75 produits Freyming (`freyming--…`), généré par `node tools/build-freyming-catalogue.cjs` à partir du relevé du dépliant et des réponses datées du propriétaire, soit 151 produits au total. Les groupes d’options communs aux deux cartes sont écrits par `tools/options-communes.cjs` ; `node tools/build-forbach-options.cjs` les reporte dans `menu.json` et y applique les réponses datées du propriétaire (prix de Freyming pour les plats communs, n° 27, desserts, compositions, barème de livraison) ; les plats vendus seulement à Forbach gardent leur prix. Pour une base existante, appliquer d’abord `npx prisma migrate deploy`, puis `npm run db:seed` dans `server/` après sauvegarde. La fermeture est une désactivation : aucun historique n’est supprimé. Voir [RESTAURANTS.md](RESTAURANTS.md). Les comptes, favoris, adresses et commandes sont stockés côté serveur et sont partagés entre le site et iOS. Le panier en cours reste propre à chaque appareil. Le serveur recalcule les prix et valide les options ainsi que les créneaux.

Pour iOS, suivre [ios/README.md](ios/README.md). Xcode et XcodeGen sur Mac sont nécessaires. `API_BASE_URL` contient uniquement l’origine du serveur, sans `/api`. Pour un iPhone physique, renseigner l’adresse réseau accessible et adapter `APP_ORIGIN` côté serveur avant le seed afin que les photos soient accessibles aussi depuis l’iPhone. La signature Apple et le domaine HTTPS de production restent à renseigner.

## Avant ouverture au public

Les prix et coordonnées fournis dans Whitelist sont indicatifs. Les commandes sont fermées par défaut. Après validation par le restaurant, activer les réglages décrits dans le guide serveur. Stripe nécessite ses clés, un webhook et une recette en mode test. Un retour de paiement ne suffit pas à déclarer une commande payée : son état vient du serveur.

Le formulaire de demande de devis de `contact.html` n’est relié à aucun service d’envoi : tant que c’est le cas, la page affiche à sa place un panneau « Par téléphone pour l’instant » avec les deux numéros.

> **Note du 10 décembre 2026.** À la demande du propriétaire (« retire l'avis google », puis le choix « Retirer tous les avis »), la page `avis.html`, la note et les témoignages ont été retirés du site, avec le formulaire d’avis. Le site compte désormais **sept pages** (les mentions « huit pages » de ce document décrivent les contrôles d’avant ce retrait). Il ne reste qu’un formulaire, la demande de devis de `contact.html`, toujours remplacé par le panneau « Par téléphone pour l’instant ». Les avis pourront revenir quand il aura des chiffres à jour ; détail dans `docs/carte-2026-12/reponses-proprietaire.json` (décisions `avis`, `formulaires`, `mentions_legales`, `questions_de_carte`).

## Vérifications

Le [rapport de sécurité](AUDIT-SECURITE.md) décrit les corrections et leurs limites : droits administrateur, sessions web révocables, CSRF, commandes idempotentes, réservations atomiques des créneaux, vérification Stripe, CSP et dépendances.

Validation la plus récente (options communes aux deux restaurants, 10 décembre 2026) : build serveur, 89 tests serveur, 26 tests client/aperçu/sécurité/catalogue public et 52 tests DOM ; contrôle statique iOS des 77 + 74 produits et des 147 copies de photos ; sur une base PostgreSQL locale jetable, migrations, double seed, `catalogue.postgres.cjs` (12 tests) et `restaurant-lifecycle.postgres.cjs` (1 test). `auth.postgres.cjs` et `orders.postgres.cjs`, non concernés, n’ont pas été relancés ; Prisma validate non plus. Les validations des cycles précédents sont conservées dans les rapports associés ; aucun nouvel audit npm complet n’est revendiqué ici. Après les réponses A6 à A10 et leur vérification (10 décembre 2026 : aucun supplément facturé sur la n° 29 Spéciale tant qu’une place d’ingrédient inclus est libre, lignes de panier par identifiants de choix, légende de la photo) : build serveur, 94 tests serveur, 31 tests client/aperçu/sécurité/catalogue public et 61 tests DOM ; contrôle statique iOS inchangé (XCTest non exécuté) ; sur une base PostgreSQL locale jetable, migrations, double seed, `catalogue.postgres.cjs` (13 tests), `restaurant-lifecycle.postgres.cjs` (1 test), `auth.postgres.cjs` et `orders.postgres.cjs` (11 tests). Après les réponses A11 à B13 (10 décembre 2026 : prix de Freyming pour les plats communs, n° 27 Sucuk, desserts, barème de livraison par paliers, bouton « Commander sur ocadre.com ») : build serveur, 112 tests serveur, 38 tests client/aperçu/sécurité/catalogue public et 68 tests DOM ; contrôle statique iOS des 76 + 75 produits et des 146 copies de photos (XCTest et compilation non exécutés) ; sur une base PostgreSQL locale jetable, migrations (dont `20261210120000_delivery_fee_tiers`), double seed, `catalogue.postgres.cjs` (14 tests), `restaurant-lifecycle.postgres.cjs` (1 test), `auth.postgres.cjs` et `orders.postgres.cjs` (12 tests). Après la réponse b20 (10 décembre 2026 : Pizza Nutella en trois tailles à Forbach, formats du dépliant de Freyming) : build serveur, 113 tests serveur, 39 tests client/aperçu/sécurité/catalogue public et 70 tests DOM ; contrôle statique iOS inchangé (76 + 75 produits, 146 copies de photos ; XCTest et compilation non exécutés) ; sur une base PostgreSQL locale jetable, migrations, double seed, `catalogue.postgres.cjs` (14 tests), `restaurant-lifecycle.postgres.cjs` (1 test), `auth.postgres.cjs` et `orders.postgres.cjs` (12 tests). Après les réponses b21 à b26 (10 décembre 2026 : carte bancaire acceptée en livraison, « Penne Rigate », sauce « Poulet mariné crème champignons », composition commune de la sauce Rustico avec « pignons de pin », prix des pâtes à 9,80 € + la sauce confirmé) : build serveur, 113 tests serveur, 41 tests client/aperçu/sécurité/catalogue public et 72 tests DOM ; contrôle statique iOS inchangé (76 + 75 produits, 146 copies de photos ; XCTest et compilation non exécutés) ; sur une base PostgreSQL locale jetable, migrations, double seed, `catalogue.postgres.cjs` (14 tests), `restaurant-lifecycle.postgres.cjs` (1 test), `auth.postgres.cjs` et `orders.postgres.cjs` (12 tests) ; contrôle dans l’aperçu avec Chromium aux deux restaurants (fiche des pâtes, ligne de panier, phrase de la page Livraison). Les deux outils `--check` comparent aussi la phrase de paiement de `web/livraison.html` à celle du fichier de réponses. Passe de finition du 10 décembre 2026 (textes, en-tête, fiche produit, panier, formulaires, page livraison) : build serveur, 113 tests serveur, 41 tests client/aperçu/sécurité/catalogue public et 72 tests DOM, contrôles `--check` des deux générateurs de catalogue et contrôle statique iOS (151 produits, 146 photos, 5 sans photo) ; les tests PostgreSQL n’ont pas été relancés. Visuels fournis par le propriétaire le 10 décembre 2026 (Sucuk dans les deux restaurants, flamm Carbo, salade Parisienne, Lambrusco, Pizza Nutella carrée ; `docs/carte-2026-12/reponses-proprietaire.json`, message-c2) : build serveur, 113 tests serveur, 41 tests client/aperçu/sécurité/catalogue public et 73 tests DOM, contrôles `--check` des deux générateurs et contrôle statique iOS (151 produits, 151 photos, aucun plat sans photo) ; `catalogue.postgres.cjs` et les cas XCTest ont été mis à jour sans être exécutés (ni PostgreSQL ni Xcode ici).

Les effets et la nouvelle page livraison ont reçu des contrôles statiques et DOM ; les huit pages, leurs 132 références locales, les 43 ressources distinctes en HTTP et les photos iOS étaient conformes lors de ce contrôle (cycle précédent, avant la carte de Freyming). Les nouveaux canvas et les contours historiques sont plafonnés, et le bouton de réduction arrête leurs boucles. La vérification visuelle de cette dernière version est limitée par un blocage du navigateur intégré (délais CDP), malgré les réponses HTTP 200 du site et de la galerie.

Les tests utilisent des comptes fictifs et une base isolée ; aucun paiement Stripe réel n’a été exécuté. iOS a reçu des correctifs ciblés et une vérification statique, mais reste à compiler et tester sur Mac/Xcode.

Pour relancer les contrôles :

Les parcours DOM demandent Node.js 22.22.2 ou 24.15.0 au minimum dans leur branche respective, ou une version majeure ultérieure compatible.

```sh
npm test
npm --prefix tests/dom ci
npm run test:dom
npm --prefix server test -- --runInBand
npm --prefix server run build
node tools/build-freyming-catalogue.cjs --check
node tools/build-forbach-options.cjs --check
node ios/Scripts/verify-catalogue.cjs
```

Les CSV de whitelist de portefeuilles, sans lien avec le restaurant, et les anciens outils de démonstration n’ont pas été intégrés au projet livré. Les archives d’origine sont conservées intactes.
