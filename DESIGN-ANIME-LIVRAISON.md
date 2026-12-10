# Design animé et livraison

# Ambiance LeCarré

## Direction retenue

Palette existante conservée : brun `#241a18`, crème `#f4efe6`, rouge `#e0211a`, rouge clair `#ff5346`. L'ambre `#cf814c` reste une lumière diffuse, jamais une couleur de texte ou d'action. Mona Sans et Playfair Display gardent leurs rôles.

La composition n'est pas déplacée. Le mot CARRÉE est toujours centré, la photo mord toujours sur le pied des lettres, le statut garde son encoche et sa place. L'effet mémorable est le carré qui respire : sa photographie reste identifiable, les cadres et ses coins passent d'un carré légèrement irrégulier à une forme plus souple. Le fond évoque la chaleur et quelques grains de farine, sans ajouter d'accessoires au contenu.

## Intégration

- Ajouter `assets/css/ambiance.css` après les CSS existants sur les huit pages.
- Ajouter `assets/js/ambiance.js` avec `defer`, après `fx.js` ; aucun script inline ni nouvelle dépendance.
- Le script réutilise `.rideau`, `.ouv`, `.ouv__mot`, `.ouv__objet .objet`, l'en-tête, le menu et le panier. Aucune modification du HTML n'est nécessaire.
- Le CSS neutralise le rideau historique. Le nouveau rideau n'apparaît qu'à la première page de la session ; il attend les images utiles et les polices, au maximum 1,25 seconde puis un fondu de 0,4 seconde. Une action clavier ou pointeur le ferme immédiatement. Le secours CSS le rend invisible à 1,8 seconde même si le JavaScript s'interrompt. Il n'intercepte jamais les gestes et ne rend jamais le document inerte.

## Mouvement et accessibilité

Le bouton « Réduire les effets » est ajouté à l'en-tête, donc inclus dans sa gestion du focus. Il conserve le choix dans `localStorage` sous `ocadre-motion`. La préférence système de mouvement réduit est prioritaire. Le contrôle a un état `aria-pressed` ; lorsque le système impose la réduction, `aria-disabled` et son intitulé l'expliquent.

Le texte animé a une seule occurrence accessible ; une mesure invisible conserve les dimensions d'origine, et la copie visuelle découpée en lettres est `aria-hidden`. Les animations de largeur/poids de Mona Sans restent dans ce calque de dessin.

Un canvas de 12 particules sur mobile, au maximum 28 ailleurs ; dessin borné à 24/30 images par seconde, DPR maximal de 1,5. Le champ occupe au plus 120 svh et 1 400 px de haut ; son bitmap ne dépasse jamais 1,5 million de pixels ni 2 048 px par côté. Canvas et animations CSS s'arrêtent lorsque l'onglet est masqué, le champ hors écran ou le menu ouvert. Le bouton réduit aussi les anciennes animations CSS et rend la scène géométrique statique. Le verre a une base lisible avant tout `backdrop-filter` ; couleurs forcées et impression sont gérées.

## Captures à contrôler après intégration

- Accueil bureau à 1440 × 1000 : CARRÉE, photo et cadres visibles ; comparer vers 2 s et 6 s pour voir le morphing.
- Accueil mobile à 390 × 844 et 320 × 700 : contrôle sous les actions de l'en-tête ; pas de débordement horizontal.
- Menu ouvert et panier sur commande : verre brun et texte lisible, focus toujours contenu.
- Cliquer « Réduire les effets » : mouvement arrêté, titres et géométrie entièrement visibles. Recharger : préférence conservée.
- Préférence système réduite : aucun rideau ni mouvement ; premier affichage complet.
- Images/polices volontairement lentes : fin du rideau à 1,65 s maximum en fonctionnement normal, sans écran bloquant.

## Vérification effectuée

`node --check` passe. Une vérification d'intégration ponctuelle avec JSDOM a validé le parsing CSS, l'unique lecture accessible du titre, la conservation de la photographie, le bouton et sa persistance, la pause hors écran, l'initialisation idempotente, le respect du mouvement réduit et la sortie du rideau malgré des ressources qui ne se résolvent pas. Les captures réelles restent à contrôler sur les pages intégrées par l'agent principal.

## Audit du coût de rendu

