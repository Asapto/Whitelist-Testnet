# Serveur commun Ô Cadre

API NestJS du site et de l’application iOS : site `/`, API `/api`, images `/static`. Le design reste « Le Carré ».

## Démarrage local

Utiliser Node.js 24.15 ou plus récent (ou 22.22.2 dans la branche 22) et PostgreSQL 16 ou plus. Depuis ce dossier :

```powershell
Copy-Item .env.example .env
npm ci
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Reporter le résultat dans `JWT_SECRET`, renseigner `DATABASE_URL`, puis pour une base neuve :

```powershell
npm run db:generate
npx prisma migrate deploy
npm run db:seed
npm run build
npm run start:prod
```

Avec Docker, `docker compose up -d` démarre uniquement PostgreSQL local. Le serveur écoute par défaut sur `127.0.0.1:3000`. `APP_ORIGIN` doit correspondre exactement à l’origine du site. Le web et l’API utilisent la même origine ; placer un reverse proxy devant l’API pour un hébergement séparé.

En production, définir `NODE_ENV=production`, `APP_ORIGIN=https://votre-domaine` et des identifiants propres à l’hébergement. Le TLS est assuré par l’hébergement/reverse proxy. Swagger est désactivé en production. Configurer `TRUST_PROXY_HOPS` uniquement selon le nombre réel de proxys de confiance ; ne pas faire confiance arbitrairement aux en-têtes transmis par Internet. `HOST=0.0.0.0` ne sert que si l’architecture réseau choisie exige une écoute hors boucle locale.

## Base existante et migrations

Les quatre migrations livrées créent le schéma initial, ajoutent les sessions web et les clés de reprise de commande, les formats et suppléments de la carte complète, puis les affectations de produits par restaurant. Elles ont été appliquées sur une base locale neuve et comparées au schéma Prisma sans différence.

Pour une base existante déjà créée avec `db:push`, sauvegarder et comparer son schéma avant toute application. Si elle correspond exactement au schéma initial livré, enregistrer cette base de référence avec `npx prisma migrate resolve --applied 00000000000000_initial`, puis appliquer la migration de sécurité avec `npx prisma migrate deploy`. Si le schéma diffère, préparer une migration adaptée et la vérifier sur une copie. `db:push` reste un outil de développement ; ne pas l’utiliser comme stratégie de migration d’une base de production.

**Mise en production du barème de livraison (10 décembre 2026) : deux étapes obligatoires, dans cet ordre.** `npx prisma migrate deploy`, puis `npm run db:seed`. La migration `20261210120000_delivery_fee_tiers` seule ne change aucun montant : une base existante garde, sous forme de barème à deux paliers, ses anciens frais et son ancien seuil (valeurs de travail : 2,50 €, gratuit dès 30 €) ainsi que son ancien minimum de 15 €, et `GET /api/restaurants` les renverrait tels quels au site. C’est le seed qui enregistre le barème du propriétaire (5 €, 4 €, 3 €, 2 €, offerte dès 40 €), retire le minimum et écrit les nouveaux prix. Ne pas ouvrir le service entre les deux étapes ; contrôler ensuite `deliveryFeeTiers` et `minimumDeliveryCents` dans la réponse de `GET /api/restaurants`.

## Sessions et autorisations

Le site utilise `/api/auth/web/signup`, `/login`, `/session` et `/logout` : cookie opaque HttpOnly, SameSite Strict, Secure en production, hash stocké en base, expiration deux heures, révocation à la déconnexion. Les modifications demandent une origine autorisée et un jeton CSRF. Aucun JWT de connexion web n’est conservé dans le navigateur.

L’application native garde `/api/signup`, `/api/auth/login` et le bearer JWT HS256 (émetteur/audience vérifiés, validité sept jours). Les anciens jetons sans ces informations demandent une nouvelle connexion. Ils n’ont pas de révocation individuelle anticipée ; une évolution vers des sessions mobiles révocables est à prévoir si cette exigence est nécessaire.

Un compte restaurant reçoit son droit `isAdmin` uniquement en base, après vérification par l’opérateur. Une inscription avec une adresse figurant dans une variable d’environnement ne donne aucun droit administrateur. Les mots de passe sont hachés avec bcrypt ; les entrées, tailles et identifiants sont validés.

Les limites de requêtes sont actives par instance : connexion 10/10 min/IP, inscription 5/h/IP, lectures API 300/min/IP, écritures 60/min/IP. Un déploiement avec plusieurs instances doit mutualiser ces limites via un stockage ou une passerelle adaptés. Le webhook Stripe est traité séparément et vérifie sa signature.

## Catalogue, commandes et Stripe

