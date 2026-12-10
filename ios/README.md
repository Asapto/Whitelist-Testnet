# Application iOS O'Cadre — Le Carré

L'application native conserve les fonctions de l'archive : restaurants, carte et options, panier, connexion/inscription, favoris, profil, adresses, commandes, administration des commandes et paiement Stripe.

La direction artistique reprend le nouveau design « Le Carré » : brun sombre #241a18, noir #0f0d0d, crème #f4efe6, rouge #e0211a et accent #ff5346. Le rouge #a8120f est réservé aux textes et contrôles sur fond clair. Les titres sont en SF condensée et serrée, avec une seconde voix Georgia, repli natif pour Playfair Display ; aucune police externe n'est téléchargée par l'application. Les boutons sont rectangulaires à rayon 8, les cartes à rayon 10, et le hero reprend « Chez O’Cadre, la pizza est carrée » avec ses cadres concentriques. Huit photos du nouveau dossier `cadres/` sont embarquées avec le logo dans Assets.xcassets. Les photos du hero sont limitées à 220/280 points et celles des fiches à 320 points.

La navigation utilise les matières crème et brune ; les formulaires gardent des surfaces claires et du texte encre afin de conserver les contrôles natifs lisibles. Les états ouverts/payés emploient un vert sombre sur crème. Les comportements automatiques de démonstration et la bibliothèque de jeu inutilisée restent retirés.

Le logo utilise désormais la piste modernisée « fidèle » validée : le grand O rouge incliné à double ruban, l’apostrophe et le lettrage arrondi sont conservés sans effet de relief. L’image approuvée a été détourée directement, sans régénérer le dessin ; son PNG avec canal alpha transparent est embarqué dans `WhitelistLogo.imageset`. Elle est affichée à 180 points de large sur l’accueil et 156 points dans la carte, en conservant ses proportions et sans recadrage. L’espacement de l’en-tête conserve la place du logo à 320 points de largeur d’écran. L’icône de l’application reste inchangée : elle reprend le symbole et l’apostrophe sur un fond brun opaque dans `AppIcon.appiconset` ; son PNG est en RVB sans canal alpha, au format 1024 × 1024.

Le choix du restaurant rappelle un rayon de livraison de 15 km **indicatif**, à confirmer auprès de l’équipe pour l’adresse exacte. Ce texte ne remplace pas les validations et règles de commande du serveur.

## Configuration

Les ressources embarquent l’union des catalogues : 76 produits Forbach (`forbach--<slug>`) et 75 produits Freyming (`freyming--<slug>`), soit 151 catalogues `Dish_*.imageset`, un par produit. Jusqu’au 10 décembre 2026, cinq plats étaient sans photo (la Sucuk n° 27 dans les deux restaurants et trois autres plats de Freyming) ; le propriétaire a envoyé leurs images ce jour-là, avec une Pizza Nutella carrée. Un plat qui n’aurait pas de photo s’afficherait dans un cadre neutre. `ProductPhotos.swift` résout l’identifiant complet ou le chemin complet de l’image, avant toute photo de catégorie ou requête réseau. Un même slug, par exemple `reine`, possède ainsi des ressources distinctes pour `assets/img/plats/forbach/reine.jpg` et `assets/img/plats/freyming/reine.jpg`. Aucun repli sur le seul dernier nom de fichier ne mélange ces cartes. Les ressources sont générées depuis les deux JSON canoniques, sans recopier les recettes ou les tarifs en Swift. La carte issue des photos s’applique uniquement à Forbach ; `web/assets/data/menu-autres.json` porte la carte de Freyming transcrite de son dépliant. Les coordonnées, horaires, livraisons et paiements ne sont pas déduits de la publicité.

Le générateur `Scripts/sync-product-photos.cjs --catalogues-only` prépare les références et copie les photos déjà présentes ; `--copy` copie toute l’union depuis le dossier web et refuse une série incomplète. Les effectifs sont déduits des deux JSON. Il ne modifie que les ressources `Dish_*` et leur mapping Swift ; les ressources du logo et de l’icône sont conservées.