Après signalement d'un blocage CDP du navigateur intégré, revue indépendante sans ouverture d'un navigateur supplémentaire. Aucun ResizeObserver, aucune mutation observée récursive ; pour la nouvelle ambiance, un seul IntersectionObserver (sur le champ décoratif) et un seul identifiant requestAnimationFrame. Une nouvelle frame ne se programme pas en l'absence de canvas et d'interaction de la pizza. Les variables de perspective de la pizza ne sont réécrites que pendant le retour du pointeur à sa position cible. Le JavaScript utilise uniquement des créations DOM, du texte et des propriétés CSS ; pas de script inline, `eval`, `innerHTML`, requête réseau ni nouvelle autorisation CSP.

Optimisations appliquées : bitmap plafonné, lumières limitées à 1 100/1 300 px, suppression du filtre drop-shadow autour du verre, flou des cartes réduit à 16 px (12 sur mobile), flou du menu limité à son état ouvert et à 10 px (6 sur mobile). Le mouvement derrière le menu est suspendu. Une réserve de 40 px supplémentaire avant le héros mobile évite que la seconde ligne de l'en-tête recouvre son pré-titre à 320/390 px.

Coûts du seul bitmap, calculés et vérifiés dans la simulation DOM avec un appareil DPR 3 (hors surfaces GPU et surcoût du navigateur) :

| Fenêtre | Bitmap | Mémoire RGBA |
| --- | --- | --- |
| 320 × 700 | 480 × 1 050 | 2 016 000 octets |
| 390 × 844 | 585 × 1 266 | 2 962 440 octets |
| 1 440 × 1 000 | 1 469 × 1 020 | 5 993 520 octets |
| 3 840 × 2 160 | 2 028 × 739 | 5 994 768 octets |

Au maximum, 840 petits cercles sont tracés par seconde sur bureau et 288 sur mobile. Les limites FPS, bitmap et les arrêts/reprises lors du menu, de l'onglet masqué et de la sortie d'écran ont été vérifiés dans la simulation. Les six animations CSS permanentes utilisent deux lumières de fond, la petite photo (300 px au plus), son aura et ses deux cadres. La durée du préchargement reste bornée. Aucun signe de boucle de rendu ne ressort de cette revue ; l'absence de capture réelle ne permet pas de confirmer le rendu pixel par pixel ou un coût GPU mesuré.

## Raccord aux contours historiques

`fx.js` conserve ses révélations, sa parallaxe et ses scènes. Chaque bitmap des contours est maintenant plafonné lui aussi à 1,5 million de pixels et 2 048 px par côté, avec un ratio par calque dans `setTransform` pour garder toutes les coordonnées CSS. Le budget de 6 Mo maximum est par canvas ; les canvas du socle s'ajoutent à celui de l'ambiance.

Après application d'une préférence, `ambiance.js` émet sur `document` l'événement `ocadre:motionchange`, dont `detail.reduced` est un booléen. `fx.js` écoute ce contrat explicite. En mode réduit, son unique boucle des contours est annulée, les canvas sont masqués et la classe `is-vivant` est retirée pour rétablir le motif SVG fixe du CSS existant. En réactivant les effets, les mêmes canvas et le même observateur sont réutilisés ; une seule boucle reprend et les motifs mobiles se redessinent une fois. Aucun MutationObserver n'est ajouté.

Validation ciblée effectuée avec les deux scripts réels : ratio par calque, plafonds sur surfaces 3 840 × 2 160 et 800 × 10 000, événement émis par le vrai bouton, retour au SVG statique, aucune frame ni aucun dessin en mode réduit, reprise puis second aller-retour sans double boucle. Les vérifications syntaxiques des deux fichiers passent.


# Repères de livraison O’Cadre

## Livrable

- `outputs/ocadre-fusion/web/livraison.html` : nouvelle page autonome, en-tête et pied repris de la version à deux restaurants.
- `outputs/ocadre-fusion/web/assets/js/delivery-zones.js` : configuration locale, projection SVG, recherche de 21 communes et calcul indicatif.
- `outputs/ocadre-fusion/web/assets/css/delivery-zones.css` : présentation cohérente avec Le Carré, responsive, focus visibles et mouvement réduit.

Aucun HTML existant, menu JSON, serveur, iOS ni réglage de sécurité modifié par ce chantier. La nouvelle page doit être reliée depuis l’accueil et la commande. Son propre menu et son pied comportent déjà un lien Livraison.

