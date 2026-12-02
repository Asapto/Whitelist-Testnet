# O'Cadre — refonte du site ocadre.com

Refonte complète, en HTML / CSS / JavaScript statiques (aucune dépendance, aucun build), du site
des restaurants pizzerias **O'Cadre** (Forbach, Freyming-Merlebach / Betting, Saint-Avold).

## Direction artistique

Minimalisme inspiré des pages produit Apple, avec le rouge O'Cadre en signature : une idée par
écran, titres géants serrés (Inter), alternance noir / blanc / rouge plein, tuiles plates aux
grands arrondis, navigation fine et translucide, texte court. La page d'accueil se lit comme une
keynote : le produit, la pizza carrée (+27 % de surface), le fait maison, la commande sans inscription,
la carte, les restaurants, la note 4,8 / 5.

### Relief et profondeur

Le design « keynote » seul paraissait plat. `assets/css/depth.css` (chargé après `style.css`, avec
la liste de ses surcharges en tête de fichier) ajoute de la matière sans changer la structure :

- **Lumière et ombres** : trois niveaux d'élévation, liseré de lumière sur les bords, papier
  grainé, boutons rouge laqué, panneaux d'horaires en creux.
- **Feuilles qui s'empilent** : les sections se recouvrent comme des feuilles ; sur la page
  d'accueil elles se superposent en défilant (écran ≥ 768 px).
- **Photos en paquet** : le haut de page montre la photo en grand, en cartes inclinées avec une
  lueur rouge au sol.
- **Scène « +27 % »** : une scène épinglée (carré, cercle, compteur jusqu'à 27) pilotée par le
  défilement, qui passe du papier à la nuit.
- **Mouvement** : barre de progression rouge fine, inclinaison et aimant sur les boutons,
  lumière qui suit le pointeur sur les cartes sombres (souris uniquement).
- **Secours** : `assets/js/fx.js` n'active ses effets qu'après une initialisation réussie. Sans
  JavaScript, si le script est bloqué ou avec `prefers-reduced-motion`, la scène et les cartes
  restent lisibles dans leur état final. Contraste du texte blanc sur le rouge : 4,75:1 minimum.

### Identité : « Le Cadre »

Après le relief, une identité qui ne peut appartenir qu'à O'Cadre : **le rond du O rencontre le carré de la
pizza**. `assets/css/identite.css` (chargé après `depth.css`, surcharges listées en tête de fichier) et
`assets/js/ident.js` (optionnel) posent un seul système, avec un seul tampon et une seule voix.

**Le signe** : un anneau rouge inscrit dans un carré. Ce qui reste dans les quatre coins, c'est le « +27 % »
(4/π = 1,27), seule exclusivité documentée d'O'Cadre (pizzas carrées). Il apparaît :
- au premier écran (photo carrée, anneau qui se trace, coins hachurés, repères d'angle) ;
- en puce de chaque surtitre et en signature du pied de page (« Goûtez la différence. » lu dans l'anneau) ;
- sous la forme du **repère d'angle** (`.cd`) sur photos, cartes, panier, boutons rouges au survol.

**Les règles qui se répètent**
- **Le point carré** : chaque titre se ferme par un petit carré rouge (`::after` sur `.headline`, `.title`).
  Le point final a été retiré du HTML des titres concernés.
- **Le tampon « Depuis 2008 »** (le seul) avec l'âge calculé, et la **frise** « un carré par année » (18 carrés
  pour les années écoulées depuis 2008, un rond pour l'année en cours).
- **La plaque** : le code postal de chaque secteur (57600, 57800, 57500, tirés de `menu.json`) et la règle des
  horaires 11h-23h sur les cartes de restaurants, toujours dans le même rouge.
- **La règle de cadrage** : toutes les photos sont carrées, aux bords nets, jamais inclinées.
- **La voix** : « Chez O'Cadre, la pizza est carrée. », « Carré. Maison. Depuis 2008. », le slogan d'origine
  « Goûtez la différence. » (la « devise » du site d'origine est « votre satisfaction continuelle », reprise sur `avis.html`), et les trois noms de secteur (Forbach. Freyming-Merlebach. Saint-Avold.).
- **La carte d'identité** de l'accueil : uniquement des faits du site d'origine et de l'arithmétique. Le format
  est un clin d'œil, il n'imite aucun document officiel (la ligne façon passeport a été retirée à la relecture).
  Pour la retirer : supprimer le bloc `.idcard` de `index.html` (une seule balise `<article>`).
- Le logo n'est jamais redessiné, recoloré ni déformé (aucun « O' » n'est dessiné en filigrane : seulement un
  anneau et un carré). Sans JavaScript, sans `fx.js` ou en mouvement réduit, tout reste lisible.

**Ce qui n'est volontairement PAS affirmé** : qui a fondé O'Cadre, pourquoi la pizza est carrée, l'origine du nom
(le jeu de mots « le cadre est carré » a été retiré des titres pour ne jamais laisser croire que le nom a été
choisi pour cela), l'histoire des trois villes, le nombre d'équipes ou de salariés, les fournisseurs, tout
événement de 2008 autre que « implantés depuis 2008 », prix, labels, presse. Aucune adresse n'est inventée
pour Saint-Avold (« Secteur Saint-Avold », livraison et à emporter).

**Faits à demander aux propriétaires pour aller plus loin** : l'histoire de la création (qui, pourquoi, comment
2008), l'origine du nom « O'Cadre » et de la pizza carrée, ce qui a changé en 18 ans, des photos carrées
nettes (la photo du premier écran est un carré de 900 px affiché à environ 580 px : une prise de vue d'origine
la rendrait plus nette), l'adresse éventuelle de Saint-Avold, et leur accord sur le ton (carte d'identité,
jeux de mots).

**Chaque 14 février** : le HTML contient l'âge en dur (18, exact du 14 février 2026 au 13 février 2027 : `data-age`,
aria-label du tampon, 18 carrés dans `.years__row`). `ident.js` le recalcule en années révolues depuis la date
d'immatriculation (14 février 2008, `mentions-legales.html`), donc il passe à 19 le 14 février 2027 et non le
1er janvier. Si le script est bloqué, remplacer à la main 18 par l'âge révolu et ajouter un carré à la frise.