- L'API est commune au site et à l'application.
- L’application appelle `/api/menu?restaurantId=...` avec le restaurant sélectionné. Elle efface la carte visible dès le changement, remet la navigation à zéro puis recharge la carte correspondante. Une réponse réseau tardive d’un autre restaurant ne peut pas remplacer cette carte. Le comportement par défaut Forbach de l’API n’est pas utilisé pour les autres restaurants.
- `Config.Debug.xcconfig` pointe sur `http://localhost:3000`, adapté au simulateur sur le Mac qui exécute le serveur. Pour un iPhone physique, remplacer localhost par l'adresse réseau du Mac, accessible depuis l'iPhone.
- `Config.xcconfig` contient l'origine HTTPS de production à renseigner avant une archive Release. Ne pas ajouter `/api` : les endpoints générés portent déjà ce préfixe.
- Dans un xcconfig, écrire les deux slashs comme `https:/$()/domaine.fr` pour éviter l'interprétation de `//` en commentaire.
- Le bundle ID proposé est `com.ocadre.app`. Adapter la signature et l'équipe dans Xcode, puis conserver le même identifiant dans `IOS_BUNDLE_ID` côté serveur pour le retour Stripe.
- Le scheme de retour Checkout correspond au bundle ID et est déclaré dans project.yml.
- Le panier lit les réglages communs `/api/settings` : tarifs indicatifs, ouverture des commandes et disponibilité du paiement. Les commandes et le paiement restent fermés tant que le serveur ne les a pas activés.
- Les frais de livraison suivent le barème par paliers envoyé par l'API (`deliveryFeeTiers`, bornes basses incluses, lu sur le montant des plats avant frais ; `DeliveryFee` dans `Sources/Models/CatalogPricing.swift`) ; le minimum de livraison éventuel vient aussi de l'API (0 à ce jour). Le total affiché applique la même règle que le serveur et le barème complet est écrit sous le récapitulatif.
- Là où l'application écrit que les commandes ne sont pas encore ouvertes (accueil de la carte et panier), un lien « Commander sur ocadre.com » ouvre le service de commande actuel du restaurant choisi (`ExternalOrdering`, mêmes adresses que `secteurs[].espace_client`) ; le panier n'y est pas transféré. Le serveur recalcule et valide toujours le total à la création de commande.

## Formats, compositions et prix

`CatalogPricing.swift` constitue le calcul commun au détail, aux prix « dès » et au panier. Les DTO acceptent les champs API optionnels `OptionGroup.kind`, `OptionChoice.formatKey` et `OptionChoice.priceDeltaByFormat`. Sans ces champs, les options historiques conservent leur supplément fixe. Lorsqu’une grille par format existe, son montant remplace le supplément fixe ; un format absent, inconnu ou sans tarif interdit la combinaison. Les prix de format sont des différences à ajouter au prix de base, jamais des prix entiers ajoutés une deuxième fois.

L’interface respecte les groupes fournis par l’API : un format requis, les sélections multiples et leurs bornes, la base obligatoire et les trois ingrédients inclus au plus de la Spéciale (un ingrédient de la liste des inclus n’est pas accepté en supplément payant tant qu’une place incluse est libre, comme sur le serveur), la sauce obligatoire des pâtes/raviolis, un fromage inclus puis un second facultatif à 0,50 €, les fruits multiples de la Nutella et ses trois formats (2-4, 4-8, 8-12 personnes ; + 9 € et + 19 € sur le prix de base). La préparation Calzone apparaît uniquement dans les groupes des produits éligibles. Aucun de ces groupes n’est ajouté en dur par l’application. Le prix minimum calcule les options obligatoires : pâtes dès 10,80 € et raviolis dès 11,80 €, avec les bases imprimées 9,80 € / 10,80 € indiquées dans le détail. Les métadonnées API facultatives `minimumPriceCents`, `priceFormats`, `menuNumber` et `halalOnMenu` restent décodables.