`../web/assets/data/menu.json` contient les 76 produits de Forbach dans 9 catégories (carte transcrite, puis réponses du propriétaire du 10 décembre 2026 : prix de Freyming pour les plats communs, n° 27 Sucuk, une seule ligne Tiramisu). Ils s’appliquent uniquement à Forbach et utilisent des IDs `forbach--<produit>`. `../web/assets/data/menu-autres.json` contient les 75 produits de la carte de Freyming (IDs `freyming--<produit>`), générés depuis le relevé de son dépliant et les réponses du propriétaire (voir `../CARTE-FREYMING.md`). Le seed importe l’union de 151 produits et affecte `restaurantIds: ["forbach"]` aux premiers, `["merlebach"]` aux seconds ; les 44 anciens produits provisoires de Freyming, absents du catalogue, sont masqués (`isAvailable: false`) sans être supprimés. Une table `priceDeltaByFormat` doit couvrir chaque format du produit, sauf les formats que le choix déclare dans `unavailableFormats` : le choix n’y est pas proposé et le serveur refuse la sélection. Depuis le 10 décembre 2026, plus aucune des deux cartes ne déclare de format indisponible (le propriétaire a donné le montant du calzone et de la pâte épaisse en 40x60 cm) ; le mécanisme reste, vérifié sur des données d’essai. Les groupes d’options des pizzas et flamms (préparation, double pâte fromage, suppléments d’ingrédients) sont identiques dans les deux catalogues, par décision du propriétaire (`../CARTE-FORBACH.md`). Un format oublié sans cette déclaration, ou une clé qui n’est le format d’aucun produit, fait échouer l’import avant toute écriture. `unavailableFormats` n’est lu qu’à l’import : en base, seule l’absence de la clé compte. Un produit sans photo reçoit `imageUrl: null` ; un produit retiré du catalogue perd aussi son `imageUrl` (son fichier a pu quitter le site), alors que les lignes de commandes passées gardent leur instantané. Une catégorie est partagée par les deux restaurants : son sous-titre n’est enregistré que si les deux catalogues écrivent le même, sinon `description` vaut `null` et le site affiche celui de son fichier local ; son nom reste celui de Forbach. La migration de fermeture conserve les restaurants et commandes historiques, marque le site fermé `isActive: false`, et le seed ne le recrée pas. Les parcours publics et les nouvelles commandes acceptent uniquement les restaurants actifs. Après modification, exécuter les migrations puis `npm run db:seed`. Les images utilisent `APP_ORIGIN` ; refaire le seed après changement de domaine. Les prix, coordonnées et allergènes doivent être validés par le restaurant.

Le contrôle `NODE_ENV=test node --test test/restaurant-lifecycle.postgres.cjs` exige une base PostgreSQL locale vide nommée `ocadre_menu_audit_closed_<suffix>`, indiquée par `DATABASE_URL`. Il applique les migrations, crée une commande historique avant la fermeture, lance le seed deux fois puis vérifie la conservation de cette commande, les deux restaurants publics, le nombre de produits des deux catalogues et les refus de carte, créneaux et nouvelle commande pour le site fermé. Il refuse toute base déjà remplie. Ce contrôle ne doit pas viser une base de production.

Le seed valide les deux JSON avant toute écriture. Les groupes `options` d’un produit remplacent ceux de sa catégorie, y compris une liste vide. Les anciens choix texte restent acceptés et sont normalisés. Les groupes et choix conservent les IDs explicites `produit--groupe--choix` ; les IDs dépassant 100 caractères reçoivent un suffixe déterministe. Un produit absent de l’union est désactivé sans supprimer ses commandes ou leurs instantanés. `GET /api/menu?restaurantId=forbach` renvoie les produits disponibles de ce restaurant et masque les catégories vides. Forbach est le restaurant par défaut ; un ID inconnu est refusé. `OrdersService` refuse également un produit disponible affecté à un autre restaurant : le filtre d’affichage seul ne fait pas foi.

Les groupes de format ont `kind: "format"` et imposent exactement un choix avec `formatKey`. Un supplément `priceDeltaByFormat` remplace `priceDeltaCents` selon ce format ; une clé absente est refusée. Le prix d’un format est un supplément à la base, ajouté une seule fois. La DB reste l’autorité des montants et des combinaisons : les choix inconnus, les minimums et maximums non respectés sont refusés. Une ligne accepte au maximum 50 IDs de choix distincts. Calzone et double pâte sont autorisées uniquement si le produit porte ces choix. Les pâtes/raviolis exigent forme/farce, sauce et fromage inclus ; un deuxième fromage facultatif coûte 50 centimes. La Spéciale (n° 29) impose une base (sauce tomate ou crème, sans supplément) et accepte zéro à trois ingrédients inclus, les suivants étant des suppléments payants (réponse du propriétaire du 10 décembre 2026) ; tant qu’une place incluse est libre, un supplément payant portant le nom d’un ingrédient inclus non coché est refusé (« fait partie des ingrédients inclus encore disponibles »), règle déduite des groupes persistés (groupe gratuit plafonné), sans colonne supplémentaire ; la Nutella de Forbach impose un à trois fruits.

L’API expose aussi `minimumPriceCents`, `priceFormats`, `menuNumber` et `halalOnMenu` (marque « viande halal » de la carte, commune aux deux restaurants depuis la réponse du propriétaire du 10 décembre 2026 ; aucun organisme de certification). Ces champs restent informatifs : aucun prix client ou minimum affiché ne remplace le calcul serveur.