## Pages

| Fichier                 | Contenu                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| `index.html`            | Accueil : hero, commande par secteur, catégories de la carte, la différence O'Cadre, restaurants & horaires, avis, commande en ligne, événements |
| `commander.html`        | Commande en ligne sans inscription : secteur par code postal, livraison / à emporter, carte avec prix et options, panier, créneau, coordonnées, confirmation (SMS / appel / envoi serveur) |
| `carte.html`            | La carte par catégorie (pizzas & flamms, pâtes, raviolis, spécialités, salades, desserts) et choix du secteur pour commander |
| `avis.html`             | Note moyenne, avis clients et formulaire d'avis                                            |
| `contact.html`          | Demande de devis événements, coordonnées, horaires, plans d'accès                          |
| `mentions-legales.html` | Mentions légales, hébergeur, droits d'auteur, confidentialité & cookies                    |

## Structure

```
assets/
  css/style.css   # design system « keynote » : noir / blanc / rouge signature, Inter, responsive
  css/identite.css # identité « Le Cadre » : repères d'angle, carré + rond, point carré, tampon, frise, plaques, voix (après depth.css)
  css/depth.css   # relief : élévation, grain, feuilles empilées, scène épinglée, lumière (chargé après style.css)
  js/ident.js     # âge calculé (tampon, frise, carte d'identité) (optionnel)
  js/fx.js        # scène au défilement, pile de feuilles, barre de progression, inclinaison, lumière du pointeur
  js/main.js      # menu mobile, apparition au défilement, statut ouvert/fermé, formulaires, bandeau cookies
  js/order.js     # moteur de commande (carte, options, panier, créneaux, confirmation)
  data/menu.json  # carte, prix, options, secteurs, horaires, frais de livraison, réglages de commande
  img/            # photos du site existant, optimisées
  img/fx/         # textures et visuels du relief (webp, 1,3 Mo au total)
```

## Commande en ligne

Tout est piloté par `assets/data/menu.json` :

- `secteurs` : restaurants, codes postaux et communes desservis, horaires, frais et minimum de livraison, lien de l'espace client historique.
- `livraison_validee` : **frais, minimum et seuil de gratuité sont des valeurs de travail, absentes du site d'origine.** Tant que
  cette clé vaut `false`, la page de commande ne les affiche pas, ne les applique pas et indique « conditions à confirmer
  avec le restaurant » (ligne « À confirmer » dans le panier et le récapitulatif). La passer à `true` une fois les valeurs confirmées.