## Statut du rayon

Le rayon de **15 km** est une indication utilisateur (« il me semble »), pas une règle validée. La page le répète dans son introduction, le titre de la carte, le résultat de recherche et les explications. Le module n’accepte et ne refuse aucune commande. Il n’écrit ni panier ni secteur de commande.

Les cercles peuvent traverser la frontière. Le texte indique explicitement que ni une desserte transfrontalière, ni la totalité d’un cercle ne sont garanties. Aucun pays autorisé ou interdit n’a été inventé.

## Coordonnées et sources

Coordonnées WGS84, ordre longitude/latitude. Sources publiques obtenues le **9 décembre 2026** par l’agent principal et relues depuis les réponses JSON brutes locales.

| Restaurant | Coordonnées | Libellé de la réponse IGN | Score |
| --- | --- | --- | --- |
| Forbach | 6.904703, 49.188457 | 40 Rue Nationale 57600 Forbach | 0.9761163636363636 |
| Freyming | 6.797495, 49.138631 | 34 Route Nationale 57800 Betting | 0.7120260330578513 |

Sources primaires :

- [Géocodage IGN / BAN, Forbach](https://data.geopf.fr/geocodage/search?q=40%20rue%20Nationale%2057600%20Forbach&limit=1). Identifiant BAN `57227_0810_00040`, numéro 40, commune Forbach, type housenumber.
- [Géocodage IGN / BAN, Freyming](https://data.geopf.fr/geocodage/search?q=34%20rue%20Nationale%2057800%20Freyming&limit=1). Identifiant BAN `57073_0140_00034`, numéro 34, commune Freyming, type housenumber. Le service normalise **Rue** en **Route Nationale** : cette différence est affichée dans les sources de la page, sans changer l’adresse éditoriale fournie par l’utilisateur.
- [Centres des communes de Moselle, API officielle de découpage administratif](https://geo.api.gouv.fr/communes?codeDepartement=57&fields=nom,code,codesPostaux,centre). Réponse primaire de 725 communes ; seules les 21 communes figurant déjà dans les secteurs actifs Forbach/Freyming sont embarquées.
- [Documentation de l’API officielle des communes](https://geo.api.gouv.fr/decoupage-administratif/communes).

Réponses brutes conservées dans `work/delivery-zones/forbach.json`, `betting.json` et `communes57.json`. La source des centres ne représente pas une adresse ni une position de client. Les codes postaux viennent de l’API officielle et sont utilisés uniquement comme index vers les communes, jamais comme distance.

Communes présentes : Barst, Behren-lès-Forbach, Freyming, Cappel, Cocheren, Farébersviller, Folkling, Forbach, Freyming-Merlebach, Guenviller, Henriville, Hombourg-Haut, Hoste, Morsbach, Œting, Petite-Rosselle, Rosbruck, Schœneck, Seingbouse, Spicheren, Stiring-Wendel.

## Méthode et limites

- Distance entre coordonnées : formule de Haversine, rayon terrestre moyen 6371.0088 km. Les deux restaurants sont distants d’environ **9.564 km** à vol d’oiseau.
- Cercles : 96 segments construits par destination géodésique à la distance configurée.
- Affichage : projection équirectangulaire locale avec latitude de référence moyenne des restaurants, en kilomètres sur les deux axes. Au voisinage des cercles de 15 km, la variation d’échelle est inférieure à environ 0,5 %. Le SVG préserve son rapport d’aspect ; il ne s’étire pas selon le format de l’écran.
- Échelle de 5 km explicitement approximative ; nord en haut. La grille représente un espacement local de 5 km, sans fausse route ni frontière dessinée.
- La recherche d’une commune donne des distances entre le **centre communal** et les restaurants. Elle n’évalue ni l’adresse exacte, ni le trajet routier. Un code postal partagé ouvre un choix de commune ; un code inconnu ne déclenche aucun refus de livraison.
- Le fond est local, sans tuiles externes. Google Maps n’est ouvert qu’au clic sur un lien explicite.

## Réglage et API cliente

La configuration se trouve au début de `delivery-zones.js`, avec `radiusKm` pour chacun des deux restaurants. Modifier ces valeurs met à jour les courbes, les calculs, les résumés visibles et la description accessible SVG. Le statut reste `indicative` : aucune valeur de rayon ne rend la livraison validée.

API de lecture exposée sous `window.OCadreDelivery` :

- `config` : configuration profondément gelée ; centres, rayons et communes.
- `distanceKm([lon,lat], [lon,lat])` : distance à vol d’oiseau, ou NaN pour coordonnées invalides.
- `findPlaces(query)` : correspondances exactes par nom normalisé ou code postal.
- `estimate(place)` : distances triées avec `withinIndicativeRadius`, indicateur de centre communal uniquement.
- `DeliveryZoneView` : vue locale initialisée sur `[data-delivery-zones]`, état `idle`, `choose`, `unknown` ou `located` exposé via `data-state` ; `unavailable` en cas de configuration incorrecte.

Le paramètre `?secteur=forbach` ou `?secteur=merlebach` met en évidence le restaurant correspondant. `?secteur=betting` est également accepté sur cette page, en tant qu’alias d’affichage. Les liens de commande conservent les identifiants existants `forbach` / `merlebach`.

## Accessibilité, confidentialité et sécurité

Filtres radio natifs, étiquettes des champs, bouton de formulaire, sélection explicite des communes ambiguës, résultat `role=status` / `aria-live=polite`, focus visible et SVG nommé/décrit. Le fond et les contenus ne bougent pas automatiquement. Les deux restaurants et leurs téléphones sont accessibles sans JavaScript.

Le module ne fait aucun `fetch`, ne demande pas la géolocalisation et ne conserve pas la saisie. Aucune dépendance, CDN, iframe ni directive CSP ajoutée. La restriction existante `geolocation=()` reste en place. Les styles et scripts nouveaux sont servis depuis l’origine du site.

## Vérification

- Syntaxe JavaScript : `node --check` réussi.
- 18 assertions Node VM réussies : configuration à deux restaurants, statut indicatif, 21 communes, accents/œ, codes postaux partagés, absence de correspondance, distance connue de 1° de latitude, distance nulle, coordonnées invalides, proximité de Freyming, repère extérieur, configuration gelée et saisie HTML sans correspondance.
- Les scores et coordonnées ont été comparés aux réponses JSON primaires relues.
- Recherche statique : aucune référence Saint-Avold, requête réseau, géolocalisation, iframe ou script distant dans les nouveaux fichiers.
- Contrôle visuel navigateur et parcours DOM complet demandés à l’agent principal dans sa vérification d’intégration.

## Intégration proposée

Dans la zone de livraison de l’accueil et sous la recherche de secteur de `commander.html`, ajouter un lien vers `livraison.html` avec un libellé tel que « Voir les repères indicatifs de livraison ». Le lien peut conserver le restaurant : `livraison.html?secteur=forbach` ou `livraison.html?secteur=merlebach`.

Ne pas brancher `withinIndicativeRadius` sur une autorisation de commande. Pour une règle de desserte réelle, il reste nécessaire de confirmer le rayon et les exceptions, puis de géocoder l’adresse exacte côté service avant toute décision.


## Intégration et validation finales

Les huit pages chargent les effets après leurs styles existants. La livraison est reliée aux menus/pieds, à l’accueil et au choix du restaurant. Deux cartes occupent les deux colonnes des sélecteurs. Le choix du restaurant iOS rappelle le rayon indicatif.

Contrôle final : huit pages, 132 références locales valides ; tous les scripts passent la vérification syntaxique. La page livraison a été exercée dans JSDOM : carte SVG avec deux cercles, 21 suggestions, commune reconnue, code postal ambigu, commune inconnue et réinitialisation. Les 43 ressources distinctes des pages ont répondu HTTP 200, ainsi que la galerie 8083. Le chemin de la photo de l’escalope panée dans la page carte a été corrigé. Les 121 ressources iOS sont conformes aux JPEG web.

La validation visuelle de cette dernière version est limitée par un blocage du navigateur intégré (délais CDP), malgré les réponses HTTP correctes du site et de la galerie. Aucun rendu pixel ni coût GPU mesuré n’est revendiqué. La compilation SwiftUI reste à réaliser sous Mac/Xcode.

Aucun serveur de production ni paiement réel n’a été modifié. Les tests PostgreSQL ont utilisé une base locale isolée et les processus de test ont été arrêtés.