Chaque produit possède désormais son propre chemin `image` sous `assets/img/plats/`. Le seed l’enregistre dans `Product.imageUrl` ; un article sans photo individuelle a `imageUrl` nul, sans repli sur la photo de la catégorie (aucun article n’est dans ce cas depuis le 10 décembre 2026). La synchronisation du catalogue met à jour les URL d’une base existante ; aucune base réelle n’a été modifiée lors de la préparation des visuels.

**Frais de livraison.** Chaque restaurant porte un barème `deliveryFeeTiers` (`[{ fromCents, feeCents }]`, bornes croissantes, première borne à 0, borne basse incluse) et un minimum `deliveryMinimumCents` (0 à ce jour). Le seed les lit dans `secteurs[].livraison` (`paliers` en euros, `minimum`) des deux catalogues ; un catalogue qui porterait encore les anciennes clés `frais` ou `gratuite_des` est refusé avant toute écriture. `OrdersService` lit le palier sur le sous-total des plats, options et suppléments compris, avant frais (`src/common/delivery-fee.ts`) : même montant et mêmes bornes que `web/assets/js/order.js`. Un barème enregistré invalide refuse la commande en livraison, sans jamais deviner un montant. `GET /api/restaurants` renvoie `deliveryFeeTiers` et `minimumDeliveryCents` ; les anciens champs `deliveryFeeCents` et `freeDeliveryFromCents` du restaurant n’existent plus (la migration `20261210120000_delivery_fee_tiers` convertit chaque ligne en barème équivalent sans changer de montant ; le seed enregistre ensuite le barème du propriétaire du 10 décembre 2026 pour les deux restaurants ouverts). Le champ `deliveryFeeCents` d’une commande est inchangé.

`GET /api/settings` renvoie `{tarifsValides, ordersEnabled, paymentsEnabled}`. Les commandes restent fermées par défaut. Après validation, définir `PRICES_VALIDATED=true` (ou `tarifs_valides` dans le catalogue) et `ORDERS_ENABLED=true`.

Le serveur recalcule les prix, vérifie les options et réserve le créneau dans une transaction PostgreSQL. `clientRequestId`, UUID v4, permet de reprendre une demande après perte de réponse : même identifiant et même contenu renvoient la même commande ; un contenu différent est refusé. Les clients mis à jour envoient cette clé. Elle reste facultative pour les anciens clients, qui ne bénéficient donc pas de cette garantie.

Stripe demande ses clés de test et un webhook signé sur `/api/webhooks/stripe`. L’inscription automatique de webhooks est désactivée. Le web appelle `POST /api/orders/:id/checkout?client=web`, iOS utilise `client=ios`. Le montant, la devise et les identifiants de paiement sont vérifiés avant de marquer une commande payée. Un retour de navigateur ou un statut de contestation ne vaut pas confirmation. Annuler une commande déjà payée ne déclenche pas automatiquement un remboursement ; ce traitement reste à effectuer dans Stripe.

Le formulaire de demande de devis (`web/contact.html`) n’est relié à aucun service d’envoi ; la page affiche à sa place les numéros de téléphone tant qu’un service n’est pas configuré.

> Note du 10 décembre 2026 : la page des avis et son formulaire ont été retirés du site à la demande du propriétaire ; il ne reste que le formulaire de demande de devis (`web/contact.html`), toujours non relié. Aucune route du serveur ne concernait les avis.

## Contrôles

```powershell
npm test -- --runInBand
npm run build
npm audit
npm audit --omit=dev
```

Les tests PostgreSQL supplémentaires s’exécutent uniquement avec `NODE_ENV=test` et une base locale dédiée nommée `ocadre_audit` dans `DATABASE_URL` (secret JWT de test requis) :

```powershell
node --test test/auth.postgres.cjs test/orders.postgres.cjs
```

Ils créent des données fictives et les nettoient. Ils ne doivent pas être dirigés vers une base métier. Aucun appel de paiement réel n’est effectué. Voir le [rapport d’audit](../AUDIT-SECURITE.md) pour les résultats et les limites restantes.

Le contrôle de la carte complète utilise une base locale jetable distincte, nommée `ocadre_menu_audit` ou `ocadre_menu_audit_<suffixe>`, après migrations et seed du catalogue canonique :

```powershell
node --test test/catalogue.postgres.cjs
```

Ce contrôle vérifie les 76 produits de Forbach et les produits de Freyming, des commandes Freyming avec leurs options enregistrées (calzone et pâte épaisse à + 1 € / + 2 € / + 2 € en 29, 40 et 40x60 cm), le calzone de Forbach selon les triangles du dépliant Freyming, les sous-titres de catégories, l’isolation des menus et des commandes, les formats imprimés, suppléments par format, choix obligatoires, métadonnées API, restrictions et montants de commande persistés, dont une sélection de 43 options. Il exige `NODE_ENV=test` et n’appelle aucun service de paiement.