- La carte de la page de commande est une **sélection** (16 pizzas, 4 flamms) : la page le dit et renvoie vers la carte complète
  (35 pizzas, 8 flamms).
- `categories` / `items` : la carte et les prix. **Les tarifs fournis sont indicatifs** : tant que `tarifs_valides` vaut `false`, un bandeau le signale sur la page de commande. Mettre les vrais prix puis passer la valeur à `true`.
- `options` : choix proposés (pâte, pâtes, sauce, fromage) ; chaque catégorie liste les options qui s'appliquent à ses plats.
- `commande.endpoint` : URL d'un script serveur qui recevra la commande en JSON (`POST`). Vide, la commande est confirmée par SMS pré-rempli ou appel au restaurant, avec un récapitulatif copiable.
- `commande.delai_preparation_min`, `pas_creneau_min`, `jours_a_l_avance` : génération des créneaux.

Le panier et le secteur choisi sont conservés dans le navigateur (`localStorage`).

## Mise en ligne

Copier les fichiers HTML et le dossier `assets/` à la racine de l'hébergement. Les liens
« Commander » pointent vers les espaces de commande existants
(`/pizzeria-forbach-ocadre/`, `/pizzeria-merlebach-ocadre/`, `/pizzeria-saint-avold-ocadre/`).

## À brancher côté serveur

Les deux formulaires (`avis.html`, `contact.html`) portent `action="#"`. Renseigner l'URL du
script serveur dans l'attribut `action` : `main.js` enverra alors les champs en `POST`
(`FormData`) et affichera la confirmation ou l'erreur.

## Aperçu local

```
python3 -m http.server 8000
```

puis ouvrir <http://localhost:8000/>.

## Relecture : ce qui a été corrigé

Quatre relectures (identité, vérité du texte, robustesse, parcours) ont donné ces corrections :

- **Vérité du texte** : « DEVISE » devient « SLOGAN » sur la carte d'identité ; « Plus de garniture » devient « Plus de quantité »
  (formule du site d'origine) ; « +27 % de surface » précise « à largeur égale » dès le premier écran ; les avis clients sont
  repris mot pour mot (seules l'orthographe et la ponctuation sont corrigées, les coupes sont marquées « … ») ; « à emporter au
  comptoir », « une bonne idée mérite d'être partagée », « coulisses des cuisines » et la promesse de validation des avis ont
  disparu ; les pastilles de service de `carte.html` reprennent la formule du site d'origine (« Livré ou à emporter ») ; la note
  « 42 avis » précise qu'il s'agit du site d'origine et que seule une sélection est reprise.
- **Commande** : frais, minimum et gratuité de livraison masqués tant que `livraison_validee` vaut `false` ; plus de « confirme
  immédiatement » ni d'estimation de délai de préparation ; « Offerte » ne s'affiche plus sur un panier vide.
- **Identité** : la ligne façon passeport est retirée de la carte d'identité ; l'anneau du pied de page est au rouge de la marque ;
  la voix « Carré · Maison · Depuis 2008 » reste visible au premier écran sur téléphone ; le point carré ne passe plus seul à la ligne ;
  les repères d'angle ne touchent plus le texte (« Carré. Maison. Depuis 2008. ») ni les cartes voisines (adresses) sur téléphone ;
  la photo du premier écran est légèrement affinée (filtre SVG, source inchangée, 900 px).
- **Accessibilité** : cibles tactiles de 44 px sur téléphone (pied de page, téléphones, itinéraires, sous-menu de la carte, fil d'Ariane,
  zone tactile du bouton cookies), ancre `#confidentialite` sous l'en-tête fixe, logo lisible en contraste forcé (pastille sombre),
  saut de page de la commande mobile supprimé (CLS 0,29 à 0,00).
- **Non traité (voir ci-dessous)** : photo d'origine peu nette (à remplacer par une prise de vue des propriétaires), repli
  statique de l'âge si `ident.js` est bloqué (mise à jour manuelle chaque 14 février), cases à cocher natives de 24 px (conformes WCAG 2.5.8),
  liens à l'intérieur d'un paragraphe (exemptés), pastille cookies sur le premier écran mobile (elle se replie d'elle-même).