Après chaque chargement de la carte, les catalogues des restaurants représentés dans les paniers SwiftData sont chargés séparément. Chaque ligne est confrontée uniquement au catalogue de son `restaurantId` : disponibilité, choix connus et uniques, bornes de chaque groupe, format, tarifs entiers et quantités. Les noms et les prix enregistrés sont recalculés. Une ligne d’une autre carte, retirée ou invalide bloque la commande et masque son ancien prix jusqu’à modification ou suppression. Un catalogue de panier impossible à charger reste bloqué sans emprunter les prix d’un autre restaurant. Avant le premier chargement réussi, aucun total enregistré n’est présenté comme un tarif vérifié. Chaque ligne accepte de 1 à 20 unités et au plus 50 choix ; la commande est limitée à 50 lignes.

Le panier permet de modifier le format et les options : les suppléments affichés et persistés changent ensemble. Avant chaque création de commande, l’application recharge `/api/menu?restaurantId=...` pour le restaurant du panier et refait la validation. Un changement de restaurant pendant la requête, un échec réseau ou une ligne hors catalogue bloque la création ; un changement de prix ou d’options demande une nouvelle confirmation du total. Le serveur garde le dernier contrôle et recalcule la commande.

## Ouverture sur Mac

Prérequis : Xcode avec SDK iOS 18 ou ultérieur et XcodeGen.

```sh
cd ios
xcodegen generate
open OcadreIos.xcodeproj
```

Sélectionner l'équipe de signature, démarrer le serveur commun puis lancer le simulateur. Vérifier la connexion, les options obligatoires, un panier par restaurant et un paiement avec les clés Stripe de test avant toute diffusion.

## Vérification effectuée

Vérification statique des 151 mappings produit/chemins/catalogues JSON (151 produits, aucun sans photo depuis le 10 décembre 2026), de l’absence de collisions entre les deux cartes et des références API. Le script `node Scripts/verify-catalogue.cjs` contrôle aussi la présence des JPEG, leur égalité avec les fichiers web, la portée des deux JSON et les points d’appel du recalcul avant commande. Pendant la génération des photos seulement, `--allow-missing-photos` compte les JPEG encore absents sans prétendre que la série est complète. Ce script n’exécute pas de code Swift.

Le target `OcadreIosTests` fournit des cas XCTest pour les montants selon format, les clés manquantes, l’absence de repli sur le supplément fixe, la sauce et les deux groupes de fromage, les fruits et formats Nutella, la Calzone éligible, un groupe à quatre choix exacts, la Spéciale (base obligatoire, zéro à trois ingrédients inclus, suppléments payants au-delà, et refus d’un supplément payant tant qu’une place d’ingrédient inclus est libre ; cas écrits le 10 décembre 2026, non exécutés hors Xcode), le plafond de 50 choix, les prix invalides et les paniers SwiftData périmés ou inconnus. Des cas supplémentaires vérifient l’effacement de la carte au changement de restaurant, le rejet des réponses tardives, les lignes croisées entre catalogues et la résolution distincte des photos partageant un slug. Ces tests source restent à exécuter sur Mac après `xcodegen generate` : `xcodebuild test -scheme OcadreIos -destination 'platform=iOS Simulator,name=iPhone 16'` (adapter le simulateur installé). Ils n’ont pas été exécutés sous Windows.

Les couples de couleurs de texte contrôlés ont un contraste de 4,77:1 à 14,84:1, notamment blanc sur bouton rouge, crème sur brun, rouge sombre sur crème et texte secondaire sur leurs surfaces respectives. Ce contrôle statique ne remplace pas une recette visuelle et VoiceOver sur appareil.

L’audit de sécurité a ensuite ajouté une clé de reprise UUID v4 persistante pour les commandes, le blocage des doubles soumissions et paiements, la validation de l’URL Stripe et du callback, la confirmation du paiement par l’API uniquement et l’effacement des coordonnées lors de la déconnexion. Un paiement contesté n’est plus traité comme payé.

Aucune compilation ou exécution iOS n'a été possible sur cet environnement Windows : elles restent à effectuer sur Mac/Xcode. Les fonctions distantes nécessitent PostgreSQL, le serveur lancé et ses variables de configuration ; les paiements nécessitent les clés et le webhook Stripe.
